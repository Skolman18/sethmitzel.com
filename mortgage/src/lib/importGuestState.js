// Guest → account import: the one-click migration path.
//
// When a guest signs up (or signs in with browser-saved work), they are
// offered — never forced — a one-click import of their local calculator
// state into their first saved mortgage. Nothing merges silently and
// nothing is overwritten: the import creates ONE new `mortgages` row plus
// the matching `extra_payment_rules` rows and the `home_value_assumptions`
// row (Phase 5: current value + appreciation assumptions), and only after
// the user clicks "Save to my account". The guest's local copy is cleared only after the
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
import { uiRulesToEngineRules, engineRulesToUiRules } from './extraPlan.js';
import { appreciationToDbRules, DEFAULT_APPRECIATION_RATE } from './equityAssumptions.js';
import { scenarioToDbRow } from './scenarios.js';
import { guestInputsToPaymentRows } from './paymentRecords.js';

// Map one UI rule to its extra_payment_rules DB row (Phase 4 migration
// 20261208130000 adds the 'biweekly' and 'per-year' kinds plus the
// loan_year / lump_cents columns):
//   monthly:  amount_cents, start_month, end_month
//   annual:   amount_cents, month_of_year
//   lump:     amount_cents, start_month (= the payment month)
//   biweekly: amount_cents = 0 (derived from the regular payment),
//             start_month, end_month
//   per-year: amount_cents = monthly extra for that loan year,
//             loan_year, lump_cents, month_of_year = lump month
function uiRuleToDbRow(mortgageId, uiRule, startDate) {
  const [engineRule] = uiRulesToEngineRules([uiRule], startDate);
  if (!engineRule) return null;
  const row = { mortgage_id: mortgageId, kind: engineRule.kind };
  if (engineRule.kind === 'monthly') {
    row.amount_cents = engineRule.amountCents;
    if (engineRule.startMonth !== null) row.start_month = engineRule.startMonth;
    if (engineRule.endMonth !== null) row.end_month = engineRule.endMonth;
  } else if (engineRule.kind === 'annual') {
    row.amount_cents = engineRule.amountCents;
    row.month_of_year = engineRule.month;
  } else if (engineRule.kind === 'lump') {
    row.amount_cents = engineRule.amountCents;
    row.start_month = engineRule.month;
  } else if (engineRule.kind === 'biweekly') {
    row.amount_cents = 0;
    if (engineRule.startMonth !== null) row.start_month = engineRule.startMonth;
    if (engineRule.endMonth !== null) row.end_month = engineRule.endMonth;
  } else if (engineRule.kind === 'per-year') {
    row.amount_cents = engineRule.amountCents;
    row.loan_year = engineRule.year;
    row.lump_cents = engineRule.lumpCents;
    row.month_of_year = engineRule.lumpMonth;
  }
  return row;
}

// DB rows -> UI rules (dollars/dates), via the engine-rule shape.
export function dbRowsToUiRules(rows, startDate) {
  if (!Array.isArray(rows) || rows.length === 0) return [];
  const engineRules = rows.map((row) => {
    const rule = { kind: row.kind, amountCents: Number(row.amount_cents) };
    if (row.start_month !== null && row.start_month !== undefined) rule.startMonth = Number(row.start_month);
    if (row.end_month !== null && row.end_month !== undefined) rule.endMonth = Number(row.end_month);
    if (row.month_of_year !== null && row.month_of_year !== undefined) rule.month = Number(row.month_of_year);
    if (row.kind === 'lump') rule.month = Number(row.start_month);
    if (row.kind === 'per-year') {
      rule.year = Number(row.loan_year);
      rule.lumpCents = Number(row.lump_cents ?? 0);
      rule.lumpMonth = Number(row.month_of_year ?? 12);
    }
    return rule;
  });
  return engineRulesToUiRules(engineRules, startDate);
}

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

// The extra-payment rules for the imported mortgage, as DB rows — the
// planner's full rule set when the guest has one, else the single
// annual-extra input as the "simple mode" rule (kind 'annual', month 12,
// exactly how the calculator applies it today). Returns [] when the
// guest had no extra principal set.
export function guestInputsToExtraRules(mortgageId, inputs) {
  const startDate = inputs.startDate ?? new Date().toISOString().slice(0, 10);
  const uiRules = Array.isArray(inputs.extraRules) && inputs.extraRules.length > 0
    ? inputs.extraRules
    : null;
  if (uiRules) {
    return uiRules
      .map((rule) => uiRuleToDbRow(mortgageId, rule, startDate))
      .filter((row) => row !== null);
  }
  if (!inputs.extra || inputs.extra <= 0) return [];
  return [{
    mortgage_id: mortgageId,
    kind: 'annual',
    amount_cents: dollarsToCents(inputs.extra),
    month_of_year: 12,
  }];
}

// The home value + appreciation assumptions for the imported mortgage,
// as a home_value_assumptions DB row. Phase 5: the guest's current
// estimated value and their Equity Tracker assumption set (base rate +
// per-year overrides) travel with the import, so signing in does not
// silently drop them. Falls back to the purchase price and the default
// 3% rate when the guest never set them.
export function guestInputsToHomeValueRow(mortgageId, inputs) {
  return {
    mortgage_id: mortgageId,
    current_value_cents: dollarsToCents(inputs.homeValue ?? inputs.price),
    appreciation_rules: appreciationToDbRules({
      rate: inputs.appreciationRate ?? DEFAULT_APPRECIATION_RATE,
      perYear: inputs.appreciationPerYear ?? {},
    }),
  };
}

// The named scenario copies for the imported mortgage, as `scenarios`
// rows (Phase 6). A guest's scenarios travel with the import, so signing
// in does not silently drop them. Returns [] when the guest had none.
export function guestInputsToScenarioRows(mortgageId, inputs) {
  const startDate = inputs.startDate ?? new Date().toISOString().slice(0, 10);
  return (Array.isArray(inputs.scenarios) ? inputs.scenarios : []).map((scn) =>
    scenarioToDbRow(mortgageId, scn, startDate),
  );
}

// Creates the mortgage row (+ extra rules when applicable) and returns the
// new mortgage id. Throws the Supabase error on failure — the caller
// shows it and leaves the guest's local copy untouched.
export async function importGuestState(client, userId, inputs) {
  const { data: mortgage, error: mortgageError } = await client
    .from('mortgages')
    .insert(guestInputsToMortgageRow(userId, inputs))
    .select('id')
    .single();
  if (mortgageError) throw mortgageError;

  const rules = guestInputsToExtraRules(mortgage.id, inputs);
  for (const rule of rules) {
    const { error: ruleError } = await client.from('extra_payment_rules').insert(rule);
    if (ruleError) throw ruleError;
  }

  const scenarioRows = guestInputsToScenarioRows(mortgage.id, inputs);
  for (const row of scenarioRows) {
    const { error: scenarioError } = await client.from('scenarios').insert(row);
    if (scenarioError) throw scenarioError;
  }

  // Phase 8: the guest's actual payment records travel with the
  // import, so signing in does not silently drop payment history.
  const paymentRows = guestInputsToPaymentRows(mortgage.id, inputs);
  for (const row of paymentRows) {
    const { error: paymentError } = await client.from('payment_records').insert(row);
    if (paymentError) throw paymentError;
  }

  const { error: valueError } = await client
    .from('home_value_assumptions')
    .insert(guestInputsToHomeValueRow(mortgage.id, inputs));
  if (valueError) throw valueError;

  return mortgage.id;
}
