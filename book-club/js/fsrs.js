// FSRS-6 memory model (Free Spaced Repetition Scheduler), the algorithm used by Anki.
// Reference: open-spaced-repetition/ts-fsrs v5.4.2 ("FSRS-6.0", MIT licence) and
// https://github.com/open-spaced-repetition/fsrs4anki/wiki/The-Algorithm
//
// This file is a line-by-line port of the reference `next_state` maths with the published FSRS-6
// default parameters. The same maths runs in the database (bc._fsrs_next in sql/book-club.sql), and
// tests/run-tests.mjs checks all three (this file, the SQL, and ts-fsrs itself) agree.
// What is NOT FSRS — how Book Club turns an answer into a rating, the 10-minute relearn step,
// learning-day boundaries and mastery levels — lives in srs.js and is labelled as Book Club's own design.

export const FSRS_VERSION = 'FSRS-6 (default parameters, ts-fsrs 5.4.2)';
export const W = Object.freeze([
  0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194, 0.001, 1.8722, 0.1666, 0.796,
  1.4835, 0.0614, 0.2629, 1.6483, 0.6014, 1.8729, 0.5425, 0.0912, 0.0658, 0.1542,
]);
export const S_MIN = 0.001, S_MAX = 36500;
export const RATING = { again: 1, hard: 2, good: 3, easy: 4 };

const round8 = x => Math.round(x * 1e8) / 1e8;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export function decayFactor(w = W) {
  const decay = -w[20];
  const factor = round8(Math.exp(Math.log(0.9) / decay) - 1);
  return { decay, factor };
}

// Probability of recall after t days for stability S.
export function retrievability(t, S, w = W) {
  if (!(S > 0)) return 0;
  const { decay, factor } = decayFactor(w);
  return round8(Math.pow(1 + factor * Math.max(0, t) / S, decay));
}

// Days until recall probability falls to `r` — the reference "interval modifier" times S.
export function intervalModifier(r, w = W) {
  if (!(r > 0 && r <= 1)) throw new Error('retention must be in (0, 1]');
  const { decay, factor } = decayFactor(w);
  return round8((Math.pow(r, 1 / decay) - 1) / factor);
}

const initStability = (g, w) => Math.max(w[g - 1], 0.1);
const initDifficulty = (g, w) => round8(w[4] - Math.exp((g - 1) * w[5]) + 1);

function nextDifficulty(d, g, w) {
  const delta = -w[6] * (g - 3);
  const next = d + round8(delta * (10 - d) / 9);
  return clamp(round8(w[7] * initDifficulty(4, w) + (1 - w[7]) * next), 1, 10);
}

function recallStability(d, s, r, g, w) {
  const hard = g === 2 ? w[15] : 1, easy = g === 4 ? w[16] : 1;
  return round8(clamp(s * (1 + Math.exp(w[8]) * (11 - d) * Math.pow(s, -w[9]) * (Math.exp((1 - r) * w[10]) - 1) * hard * easy), S_MIN, S_MAX));
}

function forgetStability(d, s, r, w) {
  return round8(clamp(w[11] * Math.pow(d, -w[12]) * (Math.pow(s + 1, w[13]) - 1) * Math.exp((1 - r) * w[14]), S_MIN, S_MAX));
}

function shortTermStability(s, g, w) {
  const sinc = Math.pow(s, -w[19]) * Math.exp(w[17] * (g - 3 + w[18]));
  return round8(clamp(s * (g >= 2 ? Math.max(sinc, 1) : sinc), S_MIN, S_MAX));
}

// state: { stability, difficulty } (0/0 = never reviewed); t: whole days since last review; g: 1..4
export function nextState(state, t, g, w = W) {
  const d = state?.difficulty || 0, s = state?.stability || 0;
  if (!Number.isFinite(t) || t < 0) throw new Error(`invalid elapsed days ${t}`);
  if (![1, 2, 3, 4].includes(g)) throw new Error(`invalid rating ${g}`);
  if (d === 0 && s === 0) return { difficulty: clamp(initDifficulty(g, w), 1, 10), stability: initStability(g, w) };
  if (d < 1 || s < S_MIN) throw new Error('invalid memory state');
  const r = retrievability(t, s, w);
  let ns;
  if (t === 0) ns = shortTermStability(s, g, w);
  else if (g === 1) ns = clamp(round8(s / Math.exp(w[17] * w[18])), S_MIN, forgetStability(d, s, r, w));
  else ns = recallStability(d, s, r, g, w);
  return { difficulty: nextDifficulty(d, g, w), stability: ns };
}
