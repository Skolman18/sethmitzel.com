// Single-zero roulette rules: wheel, bet types, payouts. No DOM here.
import { randomInt } from '../js/rng.js';

export const WHEEL = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
export const REDS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
export const color = (n) => (n === 0 ? 'green' : REDS.has(n) ? 'red' : 'black');

export const CHIPS = [1, 5, 25, 100, 500, 1000];
export const SPOT_MAX = 5000;     // most on any one spot
export const TABLE_MAX = 50000;   // most on the table per spin

const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const isNum = (n) => Number.isInteger(n) && n >= 0 && n <= 36;

// A bet is a key string. Returns the numbers it covers, or null if the key isn't a real bet.
export function covers(key) {
  const [t, a] = key.split(':');
  const n = Number(a);
  switch (t) {
    case 'n': return isNum(n) && String(n) === a ? [n] : null;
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
      const p = a.split('-').map(Number);
      if (p.length !== 2 || !p.every(isNum) || p[0] >= p[1]) return null;
      const [x, y] = p;
      if (x === 0) return y <= 3 ? [0, y] : null;
      if (y - x === 3) return [x, y];
      if (y - x === 1 && x % 3 !== 0) return [x, y];
      return null;
    }
    case 'tr': return a === '0-1-2' ? [0, 1, 2] : a === '0-2-3' ? [0, 2, 3] : null;
    case 'f': return a === '0-1-2-3' ? [0, 1, 2, 3] : null;
    default: return null;
  }
}

// Payout odds "to 1" for a bet covering k numbers: 35, 17, 11, 8, 5, 2, 1.
export const oddsFor = (key) => { const c = covers(key); return c ? 36 / c.length - 1 : 0; };

export function label(key) {
  const [t, a] = key.split(':');
  const names = { red: 'Red', black: 'Black', odd: 'Odd', even: 'Even', low: '1 to 18', high: '19 to 36' };
  if (names[t]) return names[t];
  if (t === 'n') return `Straight ${a}`;
  if (t === 'd') return ['1st', '2nd', '3rd'][a - 1] + ' dozen';
  if (t === 'col') return ['1st', '2nd', '3rd'][a - 1] + ' column';
  const c = covers(key);
  const word = { s: 'Split', st: 'Street', l: 'Six line', c: 'Corner', tr: 'Trio', f: 'First four' }[t];
  return `${word} ${c.join('-')}`;
}

export const spin = (rand = randomInt) => WHEEL[rand(37)];

// bets: { key: amount }. Returns total returned (stakes + winnings) and the winning keys.
export function settle(bets, n) {
  let returned = 0, staked = 0;
  const winners = [];
  for (const [key, amt] of Object.entries(bets)) {
    const c = covers(key);
    if (!c || !Number.isSafeInteger(amt) || amt <= 0) throw new Error('bad bet ' + key);
    staked += amt;
    if (c.includes(n)) { returned += amt * (oddsFor(key) + 1); winners.push(key); }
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
