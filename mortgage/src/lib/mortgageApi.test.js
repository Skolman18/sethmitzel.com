// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { mortgageRowToInputs, loadUserMortgage, saveUserMortgage } from './mortgageApi.js';

// Minimal chainable Supabase query mock: .select().eq().eq().order().limit()
// resolves to canned rows; inserts/updates/deletes record their calls.
function mockClient({ mortgages = [], rules = [], values = [], scenarios = [], errorOn = null } = {}) {
  const calls = [];
  const terminal = (result) => ({
    // .single() after .select() on an insert, and .limit() on a select.
    single: async () => result,
    then: (resolve) => resolve(result),
  });
  const from = (table) => {
    // Real Supabase query builders are thenable, so `await` on a chain
    // without a terminal .limit()/.single() still resolves to rows.
    const rowsFor = () =>
      table === 'mortgages' ? mortgages : table === 'extra_payment_rules' ? rules : table === 'scenarios' ? scenarios : values;
    const q = {
      then: (resolve) => resolve({ data: rowsFor(), error: null }),
      select: () => q,
      insert: (row) => {
        calls.push({ table, op: 'insert', row });
        if (errorOn === table) return { select: () => ({ single: async () => ({ data: null, error: new Error('insert failed') }) }) };
        return { select: () => ({ single: async () => ({ data: { id: 'mortgage-1' }, error: null }) }) };
      },
      update: (row) => {
        calls.push({ table, op: 'update', row });
        return { eq: () => ({ eq: async () => ({ data: null, error: null }) }) };
      },
      delete: () => {
        calls.push({ table, op: 'delete' });
        return { eq: async () => ({ data: null, error: null }) };
      },
      eq: () => q,
      order: () => q,
      limit: () => {
        const rows = table === 'mortgages' ? mortgages : table === 'extra_payment_rules' ? rules : table === 'scenarios' ? scenarios : values;
        return Promise.resolve({ data: rows, error: null });
      },
    };
    return q;
  };
  return { client: { from }, calls };
}

const DEFAULTS = {
  price: 425000,
  down: 85000,
  rate: 6.625,
  term: 30,
  tax: 5100,
  insurance: 1800,
  pmi: 112,
  extra: 0,
  armEnabled: false,
  armRate: 5.875,
  armFixed: 5,
  armInterval: 12,
  armChange: 0.25,
  armCap: 11.875,
  startDate: '2026-12-08',
  firstPaymentDate: '2027-01-01',
  homeValue: 425000,
  extraRules: [],
  appreciationRate: 3,
  appreciationPerYear: {},
};

const ROW = {
  id: 'mortgage-1',
  purchase_price_cents: 42500000,
  down_payment_cents: 8500000,
  annual_rate: 6.625,
  term_years: 30,
  start_date: '2026-12-08',
  first_payment_date: '2027-01-01',
  annual_tax_cents: 510000,
  annual_insurance_cents: 180000,
  monthly_pmi_cents: 0,
  monthly_hoa_cents: 0,
  status: 'active',
};

describe('mortgageRowToInputs', () => {
  it('maps a saved row back to calculator dollars, with dates and home value', () => {
    const inputs = mortgageRowToInputs(
      ROW,
      [{ kind: 'annual', amount_cents: 100000, month_of_year: 12 }],
      { current_value_cents: 45000000 },
      DEFAULTS,
    );
    expect(inputs).toMatchObject({
      price: 425000,
      down: 85000,
      rate: 6.625,
      term: 30,
      tax: 5100,
      insurance: 1800,
      pmi: 0,
      extra: 1000,
      startDate: '2026-12-08',
      firstPaymentDate: '2027-01-01',
      homeValue: 450000,
    });
    expect(inputs.extraRules).toHaveLength(1);
    expect(inputs.extraRules[0]).toMatchObject({ kind: 'annual', amount: 1000, month: 12 });
    // ARM is not stored: it falls back to the local defaults.
    expect(inputs.armEnabled).toBe(false);
  });

  it('maps a full planner rule set; simple-mode `extra` is 0 for non-annual plans', () => {
    const inputs = mortgageRowToInputs(
      ROW,
      [
        { kind: 'monthly', amount_cents: 20000, start_month: null, end_month: null },
        { kind: 'biweekly', amount_cents: 0, start_month: null, end_month: null },
        { kind: 'per-year', amount_cents: 25000, loan_year: 2, lump_cents: 100000, month_of_year: 3 },
      ],
      null,
      DEFAULTS,
    );
    expect(inputs.extra).toBe(0);
    expect(inputs.extraRules).toHaveLength(3);
    expect(inputs.extraRules[0]).toMatchObject({ kind: 'monthly', amount: 200 });
    expect(inputs.extraRules[1]).toMatchObject({ kind: 'biweekly' });
    expect(inputs.extraRules[2]).toMatchObject({ kind: 'per-year', year: 2, amount: 250, lump: 1000, lumpMonth: 3 });
  });

  it('falls back to the purchase price for home value and to defaults for missing dates', () => {
    const inputs = mortgageRowToInputs({ ...ROW, start_date: null, first_payment_date: null }, [], null, DEFAULTS);
    expect(inputs.homeValue).toBe(425000);
    expect(inputs.extra).toBe(0);
    expect(inputs.extraRules).toEqual([]);
    expect(inputs.startDate).toBe(DEFAULTS.startDate);
    expect(inputs.firstPaymentDate).toBe(DEFAULTS.firstPaymentDate);
  });

  it('maps the appreciation assumption set from home_value_assumptions', () => {
    const inputs = mortgageRowToInputs(
      ROW,
      [],
      { current_value_cents: 45000000, appreciation_rules: { default_percent: 2, per_year: { 1: 0, 2: 6 } } },
      DEFAULTS,
    );
    expect(inputs.homeValue).toBe(450000);
    expect(inputs.appreciationRate).toBe(2);
    expect(inputs.appreciationPerYear).toEqual({ 1: 0, 2: 6 });
  });

  it('falls back to the default 3% when the value row has no rules', () => {
    const inputs = mortgageRowToInputs(ROW, [], { current_value_cents: 45000000 }, DEFAULTS);
    expect(inputs.appreciationRate).toBe(3);
    expect(inputs.appreciationPerYear).toEqual({});
    const noRow = mortgageRowToInputs(ROW, [], null, DEFAULTS);
    expect(noRow.appreciationRate).toBe(3);
    expect(noRow.appreciationPerYear).toEqual({});
  });

  it('maps scenario rows to UI scenario copies', () => {
    const inputs = mortgageRowToInputs(
      ROW,
      [],
      null,
      DEFAULTS,
      [{
        id: 's-1',
        name: '15-year',
        overrides: {
          purchase_price_cents: 42500000,
          down_payment_cents: 8500000,
          annual_rate: 6.625,
          term_years: 15,
          annual_tax_cents: 510000,
          annual_insurance_cents: 180000,
          monthly_pmi_cents: 0,
          extra_payment_rules: [{ kind: 'monthly', amountCents: 20000, startMonth: null, endMonth: null }],
          appreciation_rules: { default_percent: 2, per_year: { 1: 0 } },
        },
      }],
    );
    expect(inputs.scenarios).toHaveLength(1);
    expect(inputs.scenarios[0]).toMatchObject({
      id: 's-1',
      name: '15-year',
      price: 425000,
      term: 15,
      appreciationRate: 2,
    });
    expect(inputs.scenarios[0].extraRules[0]).toMatchObject({ kind: 'monthly', amount: 200 });
  });

  it('falls back to no scenarios when no scenario rows exist', () => {
    expect(mortgageRowToInputs(ROW, [], null, DEFAULTS).scenarios).toEqual([]);
    expect(mortgageRowToInputs(ROW, [], null, DEFAULTS, null).scenarios).toEqual([]);
  });

  it('throws with no row', () => {
    expect(() => mortgageRowToInputs(null, null, null, DEFAULTS)).toThrow();
  });
});

describe('loadUserMortgage', () => {
  it('returns null when the user has no saved mortgage', async () => {
    const { client } = mockClient({ mortgages: [] });
    expect(await loadUserMortgage(client, 'user-1', DEFAULTS)).toBeNull();
  });

  it('loads the active mortgage with its extra rule and home value', async () => {
    const { client } = mockClient({
      mortgages: [ROW],
      rules: [{ kind: 'annual', amount_cents: 100000, month_of_year: 12 }],
      values: [{ current_value_cents: 45000000 }],
    });
    const loaded = await loadUserMortgage(client, 'user-1', DEFAULTS);
    expect(loaded.mortgageId).toBe('mortgage-1');
    expect(loaded.inputs.extra).toBe(1000);
    expect(loaded.inputs.extraRules).toHaveLength(1);
    expect(loaded.inputs.homeValue).toBe(450000);
    expect(loaded.inputs.startDate).toBe('2026-12-08');
  });

  it('loads the saved scenario copies with the mortgage', async () => {
    const { client } = mockClient({
      mortgages: [ROW],
      scenarios: [{
        id: 's-1',
        name: '15-year',
        overrides: {
          purchase_price_cents: 42500000,
          down_payment_cents: 8500000,
          annual_rate: 6.625,
          term_years: 15,
          extra_payment_rules: [],
        },
      }],
    });
    const loaded = await loadUserMortgage(client, 'user-1', DEFAULTS);
    expect(loaded.inputs.scenarios).toHaveLength(1);
    expect(loaded.inputs.scenarios[0]).toMatchObject({ id: 's-1', name: '15-year', term: 15 });
  });
});

describe('saveUserMortgage', () => {
  it('creates the mortgage, rule, and home value when the user has none', async () => {
    const { client, calls } = mockClient();
    const id = await saveUserMortgage(client, 'user-1', { ...DEFAULTS, extra: 1000 }, null);
    expect(id).toBe('mortgage-1');
    const mortgageInsert = calls.find((c) => c.table === 'mortgages' && c.op === 'insert');
    expect(mortgageInsert.row.start_date).toBe('2026-12-08');
    expect(mortgageInsert.row.first_payment_date).toBe('2027-01-01');
    expect(mortgageInsert.row.term_years).toBe(30);
    expect(calls.some((c) => c.table === 'extra_payment_rules' && c.op === 'insert')).toBe(true);
    expect(calls.some((c) => c.table === 'home_value_assumptions' && c.op === 'insert')).toBe(true);
    const valueInsert = calls.find((c) => c.table === 'home_value_assumptions' && c.op === 'insert');
    expect(valueInsert.row.current_value_cents).toBe(42500000);
    // Phase 5: the default 3% assumption is written, not an empty object.
    expect(valueInsert.row.appreciation_rules).toEqual({ default_percent: 3, per_year: {} });
  });

  it('saves a custom appreciation set with the home value', async () => {
    const { client, calls } = mockClient({ values: [{ id: 'value-1' }] });
    const inputs = { ...DEFAULTS, appreciationRate: 2, appreciationPerYear: { 1: 0, 2: 6 } };
    await saveUserMortgage(client, 'user-1', inputs, 'mortgage-1');
    const valueUpdate = calls.find((c) => c.table === 'home_value_assumptions' && c.op === 'update');
    expect(valueUpdate.row.appreciation_rules).toEqual({ default_percent: 2, per_year: { 1: 0, 2: 6 } });
  });

  it('updates the existing mortgage and replaces the extra rule', async () => {
    const { client, calls } = mockClient();
    const id = await saveUserMortgage(client, 'user-1', { ...DEFAULTS, extra: 0 }, 'mortgage-1');
    expect(id).toBe('mortgage-1');
    expect(calls.some((c) => c.table === 'mortgages' && c.op === 'update')).toBe(true);
    expect(calls.some((c) => c.table === 'extra_payment_rules' && c.op === 'delete')).toBe(true);
    // Extra is 0: the old rule is deleted and no new one is inserted.
    expect(calls.some((c) => c.table === 'extra_payment_rules' && c.op === 'insert')).toBe(false);
  });

  it('saves a full planner rule set (monthly + biweekly + per-year)', async () => {
    const { client, calls } = mockClient();
    const inputs = {
      ...DEFAULTS,
      extra: 0,
      extraRules: [
        { id: 'a', kind: 'monthly', amount: 200, startMonth: null, endMonth: null },
        { id: 'b', kind: 'biweekly', startMonth: null, endMonth: null },
        { id: 'c', kind: 'per-year', year: 2, amount: 250, lump: 1000, lumpMonth: 3 },
      ],
    };
    const id = await saveUserMortgage(client, 'user-1', inputs, 'mortgage-1');
    expect(id).toBe('mortgage-1');
    const ruleInserts = calls.filter((c) => c.table === 'extra_payment_rules' && c.op === 'insert');
    expect(ruleInserts).toHaveLength(3);
    expect(ruleInserts.map((c) => c.row.kind)).toEqual(['monthly', 'biweekly', 'per-year']);
    expect(ruleInserts[1].row.amount_cents).toBe(0); // biweekly: derived
    expect(ruleInserts[2].row.loan_year).toBe(2);
  });

  it('saves the scenario copies wholesale (delete + insert) on update', async () => {
    const { client, calls } = mockClient();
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
    const id = await saveUserMortgage(client, 'user-1', { ...DEFAULTS, scenarios: [scenario] }, 'mortgage-1');
    expect(id).toBe('mortgage-1');
    expect(calls.some((c) => c.table === 'scenarios' && c.op === 'delete')).toBe(true);
    const scenarioInserts = calls.filter((c) => c.table === 'scenarios' && c.op === 'insert');
    expect(scenarioInserts).toHaveLength(1);
    expect(scenarioInserts[0].row).toMatchObject({
      mortgage_id: 'mortgage-1',
      name: '15-year',
      overrides: { term_years: 15 },
    });
    expect(scenarioInserts[0].row.overrides.purchase_price_cents).toBe(42_500_000);
  });

  it('deletes stale scenarios when the user has none left', async () => {
    const { client, calls } = mockClient();
    await saveUserMortgage(client, 'user-1', { ...DEFAULTS, scenarios: [] }, 'mortgage-1');
    expect(calls.some((c) => c.table === 'scenarios' && c.op === 'delete')).toBe(true);
    expect(calls.some((c) => c.table === 'scenarios' && c.op === 'insert')).toBe(false);
  });

  it('throws when the mortgage insert fails', async () => {
    const { client } = mockClient({ errorOn: 'mortgages' });
    await expect(saveUserMortgage(client, 'user-1', DEFAULTS, null)).rejects.toThrow('insert failed');
  });
});
