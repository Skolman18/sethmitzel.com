import { describe, it, expect } from 'vitest';
import { exportUserData } from './exportUserData.js';

// Mock Supabase client: table → rows, with eq/in filters recorded.
function mockClient(tables) {
  const calls = [];
  const from = (table) => {
    const rows = tables[table] ?? [];
    const query = {
      select: () => query,
      eq: (col, val) => {
        calls.push({ table, op: 'eq', col, val });
        return Promise.resolve({ data: rows.filter((r) => r[col] === val || r.owner_id === val || r.id === val), error: null });
      },
      in: (col, vals) => {
        calls.push({ table, op: 'in', col, vals });
        return Promise.resolve({ data: rows.filter((r) => vals.includes(r[col])), error: null });
      },
    };
    return query;
  };
  return { client: { from }, calls };
}

describe('exportUserData', () => {
  it('exports all six tables, scoped to the user and their mortgages', async () => {
    const { client, calls } = mockClient({
      profiles: [{ id: 'user-1', display_name: 'Seth' }],
      mortgages: [
        { id: 'm-1', owner_id: 'user-1', purchase_price_cents: 42500000 },
        { id: 'm-2', owner_id: 'user-1', purchase_price_cents: 30000000 },
        { id: 'm-3', owner_id: 'user-2', purchase_price_cents: 10000000 },
      ],
      extra_payment_rules: [{ id: 'r-1', mortgage_id: 'm-1', kind: 'annual', amount_cents: 100000 }],
      scenarios: [{ id: 's-1', mortgage_id: 'm-2', name: '15-year' }],
      payment_records: [],
      home_value_assumptions: [{ id: 'h-1', mortgage_id: 'm-1', current_value_cents: 45000000 }],
    });
    const out = await exportUserData(client, 'user-1');
    expect(out.user_id).toBe('user-1');
    expect(out.data.profiles).toHaveLength(1);
    expect(out.data.mortgages.map((m) => m.id)).toEqual(['m-1', 'm-2']);
    expect(out.data.extra_payment_rules).toHaveLength(1);
    expect(out.data.scenarios).toHaveLength(1);
    expect(out.data.home_value_assumptions).toHaveLength(1);
    // Child tables are fetched by the user's mortgage ids only.
    const inCall = calls.find((c) => c.table === 'scenarios');
    expect(inCall.vals).toEqual(['m-1', 'm-2']);
  });

  it('exports empty child tables when the user has no mortgages', async () => {
    const { client } = mockClient({ profiles: [{ id: 'user-1' }], mortgages: [] });
    const out = await exportUserData(client, 'user-1');
    expect(out.data.mortgages).toEqual([]);
    expect(out.data.extra_payment_rules).toEqual([]);
    expect(out.data.scenarios).toEqual([]);
    expect(out.data.payment_records).toEqual([]);
    expect(out.data.home_value_assumptions).toEqual([]);
  });

  it('throws when the mortgages read fails', async () => {
    const client = {
      from: () => ({
        select: () => ({ eq: async () => ({ data: null, error: new Error('boom') }) }),
      }),
    };
    await expect(exportUserData(client, 'user-1')).rejects.toThrow('boom');
  });
});
