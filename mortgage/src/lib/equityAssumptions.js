// Phase 5 — Home Equity Tracker: appreciation assumptions.
//
// UI shape (kept in App inputs as two keys):
//   appreciationRate: number — the base annual appreciation percent
//     applied to every loan year without its own override. Default 3.
//   appreciationPerYear: { [loanYear: string]: number } — per-year
//     overrides; a year listed here uses its own rate instead of the
//     base rate. Keys are 1-based loan years, unique by construction.
// DB shape (home_value_assumptions.appreciation_rules jsonb, per the
// Phase 2 migration 20261208120000_tables.sql — no new migration
// needed): { default_percent: 3.0, per_year: { "1": 2.0, "2": 4.0 } }.
// Derived data (future values, equity, splits) is never stored — the
// engine recomputes it from these two inputs.
//
// Appreciation is an ASSUMPTION, not a guarantee: the rate may be
// negative (home values can fall). The range clamp (-10%..20%) is a
// UI guard against typos, not a forecast.

export const DEFAULT_APPRECIATION_RATE = 3;
export const APPRECIATION_RATE_MIN = -10;
export const APPRECIATION_RATE_MAX = 20;
export const APPRECIATION_PRESETS = [0, 1, 2, 3, 4];
export const MAX_APPRECIATION_YEAR = 40;

/** Base rate: finite number clamped to [-10, 20]; anything else falls back. */
export function sanitizeAppreciationRate(value, fallback = DEFAULT_APPRECIATION_RATE) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(APPRECIATION_RATE_MAX, Math.max(APPRECIATION_RATE_MIN, n));
}

/**
 * Per-year overrides: keep only integer loan years 1..40 with finite
 * rates (clamped to [-10, 20]). Anything else — wrong shape, bad keys,
 * bad rates — is dropped, never thrown. A corrupt entry falls back to
 * no overrides.
 */
export function sanitizeAppreciationPerYear(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const out = {};
  for (const [key, raw] of Object.entries(value)) {
    const year = Number(key);
    const rate = Number(raw);
    if (!Number.isInteger(year) || year < 1 || year > MAX_APPRECIATION_YEAR) continue;
    if (!Number.isFinite(rate)) continue;
    out[String(year)] = Math.min(APPRECIATION_RATE_MAX, Math.max(APPRECIATION_RATE_MIN, rate));
  }
  return out;
}

/** UI inputs -> DB jsonb (home_value_assumptions.appreciation_rules). */
export function appreciationToDbRules({ rate, perYear }) {
  return {
    default_percent: sanitizeAppreciationRate(rate),
    per_year: sanitizeAppreciationPerYear(perYear),
  };
}

/** DB jsonb -> UI inputs, sanitized; corrupt or missing rules fall back to defaults. */
export function dbRulesToAppreciation(rules) {
  if (!rules || typeof rules !== 'object' || Array.isArray(rules)) {
    return { rate: DEFAULT_APPRECIATION_RATE, perYear: {} };
  }
  return {
    rate: sanitizeAppreciationRate(rules.default_percent, DEFAULT_APPRECIATION_RATE),
    perYear: sanitizeAppreciationPerYear(rules.per_year),
  };
}

/**
 * Plain-language summary of the assumption, e.g. "3% per year" or
 * "3% per year, with Year 1 at 0% and Year 2 at 6%".
 */
export function describeAppreciation({ rate, perYear }) {
  const base = `${rate}% per year`;
  const overrides = Object.entries(sanitizeAppreciationPerYear(perYear)).sort(
    (a, b) => Number(a[0]) - Number(b[0]),
  );
  if (overrides.length === 0) return base;
  const parts = overrides.map(([year, r]) => `Year ${year} at ${r}%`);
  return `${base}, with ${parts.join(', ')}`;
}

/**
 * Validate the per-year table for the UI. Returns the first error
 * string, or null when every row is a usable override. Years must be
 * integers within the loan term; rates must be finite numbers in
 * [-10, 20]. (Duplicate years cannot occur — the map is keyed by year.)
 */
export function validateAppreciationPerYear(perYear, termYears) {
  if (!perYear || typeof perYear !== 'object') return null;
  for (const [key, raw] of Object.entries(perYear)) {
    const year = Number(key);
    if (!Number.isInteger(year) || year < 1 || year > termYears) {
      return `Appreciation year ${key} is outside the ${termYears}-year loan — use a year from 1 to ${termYears}.`;
    }
    const rate = Number(raw);
    if (!Number.isFinite(rate) || rate < APPRECIATION_RATE_MIN || rate > APPRECIATION_RATE_MAX) {
      return `Appreciation for Year ${key} must be between ${APPRECIATION_RATE_MIN}% and ${APPRECIATION_RATE_MAX}%.`;
    }
  }
  return null;
}
