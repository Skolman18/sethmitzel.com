export function clampNumber(value, min = 0, max = Number.MAX_SAFE_INTEGER) {
  const n = Number.isFinite(value) ? value : 0;
  return Math.min(max, Math.max(min, n));
}

export function formatMoney(value, fractionDigits = 0) {
  const n = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(n);
}

export function formatMoneyCents(cents, fractionDigits = 0) {
  return formatMoney((Number.isFinite(cents) ? cents : 0) / 100, fractionDigits);
}

export function formatCompactMoney(value) {
  const n = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(n);
}

export function formatRate(value) {
  const n = Number.isFinite(value) ? value : 0;
  return `${n.toFixed(2)}%`;
}

// '2026-12-01' -> 'Dec 2026' (month label for schedule rows).
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function formatMonthLabel(iso) {
  if (typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  return `${MONTH_SHORT[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;
}

export const dollarsToCents = (dollars) => Math.round((Number.isFinite(dollars) ? dollars : 0) * 100);
export const centsToDollars = (cents) => (Number.isFinite(cents) ? cents : 0) / 100;
