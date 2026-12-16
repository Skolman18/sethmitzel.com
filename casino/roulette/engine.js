// American (double-zero) roulette rules: wheel, bet types, payouts. No DOM here.
// Double zero is stored as the number 37 and shown as "00".
import { randomInt } from '../js/rng.js';

export const DZ = 37;
export const WHEEL = [0, 28, 9, 26, 30, 11, 7, 20, 32, 17, 5, 22, 34, 15, 3, 24, 36, 13, 1, DZ, 27, 10, 25, 29, 12, 8, 19, 31, 18, 6, 21, 33, 16, 4, 23, 35, 14, 2];
export const REDS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
export const color = (n) => (n === 0 || n === DZ ? 'green' : REDS.has(n) ? 'red' : 'black');
export const name = (n) => (n === DZ ? '00' : String(n));

export const CHIPS = [1, 5, 25, 100, 500, 1000];
export const SPOT_MAX = 5000;     // most on any one spot
export const TABLE_MAX = 50000;   // most on the table per spin

const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const isNum = (n) => Number.isInteger(n) && n >= 0 && n <= 36;
// "00" -> 37, "17" -> 17; anything else (e.g. "017") -> NaN
const tok = (t) => (t === '00' ? DZ : /^(0|[1-9]\d?)$/.test(t) && Number(t) <= 36 ? Number(t) : NaN);
const ZERO_SPLITS = ['0-00', '0-1', '00-3'];

// A bet is a key string. Returns the numbers it covers, or null if the key isn't a real bet.
export function covers(key) {
  const [t, a] = key.split(':');
  const n = Number(a);
  switch (t) {
    case 'n': { const x = tok(a); return Number.isNaN(x) ? null : [x]; }
    case 'red': return range(1, 36).filter((x) => REDS.has(x));
    case 'black': return range(1, 36).filter((x) => !REDS.has(x));
    case 'odd': return range(1, 36).filter((x) => x % 2 === 1);
    case 'even': return range(1, 36).filter((x) => x % 2 === 0);
    case 'low': return range(1, 18);
    case 'high': return range(19, 36);
    case 'd': return [1, 2, 3].includes(n) ? range(12 * n - 11, 12 * n) : null;
    case 'col': return [1, 2, 3].includes(n) ? range(1, 36).filter((x) => (x - n) % 3 === 0) : null;
    case 'st': return n >= 1 && n <= 34 && n % 3 === 1 ? [n, n + 1, n + 2] : null;
    case 'l': return n >= 1 && n <= 31 && n % 3 === 1 ? range(n, n + 5) : null;
    case 'c': return n >= 1 && n <= 32 && n % 3 !== 0 ? [n, n + 1, n + 3, n + 4] : null;
    case 's': {
      if (ZERO_SPLITS.includes(a)) return a.split('-').map(tok);
      const p = a.split('-').map(tok);
      if (p.length !== 2 || !p.every(isNum) || p[0] >= p[1] || p[0] === 0) return null;
      const [x, y] = p;
      if (y - x === 3) return [x, y];
      if (y - x === 1 && x % 3 !== 0) return [x, y];
      return null;
    }
    case 'tr': return { '0-1-2': [0, 1, 2], '0-00-2': [0, DZ, 2], '00-2-3': [DZ, 2, 3] }[a] || null;
    case 'f': return a === '0-00-1-2-3' ? [0, DZ, 1, 2, 3] : null; // the five-number bet
    default: return null;
  }
}

// Payout odds "to 1" for a bet covering k numbers: 35, 17, 11, 8, 6 (five-number), 5, 2, 1.
export const oddsFor = (key) => { const c = covers(key); return c ? Math.floor(36 / c.length) - 1 : 0; };

export function label(key) {
  const [t, a] = key.split(':');
  const names = { red: 'Red', black: 'Black', odd: 'Odd', even: 'Even', low: '1 to 18', high: '19 to 36' };
  if (names[t]) return names[t];
  if (t === 'n') return `Straight ${a}`;
  if (t === 'f') return 'Five number 0-00-1-2-3';
  if (t === 'd') return ['1st', '2nd', '3rd'][a - 1] + ' dozen';
  if (t === 'col') return ['1st', '2nd', '3rd'][a - 1] + ' column';
  const c = covers(key);
  const word = { s: 'Split', st: 'Street', l: 'Six line', c: 'Corner', tr: 'Trio' }[t];
  return `${word} ${c.map(name).join('-')}`;
}

export const spin = (rand = randomInt) => WHEEL[rand(WHEEL.length)];

// Lucky numbers: after bets close, pockets can light up. Each tier is drawn on its
// own, so a spin can have 90x numbers, 120x numbers, both, or neither. Each lit
// tier has one or two pockets, never shared with the other tier. A straight-up
// bet on a lit pocket pays that tier's odds instead of 35 to 1.
export const BOOST_TIERS = [
  { odds: 90, chance: 1 / 2 },    // about every other spin
  { odds: 120, chance: 1 / 5 },   // about every fifth spin
];
const NO_BOOST = Object.freeze({ tiers: [], numbers: [] });
const withNumbers = (tiers) => ({ tiers, numbers: tiers.flatMap((t) => t.numbers) });
export function drawBoost(rand = randomInt) {
  const taken = [];
  const tiers = [];
  for (const t of BOOST_TIERS) {
    if (rand(1000) >= t.chance * 1000) continue;
    const count = rand(3) === 0 ? 2 : 1;
    const numbers = [];
    while (numbers.length < count) { const n = WHEEL[rand(WHEEL.length)]; if (!taken.includes(n)) { numbers.push(n); taken.push(n); } }
    tiers.push({ odds: t.odds, numbers });
  }
  return tiers.length ? withNumbers(tiers) : NO_BOOST;
}
// Accept older saved forms: a bare list of 90x numbers, or one { odds, numbers } tier.
export function asBoost(b) {
  if (Array.isArray(b)) return withNumbers([{ odds: 90, numbers: b }]);
  if (b && Array.isArray(b.tiers)) return withNumbers(b.tiers);
  if (b && Array.isArray(b.numbers) && b.odds) return withNumbers([{ odds: b.odds, numbers: b.numbers }]);
  return NO_BOOST;
}
// The lucky odds for one pocket this spin, or 0.
export const luckyOdds = (n, boost = NO_BOOST) => boost.tiers.reduce((m, t) => (t.numbers.includes(n) ? Math.max(m, t.odds) : m), 0);
// Odds for a bet on this spin, counting lucky numbers.
export function oddsOn(key, boost = NO_BOOST) {
  const c = covers(key);
  const lucky = c && c.length === 1 ? luckyOdds(c[0], boost) : 0;
  return lucky || oddsFor(key);
}

// bets: { key: amount }. Returns total returned (stakes + winnings) and the winning keys.
export function settle(bets, n, boost = NO_BOOST) {
  let returned = 0, staked = 0;
  const winners = [];
  for (const [key, amt] of Object.entries(bets)) {
    const c = covers(key);
    if (!c || !Number.isSafeInteger(amt) || amt <= 0) throw new Error('bad bet ' + key);
    staked += amt;
    if (c.includes(n)) { returned += amt * (oddsOn(key, boost) + 1); winners.push(key); }
  }
  return { returned, staked, winners };
}

export function validate(bets) {
  let total = 0;
  for (const [key, amt] of Object.entries(bets)) {
    if (!covers(key)) return `Unknown bet ${key}`;
    if (!Number.isSafeInteger(amt) || amt <= 0) return 'Bets must be whole chips';
    if (amt > SPOT_MAX) return `Most on one spot is ${SPOT_MAX.toLocaleString()}`;
    total += amt;
  }
  if (total > TABLE_MAX) return `Most on the table is ${TABLE_MAX.toLocaleString()}`;
  return null;
}
