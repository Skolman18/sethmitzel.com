# Mortgage Calculator — Phase 1 UI Port: Build Notes

Project: `~/workspace/mortgage-phase1/ui/mortgage/` (Vite + React 19 + Tailwind v4).
Nothing here was pushed to GitHub and nothing touches the live site.

## Build (verified Dec 8, 2026)

```sh
cd ~/workspace/mortgage-phase1/ui/mortgage
npm install --legacy-peer-deps   # see "Install quirk" below
npm test                          # 12 engine golden tests, all passing
npm run build
```

Build output (this run):

| File | Size |
|---|---|
| `dist/assets/index-RNsrZ4jj.js` | 248,486 bytes (77.07 kB gzip) |
| `dist/assets/index-DQQLmltM.css` | 32,496 bytes (8.85 kB gzip) |
| `dist/index.html` | 1,348 bytes (local preview shell only — do not deploy) |

**Coordinator handoff:** copy `dist/assets/index-RNsrZ4jj.js` and
`dist/assets/index-DQQLmltM.css` into the repo's `assets/` and update the
`<script>` / `<link>` tags in `mortgage.html` to these hashed filenames.
`dist/index.html` is Vite's local preview shell (it mirrors `mortgage.html`,
including the `noindex` robots meta and the "← Back to Home" bar) and is not
part of the deploy. Previous live bundle was 344,493 bytes; the new one is
~248 kB because TanStack Query and wouter are gone.

**Install quirk:** plain `npm install` fails on this machine with an npm
arborist crash (`Cannot read properties of null (reading 'edgesOut')`) while
resolving vitest 4's peer set. `npm install --legacy-peer-deps` installs
cleanly (107 packages). The lockfile in this directory was generated with
that flag; keep using it until the npm/arborist issue is resolved upstream.

**Verified:** `grep -ri hearth src dist` returns nothing; the emitted JS and
CSS contain zero `Hearth` occurrences; no `.brand` / `.brand-mark` classes
remain in `src/`; no TanStack Query or wouter imports anywhere in `src/`.

## §1.5 fixes — the only intentional behavior changes

### (a) At-a-glance reflects the ACTIVE strategy

At-a-glance (total principal & interest, total interest, estimated payoff)
now reads the **active schedule** — the scenario selected in the dropdown,
including extra principal — instead of always showing the no-extra baseline.
When extra principal > 0, the no-extra baseline for the same scenario is
shown directly underneath as a comparison line
(`data-testid="summary-baseline-comparison"`):
"Baseline (no extra principal): total principal & interest $X · total
interest $Y · payoff Mon YYYY." The savings strip is measured against that
same active-scenario baseline, so "With $X extra principal each year — $Y
less interest — Z sooner" stays consistent with the headline numbers.
One knock-on: the "Principal:" subtext under Total interest now shows the
starting loan amount ($340,000 at defaults) rather than the schedule's
principal total, because the active principal total includes extra principal
and would otherwise read as a larger loan.

### (b) The scenario selector drives the WHOLE results column

Chosen option: **keep the selector, make it drive everything.** The
Scenario dropdown (Current term / 15-year / 30-year / ARM) now drives the
hero payment, At-a-glance, compare-card "Current" marker, balance chart
(baseline vs with-extra for the active scenario), and the amortization table
— all together, so the page can never again show a 15-year table under a
30-year headline. The compare cards are **display-only** (no click
handlers); they are not a second switcher. The "Current" marker follows the
selected scenario (Current term → the card matching the term select;
15/30/ARM → that card). If ARM is disabled while "ARM estimate" is
selected, the selector falls back to "Current term", as the live app did
for the table.

## Cleanup (plan item 9)

- **TanStack Query removed.** It was bundled but never used (no queries in
  the app code). No `QueryClientProvider` in the new source.
- **Dead `.brand` / `.brand-mark` CSS removed** from `src/index.css`
  (leftover from the Dec 8 branding removal). The live topbar never rendered
  them — it contains only the "Your numbers stay on this device" note.
- **wouter removed.** The bundle's router had exactly two routes:
  `/mortgage.html` → the calculator, and a fallback rendering a generic
  "404 Page Not Found / Did you forget to add the page to the router?"
  card. The fallback rendered nothing real, so the router is gone entirely;
  `src/main.jsx` mounts `<App />` directly into `#root` with the same
  `onCaughtError` logging the live app used. There is no routing left to
  fall back to — the page is served at `/mortgage.html` by the static shell.

## Engine stub

`src/engine/mortgage-engine.js` implements the full contract from the task
(`monthlyPayment`, `buildSchedule`, `yearlySummary`, `applyExtraPayments`,
`payoffDate`, `equityProjection`, `compareScenarios`, plus throwing stubs
for `refinance`, `affordability`, `payoffTargetPayment` — Phase 7, no Phase 1
UI calls them). It is marked `STUB` at the top; the coordinator swaps in the
real engine file. The UI never computes a balance itself — every number goes
through the engine.

**Rounding note (found during testing):** rounding each month's interest to
the cent inside the schedule loop drifts the 30-year total interest to
$443,739, $2 off the live app's $443,741. The stub therefore runs the monthly
loop in float dollars exactly as the decompiled `vl()` did and converts to
integer cents only at output boundaries (per monthly row, per yearly row,
once per total). The public contract is still integer cents everywhere, and
the golden tests pin the live numbers: P&I $2,177.06, total P&I $783,741,
total interest $443,741, 15-yr interest $197,332, payoff Dec 2056 / Dec 2041,
+$1,000/yr extra → 324 months, interest ≈ $390,753.

## What was ported exactly (no changes)

- All §1.2 inputs and defaults; term select is 15/30 only; tax/insurance
  annual-only; PMI $112 shown only when down < 20%; extra applied at month
  12; ARM defaults (5.875%, 5 yrs fixed, 12-mo interval, +0.25 pp, 11.875%
  cap) and its clamp behaviors (cap follows the initial rate up; cap input
  never goes below the initial rate).
- All §1.3 outputs, copy, disclaimers, footer, validation messages, and
  empty states; `data-testid` attributes preserved (including
  `row-amortization-<scenario>-<year>`).
- Money inputs: `type="text"`, `toLocaleString("en-US")` display, commas
  stripped on parse (Dec 8 fix behavior).
- Design: navy `#173f70` hero / `#121e53` back bar, Inter, custom classes
  ported from the live stylesheet, breakpoints at 900/700/390px.
- Icons are the same Lucide set as the live bundle: ShieldCheck
  (topbar/PMI note), BadgeCheck (trust note), Landmark (escrow), CircleDollarSign
  (payoff strategy), SlidersHorizontal (ARM).
- Payoff dates remain anchored to today (no start-date input in Phase 1).

## Files

- `package.json`, `vite.config.js`, `index.html` (local preview shell)
- `src/main.jsx`, `src/App.jsx`, `src/index.css`
- `src/components/Field.jsx`, `MoneyInput.jsx`, `SuffixInput.jsx`,
  `BalanceChart.jsx`, `AmortizationTable.jsx`, `CompareCards.jsx`,
  `format.js`
- `src/engine/mortgage-engine.js` (stub, see above),
  `src/engine/mortgage-engine.test.js` (12 golden tests)

## Not in scope (unchanged)

No auth, backend, persistence, new calculators, or Phase 2+ features. No
design, copy, or default changes beyond the two §1.5 fixes above.
