// Phase 6 — Scenario Comparison: engine (scenarioComparison) + lib
// (scenario snapshots, names, DB mapping, presets, sanitize).
import { describe, it, expect } from 'vitest';
import {
  scenarioComparison,
  buildSchedule,
} from '../src/engine/mortgage-engine.js';
import {
  makeScenarioFromInputs,
  nextScenarioName,
  uniqueName,
  validateScenarioName,
  validateScenario,
  scenarioPmiApplies,
  scenarioToEngineInput,
  scenarioToEngineRules,
  scenarioToDbRow,
  dbRowToScenario,
  sanitizeScenarios,
  buildPresetScenarios,
  describeScenario,
} from '../src/lib/scenarios.js';
import { saveGuestInputs, loadGuestInputs } from '../src/lib/guestStorage.js';
import { makeUiRule } from '../src/lib/extraPlan.js';

// Default loan ($340,000, 6.625%, 30 yr, start 2026-12-01), the same
// schedule the Phase 4/5 goldens use.
const DEFAULTS = {
  principalCents: 34_000_000,
  annualRatePct: 6.625,
  termYears: 30,
  taxAnnualCents: 510_000,
  insuranceAnnualCents: 180_000,
  pmiMonthlyCents: 0,
  homePriceCents: 42_500_000,
  startDate: '2026-12-01',
};
const OPTS = { homeValueCents: 42_500_000, appreciationPct: 3, compareYear: 5 };

const BASE_INPUTS = {
  price: 425000,
  down: 85000,
  rate: 6.625,
  term: 30,
  tax: 5100,
  insurance: 1800,
  pmi: 112,
  extraRules: [],
  appreciationRate: 3,
  appreciationPerYear: {},
  startDate: '2026-12-01',
};

describe('scenarioComparison — engine', () => {
  it('includes the base first, then each scenario, with balance/equity at the compare year', () => {
    const out = scenarioComparison(DEFAULTS, [
      { name: '15-year', overrides: { termYears: 15 }, homeValueCents: 42_500_000 },
    ], OPTS);
    expect(out).toHaveLength(2);
    const [base, fifteen] = out;
    expect(base.name).toBe('Base');
    expect(base.monthlyPaymentCents).toBe(217_706);
    expect(base.monthlyTotalCents).toBe(275_206); // P&I $2,177.06 + escrow $575
    expect(base.totalInterestCents).toBe(44_374_062);
    expect(base.interestSavedCents).toBe(0);
    expect(base.extraContributedCents).toBe(0);
    expect(base.yearsSaved).toBe(0);
    expect(base.payoffDateLabel).toBe('Dec 2056');
    // Year 5 agrees with the Phase 5 equity goldens exactly.
    expect(base.balanceAtYearCents).toBe(31_873_116);
    expect(base.homeValueAtYearCents).toBe(49_269_148);
    expect(base.equityAtYearCents).toBe(17_396_032);

    expect(fifteen.monthlyPaymentCents).toBe(298_518);
    expect(fifteen.monthlyTotalCents).toBe(356_018);
    expect(fifteen.totalInterestCents).toBe(19_733_219);
    expect(fifteen.interestSavedCents).toBe(24_640_843);
    expect(fifteen.payoffDateLabel).toBe('Dec 2041');
    expect(fifteen.payoffMonths).toBe(180);
    expect(fifteen.yearsSaved).toBe(15);
    expect(fifteen.balanceAtYearCents).toBe(26_143_350);
    expect(fifteen.equityAtYearCents).toBe(23_125_798);
  });

  it('a lower rate saves interest and builds equity faster', () => {
    const out = scenarioComparison(DEFAULTS, [
      { name: 'Rate 5.625%', overrides: { annualRatePct: 5.625 }, homeValueCents: 42_500_000 },
    ], OPTS);
    expect(out[1].monthlyPaymentCents).toBe(195_723);
    expect(out[1].interestSavedCents).toBe(7_913_718);
    expect(out[1].balanceAtYearCents).toBe(31_488_277);
    expect(out[1].equityAtYearCents).toBe(17_780_871);
  });

  it('a worse scenario shows negative interest saved', () => {
    const out = scenarioComparison(DEFAULTS, [
      {
        name: 'Down 10%',
        overrides: { principalCents: 38_250_000, homePriceCents: 42_500_000, pmiMonthlyCents: 11200 },
        homeValueCents: 42_500_000,
      },
    ], OPTS);
    expect(out[1].totalInterestCents).toBe(49_920_819);
    expect(out[1].interestSavedCents).toBe(-5_546_757);
    expect(out[1].monthlyTotalCents).toBe(313_619); // P&I + escrow $575 + PMI $112
    expect(out[1].equityAtYearCents).toBe(13_411_892);
  });

  it('a scenario extra-payment plan is reflected (Phase 4 goldens)', () => {
    const out = scenarioComparison(DEFAULTS, [
      {
        name: 'Monthly $200',
        overrides: {},
        extraRules: [{ kind: 'monthly', amountCents: 20000, startMonth: null, endMonth: null }],
        homeValueCents: 42_500_000,
      },
    ], OPTS);
    expect(out[1].interestSavedCents).toBe(11_061_634);
    expect(out[1].extraContributedCents).toBe(5_660_000);
    expect(out[1].payoffDateLabel).toBe('Aug 2050');
    expect(out[1].yearsSaved).toBe(6.33);
    expect(out[1].balanceAtYearCents).toBe(30_455_071);
    expect(out[1].equityAtYearCents).toBe(18_814_077);
  });

  it('an empty extraRules array clears the base annual extra', () => {
    const withExtra = { ...DEFAULTS, extraAnnualCents: 100_000 };
    const out = scenarioComparison(withExtra, [
      { name: 'No extras', overrides: {}, extraRules: [], homeValueCents: 42_500_000 },
    ], OPTS);
    expect(out[0].extraContributedCents).toBe(2_600_000); // base keeps its $1,000/yr
    expect(out[1].extraContributedCents).toBe(0);
    expect(out[1].payoffMonths).toBe(360);
  });

  it('a different price uses its own price as the equity base', () => {
    const out = scenarioComparison(DEFAULTS, [
      {
        name: 'Price -10%',
        overrides: { principalCents: 30_600_000, homePriceCents: 38_250_000 },
        homeValueCents: 38_250_000,
      },
    ], OPTS);
    expect(out[1].interestSavedCents).toBe(4_437_407);
    expect(out[1].homeValueAtYearCents).toBe(44_342_233);
    expect(out[1].equityAtYearCents).toBe(15_656_428);
  });

  it('compareYear 1 matches the Phase 5 year-1 goldens', () => {
    const out = scenarioComparison(DEFAULTS, [
      { name: '15-year', overrides: { termYears: 15 }, homeValueCents: 42_500_000 },
    ], { ...OPTS, compareYear: 1 });
    expect(out[0].balanceAtYearCents).toBe(33_628_897);
    expect(out[0].equityAtYearCents).toBe(10_146_103);
    expect(out[1].balanceAtYearCents).toBe(32_629_157);
    expect(out[1].equityAtYearCents).toBe(11_145_843);
  });

  it('past a scenario payoff the balance is $0 and the value keeps appreciating', () => {
    const out = scenarioComparison(DEFAULTS, [
      { name: '15-year', overrides: { termYears: 15 }, homeValueCents: 42_500_000 },
    ], { ...OPTS, compareYear: 30 });
    expect(out[1].balanceAtYearCents).toBe(0);
    expect(out[1].homeValueAtYearCents).toBe(103_158_655);
    expect(out[1].equityAtYearCents).toBe(103_158_655);
    expect(out[0].equityAtYearCents).toBe(103_158_655);
  });

  it('per-year appreciation overrides flow through the comparison', () => {
    const out = scenarioComparison(DEFAULTS, [], {
      ...OPTS, appreciationByYear: { 1: 0, 2: 6 },
    });
    expect(out[0].homeValueAtYearCents).toBe(49_227_351);
    expect(out[0].equityAtYearCents).toBe(17_354_235);
  });

  it('a scenario can carry its own appreciation assumption', () => {
    const out = scenarioComparison(DEFAULTS, [
      { name: 'Flat values', overrides: {}, homeValueCents: 42_500_000, appreciationPct: 0 },
    ], OPTS);
    expect(out[0].homeValueAtYearCents).toBe(49_269_148); // base still 3%
    expect(out[1].homeValueAtYearCents).toBe(42_500_000); // scenario flat
    expect(out[1].equityAtYearCents).toBe(42_500_000 - 31_873_116);
  });

  it('entries match their underlying schedules', () => {
    const scenarios = [
      { name: '15-year', overrides: { termYears: 15 }, homeValueCents: 42_500_000 },
      { name: 'Rate 5.5%', overrides: { annualRatePct: 5.5 }, homeValueCents: 42_500_000 },
    ];
    const out = scenarioComparison(DEFAULTS, scenarios, OPTS);
    for (let i = 1; i < out.length; i += 1) {
      const sched = buildSchedule({ ...DEFAULTS, ...scenarios[i - 1].overrides });
      expect(out[i].monthlyPaymentCents).toBe(sched.monthlyPaymentCents);
      expect(out[i].totalInterestCents).toBe(sched.totalInterestCents);
      expect(out[i].totalPrincipalCents).toBe(sched.totalPrincipalCents);
      expect(out[i].payoffMonths).toBe(sched.payoffMonths);
      expect(out[i].payoffDateISO).toBe(sched.payoffDateISO);
    }
  });

  it('rejects bad inputs', () => {
    expect(() => scenarioComparison(DEFAULTS, null, OPTS)).toThrow(RangeError);
    expect(() => scenarioComparison(DEFAULTS, [{ overrides: {} }], OPTS)).toThrow(RangeError);
    expect(() => scenarioComparison(DEFAULTS, [], { ...OPTS, compareYear: 0 })).toThrow(RangeError);
    expect(() => scenarioComparison(DEFAULTS, [], { ...OPTS, compareYear: 2.5 })).toThrow(RangeError);
    expect(() => scenarioComparison(DEFAULTS, [], { homeValueCents: 0, appreciationPct: 3 })).toThrow(RangeError);
    expect(() => scenarioComparison(DEFAULTS, [
      { name: 'Bad', overrides: {}, homeValueCents: 42_500_000, appreciationPct: 'high' },
    ], OPTS)).toThrow(RangeError);
  });
});

describe('scenarios lib — snapshots and names', () => {
  it('a snapshot deep-copies the extra plan: editing the scenario never touches the base', () => {
    const inputs = {
      ...BASE_INPUTS,
      extraRules: [makeUiRule('monthly', { amount: 200, startMonth: null, endMonth: null })],
      appreciationPerYear: { 1: 0 },
    };
    const scn = makeScenarioFromInputs('Scenario A', inputs);
    // Mutate the scenario's copies the way the editor would.
    scn.extraRules[0].amount = 999;
    scn.appreciationPerYear[1] = 9;
    scn.price = 100000;
    expect(inputs.extraRules[0].amount).toBe(200);
    expect(inputs.appreciationPerYear).toEqual({ 1: 0 });
    expect(inputs.price).toBe(425000);
    expect(scn.extraRules[0].amount).toBe(999);
  });

  it('nextScenarioName skips taken letters', () => {
    expect(nextScenarioName([])).toBe('Scenario A');
    expect(nextScenarioName([{ name: 'Scenario A' }, { name: 'Scenario B' }])).toBe('Scenario C');
    expect(nextScenarioName([{ name: 'scenario a' }])).toBe('Scenario B');
  });

  it('uniqueName appends (copy) until the name is free', () => {
    expect(uniqueName('15-year', [])).toBe('15-year');
    expect(uniqueName('15-year', [{ name: '15-year' }])).toBe('15-year (copy)');
    expect(uniqueName('15-year', [{ name: '15-year' }, { name: '15-year (copy)' }])).toBe('15-year (copy 2)');
  });

  it('validateScenarioName rejects empty, long, and duplicate names — never a crash', () => {
    const existing = [{ id: 'a', name: 'Scenario A' }];
    expect(validateScenarioName('', existing)).toMatch(/name/);
    expect(validateScenarioName('   ', existing)).toMatch(/name/);
    expect(validateScenarioName('x'.repeat(61), existing)).toMatch(/at most 60/);
    expect(validateScenarioName('Scenario A', existing)).toMatch(/already exists/);
    expect(validateScenarioName('scenario a', existing)).toMatch(/already exists/);
    expect(validateScenarioName('Scenario A', existing, 'a')).toBe(null); // renaming itself is fine
    expect(validateScenarioName('Scenario B', existing)).toBe(null);
  });

  it('validateScenario catches bad numbers', () => {
    const good = makeScenarioFromInputs('A', BASE_INPUTS);
    expect(validateScenario(good)).toBe(null);
    expect(validateScenario({ ...good, price: 0 })).toMatch(/more than \$0/);
    expect(validateScenario({ ...good, down: 500000 })).toMatch(/greater than the home price/);
    expect(validateScenario({ ...good, rate: 30 })).toMatch(/between 0% and 25%/);
    expect(validateScenario({ ...good, term: 0 })).toMatch(/1 to 40/);
    expect(validateScenario({ ...good, term: 41 })).toMatch(/1 to 40/);
    expect(validateScenario({ ...good, appreciationPerYear: { 31: 3 } })).toMatch(/outside the 30-year loan/);
    expect(validateScenario({ ...good, extraRules: [{ kind: 'per-year', year: 31 }] })).toMatch(/outside the 30-year loan/);
  });

  it('PMI applies only under 20% down, per scenario', () => {
    expect(scenarioPmiApplies(makeScenarioFromInputs('A', BASE_INPUTS))).toBe(false);
    expect(scenarioPmiApplies(makeScenarioFromInputs('A', { ...BASE_INPUTS, down: 42500 }))).toBe(true);
    const input = scenarioToEngineInput(makeScenarioFromInputs('A', { ...BASE_INPUTS, down: 42500 }), '2026-12-01');
    expect(input.pmiMonthlyCents).toBe(11200);
    expect(input.principalCents).toBe(38_250_000);
  });

  it('engine rules round-trip through the scenario (monthly + lump)', () => {
    const scn = makeScenarioFromInputs('A', {
      ...BASE_INPUTS,
      extraRules: [
        makeUiRule('monthly', { amount: 200, startMonth: null, endMonth: null }),
        makeUiRule('lump', { amount: 5000, date: '2027-06-15' }),
      ],
    });
    const rules = scenarioToEngineRules(scn, '2026-12-01');
    expect(rules).toEqual([
      { kind: 'monthly', amountCents: 20000, startMonth: null, endMonth: null },
      { kind: 'lump', amountCents: 500000, month: 7 },
    ]);
  });
});

describe('scenarios lib — DB mapping', () => {
  const scn = makeScenarioFromInputs('15-year', {
    ...BASE_INPUTS,
    term: 15,
    extraRules: [makeUiRule('monthly', { amount: 200, startMonth: null, endMonth: null })],
    appreciationRate: 2,
    appreciationPerYear: { 1: 0, 2: 6 },
  });

  it('scenarioToDbRow writes engine units into overrides jsonb', () => {
    const row = scenarioToDbRow('mortgage-1', scn, '2026-12-01');
    expect(row).toMatchObject({
      mortgage_id: 'mortgage-1',
      name: '15-year',
      overrides: {
        purchase_price_cents: 42_500_000,
        down_payment_cents: 8_500_000,
        annual_rate: 6.625,
        term_years: 15,
        annual_tax_cents: 510_000,
        annual_insurance_cents: 180_000,
        monthly_pmi_cents: 0,
        appreciation_rules: { default_percent: 2, per_year: { 1: 0, 2: 6 } },
      },
    });
    expect(row.overrides.extra_payment_rules).toEqual([
      { kind: 'monthly', amountCents: 20000, startMonth: null, endMonth: null },
    ]);
  });

  it('dbRowToScenario round-trips the row back to UI dollars', () => {
    const row = { id: 's-1', ...scenarioToDbRow('mortgage-1', scn, '2026-12-01') };
    const back = dbRowToScenario(row, '2026-12-01', BASE_INPUTS);
    expect(back).toMatchObject({
      id: 's-1',
      name: '15-year',
      price: 425000,
      down: 85000,
      rate: 6.625,
      term: 15,
      tax: 5100,
      insurance: 1800,
      // 20% down: scenarioToDbRow stores monthly_pmi_cents 0 (PMI does
      // not apply), so the round-trip comes back 0 — same as the
      // mortgages row mapping. The $112 UI default is not a stored fact.
      pmi: 0,
      appreciationRate: 2,
      appreciationPerYear: { 1: 0, 2: 6 },
    });
    expect(back.extraRules).toHaveLength(1);
    expect(back.extraRules[0]).toMatchObject({ kind: 'monthly', amount: 200 });
  });

  it('a corrupt overrides object falls back to defaults, never throws', () => {
    const back = dbRowToScenario({ id: 's-9', name: 'Odd', overrides: null }, '2026-12-01', BASE_INPUTS);
    expect(back.price).toBe(425000);
    expect(back.term).toBe(30);
    expect(back.extraRules).toEqual([]);
  });
});

describe('scenarios lib — sanitize + presets', () => {
  it('sanitizeScenarios drops invalid entries and dedupes names, never throws', () => {
    expect(sanitizeScenarios(null)).toEqual([]);
    expect(sanitizeScenarios('nope')).toEqual([]);
    const good = makeScenarioFromInputs('Scenario A', BASE_INPUTS);
    const out = sanitizeScenarios([
      good,
      { ...good, id: 'x2', name: 'scenario a' }, // duplicate (case-insensitive)
      { ...good, id: 'x3', name: 'Bad', price: 0 }, // invalid
      { name: 'No numbers' }, // invalid
      null,
    ]);
    expect(out).toHaveLength(1);
    expect(out[0].name).toBe('Scenario A');
  });

  it('presets build copies of the current loan', () => {
    const term = buildPresetScenarios('term', BASE_INPUTS);
    expect(term.map((s) => s.name)).toEqual(['15-year fixed', '30-year fixed']);
    expect(term[0].term).toBe(15);
    expect(term[1].term).toBe(30);
    expect(term[0].price).toBe(425000); // the rest is a copy of the base

    const rates = buildPresetScenarios('rates', BASE_INPUTS);
    expect(rates.map((s) => s.name)).toEqual(['Rate 5.63%', 'Rate 7.63%']);
    expect(rates[0].rate).toBe(5.625);
    expect(rates[1].rate).toBe(7.625);

    const down = buildPresetScenarios('down', BASE_INPUTS);
    expect(down.map((s) => s.name)).toEqual(['Down 10%', 'Down 30%']);
    expect(down[0].down).toBe(42500);
    expect(down[1].down).toBe(127500);

    const prices = buildPresetScenarios('prices', BASE_INPUTS);
    expect(prices.map((s) => s.name)).toEqual(['Price $382,500', 'Price $467,500']);
    expect(prices[0].price).toBe(382500);
    expect(prices[0].down).toBe(76500); // down % stays at 20%
    expect(prices[1].price).toBe(467500);

    expect(buildPresetScenarios('refinance', BASE_INPUTS)).toEqual([]);
    expect(buildPresetScenarios('nope', BASE_INPUTS)).toEqual([]);
  });

  it('describeScenario summarizes a copy in one line', () => {
    const scn = makeScenarioFromInputs('A', {
      ...BASE_INPUTS,
      extraRules: [makeUiRule('monthly', { amount: 200, startMonth: null, endMonth: null })],
    });
    expect(describeScenario(scn)).toBe('$425,000 · 6.63% · 30 yr · Monthly extra $200/mo');
    expect(describeScenario(makeScenarioFromInputs('B', BASE_INPUTS))).toContain('no extra payments');
  });
});

describe('guest storage — scenarios round-trip', () => {
  function memoryStorage() {
    const store = {};
    return {
      getItem: (k) => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = v; },
      removeItem: (k) => { delete store[k]; },
    };
  }
  const DEFAULTS_GUEST = { ...BASE_INPUTS, scenarios: [] };

  it('saves and loads scenarios with the rest of the inputs', () => {
    const storage = memoryStorage();
    const scn = makeScenarioFromInputs('Scenario A', BASE_INPUTS);
    saveGuestInputs(storage, { ...BASE_INPUTS, scenarios: [scn] });
    const loaded = loadGuestInputs(storage, DEFAULTS_GUEST);
    expect(loaded.scenarios).toHaveLength(1);
    expect(loaded.scenarios[0]).toMatchObject({ name: 'Scenario A', price: 425000, term: 30 });
  });

  it('a corrupt scenarios entry falls back to no scenarios', () => {
    const storage = memoryStorage();
    saveGuestInputs(storage, { ...BASE_INPUTS, scenarios: [{ name: 'Bad', price: 0 }] });
    const loaded = loadGuestInputs(storage, DEFAULTS_GUEST);
    expect(loaded.scenarios).toEqual([]);
  });
});
