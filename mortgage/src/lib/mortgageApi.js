// Signed-in mortgage persistence — Phase 3.
//
// This is the account tier of the plan's Persistence design: a signed-in
// user's mortgage (inputs + loan start / first-payment dates + manual
// current home value) lives in their Supabase `mortgages` row, with the
// Extra Payment Planner's full rule set as `extra_payment_rules` rows
// (Phase 4: monthly / annual / biweekly / lump / per-year) and the
// manual home value + Equity Tracker appreciation assumptions as a
// `home_value_assumptions` row (Phase 5: current_value_cents +
// appreciation_rules jsonb), plus the named Scenario Comparison copies
// as `scenarios` rows (Phase 6: overrides jsonb — no new migration,
// the column is free-form). Derived data
// (schedules, rollups, projections) is NEVER stored — the engine
// recomputes it client-side from these inputs.
//
// Runs only when AUTH_ENABLED is true and a user is signed in; the
// Supabase client is null otherwise, and callers must not call these
// functions in that state. Nothing here runs until the project exists
// (no project yet — see mortgage/docs/phase2-runbook.md), so against a
// live database this is exercised only by the mocked tests below and
// the Phase 2 RLS negative tests; the two-account check in the runbook
// still has to be run once the project exists.
//
// Rules:
// - One active mortgage per user is the Phase 3 scope (the schema allows
//   several; multi-mortgage switching is a later phase). Load takes the
//   most recently updated active mortgage. Save updates that row; when
//   the user has none yet, save creates it.
// - Never silently merge or overwrite: load replaces the calculator
//   state ONLY with the user's own saved row, and only when one exists.
//   When no row exists, the calculator keeps its current state and the
//   first save creates the row from it.
// - ARM settings are not in the Phase 2 schema, so they are NOT saved
//   to the account — they stay local-only.
// - The extra rules are replaced wholesale on save (delete + insert the
//   full planner rule set): the planner is the whole rule set in Phase 4,
//   so stale rules must not survive an edit that removes them.

import { centsToDollars } from '../components/format.js';
import { guestInputsToMortgageRow, guestInputsToExtraRules, dbRowsToUiRules, guestInputsToHomeValueRow, guestInputsToScenarioRows } from './importGuestState.js';
import { simpleAnnualAmount } from './extraPlan.js';
import { dbRulesToAppreciation, DEFAULT_APPRECIATION_RATE } from './equityAssumptions.js';
import { dbRowToScenario, scenarioToDbRow } from './scenarios.js';
import { dbRowsToPaymentRecords, guestInputsToPaymentRows } from './paymentRecords.js';

// DB row (+ child rows) -> calculator inputs (dollars). `defaults` fills
// anything the schema does not store (ARM fields) and anything missing.
// `extraRules` are the full planner rule set as DB rows (or null); the
// simple-mode `extra` dollars are derived from them when they are exactly
// one annual rule, else 0. `homeValueRow` is the home_value_assumptions
// row (or null); its appreciation_rules jsonb carries the Phase 5
// assumption set — when the row is missing or its rules are corrupt, the
// base rate falls back to the app default. `scenarioRows` are the
// scenarios-table rows (or null); each becomes a Phase 6 scenario copy.
// `paymentRows` are the payment_records-table rows (or null); each becomes a Phase 8 actual
// payment record. The scheduled side is never stored — the engine rebuilds it.
export function mortgageRowToInputs(row, extraRules, homeValueRow, defaults, scenarioRows = null, paymentRows = null) {
  if (!row || typeof row !== 'object') throw new Error('mortgageRowToInputs: no mortgage row');
  const priceCents = Number(row.purchase_price_cents);
  const uiRules = Array.isArray(extraRules) ? dbRowsToUiRules(extraRules, row.start_date ?? defaults.startDate) : [];
  const appreciation = homeValueRow
    ? dbRulesToAppreciation(homeValueRow.appreciation_rules)
    : { rate: defaults.appreciationRate ?? DEFAULT_APPRECIATION_RATE, perYear: defaults.appreciationPerYear ?? {} };
  return {
    ...defaults,
    price: centsToDollars(priceCents),
    down: centsToDollars(Number(row.down_payment_cents)),
    rate: Number(row.annual_rate),
    term: Number(row.term_years),
    tax: centsToDollars(Number(row.annual_tax_cents)),
    insurance: centsToDollars(Number(row.annual_insurance_cents)),
    pmi: centsToDollars(Number(row.monthly_pmi_cents)),
    extra: simpleAnnualAmount(uiRules),
    extraRules: uiRules,
    startDate: row.start_date ?? defaults.startDate,
    firstPaymentDate: row.first_payment_date ?? defaults.firstPaymentDate,
    homeValue: homeValueRow
      ? centsToDollars(Number(homeValueRow.current_value_cents))
      : centsToDollars(priceCents),
    appreciationRate: appreciation.rate,
    appreciationPerYear: appreciation.perYear,
    scenarios: Array.isArray(scenarioRows)
      ? scenarioRows.map((r) => dbRowToScenario(r, row.start_date ?? defaults.startDate, defaults))
      : defaults.scenarios ?? [],
    payments: Array.isArray(paymentRows)
      ? dbRowsToPaymentRecords(paymentRows)
      : defaults.payments ?? [],
  };
}

// Load the user's most recently updated active mortgage, if one exists.
// Returns { mortgageId, inputs } or null (no saved mortgage yet).
// Throws the Supabase error on failure — the caller shows it and keeps
// the calculator on its current state.
export async function loadUserMortgage(client, userId, defaults) {
  const { data: mortgages, error } = await client
    .from('mortgages')
    .select('*')
    .eq('owner_id', userId)
    .eq('status', 'active')
    .order('updated_at', { ascending: false })
    .limit(1);
  if (error) throw error;
  const row = mortgages && mortgages[0];
  if (!row) return null;

  const { data: rules, error: rulesError } = await client
    .from('extra_payment_rules')
    .select('*')
    .eq('mortgage_id', row.id);
  if (rulesError) throw rulesError;

  const { data: values, error: valuesError } = await client
    .from('home_value_assumptions')
    .select('*')
    .eq('mortgage_id', row.id)
    .limit(1);
  if (valuesError) throw valuesError;

  const { data: scenarios, error: scenariosError } = await client
    .from('scenarios')
    .select('*')
    .eq('mortgage_id', row.id);
  if (scenariosError) throw scenariosError;

  const { data: payments, error: paymentsError } = await client
    .from('payment_records')
    .select('*')
    .eq('mortgage_id', row.id);
  if (paymentsError) throw paymentsError;

  return {
    mortgageId: row.id,
    inputs: mortgageRowToInputs(row, rules || [], values && values[0], defaults, scenarios || [], payments || []),
  };
}

async function replaceExtraRules(client, mortgageId, inputs) {
  const { error: deleteError } = await client
    .from('extra_payment_rules')
    .delete()
    .eq('mortgage_id', mortgageId);
  if (deleteError) throw deleteError;
  const rules = guestInputsToExtraRules(mortgageId, inputs);
  for (const rule of rules) {
    const { error: insertError } = await client.from('extra_payment_rules').insert(rule);
    if (insertError) throw insertError;
  }
}

async function upsertHomeValue(client, mortgageId, inputs) {
  const { data: existing, error: selectError } = await client
    .from('home_value_assumptions')
    .select('id')
    .eq('mortgage_id', mortgageId)
    .limit(1);
  if (selectError) throw selectError;
  // Phase 5: the row carries the Equity Tracker assumption set (base
  // rate + per-year overrides) in appreciation_rules, not just the
  // current value. The shape is the Phase 2 migration's jsonb — no new
  // migration. guestInputsToHomeValueRow owns the mapping.
  const valueRow = guestInputsToHomeValueRow(mortgageId, inputs);
  if (existing && existing[0]) {
    const { error: updateError } = await client
      .from('home_value_assumptions')
      .update(valueRow)
      .eq('id', existing[0].id);
    if (updateError) throw updateError;
  } else {
    const { error: insertError } = await client.from('home_value_assumptions').insert(valueRow);
    if (insertError) throw insertError;
  }
}

async function replaceScenarios(client, mortgageId, inputs) {
  const { error: deleteError } = await client
    .from('scenarios')
    .delete()
    .eq('mortgage_id', mortgageId);
  if (deleteError) throw deleteError;
  const rows = guestInputsToScenarioRows(mortgageId, inputs);
  for (const row of rows) {
    const { error: insertError } = await client.from('scenarios').insert(row);
    if (insertError) throw insertError;
  }
}

// Phase 8 — actual payment records are replaced wholesale on save
// (delete + insert the full set), like the extra rules and scenarios:
// the record list in state IS the history, so a deleted record must
// not survive as a stale row. Scheduled payments are never stored.
async function replacePaymentRecords(client, mortgageId, inputs) {
  const { error: deleteError } = await client
    .from('payment_records')
    .delete()
    .eq('mortgage_id', mortgageId);
  if (deleteError) throw deleteError;
  const rows = guestInputsToPaymentRows(mortgageId, inputs);
  for (const row of rows) {
    const { error: insertError } = await client.from('payment_records').insert(row);
    if (insertError) throw insertError;
  }
}

// Save the calculator inputs to the user's account. When mortgageId is
// null the user has no saved mortgage yet, so one is created. Returns
// the mortgage id. Throws on failure — the caller shows the error and
// keeps the calculator usable on its current (unsaved) state.
export async function saveUserMortgage(client, userId, inputs, mortgageId = null) {
  let id = mortgageId;
  if (id) {
    const { error } = await client
      .from('mortgages')
      .update(guestInputsToMortgageRow(userId, inputs))
      .eq('id', id)
      .eq('owner_id', userId);
    if (error) throw error;
  } else {
    const { data, error } = await client
      .from('mortgages')
      .insert(guestInputsToMortgageRow(userId, inputs))
      .select('id')
      .single();
    if (error) throw error;
    id = data.id;
  }
  await replaceExtraRules(client, id, inputs);
  await upsertHomeValue(client, id, inputs);
  await replaceScenarios(client, id, inputs);
  await replacePaymentRecords(client, id, inputs);
  return id;
}
