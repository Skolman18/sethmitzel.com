import { describe, it, expect, beforeEach } from 'vitest';
import { saveGuestInputs, saveToolInputs, loadGuestInputs, hasGuestInputs, clearGuestInputs, sanitizeGuestInputs } from './guestStorage.js';
import { GUEST_STORAGE_KEY } from './authConfig.js';

// In-memory stand-in for localStorage (jsdom's localStorage is also
// available, but an explicit fake keeps these tests storage-agnostic).
function memoryStorage(initial = {}) {
  const store = { ...initial };
  return {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => {
      store[k] = String(v);
    },
    removeItem: (k) => {
      delete store[k];
    },
  };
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
  scenarios: [],
  refinance: {
    balance: 340000, rate: 6.625, payment: 2177, remainingMonths: 360,
    newRate: 5.5, newTerm: 30, closingCosts: 5000,
  },
  affordability: {
    income: 107000, debts: 537, down: 85000, rate: 6.625, term: 30,
    tax: 5100, insurance: 1800, pmi: 0, hoa: 0, budget: 0,
  },
  tools: {
    payoffTargetYears: 20, recastLump: 10000,
    closingItems: [
      { name: 'Origination fee', amount: 2500 },
      { name: 'Appraisal', amount: 600 },
      { name: 'Title search & insurance', amount: 1200 },
      { name: 'Recording fees', amount: 200 },
      { name: 'Prepaid taxes & insurance', amount: 1500 },
    ],
    sellerCredits: 0, newTax: 5610, compareRate: 5.625, compareDownPct: 10,
    armRate: 5.875, armFixed: 5, armInterval: 12, armChange: 0.25, armCap: 11.875,
  },
  payments: [],
};

describe('guestStorage round-trip', () => {
  let storage;
  beforeEach(() => {
    storage = memoryStorage();
  });

  it('saves and loads the same inputs under the versioned key', () => {
    const inputs = { ...DEFAULTS, price: 500000, extra: 1200, armEnabled: true };
    saveGuestInputs(storage, inputs);
    expect(loadGuestInputs(storage, DEFAULTS)).toEqual(inputs);
    const raw = JSON.parse(storage.getItem(GUEST_STORAGE_KEY));
    expect(raw.version).toBe(1);
    expect(raw.savedAt).toBeTruthy();
  });

  it('returns null when nothing is saved', () => {
    expect(loadGuestInputs(storage, DEFAULTS)).toBeNull();
    expect(hasGuestInputs(storage)).toBe(false);
  });

  it('returns null for bad JSON, wrong version, or wrong shape — never throws', () => {
    storage.setItem(GUEST_STORAGE_KEY, 'not json{');
    expect(loadGuestInputs(storage, DEFAULTS)).toBeNull();
    storage.setItem(GUEST_STORAGE_KEY, JSON.stringify({ version: 2, inputs: DEFAULTS }));
    expect(loadGuestInputs(storage, DEFAULTS)).toBeNull();
    storage.setItem(GUEST_STORAGE_KEY, JSON.stringify({ version: 1, inputs: 'nope' }));
    expect(loadGuestInputs(storage, DEFAULTS)).toBeNull();
  });

  it('drops unknown keys and falls back to defaults for invalid values', () => {
    const saved = {
      ...DEFAULTS,
      price: 'not a number',
      rate: 99,
      term: 20,
      armFixed: 4,
      extra: -500,
      armEnabled: 'yes',
      injected: 'drop me',
    };
    saveGuestInputs(storage, saved);
    const loaded = loadGuestInputs(storage, DEFAULTS);
    expect(loaded.price).toBe(DEFAULTS.price);
    expect(loaded.rate).toBe(25); // clamped to the UI max
    expect(loaded.term).toBe(20); // Phase 3: 20-year is a valid term now
    expect(loaded.armFixed).toBe(DEFAULTS.armFixed);
    expect(loaded.extra).toBe(0); // clamped to min 0
    expect(loaded.armEnabled).toBe(DEFAULTS.armEnabled);
    expect(loaded).not.toHaveProperty('injected');
  });

  it('clear removes the key', () => {
    saveGuestInputs(storage, DEFAULTS);
    expect(hasGuestInputs(storage)).toBe(true);
    clearGuestInputs(storage);
    expect(hasGuestInputs(storage)).toBe(false);
    expect(loadGuestInputs(storage, DEFAULTS)).toBeNull();
  });

  it('save never throws when storage is unavailable', () => {
    const broken = {
      getItem: () => null,
      setItem: () => {
        throw new Error('quota');
      },
      removeItem: () => {
        throw new Error('denied');
      },
    };
    expect(() => saveGuestInputs(broken, DEFAULTS)).not.toThrow();
    expect(() => clearGuestInputs(broken)).not.toThrow();
  });

  it('sanitizeGuestInputs keeps valid values as-is', () => {
    expect(sanitizeGuestInputs({ ...DEFAULTS }, DEFAULTS)).toEqual(DEFAULTS);
    expect(sanitizeGuestInputs(null, DEFAULTS)).toEqual(DEFAULTS);
  });

  it('Phase 3 keys round-trip; invalid terms and dates fall back', () => {
    const inputs = {
      ...DEFAULTS,
      term: 7, // custom term
      startDate: '2020-03-15',
      firstPaymentDate: '2020-04-01',
      homeValue: 510000,
    };
    saveGuestInputs(storage, inputs);
    expect(loadGuestInputs(storage, DEFAULTS)).toEqual(inputs);

    const bad = sanitizeGuestInputs(
      { ...DEFAULTS, term: 45, startDate: 'not-a-date', firstPaymentDate: '2027-13-40', homeValue: -5 },
      DEFAULTS,
    );
    expect(bad.term).toBe(40); // clamped to the 40-year max
    expect(bad.startDate).toBe(DEFAULTS.startDate);
    expect(bad.firstPaymentDate).toBe(DEFAULTS.firstPaymentDate);
    expect(bad.homeValue).toBe(0); // clamped to min 0
    expect(sanitizeGuestInputs({ ...DEFAULTS, term: 7.5 }, DEFAULTS).term).toBe(DEFAULTS.term);
  });

  it('Phase 4 extraRules round-trip; bad rules are dropped, never crash the load', () => {
    const rules = [
      { id: 'a', kind: 'monthly', amount: 200, startMonth: null, endMonth: null },
      { id: 'b', kind: 'biweekly', startMonth: 1, endMonth: 60 },
      { id: 'c', kind: 'per-year', year: 2, amount: 250, lump: 1000, lumpMonth: 3 },
      { id: 'd', kind: 'lump', amount: 5000, date: '2027-06-15' },
    ];
    saveGuestInputs(storage, { ...DEFAULTS, extraRules: rules });
    expect(loadGuestInputs(storage, DEFAULTS).extraRules).toEqual(rules);

    const bad = sanitizeGuestInputs(
      { ...DEFAULTS, extraRules: [{ kind: 'weekly', amount: 100 }, { kind: 'monthly', amount: -5 }, 'junk', null] },
      DEFAULTS,
    );
    expect(bad.extraRules).toEqual([]);
    expect(sanitizeGuestInputs({ ...DEFAULTS, extraRules: 'not an array' }, DEFAULTS).extraRules).toEqual([]);
    // A Phase 3 save has no extraRules key at all: loads as no plan.
    const { extraRules: _dropped, ...legacyInputs } = DEFAULTS;
    const legacy = sanitizeGuestInputs({ ...legacyInputs, extra: 1000 }, DEFAULTS);
    expect(legacy.extraRules).toEqual([]);
    expect(legacy.extra).toBe(1000);
  });

  it('Phase 5 appreciation keys round-trip; bad overrides fall back safely', () => {
    const inputs = { ...DEFAULTS, appreciationRate: 2, appreciationPerYear: { 1: 0, 2: 6 } };
    saveGuestInputs(storage, inputs);
    expect(loadGuestInputs(storage, DEFAULTS)).toEqual(inputs);

    const bad = sanitizeGuestInputs(
      { ...DEFAULTS, appreciationRate: 99, appreciationPerYear: { 0: 3, x: 3, 1: 'high', 2: 99 } },
      DEFAULTS,
    );
    expect(bad.appreciationRate).toBe(20); // clamped to the UI max
    expect(bad.appreciationPerYear).toEqual({ 2: 20 }); // bad rows dropped, rate clamped
    expect(sanitizeGuestInputs({ ...DEFAULTS, appreciationPerYear: 'not an object' }, DEFAULTS).appreciationPerYear).toEqual({});
    // A Phase 4 save has no appreciation keys: loads as the 3% default.
    const { appreciationRate: _r, appreciationPerYear: _p, ...legacyInputs } = DEFAULTS;
    const legacy = sanitizeGuestInputs(legacyInputs, DEFAULTS);
    expect(legacy.appreciationRate).toBe(3);
    expect(legacy.appreciationPerYear).toEqual({});
  });

  it('Phase 7 tool keys round-trip; bad tool state falls back to the defaults', () => {
    const inputs = {
      ...DEFAULTS,
      refinance: { ...DEFAULTS.refinance, newRate: 4.5, newTerm: 15 },
      affordability: { ...DEFAULTS.affordability, budget: 2000 },
      tools: { ...DEFAULTS.tools, payoffTargetYears: 15, recastLump: 25000 },
    };
    saveGuestInputs(storage, inputs);
    expect(loadGuestInputs(storage, DEFAULTS)).toEqual(inputs);

    const bad = sanitizeGuestInputs(
      {
        ...DEFAULTS,
        refinance: { balance: -1, rate: 99, remainingMonths: 0 },
        affordability: 'not an object',
        tools: { payoffTargetYears: 99, closingItems: [{ name: '', amount: 1 }] },
      },
      DEFAULTS,
    );
    expect(bad.refinance.balance).toBe(0);
    expect(bad.refinance.rate).toBe(25);
    expect(bad.refinance.remainingMonths).toBe(1);
    expect(bad.affordability).toEqual(DEFAULTS.affordability);
    expect(bad.tools.payoffTargetYears).toBe(40);
    expect(bad.tools.closingItems).toEqual(DEFAULTS.tools.closingItems);
    // A Phase 6 save has no tool keys: loads as the tool defaults.
    const { refinance: _rf, affordability: _af, tools: _t, ...legacyInputs } = DEFAULTS;
    const legacy = sanitizeGuestInputs(legacyInputs, DEFAULTS);
    expect(legacy.refinance).toEqual(DEFAULTS.refinance);
    expect(legacy.affordability).toEqual(DEFAULTS.affordability);
    expect(legacy.tools).toEqual(DEFAULTS.tools);
  });

  it('Phase 8 payment records round-trip; a corrupt entry is dropped, never half-loaded', () => {
    const record = {
      id: 'p1',
      scheduledPaymentNumber: 1,
      actualDate: '2027-01-01',
      principal: 299.97,
      interest: 1877.08,
      escrow: 575,
      extra: 0,
      lateFees: 0,
      verifiedBalance: null,
      notes: 'paid online',
    };
    const inputs = { ...DEFAULTS, payments: [record] };
    saveGuestInputs(storage, inputs);
    expect(loadGuestInputs(storage, DEFAULTS)).toEqual(inputs);

    const bad = sanitizeGuestInputs(
      {
        ...DEFAULTS,
        payments: [
          record,
          { scheduledPaymentNumber: 2, actualDate: 'garbage', principal: 100 },
          { scheduledPaymentNumber: 3, actualDate: '2027-03-01', principal: -50 },
        ],
      },
      DEFAULTS,
    );
    expect(bad.payments).toHaveLength(2);
    expect(bad.payments[0]).toEqual(record);
    expect(bad.payments[1].principal).toBe(0);
    // A Phase 7 save has no payments key: loads as no records.
    const { payments: _p, ...legacyInputs } = DEFAULTS;
    expect(sanitizeGuestInputs(legacyInputs, DEFAULTS).payments).toEqual([]);
  });

  it('saveToolInputs updates only the tool keys of an existing entry, never creates one', () => {
    // No entry yet: a signed-in user's tool edits create nothing (so the
    // import offer can never be triggered by tool use).
    saveToolInputs(storage, { refinance: { ...DEFAULTS.refinance, newRate: 4 } });
    expect(storage.getItem(GUEST_STORAGE_KEY)).toBeNull();

    // With an entry present, only the tool keys change.
    saveGuestInputs(storage, DEFAULTS);
    saveToolInputs(storage, { tools: { ...DEFAULTS.tools, recastLump: 25000 } });
    const loaded = loadGuestInputs(storage, DEFAULTS);
    expect(loaded.tools.recastLump).toBe(25000);
    expect(loaded.price).toBe(DEFAULTS.price);
    expect(loaded.refinance).toEqual(DEFAULTS.refinance);
    // Corrupt entry: no-op, never throws.
    storage.setItem(GUEST_STORAGE_KEY, 'not json');
    expect(() => saveToolInputs(storage, { tools: DEFAULTS.tools })).not.toThrow();
  });
});
