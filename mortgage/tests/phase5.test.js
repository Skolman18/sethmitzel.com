// Phase 5 — Home Equity Tracker: engine (per-year appreciation) + lib
// (assumption sanitize / DB mapping / description / validation).
import { describe, it, expect } from 'vitest';
import {
  buildSchedule,
  equityProjection,
  yearlyBreakdown,
} from '../src/engine/mortgage-engine.js';
import {
  DEFAULT_APPRECIATION_RATE,
  sanitizeAppreciationRate,
  sanitizeAppreciationPerYear,
  appreciationToDbRules,
  dbRulesToAppreciation,
  describeAppreciation,
  validateAppreciationPerYear,
} from '../src/lib/equityAssumptions.js';

// Default loan ($340,000, 6.625%, 30 yr, start 2026-12-01), the same
// schedule the existing equity goldens use.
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
const sched = buildSchedule(DEFAULTS);
const balances = sched.yearly.map((y) => ({ year: y.year, balanceCents: y.endingCents }));

describe('equityProjection — per-year appreciation', () => {
  it('overrides the base rate only in its own year', () => {
    const proj = equityProjection({
      yearlyBalances: balances,
      homeValueCents: 42_500_000,
      appreciationPct: 3,
      appreciationByYear: { 1: 0, 2: 6 },
      originalPrincipalCents: 34_000_000,
    });
    // Year 1 flat: $425,000. Year 2 +6%: $450,500. Year 3 back to 3%:
    // $450,500 × 1.03 = $464,015. Year 5: $492,273.51.
    expect(proj[0].homeValueCents).toBe(42_500_000);
    expect(proj[0].appreciationCents).toBe(0);
    expect(proj[1].homeValueCents).toBe(45_050_000);
    expect(proj[2].homeValueCents).toBe(46_401_500);
    expect(proj[4].homeValueCents).toBe(49_227_351);
    // The split still explains equity exactly.
    const initialEquity = 42_500_000 - 34_000_000;
    for (const row of proj) {
      expect(row.equityCents).toBe(initialEquity + row.principalReductionCents + row.appreciationCents);
    }
  });

  it('with no overrides it matches the uniform-rate goldens exactly', () => {
    const proj = equityProjection({
      yearlyBalances: balances,
      homeValueCents: 42_500_000,
      appreciationPct: 3,
      appreciationByYear: {},
      originalPrincipalCents: 34_000_000,
    });
    expect(proj[0].homeValueCents).toBe(43_775_000);
    expect(proj[4].homeValueCents).toBe(49_269_148);
    expect(proj[29].homeValueCents).toBe(103_158_655);
  });

  it('a per-year override beyond the schedule never fires', () => {
    const proj = equityProjection({
      yearlyBalances: balances,
      homeValueCents: 42_500_000,
      appreciationPct: 3,
      appreciationByYear: { 45: 20 },
      originalPrincipalCents: 34_000_000,
    });
    expect(proj[29].homeValueCents).toBe(103_158_655);
  });

  it('appreciation — uniform or per-year — never changes the mortgage balance', () => {
    const base = equityProjection({
      yearlyBalances: balances, homeValueCents: 42_500_000,
      appreciationPct: 3, originalPrincipalCents: 34_000_000,
    });
    const varied = equityProjection({
      yearlyBalances: balances, homeValueCents: 42_500_000,
      appreciationPct: -5, appreciationByYear: { 1: 10, 7: -8, 20: 0 },
      originalPrincipalCents: 34_000_000,
    });
    expect(varied.map((r) => r.balanceCents)).toEqual(base.map((r) => r.balanceCents));
    expect(varied.map((r) => r.balanceCents)).toEqual(balances.map((b) => b.balanceCents));
    // And the values do move.
    expect(varied[0].homeValueCents).toBe(46_750_000);
    expect(varied[29].homeValueCents).not.toBe(base[29].homeValueCents);
  });

  it('a negative per-year rate models the value falling', () => {
    const proj = equityProjection({
      yearlyBalances: balances,
      homeValueCents: 42_500_000,
      appreciationPct: 3,
      appreciationByYear: { 1: -5 },
      originalPrincipalCents: 34_000_000,
    });
    expect(proj[0].homeValueCents).toBe(40_375_000);
    expect(proj[0].equityCents).toBe(40_375_000 - proj[0].balanceCents);
  });

  it('rejects bad per-year maps', () => {
    const bad = (appreciationByYear) =>
      expect(() =>
        equityProjection({
          yearlyBalances: balances, homeValueCents: 42_500_000,
          appreciationPct: 3, appreciationByYear, originalPrincipalCents: 34_000_000,
        }),
      ).toThrow(RangeError);
    bad({ 0: 3 });
    bad({ '-1': 3 });
    bad({ 'x': 3 });
    bad({ 1: 'high' });
    bad({ 1: Number.NaN });
    bad([3, 4]);
    bad('3%');
  });
});

describe('yearlyBreakdown — appreciation assumption passthrough', () => {
  it('grows the estimated value at the base rate', () => {
    const rows = yearlyBreakdown({ schedule: sched, homeValueCents: 42_500_000, appreciationPct: 3 });
    expect(rows[0].estimatedHomeValueCents).toBe(43_775_000);
    expect(rows[0].equityCents).toBe(43_775_000 - rows[0].endingCents);
    expect(rows[29].estimatedHomeValueCents).toBe(103_158_655);
  });

  it('applies per-year overrides, and the balance column is untouched', () => {
    const flat = yearlyBreakdown({ schedule: sched, homeValueCents: 42_500_000, appreciationPct: 0 });
    const per = yearlyBreakdown({
      schedule: sched, homeValueCents: 42_500_000,
      appreciationPct: 3, appreciationByYear: { 1: 0, 2: 6 },
    });
    expect(per[0].estimatedHomeValueCents).toBe(42_500_000);
    expect(per[1].estimatedHomeValueCents).toBe(45_050_000);
    expect(per.map((r) => r.endingCents)).toEqual(flat.map((r) => r.endingCents));
  });
});

describe('equityAssumptions lib', () => {
  it('default base rate is 3%', () => {
    expect(DEFAULT_APPRECIATION_RATE).toBe(3);
  });

  it('sanitizeAppreciationRate clamps and falls back', () => {
    expect(sanitizeAppreciationRate(3)).toBe(3);
    expect(sanitizeAppreciationRate(-5)).toBe(-5);
    expect(sanitizeAppreciationRate(99)).toBe(20);
    expect(sanitizeAppreciationRate(-99)).toBe(-10);
    expect(sanitizeAppreciationRate('high')).toBe(3);
    expect(sanitizeAppreciationRate(undefined)).toBe(3);
    expect(sanitizeAppreciationRate(undefined, 2)).toBe(2);
  });

  it('sanitizeAppreciationPerYear keeps only valid years/rates', () => {
    expect(sanitizeAppreciationPerYear({ 1: 0, 2: 6 })).toEqual({ 1: 0, 2: 6 });
    expect(sanitizeAppreciationPerYear({ 0: 3, '-1': 3, x: 3, 45: 3 })).toEqual({});
    expect(sanitizeAppreciationPerYear({ 1: 'high', 2: 99, 3: -99 })).toEqual({ 2: 20, 3: -10 });
    expect(sanitizeAppreciationPerYear(null)).toEqual({});
    expect(sanitizeAppreciationPerYear('3%')).toEqual({});
    expect(sanitizeAppreciationPerYear([3])).toEqual({});
  });

  it('DB round-trip: UI -> jsonb -> UI', () => {
    const db = appreciationToDbRules({ rate: 2, perYear: { 1: 0, 2: 6 } });
    expect(db).toEqual({ default_percent: 2, per_year: { 1: 0, 2: 6 } });
    expect(dbRulesToAppreciation(db)).toEqual({ rate: 2, perYear: { 1: 0, 2: 6 } });
    expect(dbRulesToAppreciation({})).toEqual({ rate: 3, perYear: {} });
    expect(dbRulesToAppreciation(null)).toEqual({ rate: 3, perYear: {} });
    expect(dbRulesToAppreciation({ default_percent: 'high', per_year: { 1: 'x' } })).toEqual({
      rate: 3, perYear: {},
    });
  });

  it('describeAppreciation reads plainly', () => {
    expect(describeAppreciation({ rate: 3, perYear: {} })).toBe('3% per year');
    expect(describeAppreciation({ rate: 3, perYear: { 2: 6, 1: 0 } })).toBe(
      '3% per year, with Year 1 at 0%, Year 2 at 6%',
    );
    expect(describeAppreciation({ rate: -2, perYear: {} })).toBe('-2% per year');
  });

  it('validateAppreciationPerYear flags out-of-term years and bad rates', () => {
    expect(validateAppreciationPerYear({}, 30)).toBeNull();
    expect(validateAppreciationPerYear({ 5: 3 }, 30)).toBeNull();
    expect(validateAppreciationPerYear({ 31: 3 }, 30)).toMatch(/outside the 30-year loan/);
    expect(validateAppreciationPerYear({ 0: 3 }, 30)).toMatch(/outside the 30-year loan/);
    expect(validateAppreciationPerYear({ 5: 99 }, 30)).toMatch(/between -10% and 20%/);
    expect(validateAppreciationPerYear({ 5: 'high' }, 30)).toMatch(/between -10% and 20%/);
  });
});
