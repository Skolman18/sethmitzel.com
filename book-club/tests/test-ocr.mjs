// Pure helpers behind scanning. The browser image steps (warp, OCR on real photos) are covered by the
// end-to-end run in /home/claude/bctest (synthetic photographed pages) — see the report.
import assert from 'node:assert/strict';
import { describe, test, near } from './harness.mjs';
import * as X from '../js/scan.js';

describe('Scanning helpers (scan.js)');
test('perspective map sends square corners to the quad corners', () => {
  const q = [[10, 20], [310, 5], [330, 420], [0, 400]];
  const f = X.squareToQuad(q);
  [[0, 0], [1, 0], [1, 1], [0, 1]].forEach(([u, v], i) => { const [x, y] = f(u, v); near(x, q[i][0], 1e-6); near(y, q[i][1], 1e-6); });
});
test('for a rectangle the map is plain scaling', () => {
  const f = X.squareToQuad([[0, 0], [200, 0], [200, 100], [0, 100]]);
  const [x, y] = f(0.25, 0.5); near(x, 50, 1e-9); near(y, 50, 1e-9);
  assert.ok(X.isRect(X.quadFromBox({ x: .1, y: .1, w: .5, h: .6 })));
  assert.ok(!X.isRect([[0, 0], [1, .05], [1, 1], [0, 1]]));
});
test('degenerate quad is rejected', () => assert.equal(X.squareToQuad([[0, 0], [1, 1], [2, 2], [3, 3]]), null));
test('brightness/contrast table: identity at 0, monotone, clamped', () => {
  const id = X.adjustLut(0, 0); for (let v = 0; v < 256; v += 17) assert.equal(id[v], v);
  const up = X.adjustLut(20, 40); for (let v = 1; v < 256; v++) assert.ok(up[v] >= up[v - 1]);
  assert.equal(up[255], 255); assert.ok(up[0] >= 0);
});
test('gutter found in a two-page spread, not in a single page', () => {
  const spread = Array.from({ length: 300 }, (_, i) => (Math.abs(i - 148) < 4 ? 90 : 220));
  near(X.findGutter(spread), 148 / 300, 0.01);
  assert.equal(X.findGutter(Array.from({ length: 300 }, () => 215)), null);
});
const page = 'The West is dying and its population is shrinking while the rest of the world grows and moves north, argued the author, citing birth rates across Europe and America over several decades.';
test('duplicate pages are spotted despite OCR noise', () => {
  const noisy = page.replace('population', 'popu1ation').replace(/,/g, '');
  assert.ok(X.similarity(page, noisy) > 0.6);
  assert.ok(X.similarity(page, 'Entirely different text about grain prices in the Dakotas during the long drought of the nineteen thirties and its effect on farms.') < 0.1);
  const d = X.findDuplicates([{ text: page, pageNumber: 10 }, { text: noisy, pageNumber: 11 }], [{ page_number: 40, body: page }]);
  assert.ok(d.some(x => x.i === 1 && x.with === 'batch' && x.other === 0));
  assert.ok(d.some(x => x.i === 0 && x.with === 'saved' && x.page === 40));
});
test('rescanning the same page number is not flagged as a duplicate', () => {
  assert.equal(X.findDuplicates([{ text: page, pageNumber: 40 }], [{ page_number: 40, body: page }]).length, 0);
});
test('page order problems: missing, repeated, backwards, gaps', () => {
  const kinds = X.orderIssues([10, 11, null, 11, 9, 20]).map(x => x.kind);
  for (const k of ['missing', 'repeat', 'backwards', 'gap']) assert.ok(kinds.includes(k), k);
  assert.equal(X.orderIssues([31, 32, 33]).length, 0);
});
test('OCR confidence is described as the reader’s guess, never as verified', () => {
  for (const c of [95, 80, 40]) { const s = X.confidenceNote(c); assert.match(s, /reader/); assert.doesNotMatch(s, /verified/i); }
});
test('page numbers: guessed from a lone number, stripped from the text', () => {
  assert.equal(X.guessPageNumber('32\n\nSome text here that goes on.'), 32);
  assert.equal(X.stripPageNumber('Some text.\n\n33'), 'Some text.');
  assert.equal(X.tidy('exam-\nple line\nbreak\n\nnew para'), 'example line break\n\nnew para');
});
test('uneven light: paper level follows a left-to-right shadow', () => {
  const W = 200, H = 120, g = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) g[y * W + x] = (x % 23 === 0 ? 40 : 230) * (0.5 + 0.5 * x / W);   // dark 'ink' columns on a shaded page
  const bg = X.paperLevel(g, W, H, 20);
  const ratio = x => g[60 * W + x] / bg[60 * W + x];
  assert.ok(Math.abs(ratio(10) - ratio(190)) < 0.12, 'paper brightness normalised on both sides');
  assert.ok(bg[60 * W + 190] > bg[60 * W + 10], 'brighter side has the higher paper level');
});
