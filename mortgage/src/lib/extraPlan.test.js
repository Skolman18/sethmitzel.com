// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import {
  uiRulesToEngineRules,
  engineRulesToUiRules,
  dateToPaymentMonth,
  paymentMonthToDate,
  isSimpleAnnualPlan,
  simpleAnnualAmount,
  describePlan,
  explainPlan,
  validateUiRule,
  sanitizeUiRules,
  monthsToYearsMonths,
} from './extraPlan.js';

const START = '2026-12-01';

describe('dateToPaymentMonth / paymentMonthToDate', () => {
  it('counts from the start month, day of month ignored', () => {
    expect(dateToPaymentMonth('2026-12-15', START)).toBe(1);
    expect(dateToPaymentMonth('2027-01-01', START)).toBe(2);
    expect(dateToPaymentMonth('2027-12-01', START)).toBe(13);
    expect(dateToPaymentMonth('2026-11-30', START)).toBe(1); // before start clamps to 1
    expect(() => dateToPaymentMonth('not-a-date', START)).toThrow(RangeError);
  });

  it('round-trips a payment month to the 1st of that month', () => {
    expect(paymentMonthToDate(1, START)).toBe('2026-12-01');
    expect(paymentMonthToDate(13, START)).toBe('2027-12-01');
    expect(paymentMonthToDate(360, START)).toBe('2056-11-01');
  });
});

describe('uiRulesToEngineRules', () => {
  it('converts dollars to cents and lump dates to months', () => {
    const rules = uiRulesToEngineRules([
      { kind: 'monthly', amount: 200, startMonth: null, endMonth: null },
      { kind: 'annual', amount: 1000, month: 6 },
      { kind: 'lump', amount: 5000, date: '2027-06-15' },
      { kind: 'biweekly', startMonth: 1, endMonth: 60 },
      { kind: 'per-year', year: 2, amount: 250, lump: 1000, lumpMonth: 3 },
    ], START);
    expect(rules).toEqual([
      { kind: 'monthly', amountCents: 20000, startMonth: null, endMonth: null },
      { kind: 'annual', amountCents: 100000, month: 6, startMonth: null, endMonth: null },
      { kind: 'lump', amountCents: 500000, month: 7 },
      { kind: 'biweekly', amountCents: 0, startMonth: 1, endMonth: 60 },
      { kind: 'per-year', year: 2, amountCents: 25000, lumpCents: 100000, lumpMonth: 3 },
    ]);
  });

  it('drops zero-amount rules and invalid kinds', () => {
    expect(uiRulesToEngineRules([
      { kind: 'monthly', amount: 0 },
      { kind: 'annual', amount: 0, month: 12 },
      { kind: 'per-year', year: 1, amount: 0, lump: 0, lumpMonth: 12 },
      { kind: 'weekly', amount: 100 },
      null,
    ], START)).toEqual([]);
    // A zero monthly extra with a lump in the same per-year row survives.
    expect(uiRulesToEngineRules([
      { kind: 'per-year', year: 1, amount: 0, lump: 500, lumpMonth: 12 },
    ], START)).toEqual([
      { kind: 'per-year', year: 1, amountCents: 0, lumpCents: 50000, lumpMonth: 12 },
    ]);
  });

  it('drops a lump with no date; returns [] for non-arrays', () => {
    expect(uiRulesToEngineRules([{ kind: 'lump', amount: 1000 }], START)).toEqual([]);
    expect(uiRulesToEngineRules(null, START)).toEqual([]);
  });
});

describe('engineRulesToUiRules', () => {
  it('round-trips engine rules back to UI dollars/dates', () => {
    const ui = engineRulesToUiRules([
      { kind: 'monthly', amountCents: 20000, startMonth: null, endMonth: null },
      { kind: 'annual', amountCents: 100000, month: 6, startMonth: null, endMonth: null },
      { kind: 'lump', amountCents: 500000, month: 7 },
      { kind: 'biweekly', amountCents: 0, startMonth: 1, endMonth: 60 },
      { kind: 'per-year', year: 2, amountCents: 25000, lumpCents: 100000, lumpMonth: 3 },
    ], START);
    expect(ui[0]).toMatchObject({ kind: 'monthly', amount: 200 });
    expect(ui[1]).toMatchObject({ kind: 'annual', amount: 1000, month: 6 });
    expect(ui[2]).toMatchObject({ kind: 'lump', amount: 5000, date: '2027-06-01' });
    expect(ui[3]).toMatchObject({ kind: 'biweekly', startMonth: 1, endMonth: 60 });
    expect(ui[4]).toMatchObject({ kind: 'per-year', year: 2, amount: 250, lump: 1000, lumpMonth: 3 });
  });
});

describe('simple mode helpers', () => {
  it('recognizes exactly one annual rule as simple mode', () => {
    expect(isSimpleAnnualPlan([{ kind: 'annual', amount: 1000, month: 12 }])).toBe(true);
    expect(isSimpleAnnualPlan([])).toBe(false);
    expect(isSimpleAnnualPlan([{ kind: 'monthly', amount: 200 }])).toBe(false);
    expect(isSimpleAnnualPlan([
      { kind: 'annual', amount: 1000, month: 12 },
      { kind: 'lump', amount: 5000, date: '2027-06-01' },
    ])).toBe(false);
    expect(simpleAnnualAmount([{ kind: 'annual', amount: 1000, month: 12 }])).toBe(1000);
    expect(simpleAnnualAmount([{ kind: 'monthly', amount: 200 }])).toBe(0);
  });

  it('describes each plan shape in plain words', () => {
    expect(describePlan([])).toBe('No extra payments');
    expect(describePlan([{ kind: 'monthly', amount: 200 }])).toBe('Monthly extra $200/mo');
    expect(describePlan([{ kind: 'annual', amount: 1000, month: 12 }])).toBe('Annual extra $1,000 every December');
    expect(describePlan([{ kind: 'biweekly' }])).toBe('Biweekly payments (26 half-payments a year)');
    expect(describePlan([
      { kind: 'lump', amount: 5000, date: '2027-06-01' },
      { kind: 'lump', amount: 3500, date: '2028-06-01' },
    ])).toBe('2 lump sums totaling $8,500');
    expect(describePlan([
      { kind: 'per-year', year: 1, amount: 100 },
      { kind: 'per-year', year: 2, amount: 200 },
    ])).toBe('Custom per-year plan (2 years)');
  });
});

describe('explainPlan', () => {
  const summary = {
    baseline: { payoffDateLabel: 'Dec 2056', payoffMonths: 360, totalInterestCents: 44374062 },
    plan: { payoffDateLabel: 'Aug 2050', payoffMonths: 284 },
    interestSavedCents: 11061634,
    paymentsEliminated: 76,
    totalExtraCents: 5660000,
  };
  it('explains a monthly plan from engine outputs', () => {
    const text = explainPlan(summary, [{ kind: 'monthly', amount: 200 }]);
    expect(text).toMatch(/Paying an extra \$200 every month would pay off your loan in Aug 2050/);
    expect(text).toMatch(/6 years 4 months sooner/);
    expect(text).toMatch(/save \$110,616 in interest/);
    expect(text).toMatch(/contribute \$56,600 extra/);
    expect(text).toMatch(/76 fewer monthly payments/);
  });

  it('explains a biweekly plan and the no-plan case', () => {
    expect(explainPlan(summary, [{ kind: 'biweekly' }]))
      .toMatch(/Paying half your monthly payment every two weeks/);
    const empty = explainPlan(
      { baseline: summary.baseline, plan: summary.baseline, interestSavedCents: 0, paymentsEliminated: 0, totalExtraCents: 0 },
      [],
    );
    expect(empty).toMatch(/No extra payments are planned/);
    expect(empty).toMatch(/Dec 2056/);
  });

  it('monthsToYearsMonths formats durations', () => {
    expect(monthsToYearsMonths(76)).toBe('6 years 4 months');
    expect(monthsToYearsMonths(12)).toBe('1 year');
    expect(monthsToYearsMonths(1)).toBe('1 month');
    expect(monthsToYearsMonths(0)).toBe('0 months');
  });
});

describe('validateUiRule', () => {
  it('accepts valid rules of every kind', () => {
    expect(validateUiRule({ kind: 'monthly', amount: 200 }, 30)).toBeNull();
    expect(validateUiRule({ kind: 'annual', amount: 1000, month: 6 }, 30)).toBeNull();
    expect(validateUiRule({ kind: 'biweekly' }, 30)).toBeNull();
    expect(validateUiRule({ kind: 'lump', amount: 5000, date: '2027-06-01' }, 30)).toBeNull();
    expect(validateUiRule({ kind: 'per-year', year: 2, amount: 250, lump: 0, lumpMonth: 12 }, 30)).toBeNull();
  });

  it('rejects bad amounts, months, years, and ranges', () => {
    expect(validateUiRule({ kind: 'monthly', amount: -5 }, 30)).toMatch(/\$0 or more/);
    expect(validateUiRule({ kind: 'annual', amount: 100, month: 13 }, 30)).toMatch(/January–December/);
    expect(validateUiRule({ kind: 'lump', amount: 0, date: '2027-06-01' }, 30)).toMatch(/more than \$0/);
    expect(validateUiRule({ kind: 'lump', amount: 100, date: 'junk' }, 30)).toMatch(/Pick a date/);
    expect(validateUiRule({ kind: 'monthly', amount: 100, startMonth: 12, endMonth: 6 }, 30)).toMatch(/after the start/);
    expect(validateUiRule({ kind: 'per-year', year: 31, amount: 100, lump: 0, lumpMonth: 12 }, 30)).toMatch(/after the loan ends/);
    expect(validateUiRule({ kind: 'weekly', amount: 100 }, 30)).toMatch(/Unknown/);
  });
});

describe('sanitizeUiRules', () => {
  it('keeps valid rules, drops bad kinds and bad values, never throws', () => {
    expect(sanitizeUiRules('nope')).toEqual([]);
    const out = sanitizeUiRules([
      { id: 'a', kind: 'monthly', amount: 200, startMonth: 1, endMonth: 12 },
      { id: 'b', kind: 'lump', amount: 5000, date: 'junk' },
      { id: 'c', kind: 'per-year', year: 2, amount: 250, lump: 1000, lumpMonth: 3 },
      { kind: 'weekly', amount: 100 },
      { kind: 'annual', amount: -50, month: 13 },
    ]);
    expect(out).toHaveLength(2);
    expect(out[0]).toMatchObject({ kind: 'monthly', amount: 200, startMonth: 1, endMonth: 12 });
    expect(out[1]).toMatchObject({ kind: 'per-year', year: 2, amount: 250, lump: 1000, lumpMonth: 3 });
    // Annual with a bad month falls back to December instead of dropping.
    expect(sanitizeUiRules([{ kind: 'annual', amount: 1000, month: 99 }])[0].month).toBe(12);
  });
});
