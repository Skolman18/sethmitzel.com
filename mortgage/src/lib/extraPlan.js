// Extra Payment Planner — UI rule state <-> engine rules, and the
// deterministic plain-language explanations for the results panel.
//
// UI rules are what App holds (in `inputs.extraRules`) and what guests
// persist to localStorage. They are plain dollars and ISO dates, so the
// UI never touches engine cents:
//   { id, kind: 'monthly' | 'annual' | 'biweekly' | 'lump' | 'per-year',
//     amount,        // dollars: monthly / annual / lump amount
//     month,         // annual: month-of-year 1-12
//     startMonth, endMonth,  // monthly / biweekly: payment-number range, or null
//     date,          // lump: ISO date the lump sum is paid
//     year,          // per-year: 1-based loan year
//     lump, lumpMonth }      // per-year: lump dollars + its month-of-year
//
// The engine only ever sees cents (uiRulesToEngineRules). The database
// only ever sees the row shapes in importGuestState.js. No numbers are
// computed here — only converted. The explanation text is generated from
// engine outputs (extraPlanSummary), never from AI.

import { dollarsToCents, centsToDollars } from '../components/format.js';

export const EXTRA_KINDS = ['monthly', 'annual', 'biweekly', 'lump', 'per-year'];

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

let ruleCounter = 0;
export function makeUiRule(kind, overrides = {}) {
  ruleCounter += 1;
  return { id: `${kind}-${Date.now()}-${ruleCounter}`, kind, ...overrides };
}

export function isValidISODate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const month = Number(value.slice(5, 7));
  const day = Number(value.slice(8, 10));
  return month >= 1 && month <= 12 && day >= 1 && day <= 31;
}

/**
 * Payment month (1-based) a date falls in, counting from the loan start
 * month. 2026-12-15 on a loan starting 2026-12-01 is month 1; 2027-01-01
 * is month 2. The engine models extras at month granularity, so the day
 * of month does not change when the extra fires.
 */
export function dateToPaymentMonth(dateISO, startDateISO) {
  if (!isValidISODate(dateISO)) throw new RangeError(`dateToPaymentMonth: bad date ${dateISO}`);
  if (!isValidISODate(startDateISO)) throw new RangeError(`dateToPaymentMonth: bad start date ${startDateISO}`);
  const startYear = Number(startDateISO.slice(0, 4));
  const startMonth = Number(startDateISO.slice(5, 7));
  const year = Number(dateISO.slice(0, 4));
  const month = Number(dateISO.slice(5, 7));
  return Math.max(1, (year - startYear) * 12 + (month - startMonth) + 1);
}

/** ISO date (1st) of a payment month, for round-tripping a lump sum. */
export function paymentMonthToDate(month, startDateISO) {
  const m = Number(month);
  if (!Number.isInteger(m) || m < 1) throw new RangeError(`paymentMonthToDate: bad month ${month}`);
  if (!isValidISODate(startDateISO)) throw new RangeError(`paymentMonthToDate: bad start date ${startDateISO}`);
  const total = Number(startDateISO.slice(0, 4)) * 12 + (Number(startDateISO.slice(5, 7)) - 1) + (m - 1);
  const year = Math.floor(total / 12);
  const month0 = ((total % 12) + 12) % 12;
  return `${String(year).padStart(4, '0')}-${String(month0 + 1).padStart(2, '0')}-01`;
}

export function monthName(monthOfYear) {
  return MONTH_NAMES[Number(monthOfYear) - 1] ?? '';
}

/** Is this rule set the "simple mode": exactly one annual rule? */
export function isSimpleAnnualPlan(uiRules) {
  return Array.isArray(uiRules) && uiRules.length === 1 && uiRules[0].kind === 'annual';
}

/** The annual amount (dollars) when the plan is simple mode, else 0. */
export function simpleAnnualAmount(uiRules) {
  if (!isSimpleAnnualPlan(uiRules)) return 0;
  const amount = Number(uiRules[0].amount);
  return Number.isFinite(amount) && amount > 0 ? amount : 0;
}

/**
 * UI rules (dollars/dates) -> engine rules (cents/months). Drops rules
 * that contribute nothing (zero amounts everywhere), so an empty per-year
 * row never reaches the engine. Lump sums use their date's payment month.
 */
export function uiRulesToEngineRules(uiRules, startDate) {
  if (!Array.isArray(uiRules)) return [];
  const out = [];
  for (const rule of uiRules) {
    if (!rule || typeof rule !== 'object' || !EXTRA_KINDS.includes(rule.kind)) continue;
    const amountCents = dollarsToCents(Number(rule.amount) || 0);
    const startMonth = rule.startMonth === undefined || rule.startMonth === null || rule.startMonth === ''
      ? null
      : Number(rule.startMonth);
    const endMonth = rule.endMonth === undefined || rule.endMonth === null || rule.endMonth === ''
      ? null
      : Number(rule.endMonth);
    if (rule.kind === 'monthly') {
      if (amountCents <= 0) continue;
      out.push({ kind: 'monthly', amountCents, startMonth, endMonth });
    } else if (rule.kind === 'annual') {
      if (amountCents <= 0) continue;
      out.push({ kind: 'annual', amountCents, month: Number(rule.month) || 12, startMonth, endMonth });
    } else if (rule.kind === 'biweekly') {
      out.push({ kind: 'biweekly', amountCents: 0, startMonth, endMonth });
    } else if (rule.kind === 'lump') {
      if (amountCents <= 0 || !isValidISODate(rule.date)) continue;
      out.push({ kind: 'lump', amountCents, month: dateToPaymentMonth(rule.date, startDate) });
    } else if (rule.kind === 'per-year') {
      const lumpCents = dollarsToCents(Number(rule.lump) || 0);
      if (amountCents <= 0 && lumpCents <= 0) continue;
      out.push({
        kind: 'per-year',
        year: Number(rule.year),
        amountCents: Math.max(0, amountCents),
        lumpCents: Math.max(0, lumpCents),
        lumpMonth: Number(rule.lumpMonth) || 12,
      });
    }
  }
  return out;
}

/**
 * Engine rules (cents/months) -> UI rules (dollars/dates). Used when
 * loading a saved plan from the account: a lump sum's date becomes the
 * 1st of its payment month (the engine models extras at month
 * granularity, so the day is not stored).
 */
export function engineRulesToUiRules(engineRules, startDate) {
  if (!Array.isArray(engineRules)) return [];
  return engineRules.map((rule, i) => {
    const base = { id: `loaded-${rule.kind}-${i}` };
    if (rule.kind === 'monthly') {
      return { ...base, kind: 'monthly', amount: centsToDollars(rule.amountCents), startMonth: rule.startMonth ?? null, endMonth: rule.endMonth ?? null };
    }
    if (rule.kind === 'annual') {
      return { ...base, kind: 'annual', amount: centsToDollars(rule.amountCents), month: rule.month ?? 12 };
    }
    if (rule.kind === 'biweekly') {
      return { ...base, kind: 'biweekly', startMonth: rule.startMonth ?? null, endMonth: rule.endMonth ?? null };
    }
    if (rule.kind === 'lump') {
      return { ...base, kind: 'lump', amount: centsToDollars(rule.amountCents), date: paymentMonthToDate(rule.month, startDate) };
    }
    // per-year
    return {
      ...base,
      kind: 'per-year',
      year: rule.year,
      amount: centsToDollars(rule.amountCents),
      lump: centsToDollars(rule.lumpCents ?? 0),
      lumpMonth: rule.lumpMonth ?? 12,
    };
  });
}

/**
 * Short label for a plan, used on the Calculator tab when a non-simple
 * plan is active ("You're using a custom extra-payment plan: …").
 */
export function describePlan(uiRules) {
  if (!Array.isArray(uiRules) || uiRules.length === 0) return 'No extra payments';
  if (uiRules.length === 1) {
    const r = uiRules[0];
    if (r.kind === 'monthly') return `Monthly extra $${fmt(r.amount)}/mo`;
    if (r.kind === 'annual') return `Annual extra $${fmt(r.amount)} every ${monthName(r.month || 12)}`;
    if (r.kind === 'biweekly') return 'Biweekly payments (26 half-payments a year)';
    if (r.kind === 'lump') return `One-time lump sum of $${fmt(r.amount)}`;
    if (r.kind === 'per-year') return `Custom per-year plan (year ${r.year})`;
  }
  const kinds = [...new Set(uiRules.map((r) => r.kind))];
  if (kinds.length === 1 && kinds[0] === 'lump') {
    const total = uiRules.reduce((s, r) => s + (Number(r.amount) || 0), 0);
    return `${uiRules.length} lump sums totaling $${fmt(total)}`;
  }
  if (kinds.length === 1 && kinds[0] === 'per-year') {
    return `Custom per-year plan (${uiRules.length} years)`;
  }
  return 'Custom extra-payment plan';
}

function fmt(value) {
  const n = Number(value) || 0;
  return n.toLocaleString('en-US', { maximumFractionDigits: 0 });
}

/** "6 yr 4 mo" from a month count, for the explanation text. */
export function monthsToYearsMonths(months) {
  const m = Math.max(0, Math.round(Number(months) || 0));
  const years = Math.floor(m / 12);
  const rest = m % 12;
  if (years === 0) return `${rest} month${rest === 1 ? '' : 's'}`;
  if (rest === 0) return `${years} year${years === 1 ? '' : 's'}`;
  return `${years} year${years === 1 ? '' : 's'} ${rest} month${rest === 1 ? '' : 's'}`;
}

function money(cents) {
  return `$${Math.round((Number(cents) || 0) / 100).toLocaleString('en-US')}`;
}

/**
 * Deterministic plain-language explanation of a plan, generated from
 * engine outputs — not AI. summary is extraPlanSummary's return;
 * uiRules is the plan that produced it.
 */
export function explainPlan(summary, uiRules) {
  const { baseline, plan, interestSavedCents, paymentsEliminated, totalExtraCents } = summary;
  if (!uiRules || uiRules.length === 0 || totalExtraCents <= 0) {
    return `No extra payments are planned. The loan pays off in ${baseline.payoffDateLabel} ` +
      `after ${baseline.payoffMonths} monthly payments, with ${money(baseline.totalInterestCents)} in total interest.`;
  }
  const shape = planShapeSentence(uiRules);
  const sooner = paymentsEliminated > 0
    ? ` — ${monthsToYearsMonths(paymentsEliminated)} sooner than the ${baseline.payoffDateLabel} baseline`
    : '';
  return `${shape} would pay off your loan in ${plan.payoffDateLabel}${sooner} ` +
    `and save ${money(interestSavedCents)} in interest. ` +
    `You would contribute ${money(totalExtraCents)} extra in total over the life of the loan, ` +
    `and make ${paymentsEliminated} fewer monthly payments.`;
}

function planShapeSentence(uiRules) {
  if (uiRules.length === 1) {
    const r = uiRules[0];
    if (r.kind === 'monthly') return `Paying an extra $${fmt(r.amount)} every month`;
    if (r.kind === 'annual') return `Paying an extra $${fmt(r.amount)} every ${monthName(r.month || 12)}`;
    if (r.kind === 'biweekly') return 'Paying half your monthly payment every two weeks';
    if (r.kind === 'lump') return `Paying a one-time lump sum of $${fmt(r.amount)}`;
    if (r.kind === 'per-year') return 'Following your custom per-year plan';
  }
  const kinds = [...new Set(uiRules.map((r) => r.kind))];
  if (kinds.length === 1 && kinds[0] === 'lump') {
    const total = uiRules.reduce((s, r) => s + (Number(r.amount) || 0), 0);
    return `Paying lump sums totaling $${fmt(total)}`;
  }
  if (kinds.length === 1 && kinds[0] === 'per-year') return 'Following your custom per-year plan';
  return 'Following your extra-payment plan';
}

/**
 * Validate one UI rule against the loan term. Returns an error string,
 * or null when the rule is fine. Pure — safe to unit test.
 */
export function validateUiRule(rule, termYears) {
  if (!rule || typeof rule !== 'object') return 'Rule is missing.';
  if (!EXTRA_KINDS.includes(rule.kind)) return `Unknown extra-payment type: ${rule.kind}.`;
  const amount = Number(rule.amount);
  if (rule.kind === 'monthly' || rule.kind === 'annual' || rule.kind === 'lump') {
    if (!Number.isFinite(amount) || amount < 0) return 'Amount must be $0 or more.';
  }
  if (rule.kind === 'annual') {
    const month = Number(rule.month);
    if (!Number.isInteger(month) || month < 1 || month > 12) return 'Annual extra month must be January–December.';
  }
  if (rule.kind === 'lump') {
    if (!isValidISODate(rule.date)) return 'Pick a date for the lump sum.';
    if (!Number.isFinite(amount) || amount <= 0) return 'Lump sum amount must be more than $0.';
  }
  if (rule.kind === 'monthly' || rule.kind === 'biweekly') {
    for (const key of ['startMonth', 'endMonth']) {
      const v = rule[key];
      if (v !== null && v !== undefined && v !== '' && (!Number.isInteger(Number(v)) || Number(v) < 1)) {
        return 'Payment numbers must be whole numbers of 1 or more.';
      }
    }
    const start = rule.startMonth === null || rule.startMonth === undefined || rule.startMonth === '' ? null : Number(rule.startMonth);
    const end = rule.endMonth === null || rule.endMonth === undefined || rule.endMonth === '' ? null : Number(rule.endMonth);
    if (start !== null && end !== null && end < start) return 'End payment must be after the start payment.';
  }
  if (rule.kind === 'per-year') {
    const year = Number(rule.year);
    if (!Number.isInteger(year) || year < 1) return 'Year must be a whole number of 1 or more.';
    if (Number.isFinite(Number(termYears)) && year > Number(termYears)) {
      return `Year ${year} is after the loan ends (year ${termYears}).`;
    }
    const monthly = Number(rule.amount);
    const lump = Number(rule.lump);
    if ((!Number.isFinite(monthly) || monthly < 0) || (!Number.isFinite(lump) || lump < 0)) {
      return 'Per-year amounts must be $0 or more.';
    }
    const lumpMonth = Number(rule.lumpMonth);
    if (!Number.isInteger(lumpMonth) || lumpMonth < 1 || lumpMonth > 12) {
      return 'Lump month must be January–December.';
    }
  }
  return null;
}

/**
 * Sanitize a stored UI-rules array (guest localStorage): keep only known
 * kinds and fields, coerce numbers, drop anything invalid. Never throws.
 */
export function sanitizeUiRules(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const rule of raw) {
    if (!rule || typeof rule !== 'object' || !EXTRA_KINDS.includes(rule.kind)) continue;
    const clean = { id: typeof rule.id === 'string' ? rule.id : `rule-${out.length}`, kind: rule.kind };
    if (rule.kind === 'monthly' || rule.kind === 'annual' || rule.kind === 'lump') {
      const amount = Number(rule.amount);
      if (!Number.isFinite(amount) || amount < 0) continue;
      clean.amount = amount;
    }
    if (rule.kind === 'annual') {
      const month = Number(rule.month);
      clean.month = Number.isInteger(month) && month >= 1 && month <= 12 ? month : 12;
    }
    if (rule.kind === 'monthly' || rule.kind === 'biweekly') {
      for (const key of ['startMonth', 'endMonth']) {
        const v = rule[key];
        clean[key] = v === null || v === undefined || v === '' ? null
          : Number.isInteger(Number(v)) && Number(v) >= 1 ? Number(v) : null;
      }
    }
    if (rule.kind === 'lump') {
      if (!isValidISODate(rule.date)) continue;
      clean.date = rule.date;
    }
    if (rule.kind === 'per-year') {
      const year = Number(rule.year);
      if (!Number.isInteger(year) || year < 1) continue;
      clean.year = year;
      clean.amount = Number.isFinite(Number(rule.amount)) && Number(rule.amount) >= 0 ? Number(rule.amount) : 0;
      clean.lump = Number.isFinite(Number(rule.lump)) && Number(rule.lump) >= 0 ? Number(rule.lump) : 0;
      const lumpMonth = Number(rule.lumpMonth);
      clean.lumpMonth = Number.isInteger(lumpMonth) && lumpMonth >= 1 && lumpMonth <= 12 ? lumpMonth : 12;
    }
    out.push(clean);
  }
  return out;
}
