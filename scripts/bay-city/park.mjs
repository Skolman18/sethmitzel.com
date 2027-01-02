// Sets the bay's shapes aside while nobody can see them, and puts back exactly the same bytes before anyone can.
// Nothing is rebuilt: every mesh, surface and rule stays. Only the long lists of numbers behind the shapes leave memory
// (they wait in a Blob, which the browser keeps outside the page) and the graphics chip's copies are let go.
const MIN = 2048; // smaller lists aren't worth moving
const lists = (root, skip) => {
  const at = new Set(), geo = new Set(), inst = new Set(), tex = new Set();
  root.traverse((o) => {
    if (!o.geometry) return;
    geo.add(o.geometry);
    if (o.isInstancedMesh) { inst.add(o); at.add(o.instanceMatrix); if (o.instanceColor) at.add(o.instanceColor); }
    for (const m of [].concat(o.material || [])) for (const k in m) if (m[k] && m[k].isTexture) tex.add(m[k]);
  });
  // whatever is still on show elsewhere keeps its shapes and pictures
  if (skip) for (const S of [geo, tex, at]) for (const q of S) if (skip.has(q)) S.delete(q);
  for (const g of geo) {
    for (const k in g.attributes) { const a = g.attributes[k]; at.add(a.isInterleavedBufferAttribute ? a.data : a); }
    if (g.index) at.add(g.index);
    for (const k in g.morphAttributes) for (const a of g.morphAttributes[k]) at.add(a);
  }
  if (skip) for (const a of at) if (skip.has(a)) at.delete(a);
  return { at: [...at].filter((a) => a.array && a.array.byteLength >= MIN), geo, inst, tex };
};

// skip: a set of shapes, lists and pictures that something else still uses, asked for when leaving.
// The caller must stop the bay's own movement (traffic, people, water) while state isn't "here", and must not let a
// player near it until back() has finished.
export const parker = (root, { slice = 16e6, rest = () => new Promise((f) => setTimeout(f, 0)), skip = () => null, ms = 4 } = {}) => {
  let P = null, state = "here", job = Promise.resolve();
  const away = async () => {
    if (state !== "here") return 0;
    state = "leaving";
    const L = lists(root, skip()), rec = [], parts = [];
    let n = 0;
    for (const a of L.at) {
      const A = a.array;
      rec.push([a, A.constructor, n, A.byteLength]);
      parts.push(new Uint8Array(A.buffer, A.byteOffset, A.byteLength));
      n += A.byteLength;
    }
    const blob = new Blob(parts);
    parts.length = 0;
    try {
      // be sure it can be read back before anything is let go
      if (blob.size !== n || (await blob.slice(Math.max(0, n - 4)).arrayBuffer()).byteLength !== Math.min(4, n)) throw 0;
    } catch { state = "here"; return 0; }
    for (const [a, C] of rec) a.array = new C(0);
    // letting go of thousands of things at once would hold up the picture, so it's done in short turns
    let t0 = performance.now();
    const turn = async () => { if (performance.now() - t0 > ms) { await rest(); t0 = performance.now(); } };
    for (const g of L.geo) { g.dispose(); await turn(); }
    for (const m of L.inst) { m.dispatchEvent({ type: "dispose" }); await turn(); }
    for (const t of L.tex) { t.dispose(); await turn(); } // the pictures themselves stay, so they come back by themselves
    P = { rec, blob, n };
    state = "away";
    return n;
  };
  const back = async () => {
    if (state !== "away") return;
    state = "coming";
    const { rec, blob } = P;
    for (let i = 0; i < rec.length; ) {
      let j = i, n = 0;
      while (j < rec.length && (j === i || n + rec[j][3] <= slice)) n += rec[j++][3];
      const from = rec[i][2], b = await blob.slice(from, from + n).arrayBuffer();
      for (; i < j; i++) {
        const [a, C, o, len] = rec[i];
        a.array = new C(b.slice(o - from, o - from + len));
        a.needsUpdate = true;
      }
      await rest();
    }
    P = null;
    state = "here";
  };
  // one at a time, in the order asked
  const next = (f) => (job = job.then(f, f));
  return { away: () => next(away), back: () => next(back), get state() { return state; }, get bytes() { return P ? P.n : 0; } };
};
