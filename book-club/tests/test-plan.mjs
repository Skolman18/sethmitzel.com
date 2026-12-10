import assert from 'node:assert/strict';
import { describe, test } from './harness.mjs';
import { dailyPlan, COST } from '../js/plan.js';
import { DAY } from '../js/srs.js';

const NOW = Date.parse('2026-12-10T18:00:00Z');
const iso = t => new Date(t).toISOString();
const C = (id, extra = {}) => ({ id, name: 'Concept ' + id, in_review: true, group: extra.group || 'g1', group_name: 'Book', qtypes: ['short', 'explain', 'scenario'], ...extra });
const M = (id, { s = 5, lastDaysAgo = 6, dueDaysAgo = 1, first = 20 } = {}) => ({ concept_id: id, stability: s, difficulty: 5, last_review: iso(NOW - lastDaysAgo * DAY), due_at: iso(NOW - dueDaysAgo * DAY), first_seen: iso(NOW - first * DAY) });

describe("Today's plan (plan.js)");
test('empty library → no steps and a no-guilt message', () => {
  const p = dailyPlan({ concepts: [], memory: [], reviews: [], links: [], prefs: {} }, { minutes: 10, now: NOW });
  assert.equal(p.steps.length, 0); assert.match(p.summary, /Nothing is due/);
});
test('never plans more than the time chosen', () => {
  const concepts = Array.from({ length: 40 }, (_, i) => C('c' + i, { group: 'g' + (i % 3) }));
  const memory = concepts.map(c => M(c.id));
  for (const m of [5, 10, 20, 30]) {
    const p = dailyPlan({ concepts, memory, reviews: [], links: [], prefs: {} }, { minutes: m, now: NOW });
    assert.ok(p.steps.reduce((a, s) => a + s.minutes, 0) <= m + 1e-9, `${m} min plan too long`);
    assert.ok(p.waiting > 0, 'leftover reviews are reported as waiting');
    assert.match(p.summary, /can wait/);
  }
});
test('weakest memories first, and every step has a reason', () => {
  const concepts = [C('a'), C('b', { group: 'g2' }), C('c', { group: 'g3' })];
  const memory = [M('a', { s: 30, lastDaysAgo: 3 }), M('b', { s: 1, lastDaysAgo: 10 }), M('c', { s: 5, lastDaysAgo: 5 })];
  const p = dailyPlan({ concepts, memory, reviews: [], links: [], prefs: {} }, { minutes: 5, now: NOW });
  const rec = p.steps.filter(s => s.kind === 'recall');
  assert.equal(rec[0].conceptId, 'b');
  assert.ok(p.steps.every(s => s.reason && s.reason.length > 10));
  assert.match(rec[0].reason, /\d+%/);
});
test('not-yet-due and not-in-review concepts are left out', () => {
  const concepts = [C('a'), C('b', { in_review: false })];
  const memory = [M('a', { dueDaysAgo: -3 }), M('b')];
  const p = dailyPlan({ concepts, memory, reviews: [], links: [], prefs: { new_per_day: 0 } }, { minutes: 10, now: NOW });
  assert.equal(p.steps.filter(s => s.kind === 'recall').length, 0);
});
test('a recent miss is explained as such', () => {
  const concepts = [C('a')], memory = [M('a')];
  const p = dailyPlan({ concepts, memory, reviews: [{ concept_id: 'a', at: iso(NOW - 6 * DAY), score: 0.2 }], links: [], prefs: {} }, { minutes: 5, now: NOW });
  assert.match(p.steps[0].reason, /missed/);
});
test('new concepts respect the daily limit, counting ones already introduced today', () => {
  const concepts = Array.from({ length: 10 }, (_, i) => C('n' + i));
  const memory = [{ concept_id: 'x', stability: 1, difficulty: 5, last_review: null, due_at: iso(NOW + DAY), first_seen: iso(NOW - 3600e3) }];
  const p = dailyPlan({ concepts: [...concepts, C('x')], memory, reviews: [], links: [], prefs: { new_per_day: 3, tz: 'America/Chicago' } }, { minutes: 30, now: NOW });
  assert.equal(p.steps.filter(s => s.kind === 'intro').length, 2);
});
test('concepts without questions are not planned', () => {
  const p = dailyPlan({ concepts: [C('a', { qtypes: [] })], memory: [M('a')], reviews: [], links: [], prefs: {} }, { minutes: 10, now: NOW });
  assert.equal(p.steps.length, 0);
});
test('longer sessions add a deeper activity; short ones stay short', () => {
  const concepts = [C('a'), C('b', { group: 'g2' })];
  const memory = [M('a', { dueDaysAgo: -5 }), M('b', { dueDaysAgo: -5 })];
  const reviews = ['a', 'b'].flatMap(id => [1, 3, 9].map(d => ({ concept_id: id, at: iso(NOW - d * DAY), score: 1 })));
  const short = dailyPlan({ concepts, memory, reviews, links: [], prefs: {} }, { minutes: 5, now: NOW });
  const long = dailyPlan({ concepts, memory, reviews, links: [], prefs: {} }, { minutes: 20, now: NOW });
  assert.ok(!short.steps.some(s => ['teach', 'apply'].includes(s.kind)));
  assert.ok(long.steps.some(s => ['teach', 'explain', 'apply'].includes(s.kind)));
});
test('suggested links are counted for review, rejected ones are not', () => {
  const concepts = [C('a'), C('b')];
  const links = [{ a: 'a', b: 'b', status: 'suggested' }, { a: 'a', b: 'b', status: 'rejected' }];
  assert.equal(dailyPlan({ concepts, memory: [], reviews: [], links, prefs: {} }, { now: NOW }).linksToReview, 1);
});
test('time is clamped to a sensible range', () => {
  assert.equal(dailyPlan({ concepts: [], memory: [] }, { minutes: 0 }).minutes, 10);
  assert.equal(dailyPlan({ concepts: [], memory: [] }, { minutes: 999 }).minutes, 120);
  assert.ok(COST.recall < COST.teach);
});
