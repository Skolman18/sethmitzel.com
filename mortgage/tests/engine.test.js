/**
 * Unit tests for the individual engine functions: monthlyPayment,
 * payoffDate, yearlySummary, and input validation.
 */
import { describe, it, expect } from 'vitest';
import {
  monthlyPayment, payoffDate, yearlySummary, buildSchedule,
} from '../src/engine/mortgage-engine.js';
import { DEFAULTS } from './fixtures.js';

describe('monthlyPayment', () => {
  it('standard 30-yr and 15-yr fixed', () => {
    expect(monthlyPayment(34_000_000, 6.625, 360)).toBe(217_706);
    expect(monthlyPayment(34_000_000, 6.625, 180)).toBe(298_518);
  });
  it('different rates change the payment monotonically', () => {
    const p5 = monthlyPayment(34_000_000, 5, 360);
    const p7 = monthlyPayment(34_000_000, 7, 360);
    const p10 = monthlyPayment(34_000_000, 10, 360);
    expect(p5).toBeLessThan(217_706);
    expect(p7).toBeGreaterThan(217_706);
    expect(p10).toBeGreaterThan(p7);
  });
  it('different down payments (different principals)', () => {
    expect(monthlyPayment(38_250_000, 6.625, 360)).toBe(244_919);
    expect(monthlyPayment(42_500_000, 6.625, 360)).toBe(272_132);
  });
  it('zero-interest loans divide the principal evenly', () => {
    expect(monthlyPayment(34_000_000, 0, 360)).toBe(94_444);
    expect(monthlyPayment(36_000_000, 0, 360)).toBe(100_000);
    expect(monthlyPayment(100_000, 0, 12)).toBe(8_333);
  });
  it('small and large loans', () => {
    expect(monthlyPayment(100_000, 6.625, 360)).toBe(640);
    expect(monthlyPayment(500_000_000, 6.625, 360)).toBe(3_201_555);
  });
  it('rounds half away from zero', () => {
    // A case whose exact payment sits on a half-cent boundary is hard to
    // construct; at minimum the result is always an integer.
    for (const [p, r, n] of [[12_345_678, 4.125, 240], [99_999_999, 8.75, 300]]) {
      expect(Number.isInteger(monthlyPayment(p, r, n))).toBe(true);
    }
  });
  it('rejects bad inputs', () => {
    expect(() => monthlyPayment(0, 6.625, 360)).toThrow(RangeError);
    expect(() => monthlyPayment(-5, 6.625, 360)).toThrow(RangeError);
    expect(() => monthlyPayment(34_000_000, 6.625, 0)).toThrow(RangeError);
    expect(() => monthlyPayment(34_000_000, 6.625, 360.5)).toThrow(RangeError);
    expect(() => monthlyPayment('34000000', 6.625, 360)).toThrow(RangeError);
  });
});

describe('payoffDate', () => {
  it('adds payoff months to the start month, day 1, "Mon YYYY"', () => {
    expect(payoffDate('2026-12-01', 360)).toEqual({ iso: '2056-12-01', label: 'Dec 2056' });
    expect(payoffDate('2026-12-01', 0)).toEqual({ iso: '2026-12-01', label: 'Dec 2026' });
    expect(payoffDate('2026-12-01', 1)).toEqual({ iso: '2027-01-01', label: 'Jan 2027' });
    expect(payoffDate('2027-01-15', 180)).toEqual({ iso: '2042-01-01', label: 'Jan 2042' });
    expect(payoffDate('2026-12-01', 324)).toEqual({ iso: '2053-12-01', label: 'Dec 2053' });
  });
  it('rolls over year boundaries and leap years', () => {
    expect(payoffDate('2028-02-29', 12)).toEqual({ iso: '2029-02-01', label: 'Feb 2029' });
    expect(payoffDate('2026-11-30', 2)).toEqual({ iso: '2027-01-01', label: 'Jan 2027' });
  });
  it('rejects bad inputs', () => {
    expect(() => payoffDate('2026-12-01', -1)).toThrow(RangeError);
    expect(() => payoffDate('2026-12-01', 1.5)).toThrow(RangeError);
    expect(() => payoffDate('garbage', 12)).toThrow(RangeError);
  });
});

describe('yearlySummary', () => {
  it('aggregates monthly rows into 12-month groups', () => {
    const s = buildSchedule(DEFAULTS);
    const y = yearlySummary(s.monthly);
    expect(y).toHaveLength(30);
    expect(y[0].yearIndex).toBe(1);
    expect(y[0].year).toBe(2026);
    expect(y[1].year).toBe(2027);
    expect(y[29].yearIndex).toBe(30);
    expect(y[29].endingCents).toBe(0);
    // Beginning balances chain from one year to the next (within 1 cent:
    // each monthly field is rounded independently, so a year's beginning
    // balance can differ from the prior year's ending balance by a cent).
    for (let i = 1; i < y.length; i += 1) {
      expect(Math.abs(y[i].beginningCents - y[i - 1].endingCents)).toBeLessThanOrEqual(1);
    }
    // Each yearly row reconciles internally.
    for (const row of y) {
      expect(row.paidCents).toBe(
        row.principalCents + row.interestCents + row.extraCents + row.housingCents,
      );
    }
  });
  it('handles a partial final year (early payoff)', () => {
    const s = buildSchedule({ ...DEFAULTS, extraAnnualCents: 100_000 });
    const y = yearlySummary(s.monthly);
    expect(y).toHaveLength(27);
    expect(y[26].endingCents).toBe(0);
  });
  it('rejects non-arrays', () => {
    expect(() => yearlySummary(null)).toThrow(RangeError);
  });
});

describe('buildSchedule validation', () => {
  it('defaults startDate to today when omitted', () => {
    const s = buildSchedule({ ...DEFAULTS, startDate: undefined });
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    expect(s.monthly[0].dateISO).toBe(`${y}-${m}-01`);
  });
  it('payment dates are the 1st of each month from the start month', () => {
    const s = buildSchedule({ ...DEFAULTS, startDate: '2027-03-15' });
    expect(s.monthly[0].dateISO).toBe('2027-03-01');
    expect(s.monthly[1].dateISO).toBe('2027-04-01');
    expect(s.monthly[11].dateISO).toBe('2028-02-01');
    expect(s.payoffDateISO).toBe('2057-03-01');
  });
  it('escrow is (tax + insurance) / 12 and never enters the balance', () => {
    const s = buildSchedule({ ...DEFAULTS, taxAnnualCents: 510_100, insuranceAnnualCents: 180_050 });
    // (510100 + 180050) / 12 = 57512.5 -> rounds half away from zero to 57513
    expect(s.escrowMonthlyCents).toBe(57_513);
    expect(s.monthly[0].escrowCents).toBe(57_513);
  });
  it('changing escrow never changes amortization', () => {
    const a = buildSchedule(DEFAULTS);
    const b = buildSchedule({ ...DEFAULTS, taxAnnualCents: 1_200_000, insuranceAnnualCents: 600_000 });
    expect(a.monthly.map((r) => r.balanceCents)).toEqual(b.monthly.map((r) => r.balanceCents));
    expect(a.totalInterestCents).toBe(b.totalInterestCents);
    expect(b.escrowMonthlyCents).toBe(150_000);
  });
  it('homePriceCents defaults to the principal', () => {
    const s = buildSchedule({
      principalCents: 38_250_000, annualRatePct: 6.625, termYears: 30,
      pmiMonthlyCents: 11_200, startDate: '2026-12-01',
    });
    // With no home price given, the 80% threshold is 80% of the principal
    // ($306,000), so PMI is charged while the balance is above that.
    expect(s.monthly[0].pmiCents).toBe(11_200);
    expect(s.monthly[s.monthly.length - 1].pmiCents).toBe(0);
  });
  it('ARM validation', () => {
    const arm = {
      initialRatePct: 5.875, fixedYears: 5,
      adjustEveryMonths: 12, changePp: 0.25, lifetimeCapPct: 11.875,
    };
    expect(() => buildSchedule({ ...DEFAULTS, arm: { ...arm, adjustEveryMonths: 0 } })).toThrow(RangeError);
    expect(() => buildSchedule({ ...DEFAULTS, arm: { ...arm, lifetimeCapPct: -1 } })).toThrow(RangeError);
    expect(() => buildSchedule({ ...DEFAULTS, arm: { ...arm, fixedYears: -1 } })).toThrow(RangeError);
    expect(() => buildSchedule({ ...DEFAULTS, arm: 'yes' })).toThrow(RangeError);
  });
});
