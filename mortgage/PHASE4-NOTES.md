# Phase 4 — Extra Payment Planner: Build Notes

**Date:** December 8, 2026
**Base:** remote `main` at `f82f5693` (Phase 3). Re-fetched before work and again before push.
**Tests:** `npm test` in `mortgage/` — **277 passing** (236 baseline + 41 new:
14 engine, 14 extraPlan lib, 1 guestStorage, 4 importGuestState, 2 mortgageApi,
8 UI). No Supabase project exists yet; the signed-in save/load code is
exercised only by mocked tests (see "Still blocked" below).

## What was built

| Area | Files |
|---|---|
| Engine: biweekly + per-year rules, `extraPlanSummary` | `src/engine/mortgage-engine.js` — `normalizeExtraRule`, `extraForRuleInMonth`, `biweeklyCountsInMonths`, `extraPlanSummary` |
| Planner lib (UI rules ↔ engine rules, explanations) | `src/lib/extraPlan.js` (+ `extraPlan.test.js`) |
| Planner tab | `src/components/ExtraPayments.jsx` |
| Tab enabled | `src/components/Tabs.jsx` (`extra` built) |
| App wiring (one rule set drives everything) | `src/App.jsx`, `src/components/CompareCards.jsx` |
| Guest persistence (rule set in the versioned key) | `src/lib/guestStorage.js` |
| Signed-in persistence (full rule set) | `src/lib/mortgageApi.js`, `src/lib/importGuestState.js` |
| New migration (biweekly + per-year kinds) | `supabase/migrations/20261208130000_extra_payment_kinds.sql` |
| Styles | `src/index.css` (Phase 4 section) |
| Runbook check for the new kinds | `docs/phase2-runbook.md` ("Phase 4 check") |

## Decisions (all per the plan or noted here)

- **One active strategy at a time.** Monthly, annual, biweekly, lump sums,
  or a per-year table — switching strategies replaces the rule set and the
  results update immediately. The engine supports combining kinds (and
  tests prove it), but the UI keeps one strategy live so the results panel
  is always "this plan vs. no extras", never an ambiguous mix. The
  per-year table is the multi-row exception (one shape, many years).
- **Biweekly is modeled explicitly, not faked as monthly.** Half the
  regular payment every 14 days from the loan start date; the regular
  monthly payment covers two half-payments, and in a calendar month where
  a third biweekly due date lands, that half-payment goes to principal.
  A 365-day year holds 26 or 27 due dates depending on alignment, so the
  count is computed from the cadence — the start day matters (Dec 1 start:
  payoff Oct 2050; Dec 8 start: Nov 2050). The half-payment is half the
  CURRENT payment each month, so it tracks ARM re-amortization.
- **Per-year rows are engine rules, not UI-only.** `{ kind: 'per-year',
  year, amountCents (monthly extra), lumpCents, lumpMonth }` — monthly
  extra in every month of that loan year plus one lump in its month.
- **The planner owns the extra payments; the Calculator tab's annual input
  is its simple mode.** `inputs.extraRules` (UI rules, dollars/dates) is
  the single source of truth; `inputs.extra` is a mirror (the annual
  amount when the set is exactly one annual rule, else 0). Editing the
  annual input edits the rule (keeping the planner's month); a non-simple
  plan replaces the input with a note + "switch back to simple" action.
  The hero, at-a-glance, compare cards, chart, dashboard, and both
  schedule views all run on `extraPlanSummary`'s plan/baseline pair, so
  the planner reconciles with the Phase 3 views by construction.
- **Results panel per strategy:** interest saved, new payoff date,
  payments eliminated, total extra contributed, a deterministic
  plain-language explanation generated from engine outputs (not AI), and
  a yearly table (balance with plan vs. without, equity with plan).
  Plus the lender note: allocation rules and prepayment restrictions
  vary — verify with the lender.
- **Persistence, both tiers.** Guests: the rule set lives in the
  versioned `mortgage-platform/v1` key (sanitized as a whole; a corrupt
  entry falls back to no plan). Signed-in: the full rule set replaces
  wholesale on autosave (`extra_payment_rules`, delete + insert). A
  Phase 3 guest save (only `extra`, no rules) is adopted on load as the
  simple-mode annual rule. Import offers the full rule set, preferring
  it over the stale `extra` mirror.
- **Migration, not an edit.** The new kinds + `loan_year` / `lump_cents`
  columns + relaxed `amount_cents` check (biweekly stores 0, derived)
  live in a NEW file `20261208130000_extra_payment_kinds.sql`. No earlier
  migration was touched. No new RLS policy: the owner policy on
  `extra_payment_rules` already scopes rows through the parent mortgage.
- **No behavior change to the calculator numbers:** defaults still
  $2,752/mo total, $2,177 P&I, $340,000 loan, Dec 2056 payoff (golden
  tests unchanged and passing). `mortgage.html` keeps `noindex`.
- **Bug fixed along the way (pre-existing, found by the new tests):**
  `normalizeExtraRule` threw on an explicitly `null` start/end month
  (`Number(null)` is 0, which fails the >= 1 check). `null` is now
  treated like `undefined`. No existing test covered it because no
  earlier caller passed explicit nulls.

## Goldens (default loan; see GOLDEN.md for the full table)

- Monthly $200/mo: payoff Aug 2050 (284 mo), $110,616.34 saved, 76
  payments eliminated, $56,600 extra.
- Biweekly (Dec 1 start): payoff Oct 2050 (286 mo), $108,292.98 saved,
  $54,426.50 extra (50 three-due-date months × $1,088.53).
- Annual $1,000 Dec: payoff Dec 2053 (324 mo), $52,987.40 saved.
- Lump $5,000 month 7: payoff Sep 2055 (345 mo), $28,546.19 saved.
- Per-year ($100 yr 1, $500 + $1,000 Jun yr 2, $250 yr 3): payoff
  Jun 2054 (330 mo), interest $388,015.91, $11,200 extra.

## Build

`npm install --legacy-peer-deps` (same quirk as Phase 1/2/3), `npm test`
(277 passing), `npm run build` → `dist/assets/index-<hash>.js` +
`index-<hash>.css`, copied into the repo's `assets/` with `mortgage.html`
updated to the new hashed filenames. Old bundles are left in `assets/`
(same as prior phases; Pages serves only the named files).

## Live verification (Dec 8, 2026)

Built with NO env vars, so the live build is the config-off state.
Pushed as commit `92e58260` (24 files via the GitHub connector
snapshot-push); Pages deployed the new bundle within ~2 minutes.

Verified against the LIVE bytes: the deployed `mortgage.html`
(cache-busted fetch) references `assets/index-C4uflX1i.js` +
`index-PBV8HgJV.css`, and the downloaded live bundle is SHA-256
identical (`56139fad…`) to the build output. The bundle was then
rendered in a real Chromium (Playwright, local copy of the identical
bytes — the VM's egress proxy cannot serve a scripted browser
directly, so the parent agent's browser is the remaining independent
check) with these confirmed results, zero JS errors:

- Overview landing at the defaults: $340,000 loan, $85,000 equity,
  Dec 2056 payoff. Calculator tab: **$2,752/mo total, $2,177 P&I,
  $340,000 loan, Dec 2056 payoff** — unchanged from Phase 3.
- **Extra Payments tab enabled** (not Planned). Monthly $200 preset:
  **$110,616 saved / Aug 2050 / 76 payments eliminated / $56,600
  total extra**, with the deterministic explanation rendering
  correctly. Biweekly: **$1,088.53** half-payment shown, **Nov 2050
  payoff, $106,229 saved**. Annual $1,000: **Dec 2053**. Lump sum
  $5,000 (2027-06-15): **Sep 2055**. Per-year table adds rows and
  updates the results. Lender note present. The savings strip and
  dashboard payoff follow the active plan.
- No sign-in button, no guest banner (config-off, as expected).
- Only console noise: the Google Fonts fetch (egress proxy in this
  VM, cosmetic) and one 404 (favicon/manifest) — no application errors.

## Still blocked on project creation (unchanged from Phase 2/3)

No `sethmitzel-mortgage` project, no Pro/billing, no applied
migrations, no auth configuration, no deployed Edge Function. The new
migration and the signed-in rule-set save/load path have **never run
against a real database** — only mocked tests. Once the project exists,
the Phase 2 runbook steps still apply, plus the new "Phase 4 check"
section in `docs/phase2-runbook.md` (two-account rule-set check,
wholesale-replace check, constraint rejection checks). The RLS
negative-test seed was deliberately NOT extended with biweekly/per-year
rows — its per-user counts depend on the current seed; see the runbook
note.
