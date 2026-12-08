// Phase 6 — Scenario Comparison: UI scenario state <-> engine inputs
// <-> the Phase 2 `scenarios` table.
//
// A scenario is a named COPY of a mortgage's inputs — price, down
// payment, rate, term, tax, insurance, PMI, the Extra Payment Planner
// rule set (Phase 4) and the Equity Tracker appreciation assumption
// (Phase 5). The original mortgage is NEVER mutated by experimenting:
// editing a scenario edits only that scenario's copy; the comparison
// runs the engine against each copy. The UI never computes a balance
// itself — scenarioComparison() in the engine does.
//
// UI shape (dollars, kept in App inputs as `scenarios`):
//   { id, name, price, down, rate, term, tax, insurance, pmi,
//     extraRules (UI rules, dollars/dates — see extraPlan.js),
//     appreciationRate, appreciationPerYear }
// DB shape (scenarios.overrides jsonb, per the Phase 2 migration
// 20261208120000_tables.sql — no new migration needed; the column is
// free-form jsonb): engine units — cents for money, numeric percent
// for rates, engine extra rules, appreciation_rules jsonb:
//   { purchase_price_cents, down_payment_cents, annual_rate, term_years,
//     annual_tax_cents, annual_insurance_cents, monthly_pmi_cents,
//     extra_payment_rules: [ { kind, amount_cents, ... } ],
//     appreciation_rules: { default_percent, per_year: { "1": 2.0 } } }
// Derived data (comparison figures) is never stored — the engine
// recomputes it from these snapshots.

import { dollarsToCents, centsToDollars } from '../components/format.js';
import {
  sanitizeUiRules,
  uiRulesToEngineRules,
  engineRulesToUiRules,
  describePlan,
} from './extraPlan.js';
import {
  sanitizeAppreciationRate,
  sanitizeAppreciationPerYear,
  appreciationToDbRules,
  dbRulesToAppreciation,
  DEFAULT_APPRECIATION_RATE,
} from './equityAssumptions.js';

export const MAX_SCENARIO_NAME_LENGTH = 60;
export const MAX_SCENARIOS = 20;

let scenarioCounter = 0;
function nextId() {
  scenarioCounter += 1;
  return `scenario-${Date.now()}-${scenarioCounter}`;
}

/** Deep-copy a UI extra-rules array (so a scenario never shares rule objects with the base). */
function copyRules(rules) {
  return (Array.isArray(rules) ? rules : []).map((r) => ({ ...r }));
}

/** Deep-copy a per-year appreciation map. */
function copyPerYear(perYear) {
  return { ...(perYear ?? {}) };
}

/**
 * Snapshot the current calculator inputs as a new scenario. The
 * extra-payment plan and the appreciation assumption travel with it —
 * a scenario captures the whole loan picture, not just price/rate/term.
 */
export function makeScenarioFromInputs(name, inputs) {
  return {
    id: nextId(),
    name,
    price: inputs.price,
    down: inputs.down,
    rate: inputs.rate,
    term: inputs.term,
    tax: inputs.tax,
    insurance: inputs.insurance,
    pmi: inputs.pmi,
    extraRules: copyRules(inputs.extraRules),
    appreciationRate: inputs.appreciationRate ?? DEFAULT_APPRECIATION_RATE,
    appreciationPerYear: copyPerYear(inputs.appreciationPerYear),
  };
}

/** The current loan, as a scenario-shaped copy — the comparison's Base row. */
export function baseAsScenario(inputs) {
  return { ...makeScenarioFromInputs('Base', inputs), id: 'base' };
}

/** Next auto name: "Scenario A", "Scenario B", … — skips names already taken. */
export function nextScenarioName(existing) {
  const taken = new Set((existing ?? []).map((s) => String(s.name ?? '').trim().toLowerCase()));
  for (let i = 0; i < 26; i += 1) {
    const name = `Scenario ${String.fromCharCode(65 + i)}`;
    if (!taken.has(name.toLowerCase())) return name;
  }
  let n = 27;
  while (taken.has(`scenario ${n}`)) n += 1;
  return `Scenario ${n}`;
}

/** A unique name based on `base` ("Name (copy)", "Name (copy 2)", …). */
export function uniqueName(base, existing) {
  const taken = new Set((existing ?? []).map((s) => String(s.name ?? '').trim().toLowerCase()));
  if (!taken.has(String(base).trim().toLowerCase())) return base;
  let n = 1;
  for (;;) {
    const candidate = n === 1 ? `${base} (copy)` : `${base} (copy ${n})`;
    if (!taken.has(candidate.toLowerCase())) return candidate;
    n += 1;
  }
}

/**
 * Validate a scenario name against the other scenarios. Returns an
 * error string, or null when the name is usable. Names are unique per
 * mortgage (the Phase 2 schema's unique constraint) — enforced here
 * with a clear message, never a crash. Comparison is case-insensitive
 * and ignores surrounding whitespace; `selfId` exempts the scenario
 * being renamed from the duplicate check.
 */
export function validateScenarioName(name, existing, selfId = null) {
  const trimmed = typeof name === 'string' ? name.trim() : '';
  if (trimmed.length === 0) return 'Give the scenario a name.';
  if (trimmed.length > MAX_SCENARIO_NAME_LENGTH) {
    return `Scenario names are at most ${MAX_SCENARIO_NAME_LENGTH} characters.`;
  }
  for (const other of existing ?? []) {
    if (other.id === selfId) continue;
    if (String(other.name ?? '').trim().toLowerCase() === trimmed.toLowerCase()) {
      return `A scenario named "${trimmed}" already exists — pick a different name.`;
    }
  }
  return null;
}

/**
 * Validate one scenario's numbers. Returns an error string, or null
 * when the scenario is usable. Pure — safe to unit test. A scenario
 * that fails here is shown as invalid in the table; it never reaches
 * the engine, so it can never blank the page.
 */
export function validateScenario(scn) {
  if (!scn || typeof scn !== 'object') return 'Scenario is missing.';
  const price = Number(scn.price);
  if (!Number.isFinite(price) || price <= 0) return 'Home price must be more than $0.';
  const down = Number(scn.down);
  if (!Number.isFinite(down) || down < 0) return 'Down payment must be $0 or more.';
  if (down > price) return 'Down payment cannot be greater than the home price.';
  if (price - down <= 0) return 'Loan amount must be more than $0.';
  const rate = Number(scn.rate);
  if (!Number.isFinite(rate) || rate < 0 || rate > 25) return 'Rate must be between 0% and 25%.';
  const term = Number(scn.term);
  if (!Number.isInteger(term) || term < 1 || term > 40) return 'Term must be a whole number of years from 1 to 40.';
  for (const key of ['tax', 'insurance', 'pmi']) {
    const v = Number(scn[key]);
    if (!Number.isFinite(v) || v < 0) return `${key === 'tax' ? 'Property tax' : key === 'insurance' ? 'Insurance' : 'PMI'} must be $0 or more.`;
  }
  const ap = Number(scn.appreciationRate);
  if (!Number.isFinite(ap) || ap < -10 || ap > 20) return 'Appreciation must be between -10% and 20%.';
  if (scn.appreciationPerYear) {
    for (const [year, r] of Object.entries(scn.appreciationPerYear)) {
      const y = Number(year);
      const rate = Number(r);
      if (!Number.isInteger(y) || y < 1 || y > term) {
        return `Appreciation year ${year} is outside the ${term}-year loan.`;
      }
      if (!Number.isFinite(rate) || rate < -10 || rate > 20) {
        return `Appreciation for Year ${year} must be between -10% and 20%.`;
      }
    }
  }
  if (Array.isArray(scn.extraRules)) {
    for (const rule of scn.extraRules) {
      if (!rule || typeof rule !== 'object') return 'Extra-payment plan has an invalid rule.';
      if (rule.kind === 'per-year') {
        const y = Number(rule.year);
        if (!Number.isInteger(y) || y < 1 || y > term) {
          return `Extra-payment year ${rule.year} is outside the ${term}-year loan.`;
        }
      }
    }
  }
  return null;
}

/** Does PMI apply to this scenario (down payment under 20% of its price)? */
export function scenarioPmiApplies(scn) {
  return Number(scn.price) > 0 && (Number(scn.down) / Number(scn.price)) * 100 < 20;
}

/**
 * UI scenario -> engine buildSchedule input (cents). startDate is the
 * base loan's start date — scenarios are copies of the same loan, not
 * new loans on new dates.
 */
export function scenarioToEngineInput(scn, startDate) {
  const priceCents = dollarsToCents(Number(scn.price));
  const downCents = dollarsToCents(Number(scn.down));
  return {
    principalCents: Math.max(0, priceCents - downCents),
    annualRatePct: Number(scn.rate),
    termYears: Number(scn.term),
    taxAnnualCents: dollarsToCents(Number(scn.tax)),
    insuranceAnnualCents: dollarsToCents(Number(scn.insurance)),
    pmiMonthlyCents: scenarioPmiApplies(scn) ? dollarsToCents(Number(scn.pmi)) : 0,
    homePriceCents: priceCents,
    startDate,
  };
}

/** UI scenario -> engine extra rules (cents/months), for scenarioComparison. */
export function scenarioToEngineRules(scn, startDate) {
  return uiRulesToEngineRules(scn.extraRules ?? [], startDate);
}

/**
 * UI scenario -> scenarios-table DB row (overrides jsonb). Money in
 * cents, rates as numeric percent, extra rules in engine shape, the
 * appreciation assumption as appreciation_rules jsonb (same shape as
 * home_value_assumptions).
 */
export function scenarioToDbRow(mortgageId, scn, startDate) {
  return {
    mortgage_id: mortgageId,
    name: String(scn.name ?? '').trim(),
    overrides: {
      purchase_price_cents: dollarsToCents(Number(scn.price)),
      down_payment_cents: dollarsToCents(Number(scn.down)),
      annual_rate: Number(scn.rate),
      term_years: Number(scn.term),
      annual_tax_cents: dollarsToCents(Number(scn.tax)),
      annual_insurance_cents: dollarsToCents(Number(scn.insurance)),
      monthly_pmi_cents: scenarioPmiApplies(scn) ? dollarsToCents(Number(scn.pmi)) : 0,
      extra_payment_rules: scenarioToEngineRules(scn, startDate),
      appreciation_rules: appreciationToDbRules({
        rate: scn.appreciationRate ?? DEFAULT_APPRECIATION_RATE,
        perYear: scn.appreciationPerYear ?? {},
      }),
    },
  };
}

/**
 * scenarios-table DB row -> UI scenario. A lump sum's date becomes the
 * 1st of its payment month (the engine models extras at month
 * granularity, so the day is not stored). Corrupt overrides fall back
 * to the given defaults for the missing pieces, never throw.
 */
export function dbRowToScenario(row, startDate, defaults = null) {
  if (!row || typeof row !== 'object') throw new Error('dbRowToScenario: no scenario row');
  const o = (row.overrides && typeof row.overrides === 'object') ? row.overrides : {};
  const fallback = defaults ?? {};
  const price = o.purchase_price_cents !== undefined && o.purchase_price_cents !== null
    ? centsToDollars(Number(o.purchase_price_cents))
    : fallback.price ?? 425000;
  const down = o.down_payment_cents !== undefined && o.down_payment_cents !== null
    ? centsToDollars(Number(o.down_payment_cents))
    : fallback.down ?? 85000;
  const appreciation = dbRulesToAppreciation(o.appreciation_rules);
  return {
    id: row.id ?? nextId(),
    name: typeof row.name === 'string' ? row.name : 'Scenario',
    price,
    down,
    rate: Number(o.annual_rate ?? fallback.rate ?? 6.625),
    term: Number(o.term_years ?? fallback.term ?? 30),
    tax: o.annual_tax_cents !== undefined && o.annual_tax_cents !== null
      ? centsToDollars(Number(o.annual_tax_cents))
      : fallback.tax ?? 5100,
    insurance: o.annual_insurance_cents !== undefined && o.annual_insurance_cents !== null
      ? centsToDollars(Number(o.annual_insurance_cents))
      : fallback.insurance ?? 1800,
    pmi: o.monthly_pmi_cents !== undefined && o.monthly_pmi_cents !== null
      ? centsToDollars(Number(o.monthly_pmi_cents))
      : fallback.pmi ?? 112,
    extraRules: engineRulesToUiRules(
      Array.isArray(o.extra_payment_rules) ? o.extra_payment_rules : [],
      startDate,
    ),
    appreciationRate: appreciation.rate,
    appreciationPerYear: appreciation.perYear,
  };
}

/**
 * Sanitize a stored scenarios array (guest localStorage): keep only
 * usable entries, coerce numbers, drop anything invalid, dedupe names
 * case-insensitively (first wins), cap the count. Never throws — a
 * corrupt entry falls back to no scenarios.
 */
export function sanitizeScenarios(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  const seenNames = new Set();
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const name = typeof entry.name === 'string' ? entry.name.trim() : '';
    if (name.length === 0 || name.length > MAX_SCENARIO_NAME_LENGTH) continue;
    if (seenNames.has(name.toLowerCase())) continue;
    const candidate = {
      id: typeof entry.id === 'string' && entry.id.length > 0 ? entry.id : nextId(),
      name,
      price: Number(entry.price),
      down: Number(entry.down),
      rate: Number(entry.rate),
      term: Number(entry.term),
      tax: Number(entry.tax),
      insurance: Number(entry.insurance),
      pmi: Number(entry.pmi),
      extraRules: sanitizeUiRules(entry.extraRules),
      appreciationRate: sanitizeAppreciationRate(entry.appreciationRate),
      appreciationPerYear: sanitizeAppreciationPerYear(entry.appreciationPerYear),
    };
    if (validateScenario(candidate) !== null) continue;
    seenNames.add(name.toLowerCase());
    out.push(candidate);
    if (out.length >= MAX_SCENARIOS) break;
  }
  return out;
}

/** Short label for a scenario in lists, e.g. "$425,000 · 6.63% · 30 yr · $200/mo extra". */
export function describeScenario(scn) {
  const price = `$${Math.round(Number(scn.price) || 0).toLocaleString('en-US')}`;
  const rate = `${Number(scn.rate).toFixed(2)}%`;
  const term = `${Number(scn.term)} yr`;
  const plan = describePlan(scn.extraRules ?? []);
  const extra = plan === 'No extra payments' ? 'no extra payments' : plan;
  return `${price} · ${rate} · ${term} · ${extra}`;
}

// ---------------------------------------------------------------------------
// Preset comparisons. Each preset builds scenarios from the current loan;
// the caller appends them (skipping names that already exist) and the
// comparison table does the rest. Presets never touch the base inputs.
// ---------------------------------------------------------------------------

export const PRESETS = [
  { id: 'term', label: '15 vs 30 years', hint: 'Same loan, two terms' },
  { id: 'rates', label: 'Different rates', hint: 'Rate 1 point lower and 1 point higher' },
  { id: 'down', label: 'Different down payments', hint: '10% down vs 30% down' },
  { id: 'prices', label: 'Different prices', hint: 'Price 10% lower and 10% higher' },
  // Refinance is NOT a preset: the Refinance tab arrives in Phase 7.
  // It is rendered as a disabled "Coming with Phase 7" card, never as
  // a button that looks functional but does nothing.
  { id: 'refinance', label: 'Refinance', hint: 'Coming with Phase 7', comingSoon: true },
];

/**
 * Build the scenarios for a preset, as UI scenarios (with ids) copied
 * from the current inputs. Returns [] for the refinance pseudo-preset
 * (it has no scenarios until Phase 7) and for unknown ids.
 */
export function buildPresetScenarios(presetId, inputs) {
  const base = (name, patch) => {
    const scn = makeScenarioFromInputs(name, inputs);
    return { ...scn, ...patch };
  };
  if (presetId === 'term') {
    return [
      base('15-year fixed', { term: 15 }),
      base('30-year fixed', { term: 30 }),
    ];
  }
  if (presetId === 'rates') {
    const lower = Math.max(0, Math.round((Number(inputs.rate) - 1) * 1000) / 1000);
    const higher = Math.round((Number(inputs.rate) + 1) * 1000) / 1000;
    return [
      base(`Rate ${lower.toFixed(2)}%`, { rate: lower }),
      base(`Rate ${higher.toFixed(2)}%`, { rate: higher }),
    ];
  }
  if (presetId === 'down') {
    const price = Number(inputs.price);
    return [
      base('Down 10%', { down: Math.round(price * 0.1) }),
      base('Down 30%', { down: Math.round(price * 0.3) }),
    ];
  }
  if (presetId === 'prices') {
    const price = Number(inputs.price);
    return [
      base(`Price $${Math.round(price * 0.9).toLocaleString('en-US')}`, { price: Math.round(price * 0.9), down: Math.round(Number(inputs.down) * 0.9) }),
      base(`Price $${Math.round(price * 1.1).toLocaleString('en-US')}`, { price: Math.round(price * 1.1), down: Math.round(Number(inputs.down) * 1.1) }),
    ];
  }
  return [];
}
