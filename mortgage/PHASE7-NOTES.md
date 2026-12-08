# Phase 7 — Refinancing + Affordability + Additional Tools: Build Notes

**Date:** December 8, 2026
**Base:** remote `main` at `3537515` (Phase 6 notes). Re-fetched before work and again before push.
**Tests:** `npm test` in `mortgage/` — **439 passing** (375 baseline + 64 new:
22 engine in `tests/phase7.test.js`, 11 tool-input lib in
`src/lib/toolInputs.test.js`, 2 guestStorage in `src/lib/guestStorage.test.js`,
17 UI in `tests/phase7-ui.test.jsx`, 12 typing-crash in
`tests/typing-crash.test.jsx`). No Supabase project exists yet; the
signed-in tool persistence is exercised only by mocked tests (see "Still
blocked" below).

## What was built

| Area | Files |
|---|---|
| Engine: `refinance` keep-term (`newTermMonths`), `affordability` budget cap + `bindingCap`, `pmiRemovalEstimate`, `recast`, `closingCostEstimate`, `taxIncreaseImpact` | `src/engine/mortgage-engine.js` |
| Tool-input lib (defaults, whole-object sanitizers, loan prefill) | `src/lib/toolInputs.js` (new) |
| Refinance & Tools tab (11 tools, one engine) | `src/components/RefinanceTools.jsx` (new) |
| Tab enabled | `src/components/Tabs.jsx` (`refinance` built) |
| App wiring (tool state, account-load merge, signed-in local persistence) | `src/App.jsx` |
| Guest persistence (tool keys in the versioned key + signed-in merge-write) | `src/lib/guestStorage.js` |
| Refinance preset now navigates to the tab | `src/components/Scenarios.jsx`, `src/lib/scenarios.js` |
| Styles | `src/index.css` (Phase 7 section) |
| Goldens | `mortgage/GOLDEN.md` (Phase 7 section) |
| Runbook check for the tool inputs | `docs/phase2-runbook.md` ("Phase 7 check") |

## Decisions (all per the plan or noted here)

- **Engine first, same conventions.** `refinance`, `affordability`, and
  `payoffTargetPayment` already existed (Phase 1 stubs were implemented
  with their tests in `tests/tools.test.js` before this phase — the
  engine contract check found them live, not throwing). Phase 7 extends
  them instead of replacing them: `refinance` takes an optional
  `newTermMonths` (the keep-remaining-term comparison calls the same
  function twice — once with the new term, once with
  `newTermMonths = remainingMonths`), and `affordability` takes an
  optional `maxMonthlyBudgetCents` plus a new `bindingCap` return
  (`front-end` / `back-end` / `budget`). The four new functions
  (`pmiRemovalEstimate`, `recast`, `closingCostEstimate`,
  `taxIncreaseImpact`) are pure engine functions in cents, following the
  float-loop / output-boundary conventions. No existing engine test
  changed.
- **The total-interest comparison is on screen next to the monthly
  savings — by construction.** The Refinance tab shows a three-row table
  (Stay / Restart / Keep-term) with total interest and interest saved in
  every row, plus a note that names the restart-vs-keep-term gap in
  dollars. A lower payment is never presented alone. When the restart
  saves monthly but costs more total interest, the note says so in plain
  language with the dollar figure.
- **Small tools share the Phase 4/5/6 logic, never duplicate it.**
  Biweekly calls `extraPlanSummary` with a biweekly rule (the planner's
  own model — half the payment every 14 days from the start date, third
  half-payments to principal). Rate/down comparison calls
  `compareScenarios`. The ARM simulator calls `buildSchedule` with the
  Calculator's ARM model. PMI removal reads the schedule's own monthly
  rows (beginning balance = ending + principal + extra, the
  `yearlySummary` convention) against the 80% threshold, so it can never
  disagree with the schedule's PMI column. Interest summary reads the
  active schedule + baseline. Payoff target uses `payoffTargetPayment`
  plus `extraPlanSummary` for the interest saved.
- **PMI basis is the original home value**, the same basis the
  calculator models PMI on — the tab says so and notes a re-appraisal
  at today's value can remove PMI sooner. A real amortizing schedule
  always crosses 80% before payoff, so the "never removes" branch is
  defensive and is pinned with a schedule-shaped (interest-only) input.
- **Refinance defaults are whole dollars** ($2,177/mo payment, like
  every other money input in the app), so the UI goldens differ by cents
  from the engine goldens, which use the exact $2,177.06 payment:
  savings $246.52 vs $246.58, staying interest $443,720.00 vs
  $443,741.60. Both are pinned and the difference is documented in
  GOLDEN.md — it is the input rounding, not a math error.
- **Persistence, both tiers.** Guests: the `refinance` /
  `affordability` / `tools` keys live in the versioned
  `mortgage-platform/v1` key (whole-object sanitizers in
  `toolInputs.js`; a corrupt entry falls back to the tool defaults).
  Signed-in: NO new table and NO new migration — no Phase 2 table fits
  throwaway tool inputs, so the account save/load path ignores these
  keys entirely. Signed-in users keep them locally instead: App
  preserves the tool keys across the account load (the save baseline is
  the merged state, so adopting the row never triggers a spurious
  autosave), and a `saveToolInputs` merge-write updates only the tool
  keys of an EXISTING guest entry — it never creates one, so tool use
  can never trigger the import offer for a user with no guest state.
  Residual gap, stated plainly: a signed-in user with no guest entry
  keeps tool inputs in memory for the session only. The guest → account
  import also ignores the tool keys (it maps mortgage fields only);
  `handleImported` preserves the in-state tool keys across the import.
- **Typing-crash rule followed (commit 43da7c2).** Every engine call in
  the tab is gated on the validity of the inputs it reads, with a
  try/catch fallback that renders the empty state instead of throwing
  during render. Clearing a MoneyInput yields 0, which is invalid for
  the fields that need a positive value; clearing a SuffixInput clamps
  to 0% (the Calculator's own convention) and still computes. Twelve
  new typing-crash tests cover clearing the refinance balance, payment,
  new rate, and remaining months; the affordability income and budget;
  the payoff-target years; the recast lump; the new tax; a closing-cost
  amount; the ARM rate; and the comparison rate.
- **Current balance as of today** (recast, "Use current loan") is read
  off the active schedule's rows using the dashboard's due-date
  convention: a payment counts once its due date (starting at the first
  payment date, the month after the start month) has passed — not at
  the first schedule row. A loan starting today has paid nothing, so
  the balance is the starting loan. (An earlier draft counted the first
  schedule row and was off by one month's principal — caught by the
  recast UI test.)
- **No behavior change to the calculator numbers:** defaults still
  $2,752/mo total, $2,177 P&I, $340,000 loan, Dec 2056 payoff (golden
  tests unchanged and passing). `mortgage.html` keeps `noindex`.

## Goldens (default loan, Dec 8, 2026 start; see GOLDEN.md)

- Refinance (UI defaults): new payment $1,930.48, savings $246.52/mo,
  staying interest $443,720.00, new interest $354,972.80, saved
  $88,747.20, break-even 21 mo.
- Refinance keep-term vs restart (year-5 loan, $318,731.16, 300 mo left):
  restart $1,809.72 / $332,768.04 / $1,618.80 saved / 14 mo break-even;
  keep-term $1,957.29 / $268,455.84 / $65,931.00 saved / 23 mo. Restart
  costs $64,312.20 more interest for $147.57/mo less payment.
- Affordability: max price $385,115.12, max loan $300,115.12, front-end
  DTI binds. With a $2,000/mo budget: max price $307,548.12, budget binds.
- Payoff target 20 yr: $382.98/mo extra, Dec 2046, $169,334.54 saved.
- PMI removal (10% down): month 97, Dec 2034, $10,752 total PMI.
- Biweekly: $1,088.53 half-payment, Nov 2050, $106,228.72 saved.
- Recast $10,000: new payment $2,113.03, $64.03/mo saved, $13,050.80
  interest saved.
- Closing costs: $6,000 line items, $91,000 cash to close.
- Tax $5,100 → $5,610: total $2,752.06 → $2,794.56, +$42.50/mo.
- Rate/down comparison: rate 5.625% saves $79,137.18; down 10% costs
  $55,467.57 more interest.
- ARM simulator: initial $2,011.23, $2,059.50 after the first adjustment
  (month 61), highest $2,775.65, total interest $532,247.83 vs $443,740.62
  fixed.
- Interest summary: $443,740.62 total interest, 130.5% of the loan,
  $14,791.35/yr.

## Build

`npm install --legacy-peer-deps` (same quirk as Phase 1/2/3/4/5/6), `npm test`
(439 passing), `npm run build` → `dist/assets/index-<hash>.js` +
`index-<hash>.css`, copied into the repo's `assets/` with `mortgage.html`
updated to the new hashed filenames. Old bundles are left in `assets/`
(same as prior phases; Pages serves only the named files).

## Live verification (Dec 8, 2026) — PUSH PENDING, NOT LIVE YET

Built with NO env vars, so the live build is the config-off state.
**The push did NOT happen:** the GitHub connector snapshot-push
(`github push-files`, 23 files from `~/workspace/mortgage-phase7-push`)
asked for write approval and the approval timed out
(`approval_expired`, approval id
`connector-attempt-9f9c657b32e56e69378e5882851ed92d6ca4c05103e2581103a01342246cefa9`)
— the action was not performed and no commit was created. Per the
approval rules the push must NOT be retried until the user asks for it
again; when they do, re-run the same `github push-files` command with
the staged dir and paths file (they are still in place and valid), then
re-fetch remote HEAD first in case it moved again.

Staged and ready: `~/workspace/mortgage-phase7-push/` (23 files,
1.1M), manifest `/tmp/mortgage-phase7-paths` (23 NUL-delimited entries),
new bundle `assets/index-Ca-CcB9U.js` (642,282 bytes, SHA-256
`e43a73ff29392d247855c298aee3bea07973951d9db98b9428acc54f25289608`)
+ `assets/index-B5gN1Uf_.css` (46,306 bytes, SHA-256
`d2c9d980c388d9811ee648707df87d5844a569f6e55ba8643a86826754ed3a03`).
Remote head at staging time was `8ec79e9` (Congress bills — touches no
mortgage/assets file).

Once the push lands, verify against the LIVE bytes: the deployed
`mortgage.html` (cache-busted fetch) must reference
`assets/index-Ca-CcB9U.js` + `index-B5gN1Uf_.css`, and the downloaded
live bundle must be SHA-256 identical to the build output above (allow
~1–2.5 min for the Pages deploy).
Live-browser rendering (to be confirmed by the coordinator — this
worker has no live browser): Refinance & Tools tab enabled, refinance
defaults $1,930 / $247 saved / $443,720 staying interest / $354,973 new
interest / $88,747 saved / 21 mo break-even, affordability defaults
$385,115 max price, calculator defaults unchanged ($2,752/mo total,
$2,177 P&I, $340,000 loan, Dec 2056 payoff).

## Deliberately left out

- **Refinance "apply to calculator".** Like Phase 6's apply-to-calculator
  gap, there is no "make this refinance my loan" action — the refinance
  is a comparison, and applying it would mutate the original mortgage.
  Same small follow-up shape if the owner wants it.
- **Rate/down comparison as saved scenarios.** The comparison is a
  read-only table on the current loan; saving either row as a named
  scenario is a Scenarios-tab action the owner can take from there.
- **PMI removal via re-appraisal.** The estimator uses the original
  home value (the calculator's PMI basis). Modeling removal at today's
  appraised value would need an appraisal-value input and a lender
  rule the app does not model — the tab notes the gap instead.
- **Interest summary chart.** The summary is figures only; a visual
  was not in the plan's Phase 7 item list.

## Still blocked on project creation (unchanged from Phase 2/3/4/5/6)

No `sethmitzel-mortgage` project, no Pro/billing, no applied
migrations, no auth configuration, no deployed Edge Function. The
guest tool persistence and the signed-in local tool persistence have
**never run against a real database** — only mocked tests — and the
account path deliberately writes nothing for tools, so there is no
database behavior to verify for them. Once the project exists, the
Phase 2 runbook steps still apply, plus the new "Phase 7 check" section
in `docs/phase2-runbook.md` (tool-input survival across sign-in,
merge-write scope, no spurious import offer, guest reload). No new
migration was needed for Phase 7.
