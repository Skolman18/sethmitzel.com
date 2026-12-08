// Phase 7 — Refinance & Tools input state.
//
// The Refinance calculator, the Affordability calculator, and the small
// planning tools keep their inputs in App state (dollars / plain
// numbers, like the rest of the calculator inputs) and persist them in
// the versioned guest key (guestStorage.js) for guests. Signed-in users
// keep them locally too: no Phase 2 table fits throwaway tool inputs,
// so they are NOT written to Supabase — the account save/load path
// ignores these keys, and App preserves them across the account load
// instead (see App.jsx). No new migration.
//
// Defaults prefill from the current loan where that makes sense
// (refinance balance/rate/payment, closing-cost down payment); the
// Refinance tab also offers "Use current loan" to re-prefill from the
// live loan at any time.
//
// Sanitizers are whole-object, like sanitizeUiRules / sanitizeScenarios:
// a corrupt entry falls back to the defaults, never to a half-loaded
// tool state. Ranges mirror the UI clamps.

export const DEFAULT_REFINANCE = {
  balance: 340000,
  rate: 6.625,
  payment: 2177,
  remainingMonths: 360,
  newRate: 5.5,
  newTerm: 30,
  closingCosts: 5000,
};

export const DEFAULT_AFFORDABILITY = {
  income: 107000,
  debts: 537,
  down: 85000,
  rate: 6.625,
  term: 30,
  tax: 5100,
  insurance: 1800,
  pmi: 0,
  hoa: 0,
  // 0 = no personal budget cap (the DTI caps decide alone).
  budget: 0,
};

export const DEFAULT_CLOSING_ITEMS = [
  { name: 'Origination fee', amount: 2500 },
  { name: 'Appraisal', amount: 600 },
  { name: 'Title search & insurance', amount: 1200 },
  { name: 'Recording fees', amount: 200 },
  { name: 'Prepaid taxes & insurance', amount: 1500 },
];

export const DEFAULT_TOOLS = {
  payoffTargetYears: 20,
  recastLump: 10000,
  closingItems: DEFAULT_CLOSING_ITEMS.map((item) => ({ ...item })),
  sellerCredits: 0,
  // Prefilled from the current tax + 10% when the tab first opens; the
  // stored default is the $5,100 default tax + 10%.
  newTax: 5610,
  compareRate: 5.625,
  compareDownPct: 10,
  armRate: 5.875,
  armFixed: 5,
  armInterval: 12,
  armChange: 0.25,
  armCap: 11.875,
};

function finiteNumber(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function clamp(value, min, max, fallback) {
  const n = finiteNumber(value, fallback);
  return Math.min(max, Math.max(min, n));
}

// Whole-object sanitize for the refinance inputs. Any bad field falls
// back to its default; a non-object falls back to all defaults.
export function sanitizeRefinance(raw) {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_REFINANCE };
  return {
    balance: clamp(raw.balance, 0, 100_000_000, DEFAULT_REFINANCE.balance),
    rate: clamp(raw.rate, 0, 25, DEFAULT_REFINANCE.rate),
    payment: clamp(raw.payment, 0, 1_000_000, DEFAULT_REFINANCE.payment),
    remainingMonths: clamp(Math.round(finiteNumber(raw.remainingMonths, DEFAULT_REFINANCE.remainingMonths)), 1, 600, DEFAULT_REFINANCE.remainingMonths),
    newRate: clamp(raw.newRate, 0, 25, DEFAULT_REFINANCE.newRate),
    newTerm: clamp(Math.round(finiteNumber(raw.newTerm, DEFAULT_REFINANCE.newTerm)), 1, 40, DEFAULT_REFINANCE.newTerm),
    closingCosts: clamp(raw.closingCosts, 0, 1_000_000, DEFAULT_REFINANCE.closingCosts),
  };
}

export function sanitizeAffordability(raw) {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_AFFORDABILITY };
  return {
    income: clamp(raw.income, 0, 100_000_000, DEFAULT_AFFORDABILITY.income),
    debts: clamp(raw.debts, 0, 1_000_000, DEFAULT_AFFORDABILITY.debts),
    down: clamp(raw.down, 0, 100_000_000, DEFAULT_AFFORDABILITY.down),
    rate: clamp(raw.rate, 0, 25, DEFAULT_AFFORDABILITY.rate),
    term: clamp(Math.round(finiteNumber(raw.term, DEFAULT_AFFORDABILITY.term)), 1, 40, DEFAULT_AFFORDABILITY.term),
    tax: clamp(raw.tax, 0, 1_000_000, DEFAULT_AFFORDABILITY.tax),
    insurance: clamp(raw.insurance, 0, 1_000_000, DEFAULT_AFFORDABILITY.insurance),
    pmi: clamp(raw.pmi, 0, 100_000, DEFAULT_AFFORDABILITY.pmi),
    hoa: clamp(raw.hoa, 0, 100_000, DEFAULT_AFFORDABILITY.hoa),
    budget: clamp(raw.budget, 0, 1_000_000, DEFAULT_AFFORDABILITY.budget),
  };
}

function sanitizeClosingItems(raw) {
  if (!Array.isArray(raw)) return DEFAULT_CLOSING_ITEMS.map((item) => ({ ...item }));
  const items = [];
  for (const entry of raw.slice(0, 30)) {
    if (!entry || typeof entry !== 'object') continue;
    const name = String(entry.name ?? '').trim().slice(0, 80);
    if (name === '') continue;
    items.push({ name, amount: clamp(entry.amount, 0, 1_000_000, 0) });
  }
  return items.length > 0 ? items : DEFAULT_CLOSING_ITEMS.map((item) => ({ ...item }));
}

export function sanitizeTools(raw) {
  if (!raw || typeof raw !== 'object') return defaultTools();
  return {
    payoffTargetYears: clamp(Math.round(finiteNumber(raw.payoffTargetYears, DEFAULT_TOOLS.payoffTargetYears)), 1, 40, DEFAULT_TOOLS.payoffTargetYears),
    recastLump: clamp(raw.recastLump, 0, 100_000_000, DEFAULT_TOOLS.recastLump),
    closingItems: sanitizeClosingItems(raw.closingItems),
    sellerCredits: clamp(raw.sellerCredits, 0, 1_000_000, DEFAULT_TOOLS.sellerCredits),
    newTax: clamp(raw.newTax, 0, 1_000_000, DEFAULT_TOOLS.newTax),
    compareRate: clamp(raw.compareRate, 0, 25, DEFAULT_TOOLS.compareRate),
    compareDownPct: clamp(raw.compareDownPct, 0, 100, DEFAULT_TOOLS.compareDownPct),
    armRate: clamp(raw.armRate, 0, 25, DEFAULT_TOOLS.armRate),
    armFixed: [3, 5, 7, 10].includes(raw.armFixed) ? raw.armFixed : DEFAULT_TOOLS.armFixed,
    armInterval: [6, 12].includes(raw.armInterval) ? raw.armInterval : DEFAULT_TOOLS.armInterval,
    armChange: clamp(raw.armChange, -10, 10, DEFAULT_TOOLS.armChange),
    armCap: clamp(raw.armCap, 0, 30, DEFAULT_TOOLS.armCap),
  };
}

// Fresh default tools state (deep copy — the closing-items list is
// mutated by the editor, so defaults must never be shared).
export function defaultTools() {
  return {
    ...DEFAULT_TOOLS,
    closingItems: DEFAULT_CLOSING_ITEMS.map((item) => ({ ...item })),
  };
}

// Refinance inputs prefilled from the live loan: current balance and
// remaining term as of today, the current rate and P&I payment. The
// new-loan fields (new rate / term / closing costs) are left as the
// user set them.
export function prefillRefinanceFromLoan(current, balanceCents, remainingMonths, paymentCents, ratePct) {
  return {
    ...current,
    balance: Math.max(0, Math.round(balanceCents / 100)),
    rate: Number.isFinite(ratePct) ? ratePct : current.rate,
    payment: Math.max(0, Math.round(paymentCents / 100)),
    remainingMonths: Math.max(1, Math.round(remainingMonths)),
  };
}
