import test from "node:test";
import assert from "node:assert/strict";
import { parker } from "./park.mjs";
import { plan, at, key, bayWanted, SIZE } from "./squares.mjs";

const scene = () => {
  const gone = [], g = (n) => ({ attributes: { position: { array: Float32Array.from({ length: n * 3 }, (_, i) => Math.sin(i) * 1e3) }, n: { array: Int8Array.from({ length: n * 4 }, (_, i) => i) } }, index: { array: Uint32Array.from({ length: n }, (_, i) => i) }, morphAttributes: {}, dispose() { gone.push("geo"); } });
  const shared = g(4000), small = g(3), map = { isTexture: true, dispose() { gone.push("tex"); } };
  const inst = { geometry: shared, isInstancedMesh: true, instanceMatrix: { array: new Float32Array(16 * 500).map((_, i) => i / 7) }, material: { map }, dispatchEvent(e) { gone.push("inst " + e.type); } };
  const all = [{ geometry: shared, material: [{ map }] }, inst, { geometry: small, material: {} }, {}];
  return { root: { traverse: (f) => all.forEach(f) }, shared, small, inst, gone };
};
const copy = (a) => Buffer.from(a.buffer.slice(a.byteOffset, a.byteOffset + a.byteLength));

test("the bay comes back byte for byte, in small slices", async () => {
  const s = scene(), A = [s.shared.attributes.position, s.shared.attributes.n, s.shared.index, s.inst.instanceMatrix], was = A.map((a) => [a.array.constructor, copy(a.array)]);
  const p = parker(s.root, { slice: 20000 });
  const n = await p.away();
  assert.equal(p.state, "away");
  assert.equal(n, was.reduce((q, w) => q + w[1].length, 0));
  A.forEach((a) => assert.equal(a.array.length, 0));
  assert.equal(s.small.attributes.position.array.length, 9, "tiny shapes stay");
  assert.ok(s.gone.includes("geo") && s.gone.includes("tex") && s.gone.includes("inst dispose"));
  await p.back();
  assert.equal(p.state, "here");
  A.forEach((a, i) => { assert.equal(a.array.constructor, was[i][0]); assert.ok(copy(a.array).equals(was[i][1])); assert.equal(a.needsUpdate, true); });
});

test("leaving and coming back in a hurry ends where it was last asked", async () => {
  const s = scene(), p = parker(s.root), was = copy(s.shared.attributes.position.array);
  await Promise.all([p.away(), p.back(), p.away(), p.back()]);
  assert.equal(p.state, "here");
  assert.ok(copy(s.shared.attributes.position.array).equals(was));
});

test("your own square is fetched first, then what you're driving toward", () => {
  const { get } = plan({ x: 10, z: 10, vz: -27, have: new Map() });
  assert.deepEqual([get[0].i, get[0].j], [0, 0]);
  assert.equal(get.length, 49);
  assert.equal(get.filter((g) => g.want === "near").length, 9);
  assert.equal(get[1].j, -1);
  assert.ok(get.findIndex((g) => g.j === -3) < get.findIndex((g) => g.j === 3));
});

test("rocking back and forth over a line doesn't fetch anything twice", () => {
  const have = new Map();
  const go = (x) => { const p = plan({ x, z: 100, have }); p.get.forEach((g) => have.set(key(g.i, g.j), g.want)); p.drop.forEach((k) => have.delete(k)); return p.get.length; };
  go(SIZE - 5); go(SIZE + 5);
  for (let i = 0; i < 6; i++) assert.equal(go(i % 2 ? SIZE + 5 : SIZE - 5), 0);
  go(SIZE * 9);
  assert.ok([...have.keys()].every((k) => Math.abs(Number(k.split(",")[0]) - at(SIZE * 9, 0)[0]) <= 4));
});

test("the bay is asked back well before it can be reached, and doesn't flicker at the line", () => {
  const box = [-1100, 1230, -760, 700];
  assert.equal(bayWanted({ x: 0, z: 0, box, here: true }), true);
  assert.equal(bayWanted({ x: -400, z: -4850, box, here: true }), false);
  assert.equal(bayWanted({ x: 0, z: -3760, box, here: true }), true);
  assert.equal(bayWanted({ x: 0, z: -3760, box, here: false }), false);
  assert.equal(bayWanted({ x: 0, z: -3500, box, here: false }), true);
});
