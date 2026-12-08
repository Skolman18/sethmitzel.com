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

export const dollarsToCents = (dollars) => Math.round((Number.isFinite(dollars) ? dollars : 0) * 100);
export const centsToDollars = (cents) => (Number.isFinite(cents) ? cents : 0) / 100;
