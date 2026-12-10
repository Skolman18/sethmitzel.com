// node book-club/tests/run-tests.mjs
import assert from 'node:assert/strict';
import * as S from '../js/srs.js';
import * as G from '../js/grade.js';

let n = 0, fail = 0;
const t = (name, fn) => { n++; try { fn(); console.log('  ok  ' + name); } catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + e.message); } };
const D = S.DAY, T0 = Date.parse('2026-12-10T15:00:00Z');
const days = (m, now) => (Date.parse(m.due_at) - now) / D;

console.log('Spaced repetition');
t('recall is 90% at t = stability', () => assert.ok(Math.abs(S.recall(10, 10) - 0.9) < 1e-9));
t('interval at 90% target equals stability', () => assert.ok(Math.abs(S.intervalFor(10, 0.9) - 10) < 1e-9));
t('higher target retention means shorter interval', () => assert.ok(S.intervalFor(10, 0.95) < S.intervalFor(10, 0.85)));
t('grades from score/confidence/hint', () => {
  assert.equal(S.gradeOf(0.2, 3), 'again'); assert.equal(S.gradeOf(0.6, 2), 'hard');
  assert.equal(S.gradeOf(1, 2, true), 'hard'); assert.equal(S.gradeOf(0.85, 2), 'good'); assert.equal(S.gradeOf(1, 3), 'easy');
});
t('a miss brings it back in the same session', () => {
  const r = S.review(S.newMemory('c', T0), { score: 0, now: T0 });
  assert.ok(days(r.memory, T0) < 0.01); assert.equal(r.memory.lapses, 1);
});
t('first correct answer → back in a few days', () => {
  const r = S.review(S.newMemory('c', T0), { score: 0.9, now: T0 });
  assert.ok(days(r.memory, T0) >= 1 && days(r.memory, T0) <= 4, days(r.memory, T0));
});
t('consistent success stretches intervals (day → week → weeks → months)', () => {
  let m = S.newMemory('c', T0), now = T0; const iv = [];
  for (let i = 0; i < 6; i++) { const r = S.review(m, { score: 1, confidence: 2, now }); m = r.memory; iv.push(r.interval); now = Date.parse(m.due_at); }
  for (let i = 1; i < iv.length; i++) assert.ok(iv[i] > iv[i - 1], iv.join(', '));
  assert.ok(iv[2] >= 7 && iv[5] >= 30, iv.map(x => x.toFixed(1)).join(', '));
});
t('a miss after a long streak shrinks stability and resets streak', () => {
  let m = S.newMemory('c', T0), now = T0;
  for (let i = 0; i < 4; i++) { m = S.review(m, { score: 1, now }).memory; now = Date.parse(m.due_at); }
  const before = m.stability; const r = S.review(m, { score: 0.1, now });
  assert.ok(r.memory.stability < before * 0.5); assert.equal(r.memory.streak, 0);
});
t('confident-but-wrong raises difficulty more than unsure-and-wrong', () => {
  const m = { ...S.newMemory('c', T0), stability: 5, last_review: new Date(T0 - 5 * D).toISOString() };
  const a = S.review(m, { score: 0, confidence: 3, now: T0 }).memory.difficulty;
  const b = S.review(m, { score: 0, confidence: 1, now: T0 }).memory.difficulty;
  assert.ok(a > b);
});
t('struggling concepts come back sooner than easy ones', () => {
  const m = { ...S.newMemory('c', T0), stability: 5, difficulty: 5, reps: 2, last_review: new Date(T0 - 5 * D).toISOString() };
  const hard = S.review(m, { score: 0.6, now: T0 }).interval, good = S.review(m, { score: 0.9, now: T0 }).interval;
  assert.ok(hard < good);
});
t('reviewing later (more forgetting) builds more stability — the spacing effect', () => {
  const m = { ...S.newMemory('c', T0), stability: 5, reps: 2 };
  const early = S.review({ ...m, last_review: new Date(T0 - 1 * D).toISOString() }, { score: 0.9, now: T0 }).memory.stability;
  const late = S.review({ ...m, last_review: new Date(T0 - 8 * D).toISOString() }, { score: 0.9, now: T0 }).memory.stability;
  assert.ok(late > early);
});
t('input memory object is not mutated', () => {
  const m = S.newMemory('c', T0); const copy = JSON.stringify(m); S.review(m, { score: 1, now: T0 }); assert.equal(JSON.stringify(m), copy);
});

console.log('Mastery levels');
const at = d => new Date(T0 + d * D).toISOString();
t('no memory → not encountered', () => assert.equal(S.mastery(null).level, 1));
t('read it but no recall → introduced (no mastery for reading)', () => assert.equal(S.mastery(S.newMemory('c', T0), [], T0).level, 2));
t('one easy correct answer is only "Learning"', () => {
  const m = { ...S.newMemory('c', T0), stability: 6, last_review: at(0) };
  assert.equal(S.mastery(m, [{ at: at(0), score: 1 }], T0).level, 3);
});
t('repeated success over days and weeks → retained, not mastered without explain+apply', () => {
  const m = { ...S.newMemory('c', T0), stability: 60, last_review: at(40) };
  const h = [0, 2, 9, 40].map(d => ({ at: at(d), score: 1 }));
  const r = S.mastery(m, h, T0 + 41 * D);
  assert.equal(r.level, 6, r.reasons.join(' | '));
});
t('explained + applied → level 7', () => {
  const m = { ...S.newMemory('c', T0), stability: 60, last_review: at(40), explained_ok: true, applied_ok: true };
  const h = [0, 2, 9, 40].map(d => ({ at: at(d), score: 1 }));
  assert.equal(S.mastery(m, h, T0 + 41 * D).level, 7);
});
t('knowledge decay: long unreviewed drops to a check', () => {
  const m = { ...S.newMemory('c', T0), stability: 8, last_review: at(9) };
  const h = [0, 2, 9].map(d => ({ at: at(d), score: 1 }));
  assert.ok(S.mastery(m, h, T0 + 10 * D).level >= 4);
  assert.equal(S.mastery(m, h, T0 + 200 * D).level, 3);
});
t('confident wrong latest answer is never mastered', () => {
  const m = { ...S.newMemory('c', T0), stability: 30, last_review: at(30) };
  const h = [0, 2, 9, 29].map(d => ({ at: at(d), score: 1 })).concat([{ at: at(30), score: 0, confidence: 3 }]);
  assert.ok(S.mastery(m, h, T0 + 30 * D).level <= 3);
});
t('reasons explain the level', () => assert.ok(S.mastery({ ...S.newMemory('c', T0), stability: 3, last_review: at(0) }, [{ at: at(0), score: 1 }], T0).reasons.length >= 2));

console.log('Calibration and sessions');
t('calibration quadrants', () => {
  const q = S.calibration([{ score: 1, confidence: 3 }, { score: 0, confidence: 3 }, { score: 1, confidence: 1 }, { score: 0.2, confidence: 2 }]);
  assert.deepEqual(q, { sureRight: 1, unsureRight: 1, sureWrong: 1, unsureWrong: 1 });
});
t('session picks only due cards, weakest first, interleaved by group', () => {
  const mk = (id, g, due, S_, last) => ({ id, group: g, memory: { due_at: at(due), stability: S_, last_review: at(last) } });
  const s = S.buildSession([mk('a', 'x', -1, 2, -5), mk('b', 'x', -1, 20, -5), mk('c', 'y', -1, 10, -5), mk('d', 'y', 5, 3, -1)], { now: T0 });
  assert.deepEqual(s.map(c => c.id), ['a', 'c', 'b']);
});

console.log('Answer checking');
t('fill-in-the-blank tolerates case, articles and small typos', () => {
  assert.equal(G.checkBlank('The Frankfurt Scool', 'Frankfurt School'), 1);
  assert.equal(G.checkBlank('frankfurt', 'Frankfurt School'), 0);
});
t('numbers must match exactly; alternatives allowed', () => {
  assert.equal(G.checkBlank('2.1', '2.1|two point one'), 1); assert.equal(G.checkBlank('2.2', '2.1'), 0);
  assert.equal(G.checkBlank('two point one', '2.1|two point one'), 1);
});
t('true/false and multiple choice', () => {
  assert.equal(G.checkTF('False', 'false'), 1); assert.equal(G.checkTF('yes', 'false'), 0);
  assert.equal(G.checkChoice('  Gramsci ', 'gramsci'), 1);
});
t('rubric scoring with partial credit and weights', () => {
  const rub = [{ point: 'a', weight: 2 }, { point: 'b', weight: 1 }, { point: 'c', weight: 1 }];
  assert.equal(G.rubricScore(rub, { 0: 'full', 1: 'partial' }), 0.63);
  assert.equal(G.rubricScore(rub, { 0: 'full', 1: 'full', 2: 'full' }), 1);
  assert.equal(G.rubricScore(['x', 'y'], { 1: 'full' }), 0.5);
});
t('empty answers score zero', () => { assert.equal(G.checkBlank('', 'x'), 0); assert.equal(G.rubricScore([], {}), 0); });

console.log(`\n${n - fail}/${n} passed`);
process.exit(fail ? 1 : 0);
