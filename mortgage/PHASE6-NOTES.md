# Phase 6 — Scenario Comparison: Build Notes

**Date:** December 8, 2026
**Base:** remote `main` at `03011a1` (Phase 5 notes). Re-fetched before work and again before push.
**Tests:** `npm test` in `mortgage/` — **375 passing** (325 baseline + 50 new:
27 engine + lib in `tests/phase6.test.js`, 11 UI in `tests/phase6-ui.test.jsx`,
5 typing-crash, 4 mortgageApi, 2 importGuestState, 1 guestStorage DEFAULTS
update). No Supabase project exists yet; the signed-in save/load code is
exercised only by mocked tests (see "Still blocked" below).

## What was built

| Area | Files |
|---|---|
| Engine: `scenarioComparison` (per-scenario extra plans + appreciation, balance/equity at a selected year) | `src/engine/mortgage-engine.js` |
| Scenarios lib (snapshots, names, validation, DB mapping, presets, sanitize) | `src/lib/scenarios.js` (new) |
| Scenarios tab + comparison table + editor + presets | `src/components/Scenarios.jsx` (new) |
| Tab enabled | `src/components/Tabs.jsx` (`scenarios` built) |
| App wiring (scenarios in inputs, tab render) | `src/App.jsx` |
| Guest persistence (scenarios in the versioned key) | `src/lib/guestStorage.js` |
| Signed-in persistence (scenarios read/write) | `src/lib/mortgageApi.js`, `src/lib/importGuestState.js` |
| Styles | `src/index.css` (Phase 6 section) |
| Goldens | `mortgage/GOLDEN.md` (Phase 6 section) |
| Runbook check for scenarios | `docs/phase2-runbook.md` ("Phase 6 check") |

## Decisions (all per the plan or noted here)

- **Engine first, same conventions.** `scenarioComparison(baseInput,
  scenarios, options)` extends the existing `compareScenarios` contract
  instead of replacing it (the old function and its tests are untouched).
  Each scenario may carry its own engine extra rules (`extraRules` — an
  empty array explicitly means no extras, and clears a base annual
  extra), its own home-value base, and its own appreciation assumption
  (`appreciationPct` / `appreciationByYear`, falling back to the options'
  assumption). Balance/equity at the compare year come from the Phase 5
  `equityProjection` over the schedule's yearly balances, so the table
  agrees with the Equity tab; past a scenario's payoff the balance is $0
  and the value keeps appreciating. Monthly total = P&I + escrow + the
  first month's PMI. Interest saved / years saved are measured against
  the Base row — so a copy identical to the base correctly saves $0.
- **Scenarios are copies, never mutations.** A scenario snapshots price,
  down, rate, term, tax, insurance, PMI, the full extra-payment rule set,
  and the appreciation assumption (base + per-year overrides) — deep
  copies, so editing a scenario's plan can never touch the base (tested
  at lib level and in the UI: editing a copy's price leaves the Calculator
  tab at $2,752/mo, $2,177 P&I, $340,000 loan, Dec 2056 payoff). The
  "original never mutated" proof is a UI test, not just a unit test.
- **Extra-plan and appreciation capture.** Saving the current loan
  snapshots both. The editor also has "Use current extra plan" / "Clear
  extra plan" / "Use current appreciation" actions, so a scenario can
  re-capture the live plan later. UI-tested: a $200/mo plan saved into a
  scenario keeps its Aug 2050 payoff and $56,600 extra after the base
  plan is cleared (and then shows the $110,616 saving against the
  no-extra base).
- **Unique names enforced in the UI, not by a crash.** `validateScenarioName`
  rejects empty, over-long (>60 chars), and duplicate names
  (case-insensitive, whitespace-trimmed) with a clear message; a rejected
  rename leaves the old name in place. The DB unique constraint on
  `(mortgage_id, name)` is the backstop, not the user experience.
- **Presets.** 15 vs 30 (same loan, two terms), different rates (±1 pp),
  different down payments (10% vs 30%), different prices (±10%, down
  payment scaled so the down % stays the same). Applying a preset skips
  names already saved and says so. Refinance is NOT a preset: it renders
  as a disabled "Coming with Phase 7" card, never a dead button.
- **No new migration.** The Phase 2 `scenarios.overrides` jsonb column
  already holds the whole snapshot (money in cents, rates as numeric
  percent, engine extra rules, `appreciation_rules` jsonb in the same
  shape as `home_value_assumptions`). No new RLS policy: the owner policy
  on `scenarios` already scopes rows through the parent mortgage.
- **Persistence, both tiers.** Guests: the scenario list lives in the
  versioned `mortgage-platform/v1` key (sanitized as a whole — corrupt
  entries and duplicate names are dropped, never half-loaded; capped at
  20). Signed-in: load fetches the `scenarios` rows with the mortgage,
  autosave replaces them wholesale (delete + insert, like the extra
  rules), and the guest → account import inserts them too.
- **Typing-crash rule followed (commit 43da7c2).** Every new input is
  guarded the same way: the comparison is gated on the App-level
  `blocked` flag, each scenario is validated before it reaches the
  engine, an invalid scenario renders as an invalid row (never passed
  to the engine), and the engine call has a per-scenario fallback so
  one bad copy can never take the table down. Five new typing-crash
  tests cover clearing the scenario price, a price below the down
  payment, clearing the rate (clamps to 0%), an out-of-range term
  (clamps to 40 yr), and clearing the appreciation rate (clamps to −10%).
- **No behavior change to the calculator numbers:** defaults still
  $2,752/mo total, $2,177 P&I, $340,000 loan, Dec 2056 payoff (golden
  tests unchanged and passing). `mortgage.html` keeps `noindex`.

## Goldens (default loan, compare year 5, 3% appreciation; see GOLDEN.md)

- Base: $2,177.06 P&I / $2,752.06 total, $443,740.62 interest, Dec 2056,
  balance $318,731.16, equity $173,960.32.
- 15-year: $2,985.18 / $3,560.18, $197,332.19 interest, $246,408.43 saved,
  Dec 2041, 15 yrs saved, balance $261,433.50, equity $231,257.98.
- Rate 5.625%: $1,957.23 P&I, $79,137.18 saved.
- Down 10% (PMI $112): $3,136.19 total/mo, −$55,467.57 saved.
- Monthly $200 extra: $110,616.34 saved, $56,600 extra, Aug 2050, 6.33 yrs saved.
- Price −10%: $44,374.07 saved, year-5 value $443,422.33 (own price as base).
- Year 1: Base $336,288.97 / $101,461.03. Year 30: 15-year balance $0,
  value $1,031,586.55.

## Build

`npm install --legacy-peer-deps` (same quirk as Phase 1/2/3/4/5), `npm test`
(375 passing), `npm run build` → `dist/assets/index-<hash>.js` +
`index-<hash>.css`, copied into the repo's `assets/` with `mortgage.html`
updated to the new hashed filenames. Old bundles are left in `assets/`
(same as prior phases; Pages serves only the named files).

## Live verification (Dec 8, 2026)

Built with NO env vars, so the live build is the config-off state.
Pushed as commit `6c64b117569174fed4c2e3411f23df8f99ea7c94` (23 files via the GitHub connector
snapshot-push); Pages deployed the new bundle within ~2.5 minutes.

Verified against the LIVE bytes: the deployed `mortgage.html`
(cache-busted fetch) references `assets/index-Dd_MHFO4.js` +
`index-D9OJEUR5.css`, and the downloaded live bundle is SHA-256
identical (`54c31fc196791cf6f1aaa6695cbebc6744538a8b63bade2a4eff56419f6ac106`)
to the build output (595,528 bytes); the live CSS matches too
(`d9ef53f59c38555d0a62ca5825531d3039e40eb8b54a762e411a7452d6c04516`).
Live-browser rendering (to be confirmed by the coordinator — this
worker has no live browser): Scenarios tab enabled, base row $2,177 /
$2,752 / $443,741 / Dec 2056 with Year 5 balance $318,731 and equity
$173,960, 15 vs 30 preset shows the 15-year row at $2,985 / $3,560 /
$197,332 / $246,408 saved / Dec 2041, refinance preset disabled with
"Coming with Phase 7", calculator defaults unchanged ($2,752/mo total,
$2,177 P&I, $340,000 loan, Dec 2056 payoff).

## Deliberately left out

- **Apply-to-calculator.** There is no "make this scenario my loan"
  action — scenarios are comparisons, and applying one would mutate
  the original mortgage the phase is built around never touching. If
  the owner wants it, it is a small Phase 7-adjacent addition (copy a
  scenario's fields back into inputs, with a confirmation).
- **Scenario charts.** The table carries the comparison; a visual
  (balance lines per scenario) was not in the plan's Phase 6 item list.
- **Multi-mortgage scenario sets.** Scenarios belong to the one active
  mortgage (Phase 3 scope); switching mortgages is a later phase.
- **Refinance scenarios.** Marked "Coming with Phase 7" by design —
  the Refinance tab owns the new-rate / new-term / closing-cost model.

## Still blocked on project creation (unchanged from Phase 2/3/4/5)

No `sethmitzel-mortgage` project, no Pro/billing, no applied
migrations, no auth configuration, no deployed Edge Function. The new
scenario save/load path and the import's scenario inserts have **never
run against a real database** — only mocked tests. Once the project
exists, the Phase 2 runbook steps still apply, plus the new "Phase 6
check" section in `docs/phase2-runbook.md` (two-account scenario
check, unique-name constraint check, foreign-key / cascade checks).
No new migration is needed for Phase 6 — the `overrides` jsonb column
already exists in the Phase 2 migration.
