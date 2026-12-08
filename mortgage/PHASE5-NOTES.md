# Phase 5 — Home Equity Tracker: Build Notes

**Date:** December 8, 2026
**Base:** remote `main` at `43da7c2` ("Fix typing crash"). Re-fetched before work and again before push.
**Tests:** `npm test` in `mortgage/` — **325 passing** (286 baseline + 39 new:
14 engine + lib, 14 UI, 5 typing-crash, 1 guestStorage, 4 mortgageApi,
1 importGuestState — plus updates to the Phase 3 tab test and the
import insert counts). No Supabase project exists yet; the signed-in
save/load code is exercised only by mocked tests (see "Still blocked"
below).

## What was built

| Area | Files |
|---|---|
| Engine: per-year appreciation in `equityProjection`, passthrough in `yearlyBreakdown` | `src/engine/mortgage-engine.js` |
| Assumptions lib (sanitize, DB mapping, describe, validate) | `src/lib/equityAssumptions.js` (new) |
| Equity tab + 3-series SVG chart | `src/components/Equity.jsx`, `src/components/EquityChart.jsx` (new) |
| Tab enabled | `src/components/Tabs.jsx` (`equity` built) |
| App wiring (shared assumption, defaults) | `src/App.jsx` |
| Guest persistence (rate + per-year map in the versioned key) | `src/lib/guestStorage.js` |
| Signed-in persistence (appreciation_rules read/write) | `src/lib/mortgageApi.js`, `src/lib/importGuestState.js` |
| Styles | `src/index.css` (Phase 5 section) |
| Runbook check for the assumption set | `docs/phase2-runbook.md` ("Phase 5 check") |

## Decisions (all per the plan or noted here)

- **One shared appreciation assumption.** The base rate (default 3%)
  + per-year overrides live in App inputs and drive the Equity tab,
  the Yearly Breakdown's estimated-value/equity columns, and the Extra
  Payments yearly table — so every tab agrees. The Dashboard's home
  value hint now points at the Equity tab instead of saying
  appreciation "arrives in a later phase."
- **Per-year overrides are a map, not a list.** `{ "1": 0, "2": 6 }`
  keyed by 1-based loan year: duplicate years are impossible by
  construction, and the shape is exactly the `appreciation_rules`
  jsonb the Phase 2 migration already defines (`{ default_percent,
  per_year: {...} }`). **No new migration was needed.**
- **Engine first, same conventions.** `equityProjection` takes an
  optional `appreciationByYear` map; a listed year uses its own rate,
  every other year uses the uniform rate, compounding once per year
  from the base value. With no overrides the value is the exact
  `Math.pow` form the existing goldens pin (verified: year 30 stays
  $1,031,586.55); with overrides it is the running product of each
  year's own factor, rounded to cents once per year. Appreciation
  NEVER changes the balance — tested at −5%, 0%, 2%, 10% and with
  mixed per-year overrides, including a negative year (value falls).
- **The split is shown separately, never blended.** Milestones show
  "Equity up $X since today — $Y from paying down the loan, $Z from
  home value growth" as two separate figures, and the yearly table
  keeps principal reduction (from the original loan amount) and
  appreciation (from the current estimated value) in separate columns
  with the bases stated underneath. The engine identity holds: equity
  = initial equity + principal reduction + appreciation.
- **"Appreciation is an assumption, not a guarantee" labeling** is on
  the tab's disclaimer and in the Yearly Breakdown note: home values
  can stay flat or fall, past growth does not predict future growth,
  appreciation never changes the mortgage balance, projections are
  estimates for planning, not a promise of future value.
- **Projection base is the current estimated value.** The projection
  grows today's manual value forward from loan year 1 — the same
  convention Phase 3's yearly table already used (flat value, 0%).
  For a new purchase (start date today) this is exact; for a loan
  that started in the past, early loan years are shown on the same
  basis so the series stays comparable — the tab's intro says the
  projection starts from the current estimated value. Balances always
  come from the active schedule, so an extra-payment plan shows up as
  faster equity growth.
- **Typing-crash rule followed (commit 43da7c2).** Every new input is
  guarded the same way: the Equity tab's engine calls are gated on
  `invalid` (the App-level `blocked`), home value is clamped to
  ≥ 1 cent and a cleared value shows the empty state instead of a
  degenerate projection, per-year rows outside the loan term are
  excluded from the engine call and surfaced as a validation error,
  a negative year key is clamped to 1 in the editor (a negative key
  would throw inside the engine), and a year that already has a row
  is ignored on edit (no silent merge). Five new typing-crash tests
  cover clearing the home value, clearing the base rate, clearing a
  per-year rate, an out-of-term year, and a negative year.
- **Persistence, both tiers.** Guests: rate + per-year map in the
  versioned `mortgage-platform/v1` key (rate clamped to [-10, 20];
  corrupt map falls back to no overrides; a Phase 4 save loads as
  the 3% default). Signed-in: the assumption set is written to
  `home_value_assumptions.appreciation_rules` on autosave (previously
  the app wrote `{}`) and read back on load; the guest → account
  import now inserts the home-value row too (previously it saved no
  home-value row at all, so a guest's value and assumption were lost
  on import). No new RLS policy: the owner policy on
  `home_value_assumptions` already scopes rows through the parent
  mortgage.
- **No behavior change to the calculator numbers:** defaults still
  $2,752/mo total, $2,177 P&I, $340,000 loan, Dec 2056 payoff (golden
  tests unchanged and passing). `mortgage.html` keeps `noindex`.

## Goldens (default loan; see GOLDEN.md for the full table)

- 3% (default): Year 1 $437,750.00 / $336,288.97 / $101,461.03;
  Year 5 $492,691.48 / $318,731.16 / $173,960.32; Year 10 $571,164.46 /
  $289,136.86 / $282,027.60; Year 30 $1,031,586.55 / $0 / $1,031,586.55.
  Split vs today, year 1: $3,711.03 principal + $12,750.00 appreciation.
- Per-year (3% base, Year 1 at 0%, Year 2 at 6%): Year 1 $425,000.00;
  Year 2 $450,500.00; Year 3 $464,015.00; Year 5 $492,273.51.
- Note: GOLDEN.md's plan §1.5 equity table used December balances
  (month 13/61/121); this app's yearly rows end one month earlier
  (months 1–12 = Dec 2026–Nov 2027), so year 1 is $336,288.97 here
  vs $335,968.51 there. The Phase 5 goldens record what the app
  shows; the difference is one month of principal, not an error.

## Build

`npm install --legacy-peer-deps` (same quirk as Phase 1/2/3/4), `npm test`
(325 passing), `npm run build` → `dist/assets/index-<hash>.js` +
`index-<hash>.css`, copied into the repo's `assets/` with `mortgage.html`
updated to the new hashed filenames. Old bundles are left in `assets/`
(same as prior phases; Pages serves only the named files).

## Live verification (Dec 8, 2026)

Built with NO env vars, so the live build is the config-off state.
Pushed as commit `e0506a78793cd0c16d59ccb0106626bdc63a31fa` (26 files via
the GitHub connector snapshot-push); Pages deployed the new bundle
within ~2.5 minutes.

Verified against the LIVE bytes: the deployed `mortgage.html`
(cache-busted fetch) references `assets/index-D7W2W1NQ.js` +
`index-BO1ouhSw.css`, and the downloaded live bundle is SHA-256
identical (`b4c6a9c0a219600bf31496be0cebc9ba2adee1b5ae57939cd6a3865df2921888`)
to the build output (572,580 bytes); the live CSS matches too
(`f084287428bf2600d66487e425a8ef94ab4880255f59734a5619d6ecda7359ad`).
Live-browser rendering (to be confirmed by the coordinator — this
worker has no live browser): Equity tab enabled, defaults $425,000 /
$340,000 / $85,000 equity, Year 1 $437,750 / $336,289 / $101,461,
Year 30 $1,031,587, chart with three lines, disclaimer present,
calculator defaults unchanged ($2,752/mo total, $2,177 P&I, $340,000
loan, Dec 2056 payoff).

## Still blocked on project creation (unchanged from Phase 2/3/4)

No `sethmitzel-mortgage` project, no Pro/billing, no applied
migrations, no auth configuration, no deployed Edge Function. The
signed-in appreciation save/load path and the import's home-value
insert have **never run against a real database** — only mocked
tests. Once the project exists, the Phase 2 runbook steps still
apply, plus the new "Phase 5 check" section in
`docs/phase2-runbook.md` (two-account assumption check, one-row-per-
mortgage unique-constraint check, bad-row rejection checks). No new
migration is needed for Phase 5 — the `appreciation_rules` jsonb
column already exists in the Phase 2 migration.
