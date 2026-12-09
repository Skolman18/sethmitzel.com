# Phase 8 — Actual Payment Tracking + Reports & Exports: Build Notes

**Date:** December 8, 2026 (build run Dec 9, 2026 UTC — see the biweekly note below)
**Base:** remote `main` at `58aa59f` (Phase 7, live). Re-fetched before work and again before push.
**Tests:** `npm test` in `mortgage/` — **484 passing** (439 baseline + 45 new:
28 engine + lib in `tests/phase8.test.js`, 11 UI in `tests/phase8-ui.test.jsx`,
5 typing-crash in `tests/typing-crash.test.jsx`, 1 guestStorage in
`src/lib/guestStorage.test.js`). No Supabase project exists yet; the
signed-in payment-record save/load code is exercised only by mocked
tests (see "Still blocked" below).

## What was built

| Area | Files |
|---|---|
| Engine: `dueDateForPayment`, `normalizePaymentRecord`, `actualPaymentSummary`, `paymentHistoryToCsv`, `yearlyToCsv`, `PAYMENT_STATUS_LABELS` | `src/engine/mortgage-engine.js` |
| Payment-records lib (UI ↔ engine ↔ DB mapping, whole-array sanitize) | `src/lib/paymentRecords.js` (new) |
| Payments & Reports tab (history + editor + reports + print report) | `src/components/PaymentsReports.jsx` (new) |
| Tab enabled (last Planned tab — navigation is now complete) | `src/components/Tabs.jsx` (`payments` built) |
| App wiring (payments in inputs, shared actual summary, Dashboard actuals) | `src/App.jsx` |
| Dashboard switches to actual figures when records exist | `src/components/Dashboard.jsx` |
| Guest persistence (records in the versioned key) | `src/lib/guestStorage.js` |
| Signed-in persistence (payment_records read/write, wholesale replace) | `src/lib/mortgageApi.js` |
| Guest → account import inserts the records too | `src/lib/importGuestState.js` |
| Styles + print stylesheet | `src/index.css` (Phase 8 section) |
| Goldens | `mortgage/GOLDEN.md` (Phase 8 section) |
| Runbook check for payment records | `docs/phase2-runbook.md` ("Phase 8 check") |
| Excel export library (lazy-loaded, see below) | `package.json` + `package-lock.json` (`xlsx@0.18.5`) |

## Decisions (all per the plan or noted here)

- **Scheduled rows are never overwritten.** The engine's schedule is
  the plan; a record is matched to a scheduled payment by
  `scheduledPaymentNumber` and the two are compared, never merged.
  Several records may match one payment (a split payment) and their
  splits are summed. A record with no scheduled number (or a number
  past the term) is an unscheduled extra payment: it moves the actual
  balance but matches no scheduled row.
- **Status is derived, never typed.** Paid (on time), Paid late (full
  amount after the due date), Paid early (full amount before it),
  Partial (some money, less than the scheduled total), Missed (nothing
  recorded, due date passed), Upcoming (nothing recorded, due ahead).
  Late fees never count toward the scheduled total — they are extra
  cash, not part of the payment. The paid call carries a 1-cent
  tolerance for the GOLDEN.md rounding seam (a row's principal +
  interest can read 1c below its payment); one cent is the seam, not
  a short payment.
- **The reconciliation identity is the test.** Paying exactly the
  scheduled splits on the scheduled due dates reproduces the projected
  balance exactly (default loan, 6 due payments: actual $338,175.13 =
  projected $338,175.13, difference $0). A missed payment leaves the
  actual balance higher by exactly that month's principal (+$308.35
  for month 6); an unscheduled $5,000 extra lowers it by exactly
  $5,000. All pinned in `tests/phase8.test.js`.
- **Verified balances are compared, never applied.** A record can
  carry a balance taken from a statement; the summary reports the
  latest one with the computed actual balance on that date and the
  difference. The headline balance always comes from the records.
- **The total paid is derived, never typed.** The record editor has
  fields for principal / interest / escrow (incl. PMI) / extra / late
  fees; the total is their sum. "Mark paid" prefills the scheduled
  splits on the due date. The UI keeps one record per scheduled
  payment (saving replaces it); the engine would sum splits if more
  existed.
- **Due dates follow the dashboard's convention.** Payment 1 is due
  on the first payment date; payment n is that date + (n − 1) months,
  day preserved and clamped to the month's last day (Jan 31 → Feb 28).
  The projected side counts scheduled payments due on/before today;
  the actual side counts every recorded payment (a future-dated
  record still moves the balance — it was recorded).
- **Projected assumes the extra-payment plan.** The projected balance
  comes from the active (with-plan) schedule, so skipping a planned
  extra shows up as "behind projected" — the tab says so in its intro.
- **Reports: CSV reused, Excel lazy, PDF via print.** Schedule CSV
  reuses Phase 3's `scheduleToCsv`; payment-history and yearly CSVs
  are new engine functions. The Excel workbook (SheetJS `xlsx`)
  is `await import('xlsx')` inside the click handler — it ships as a
  separate `assets/xlsx-<hash>.js` chunk that is only fetched when
  the user asks for a workbook (see "Bundle" below). PDF is the
  browser's Print → Save as PDF over a print-only report section
  (overview, payment summary, yearly table, equity, payoff timeline);
  no PDF library was added — print output is the plain professional
  report, and a 429 KB PDF library for what the browser already does
  would have been the worse trade.
- **Dashboard now shows actuals when they exist.** With records, the
  Overview banner switches from "Projected figures" to "Actual
  payments recorded", the balance / equity / principal-paid /
  interest-paid figures switch to actuals, and the projected balance
  stays visible as the comparison. With no records it is exactly the
  Phase 3 projected view (existing tests unchanged).
- **Persistence, both tiers. No new migration.** The Phase 2
  `payment_records` table already has every column Phase 8 needs
  (splits, late fees, `verified_balance_cents`,
  `scheduled_payment_number` with its >= 1 check, notes) and its RLS
  owner policy already scopes rows through the parent mortgage.
  Guests: the record list lives in the versioned
  `mortgage-platform/v1` key (whole-array sanitize — a corrupt entry
  is dropped, a bad payment number unlinks the record to an
  unscheduled extra instead of dropping the money). Signed-in: load
  fetches the `payment_records` rows with the mortgage, autosave
  replaces them wholesale (delete + insert, like the extra rules and
  scenarios), and the guest → account import inserts them too.
  Account deletion export already listed `payment_records` (Phase 2).
- **Typing-crash rule followed (commit 43da7c2).** The tab's engine
  call is gated on the App-level `blocked` flag and a valid first
  payment date, with a try/catch fallback to the empty state. The
  record editor validates its date and amounts on Save and shows an
  inline error — a half-typed value never reaches the engine.
  Clearing a MoneyInput yields 0, which the save validation rejects
  with a message. Five new typing-crash tests cover clearing the
  editor amounts, clearing the payment date, clearing the verified
  balance, saving an extra payment with no amount, and clearing the
  first payment date while on the tab.
- **No behavior change to the calculator numbers:** defaults still
  $2,752/mo total, $2,177 P&I, $340,000 loan, Dec 2056 payoff (golden
  tests unchanged and passing). `mortgage.html` keeps `noindex`.

## Goldens (default loan, start Dec 8, 2026, first payment Jan 1, 2027, as of Jun 15, 2027; see GOLDEN.md)

- Reconciliation (6 due payments paid as scheduled): actual =
  projected = $338,175.13, difference $0, 6 Paid, 354 Upcoming.
- Missed payment 6: difference +$308.35, 1 Missed / 1 Overdue.
- Partial (payment 1 principal halved to $150): status Partial,
  balance $339,850.00. Late (Jan 15): Paid late. Early (Dec 20):
  Paid early. Unscheduled $5,000 extra: balance $334,700.03.
- Verified $339,400.00 on Feb 1 vs computed $339,398.40: +$1.60.
- Payment-history CSV payment 1 row:
  `1,2027-01-01,Paid,2027-01-01,2752.05,299.97,1877.08,575.00,,,339700.03`.
- UI (start Jan 1, 2026, 11 due payments): marking all 11 paid
  reconciles to $336,608 actual = $336,608 projected, $0 difference;
  the Overview then shows "Actual payments recorded" with the actual
  balance.

## Bundle

`npm run build` (no env vars — config-off state):

| File | Size | Note |
|---|---|---|
| `dist/assets/index-DcODa__K.js` | 673,340 bytes (186.51 kB gzip) | Phase 7 was 642,282 — +31,058 for Phase 8 |
| `dist/assets/index-DqeV5uFi.css` | 47,440 bytes (11.41 kB gzip) | Phase 7 was 46,306 |
| `dist/assets/xlsx-DYas4hFQ.js` | 429,178 bytes (142.94 kB gzip) | **Lazy chunk — fetched only on Excel export, never on first paint** |

The lazy chunk MUST ship in `assets/` alongside the main bundle: the
main bundle dynamically imports `assets/xlsx-DYas4hFQ.js` at click
time, so it is part of this push (not a build artifact to leave
behind). Old bundles are left in `assets/` (same as prior phases;
Pages serves only the named files).

## Pre-existing failures fixed along the way (not Phase 8 code)

The baseline run before this phase showed **437 passing, 2 failing**
— both biweekly tests (Phase 4 + Phase 7) asserting $106,229 saved.
They were written assuming the run happens on Dec 8, 2026, but the
biweekly 14-day cadence anchors on the start DAY and the VM's UTC
date had rolled to Dec 9, so the figures moved to $105,946. The
engine was correct; the tests were date-fragile. Both now pin the
start date to 2026-12-08 before opening the tool, and the Phase 4
header comment says so. No engine or UI code changed for this fix.

## Live verification (Dec 8, 2026)

Built with NO env vars, so the live build is the config-off state.
Pushed as commit `a0b1bfb99fa2ff13460d6361eb1b139b451e19e9` (28 files via
the GitHub connector snapshot-push, first attempt — no approval
timeout, no retry needed); Pages deployed the new bundle within
~1.5 minutes.

Verified against the LIVE bytes: the deployed `mortgage.html`
(cache-busted fetch) references `assets/index-DcODa__K.js` +
`index-DqeV5uFi.css`, and the downloaded live bundle is SHA-256
identical (`81e116e0aa028c518eedf60dc68cf3cee8c9bbc69c824098be08138e4b8ad69a`)
to the build output (673,340 bytes); the live CSS matches too
(`58a69890535396b381b863660e8dba56a4112198702d8e84c83dd520a0164598`,
47,440 bytes), and the lazy Excel chunk is live and byte-identical as
well (`assets/xlsx-DYas4hFQ.js`,
`7f22ab3205ac1fefc11ffa22941a1ee9b8b3c11a751fbfea87f17ab2a0a50a07`,
429,178 bytes).
Live-browser rendering (to be confirmed by the coordinator — this
worker has no live browser): Payments & Reports tab enabled (no
Planned tab anywhere), defaults $340,000 actual = $340,000 projected
with Upcoming 360, calculator defaults unchanged ($2,752/mo total,
$2,177 P&I, $340,000 loan, Dec 2056 payoff).

## Deliberately left out

- **Updated payoff date from actuals.** The Dashboard's payoff date
  still comes from the schedule: actuals move the balance, but
  re-amortizing the remaining term off the actual balance (and
  deciding what "payoff" means after a missed payment) is a modeling
  choice the plan does not specify. The tab shows the actual-vs-
  projected balance gap instead, which is the checkable fact.
- **Statement uploads / OCR.** Still cut per the plan — the verified-
  balance field is the manual "enter balance from statement" flow
  the plan recommends instead.
- **Scenario figures in the print report.** The Excel workbook has a
  Scenarios sheet (same comparison as the Scenarios tab); the printed
  report covers overview, payment history, yearly, equity, and the
  payoff timeline. Adding a printed scenario table is a small
  follow-up if the owner wants it.
- **Multi-mortgage payment histories.** Records belong to the one
  active mortgage (Phase 3 scope); switching mortgages is a later
  phase.

## Still blocked on project creation (unchanged from Phase 2/3/4/5/6/7)

No `sethmitzel-mortgage` project, no Pro/billing, no applied
migrations, no auth configuration, no deployed Edge Function. The
new payment-record save/load path and the import's payment inserts
have **never run against a real database** — only mocked tests. Once
the project exists, the Phase 2 runbook steps still apply, plus the
new "Phase 8 check" section in `docs/phase2-runbook.md` (two-account
payment check, wholesale-replace check, constraint rejection checks,
verified-balance round-trip). No new migration is needed for Phase 8
— the `payment_records` table already exists in the Phase 2
migration.
