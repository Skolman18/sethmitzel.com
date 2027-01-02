// One map square's numbers, and the questions walking, driving and boats ask of it. No drawing.
// A square is 129 x 129 heights in centimetres, 2 m apart, then street pieces and boxes. make.py writes them.
export const N = 129, HOLE = -32768;
export const unpack = (buf) => {
  const head = new Int16Array(buf, 0, 4), D = new Int16Array(buf, 8, N * N), H = new Int16Array(N * N);
  for (let j = 0, k = 0; j < N; j++) for (let i = 0, v = 0; i < N; i++, k++) H[k] = v = i ? v + D[k] : D[k];
  const at = 8 + N * N * 2, ns = head[0], nb = head[1], S = new Int16Array(buf.slice(at, at + ns * 16)), b = new Int16Array(buf.slice(at + ns * 16, at + ns * 16 + nb * 14)), boxes = [];
  for (let i = 0; i < nb; i++) { const q = i * 7, a = b[q + 4] / 1e4; boxes.push({ x: b[q] / 100, z: b[q + 1] / 100, w: b[q + 2] / 200, l: b[q + 3] / 200, c: Math.cos(a), s: Math.sin(a), y: b[q + 5] / 100, h: b[q + 6] / 100 }); }
  return { H, S, boxes };
};
// Height at x,z metres into the square, on the same two triangles the picture is drawn with. null over a hole
export const heightIn = (H, x, z) => {
  const u = Math.min(127.9999, Math.max(0, x / 2)), v = Math.min(127.9999, Math.max(0, z / 2)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * N + i;
  const p = H[k + 1], q = H[k + N], r = a + b <= 1 ? H[k] : H[k + N + 1];
  if (p === HOLE || q === HOLE || r === HOLE) return null;
  return (a + b <= 1 ? r + (p - r) * a + (q - r) * b : r + (q - r) * (1 - a) + (p - r) * (1 - b)) / 100;
};
export const inBox = (boxes, x, z, y, pad = 0.3) => {
  for (const b of boxes) {
    const X = x - b.x, Z = z - b.z;
    if (Math.abs(X * b.c + Z * b.s) < b.w + pad && Math.abs(Z * b.c - X * b.s) < b.l + pad && (y == null || y < b.y + b.h)) return true;
  }
  return false;
};
// How high the river stands at z: [[z, level], ...] from north to south
export const levelAt = (L, z) => {
  if (z <= L[0][0]) return L[0][1];
  for (let i = 1; i < L.length; i++) if (z <= L[i][0]) { const a = L[i - 1], b = L[i]; return a[1] + (b[1] - a[1]) * (z - a[0]) / (b[0] - a[0]); }
  return L[L.length - 1][1];
};
// Corners and triangles of a square's ground. step 1 is every 2 m, 4 is every 8 m. An edge hangs down all around so no gap shows beside a coarser one
export const sheet = (H, step, level) => {
  const n = 128 / step + 1, P = new Float32Array((n * n + 4 * n) * 3), M = new Float32Array(P.length), C = new Uint8Array((n * n + 4 * n) * 3), I = [];
  const h = (i, j) => { const q = H[Math.min(128, Math.max(0, j * step)) * N + Math.min(128, Math.max(0, i * step))]; return q === HOLE ? null : q / 100; };
  let k = 0;
  const put = (i, j, drop) => {
    const y = h(i, j), e = y ?? -9, sx = ((h(i - 1, j) ?? e) - (h(i + 1, j) ?? e)) / (4 * step), sz = ((h(i, j - 1) ?? e) - (h(i, j + 1) ?? e)) / (4 * step), l = Math.hypot(sx, 1, sz), d = e - level(j * step * 2);
    P.set([i * step * 2, e - drop, j * step * 2], k * 3); M.set([sx / l, 1 / l, sz / l], k * 3);
    C.set(d < 0 ? [26, 29, 27] : d < 0.55 ? [96, 90, 78] : [64, 67, 58], k * 3); k++;
  };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) put(i, j, 0);
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
    const a = j * n + i, o = [h(i, j), h(i + 1, j), h(i, j + 1), h(i + 1, j + 1)];
    if (o[1] == null || o[2] == null) continue;
    if (o[0] != null) I.push(a, a + n, a + 1);
    if (o[3] != null) I.push(a + 1, a + n, a + n + 1);
  }
  for (const [f, g] of [[(t) => [t, 0], 0], [(t) => [t, n - 1], 1], [(t) => [0, t], 1], [(t) => [n - 1, t], 0]]) {
    const s = k;
    for (let t = 0; t < n; t++) put(...f(t), 2.5);
    for (let t = 0; t < n - 1; t++) {
      const [a, b] = f(t), [c, d] = f(t + 1);
      if (h(a, b) == null || h(c, d) == null) continue;
      const p = b * n + a, q = d * n + c;
      g ? I.push(p, s + t, q, q, s + t, s + t + 1) : I.push(p, q, s + t, q, s + t + 1, s + t);
    }
  }
  return { P, M, C, I: k > 65535 ? new Uint32Array(I) : new Uint16Array(I) };
};
