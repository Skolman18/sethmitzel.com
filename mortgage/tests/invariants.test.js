/**
 * Invariant tests (master prompt §20). Because the loop runs in float
 * dollars and cents appear only at the output boundary, per-row and
 * cumulative reconciliations hold WITHIN the documented rounding seam,
 * not to the cent: a single row's payment can differ from
 * principal + interest by at most 1 cent, and the sum of the rounded
 * rows can differ from the displayed totals by up to ~$1 on a 30-year
 * loan (the exact payment $2,177.0573 rounds up to $2,177.06 monthly).
 * These tests pin those bounds instead of pretending the seam is zero.
 */
import { describe, it, expect } from 'vitest';
import {
  buildSchedule, applyExtraPayments, yearlySummary, compareScenarios,
  equityProjection,
} from '../src/engine/mortgage-engine.js';
import { DEFAULTS, sum } from './fixtures.js';

/** The rounding seam bound for a schedule with n monthly rows. */
const seamBound = (rows) => rows.length; // 1 cent per row, worst case

describe('invariants — every schedule', () => {
  const cases = [
    ['defaults 30yr', DEFAULTS],
    ['15yr', { ...DEFAULTS, termYears: 15 }],
    ['10% down + PMI', { ...DEFAULTS, principalCents: 38_250_000, pmiMonthlyCents: 11_200 }],
    ['0% rate', { ...DEFAULTS, annualRatePct: 0 }],
    ['tiny loan', {
      principalCents: 100_000, annualRatePct: 6.625, termYears: 30,
      homePriceCents: 100_000, startDate: '2026-12-01',
    }],
    ['huge loan', {
      principalCents: 500_000_000, annualRatePct: 6.625, termYears: 30,
      homePriceCents: 500_000_000, startDate: '2026-12-01',
    }],
    ['extra $1,000/yr', { ...DEFAULTS, extraAnnualCents: 100_000 }],
    ['ARM', {
      ...DEFAULTS, annualRatePct: 5.875,
      arm: {
        initialRatePct: 5.875, fixedYears: 5,
        adjustEveryMonths: 12, changePp: 0.25, lifetimeCapPct: 11.875,
      },
    }],
  ];

  it.each(cases)('%s: balance never negative and loan reaches zero', (_name, input) => {
    const s = buildSchedule(input);
    expect(s.monthly.every((r) => r.balanceCents >= 0)).toBe(true);
    expect(s.monthly[s.monthly.length - 1].balanceCents).toBe(0);
    expect(s.payoffMonths).toBe(s.monthly.length);
    expect(s.payoffMonths).toBeLessThanOrEqual(input.termYears * 12);
  });

  it.each(cases)('%s: total principal paid reconciles to the original principal', (_name, input) => {
    const s = buildSchedule(input);
    expect(s.totalPrincipalCents).toBe(input.principalCents);
    // Sum of the rounded rows agrees within the seam.
    expect(Math.abs(sum(s.monthly, 'principalCents') + sum(s.monthly, 'extraCents') - input.principalCents))
      .toBeLessThanOrEqual(seamBound(s.monthly));
  });

  it.each(cases)('%s: principal + interest reconciles to the scheduled payment (per row, <= 1c)', (_name, input) => {
    const s = buildSchedule(input);
    for (const row of s.monthly) {
      expect(Math.abs(row.paymentCents - row.principalCents - row.interestCents)).toBeLessThanOrEqual(1);
    }
  });

  it.each(cases)('%s: balance steps reconcile month to month (<= 1c)', (_name, input) => {
    const s = buildSchedule(input);
    let prev = input.principalCents;
    for (const row of s.monthly) {
      expect(Math.abs(prev - row.principalCents - row.extraCents - row.balanceCents)).toBeLessThanOrEqual(1);
      prev = row.balanceCents;
    }
  });

  it.each(cases)('%s: monthly and yearly summaries reconcile (within the seam)', (_name, input) => {
    const s = buildSchedule(input);
    const y = s.yearly;
    // Yearly rows are aggregated from the unrounded float rows, one cent
    // of rounding per year at most, so the column sums agree with the
    // displayed totals to within one cent per yearly row.
    expect(Math.abs(sum(y, 'principalCents') + sum(y, 'extraCents') - s.totalPrincipalCents))
      .toBeLessThanOrEqual(y.length);
    expect(Math.abs(sum(y, 'interestCents') - s.totalInterestCents)).toBeLessThanOrEqual(y.length);
    expect(Math.abs(sum(y, 'paidCents') - s.totalPaidCents)).toBeLessThanOrEqual(y.length);
    expect(sum(y, 'housingCents')).toBe(s.totalHousingCents);
    expect(y[y.length - 1].endingCents).toBe(0);
    // yearlySummary() on the rounded rows agrees with the schedule's
    // yearly rows to within the seam.
    const y2 = yearlySummary(s.monthly);
    expect(y2).toHaveLength(y.length);
    for (let i = 0; i < y.length; i += 1) {
      expect(Math.abs(y2[i].interestCents - y[i].interestCents)).toBeLessThanOrEqual(12);
      expect(Math.abs(y2[i].principalCents - y[i].principalCents)).toBeLessThanOrEqual(12);
      expect(y2[i].endingCents).toBe(y[i].endingCents);
    }
  });

  it.each(cases)('%s: displayed totals match the underlying calculations (within the seam)', (_name, input) => {
    const s = buildSchedule(input);
    // totalPaid - housing = principal + interest, exactly (float totals).
    expect(s.totalPaidCents - s.totalHousingCents)
      .toBe(s.totalPrincipalCents + s.totalInterestCents);
    // The sum of the rounded monthly payments agrees within the seam.
    const totalPIFromRows = sum(s.monthly, 'paymentCents');
    const totalPIFromTotals = s.totalPaidCents - s.totalHousingCents - sum(s.monthly, 'extraCents');
    expect(Math.abs(totalPIFromRows - totalPIFromTotals)).toBeLessThanOrEqual(seamBound(s.monthly));
  });
});

describe('invariants — extra payments', () => {
  it('extra principal reduces future interest', () => {
    const base = buildSchedule(DEFAULTS);
    for (const rules of [
      [{ kind: 'monthly', amountCents: 10_000 }],
      [{ kind: 'annual', amountCents: 100_000, month: 12 }],
      [{ kind: 'lump', amountCents: 5_000_000, month: 12 }],
    ]) {
      const s = applyExtraPayments(DEFAULTS, rules);
      expect(s.totalInterestCents).toBeLessThan(base.totalInterestCents);
      expect(s.payoffMonths).toBeLessThanOrEqual(base.payoffMonths);
    }
  });

  it('extra payments are never counted twice', () => {
    const s = applyExtraPayments(DEFAULTS, [
      { kind: 'monthly', amountCents: 10_000 },
      { kind: 'annual', amountCents: 100_000, month: 12 },
      { kind: 'lump', amountCents: 50_000, month: 12 },
    ]);
    // Month 12 fires all three rules exactly once each.
    expect(s.monthly[11].extraCents).toBe(10_000 + 100_000 + 50_000);
    expect(s.monthly[0].extraCents).toBe(10_000);
    // Total extra equals the sum of the rule amounts actually applied.
    expect(sum(s.monthly, 'extraCents')).toBeLessThanOrEqual(
      360 * 10_000 + 30 * 100_000 + 50_000,
    );
  });

  it('a loan with no extra payments has zero extra everywhere', () => {
    const s = buildSchedule(DEFAULTS);
    expect(s.monthly.every((r) => r.extraCents === 0)).toBe(true);
    expect(s.yearly.every((y) => y.extraCents === 0)).toBe(true);
  });
});

describe('invariants — scenarios, equity, escrow', () => {
  it('scenario comparisons match their underlying schedules', () => {
    const out = compareScenarios(DEFAULTS, [
      { name: '15yr', overrides: { termYears: 15 } },
      { name: 'extra', overrides: { extraAnnualCents: 100_000 } },
    ]);
    const base = buildSchedule(DEFAULTS);
    expect(out[0].totalInterestCents).toBe(base.totalInterestCents);
    for (const entry of out.slice(1)) {
      expect(entry.totalPrincipalCents).toBe(DEFAULTS.principalCents);
    }
    expect(out[1].interestSavedCents).toBe(out[0].totalInterestCents - out[1].totalInterestCents);
  });

  it('appreciation never changes mortgage principal', () => {
    const sched = buildSchedule(DEFAULTS);
    const balances = sched.yearly.map((y) => ({ year: y.year, balanceCents: y.endingCents }));
    for (const ap of [-5, 0, 2, 10]) {
      const proj = equityProjection({
        yearlyBalances: balances, homeValueCents: 42_500_000,
        appreciationPct: ap, originalPrincipalCents: 34_000_000,
      });
      expect(proj.map((r) => r.balanceCents)).toEqual(balances.map((b) => b.balanceCents));
      expect(proj.map((r) => r.principalReductionCents)).toEqual(
        balances.map((b) => 34_000_000 - b.balanceCents),
      );
    }
  });

  it('escrow changes never change amortization', () => {
    const a = buildSchedule(DEFAULTS);
    const b = buildSchedule({ ...DEFAULTS, taxAnnualCents: 0, insuranceAnnualCents: 0 });
    expect(a.monthly.map((r) => r.balanceCents)).toEqual(b.monthly.map((r) => r.balanceCents));
    expect(a.totalInterestCents).toBe(b.totalInterestCents);
    expect(a.totalPrincipalCents).toBe(b.totalPrincipalCents);
    expect(b.totalHousingCents).toBe(0);
    expect(b.totalPaidCents - b.totalHousingCents).toBe(a.totalPaidCents - a.totalHousingCents);
  });

  it('PMI never enters the balance', () => {
    const noPmi = buildSchedule({ ...DEFAULTS, principalCents: 38_250_000 });
    const withPmi = buildSchedule({ ...DEFAULTS, principalCents: 38_250_000, pmiMonthlyCents: 11_200 });
    expect(noPmi.monthly.map((r) => r.balanceCents))
      .toEqual(withPmi.monthly.map((r) => r.balanceCents));
    expect(noPmi.totalInterestCents).toBe(withPmi.totalInterestCents);
  });
});
