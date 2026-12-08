import { describe, it, expect } from 'vitest';
import { monthlyPayment, buildSchedule, payoffDate } from './mortgage-engine.js';

// Golden regression values from the audit plan §1.5 (independent Decimal
// reference): $340,000 loan, 6.625%, 30 yr; tax $5,100; insurance $1,800.
const START = '2026-12-08';
const base = {
  principalCents: 34000000,
  annualRatePct: 6.625,
  termYears: 30,
  taxAnnualCents: 510000,
  insuranceAnnualCents: 180000,
  pmiMonthlyCents: 0,
  homePriceCents: 42500000,
  extraAnnualCents: 0,
  arm: null,
  startDate: START,
};

describe('monthlyPayment', () => {
  it('30-yr P&I is $2,177.06 (to the cent)', () => {
    expect(monthlyPayment(34000000, 6.625, 360)).toBe(217706);
  });
  it('15-yr P&I is $2,985.18 (to the cent)', () => {
    expect(monthlyPayment(34000000, 6.625, 180)).toBe(298518);
  });
  it('0% rate divides principal evenly', () => {
    expect(monthlyPayment(12000000, 0, 120)).toBe(100000);
  });
  it('zero principal or zero term throws (engine validation contract)', () => {
    expect(() => monthlyPayment(0, 6.625, 360)).toThrow(RangeError);
    expect(() => monthlyPayment(34000000, 6.625, 0)).toThrow(RangeError);
  });
});

describe('buildSchedule defaults (30-yr)', () => {
  const s = buildSchedule(base);
  it('monthly P&I $2,177, escrow $575', () => {
    expect(s.monthlyPaymentCents).toBe(217706);
    expect(s.escrowMonthlyCents).toBe(57500);
  });
  it('total P&I $783,741 and total interest $443,741 (whole dollars)', () => {
    expect(Math.round((s.totalPrincipalCents + s.totalInterestCents) / 100)).toBe(783741);
    expect(Math.round(s.totalInterestCents / 100)).toBe(443741);
  });
  it('pays off in 360 months, Dec 2056', () => {
    expect(s.payoffMonths).toBe(360);
    expect(s.payoffDateLabel).toBe('Dec 2056');
  });
  it('principal sums to the loan and balance ends at 0', () => {
    expect(s.totalPrincipalCents).toBe(34000000);
    expect(s.yearly.at(-1).endingCents).toBe(0);
    expect(s.monthly).toHaveLength(360);
  });
  it('yearly rows reconcile to the monthly rows', () => {
    const principal = s.yearly.reduce((sum, r) => sum + r.principalCents + r.extraCents, 0);
    expect(principal).toBe(s.totalPrincipalCents);
  });
});

describe('buildSchedule 15-yr', () => {
  const s = buildSchedule({ ...base, termYears: 15 });
  it('total interest $197,332, payoff Dec 2041', () => {
    expect(Math.round(s.totalInterestCents / 100)).toBe(197332);
    expect(s.payoffMonths).toBe(180);
    expect(s.payoffDateLabel).toBe('Dec 2041');
  });
});

describe('buildSchedule with $1,000/yr extra', () => {
  const s = buildSchedule({ ...base, extraAnnualCents: 100000 });
  it('pays off in 324 months (27 yr), interest about $390,753', () => {
    expect(s.payoffMonths).toBe(324);
    expect(Math.round(s.totalInterestCents / 100)).toBeGreaterThanOrEqual(390700);
    expect(Math.round(s.totalInterestCents / 100)).toBeLessThanOrEqual(390800);
  });
});

describe('payoffDate', () => {
  it('anchors to the start date, day 1 of the payoff month', () => {
    expect(payoffDate('2026-12-08', 360).label).toBe('Dec 2056');
    expect(payoffDate('2026-12-08', 0).label).toBe('Dec 2026');
  });
});
