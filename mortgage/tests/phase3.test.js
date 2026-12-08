/**
 * PHASE 3 ENGINE TESTS — dashboard summary, yearly breakdown, monthly
 * cumulative rows, CSV export.
 *
 * All figures reconcile to buildSchedule: the dashboard's "paid to
 * date" counts SCHEDULED payments due on/before the as-of date (no
 * payment history exists yet — actuals arrive in Phase 8), and the
 * yearly breakdown's column totals match the schedule totals to within
 * the documented rounding seam (a few cents on a 30-year loan).
 */
import { describe, it, expect } from 'vitest';
import {
  buildSchedule,
  monthlyRowsWithCumulative,
  dashboardSummary,
  yearlyBreakdown,
  scheduleToCsv,
  firstPaymentDateFor,
} from '../src/engine/mortgage-engine.js';
import { DEFAULTS, sum } from './fixtures.js';

const HOME = 42_500_000; // $425,000

describe('monthlyRowsWithCumulative', () => {
  const s = buildSchedule(DEFAULTS);
  const rows = monthlyRowsWithCumulative(s.monthly);

  it('adds running totals without mutating the original rows', () => {
    expect(s.monthly[0].cumulativePrincipalCents).toBeUndefined();
    expect(rows[0].cumulativePrincipalCents).toBe(29_997);
    expect(rows[0].cumulativeInterestCents).toBe(187_708);
    expect(rows[11].cumulativePrincipalCents).toBe(sum(s.monthly.slice(0, 12), 'principalCents'));
    expect(rows[11].cumulativeInterestCents).toBe(sum(s.monthly.slice(0, 12), 'interestCents'));
  });

  it('final cumulative principal/interest match the schedule totals within the rounding seam', () => {
    expect(Math.abs(rows[359].cumulativePrincipalCents - s.totalPrincipalCents)).toBeLessThanOrEqual(500);
    expect(Math.abs(rows[359].cumulativeInterestCents - s.totalInterestCents)).toBeLessThanOrEqual(500);
  });

  it('counts extra principal in cumulative principal', () => {
    const withExtra = buildSchedule({ ...DEFAULTS, extraAnnualCents: 100_000 });
    const extraRows = monthlyRowsWithCumulative(withExtra.monthly);
    expect(extraRows[11].cumulativePrincipalCents).toBe(
      sum(withExtra.monthly.slice(0, 12), 'principalCents')
        + sum(withExtra.monthly.slice(0, 12), 'extraCents'),
    );
    expect(extraRows[11].extraCents).toBe(100_000);
  });

  it('rejects a non-array', () => {
    expect(() => monthlyRowsWithCumulative(null)).toThrow(RangeError);
  });
});

describe('firstPaymentDateFor', () => {
  it('is one month after the start month, day 1', () => {
    expect(firstPaymentDateFor('2026-12-08')).toBe('2027-01-01');
    expect(firstPaymentDateFor('2026-12-01')).toBe('2027-01-01');
    expect(firstPaymentDateFor('2020-02-29')).toBe('2020-03-01');
  });
});

describe('dashboardSummary', () => {
  // Start 2026-12-01 -> first payment due 2027-01-01.
  const s = buildSchedule(DEFAULTS);

  it('shows 0 payments made before the first payment is due', () => {
    const d = dashboardSummary({ schedule: s, homeValueCents: HOME, asOfDateISO: '2026-12-15' });
    expect(d.paymentsMade).toBe(0);
    expect(d.paymentsRemaining).toBe(360);
    expect(d.balanceCents).toBe(34_000_000);
    expect(d.principalPaidToDateCents).toBe(0);
    expect(d.interestPaidToDateCents).toBe(0);
    expect(d.equityCents).toBe(8_500_000);
    expect(d.principalPaidPct).toBe(0);
    expect(d.payoffProgressPct).toBe(0);
    expect(d.paidToDateBasis).toBe('scheduled');
    expect(d.firstPaymentDateISO).toBe('2027-01-01');
  });

  it('counts a payment once its due date arrives', () => {
    const d = dashboardSummary({ schedule: s, homeValueCents: HOME, asOfDateISO: '2027-01-01' });
    expect(d.paymentsMade).toBe(1);
    expect(d.balanceCents).toBe(33_970_003);
    expect(d.principalPaidToDateCents).toBe(29_997);
    expect(d.interestPaidToDateCents).toBe(187_708);
    // Total paid to date = principal + interest + escrow (no PMI at defaults).
    expect(d.totalPaidToDateCents).toBe(29_997 + 187_708 + 57_500);
    expect(d.equityCents).toBe(HOME - 33_970_003);
  });

  it('counts 13 payments by Jan 2028 and reports progress', () => {
    const d = dashboardSummary({ schedule: s, homeValueCents: HOME, asOfDateISO: '2028-01-15' });
    expect(d.paymentsMade).toBe(13);
    expect(d.paymentsRemaining).toBe(347);
    expect(d.balanceCents).toBe(33_596_851);
    expect(d.payoffProgressPct).toBe(3.61);
    expect(d.principalPaidPct).toBe(1.19);
  });

  it('caps at the full term after payoff', () => {
    const d = dashboardSummary({ schedule: s, homeValueCents: HOME, asOfDateISO: '2057-06-01' });
    expect(d.paymentsMade).toBe(360);
    expect(d.paymentsRemaining).toBe(0);
    expect(d.balanceCents).toBe(0);
    expect(d.equityCents).toBe(HOME);
    expect(d.principalPaidPct).toBe(100);
    expect(d.payoffProgressPct).toBe(100);
    // No payment history yet: updated payoff is the scheduled payoff.
    expect(d.updatedPayoffDateLabel).toBe('Dec 2056');
    expect(d.updatedPayoffDateISO).toBe(d.originalPayoffDateISO);
  });

  it('accepts an explicit first payment date', () => {
    const d = dashboardSummary({
      schedule: s,
      homeValueCents: HOME,
      asOfDateISO: '2027-01-15',
      firstPaymentDateISO: '2027-02-01',
    });
    expect(d.paymentsMade).toBe(0);
    expect(d.firstPaymentDateISO).toBe('2027-02-01');
  });

  it('rejects a bad home value', () => {
    expect(() => dashboardSummary({ schedule: s, homeValueCents: 0 })).toThrow(RangeError);
  });
});

describe('yearlyBreakdown', () => {
  const s = buildSchedule(DEFAULTS);

  it('has the full Phase 3 column set for year 1', () => {
    const rows = yearlyBreakdown({ schedule: s, homeValueCents: HOME, appreciationPct: 0 });
    expect(rows).toHaveLength(30);
    const y1 = rows[0];
    expect(y1.beginningCents).toBe(34_000_000);
    expect(y1.principalCents).toBe(371_103);
    expect(y1.interestCents).toBe(2_241_366);
    expect(y1.scheduledPaymentsCents).toBe(371_103 + 2_241_366);
    expect(y1.cumulativePrincipalCents).toBe(371_103);
    expect(y1.cumulativeInterestCents).toBe(2_241_366);
    expect(y1.estimatedHomeValueCents).toBe(HOME);
    expect(y1.equityCents).toBe(HOME - y1.endingCents);
    expect(y1.balancePctOfOriginal).toBe(98.91);
    expect(y1.paymentsRemaining).toBe(348);
  });

  it('ends at zero balance with 100% of principal paid', () => {
    const rows = yearlyBreakdown({ schedule: s, homeValueCents: HOME, appreciationPct: 0 });
    const last = rows[29];
    expect(last.endingCents).toBe(0);
    expect(last.balancePctOfOriginal).toBe(0);
    expect(last.paymentsRemaining).toBe(0);
    expect(last.cumulativePrincipalCents).toBe(34_000_000);
    expect(last.equityCents).toBe(HOME);
  });

  it('column totals reconcile to the schedule totals within the seam', () => {
    const rows = yearlyBreakdown({ schedule: s, homeValueCents: HOME, appreciationPct: 0 });
    expect(sum(rows, 'principalCents') + sum(rows, 'extraCents')).toBe(s.totalPrincipalCents);
    expect(Math.abs(sum(rows, 'interestCents') - s.totalInterestCents)).toBeLessThanOrEqual(500);
    expect(rows[29].cumulativeInterestCents).toBe(sum(rows, 'interestCents'));
  });

  it('compounds appreciation into value and equity, never into the balance', () => {
    const rows = yearlyBreakdown({ schedule: s, homeValueCents: HOME, appreciationPct: 3 });
    expect(rows[0].estimatedHomeValueCents).toBe(43_775_000);
    expect(rows[0].equityCents).toBe(43_775_000 - rows[0].endingCents);
    // Balance is identical to the 0% case — appreciation moves value only.
    const flat = yearlyBreakdown({ schedule: s, homeValueCents: HOME, appreciationPct: 0 });
    expect(rows[0].endingCents).toBe(flat[0].endingCents);
    expect(rows[29].estimatedHomeValueCents).toBe(103_158_655);
  });

  it('shortens with extra principal and keeps paymentsRemaining honest', () => {
    const withExtra = buildSchedule({ ...DEFAULTS, extraAnnualCents: 100_000 });
    const rows = yearlyBreakdown({ schedule: withExtra, homeValueCents: HOME, appreciationPct: 0 });
    expect(rows.length).toBe(27);
    expect(rows[26].paymentsRemaining).toBe(0);
    expect(rows[26].endingCents).toBe(0);
  });

  it('rejects a bad home value', () => {
    expect(() => yearlyBreakdown({ schedule: s, homeValueCents: -1 })).toThrow(RangeError);
  });
});

describe('scheduleToCsv', () => {
  const s = buildSchedule(DEFAULTS);
  const csv = scheduleToCsv(s.monthly);
  const lines = csv.split('\n');

  it('has the header plus one line per payment', () => {
    expect(lines[0]).toBe(
      'Payment #,Date,Payment,Principal,Interest,Extra,Cumulative principal,Cumulative interest,Balance',
    );
    expect(lines).toHaveLength(361);
  });

  it('writes the first and last rows with dollars to two decimals', () => {
    expect(lines[1]).toBe('1,2026-12-01,2177.06,299.97,1877.08,0.00,299.97,1877.08,339700.03');
    expect(lines[360]).toBe('360,2056-11-01,2177.06,2165.10,11.95,0.00,339999.98,443740.61,0.00');
  });
});
