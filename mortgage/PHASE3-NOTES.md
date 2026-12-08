# Phase 3 — Dashboard + Monthly Amortization + Yearly Breakdown: Build Notes

**Date:** December 8, 2026
**Base:** remote `main` at `c7432c2` (Phase 2 auth UI foundation). Re-fetched
before work and again before push.
**Tests:** `npm test` in `mortgage/` — **236 passing** (197 baseline + 39 new:
19 engine, 8 mortgageApi, 1 guestStorage, 11 UI). No Supabase project exists
yet; the signed-in save/load code is exercised only by mocked tests (see
"Still blocked" below).

## What was built

| Area | Files |
|---|---|
| Engine: dashboard, yearly breakdown, cumulative rows, CSV | `src/engine/mortgage-engine.js` — `dashboardSummary`, `yearlyBreakdown`, `monthlyRowsWithCumulative`, `firstPaymentDateFor`, `scheduleToCsv` |
| Dashboard (Overview tab) | `src/components/Dashboard.jsx` |
| Monthly schedule | `src/components/MonthlySchedule.jsx` |
| Yearly breakdown / Mortgage Timeline | `src/components/YearlyBreakdown.jsx` |
| Tab navigation | `src/components/Tabs.jsx` |
| App restructure (tabs, dates, terms, ARM fix, persistence) | `src/App.jsx`, `src/index.css` |
| Guest persistence (new keys) | `src/lib/guestStorage.js` |
| Signed-in persistence | `src/lib/mortgageApi.js` (+ `mortgageApi.test.js`) |
| Import callback | `src/components/auth/ImportOffer.jsx` (`onImported`) |
| Row mapper now carries dates | `src/lib/importGuestState.js` |

## Decisions (all per the plan or noted here)

- **Overview is the landing tab.** Calculator, Payment Schedule, Yearly
  Breakdown are the other built tabs. Extra Payments, Equity, Scenarios,
  Refinance & Tools, Payments & Reports render as **disabled** buttons
  labeled "Planned" — never as buttons that look functional but do nothing.
- **Scenario selector moved to the tab bar** (still `data-testid=
  "select-schedule-scenario"`). It still drives hero, at-a-glance, compare
  cards, chart, dashboard, and both schedule views together (Phase 1 fix
  (b) preserved). The old annual table left the Calculator tab; its
  testid pattern (`row-amortization-<scenario>-<year>`) now lives on the
  Yearly Breakdown rows.
- **"Paid to date" is scheduled, not actual.** `dashboardSummary` counts
  scheduled payments whose due dates (from the first payment date) have
  passed. The dashboard says "Projected figures. No payments have been
  recorded yet" in plain language. Actuals + a moving payoff date arrive
  with payment tracking (Phase 8). Original and updated payoff dates are
  shown side by side and are identical until then.
- **Loan start date + first payment date inputs** (Calculator → Loan
  dates). Defaults: start = today (new-purchase mode), first payment =
  one month after the start month, day 1 (the engine's convention).
  Editing the start date moves the first payment until the user edits
  the first payment directly, after which it is pinned. The engine
  schedule itself still anchors monthly rows to the start month (the
  golden payoff dates are unchanged); the first payment date is stored
  and drives the dashboard's due-date counting.
- **Terms:** 10/15/20/25/30 + Custom (integer years 1–40; schema cap is
  40). The 15/30 compare cards are unchanged presets.
- **Home value is a manual input** (Overview, defaults to purchase
  price). Yearly breakdown holds it flat — appreciation is 0% until
  Phase 5, and the table says so. Appreciation never changes the
  balance (tested).
- **Monthly schedule:** years collapsed by default (year 1 open), year
  filter, expand/collapse all, CSV export (full 360 rows, cumulative
  columns) via Blob download. Only expanded years render rows, so the
  DOM never holds 360 rows at once.
- **Yearly breakdown columns:** beginning balance, scheduled payments,
  extra, principal, interest, total paid, ending balance, cumulative
  principal/interest, estimated home value, equity, balance % of
  original, payments remaining. Each year expands to its 12 months.
  Column totals reconcile to the schedule totals within the rounding
  seam (≤ a few cents; asserted in tests).
- **Copy:** the topbar line is now true per tier — config-off keeps
  "Your numbers stay on this device"; guests (auth on) see "Your numbers
  stay in this browser — sign in to save them to your account"; signed-in
  users see "Saved to your account" plus a live save status
  (Loading…/Saving…/Saved/Save failed).
- **Persistence:** guests save all inputs (incl. dates, term, home
  value) to `mortgage-platform/v1`; signed-in users autosave (800 ms
  debounce, skips unchanged state) to their most recent active
  `mortgages` row + annual-extra rule (replaced wholesale) +
  `home_value_assumptions` row. Load adopts the saved row only when one
  exists; autosave waits for the load to answer first so defaults can
  never create a stray row. ARM settings are NOT in the Phase 2 schema,
  so they stay local-only (noted in code + here; the UI does not claim
  they are saved).
- **No behavior change to the calculator numbers:** defaults still
  $2,752/mo total, $2,177 P&I, $340,000 loan, Dec 2056 payoff
  (golden tests unchanged and passing). `mortgage.html` keeps `noindex`.

## Bug fixed along the way (pre-existing, found while wiring Phase 3)

**ARM was broken on live `main`.** `App.jsx` passed the ARM config as
`{ fixedMonths, interval, change, cap }`, but the engine's `validateArm`
requires `{ initialRatePct, fixedYears, adjustEveryMonths, changePp,
lifetimeCapPct }` — `buildSchedule` threw `arm.fixedYears must be a
finite number` whenever ARM was enabled, crashing the app. Verified
with node against the remote engine before fixing. Fixed in `App.jsx`
(both call sites, via a shared `armParams` memo) and covered by a UI
test (toggle ARM → ARM card renders, no crash; ARM scenario selectable).
No engine change was needed — the engine shape was the documented one.

## Build

`npm install --legacy-peer-deps` (same quirk as Phase 1/2), `npm test`
(236 passing), `npm run build` → `dist/assets/index-CKYhZyKe.js`
(529,780 bytes) + `index-BzBBJ5qh.css` (39,679 bytes), copied into the
repo's `assets/` with `mortgage.html` updated to the new hashed
filenames. Old bundles are left in `assets/` (same as prior phases;
Pages serves only the named files).

## Live verification (Dec 8, 2026)

Built with NO env vars, so the live build is the config-off state.
After push + Pages deploy lag, https://sethmitzel.com/mortgage.html
(with a cache-busting query) must render: Overview landing with the
projected dashboard ($340,000 loan, $425,000 value, $85,000 equity,
Dec 2056 payoff, 0 of 360 payments), Calculator tab at the defaults
($2,752/mo, $2,177 P&I, $340,000 loan, Dec 2056), monthly schedule and
yearly breakdown tabs rendering, 10/20/25/custom terms, loan-date
inputs, tab navigation with Planned tabs disabled, no sign-in button,
no guest banner.

## Still blocked on project creation (unchanged from Phase 2)

No `sethmitzel-mortgage` project, no Pro/billing, no applied
migrations, no auth configuration, no deployed Edge Function. The
signed-in save/load path (`mortgageApi.js`) has **never run against a
real database** — only mocked tests. Once the project exists, the
Phase 2 runbook steps still apply, plus a Phase 3 check: sign in with
two accounts, verify each sees only their own mortgage row, verify
autosave creates/updates exactly one active row, and verify the guest
import adopts the imported row (known edge: if the user edits the
calculator after sign-in but before clicking the one-click import, the
autosave may already have created a row, so the import creates a
second one; the load then adopts the newest — the imported guest
numbers. Not data loss, but worth a manual look).

## Notes

- `src/components/AmortizationTable.jsx` (Phase 1) is no longer
  imported by `App.jsx` — `YearlyBreakdown.jsx` supersedes it with the
  full column set. The file is kept as-is for now.
