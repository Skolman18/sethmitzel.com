// Deterministic math for the simulation.
// Math.sin / cos / atan2 / hypot / pow can give slightly different last digits in
// different browsers (Safari vs Chrome vs the leaderboard server). Over thousands of
// steps those tiny differences snowball, so the game uses these versions instead:
// they only use + - * / and sqrt, which every JavaScript engine computes identically.

const PIO2_HI = 1.5707963267341256;      // pi/2 split in two for exact range reduction
const PIO2_LO = 6.077100506506192e-11;
const PIO2 = 1.5707963267948966;
const PI = 3.141592653589793;

function sinPoly(x) { // |x| <= pi/4
  const z = x * x;
  return x + x * z * (-1 / 6 + z * (1 / 120 + z * (-1 / 5040 + z * (1 / 362880 + z * (-1 / 39916800 + z * (1 / 6227020800 + z * (-1 / 1307674368000)))))));
}
function cosPoly(x) { // |x| <= pi/4
  const z = x * x;
  return 1 + z * (-1 / 2 + z * (1 / 24 + z * (-1 / 720 + z * (1 / 40320 + z * (-1 / 3628800 + z * (1 / 479001600 + z * (-1 / 87178291200)))))));
}
function reduce(x) {
  const k = Math.round(x / PIO2);
  const r = (x - k * PIO2_HI) - k * PIO2_LO;
  return [((k % 4) + 4) % 4, r];
}
export function dsin(x) {
  if (!isFinite(x)) return NaN;
  const [q, r] = reduce(x);
  return q === 0 ? sinPoly(r) : q === 1 ? cosPoly(r) : q === 2 ? -sinPoly(r) : -cosPoly(r);
}
export function dcos(x) {
  if (!isFinite(x)) return NaN;
  const [q, r] = reduce(x);
  return q === 0 ? cosPoly(r) : q === 1 ? -sinPoly(r) : q === 2 ? -cosPoly(r) : sinPoly(r);
}

const SQRT3 = 1.7320508075688772;
const TAN15 = 0.2679491924311227;
function atanSmall(x) { // |x| <= tan(15deg)
  const z = x * x;
  let s = 0;
  for (let n = 25; n >= 3; n -= 2) s = z * ((((n - 1) / 2) % 2 ? -1 : 1) / n + s);
  return x + x * s;
}
export function datan(x) {
  if (x !== x) return NaN;
  let sign = 1;
  if (x < 0) { sign = -1; x = -x; }
  let off = 0, inv = false;
  if (x > 1) { x = 1 / x; inv = true; }
  if (x > TAN15) { x = (x * SQRT3 - 1) / (x + SQRT3); off = PI / 6; }
  let a = off + atanSmall(x);
  if (inv) a = PIO2 - a;
  return sign * a;
}
export function datan2(y, x) {
  if (x !== x || y !== y) return NaN;
  if (x === 0) return y > 0 ? PIO2 : y < 0 ? -PIO2 : (1 / x < 0 ? (1 / y < 0 ? -PI : PI) : y);
  const a = datan(y / x);
  if (x > 0) return a;
  return y < 0 || (y === 0 && 1 / y < 0) ? a - PI : a + PI;
}
export function dhypot(x, y) { return Math.sqrt(x * x + y * y); }
export function dpow(b, n) { // whole-number powers only
  let r = 1; for (let i = 0; i < n; i++) r *= b; return r;
}
