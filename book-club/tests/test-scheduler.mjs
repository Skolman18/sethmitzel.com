import assert from 'node:assert/strict';
import fs from 'node:fs';
import { describe, test, near } from './harness.mjs';
import * as F from '../js/fsrs.js';
import * as S from '../js/srs.js';

const V = JSON.parse(fs.readFileSync(new URL('./fsrs-vectors.json', import.meta.url)));
const D = S.DAY, T0 = Date.parse('2026-12-10T18:00:00Z');   // noon in Chicago
const CHI = 'America/Chicago';

describe('FSRS-6 matches the reference implementation (ts-fsrs ' + V.source + ')');
test('default parameters identical', () => assert.deepEqual([...F.W], V.w));
test(`all ${V.steps.length} reference state transitions reproduced`, () => {
  for (const [i, v] of V.steps.entries()) {
    const out = F.nextState(v.s || v.d ? { stability: v.s, difficulty: v.d } : null, v.t, v.g);
    try { near(out.stability, v.S, 1e-6); near(out.difficulty, v.D, 1e-6); }
    catch (e) { throw new Error(`step ${i} (s=${v.s}, d=${v.d}, t=${v.t}, g=${v.g}): ${e.message}`); }
    if (v.R != null) near(F.retrievability(v.t, v.s), v.R, 1e-8);
  }
});
test('interval modifier for retention 0.75–0.97', () => { for (const m of V.mods) near(F.intervalModifier(m.r), m.m, 1e-8); });
test('recall is 90% at t = stability', () => near(F.retrievability(12, 12), 0.9, 1e-6));
test('rejects invalid ratings and negative time', () => {
  assert.throws(() => F.nextState(null, 0, 0)); assert.throws(() => F.nextState(null, 0, 5));
  assert.throws(() => F.nextState({ stability: 3, difficulty: 5 }, -1, 3)); assert.throws(() => F.nextState({ stability: 3, difficulty: 5 }, NaN, 3));
  assert.throws(() => F.intervalModifier(0)); assert.throws(() => F.intervalModifier(1.2));
});

describe('Answer → rating (Book Club policy)');
const R = (s, c, h) => S.ratingOf(s, c, h);
test('every score × confidence × hint combination maps as documented', () => {
  const scores = [0, 0.3, 0.49, 0.5, 0.6, 0.79, 0.8, 0.9, 0.95, 1];
  for (const sc of scores) for (const c of [1, 2, 3]) for (const h of [false, true]) {
    const g = R(sc, c, h);
    const want = sc < 0.5 ? 1 : (sc < 0.8 || h) ? 2 : c === 1 ? 2 : (sc >= 0.95 && c === 3) ? 4 : 3;
    assert.equal(g, want, `score ${sc} conf ${c} hint ${h}`);
  }
});
test('confident but wrong is still Again (and never better)', () => assert.equal(R(0.2, 3, false), 1));
test('a correct guess counts as Hard, not Good', () => assert.equal(R(1, 1, false), 2));
test('hinted answers top out at Hard', () => assert.equal(R(1, 3, true), 2));
test('missing/odd confidence treated as "fairly sure"', () => { assert.equal(R(0.9, null), 3); assert.equal(R(0.9, 7), 3); });
test('invalid scores rejected', () => { for (const x of [-0.1, 1.1, NaN, 'x', undefined]) assert.throws(() => R(x, 2)); });

describe('Learning days and time zones');
test('day starts at 4 a.m. local, not midnight UTC', () => {
  const a = Date.parse('2026-12-10T09:30:00Z'), b = Date.parse('2026-12-10T10:30:00Z');   // 3:30 and 4:30 a.m. in Chicago
  assert.equal(S.learningDay(b, CHI) - S.learningDay(a, CHI), 1);
  assert.equal(S.learningDay(a, 'UTC'), S.learningDay(b, 'UTC'));
});
test('11 p.m. and 1 a.m. the same night are the same learning day', () => {
  assert.equal(S.learningDay(Date.parse('2026-12-11T05:00:00Z'), CHI), S.learningDay(Date.parse('2026-12-11T07:00:00Z'), CHI));
});
test('elapsed days across a DST change', () => {
  const before = Date.parse('2027-03-13T18:00:00Z'), after = Date.parse('2027-03-15T17:00:00Z');   // DST starts Mar 14, 2027
  assert.equal(S.elapsedDays(before, after, CHI), 2);
});
test('due date lands on 4:00 a.m. local, n days later', () => {
  const d = S.dueAtDayStart(T0, 3, CHI);
  assert.equal(d.toISOString(), '2026-12-13T10:00:00.000Z');
  const dst = S.dueAtDayStart(Date.parse('2027-03-13T18:00:00Z'), 2, CHI);   // after spring-forward: 4 a.m. CDT = 09:00Z
  assert.equal(dst.toISOString(), '2027-03-15T09:00:00.000Z');
});
test('unknown time zone falls back to UTC instead of crashing', () => assert.equal(S.learningDay(T0, 'Not/AZone'), S.learningDay(T0, 'UTC')));

describe('Scheduling behaviour');
const P = (m, o) => S.preview(m, { tz: CHI, retention: 0.9, ...o });
test('first exposure, correct → at least tomorrow; FSRS initial stability', () => {
  const r = P(null, { score: 0.9, confidence: 2, now: T0 });
  assert.equal(r.rating, 3); near(r.memory.stability, F.W[2]); assert.ok(r.interval >= 1);
});
test('first exposure, wrong → back in 10 minutes, not a lapse', () => {
  const r = P(null, { score: 0, now: T0 });
  assert.equal(Date.parse(r.due) - T0, 10 * 60e3); assert.equal(r.memory.lapses, 0);
});
test('repeated success: intervals keep growing (days → weeks → months)', () => {
  let m = null, now = T0; const iv = [];
  for (let i = 0; i < 7; i++) { const r = P(m, { score: 0.9, confidence: 2, now }); m = r.memory; iv.push(r.interval); now = Date.parse(m.due_at) + 3600e3; }
  for (let i = 1; i < iv.length; i++) assert.ok(iv[i] > iv[i - 1], iv.join(', '));
  assert.ok(iv[6] >= 60, iv.join(', '));
});
test('a lapse after a long streak: back this session, stability drops, lapse counted', () => {
  let m = null, now = T0;
  for (let i = 0; i < 5; i++) { m = P(m, { score: 1, confidence: 2, now }).memory; now = Date.parse(m.due_at) + 3600e3; }
  const r = P(m, { score: 0.1, confidence: 3, now });
  assert.ok(r.memory.stability < m.stability / 2); assert.equal(r.memory.lapses, 1); assert.equal(r.memory.streak, 0);
  assert.equal(Date.parse(r.due) - now, 10 * 60e3);
});
test('hinted correct answer is scheduled sooner than an unhinted one', () => {
  const m = P(null, { score: 0.9, now: T0 }).memory, later = Date.parse(m.due_at) + 3600e3;
  assert.ok(P(m, { score: 1, hinted: true, now: later }).interval < P(m, { score: 1, now: later }).interval);
});
test('confident-but-wrong increases difficulty like any miss', () => {
  const m = P(null, { score: 0.9, now: T0 }).memory, later = Date.parse(m.due_at) + 3600e3;
  assert.ok(P(m, { score: 0, confidence: 3, now: later }).memory.difficulty > m.difficulty);
});
test('long inactivity: recall estimate falls, successful recall then builds more stability', () => {
  const m = P(null, { score: 0.9, now: T0 }).memory;
  const soon = P(m, { score: 0.9, now: T0 + 3 * D }), late = P(m, { score: 0.9, now: T0 + 120 * D });
  assert.ok(late.retrievability < soon.retrievability); assert.ok(late.memory.stability > soon.memory.stability);
});
test('repeated failures keep it in-session and push difficulty toward 10', () => {
  let m = P(null, { score: 0.9, now: T0 }).memory, now = T0 + 2 * D;
  for (let i = 0; i < 6; i++) { const r = P(m, { score: 0, now }); m = r.memory; now += 15 * 60e3; assert.ok(r.interval < 1); }
  assert.ok(m.difficulty > 9);
});
test('well-known concept: intervals capped at MAX_DAYS and never below 1 day on success', () => {
  const m = { ...S.newMemory('c', T0), stability: 30000, difficulty: 1, last_review: new Date(T0 - 365 * D).toISOString() };
  const r = P(m, { score: 1, confidence: 3, now: T0 });
  assert.ok(r.interval <= S.MAX_DAYS && r.interval >= 1);
});
test('retention target: higher target → shorter interval; extreme values clamped', () => {
  const m = P(null, { score: 0.9, now: T0 }).memory, later = Date.parse(m.due_at);
  const lo = S.preview(m, { score: 0.9, now: later, tz: CHI, retention: 0.75 }).interval;
  const hi = S.preview(m, { score: 0.9, now: later, tz: CHI, retention: 0.97 }).interval;
  assert.ok(hi <= lo); assert.equal(S.clampRetention(0.2), 0.75); assert.equal(S.clampRetention(1), 0.97); assert.equal(S.clampRetention('x'), 0.9);
});
test('same-day second review uses FSRS short-term rule (t = 0)', () => {
  const m = P(null, { score: 0.9, now: T0 }).memory;
  const r = P(m, { score: 0.9, now: T0 + 30 * 60e3 });
  assert.equal(r.elapsed, 0); near(r.memory.stability, F.nextState({ stability: m.stability, difficulty: m.difficulty }, 0, 3).stability);
});
test('scheduled due date is consistent with the interval and history', () => {
  const r = P(null, { score: 0.9, now: T0 });
  assert.equal(S.learningDay(r.due, CHI) - S.learningDay(T0, CHI), r.interval);
});
test('input memory object is never mutated', () => { const m = S.newMemory('c', T0); const c = JSON.stringify(m); P(m, { score: 1, now: T0 }); assert.equal(JSON.stringify(m), c); });

describe('Replaying legacy history (migration of existing records)');
test('replaying a review history with FSRS gives the same state as reviewing live', () => {
  const hist = [[T0, 0.9, 2], [T0 + 3 * D, 0.6, 2], [T0 + 4 * D, 1, 3], [T0 + 20 * D, 0.2, 3], [T0 + 20 * D + 900e3, 0.9, 2]];
  let m = null; for (const [at, sc, c] of hist) m = P(m, { score: sc, confidence: c, now: at }).memory;
  // independent replay straight from FSRS + policy
  let st = null, prev = null;
  for (const [at, sc, c] of hist) { const t = prev ? S.elapsedDays(prev, at, CHI) : 0; st = F.nextState(st, t, S.ratingOf(sc, c)); prev = at; }
  near(m.stability, st.stability); near(m.difficulty, st.difficulty); assert.equal(m.lapses, 1); assert.equal(m.reps, 5);
});

describe('Mastery levels');
const at = d => new Date(T0 + d * D).toISOString();
const mem = (o = {}) => ({ ...S.newMemory('c', T0), ...o });
test('no memory → Not encountered', () => assert.equal(S.mastery(null).level, 1));
test('introduced only → level 2, with a next step', () => { const r = S.mastery(mem(), [], T0); assert.equal(r.level, 2); assert.ok(r.next); });
test('right answer minutes after seeing it is not independent evidence', () => {
  const r = S.mastery(mem({ stability: 3, last_review: at(0.01) }), [{ at: at(0.01), score: 1, confidence: 3 }], T0 + 0.02 * D);
  assert.equal(r.level, 3); assert.equal(r.independent, 0); assert.match(r.reasons.join(' '), /right after/);
});
test('hinted successes do not count as independent', () => {
  const h = [1, 3, 9].map(d => ({ at: at(d), score: 1, hinted: true }));
  assert.equal(S.mastery(mem({ stability: 10, last_review: at(9) }), h, T0 + 9.5 * D).independent, 0);
});
test('independent recall on 2 days → Developing', () => {
  const h = [1, 3].map(d => ({ at: at(d), score: 1, confidence: 2 }));
  assert.equal(S.mastery(mem({ stability: 5, last_review: at(3) }), h, T0 + 3.5 * D).level, 4);
});
test('3+ days and a week of stability → Strong', () => {
  const h = [1, 3, 9].map(d => ({ at: at(d), score: 1 }));
  assert.equal(S.mastery(mem({ stability: 12, last_review: at(9) }), h, T0 + 9.5 * D).level, 5);
});
test('delayed recall after 21+ days → Retained, and says how to reach mastery', () => {
  const h = [1, 3, 9, 40].map(d => ({ at: at(d), score: 1 }));
  const r = S.mastery(mem({ stability: 60, last_review: at(40) }), h, T0 + 41 * D);
  assert.equal(r.level, 6); assert.match(r.next, /Teach It Back/);
});
test('explained + applied after retention → level 7', () => {
  const h = [1, 3, 9, 40].map(d => ({ at: at(d), score: 1 })).concat([{ at: at(41), score: 0.9, kind: 'teachback' }, { at: at(42), score: 0.9, kind: 'apply' }]);
  assert.equal(S.mastery(mem({ stability: 70, last_review: at(42) }), h, T0 + 42.5 * D).level, 7);
});
test('decay: unreviewed for a long time drops to a check', () => {
  const h = [1, 3, 9].map(d => ({ at: at(d), score: 1 }));
  assert.equal(S.mastery(mem({ stability: 12, last_review: at(9) }), h, T0 + 300 * D).level, 3);
});
test('confident-but-wrong latest answer caps at Learning', () => {
  const h = [1, 3, 9, 40].map(d => ({ at: at(d), score: 1 })).concat([{ at: at(41), score: 0, confidence: 3 }]);
  assert.equal(S.mastery(mem({ stability: 60, last_review: at(41) }), h, T0 + 41.2 * D).level, 3);
});
test('malformed history rows are ignored, not fatal', () => {
  assert.doesNotThrow(() => S.mastery(mem(), [null, { at: null }, { at: at(1), score: 'x' }], T0));
});

describe('Calibration and session order');
test('calibration quadrants (0.8 = correct threshold)', () => {
  assert.deepEqual(S.calibration([{ score: 1, confidence: 3 }, { score: 0, confidence: 3 }, { score: 0.9, confidence: 1 }, { score: 0.6, confidence: 2 }, { score: 1 }]),
    { sureRight: 1, unsureRight: 1, sureWrong: 1, unsureWrong: 1 });
});
test('only due cards, weakest first, interleaved by group', () => {
  const mk = (id, g, due, s, last) => ({ id, group: g, memory: { due_at: at(due), stability: s, last_review: at(last) } });
  const s = S.buildSession([mk('a', 'x', -1, 2, -5), mk('b', 'x', -1, 20, -5), mk('c', 'y', -1, 10, -5), mk('d', 'y', 5, 3, -1)], { now: T0 });
  assert.deepEqual(s.map(c => c.id), ['a', 'c', 'b']);
});
