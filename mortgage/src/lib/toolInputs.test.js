import { describe, it, expect } from 'vitest';
import {
  DEFAULT_REFINANCE, DEFAULT_AFFORDABILITY, DEFAULT_TOOLS,
  sanitizeRefinance, sanitizeAffordability, sanitizeTools, defaultTools,
  prefillRefinanceFromLoan,
} from './toolInputs.js';

describe('sanitizeRefinance', () => {
  it('keeps valid values as-is', () => {
    const raw = { balance: 300000, rate: 6, payment: 2000, remainingMonths: 300, newRate: 5, newTerm: 15, closingCosts: 4000 };
    expect(sanitizeRefinance(raw)).toEqual(raw);
  });
  it('falls back to defaults for a non-object', () => {
    expect(sanitizeRefinance(null)).toEqual(DEFAULT_REFINANCE);
    expect(sanitizeRefinance('nope')).toEqual(DEFAULT_REFINANCE);
  });
  it('clamps out-of-range fields and fills missing ones from defaults', () => {
    const out = sanitizeRefinance({ balance: -5, rate: 99, remainingMonths: 0, newTerm: 50 });
    expect(out.balance).toBe(0);
    expect(out.rate).toBe(25);
    expect(out.remainingMonths).toBe(1);
    expect(out.newTerm).toBe(40);
    expect(out.payment).toBe(DEFAULT_REFINANCE.payment);
    expect(out.closingCosts).toBe(DEFAULT_REFINANCE.closingCosts);
  });
});

describe('sanitizeAffordability', () => {
  it('keeps valid values as-is, including a budget cap', () => {
    const raw = { income: 120000, debts: 400, down: 60000, rate: 6, term: 30, tax: 4000, insurance: 1500, pmi: 100, hoa: 50, budget: 2000 };
    expect(sanitizeAffordability(raw)).toEqual(raw);
  });
  it('falls back to defaults for a non-object; negative money clamps to 0', () => {
    expect(sanitizeAffordability(undefined)).toEqual(DEFAULT_AFFORDABILITY);
    const out = sanitizeAffordability({ income: -1, debts: -10, budget: -5 });
    expect(out.income).toBe(0);
    expect(out.debts).toBe(0);
    expect(out.budget).toBe(0);
  });
});

describe('sanitizeTools', () => {
  it('keeps valid values as-is', () => {
    const raw = {
      payoffTargetYears: 15, recastLump: 5000,
      closingItems: [{ name: 'Appraisal', amount: 500 }],
      sellerCredits: 1000, newTax: 6000, compareRate: 5, compareDownPct: 20,
      armRate: 5.5, armFixed: 7, armInterval: 6, armChange: 0.5, armCap: 10,
    };
    expect(sanitizeTools(raw)).toEqual(raw);
  });
  it('falls back to defaults for a non-object', () => {
    expect(sanitizeTools(null)).toEqual(defaultTools());
  });
  it('drops corrupt closing items; an empty list falls back to the defaults', () => {
    const out = sanitizeTools({ closingItems: [{ name: '', amount: 5 }, { name: 'Fee', amount: -10 }, null, 'x'] });
    expect(out.closingItems).toEqual([{ name: 'Fee', amount: 0 }]);
    expect(sanitizeTools({ closingItems: [] }).closingItems).toEqual(DEFAULT_TOOLS.closingItems);
  });
  it('rejects out-of-range ARM enums and clamps rates', () => {
    const out = sanitizeTools({ armFixed: 4, armInterval: 3, armRate: 99, armChange: -99 });
    expect(out.armFixed).toBe(DEFAULT_TOOLS.armFixed);
    expect(out.armInterval).toBe(DEFAULT_TOOLS.armInterval);
    expect(out.armRate).toBe(25);
    expect(out.armChange).toBe(-10);
  });
  it('defaultTools deep-copies the closing items (editing one copy never touches the default)', () => {
    const a = defaultTools();
    const b = defaultTools();
    a.closingItems[0].amount = 1;
    expect(b.closingItems[0].amount).toBe(DEFAULT_TOOLS.closingItems[0].amount);
  });
});

describe('prefillRefinanceFromLoan', () => {
  it('fills balance/payment/remaining from the live loan, keeps the new-loan fields', () => {
    const out = prefillRefinanceFromLoan(
      { ...DEFAULT_REFINANCE, newRate: 4.5, newTerm: 15, closingCosts: 3000 },
      31_873_116, 300, 217_706, 6.625,
    );
    expect(out.balance).toBe(318731);
    expect(out.payment).toBe(2177);
    expect(out.remainingMonths).toBe(300);
    expect(out.rate).toBe(6.625);
    expect(out.newRate).toBe(4.5);
    expect(out.newTerm).toBe(15);
    expect(out.closingCosts).toBe(3000);
  });
});
