import assert from 'node:assert/strict';
import { describe, test } from './harness.mjs';
import * as G from '../js/grade.js';

describe('Answer checking (grade.js)');
test('fill-in-the-blank tolerates case, articles and small typos', () => {
  assert.equal(G.checkBlank('The Frankfurt Scool', 'Frankfurt School'), 1);
  assert.equal(G.checkBlank('frankfurt', 'Frankfurt School'), 0);
});
test('numbers must match exactly; alternatives allowed', () => {
  assert.equal(G.checkBlank('2.1', '2.1|two point one'), 1); assert.equal(G.checkBlank('2.2', '2.1'), 0);
  assert.equal(G.checkBlank('two point one', '2.1|two point one'), 1);
});
test('true/false and multiple choice', () => {
  assert.equal(G.checkTF('False', 'false'), 1); assert.equal(G.checkTF('yes', 'false'), 0);
  assert.equal(G.checkChoice('  Gramsci ', 'gramsci'), 1); assert.equal(G.checkChoice('Marx', 'gramsci'), 0);
});
test('rubric scoring with partial credit and weights', () => {
  const rub = [{ point: 'a', weight: 2 }, { point: 'b', weight: 1 }, { point: 'c', weight: 1 }];
  assert.equal(G.rubricScore(rub, { 0: 'full', 1: 'partial' }), 0.63);
  assert.equal(G.rubricScore(rub, { 0: 'full', 1: 'full', 2: 'full' }), 1);
  assert.equal(G.rubricScore(['x', 'y'], { 1: 'full' }), 0.5);
});
test('empty answers score zero', () => { assert.equal(G.checkBlank('', 'x'), 0); assert.equal(G.rubricScore([], {}), 0); });
test('only mc / tf / blank are auto-graded', () => {
  for (const t of ['mc', 'tf', 'blank']) assert.ok(G.isAutoGraded(t));
  for (const t of ['free', 'short', 'why', 'explain', 'scenario']) assert.ok(!G.isAutoGraded(t));
});
