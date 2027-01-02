// The gray mile at Southport and the river up to it. Loaded only when the address says ?city=1.
// Ground, streets and boxes come in 256 m squares around whoever is moving. While they are up there, the bay's shapes are
// set aside (park.mjs), and they are all back, and back on the graphics chip, before the bay can be seen again.
import { parker } from "./park.mjs";
import { plan, key, SIZE } from "./squares.mjs";
import { MORE, openness } from "./river.mjs";
import { unpack, heightIn, inBox, levelAt, sheet } from "./ground.mjs";

const SLOW = [[-242, 100, 450, 750], [-617, -4600, 330, 750]]; // the bay's mouth and the marina: [x, z, all slow within, free past]
const OUT = -4050, BACK = -3900; // north of OUT the bay is over 3 km away and can go. South of BACK it's asked for again
const base = new URL(".", import.meta.url).href, read = async (f) => new Response((await fetch(base + f)).body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
// The squares at the bay's mouth are always held, because the boat reads the water there once
const atMouth = ([i, j]) => i * SIZE >= -1280 && j * SIZE >= -256;
// Everything that has to be there from the start is asked for right away and comes in while the bay is being built, so nobody waits for it
let first = null;
export const early = () => first ??= (async () => {
  const far = read("far.bin"), pic = new Image(); pic.src = base + "map.png"; far.catch(() => {});
  const X = await (await fetch(base + "index.json")).json(), mouth = await Promise.all(X.squares.filter(atMouth).map(async ([i, j]) => [i, j, await read(`${i}_${j}.bin`)]));
  return { X, far, pic, mouth };
})();
// Two parts: what the game has to know before the first picture (this), and everything that is drawn or takes time (late, at the end)
export async function city({ T, a, SP, old, site, bay, renderer, GFX }) {
  const W = a.walk, root = a.root, $ = (i) => document.getElementById(i);
  const { X, far: farFile, pic, mouth } = await early(), is = new Map(X.squares.map((q) => [q[0] + "," + q[1], q[2]]));
  const lev = (z) => levelAt(X.level, z), at0 = W.at, solid0 = W.solid, N0 = W.water, wet0 = N0.wet, bed0 = N0.bed, nocar0 = W.nocar, where0 = W.where;
  const frame = () => new Promise((f) => requestAnimationFrame(f)), have = new Map(), data = new Map(), asked = new Map();
  const log0 = {}, g = new T.Group(); g.name = "city"; g.userData.move = 1; root.add(g);

  // ---- what is there
  // The moving water asks this tens of thousands of times as you go, so it's plain numbers only: nothing is made that has to be
  // cleaned up later. Text keys here stopped the picture for seconds at a time
  const I0 = Math.min(...X.squares.map((q) => q[0])), J0 = Math.min(...X.squares.map((q) => q[1])), NI = Math.max(...X.squares.map((q) => q[0])) - I0 + 1, NJ = Math.max(...X.squares.map((q) => q[1])) - J0 + 1, there = new Uint8Array(NI * NJ), held0 = new Array(NI * NJ).fill(null);
  for (const [i, j] of X.squares) there[(j - J0) * NI + i - I0] = 1;
  const spot = (x, z) => { const i = Math.floor(x / SIZE) - I0, j = Math.floor(z / SIZE) - J0; return i < 0 || j < 0 || i >= NI || j >= NJ ? -1 : j * NI + i; };
  const sq = (x, z) => { const k = spot(x, z); return k < 0 ? null : held0[k]; }, known = (x, z) => { const k = spot(x, z); return k >= 0 && there[k] === 1; };
  const h = (x, z) => { const q = sq(x, z); return q ? heightIn(q.H, x - q.i * SIZE, z - q.j * SIZE) : null; };
  const deck = (x, z) => {
    for (const d of X.decks) {
      const ax = (d[0] + d[2]) / 2, az = (d[1] + d[3]) / 2, bx = (d[4] + d[6]) / 2 - ax, bz = (d[5] + d[7]) / 2 - az, l = Math.hypot(bx, bz), t = ((x - ax) * bx + (z - az) * bz) / l, u = ((x - ax) * bz - (z - az) * bx) / l;
      if (t >= 0 && t <= l && Math.abs(u) < Math.hypot(d[0] - d[2], d[1] - d[3]) / 2) return d[8] + (d[9] - d[8]) * t / l;
    }
    return null;
  };
  const far = (x, z) => x < -1500 || z < -3490; // nothing of the old map is out here, so it isn't asked
  // the bay and the streets around it always win over this ground
  const flood = (x, z) => { const y = h(x, z); return y != null && y < lev(z) - 0.2; };
  W.at = (x, z, y) => {
    const o = far(x, z) ? undefined : at0(x, z, y);
    if (o != null || !known(x, z)) return o;
    const d = deck(x, z), e = h(x, z);
    if (d != null && !(y < d - 2)) return d;
    // jumping far across the map lands on the rough ground, and he's set right the moment the real square is in. Walking
    // or driving, a square that isn't in yet stops you
    const p = here(); return e == null && !(p && Math.hypot(p.x - x, p.z - z) < 300) ? rough(x, z) : e;
  };
  const rough = (x, z) => { const i = Math.round((x - X.far[0]) / X.far[2]), j = Math.round((z - X.far[1]) / X.far[2]), y = coarse?.[j * X.far[3] + i]; return y == null || y === -32768 ? null : y / 100; };
  let coarse = null, unsure = false;
  W.solid = (x, z, y) => { if (!far(x, z) && solid0(x, z, y)) return true; const q = sq(x, z); return !!q && inBox(q.boxes, x - q.i * SIZE, z - q.j * SIZE, y); };
  W.nocar = (x, z, y) => nocar0(x, z, y) || flood(x, z) && deck(x, z) == null;
  const here = () => window.WLK?.on ? (WLK.driving && WLK.ride === WLK.boat ? WLK.boat.p : WLK.pos) : null;
  W.water = {
    dock: (x, z) => wet0(x, z) && N0.dock(x, z), bounds: N0.bounds, wet: (x, z) => wet0(x, z) || flood(x, z), bed: (x, z) => !wet0(x, z) && h(x, z) != null ? h(x, z) : bed0(x, z),
    // the river stands a little higher up at Southport. Everything that floats asks here, for wherever you are
    get y() { const p = here(); return p ? lev(p.z) : N0.y; },
    // open water outside the bay's own chart: nothing stands in it, so the ground alone decides
    past: (x, z) => flood(x, z) ? 1 : 0,
    // how much faster than usual a boat may go here: only on the open river, never in the bay, by its mouth or by Southport's docks
    run: (x, z, dx, dz) => z > -900 && bay(x, z) != null ? 0 : MORE * openness(x, z, dx, dz, flood, SLOW),
  };
  W.where = (x, z) => z < -3490 ? (flood(x, z) ? "Missouri River" : "Southport") : x < -1480 || flood(x, z) ? "Missouri River" : where0(x, z);
  // streets the car can be put on. Just under the width traffic uses, so no traffic comes up here yet
  for (const l of X.lines) W.roads.lines.push([l, 3.3]);
  const map0 = W.map, B0 = W.bounds;
  W.bounds = [Math.min(B0[0], -2900), B0[1], -5376, Math.max(B0[3], 800)];
  W.map = (k) => { k.fillStyle = "#b9bf9f"; k.fillRect(W.bounds[0], W.bounds[2], W.bounds[1] - W.bounds[0], W.bounds[3] - W.bounds[2]); map0(k); if (pic.complete && pic.naturalWidth) k.drawImage(pic, X.far[0], X.far[1], 4608, 7168); };
  W.names.push(["Southport Marina", -500, -4560, 190], ["Southport", -430, -4250, 240], ["Missouri River", -1300, -3700, 300], ["Missouri River", -2050, -1900, 400], ["Missouri River", -1700, -400, 400]);
  W.spots.push(["Southport marina", -617, -4668, -600, -4740, 4], ["Southport homes", -378, -4330, -379, -4280, 4]);

  // The bay's picture has a painted ribbon along the river bank that fades its water into the photo of the river. It lies across the
  // mouth, and the boat takes it for something solid. Here the river itself is there, so that end of it is left out
  root.traverse((o) => {
    const p = o.isMesh && !o.isInstancedMesh && o.geometry.attributes.position, c = o.geometry?.attributes.color;
    if (!p || p.count < 1000 || p.count % 4 || c?.itemSize !== 4 || !o.geometry.index || Math.hypot(p.getX(0) + 341, p.getZ(0) - 114) > 40) return;
    let i = 0; while (i < p.count && p.getX(i) < -8) i += 4;
    o.userData.flat = 1; o.geometry.setDrawRange((i / 4) * 18, Infinity); log0.ribbon = i / 4;
  });

  // ---- drawing it
  let fo = null, farther = () => {};
  // "jet" keeps the game from dressing it in a real surface, and from trying to stand him on it a second way
  const gray = (o) => new T.MeshStandardMaterial({ name: "jet", roughness: 1, metalness: 0, envMapIntensity: 1, ...o }), land = gray({ vertexColors: true }), tar = gray({ color: "#46494d", polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: T.DoubleSide }), wall = gray({ color: "#a9aaa6" });
  const still = (o) => { o.matrixAutoUpdate = false; o.updateMatrix(); return o; };
  const box = new T.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const boxes = (L, m, cast) => {
    const o = new T.InstancedMesh(box, m, L.length), M = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0);
    L.forEach((b, i) => o.setMatrixAt(i, M.compose(new T.Vector3(b[0], b[5], b[1]), q.setFromAxisAngle(up, b[4]), new T.Vector3(b[2], b[6], b[3]))));
    o.castShadow = cast; o.receiveShadow = true; o.computeBoundingSphere(); return still(o);
  };
  const fine = (d, near) => {
    const G = new T.Group(), s = sheet(d.H, near ? 1 : 4, (z) => lev(z + d.j * SIZE)), q = new T.BufferGeometry();
    G.position.set(d.i * SIZE, 0, d.j * SIZE);
    q.setAttribute("position", new T.BufferAttribute(s.P, 3)); q.setAttribute("normal", new T.BufferAttribute(s.M, 3)); q.setAttribute("color", new T.BufferAttribute(s.C, 3, true)); q.setIndex(new T.BufferAttribute(s.I, 1));
    const m = new T.Mesh(q, land); m.receiveShadow = true; G.add(still(m));
    const n = d.S.length / 8;
    if (n) { // streets lie on the ground, a hand above it: left edge, middle, right edge at each end
      const P = new Float32Array(n * 18), I = new Uint16Array(n * 12), up = new Float32Array(n * 18);
      for (let k = 0; k < n; k++) {
        const v = d.S.subarray(k * 8, k * 8 + 8);
        for (let e = 0; e < 2; e++) for (let t = 0; t < 3; t++) { const o = e * 4, x = (v[o] + (v[o + 2] - v[o]) * t / 2) / 100, z = (v[o + 1] + (v[o + 3] - v[o + 1]) * t / 2) / 100; P.set([x, (heightIn(d.H, x, z) ?? -9) + (near ? 0.05 : 0.25), z], (k * 6 + e * 3 + t) * 3); up[(k * 6 + e * 3 + t) * 3 + 1] = 1; }
        const c = k * 6; I.set([c, c + 1, c + 3, c + 1, c + 4, c + 3, c + 1, c + 2, c + 4, c + 2, c + 5, c + 4], k * 12);
      }
      const r = new T.BufferGeometry(); r.setAttribute("position", new T.BufferAttribute(P, 3)); r.setAttribute("normal", new T.BufferAttribute(up, 3)); r.setIndex(new T.BufferAttribute(I, 1));
      const o = new T.Mesh(r, tar); o.receiveShadow = true; G.add(still(o));
    }
    if (d.boxes.length) G.add(boxes(d.boxes.map((b) => [b.x, b.z, b.w * 2, b.l * 2, -Math.atan2(b.s, b.c), b.y - 0.6, b.h + 0.6]), wall, true));
    still(G); return G;
  };
  const clear = (k) => { const o = have.get(k)?.o; if (o) { g.remove(o); o.traverse((m) => { if (m.isInstancedMesh) m.dispose(); else if (m.geometry) m.geometry.dispose(); }); } };

  // the rest of the route, far off: one coarse piece, left out wherever a real square stands
  const rest = () => new Promise((f) => { const t = setTimeout(f, 100); requestAnimationFrame(() => { clearTimeout(t); setTimeout(f, 0); }); }), F = X.far, drawFar = async () => {
    const fh = coarse = new Int16Array(await farFile);
    fo = (() => {
    const q = new T.BufferGeometry(), P = new Float32Array(F[3] * F[4] * 3), C = new Uint8Array(P.length);
    for (let j = 0, k = 0; j < F[4]; j++) for (let i = 0; i < F[3]; i++, k++) { const y = fh[k] / 100, z = F[1] + j * F[2], d = y - lev(z); P.set([F[0] + i * F[2], y - 0.25, z], k * 3); C.set(d < 0 ? [26, 29, 27] : d < 0.55 ? [96, 90, 78] : [64, 67, 58], k * 3); }
    q.setAttribute("position", new T.BufferAttribute(P, 3)); q.setAttribute("color", new T.BufferAttribute(C, 3, true)); q.setIndex(new T.BufferAttribute(new Uint16Array(is.size * 384), 1)); q.computeVertexNormals();
    const up = q.attributes.normal; for (let i = 0; i < up.count; i++) up.setXYZ(i, 0, 1, 0);
    const m = new T.Mesh(q, land); m.frustumCulled = false; g.add(still(m)); return m;
    })();
    farther = () => {
    const I = fo.geometry.index, A = I.array; let n = 0;
    for (const k of is.keys()) {
      if (have.get(k)?.o) continue;
      const [i, j] = k.split(",").map(Number), a = (i * SIZE - F[0]) / F[2], b = (j * SIZE - F[1]) / F[2];
      for (let v = b; v < b + 8; v++) for (let u = a; u < a + 8; u++) { const p = v * F[3] + u; if (fh[p] === -32768 || fh[p + 1] === -32768 || fh[p + F[3]] === -32768 || fh[p + F[3] + 1] === -32768) continue; A.set([p, p + F[3], p + 1, p + 1, p + F[3], p + F[3] + 1], n); n += 6; }
    }
    fo.geometry.setDrawRange(0, n); I.needsUpdate = true;
    };
  };

  // the river is the same water the bay has, so where both are there is nothing to tell them apart
  const drawWater = () => {
    let blue = null; root.traverse((o) => { if (o.isMesh && o.material.defines?.BAY) blue = o.material; });
    const P = [], I = [], U = [], E = 32;
    for (const [i, j] of X.squares) for (let v = 0; v < 8; v++) for (let u = 0; u < 8; u++) {
      const x = i * SIZE + u * E, z = j * SIZE + v * E;
      if ([[0, 0], [E, 0], [0, E], [E, E]].every(([p, q]) => bay(x + p, z + q) != null && !(z > 90 && x > -420 && x < 0))) continue;
      const k = P.length / 3;
      for (const [p, q] of [[0, 0], [E, 0], [0, E], [E, E]]) { P.push(x + p, lev(z + q), z + q); U.push((x + p) / 26, (z + q) / 26); }
      I.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
    }
    const q = new T.BufferGeometry(); q.setAttribute("position", new T.Float32BufferAttribute(P, 3)); q.setAttribute("uv", new T.Float32BufferAttribute(U, 2)); q.setIndex(I); q.computeVertexNormals();
    const m = new T.Mesh(q, blue ?? gray({ color: "#5d7f8c" })); m.receiveShadow = true; m.userData.water = m.userData.move = 1; m.frustumCulled = false; g.add(still(m));
  };
  for (const d of X.decks) { const q = new T.BufferGeometry(); q.setAttribute("position", new T.Float32BufferAttribute([d[0], d[8] + 0.05, d[1], d[2], d[8] + 0.05, d[3], d[4], d[9] + 0.05, d[5], d[6], d[9] + 0.05, d[7]], 3)); q.setIndex([0, 1, 2, 1, 3, 2]); q.computeVertexNormals(); g.add(still(new T.Mesh(q, tar))); }

  // plain boxes where the bay and its streets stand, shown only while the real ones are away
  const stand = new T.Group(); stand.visible = false; g.add(stand); stand.add(boxes(old, wall, false));
  { const s = new T.ShapeGeometry(new T.Shape(site.map((p) => new T.Vector2(p[0], -p[1])))).rotateX(-Math.PI / 2).translate(0, 4.4, 0), m = new T.Mesh(s, gray({ color: "#7d8276" })); stand.add(still(m)); }

  // ---- fetching squares
  const log = window.CITY = { ribbon: log0.ribbon, trips: [], squares: 0, slowest: 0, get bay() { return state; }, get loaded() { return [...have.values()].filter((v) => v.o).length; }, lev, h, flood };
  const get = (i, j) => { const k = key(i, j); if (!asked.has(k)) asked.set(k, read(`${i}_${j}.bin`).then((b) => { const d = unpack(b); d.i = i; d.j = j; data.set(k, d); held0[(j - J0) * NI + i - I0] = d; return d; }).catch(() => { setTimeout(() => asked.delete(k), 2000); return null; })); return asked.get(k); };
  const kept = new Set(mouth.map((q) => key(q[0], q[1])));
  for (const [i, j, b] of mouth) { const d = unpack(b), k = key(i, j); d.i = i; d.j = j; data.set(k, d); asked.set(k, Promise.resolve(d)); held0[(j - J0) * NI + i - I0] = d; }
  let px = 0, pz = 0, vx = 0, vz = 0, dirty = true, tick = 0, busy = false;
  const stream = (p, dt) => {
    if (dt > 0) { const q = Math.min(1, dt * 3); vx += ((p.x - px) / dt - vx) * q; vz += ((p.z - pz) / dt - vz) * q; if (Math.hypot(vx, vz) > 130) vx = vz = 0; }
    px = p.x; pz = p.z;
    if (tick++ % 6 && !busy) return; // ten looks a second, or one a frame while squares are still going in
    busy = false;
    const shown = new Map([...have].filter(([, v]) => v.o).map(([k, v]) => [k, v.now])), L = plan({ x: p.x, z: p.z, vx, vz, have: shown, exists: (i, j) => is.has(key(i, j)) });
    for (const q of L.get.slice(0, 10)) get(q.i, q.j);
    const n = L.get.find((q) => data.has(key(q.i, q.j))); // one new square a turn
    if (n) { const k = key(n.i, n.j), t = performance.now(), o = fine(data.get(k), n.want === "near"); clear(k); g.add(o); o.updateMatrixWorld(true); have.set(k, { o, now: n.want }); log.squares++; log.slowest = Math.max(log.slowest, performance.now() - t); dirty = busy = true; window.SHADE?.(); }
    else for (const k of L.drop.slice(0, 2)) { clear(k); have.delete(k); if (!kept.has(k)) { const d = data.get(k); if (d) held0[(d.j - J0) * NI + d.i - I0] = null; data.delete(k); asked.delete(k); } dirty = true; }
    if (dirty && !n) { dirty = false; farther(); }
  };

  // ---- the bay's shapes, away and back
  let state = "here", kids = null, folk = null, told = false; // told: someone is waiting at a "Loading the bay" sign
  Object.defineProperty(a, "walk", { get() { folk ??= new Set(root.children.filter((c) => c !== g)); return W; } }); // everything here before the player is the bay
  const all = { traverse: (f) => { for (const k of kids) k.traverse(f); } };
  const P = parker(all, { slice: 2e6, rest: () => told ? new Promise((f) => setTimeout(f, 0)) : frame(), pictures: true, skip: () => {
    const S = new Set(), add = (o) => { if (!o.geometry) return; const q = o.geometry; S.add(q); for (const k in q.attributes) S.add(q.attributes[k]); if (q.index) S.add(q.index); for (const m of [].concat(o.material || [])) for (const k in m) if (m[k]?.isTexture) S.add(m[k]); };
    let s = root; while (s.parent) s = s.parent; s.traverse(add); return S;
  } });
  // Puts shapes on the graphics chip a few megabytes at a time, drawn into a picture of four dots nobody sees
  const warm = async () => {
    const rt = new T.WebGLRenderTarget(4, 4), cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), sc = new T.Scene(), L = [], seen = new Set();
    cam.layers.enableAll(); sc.matrixWorldAutoUpdate = false; sc.overrideMaterial = new T.MeshBasicMaterial();
    const each = []; all.traverse((o) => each.push(o)); await frame(); let t1 = performance.now();
    for (const o of each) { if (performance.now() - t1 > 4) { await frame(); t1 = performance.now(); } consider(o); }
    function consider(o) {
      if (!o.isMesh || !o.geometry?.attributes.position) return;
      if (!o.visible || o.onBeforeRender !== T.Object3D.prototype.onBeforeRender || seen.has(o.geometry) && !o.isInstancedMesh) return;
      let n = o.isInstancedMesh ? o.instanceMatrix.array.byteLength : 0;
      if (!seen.has(o.geometry)) { seen.add(o.geometry); for (const k in o.geometry.attributes) n += (o.geometry.attributes[k].data ?? o.geometry.attributes[k]).array.byteLength; n += o.geometry.index?.array.byteLength ?? 0; }
      L.push([o, n]);
    }
    await frame();
    for (let i = 0; i < L.length;) {
      let n = 0; const t = performance.now(), B = [];
      while (i < L.length && (!B.length || n + L[i][1] < 5e6 && B.length < 60)) { B.push(L[i][0]); n += L[i++][1]; }
      const was = B.map((o) => [o.frustumCulled, o.children]); for (const o of B) { o.frustumCulled = false; o.children = []; }
      sc.children = B; const r0 = renderer.getRenderTarget(), sh = renderer.shadowMap.needsUpdate, au = renderer.shadowMap.autoUpdate, ar = renderer.info.autoReset;
      renderer.shadowMap.needsUpdate = renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(rt); renderer.render(sc, cam); renderer.setRenderTarget(r0); renderer.shadowMap.needsUpdate = sh; renderer.shadowMap.autoUpdate = au;
      B.forEach((o, k) => { [o.frustumCulled, o.children] = was[k]; }); sc.children = [];
      log.turn = Math.max(log.turn ?? 0, performance.now() - t); await frame();
    }
    rt.dispose(); sc.overrideMaterial.dispose();
  };
  let job = null, wish = true;
  const leave = async () => {
    const t = performance.now(); state = "leaving";
    kids = root.children.filter((c) => folk.has(c)); root.children = root.children.filter((c) => !folk.has(c)); stand.visible = true; window.SHADE?.();
    await frame(); const n = await P.away(); state = n ? "away" : "here"; if (!n) show();
    log.trips.push({ left: Math.round(performance.now() - t), MB: Math.round(n / 1e6) });
  };
  const show = () => { root.children = [...kids.filter((k) => k.parent === root), ...root.children.filter((c) => !folk.has(c))]; kids = null; stand.visible = false; state = "here"; SP.touch?.(); window.SHADE?.(); };
  // back into the picture a few at a time, far off, before they all count as there again
  const ease = async () => { for (let i = 0; i < kids.length; i += 24) { root.children.push(...kids.slice(i, i + 24).filter((k) => k.parent === root && k.name !== "pool")); await frame(); } };
  const come = async () => {
    const t = performance.now(); state = "coming"; await P.back(); await warm(); await ease(); show(); const p = here(); if (p) near0(p, 9);
    log.trips.push({ back: Math.round(performance.now() - t), z: p && Math.round(p.z) });
  };
  const near0 = W.nearby; W.nearby = (p, v) => state === "here" ? near0(p, v) : window.LOOK?.foot(null);
  const step0 = a.step, pool = a.pool; a.pool = Object.create(pool, { frame: { value: (c, l) => { if (state === "here") pool.frame(c, l); } } });
  const say = $("load"); let sheet0 = null, drawn = false, charted = false;
  a.step = (t, dt) => {
    if (state === "here") step0(t, dt);
    const w = window.WLK, c = window.CAM; if (!w || !c) return;
    if (!drawn) return;
    const on = w.on, p = on ? here() : c.position; stream(p, dt);
    if (on) {
      if (!w.driving && known(p.x, p.z) && at0(p.x, p.z, p.y) == null) {
        const e = h(p.x, p.z);
        if (e == null) unsure = true; else if (unsure) { unsure = false; if (!flood(p.x, p.z)) p.y = p.gy = deck(p.x, p.z) ?? e; }
      }
      if (w.boat && w.driving && w.ride === w.boat) w.boat.p.y = lev(p.z);
      // the piece of moving water around you rides at the river's height too
      if (!sheet0) root.traverse((o) => { if (o.isMesh && o.material.defines?.SHEET) sheet0 = o; });
      if (sheet0) { const y = lev(p.z), r = -Math.atan((lev(p.z + 8) - lev(p.z - 8)) / 16); if (Math.abs(y - sheet0.position.y) > 1e-4 || Math.abs(r - sheet0.rotation.x) > 1e-7) { sheet0.position.y = y; sheet0.rotation.x = r; sheet0.updateMatrix(); sheet0.updateMatrixWorld(true); } }
    }
    wish = !on || p.z > (wish ? OUT : BACK);
    if (!job && wish !== (state === "here") && (wish || charted && window.WARM && !window.LODS?.left)) job = (wish ? come() : leave()).catch((e) => console.log("city", e)).finally(() => { job = null; });
    // only after jumping straight back on the map, which is faster than any boat
    const wait = state !== "here" && (!on || p.z > -3300); if (wait !== told && say) { told = wait; say.hidden = !wait; if (wait) say.textContent = "Loading the bay"; }
  };

  // ---- the real-world ground and photos from elsewhere stand aside where this ground is
  const mine = (x, z) => known(x, z) && bay(x, z) == null, level0 = a.level, photos = [];
  a.level = (ph) => { level0?.(ph); photos.push(ph); if (drawn) cutOut(); };
  const cutOut = async () => {
    for (const ph of photos.splice(0)) for (const m of ph.children) {
      const q = m.geometry.parameters, c = document.createElement("canvas"); c.width = c.height = 512; const k = c.getContext("2d"), d = k.createImageData(512, 512); let t = performance.now();
      for (let j = 0, n = 0; j < 512; j++) {
        for (let i = 0; i < 512; i++, n += 4) { d.data[n + 1] = mine(m.position.x + ((i + 0.5) / 512 - 0.5) * q.width, m.position.z + ((j + 0.5) / 512 - 0.5) * q.height) ? 0 : 255; d.data[n + 3] = 255; }
        if (performance.now() - t > 6) { await rest(); t = performance.now(); }
      }
      k.putImageData(d, 0, 0); m.material.alphaMap = new T.CanvasTexture(c); m.material.alphaTest = 0.5; m.material.needsUpdate = true;
    }
  };
  return {
    shapes: () => { const m = new T.Mesh(new T.BoxGeometry(3700, 90, 6300)); m.position.set(-1550, 0, -2400); m.field = (x, z) => mine(x, z) ? -8 : null; return [m]; },
    // once the first picture is up: the far ground and the river, then the squares around you, one a turn
    late: async () => { await drawFar(); await rest(); drawWater(); await rest(); farther(); drawn = true; window.SHADE?.(); await cutOut(); },
    chart: async () => { await window.WLK?.boat?.chart(rest); charted = true; },
  };
}
