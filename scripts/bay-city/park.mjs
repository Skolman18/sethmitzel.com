// Sets the bay's shapes aside while nobody can see them, and puts back exactly the same bytes before anyone can.
// Nothing is rebuilt: every mesh, surface and rule stays. Only the long lists of numbers behind the shapes leave memory
// (they wait in a Blob, which the browser keeps outside the page) and the graphics chip's copies are let go.
const MIN = 2048; // smaller lists aren't worth moving
const lists = async (root, skip, turn) => {
  const at = new Set(), geo = new Set(), inst = new Set(), tex = new Set(), all = [];
  root.traverse((o) => { if (o.geometry) all.push(o); });
  await turn(1);
  for (const o of all) {
    geo.add(o.geometry);
    if (o.isInstancedMesh) { inst.add(o); at.add(o.instanceMatrix); if (o.instanceColor) at.add(o.instanceColor); }
    for (const m of [].concat(o.material || [])) for (const k in m) if (m[k] && m[k].isTexture) tex.add(m[k]);
    await turn();
  }
  // whatever is still on show elsewhere keeps its shapes and pictures
  if (skip) for (const S of [geo, tex]) for (const q of S) if (skip.has(q)) S.delete(q);
  for (const g of geo) {
    for (const k in g.attributes) { const a = g.attributes[k]; at.add(a.isInterleavedBufferAttribute ? a.data : a); }
    if (g.index) at.add(g.index);
    for (const k in g.morphAttributes) for (const a of g.morphAttributes[k]) at.add(a);
    await turn();
  }
  if (skip) for (const a of at) if (skip.has(a)) at.delete(a);
  return { at: [...at].filter((a) => a.array && a.array.byteLength >= MIN), geo, inst, tex };
};

// pictures: leave them on the graphics chip. Sending a big one again holds up the picture for a tenth of a second.
// skip: a set of shapes, lists and pictures that something else still uses, asked for when leaving.
// The caller must stop the bay's own movement (traffic, people, water) while state isn't "here", and must not let a
// player near it until back() has finished.
export const parker = (root, { slice = 16e6, rest = () => new Promise((f) => setTimeout(f, 0)), skip = () => null, ms = 4, pictures = false } = {}) => {
  let P = null, state = "here", job = Promise.resolve();
  // work is done in short turns, so the picture never waits for it
  let t0 = 0;
  const now = () => performance.now(), turn = (must) => must || now() - t0 > ms ? rest().then(() => { t0 = now(); }) : null;
  const away = async () => {
    if (state !== "here") return 0;
    state = "leaving"; t0 = now();
    const L = await lists(root, skip(), turn), packs = [];
    let n = 0;
    try {
      for (let i = 0; i < L.at.length; ) {
        const rec = [], parts = []; let m = 0;
        while (i < L.at.length && (!rec.length || m + L.at[i].array.byteLength <= slice)) {
          const a = L.at[i++], A = a.array;
          rec.push([a, A.constructor, m, A.length]); parts.push(new Uint8Array(A.buffer, A.byteOffset, A.byteLength)); m += A.byteLength;
          const gap = -m & 7; if (gap) { parts.push(new Uint8Array(gap)); m += gap; } // every list starts on an even spot, so it can be read in place
        }
        const blob = new Blob(parts);
        packs.push({ rec, blob, m }); n += m;
        await turn(1);
      }
      // be sure all of it can be read back before anything is let go
      for (const { blob, m } of packs) if (blob.size !== m || (await blob.slice(Math.max(0, m - 4)).arrayBuffer()).byteLength !== Math.min(4, m)) throw 0;
    } catch { state = "here"; return 0; }
    await turn(1);
    for (const p of packs) { for (const [a, C] of p.rec) a.array = new C(0); await turn(); }
    for (const g of L.geo) { g.dispose(); await turn(); }
    for (const m of L.inst) { m.dispatchEvent({ type: "dispose" }); await turn(); }
    if (!pictures) for (const t of L.tex) { t.dispose(); await turn(); } // the pictures themselves stay, so they come back by themselves
    P = { packs, n };
    state = "away";
    return n;
  };
  const back = async () => {
    if (state !== "away") return;
    state = "coming"; t0 = now();
    for (const { rec, blob } of P.packs) {
      const b = await blob.arrayBuffer();
      await turn(1);
      for (const [a, C, o, len] of rec) { a.array = new C(b, o, len); a.needsUpdate = true; await turn(); } // read in place: no second copy to clean up
    }
    P = null;
    state = "here";
  };
  // one at a time, in the order asked
  const next = (f) => (job = job.then(f, f));
  return { away: () => next(away), back: () => next(back), get state() { return state; }, get bytes() { return P ? P.n : 0; } };
};
