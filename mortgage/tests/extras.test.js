/**
 * Extra-payment tests (master prompt §20): monthly, annual, lump-sum,
 * per-year variation, stopping extras, early payoff, and the rule that
 * buildSchedule's single annual extra matches applyExtraPayments.
 */
import { describe, it, expect } from 'vitest';
import { buildSchedule, applyExtraPayments } from '../src/engine/mortgage-engine.js';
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
  });
});
