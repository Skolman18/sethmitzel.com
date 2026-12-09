// Guest local persistence — the plan's Persistence design, guest tier.
//
// A guest (not signed in) can use the whole calculator, and their inputs
// persist in ONE versioned localStorage key on their own device. Nothing
// leaves the browser; nothing is sent to any server. This is the guest
// tier, not the architecture: signed-in users' data lives in Supabase
// (Phase 2 tables), and derived data is recomputed by the engine, never
// stored.
//
// Gated by the caller: App.jsx only calls these when AUTH_ENABLED is true.
// When AUTH_ENABLED is false (no project configured yet), guest state is
// not saved at all and the app behaves exactly as Phase 1.
//
// Shape stored under GUEST_STORAGE_KEY:
//   { version: 1, savedAt: <ISO string>, inputs: { price, down, rate, ... } }
// Only the calculator input keys are kept; anything else in the stored
// object is dropped on load, and any value that fails validation falls
// back to the matching default so a corrupt or hand-edited entry can never
// break the calculator.

import { GUEST_STORAGE_KEY } from './authConfig.js';
import { sanitizeUiRules } from './extraPlan.js';
import { sanitizeAppreciationPerYear } from './equityAssumptions.js';
import { sanitizeScenarios } from './scenarios.js';
import { sanitizeRefinance, sanitizeAffordability, sanitizeTools } from './toolInputs.js';

import { sanitizePaymentRecords } from './paymentRecords.js';

// The calculator input keys, with the validation each one gets on load.
// Ranges mirror the UI clamps in App.jsx (rate 0–25, ARM cap follows the
// initial rate, term 1–40 integer years — Phase 3 added 10/20/25-year and
// custom terms to the Phase 1 15/30 select).
const INPUT_SPEC = {
  price: { kind: 'number', min: 0 },
  down: { kind: 'number', min: 0 },
  rate: { kind: 'number', min: 0, max: 25 },
  term: { kind: 'number', min: 1, max: 40, integer: true },
  tax: { kind: 'number', min: 0 },
  insurance: { kind: 'number', min: 0 },
  pmi: { kind: 'number', min: 0 },
  extra: { kind: 'number', min: 0 },
  armEnabled: { kind: 'boolean' },
  armRate: { kind: 'number', min: 0, max: 25 },
  armFixed: { kind: 'enum', values: [3, 5, 7, 10] },
  armInterval: { kind: 'enum', values: [6, 12] },
  armChange: { kind: 'number', min: -10, max: 10 },
  armCap: { kind: 'number', min: 0, max: 30 },
  // Phase 3 — loan dates + manual current home value. Dates are ISO
  // 'YYYY-MM-DD' strings; anything else falls back to the default.
  startDate: { kind: 'date' },
  firstPaymentDate: { kind: 'date' },
  homeValue: { kind: 'number', min: 0 },
  // Phase 4 — the Extra Payment Planner rule set (UI rules, dollars +
  // ISO dates; see extraPlan.js). Sanitized as a whole, never per-key:
  // a corrupt entry falls back to no extra payments, never to a
  // half-loaded plan.
  extraRules: { kind: 'rules' },
  // Phase 5 — the Equity Tracker appreciation assumption (base rate +
  // per-year overrides; see equityAssumptions.js). The rate is clamped
  // to [-10, 20]; the per-year map is sanitized as a whole.
  appreciationRate: { kind: 'number', min: -10, max: 20 },
  appreciationPerYear: { kind: 'equityPerYear' },
  // Phase 6 — named scenario copies (see scenarios.js). Sanitized as a
  // whole; a corrupt entry falls back to no scenarios.
  scenarios: { kind: 'scenarios' },
  // Phase 7 — Refinance & Tools inputs (see toolInputs.js). Sanitized
  // as a whole, like the rule set and the scenarios; a corrupt entry
  // falls back to the tool defaults, never to a half-loaded state.
  refinance: { kind: 'refinance' },
  affordability: { kind: 'affordability' },
  tools: { kind: 'tools' },
  // Phase 8 — actual payment records (see paymentRecords.js).
  // Sanitized as a whole; a corrupt entry is dropped, never
  // half-loaded, and a corrupt list falls back to no records.
  payments: { kind: 'payments' },
};

function isValidISODate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const month = Number(value.slice(5, 7));
  const day = Number(value.slice(8, 10));
  return month >= 1 && month <= 12 && day >= 1 && day <= 31;
}

function sanitizeValue(key, value, fallback) {
  const spec = INPUT_SPEC[key];
  if (!spec) return fallback;
  if (spec.kind === 'rules') return sanitizeUiRules(value);
  if (spec.kind === 'payments') return sanitizePaymentRecords(value);
  if (spec.kind === 'scenarios') return sanitizeScenarios(value);
  if (spec.kind === 'equityPerYear') return sanitizeAppreciationPerYear(value);
  if (spec.kind === 'refinance') return sanitizeRefinance(value);
  if (spec.kind === 'affordability') return sanitizeAffordability(value);
  if (spec.kind === 'tools') return sanitizeTools(value);
  if (spec.kind === 'boolean') return typeof value === 'boolean' ? value : fallback;
  if (spec.kind === 'enum') return spec.values.includes(value) ? value : fallback;
  if (spec.kind === 'date') return isValidISODate(value) ? value : fallback;
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  if (spec.integer && !Number.isInteger(n)) return fallback;
  if (spec.min !== undefined && n < spec.min) return spec.min;
  if (spec.max !== undefined && n > spec.max) return spec.max;
  return n;
}

// Keep only known keys, validate each value, fall back to `defaults`
// for anything missing or invalid. Pure — safe to unit test.
export function sanitizeGuestInputs(raw, defaults) {
  if (!raw || typeof raw !== 'object') return { ...defaults };
  const out = {};
  for (const key of Object.keys(INPUT_SPEC)) {
    out[key] = sanitizeValue(key, raw[key], defaults[key]);
  }
  return out;
}

export function saveGuestInputs(storage, inputs) {
  try {
    storage.setItem(
      GUEST_STORAGE_KEY,
      JSON.stringify({ version: 1, savedAt: new Date().toISOString(), inputs }),
    );
  } catch {
    // Storage full / unavailable (private mode, quota): guest state is
    // best-effort. The calculator keeps working; nothing is lost that
    // the user cannot re-enter. Never throw from a save.
  }
}

// Phase 7 — signed-in users keep their tool inputs locally too: no
// Phase 2 table fits throwaway tool inputs, so the account save never
// writes them, and the guest save effect skips signed-in users (it
// would overwrite the pre-sign-in guest state the import offer reads).
// This merge-write updates ONLY the tool keys of an EXISTING guest
// entry, so it can never create a tools-only entry — a tools-only entry
// would make the import offer appear for a user who never had guest
// state. When no entry exists, signed-in tool inputs live in memory
// for the session. Never throws.
export function saveToolInputs(storage, toolInputs) {
  try {
    const raw = storage.getItem(GUEST_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.version !== 1 || typeof parsed.inputs !== 'object' || parsed.inputs === null) return;
    storage.setItem(
      GUEST_STORAGE_KEY,
      JSON.stringify({
        version: 1,
        savedAt: new Date().toISOString(),
        inputs: { ...parsed.inputs, ...toolInputs },
      }),
    );
  } catch {
    // Best-effort, same as saveGuestInputs.
  }
}

// Returns sanitized inputs, or null when there is nothing saved (or the
// saved entry is unusable — wrong version, bad JSON, wrong shape).
export function loadGuestInputs(storage, defaults) {
  let parsed = null;
  try {
    const raw = storage.getItem(GUEST_STORAGE_KEY);
    if (!raw) return null;
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!parsed || parsed.version !== 1 || typeof parsed.inputs !== 'object' || parsed.inputs === null) {
    return null;
  }
  return sanitizeGuestInputs(parsed.inputs, defaults);
}

export function hasGuestInputs(storage) {
  try {
    const raw = storage.getItem(GUEST_STORAGE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    return Boolean(parsed && parsed.version === 1 && parsed.inputs && typeof parsed.inputs === 'object');
  } catch {
    return false;
  }
}

export function clearGuestInputs(storage) {
  try {
    storage.removeItem(GUEST_STORAGE_KEY);
  } catch {
    // Best-effort, same as save.
  }
}
