// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { mortgageRowToInputs, loadUserMortgage, saveUserMortgage } from './mortgageApi.js';

// Minimal chainable Supabase query mock: .select().eq().eq().order().limit()
// resolves to canned rows; inserts/updates/deletes record their calls.
function mockClient({ mortgages = [], rules = [], values = [], errorOn = null } = {}) {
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
      table === 'mortgages' ? mortgages : table === 'extra_payment_rules' ? rules : values;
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
        const rows = table === 'mortgages' ? mortgages : table === 'extra_payment_rules' ? rules : values;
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
      { kind: 'annual', amount_cents: 100000, month_of_year: 12 },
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
    // ARM is not stored: it falls back to the local defaults.
    expect(inputs.armEnabled).toBe(false);
  });

  it('falls back to the purchase price for home value and to defaults for missing dates', () => {
    const inputs = mortgageRowToInputs({ ...ROW, start_date: null, first_payment_date: null }, null, null, DEFAULTS);
    expect(inputs.homeValue).toBe(425000);
    expect(inputs.extra).toBe(0);
    expect(inputs.startDate).toBe(DEFAULTS.startDate);
    expect(inputs.firstPaymentDate).toBe(DEFAULTS.firstPaymentDate);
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
    expect(loaded.inputs.homeValue).toBe(450000);
    expect(loaded.inputs.startDate).toBe('2026-12-08');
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

  it('throws when the mortgage insert fails', async () => {
    const { client } = mockClient({ errorOn: 'mortgages' });
    await expect(saveUserMortgage(client, 'user-1', DEFAULTS, null)).rejects.toThrow('insert failed');
  });
});
