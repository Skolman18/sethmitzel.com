import { describe, it, expect, vi } from 'vitest';
import { guestInputsToMortgageRow, guestInputsToExtraRules, guestInputsToHomeValueRow, guestInputsToScenarioRows, dbRowsToUiRules, importGuestState } from './importGuestState.js';

// Mock Supabase client: records inserts, returns a canned mortgage id.
function mockClient({ insertError = null, ruleError = null } = {}) {
  const inserts = [];
  const from = (table) => ({
    insert: (row) => {
      inserts.push({ table, row });
      if (table === 'mortgages') {
        return {
          select: () => ({
            single: async () => (insertError ? { data: null, error: insertError } : { data: { id: 'mortgage-1' }, error: null }),
          }),
        };
      }
      return Promise.resolve(ruleError ? { data: null, error: ruleError } : { data: [row], error: null });
    },
  });
  return { client: { from }, inserts };
}

const INPUTS = {
  price: 425000,
  down: 85000,
  rate: 6.625,
  term: 30,
  tax: 5100,
  insurance: 1800,
  pmi: 112,
  extra: 1000,
  homeValue: 450000,
  appreciationRate: 2,
  appreciationPerYear: { 1: 0, 2: 6 },
  armEnabled: false,
  armRate: 5.875,
  armFixed: 5,
  armInterval: 12,
  armChange: 0.25,
  armCap: 11.875,
};

describe('guestInputsToMortgageRow', () => {
  it('maps calculator dollars to schema cents, per the draft schema', () => {
    const row = guestInputsToMortgageRow('user-1', INPUTS, '2026-12-08');
    expect(row).toMatchObject({
      owner_id: 'user-1',
      purchase_price_cents: 42500000,
      down_payment_cents: 8500000,
      down_payment_percent: 20,
      loan_amount_cents: 34000000,
      annual_rate: 6.625,
      term_years: 30,
      start_date: '2026-12-08',
      first_payment_date: null,
      annual_tax_cents: 510000,
      annual_insurance_cents: 180000,
      monthly_pmi_cents: 0, // 20% down → no PMI
      monthly_hoa_cents: 0,
      status: 'active',
    });
  });

  it('keeps PMI when down payment is under 20%', () => {
    const row = guestInputsToMortgageRow('user-1', { ...INPUTS, down: 42500 }, '2026-12-08');
    expect(row.down_payment_percent).toBe(10);
    expect(row.monthly_pmi_cents).toBe(11200);
    expect(row.loan_amount_cents).toBe(38250000);
  });
});

describe('guestInputsToExtraRules', () => {
  it('maps annual extra to the kind=annual, month 12 rule (simple mode)', () => {
    expect(guestInputsToExtraRules('mortgage-1', INPUTS)).toEqual([{
      mortgage_id: 'mortgage-1',
      kind: 'annual',
      amount_cents: 100000,
      month_of_year: 12,
    }]);
  });

  it('returns [] when no extra principal is set', () => {
    expect(guestInputsToExtraRules('mortgage-1', { ...INPUTS, extra: 0 })).toEqual([]);
  });

  it('maps a full planner rule set to DB rows, preferring it over `extra`', () => {
    const inputs = {
      ...INPUTS,
      extra: 1000, // stale mirror: the rule set wins
      startDate: '2026-12-01',
      extraRules: [
        { id: 'a', kind: 'monthly', amount: 200, startMonth: 1, endMonth: 60 },
        { id: 'b', kind: 'biweekly', startMonth: null, endMonth: null },
        { id: 'c', kind: 'per-year', year: 2, amount: 250, lump: 1000, lumpMonth: 3 },
        { id: 'd', kind: 'lump', amount: 5000, date: '2027-06-15' },
      ],
    };
    expect(guestInputsToExtraRules('mortgage-1', inputs)).toEqual([
      { mortgage_id: 'mortgage-1', kind: 'monthly', amount_cents: 20000, start_month: 1, end_month: 60 },
      { mortgage_id: 'mortgage-1', kind: 'biweekly', amount_cents: 0 },
      { mortgage_id: 'mortgage-1', kind: 'per-year', amount_cents: 25000, loan_year: 2, lump_cents: 100000, month_of_year: 3 },
      { mortgage_id: 'mortgage-1', kind: 'lump', amount_cents: 500000, start_month: 7 },
    ]);
  });
});

describe('dbRowsToUiRules', () => {
  it('round-trips DB rows back to UI rules', () => {
    const rows = [
      { kind: 'monthly', amount_cents: 20000, start_month: 1, end_month: 60, month_of_year: null, loan_year: null, lump_cents: null },
      { kind: 'annual', amount_cents: 100000, start_month: null, end_month: null, month_of_year: 6, loan_year: null, lump_cents: null },
      { kind: 'biweekly', amount_cents: 0, start_month: null, end_month: null, month_of_year: null, loan_year: null, lump_cents: null },
      { kind: 'per-year', amount_cents: 25000, start_month: null, end_month: null, month_of_year: 3, loan_year: 2, lump_cents: 100000 },
      { kind: 'lump', amount_cents: 500000, start_month: 7, end_month: null, month_of_year: null, loan_year: null, lump_cents: null },
    ];
    const ui = dbRowsToUiRules(rows, '2026-12-01');
    expect(ui[0]).toMatchObject({ kind: 'monthly', amount: 200, startMonth: 1, endMonth: 60 });
    expect(ui[1]).toMatchObject({ kind: 'annual', amount: 1000, month: 6 });
    expect(ui[2]).toMatchObject({ kind: 'biweekly' });
    expect(ui[3]).toMatchObject({ kind: 'per-year', year: 2, amount: 250, lump: 1000, lumpMonth: 3 });
    expect(ui[4]).toMatchObject({ kind: 'lump', amount: 5000, date: '2027-06-01' });
    expect(dbRowsToUiRules([], '2026-12-01')).toEqual([]);
    expect(dbRowsToUiRules(null, '2026-12-01')).toEqual([]);
  });
});

describe('guestInputsToHomeValueRow', () => {
  it('maps the current value and appreciation set to the Phase 2 jsonb shape', () => {
    expect(guestInputsToHomeValueRow('mortgage-1', INPUTS)).toEqual({
      mortgage_id: 'mortgage-1',
      current_value_cents: 45000000,
      appreciation_rules: { default_percent: 2, per_year: { 1: 0, 2: 6 } },
    });
  });

  it('falls back to the purchase price and the default 3% when unset', () => {
    const { homeValue: _v, appreciationRate: _r, appreciationPerYear: _p, ...noValue } = INPUTS;
    expect(guestInputsToHomeValueRow('mortgage-1', noValue)).toEqual({
      mortgage_id: 'mortgage-1',
      current_value_cents: 42500000,
      appreciation_rules: { default_percent: 3, per_year: {} },
    });
  });
});

describe('importGuestState', () => {
  it('inserts the mortgage row, the extra rule, and the home value row, returns the id', async () => {
    const { client, inserts } = mockClient();
    const id = await importGuestState(client, 'user-1', INPUTS);
    expect(id).toBe('mortgage-1');
    expect(inserts).toHaveLength(3);
    expect(inserts[0].table).toBe('mortgages');
    expect(inserts[1].table).toBe('extra_payment_rules');
    expect(inserts[1].row.mortgage_id).toBe('mortgage-1');
    expect(inserts[2]).toEqual({
      table: 'home_value_assumptions',
      row: {
        mortgage_id: 'mortgage-1',
        current_value_cents: 45000000,
        appreciation_rules: { default_percent: 2, per_year: { 1: 0, 2: 6 } },
      },
    });
  });

  it('skips the extra rule when extra is 0 but still saves the home value', async () => {
    const { client, inserts } = mockClient();
    await importGuestState(client, 'user-1', { ...INPUTS, extra: 0 });
    expect(inserts).toHaveLength(2);
    expect(inserts[0].table).toBe('mortgages');
    expect(inserts[1].table).toBe('home_value_assumptions');
  });

  it('imports the guest scenarios as scenarios rows', async () => {
    const { client, inserts } = mockClient();
    const scenario = {
      id: 's-1',
      name: '15-year',
      price: 425000,
      down: 85000,
      rate: 6.625,
      term: 15,
      tax: 5100,
      insurance: 1800,
      pmi: 112,
      extraRules: [],
      appreciationRate: 3,
      appreciationPerYear: {},
    };
    const id = await importGuestState(client, 'user-1', { ...INPUTS, scenarios: [scenario] });
    expect(id).toBe('mortgage-1');
    expect(inserts).toHaveLength(4);
    expect(inserts[2]).toMatchObject({
      table: 'scenarios',
      row: { mortgage_id: 'mortgage-1', name: '15-year' },
    });
    expect(inserts[2].row.overrides.term_years).toBe(15);
    expect(inserts[3].table).toBe('home_value_assumptions');
  });

  it('guestInputsToScenarioRows returns [] with no scenarios', () => {
    expect(guestInputsToScenarioRows('mortgage-1', INPUTS)).toEqual([]);
    expect(guestInputsToScenarioRows('mortgage-1', { ...INPUTS, scenarios: null })).toEqual([]);
  });

  it('throws the Supabase error and inserts nothing else on mortgage failure', async () => {
    const { client, inserts } = mockClient({ insertError: new Error('RLS denied') });
    await expect(importGuestState(client, 'user-1', INPUTS)).rejects.toThrow('RLS denied');
    expect(inserts).toHaveLength(1); // the failed mortgage insert only
  });

  it('throws when the extra-rule insert fails', async () => {
    const { client } = mockClient({ ruleError: new Error('bad rule') });
    await expect(importGuestState(client, 'user-1', INPUTS)).rejects.toThrow('bad rule');
  });
});
