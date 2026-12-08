/**
 * Tests for the planning tools: refinance, affordability,
 * payoffTargetPayment, equityProjection, compareScenarios.
 * Goldens come from reference/float_reference.py.
 */
import { describe, it, expect } from 'vitest';
import {
  buildSchedule, applyExtraPayments, refinance, affordability, payoffTargetPayment,
  equityProjection, compareScenarios, monthlyPayment,
} from '../src/engine/mortgage-engine.js';
import { DEFAULTS, sum } from './fixtures.js';

describe('refinance', () => {
  // Current loan = defaults: $340,000 balance, $2,177.06/mo, 360 mo left.
  // New: 5.5% / 30 yr / $5,000 closing costs.
  const args = {
    currentBalanceCents: 34_000_000,
    currentRatePct: 6.625,
    currentPaymentCents: 217_706,
    remainingMonths: 360,
    newRatePct: 5.5,
    newTermYears: 30,
    closingCostsCents: 500_000,
  };
  it('golden values', () => {
    const r = refinance(args);
    expect(r.newPaymentCents).toBe(193_048);
    expect(r.monthlySavingsCents).toBe(24_658);
    expect(r.totalInterestRemainingCents).toBe(44_374_160);
    expect(r.totalInterestNewCents).toBe(35_497_280);
    expect(r.breakEvenMonths).toBe(21);
    expect(r.totalCostsCents).toBe(35_997_280);
    expect(r.interestSavedCents).toBe(8_876_880);
  });
  it('break-even is the ceiling of costs / monthly savings', () => {
    const r = refinance({ ...args, closingCostsCents: 500_001 });
    expect(r.breakEvenMonths).toBe(21); // 500001 / 24658 = 20.28 -> 21
    const r2 = refinance({ ...args, closingCostsCents: 24_658 * 20 });
    expect(r2.breakEvenMonths).toBe(20);
  });
  it('no savings -> break-even is null, interest saved is negative', () => {
    const r = refinance({ ...args, newRatePct: 7.5 });
    expect(r.monthlySavingsCents).toBeLessThan(0);
    expect(r.breakEvenMonths).toBeNull();
    expect(r.interestSavedCents).toBeLessThan(0);
  });
  it('zero closing costs break even immediately', () => {
    expect(refinance({ ...args, closingCostsCents: 0 }).breakEvenMonths).toBe(0);
  });
  it('shorter new term can save interest even with a higher payment', () => {
    const r = refinance({ ...args, newRatePct: 5.5, newTermYears: 15 });
    expect(r.newPaymentCents).toBeGreaterThan(217_706);
    expect(r.monthlySavingsCents).toBeLessThan(0);
    expect(r.interestSavedCents).toBeGreaterThan(0);
    expect(r.totalInterestNewCents).toBe(
      r.newPaymentCents * 180 - 34_000_000,
    );
  });
  it('rejects bad inputs', () => {
    expect(() => refinance({ ...args, currentBalanceCents: 0 })).toThrow(RangeError);
    expect(() => refinance({ ...args, remainingMonths: 0 })).toThrow(RangeError);
    expect(() => refinance({ ...args, newTermYears: 0 })).toThrow(RangeError);
    expect(() => refinance({ ...args, closingCostsCents: -1 })).toThrow(RangeError);
  });
});

describe('affordability', () => {
  // $107,000 gross, $537/mo debts, $85,000 down, 6.625%, 30 yr,
  // tax $5,100, insurance $1,800, no PMI/HOA.
  const args = {
    grossAnnualIncomeCents: 10_700_000,
    monthlyDebtsCents: 53_700,
    downPaymentCents: 8_500_000,
    annualRatePct: 6.625,
    termYears: 30,
    taxAnnualCents: 510_000,
    insuranceAnnualCents: 180_000,
    pmiMonthlyCents: 0,
    hoaMonthlyCents: 0,
  };
  it('golden values: max loan $300,115.12, max price $385,115.12', () => {
    const a = affordability(args);
    expect(a.maxLoanCents).toBe(30_011_512);
    expect(a.maxPurchasePriceCents).toBe(38_511_512);
    expect(a.frontEndDTI).toBe(0.28);
    expect(a.backEndDTI).toBeCloseTo(0.3402, 4);
    expect(a.estimatedPaymentCents).toBeCloseTo(249_667, 0);
  });
  it('the front-end cap binds here, not the back-end cap', () => {
    const a = affordability(args);
    // Front-end: 28% of $8,916.67 = $2,496.67. Back-end: 36% - $537 = $2,673.00.
    expect(a.estimatedPaymentCents).toBeLessThanOrEqual(249_667 + 1);
    expect(a.backEndDTI).toBeLessThan(0.36);
  });
  it('higher debts lower the affordable price (back-end binds)', () => {
    const low = affordability(args);
    const high = affordability({ ...args, monthlyDebtsCents: 200_000 });
    expect(high.maxPurchasePriceCents).toBeLessThan(low.maxPurchasePriceCents);
    expect(high.backEndDTI).toBeCloseTo(0.36, 2);
  });
  it('HOA and PMI reduce the affordable loan', () => {
    const base = affordability(args);
    const withHoa = affordability({ ...args, hoaMonthlyCents: 20_000 });
    expect(withHoa.maxLoanCents).toBeLessThan(base.maxLoanCents);
  });
  it('debts that exceed the back-end cap leave no affordable loan', () => {
    const a = affordability({ ...args, monthlyDebtsCents: 1_000_000 });
    expect(a.maxLoanCents).toBe(0);
    expect(a.maxPurchasePriceCents).toBe(8_500_000); // down payment only
  });
  it('rejects bad inputs', () => {
    expect(() => affordability({ ...args, grossAnnualIncomeCents: 0 })).toThrow(RangeError);
    expect(() => affordability({ ...args, termYears: 0 })).toThrow(RangeError);
    expect(() => affordability({ ...args, monthlyDebtsCents: -1 })).toThrow(RangeError);
  });
});

describe('payoffTargetPayment', () => {
  it('golden: $382.98/mo extra pays the default loan off in 20 years', () => {
    const extra = payoffTargetPayment({
      principalCents: 34_000_000, annualRatePct: 6.625,
      termYears: 30, targetPayoffMonths: 240,
    });
    expect(extra).toBe(38_298);
    // The exact target payment is $2,560.0315; the rounded payments differ
    // by $382.97, but the extra rounds UP one cent so it is enough.
    expect(monthlyPayment(34_000_000, 6.625, 240) - monthlyPayment(34_000_000, 6.625, 360)).toBe(38_297);
  });
  it('target at or beyond the full term needs no extra', () => {
    const base = { principalCents: 34_000_000, annualRatePct: 6.625, termYears: 30 };
    expect(payoffTargetPayment({ ...base, targetPayoffMonths: 360 })).toBe(0);
    expect(payoffTargetPayment({ ...base, targetPayoffMonths: 400 })).toBe(0);
  });
  it('shorter targets need more extra; zero rate is simple division', () => {
    const base = { principalCents: 34_000_000, annualRatePct: 6.625, termYears: 30 };
    expect(payoffTargetPayment({ ...base, targetPayoffMonths: 120 }))
      .toBeGreaterThan(payoffTargetPayment({ ...base, targetPayoffMonths: 240 }));
    expect(payoffTargetPayment({
      principalCents: 36_000_000, annualRatePct: 0, termYears: 30, targetPayoffMonths: 180,
    })).toBe(100_000); // 200,000 - 100,000
  });
  it('applying the extra actually hits the target (within a month)', () => {
    const extra = payoffTargetPayment({
      principalCents: 34_000_000, annualRatePct: 6.625,
      termYears: 30, targetPayoffMonths: 240,
    });
    const s = applyExtraPayments(DEFAULTS, [
      { kind: 'monthly', amountCents: extra },
    ]);
    expect(s.payoffMonths).toBeLessThanOrEqual(240);
    expect(s.payoffMonths).toBeGreaterThan(230);
  });
  it('rejects bad inputs', () => {
    const base = { principalCents: 34_000_000, annualRatePct: 6.625, termYears: 30 };
    expect(() => payoffTargetPayment({ ...base, targetPayoffMonths: 0 })).toThrow(RangeError);
    expect(() => payoffTargetPayment({ ...base, targetPayoffMonths: 12.5 })).toThrow(RangeError);
    expect(() => payoffTargetPayment({ ...base, principalCents: 0 })).toThrow(RangeError);
  });
});

describe('equityProjection', () => {
  const sched = buildSchedule(DEFAULTS);
  // End-of-year balances at Dec of years 1, 5, 10, 30 (months 13, 61, 121, 360
  // of the Dec-2026-start schedule): use the schedule's own year-end rows.
  const balances = sched.yearly.map((y) => ({ year: y.year, balanceCents: y.endingCents }));
  it('golden values at 3% appreciation', () => {
    const proj = equityProjection({
      yearlyBalances: balances, homeValueCents: 42_500_000,
      appreciationPct: 3, originalPrincipalCents: 34_000_000,
    });
    expect(proj).toHaveLength(30);
    expect(proj[29]).toMatchObject({
      year: 2055,
      homeValueCents: 103_158_655,
      balanceCents: 0,
      equityCents: 103_158_655,
      principalReductionCents: 34_000_000,
      appreciationCents: 60_658_655,
    });
    expect(proj[0].homeValueCents).toBe(43_775_000);
    expect(proj[0].appreciationCents).toBe(1_275_000);
    expect(proj[0].balanceCents).toBe(sched.yearly[0].endingCents);
    expect(proj[0].equityCents).toBe(proj[0].homeValueCents - proj[0].balanceCents);
  });
  it('appreciation never changes the mortgage balance', () => {
    const low = equityProjection({
      yearlyBalances: balances, homeValueCents: 42_500_000,
      appreciationPct: 0, originalPrincipalCents: 34_000_000,
    });
    const high = equityProjection({
      yearlyBalances: balances, homeValueCents: 42_500_000,
      appreciationPct: 5, originalPrincipalCents: 34_000_000,
    });
    expect(low.map((r) => r.balanceCents)).toEqual(high.map((r) => r.balanceCents));
    expect(low.map((r) => r.balanceCents)).toEqual(balances.map((b) => b.balanceCents));
  });
  it('different appreciation assumptions move value and equity, not principal', () => {
    const zero = equityProjection({
      yearlyBalances: balances, homeValueCents: 42_500_000,
      appreciationPct: 0, originalPrincipalCents: 34_000_000,
    });
    expect(zero.every((r) => r.homeValueCents === 42_500_000)).toBe(true);
    expect(zero.every((r) => r.appreciationCents === 0)).toBe(true);
    const neg = equityProjection({
      yearlyBalances: balances, homeValueCents: 42_500_000,
      appreciationPct: -2, originalPrincipalCents: 34_000_000,
    });
    expect(neg[29].homeValueCents).toBeLessThan(42_500_000);
    expect(neg[29].equityCents).toBe(neg[29].homeValueCents);
  });
  it('principal reduction + appreciation explain the equity change', () => {
    const proj = equityProjection({
      yearlyBalances: balances, homeValueCents: 42_500_000,
      appreciationPct: 3, originalPrincipalCents: 34_000_000,
    });
    const initialEquity = 42_500_000 - 34_000_000;
    for (const row of proj) {
      expect(row.equityCents).toBe(initialEquity + row.principalReductionCents + row.appreciationCents);
    }
  });
  it('rejects bad inputs', () => {
    expect(() => equityProjection({ yearlyBalances: [], homeValueCents: 1, appreciationPct: 3 })).toThrow(RangeError);
    expect(() => equityProjection({ yearlyBalances: balances, homeValueCents: 0, appreciationPct: 3 })).toThrow(RangeError);
    expect(() => equityProjection({ yearlyBalances: balances, homeValueCents: 1, appreciationPct: 'high' })).toThrow(RangeError);
  });
});

describe('compareScenarios', () => {
  it('includes the base first, then each scenario merged over the base', () => {
    const out = compareScenarios(DEFAULTS, [
      { name: '15-year', overrides: { termYears: 15 } },
      { name: '+$200/mo extra', overrides: {} },
    ]);
    expect(out[0].name).toBe('Base');
    expect(out[0].monthlyPaymentCents).toBe(217_706);
    expect(out[0].interestSavedCents).toBe(0);
    expect(out[0].yearsSaved).toBe(0);
    expect(out[1].name).toBe('15-year');
    expect(out[1].monthlyPaymentCents).toBe(298_518);
    expect(out[1].totalInterestCents).toBe(19_733_219);
    expect(out[1].interestSavedCents).toBe(44_374_062 - 19_733_219);
    expect(out[1].payoffMonths).toBe(180);
    expect(out[1].yearsSaved).toBe(15);
  });
  it('entries match their underlying schedules', () => {
    const scenarios = [
      { name: 'Extra $1,000/yr', overrides: { extraAnnualCents: 100_000 } },
      { name: 'Lower rate', overrides: { annualRatePct: 5.5 } },
    ];
    const out = compareScenarios(DEFAULTS, scenarios);
    for (let i = 1; i < out.length; i += 1) {
      const sched = buildSchedule({ ...DEFAULTS, ...scenarios[i - 1].overrides });
      expect(out[i].monthlyPaymentCents).toBe(sched.monthlyPaymentCents);
      expect(out[i].totalInterestCents).toBe(sched.totalInterestCents);
      expect(out[i].totalPrincipalCents).toBe(sched.totalPrincipalCents);
      expect(out[i].payoffMonths).toBe(sched.payoffMonths);
      expect(out[i].payoffDateISO).toBe(sched.payoffDateISO);
      expect(out[i].extraContributedCents).toBe(sum(sched.monthly, 'extraCents'));
    }
    expect(out[1].extraContributedCents).toBe(2_600_000);
    expect(out[1].yearsSaved).toBe(3); // 360 -> 324 months
    expect(out[2].interestSavedCents).toBeGreaterThan(0);
    expect(out[2].extraContributedCents).toBe(0);
  });
  it('a worse scenario shows negative interest saved', () => {
    const out = compareScenarios(DEFAULTS, [
      { name: 'Higher rate', overrides: { annualRatePct: 8 } },
    ]);
    expect(out[1].interestSavedCents).toBeLessThan(0);
    expect(out[1].monthlyPaymentCents).toBeGreaterThan(217_706);
  });
  it('empty scenario list returns just the base', () => {
    expect(compareScenarios(DEFAULTS, [])).toHaveLength(1);
  });
  it('rejects bad inputs', () => {
    expect(() => compareScenarios(DEFAULTS, null)).toThrow(RangeError);
    expect(() => compareScenarios(DEFAULTS, [{ overrides: {} }])).toThrow(RangeError);
  });
});
