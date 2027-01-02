import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { unpack, heightIn, inBox, levelAt, sheet, N, HOLE } from "./ground.mjs";
import { parker } from "./park.mjs";

const dir = new URL("../../billionaire-list/bay2/city/", import.meta.url), X = JSON.parse(readFileSync(new URL("index.json", dir)));
const load = (i, j) => { const b = gunzipSync(readFileSync(new URL(`${i}_${j}.bin`, dir))); return unpack(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const all = new Map(X.squares.map(([i, j]) => [i + "," + j, load(i, j)]));
const h = (x, z) => { const i = Math.floor(x / 256), j = Math.floor(z / 256), q = all.get(i + "," + j); return q ? heightIn(q.H, x - i * 256, z - j * 256) : null; };

test("squares meet without a step", () => {
  for (const [k, q] of all) {
    const [i, j] = k.split(",").map(Number), e = all.get(i + 1 + "," + j), s = all.get(i + "," + (j + 1));
    for (let t = 0; t < N; t++) { if (e) assert.equal(q.H[t * N + 128], e.H[t * N]); if (s) assert.equal(q.H[128 * N + t], s.H[t]); }
  }
});

test("what you stand on is the surface that is drawn", () => {
  const q = all.get("-3,-18"), s = sheet(q.H, 1, () => 0);
  for (let t = 0; t < s.I.length; t += 997 * 3) {
    const t0 = t - t % 3, [a, b, c] = [0, 1, 2].map((k) => s.I[t0 + k] * 3); if (s.I[t0] >= N * N || s.I[t0 + 1] >= N * N || s.I[t0 + 2] >= N * N) continue;
    const m = [0, 1, 2].map((k) => (s.P[a + k] + s.P[b + k] + s.P[c + k]) / 3);
    assert.ok(Math.abs(heightIn(q.H, m[0], m[2]) - m[1]) < 1e-3);
  }
});

test("the river runs from the footbridge to the marina with no gap, wide enough for the boat", () => {
  const open = (x, z) => { const y = h(x, z); return y != null && y < levelAt(X.level, z) - 0.2; }, clear = (x, z) => [[0, 0], [5, 0], [-5, 0], [0, 5], [0, -5]].every(([a, b]) => open(x + a, z + b));
  const seen = new Set(["-236,204"]), Q = [[-236, 204]]; let got = false;
  for (let n = 0; n < Q.length && !got; n++) for (const [a, b] of [[8, 0], [-8, 0], [0, 8], [0, -8]]) { const x = Q[n][0] + a, z = Q[n][1] + b, k = x + "," + z; if (seen.has(k) || !clear(x, z)) continue; seen.add(k); Q.push([x, z]); if (Math.hypot(x + 580, z + 4400) < 12) got = true; }
  assert.ok(got);
});

test("the river matches the bay at its mouth and only ever rises going north", () => {
  assert.equal(levelAt(X.level, 200), 0.08); assert.equal(levelAt(X.level, -800), 0.08);
  for (let z = 700; z > -5400; z -= 50) assert.ok(levelAt(X.level, z - 50) >= levelAt(X.level, z));
  assert.ok(levelAt(X.level, -4500) < 0.7);
});

test("boxes stop you, and only as high as they are", () => {
  const b = [{ x: 10, z: 10, w: 5, l: 3, c: Math.cos(0.5), s: Math.sin(0.5), y: 4, h: 6 }];
  assert.ok(inBox(b, 10, 10, 4)); assert.ok(!inBox(b, 10, 10, 11)); assert.ok(inBox(b, 10 + 4.5 * Math.cos(0.5), 10 + 4.5 * Math.sin(0.5), 4)); assert.ok(!inBox(b, 10 - 4.5 * Math.sin(0.5), 10 + 4.5 * Math.cos(0.5), 4));
  assert.ok(all.get("-3,-18").boxes.length > 5);
});

test("no square covers the bay's own land, and none is missing", () => {
  for (const [x, z] of [[-400, -50], [300, -500], [900, -700]]) assert.equal(h(x, z), null);
  for (const [i, j] of X.squares) assert.ok(existsSync(new URL(`${i}_${j}.bin`, dir)));
  assert.ok([...all.values()].some((q) => q.H.includes(HOLE)));
});

test("shapes still in use elsewhere are not set aside", async () => {
  const g = () => ({ attributes: { position: { array: new Float32Array(3000).fill(2) } }, index: null, morphAttributes: {}, dispose() { this.gone = 1; } }), a = g(), b = g();
  const p = parker({ traverse: (f) => [{ geometry: a }, { geometry: b }].forEach(f) }, { skip: () => new Set([b, b.attributes.position]) });
  await p.away(); assert.equal(a.attributes.position.array.length, 0); assert.equal(b.attributes.position.array.length, 3000); assert.ok(a.gone && !b.gone);
  await p.back(); assert.equal(a.attributes.position.array.length, 3000);
});
