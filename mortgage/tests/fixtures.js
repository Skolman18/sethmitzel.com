/**
 * Shared fixtures for the mortgage engine tests.
 * All money in integer cents; startDate fixed to 2026-12-01 so every
 * date assertion is deterministic (payoff Dec 2056 for a 30-yr loan).
 */
export const START = '2026-12-01';

/** Plan §1.2 defaults: $425,000 price, $85,000 down, $340,000 loan, 6.625%, 30 yr. */
export const DEFAULTS = {
  principalCents: 34_000_000,
  annualRatePct: 6.625,
  termYears: 30,
  taxAnnualCents: 510_000,
  insuranceAnnualCents: 180_000,
  pmiMonthlyCents: 0,
  homePriceCents: 42_500_000,
  extraAnnualCents: 0,
  startDate: START,
};

export const sum = (rows, key) => rows.reduce((s, r) => s + r[key], 0);
