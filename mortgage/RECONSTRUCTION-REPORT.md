# Phase 1 Reconstruction Report — Mortgage Calculator (Dec 8, 2026)

Phase 1 of the mortgage planning platform: source reconstruction, calculation
engine extraction, and automated tests. The calculator at
`sethmitzel.com/mortgage.html` is now built from real source instead of a
single committed minified bundle.

## What was built

- `mortgage/` — new Vite + React 19 + Tailwind v4 project in the repo:
  `src/App.jsx` and `src/components/` (the UI port), `src/engine/`
  (the calculation engine), `tests/` (the Vitest suite), `sql/` (the
  Phase 2 schema draft, unapplied), `GOLDEN.md`, `BUILD-NOTES.md`, this file.
- `mortgage/src/engine/mortgage-engine.js` — framework-free pure ES module,
  zero dependencies. Ten functions: `monthlyPayment`, `buildSchedule`,
  `yearlySummary`, `applyExtraPayments`, `payoffDate`, `equityProjection`,
  `compareScenarios`, `refinance`, `affordability`, `payoffTargetPayment`.
  The UI never computes balances itself.
- `assets/index-6DFOXzGu.js` / `assets/index-DQQLmltM.css` — the rebuilt
  bundle (252 KB JS, down from 344 KB; TanStack Query and wouter removed).
  The old bundle `assets/index-qYILjCq8.js` remains in the repo as an
  orphan (snapshot pushes cannot delete files); nothing references it.
- `mortgage.html` — script/link tags updated to the new hashed filenames.
  No other change to the shell.

## Verification

- `npm test` (`vitest run`) in `mortgage/`: **6 files, 156 tests, 156 passed,
  0 failed.** Golden values reproduce the audit plan §1.5 independent
  Decimal reference exactly (P&I $2,177.06/mo, total P&I $783,740.62,
  total interest $443,740.62, escrow $575.00, payoff Dec 2056; 15-yr
  interest $197,332.19; +$1,000/yr extra → 324 mo, interest $390,753.22).
- Built-bundle smoke test (jsdom render of the shipped bundle): all default
  figures render correctly ($2,752/mo, $2,177 P&I, $575 escrow, $340,000
  loan, $783,741 / $443,741, Dec 2056, 15-yr card $3,560 / $197,332 /
  Dec 2041; inputs 425,000 / 85,000 / 5,100 / 1,800, comma-formatted).
- Interaction smoke test on the shipped bundle: extra $1,000/yr moves
  At-a-glance to the active schedule ($390,753 interest, Dec 2053 payoff)
  with the $443,741 baseline shown as comparison; switching the scenario
  selector to 15-year drives the whole results column (hero $3,560,
  interest $197,332).
- Live verification after push: bundle hash confirmed served; thum.io
  screenshot of the live page confirmed the render (see deploy notes).

## Intentional behavior changes (only these two)

Both are the §1.5 fixes the plan recommended — nothing else changed:

1. **At-a-glance follows the active strategy.** Previously the headline
   totals always showed the no-extra baseline even when extra payments were
   entered. Now they show the active (with-extra) schedule, with the
   baseline shown below as a comparison line.
2. **Scenario selector drives the whole results column.** Previously the
   dropdown changed only the amortization table while the hero, At-a-glance,
   and compare cards stayed on the current term. Now it drives hero,
   At-a-glance, the compare-card "Current" marker, the chart, and the
   table. Compare cards are display-only (no click handlers).

Also fixed as part of the port: the UI's test file had two assertions
written against the stub engine's shapes (`payoffDate().payoffDateLabel`,
`monthlyPayment(0, …) === 0`); they now assert the real engine's documented
contract (`payoffDate()` returns `{ iso, label }`; `monthlyPayment`
throws `RangeError` on non-positive principal or term). No app behavior
changed — only the tests.

## Known limitations / seams (documented, not hidden)

- **Rounding seam (~$1 max).** The monthly loop runs in float dollars
  exactly like the original app, converting to integer cents only at
  output boundaries — this is what reproduces the live totals exactly.
  Rounding each month's interest to the cent inside the loop was tried
  and rejected: it drifted 30-yr total interest to $443,739, $2 off the
  live $443,741. Consequence: the sum of the 360 independently-rounded
  monthly payments ($783,741.60) exceeds the displayed total
  ($783,740.62) by 98¢, and one row's payment can differ from
  principal + interest by ≤1¢. Yearly rows are aggregated from unrounded
  float rows, so yearly column totals match displayed totals within 1–2¢.
  Worst measured case: −160¢ on a 0% loan.
- **`payoffTargetPayment` rounds the exact difference UP** (e.g. $382.98,
  not $382.97) because the plain difference pays off in 241 months, not
  240. Verified to hit the target month.
- **Refinance `totalInterestRemaining` is a $0.98 approximation**
  (payment × remaining months − balance vs the exact schedule interest).
- **The old bundle is orphaned, not deleted** (see above).

## Deferred (unchanged from the plan)

No backend, no auth, no database — Phase 2. Statement OCR and AI
narration remain cut. The draft schema in `mortgage/sql/` is unapplied.
