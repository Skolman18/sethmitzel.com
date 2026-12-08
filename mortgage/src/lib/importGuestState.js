// Guest → account import: the one-click migration path.
//
// When a guest signs up (or signs in with browser-saved work), they are
// offered — never forced — a one-click import of their local calculator
// state into their first saved mortgage. Nothing merges silently and
// nothing is overwritten: the import creates ONE new `mortgages` row plus
// the matching `extra_payment_rules` row, and only after the user clicks
// "Save to my account". The guest's local copy is cleared only after the
// import succeeds.
//
// Table/column names follow the draft schema
// (mortgage/sql/phase2-schema-draft.sql), which the Phase 2 SQL worker
// turns into the applied migrations. Money is integer cents everywhere
// (the engine convention); rates are numeric percent (6.625 = 6.625%).
// The import maps the current app's single annual-extra input to the
// "simple mode" of extra_payment_rules (plan §3 Phase 4 item 5): kind
// 'annual', applied once per year in month 12 — exactly how the
// calculator applies it today.
//
// This runs against the live tables only once the project exists and the
// migrations are applied. Until then it is exercised only by the mocked
// tests; a failed insert surfaces its error to the offer UI instead of
// pretending the import worked.

import { dollarsToCents } from '../components/format.js';

// Pure mapping, calculator inputs (dollars) → mortgages row (cents).
// Kept separate from the insert so the mapping is unit-testable and so a
// future schema change is a one-place edit. Phase 3: the row now carries
// the loan start date (from inputs.startDate when present, else the
// explicit argument, else today) and the first payment date (from
// inputs.firstPaymentDate when present, else null). ARM settings are NOT
// in the Phase 2 schema — they stay local-only, not saved to the account.
export function guestInputsToMortgageRow(
  ownerId,
  inputs,
  startDate = inputs.startDate ?? new Date().toISOString().slice(0, 10),
) {
  const priceCents = dollarsToCents(inputs.price);
  const downCents = dollarsToCents(inputs.down);
  const loanCents = Math.max(0, priceCents - downCents);
  const downPct =
    inputs.price > 0 ? Math.round(((inputs.down / inputs.price) * 100 + Number.EPSILON) * 100) / 100 : 0;
  const pmiApplies = inputs.price > 0 && downPct < 20;
  return {
    owner_id: ownerId,
    purchase_price_cents: priceCents,
    down_payment_cents: downCents,
    down_payment_percent: downPct,
    loan_amount_cents: loanCents,
    annual_rate: inputs.rate,
    term_years: inputs.term,
    start_date: startDate,
    first_payment_date: inputs.firstPaymentDate ?? null,
    annual_tax_cents: dollarsToCents(inputs.tax),
    annual_insurance_cents: dollarsToCents(inputs.insurance),
    monthly_pmi_cents: pmiApplies ? dollarsToCents(inputs.pmi) : 0,
    monthly_hoa_cents: 0,
    status: 'active',
  };
}

// The annual-extra rule for the imported mortgage, or null when the guest
// had no extra principal set. Month 12 matches the calculator: extra is
// applied once at month 12 of each year.
export function guestInputsToExtraRule(mortgageId, inputs) {
  if (!inputs.extra || inputs.extra <= 0) return null;
  return {
    mortgage_id: mortgageId,
    kind: 'annual',
    amount_cents: dollarsToCents(inputs.extra),
    month_of_year: 12,
  };
}

// Creates the mortgage row (+ extra rule when applicable) and returns the
// new mortgage id. Throws the Supabase error on failure — the caller
// shows it and leaves the guest's local copy untouched.
export async function importGuestState(client, userId, inputs) {
  const { data: mortgage, error: mortgageError } = await client
    .from('mortgages')
    .insert(guestInputsToMortgageRow(userId, inputs))
    .select('id')
    .single();
  if (mortgageError) throw mortgageError;

  const rule = guestInputsToExtraRule(mortgage.id, inputs);
  if (rule) {
    const { error: ruleError } = await client.from('extra_payment_rules').insert(rule);
    if (ruleError) throw ruleError;
  }
  return mortgage.id;
}
