import test from "node:test";
import assert from "node:assert/strict";
import { MORE, openness } from "./river.mjs";

const wide = () => true, none = [];
test("wide open river gives the whole extra, and that stays under what the map can keep up with", () => {
  assert.equal(openness(0, 0, 0, -1, wide, none), 1);
  assert.ok(47 * 1.15 * (1 + MORE) < 100); // the fastest boat, metres a second
});
test("by a dock or the bay's mouth it is everyday speed, and it grows steadily with distance", () => {
  const slow = [[0, 0, 300, 700]];
  let was = -1;
  for (let r = 0; r <= 800; r += 20) { const k = openness(r, 0, 1, 0, wide, slow); assert.ok(k >= was); if (r <= 300) assert.equal(k, 0); was = k; }
  assert.equal(was, 1);
});
test("a shore close by, or one coming up ahead, brings it down", () => {
  assert.equal(openness(0, 0, 0, -1, (x) => x < 20, none), 0);
  let was = 2;
  for (const wall of [320, 250, 200, 150, 74]) { const k = openness(0, 0, 0, -1, (x, z) => z > -wall, none); assert.ok(k <= was); was = k; }
  assert.equal(was, 0);
});
test("ground that isn't in yet counts as not open, so nobody outruns the map", () => {
  assert.equal(openness(0, 0, 0, -1, (x, z) => z > -60, none), 0);
});
