/**
 * GOLDEN TESTS — the JS engine must reproduce the independent float
 * reference (reference/float_reference.py, which simulates the decompiled
 * vl()/Sl() from plan §1.4 in IEEE-754 double dollars, cents only at the
 * output boundary) to the cent, and the plan §1.5 table exactly:
 * P&I $2,177.06/mo, total P&I $783,740.62, total interest $443,740.62,
 * escrow $575.00, total $2,752.06, payoff Dec 2056.
 *
 * The one documented seam: the sum of the independently-rounded monthly
 * rows differs from the displayed totals by up to ~$1 on a 30-yr loan
 * (the exact payment $2,177.0573 rounds UP to $2,177.06 in every row).
 * See GOLDEN.md and the engine header comment.
 */
import { describe, it, expect } from 'vitest';
import { monthlyPayment, buildSchedule } from '../src/engine/mortgage-engine.js';
import { DEFAULTS, sum } from './fixtures.js';

describe('monthlyPayment goldens (float reference)', () => {
  it.each([
    [34_000_000, 6.625, 360, 217_706],
    [34_000_000, 6.625, 180, 298_518],
    [38_250_000, 6.625, 360, 244_919],
    [34_000_000, 0, 360, 94_444],
    [100_000, 6.625, 360, 640],
    [500_000_000, 6.625, 360, 3_201_555],
    [34_000_000, 5.875, 360, 201_123],
  ])('P=%s r=%s%% n=%s -> %s cents', (p, r, n, expected) => {
    expect(monthlyPayment(p, r, n)).toBe(expected);
  });
});

describe('(a) defaults — $340,000 @ 6.625%, 30 yr', () => {
  const s = buildSchedule(DEFAULTS);
  it('monthly P&I $2,177.06, escrow $575.00, total $2,752.06', () => {
    expect(s.monthlyPaymentCents).toBe(217_706);
    expect(s.escrowMonthlyCents).toBe(57_500);
    expect(s.monthlyPaymentCents + s.escrowMonthlyCents).toBe(275_206);
  });
  it('payoff 360 mo, Dec 2056', () => {
    expect(s.payoffMonths).toBe(360);
    expect(s.payoffDateISO).toBe('2056-12-01');
    expect(s.payoffDateLabel).toBe('Dec 2056');
  });
  it('totals match plan §1.5 exactly: P&I $783,740.62, interest $443,740.62', () => {
    expect(s.totalInterestCents).toBe(44_374_062);
    expect(s.totalPrincipalCents).toBe(34_000_000);
    expect(s.totalHousingCents).toBe(20_700_000);
    expect(s.totalPaidCents).toBe(99_074_062);
    // Total P&I paid is the sum of the float payments, not of the rounded
    // rows: totalPaid - totalHousing (no extras here).
    expect(s.totalPaidCents - s.totalHousingCents).toBe(78_374_062);
  });
  it('360 monthly rows, spot rows match the float reference row-for-row', () => {
    expect(s.monthly).toHaveLength(360);
    expect(s.monthly[0]).toMatchObject({
      n: 1, dateISO: '2026-12-01', paymentCents: 217_706,
      principalCents: 29_997, interestCents: 187_708,
      extraCents: 0, pmiCents: 0, escrowCents: 57_500, balanceCents: 33_970_003,
    });
    expect(s.monthly[11]).toMatchObject({ n: 12, balanceCents: 33_628_897 });
    expect(s.monthly[59]).toMatchObject({ n: 60, balanceCents: 31_873_116 });
    expect(s.monthly[119]).toMatchObject({ n: 120, balanceCents: 28_913_686 });
    expect(s.monthly[359]).toMatchObject({
      n: 360, dateISO: '2056-11-01', paymentCents: 217_706,
      principalCents: 216_510, interestCents: 1_195, balanceCents: 0,
    });
  });
  it('year 1 aggregates: principal $3,711.03, interest $22,413.66', () => {
    const y1 = s.yearly[0];
    expect(y1).toMatchObject({
      yearIndex: 1, year: 2026, beginningCents: 34_000_000,
      principalCents: 371_103, interestCents: 2_241_366, extraCents: 0,
      housingCents: 690_000, endingCents: 33_628_897,
    });
    expect(y1.paidCents).toBe(371_103 + 2_241_366 + 690_000);
  });
  it('documented rounding seam: rounded rows sum to 98c more P&I than the total', () => {
    expect(sum(s.monthly, 'paymentCents') - 78_374_062).toBe(98);
  });
});

describe('(b) 15-year term', () => {
  const s = buildSchedule({ ...DEFAULTS, termYears: 15 });
  it('P&I $2,985.18, total $3,560.18, payoff Dec 2041', () => {
    expect(s.monthlyPaymentCents).toBe(298_518);
    expect(s.monthlyPaymentCents + s.escrowMonthlyCents).toBe(356_018);
    expect(s.payoffMonths).toBe(180);
    expect(s.payoffDateISO).toBe('2041-12-01');
    expect(s.payoffDateLabel).toBe('Dec 2041');
  });
  it('totals: interest $197,332.19, P&I $537,332.19', () => {
    expect(s.totalInterestCents).toBe(19_733_219);
    expect(s.totalPrincipalCents).toBe(34_000_000);
    expect(s.totalPaidCents).toBe(64_083_219);
  });
});

describe('(c) 10% down ($42,500) with PMI $112/mo', () => {
  const s = buildSchedule({
    ...DEFAULTS, principalCents: 38_250_000, pmiMonthlyCents: 11_200,
  });
  it('P&I $2,449.19, total monthly with PMI $3,136.19', () => {
    expect(s.monthlyPaymentCents).toBe(244_919);
    expect(s.monthlyPaymentCents + s.escrowMonthlyCents + 11_200).toBe(313_619);
  });
  it('totals: interest $499,208.19, P&I $881,708.19', () => {
    expect(s.totalInterestCents).toBe(49_920_819);
    expect(s.totalPrincipalCents).toBe(38_250_000);
    expect(s.totalPaidCents).toBe(109_946_019);
  });
  it('PMI charged in exactly 96 months ($10,752 total), then stops', () => {
    expect(s.monthly.filter((r) => r.pmiCents > 0)).toHaveLength(96);
    expect(sum(s.monthly, 'pmiCents')).toBe(1_075_200);
    expect(s.monthly[0].pmiCents).toBe(11_200);
    expect(s.monthly[95].pmiCents).toBe(11_200); // month 96: last PMI month
    expect(s.monthly[96].pmiCents).toBe(0); // month 97: balance <= 80% of price
    expect(s.totalHousingCents).toBe(21_775_200);
  });
});

describe('(d) extra $1,000/yr', () => {
  const s = buildSchedule({ ...DEFAULTS, extraAnnualCents: 100_000 });
  const base = buildSchedule(DEFAULTS);
  it('payoff 324 mo (27 yr), Dec 2053', () => {
    expect(s.payoffMonths).toBe(324);
    expect(s.payoffDateISO).toBe('2053-12-01');
    expect(s.payoffDateLabel).toBe('Dec 2053');
  });
  it('interest $390,753.22, saves $52,987.40 vs base', () => {
    expect(s.totalInterestCents).toBe(39_075_322);
    expect(base.totalInterestCents - s.totalInterestCents).toBe(5_298_740);
    expect(s.totalPaidCents).toBe(91_705_322);
  });
  it('extra applied at month 12 of each year, $26,000 total', () => {
    expect(s.monthly[11].extraCents).toBe(100_000);
    expect(s.monthly[0].extraCents).toBe(0);
    expect(s.monthly[10].extraCents).toBe(0);
    // 26 annual extras fire; at month 324 the regular payment already
    // pays the loan off, so no 27th extra is applied.
    expect(s.monthly[323]).toMatchObject({
      n: 324, paymentCents: 156_372, principalCents: 155_513,
      interestCents: 859, extraCents: 0, balanceCents: 0,
    });
    expect(sum(s.monthly, 'extraCents')).toBe(2_600_000);
  });
});

describe('(e) ARM — 5.875% fixed 5 yr, +0.25 pp every 12 mo, cap 11.875%', () => {
  const arm = {
    initialRatePct: 5.875, fixedYears: 5,
    adjustEveryMonths: 12, changePp: 0.25, lifetimeCapPct: 11.875,
  };
  const s = buildSchedule({ ...DEFAULTS, annualRatePct: 5.875, arm });
  it('initial payment $2,011.23, payoff 360 mo', () => {
    expect(s.monthlyPaymentCents).toBe(201_123);
    expect(s.payoffMonths).toBe(360);
    expect(s.payoffDateISO).toBe('2056-12-01');
  });
  it('totals: interest $532,247.83, P&I $872,247.83', () => {
    expect(s.totalInterestCents).toBe(53_224_783);
    expect(s.totalPrincipalCents).toBe(34_000_000);
    expect(s.totalPaidCents).toBe(107_924_783);
  });
  it('payment flat through the fixed period, first adjustment at month 61', () => {
    expect(s.monthly[0].paymentCents).toBe(201_123);
    expect(s.monthly[59].paymentCents).toBe(201_123);
    expect(s.monthly[60].paymentCents).toBe(205_950);
    expect(s.monthly[71].paymentCents).toBe(205_950);
    expect(s.monthly[72].paymentCents).toBe(210_694); // second adjustment
  });
  it('rate hits the 11.875% cap and the payment then stays flat', () => {
    expect(s.monthly[335].paymentCents).toBe(276_876);
    expect(s.monthly[336].paymentCents).toBe(277_565);
    expect(s.monthly[359].paymentCents).toBe(277_565);
  });
});

describe('(f) edge cases', () => {
  it('$0 down: $425,000 loan, P&I $2,721.32, reaches $0', () => {
    const s = buildSchedule({ ...DEFAULTS, principalCents: 42_500_000 });
    expect(s.monthlyPaymentCents).toBe(272_132);
    expect(s.totalInterestCents).toBe(55_467_577);
    expect(s.totalPrincipalCents).toBe(42_500_000);
    expect(s.totalPaidCents).toBe(118_667_577);
    expect(s.monthly).toHaveLength(360);
    expect(s.monthly[359].balanceCents).toBe(0);
  });
  it('0% rate: $944.44/mo, $0 interest, reaches $0', () => {
    const s = buildSchedule({ ...DEFAULTS, annualRatePct: 0 });
    expect(s.monthlyPaymentCents).toBe(94_444);
    expect(s.totalInterestCents).toBe(0);
    expect(s.totalPrincipalCents).toBe(34_000_000);
    expect(s.totalPaidCents).toBe(54_700_000);
    expect(s.monthly[359].paymentCents).toBe(94_444);
    expect(s.monthly[359].balanceCents).toBe(0);
  });
  it('tiny loan $1,000: $6.40/mo, interest $1,305.12, reaches $0', () => {
    const s = buildSchedule({
      principalCents: 100_000, annualRatePct: 6.625, termYears: 30,
      homePriceCents: 100_000, startDate: '2026-12-01',
    });
    expect(s.monthlyPaymentCents).toBe(640);
    expect(s.totalInterestCents).toBe(130_512);
    expect(s.totalPrincipalCents).toBe(100_000);
    expect(s.monthly[359].balanceCents).toBe(0);
  });
  it('huge loan $5,000,000: $32,015.55/mo, interest $6,525,597.30', () => {
    const s = buildSchedule({
      principalCents: 500_000_000, annualRatePct: 6.625, termYears: 30,
      homePriceCents: 500_000_000, startDate: '2026-12-01',
    });
    expect(s.monthlyPaymentCents).toBe(3_201_555);
    expect(s.totalInterestCents).toBe(652_559_730);
    expect(s.totalPrincipalCents).toBe(500_000_000);
    expect(s.monthly[359].balanceCents).toBe(0);
  });
  it('invalid inputs are rejected deterministically', () => {
    expect(() => buildSchedule({ ...DEFAULTS, principalCents: 0 })).toThrow(RangeError);
    expect(() => buildSchedule({ ...DEFAULTS, principalCents: -1 })).toThrow(RangeError);
    expect(() => buildSchedule({ ...DEFAULTS, homePriceCents: 0 })).toThrow(RangeError);
    expect(() => buildSchedule({ ...DEFAULTS, homePriceCents: 30_000_000 })).not.toThrow();
    // down payment > price => loan would be <= 0, so principal must be > 0:
    expect(() => buildSchedule({ ...DEFAULTS, principalCents: 0 })).toThrow(/principalCents/);
    expect(() => buildSchedule({ ...DEFAULTS, termYears: 0 })).toThrow(RangeError);
    expect(() => buildSchedule({ ...DEFAULTS, termYears: 30.5 / 12 })).toThrow(RangeError);
    expect(() => buildSchedule({ ...DEFAULTS, taxAnnualCents: -100 })).toThrow(RangeError);
    expect(() => buildSchedule({ ...DEFAULTS, extraAnnualCents: -1 })).toThrow(RangeError);
    expect(() => buildSchedule({ ...DEFAULTS, startDate: 'not-a-date' })).toThrow(RangeError);
    expect(() => monthlyPayment(0, 6.625, 360)).toThrow(RangeError);
    expect(() => monthlyPayment(34_000_000, 6.625, 0)).toThrow(RangeError);
  });
  it('negative rate is clamped to 0 (matches the current app)', () => {
    const s = buildSchedule({ ...DEFAULTS, annualRatePct: -2 });
    expect(s.monthlyPaymentCents).toBe(94_444);
    expect(s.totalInterestCents).toBe(0);
  });
});
