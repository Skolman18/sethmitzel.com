/**
 * Phase 7 engine tests: refinance keep-term (newTermMonths),
 * affordability budget cap, pmiRemovalEstimate, recast,
 * closingCostEstimate, taxIncreaseImpact.
 * Goldens computed from the engine (see GOLDEN.md, Phase 7 section).
 */
import { describe, it, expect } from 'vitest';
import {
  refinance, affordability, pmiRemovalEstimate, recast,
  closingCostEstimate, taxIncreaseImpact, buildSchedule,
} from '../src/engine/mortgage-engine.js';

describe('refinance — keep the remaining term (newTermMonths)', () => {
  // Year-5 loan: $318,731.16 balance, $2,177.06/mo, 300 months left.
  // New: 5.5%, $5,000 closing costs.
  const args = {
    currentBalanceCents: 31_873_116,
    currentRatePct: 6.625,
    currentPaymentCents: 217_706,
    remainingMonths: 300,
    newRatePct: 5.5,
    closingCostsCents: 500_000,
  };
  it('restart (new 30-year term) vs keep-term agree on the staying side, differ on the new side', () => {
    const restart = refinance({ ...args, newTermYears: 30 });
    const keep = refinance({ ...args, newTermMonths: 300 });
    expect(restart.totalInterestRemainingCents).toBe(33_438_684);
    expect(keep.totalInterestRemainingCents).toBe(33_438_684);
    // Restart: lower payment, barely less total interest.
    expect(restart.newPaymentCents).toBe(180_972);
    expect(restart.monthlySavingsCents).toBe(36_734);
    expect(restart.totalInterestNewCents).toBe(33_276_804);
    expect(restart.interestSavedCents).toBe(161_880);
    expect(restart.breakEvenMonths).toBe(14);
    // Keep-term: higher payment than restart, far less total interest.
    expect(keep.newPaymentCents).toBe(195_729);
    expect(keep.monthlySavingsCents).toBe(21_977);
    expect(keep.totalInterestNewCents).toBe(26_845_584);
    expect(keep.interestSavedCents).toBe(6_593_100);
    expect(keep.breakEvenMonths).toBe(23);
    // The lesson the UI must show: restarting the term costs ~$64k of
    // interest versus keeping the remaining term, for $148/mo less.
    expect(restart.totalInterestNewCents - keep.totalInterestNewCents).toBe(6_431_220);
  });
  it('newTermMonths rejects bad values; newTermYears still required without it', () => {
    expect(() => refinance({ ...args, newTermYears: 30, newTermMonths: 0 })).toThrow(RangeError);
    expect(() => refinance({ ...args, newTermYears: 30, newTermMonths: 12.5 })).toThrow(RangeError);
    expect(() => refinance({ ...args })).toThrow(RangeError);
  });
});

describe('affordability — monthly budget cap', () => {
  const args = {
    grossAnnualIncomeCents: 10_700_000,
    monthlyDebtsCents: 53_700,
    downPaymentCents: 8_500_000,
    annualRatePct: 6.625,
    termYears: 30,
    taxAnnualCents: 510_000,
    insuranceAnnualCents: 180_000,
  };
  it('without a budget the front-end cap binds', () => {
    const a = affordability(args);
    expect(a.bindingCap).toBe('front-end');
    expect(a.maxLoanCents).toBe(30_011_512);
  });
  it('a $2,000/mo budget binds instead: max loan $222,548.12, price $307,548.12', () => {
    const a = affordability({ ...args, maxMonthlyBudgetCents: 200_000 });
    expect(a.bindingCap).toBe('budget');
    expect(a.maxLoanCents).toBe(22_254_812);
    expect(a.maxPurchasePriceCents).toBe(30_754_812);
    expect(a.estimatedPaymentCents).toBe(200_000);
    expect(a.frontEndDTI).toBeCloseTo(0.2243, 4);
    expect(a.backEndDTI).toBeCloseTo(0.2845, 4);
  });
  it('a budget above the DTI caps changes nothing', () => {
    const capped = affordability({ ...args, maxMonthlyBudgetCents: 300_000 });
    expect(capped.bindingCap).toBe('front-end');
    expect(capped.maxLoanCents).toBe(30_011_512);
  });
  it('rejects a negative budget', () => {
    expect(() => affordability({ ...args, maxMonthlyBudgetCents: -1 })).toThrow(RangeError);
  });
});

describe('pmiRemovalEstimate', () => {
  const sched10 = buildSchedule({
    principalCents: 38_250_000, annualRatePct: 6.625, termYears: 30,
    taxAnnualCents: 510_000, insuranceAnnualCents: 180_000,
    pmiMonthlyCents: 11_200, homePriceCents: 42_500_000, startDate: '2026-12-01',
  });
  it('10% down: PMI drops in month 97 (Dec 2034), $10,752 paid until then', () => {
    const p = pmiRemovalEstimate({ schedule: sched10, homeValueCents: 42_500_000 });
    expect(p.pmiApplies).toBe(true);
    expect(p.monthlyPmiCents).toBe(11_200);
    expect(p.removalMonth).toBe(97);
    expect(p.removalDateISO).toBe('2034-12-01');
    expect(p.removalDateLabel).toBe('Dec 2034');
    expect(p.monthsUntilRemoval).toBe(96);
    expect(p.totalPmiCents).toBe(1_075_200);
  });
  it('the removal month is the first month whose beginning balance is at or under 80%', () => {
    const p = pmiRemovalEstimate({ schedule: sched10, homeValueCents: 42_500_000 });
    const row = sched10.monthly[p.removalMonth - 1];
    const beginning = row.balanceCents + row.principalCents + row.extraCents;
    expect(beginning).toBeLessThanOrEqual(42_500_000 * 0.8);
    expect(row.pmiCents).toBe(0);
    const prev = sched10.monthly[p.removalMonth - 2];
    expect(prev.pmiCents).toBe(11_200);
  });
  it('20% down: no PMI, nothing to remove', () => {
    const sched20 = buildSchedule({
      principalCents: 34_000_000, annualRatePct: 6.625, termYears: 30,
      taxAnnualCents: 510_000, insuranceAnnualCents: 180_000,
      pmiMonthlyCents: 0, homePriceCents: 42_500_000, startDate: '2026-12-01',
    });
    const p = pmiRemovalEstimate({ schedule: sched20, homeValueCents: 42_500_000 });
    expect(p.pmiApplies).toBe(false);
    expect(p.removalMonth).toBe(0);
    expect(p.totalPmiCents).toBe(0);
  });
  it('PMI that never drops within the term reports null removal', () => {
    // A real amortizing schedule always crosses 80% before payoff, so
    // the null branch is exercised with a schedule-shaped object whose
    // balance never falls (an interest-only loan, which this engine
    // does not model — the branch is defensive, and the contract is
    // still pinned here).
    const rows = Array.from({ length: 12 }, (_, i) => ({
      dateISO: `2027-${String(i + 1).padStart(2, '0')}-01`,
      balanceCents: 38_250_000, principalCents: 0, extraCents: 0, pmiCents: 11_200,
    }));
    const p = pmiRemovalEstimate({ schedule: { monthly: rows }, homeValueCents: 42_500_000 });
    expect(p.pmiApplies).toBe(true);
    expect(p.removalMonth).toBeNull();
    expect(p.monthsUntilRemoval).toBeNull();
    expect(p.totalPmiCents).toBe(11_200 * 12);
  });
  it('rejects bad inputs', () => {
    expect(() => pmiRemovalEstimate({ schedule: null, homeValueCents: 1 })).toThrow(RangeError);
    expect(() => pmiRemovalEstimate({ schedule: sched10, homeValueCents: 0 })).toThrow(RangeError);
  });
});

describe('recast', () => {
  it('golden: $25,000 lump on the default loan', () => {
    const r = recast({
      balanceCents: 34_000_000, annualRatePct: 6.625,
      remainingMonths: 360, lumpSumCents: 2_500_000,
    });
    expect(r.newBalanceCents).toBe(31_500_000);
    expect(r.oldPaymentCents).toBe(217_706);
    expect(r.newPaymentCents).toBe(201_698);
    expect(r.monthlySavingsCents).toBe(16_008);
    expect(r.totalInterestBeforeCents).toBe(44_374_160);
    expect(r.totalInterestAfterCents).toBe(41_111_280);
    expect(r.interestSavedCents).toBe(3_262_880);
  });
  it('a bigger lump saves more per month and more interest', () => {
    const small = recast({
      balanceCents: 34_000_000, annualRatePct: 6.625, remainingMonths: 360, lumpSumCents: 1_000_000,
    });
    const big = recast({
      balanceCents: 34_000_000, annualRatePct: 6.625, remainingMonths: 360, lumpSumCents: 5_000_000,
    });
    expect(big.monthlySavingsCents).toBeGreaterThan(small.monthlySavingsCents);
    expect(big.interestSavedCents).toBeGreaterThan(small.interestSavedCents);
    expect(big.newBalanceCents).toBe(29_000_000);
  });
  it('zero lump changes nothing', () => {
    const r = recast({
      balanceCents: 34_000_000, annualRatePct: 6.625, remainingMonths: 360, lumpSumCents: 0,
    });
    expect(r.newPaymentCents).toBe(r.oldPaymentCents);
    expect(r.interestSavedCents).toBe(0);
  });
  it('rejects bad inputs', () => {
    const base = { balanceCents: 34_000_000, annualRatePct: 6.625, remainingMonths: 360, lumpSumCents: 100_000 };
    expect(() => recast({ ...base, balanceCents: 0 })).toThrow(RangeError);
    expect(() => recast({ ...base, remainingMonths: 0 })).toThrow(RangeError);
    expect(() => recast({ ...base, lumpSumCents: -1 })).toThrow(RangeError);
    expect(() => recast({ ...base, lumpSumCents: 34_000_000 })).toThrow(RangeError);
  });
});

describe('closingCostEstimate', () => {
  const items = [
    { name: 'Origination fee', amountCents: 250_000 },
    { name: 'Appraisal', amountCents: 60_000 },
    { name: 'Title search & insurance', amountCents: 120_000 },
    { name: 'Recording fees', amountCents: 20_000 },
    { name: 'Prepaid taxes & insurance', amountCents: 150_000 },
  ];
  it('golden: $6,000 closing costs, $91,000 cash to close on the default loan', () => {
    const c = closingCostEstimate({ items, downPaymentCents: 8_500_000, sellerCreditsCents: 0 });
    expect(c.closingCostsCents).toBe(600_000);
    expect(c.cashToCloseCents).toBe(9_100_000);
    expect(c.items).toHaveLength(5);
  });
  it('seller credits reduce cash to close, never below $0', () => {
    const c = closingCostEstimate({ items, downPaymentCents: 8_500_000, sellerCreditsCents: 1_000_000 });
    expect(c.cashToCloseCents).toBe(8_100_000);
    const all = closingCostEstimate({ items: [], downPaymentCents: 0, sellerCreditsCents: 500_000 });
    expect(all.cashToCloseCents).toBe(0);
  });
  it('rejects bad inputs', () => {
    expect(() => closingCostEstimate({ items: null, downPaymentCents: 0 })).toThrow(RangeError);
    expect(() => closingCostEstimate({ items: [{ name: 'x', amountCents: -1 }], downPaymentCents: 0 })).toThrow(RangeError);
    expect(() => closingCostEstimate({ items: [], downPaymentCents: -1 })).toThrow(RangeError);
  });
});

describe('taxIncreaseImpact', () => {
  it('golden: tax $5,100 -> $5,610 moves the total $2,752.06 -> $2,794.56', () => {
    const t = taxIncreaseImpact({
      taxAnnualCents: 510_000, insuranceAnnualCents: 180_000, pmiMonthlyCents: 0,
      piMonthlyCents: 217_706, newTaxAnnualCents: 561_000,
    });
    expect(t.oldEscrowMonthlyCents).toBe(57_500);
    expect(t.newEscrowMonthlyCents).toBe(61_750);
    expect(t.oldTotalMonthlyCents).toBe(275_206);
    expect(t.newTotalMonthlyCents).toBe(279_456);
    expect(t.monthlyIncreaseCents).toBe(4_250);
    expect(t.annualIncreaseCents).toBe(51_000);
  });
  it('P&I never moves — only escrow does', () => {
    const t = taxIncreaseImpact({
      taxAnnualCents: 510_000, insuranceAnnualCents: 180_000, pmiMonthlyCents: 11_200,
      piMonthlyCents: 217_706, newTaxAnnualCents: 561_000,
    });
    expect(t.newTotalMonthlyCents - t.oldTotalMonthlyCents).toBe(4_250);
    expect(t.oldTotalMonthlyCents).toBe(275_206 + 11_200);
  });
  it('a tax cut lowers the payment by the same arithmetic', () => {
    const t = taxIncreaseImpact({
      taxAnnualCents: 510_000, insuranceAnnualCents: 180_000,
      piMonthlyCents: 217_706, newTaxAnnualCents: 459_000,
    });
    expect(t.monthlyIncreaseCents).toBe(-4_250);
  });
  it('rejects bad inputs', () => {
    const base = {
      taxAnnualCents: 510_000, insuranceAnnualCents: 180_000,
      piMonthlyCents: 217_706, newTaxAnnualCents: 561_000,
    };
    expect(() => taxIncreaseImpact({ ...base, newTaxAnnualCents: -1 })).toThrow(RangeError);
    expect(() => taxIncreaseImpact({ ...base, piMonthlyCents: -1 })).toThrow(RangeError);
  });
});
