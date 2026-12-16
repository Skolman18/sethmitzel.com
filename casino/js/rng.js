// Fair random numbers for every game. Uses the browser's (or Node's) crypto
// generator with rejection sampling, so every outcome is exactly equally likely.
const cryptoObj = globalThis.crypto;

export function randomInt(n) {
  if (!Number.isInteger(n) || n < 1) throw new Error('randomInt needs a positive integer');
  const limit = Math.floor(0x100000000 / n) * n;
  const buf = new Uint32Array(1);
  for (;;) {
    cryptoObj.getRandomValues(buf);
    if (buf[0] < limit) return buf[0] % n;
  }
}

export function shuffle(arr, rand = randomInt) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = rand(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Small seeded generator for tests and fixed layouts (not used for outcomes).
export function seeded(seed) {
  let s = seed >>> 0;
  const next = () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return (n) => Math.floor(next() * n);
}
