/**
 * Extra-payment tests (master prompt §20): monthly, annual, lump-sum,
 * per-year variation, stopping extras, early payoff, and the rule that
 * buildSchedule's single annual extra matches applyExtraPayments.
 */
import { describe, it, expect } from 'vitest';
import { buildSchedule, applyExtraPayments, extraPlanSummary } from '../src/engine/mortgage-engine.js';
import { DEFAULTS, sum } from './fixtures.js';

describe('applyExtraPayments', () => {
  it('buildSchedule annual extra == applyExtraPayments annual rule', () => {
    const viaBuild = buildSchedule({ ...DEFAULTS, extraAnnualCents: 100_000 });
    const viaRules = applyExtraPayments(DEFAULTS, [
      { kind: 'annual', amountCents: 100_000, month: 12 },
    ]);
    expect(viaRules.monthly).toEqual(viaBuild.monthly);
    expect(viaRules.payoffMonths).toBe(viaBuild.payoffMonths);
    expect(viaRules.totalInterestCents).toBe(viaBuild.totalInterestCents);
  });

  it('extra monthly principal shortens the loan and cuts interest', () => {
    const base = buildSchedule(DEFAULTS);
    const extra = applyExtraPayments(DEFAULTS, [
      { kind: 'monthly', amountCents: 20_000 }, // $200/mo
    ]);
    expect(extra.payoffMonths).toBeLessThan(360);
    expect(extra.totalInterestCents).toBeLessThan(base.totalInterestCents);
    expect(extra.monthly[0].extraCents).toBe(20_000);
    expect(extra.monthly[0].paymentCents).toBe(217_706); // regular payment unchanged
    expect(sum(extra.monthly, 'extraCents')).toBeGreaterThan(0);
  });

  it('annual additional principal at a different month (June)', () => {
    const s = applyExtraPayments(DEFAULTS, [
      { kind: 'annual', amountCents: 100_000, month: 6 },
    ]);
    expect(s.monthly[5].extraCents).toBe(100_000); // month 6
    expect(s.monthly[11].extraCents).toBe(0);
    expect(s.monthly[17].extraCents).toBe(100_000); // month 18
    expect(s.payoffMonths).toBeLessThan(360);
  });

  it('multiple lump-sum payments', () => {
    const s = applyExtraPayments(DEFAULTS, [
      { kind: 'lump', amountCents: 5_000_000, month: 12 },
      { kind: 'lump', amountCents: 2_500_000, month: 24 },
      { kind: 'lump', amountCents: 1_000_000, month: 60 },
    ]);
    expect(s.monthly[11].extraCents).toBe(5_000_000);
    expect(s.monthly[23].extraCents).toBe(2_500_000);
    expect(s.monthly[59].extraCents).toBe(1_000_000);
    expect(sum(s.monthly, 'extraCents')).toBe(8_500_000);
    expect(s.payoffMonths).toBeLessThan(360);
    expect(s.totalInterestCents).toBeLessThan(buildSchedule(DEFAULTS).totalInterestCents);
  });

  it('different extra payments in different years', () => {
    const s = applyExtraPayments(DEFAULTS, [
      { kind: 'monthly', amountCents: 10_000, startMonth: 1, endMonth: 12 }, // yr 1: $100/mo
      { kind: 'monthly', amountCents: 50_000, startMonth: 13, endMonth: 24 }, // yr 2: $500/mo
      { kind: 'monthly', amountCents: 25_000, startMonth: 25, endMonth: 36 }, // yr 3: $250/mo
    ]);
    expect(s.monthly[0].extraCents).toBe(10_000);
    expect(s.monthly[12].extraCents).toBe(50_000);
    expect(s.monthly[24].extraCents).toBe(25_000);
    expect(s.monthly[36].extraCents).toBe(0);
    expect(sum(s.monthly, 'extraCents')).toBe(12 * (10_000 + 50_000 + 25_000));
  });

  it('stopping extra payments: extras end, loan still finishes', () => {
    const s = applyExtraPayments(DEFAULTS, [
      { kind: 'monthly', amountCents: 100_000, startMonth: 1, endMonth: 60 }, // $1,000/mo yrs 1-5
    ]);
    expect(s.monthly[59].extraCents).toBe(100_000);
    expect(s.monthly[60].extraCents).toBe(0);
    expect(s.monthly.every((r) => r.extraCents === 0 || r.n <= 60)).toBe(true);
    expect(s.payoffMonths).toBeLessThan(360);
    expect(s.monthly[s.monthly.length - 1].balanceCents).toBe(0);
  });

  it('early payoff: a big lump sum ends the loan in year 2', () => {
    const s = applyExtraPayments(DEFAULTS, [
      { kind: 'lump', amountCents: 34_000_000, month: 13 },
    ]);
    expect(s.payoffMonths).toBe(13);
    expect(s.monthly).toHaveLength(13);
    expect(s.monthly[12].balanceCents).toBe(0);
    expect(s.monthly[12].extraCents).toBeLessThanOrEqual(34_000_000);
    expect(s.totalPrincipalCents).toBe(34_000_000);
  });

  it('extra is capped at the remaining balance and never counted twice', () => {
    const s = applyExtraPayments(DEFAULTS, [
      { kind: 'monthly', amountCents: 100_000_000 }, // $1,000,000/mo — absurd
    ]);
    expect(s.payoffMonths).toBe(1);
    expect(s.monthly).toHaveLength(1);
    // Month 1: regular principal + extra capped at what is left.
    expect(s.monthly[0].balanceCents).toBe(0);
    expect(s.monthly[0].principalCents + s.monthly[0].extraCents).toBe(34_000_000);
    expect(sum(s.monthly, 'extraCents')).toBeLessThanOrEqual(34_000_000);
  });

  it('extra rules replace (do not add to) baseInput.extraAnnualCents', () => {
    const s = applyExtraPayments({ ...DEFAULTS, extraAnnualCents: 100_000 }, [
      { kind: 'monthly', amountCents: 10_000, startMonth: 1, endMonth: 1 },
    ]);
    expect(s.monthly[11].extraCents).toBe(0); // no annual extra fired
    expect(sum(s.monthly, 'extraCents')).toBe(10_000);
  });

  it('extra principal reduces future interest (same month, less interest later)', () => {
    const base = buildSchedule(DEFAULTS);
    const extra = applyExtraPayments(DEFAULTS, [
      { kind: 'lump', amountCents: 5_000_000, month: 1 },
    ]);
    // Interest in month 2 is lower because the month-1 extra cut the balance.
    expect(extra.monthly[1].interestCents).toBeLessThan(base.monthly[1].interestCents);
    expect(extra.totalInterestCents).toBeLessThan(base.totalInterestCents);
  });

  it('no extra payments == base schedule', () => {
    const base = buildSchedule(DEFAULTS);
    const s = applyExtraPayments(DEFAULTS, []);
    expect(s.monthly).toEqual(base.monthly);
    expect(s.totalInterestCents).toBe(base.totalInterestCents);
    expect(s.payoffMonths).toBe(360);
  });

  it('rejects bad rules deterministically', () => {
    expect(() => applyExtraPayments(DEFAULTS, null)).toThrow(RangeError);
    expect(() => applyExtraPayments(DEFAULTS, [{ kind: 'weekly', amountCents: 100 }])).toThrow(RangeError);
    expect(() => applyExtraPayments(DEFAULTS, [{ kind: 'monthly', amountCents: -100 }])).toThrow(RangeError);
    expect(() => applyExtraPayments(DEFAULTS, [{ kind: 'annual', amountCents: 100, month: 13 }])).toThrow(RangeError);
    expect(() => applyExtraPayments(DEFAULTS, [{ kind: 'annual', amountCents: 100, month: 0 }])).toThrow(RangeError);
    expect(() => applyExtraPayments(DEFAULTS, [{ kind: 'lump', amountCents: 100 }])).toThrow(RangeError);
    expect(() => applyExtraPayments(DEFAULTS, [{ kind: 'lump', amountCents: 100, month: 0 }])).toThrow(RangeError);
    expect(() => applyExtraPayments(DEFAULTS, [
      { kind: 'monthly', amountCents: 100, startMonth: 12, endMonth: 6 },
    ])).toThrow(RangeError);
    expect(() => applyExtraPayments(DEFAULTS, [{ kind: 'per-year', amountCents: 100 }])).toThrow(RangeError);
    expect(() => applyExtraPayments(DEFAULTS, [{ kind: 'per-year', year: 0, amountCents: 100 }])).toThrow(RangeError);
    expect(() => applyExtraPayments(DEFAULTS, [
      { kind: 'per-year', year: 1, amountCents: 100, lumpCents: -100 },
    ])).toThrow(RangeError);
    expect(() => applyExtraPayments(DEFAULTS, [
      { kind: 'per-year', year: 1, amountCents: 100, lumpCents: 100, lumpMonth: 13 },
    ])).toThrow(RangeError);
    expect(() => applyExtraPayments(DEFAULTS, [
      { kind: 'biweekly', startMonth: 12, endMonth: 6 },
    ])).toThrow(RangeError);
  });
});

describe('applyExtraPayments biweekly (Phase 4)', () => {
  // Default loan, start 2026-12-01: the 14-day cadence from Dec 1 puts
  // three due dates in months 1, 7 and 12 of year 1 (Dec 1/15/29,
  // Jun 1/15/29, Nov 2/16/30) — each contributes half the $2,177.06
  // payment ($1,088.53) as extra principal. This is the explicit model:
  // 26 half-payments a year, not one extra monthly payment faked as such.
  it('pays half the regular payment in three-due-date months, nothing elsewhere', () => {
    const s = applyExtraPayments(DEFAULTS, [{ kind: 'biweekly' }]);
    expect(s.monthly[0].extraCents).toBe(108853); // month 1: 3 due dates
    expect(s.monthly[1].extraCents).toBe(0);
    expect(s.monthly[6].extraCents).toBe(108853); // month 7
    expect(s.monthly[11].extraCents).toBe(108853); // month 12
    expect(s.monthly[17].extraCents).toBe(108853); // month 18
    expect(s.monthly.filter((r) => r.extraCents > 0)).toHaveLength(50);
    expect(sum(s.monthly, 'extraCents')).toBe(5442650);
  });

  it('golden: payoff Oct 2050 (286 mo), $108,292.98 interest saved', () => {
    const base = buildSchedule(DEFAULTS);
    const s = applyExtraPayments(DEFAULTS, [{ kind: 'biweekly' }]);
    expect(s.payoffMonths).toBe(286);
    expect(s.payoffDateLabel).toBe('Oct 2050');
    expect(base.totalInterestCents - s.totalInterestCents).toBe(10829298);
    expect(s.monthly[s.monthly.length - 1].balanceCents).toBe(0);
  });

  it('amountCents is ignored — the extra is derived from the payment', () => {
    const plain = applyExtraPayments(DEFAULTS, [{ kind: 'biweekly' }]);
    const withAmount = applyExtraPayments(DEFAULTS, [{ kind: 'biweekly', amountCents: 99999999 }]);
    expect(withAmount.monthly).toEqual(plain.monthly);
    expect(withAmount.payoffMonths).toBe(plain.payoffMonths);
  });

  it('respects a start/end range (biweekly for year 1 only)', () => {
    const s = applyExtraPayments(DEFAULTS, [{ kind: 'biweekly', startMonth: 1, endMonth: 12 }]);
    expect(sum(s.monthly, 'extraCents')).toBe(326559); // 3 x $1,088.53
    expect(s.monthly[12].extraCents).toBe(0);
    expect(s.payoffMonths).toBe(350);
  });

  it('a late start day gives no extra in month 1 (only one due date)', () => {
    const s = applyExtraPayments({ ...DEFAULTS, startDate: '2026-12-20' }, [{ kind: 'biweekly' }]);
    expect(s.monthly[0].extraCents).toBe(0);
    expect(s.payoffMonths).toBe(286);
  });

  it('biweekly combines with other rules and with ARM without throwing', () => {
    const s = applyExtraPayments(DEFAULTS, [
      { kind: 'biweekly' },
      { kind: 'lump', amountCents: 1_000_000, month: 6 },
    ]);
    expect(s.monthly[5].extraCents).toBe(1_000_000); // lump only; month 6 has 2 due dates
    expect(s.payoffMonths).toBeLessThan(286);
    const arm = applyExtraPayments(
      { ...DEFAULTS, arm: { initialRatePct: 5.875, fixedYears: 5, adjustEveryMonths: 12, changePp: 0.25, lifetimeCapPct: 11.875 } },
      [{ kind: 'biweekly' }],
    );
    expect(arm.payoffMonths).toBeLessThan(360);
  });
});

describe('applyExtraPayments per-year (Phase 4)', () => {
  const perYearRules = [
    { kind: 'per-year', year: 1, amountCents: 10_000 }, // $100/mo yr 1
    { kind: 'per-year', year: 2, amountCents: 50_000, lumpCents: 100_000, lumpMonth: 6 }, // $500/mo + $1,000 lump in Jun yr 2
    { kind: 'per-year', year: 3, amountCents: 25_000 }, // $250/mo yr 3
  ];

  it('applies each year its own monthly extra and lump, then stops', () => {
    const s = applyExtraPayments(DEFAULTS, perYearRules);
    expect(s.monthly[0].extraCents).toBe(10_000);
    expect(s.monthly[11].extraCents).toBe(10_000);
    expect(s.monthly[12].extraCents).toBe(50_000);
    expect(s.monthly[17].extraCents).toBe(150_000); // $500 + $1,000 lump
    expect(s.monthly[23].extraCents).toBe(50_000);
    expect(s.monthly[24].extraCents).toBe(25_000);
    expect(s.monthly[35].extraCents).toBe(25_000);
    expect(s.monthly[36].extraCents).toBe(0);
    expect(sum(s.monthly, 'extraCents')).toBe(1_120_000); // $11,200 total
  });

  it('golden: payoff Jun 2054 (330 mo), interest $388,015.91', () => {
    const s = applyExtraPayments(DEFAULTS, perYearRules);
    expect(s.payoffMonths).toBe(330);
    expect(s.payoffDateLabel).toBe('Jun 2054');
    expect(s.totalInterestCents).toBe(38801591);
  });

  it('a lump-only per-year row fires once, in its month', () => {
    const s = applyExtraPayments(DEFAULTS, [
      { kind: 'per-year', year: 2, amountCents: 0, lumpCents: 200_000, lumpMonth: 3 },
    ]);
    expect(s.monthly[14].extraCents).toBe(200_000); // month 15: year 2, month 3
    expect(sum(s.monthly, 'extraCents')).toBe(200_000);
  });

  it('all-zero per-year rows and out-of-term years are no-ops', () => {
    const base = buildSchedule(DEFAULTS);
    const s = applyExtraPayments(DEFAULTS, [
      { kind: 'per-year', year: 5, amountCents: 0, lumpCents: 0 },
      { kind: 'per-year', year: 40, amountCents: 10_000 },
    ]);
    expect(s.monthly).toEqual(base.monthly);
    expect(s.payoffMonths).toBe(360);
  });
});

describe('extraPlanSummary (Phase 4)', () => {
  it('monthly $200/mo: 284 mo payoff, $110,616.34 saved, 76 payments eliminated', () => {
    const s = extraPlanSummary(DEFAULTS, [{ kind: 'monthly', amountCents: 20_000 }]);
    expect(s.plan.payoffMonths).toBe(284);
    expect(s.plan.payoffDateLabel).toBe('Aug 2050');
    expect(s.interestSavedCents).toBe(11061634);
    expect(s.paymentsEliminated).toBe(76);
    expect(s.monthsSaved).toBe(76);
    expect(s.totalExtraCents).toBe(5660000);
    expect(s.baseline.payoffMonths).toBe(360);
    expect(s.baseline.totalInterestCents).toBe(44374062);
  });

  it('biweekly: 286 mo payoff, $108,292.98 saved, 74 payments eliminated', () => {
    const s = extraPlanSummary(DEFAULTS, [{ kind: 'biweekly' }]);
    expect(s.plan.payoffMonths).toBe(286);
    expect(s.payoffDateLabel).toBe('Oct 2050');
    expect(s.interestSavedCents).toBe(10829298);
    expect(s.paymentsEliminated).toBe(74);
    expect(s.totalExtraCents).toBe(5442650);
  });

  it('no rules: zero saved, payoff unchanged', () => {
    const s = extraPlanSummary(DEFAULTS, []);
    expect(s.interestSavedCents).toBe(0);
    expect(s.paymentsEliminated).toBe(0);
    expect(s.totalExtraCents).toBe(0);
    expect(s.plan.payoffMonths).toBe(360);
    expect(s.plan.monthly).toEqual(s.baseline.monthly);
  });

  it('ignores any extraAnnualCents on the base input for the baseline', () => {
    const s = extraPlanSummary({ ...DEFAULTS, extraAnnualCents: 100_000 }, []);
    expect(s.baseline.payoffMonths).toBe(360);
    expect(s.baseline.totalInterestCents).toBe(44374062);
  });
});
