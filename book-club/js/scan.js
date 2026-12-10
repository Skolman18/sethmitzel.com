// Page scanning: live camera (or photo picker), crop / rotate / auto page edges / clarity boost,
// then OCR with Tesseract.js running in the browser (free, private: photos never leave the phone).

export const MAX_PAGES = 40;
export const MAX_FILE_MB = 25;

// ---------- image helpers ----------
export function loadImage(src) {
  return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('That file is not a readable image.')); im.src = src; });
}

export async function fileToCanvas(file) {
  if (!/^image\//.test(file.type) && !/\.(heic|heif|jpe?g|png|webp)$/i.test(file.name)) throw new Error(`${file.name} is not an image.`);
  if (file.size > MAX_FILE_MB * 1e6) throw new Error(`${file.name} is over ${MAX_FILE_MB} MB.`);
  let bmp;
  try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch {
    const url = URL.createObjectURL(file);
    try { bmp = await loadImage(url); } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
  }
  return toCanvas(bmp, 2200);
}

export function toCanvas(src, maxSide = 2200) {
  const w = src.videoWidth || src.width, h = src.videoHeight || src.height;
  const k = Math.min(1, maxSide / Math.max(w, h));
  const c = document.createElement('canvas');
  c.width = Math.round(w * k); c.height = Math.round(h * k);
  c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
  return c;
}

export function rotate(canvas, deg) {
  const c = document.createElement('canvas');
  const q = ((deg % 360) + 360) % 360;
  c.width = q % 180 ? canvas.height : canvas.width; c.height = q % 180 ? canvas.width : canvas.height;
  const x = c.getContext('2d');
  x.translate(c.width / 2, c.height / 2); x.rotate(q * Math.PI / 180);
  x.drawImage(canvas, -canvas.width / 2, -canvas.height / 2);
  return c;
}

// Small straightening (deskew) by an arbitrary angle in degrees, filling corners with white.
export function straighten(canvas, deg) {
  if (!deg) return canvas;
  const c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height;
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
  x.translate(c.width / 2, c.height / 2); x.rotate(deg * Math.PI / 180); x.drawImage(canvas, -canvas.width / 2, -canvas.height / 2);
  return c;
}

export function crop(canvas, box) {   // box in 0..1 fractions {x,y,w,h}
  const c = document.createElement('canvas');
  const sx = Math.round(box.x * canvas.width), sy = Math.round(box.y * canvas.height);
  c.width = Math.max(10, Math.round(box.w * canvas.width)); c.height = Math.max(10, Math.round(box.h * canvas.height));
  c.getContext('2d').drawImage(canvas, sx, sy, c.width, c.height, 0, 0, c.width, c.height);
  return c;
}

// Find the page: the large bright region against a darker background. Returns a 0..1 box or null.
export function detectPage(canvas) {
  const W = 240, k = W / canvas.width, H = Math.max(10, Math.round(canvas.height * k));
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(canvas, 0, 0, W, H);
  const d = x.getImageData(0, 0, W, H).data;
  const g = new Float32Array(W * H);
  const hist = new Array(256).fill(0);
  for (let i = 0; i < W * H; i++) { const v = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]; g[i] = v; hist[v | 0]++; }
  // Otsu threshold
  let sum = 0; for (let i = 0; i < 256; i++) sum += i * hist[i];
  let sB = 0, wB = 0, best = 0, th = 128;
  for (let t = 0; t < 256; t++) { wB += hist[t]; if (!wB) continue; const wF = W * H - wB; if (!wF) break; sB += t * hist[t]; const mB = sB / wB, mF = (sum - sB) / wF; const v = wB * wF * (mB - mF) ** 2; if (v > best) { best = v; th = t; } }
  const rowFrac = y => { let n = 0; for (let i = 0; i < W; i++) if (g[y * W + i] > th) n++; return n / W; };
  const colFrac = xx => { let n = 0; for (let j = 0; j < H; j++) if (g[j * W + xx] > th) n++; return n / H; };
  let top = 0, bot = H - 1, lef = 0, rig = W - 1;
  while (top < H / 2 && rowFrac(top) < 0.5) top++;
  while (bot > H / 2 && rowFrac(bot) < 0.5) bot--;
  while (lef < W / 2 && colFrac(lef) < 0.5) lef++;
  while (rig > W / 2 && colFrac(rig) < 0.5) rig--;
  const box = { x: lef / W, y: top / H, w: (rig - lef + 1) / W, h: (bot - top + 1) / H };
  if (box.w < 0.35 || box.h < 0.35) return null;                    // no clear page edge found
  if (box.w > 0.97 && box.h > 0.97) return null;                    // page already fills the photo
  const m = 0.01;
  return { x: Math.max(0, box.x - m), y: Math.max(0, box.y - m), w: Math.min(1 - box.x + m, box.w + 2 * m), h: Math.min(1 - box.y + m, box.h + 2 * m) };
}

// Clarity boost for reading: evens out uneven light (shadows, a dim corner) by dividing each pixel by the local
// paper brightness, then stretches contrast between the 2nd and 98th percentile. Output is grayscale.
export function enhance(canvas) {
  const c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(canvas, 0, 0);
  const W = c.width, H = c.height;
  const img = x.getImageData(0, 0, W, H), d = img.data, n = W * H;
  const g = new Float32Array(n);
  for (let i = 0; i < n; i++) g[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
  const bg = paperLevel(g, W, H);
  const hist = new Uint32Array(256), v8 = new Uint8ClampedArray(n);
  for (let i = 0; i < n; i++) { const v = Math.min(255, (g[i] / Math.max(16, bg[i])) * 235); v8[i] = v; hist[v8[i]]++; }
  let acc = 0, lo = 0, hi = 255;
  for (let i = 0; i < 256; i++) { acc += hist[i]; if (acc > n * 0.02) { lo = i; break; } }
  acc = 0; for (let i = 255; i >= 0; i--) { acc += hist[i]; if (acc > n * 0.02) { hi = i; break; } }
  const span = Math.max(1, hi - lo);
  for (let i = 0; i < n; i++) { const v = Math.max(0, Math.min(255, ((v8[i] - lo) * 255) / span)); d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; }
  x.putImageData(img, 0, 0);
  return c;
}

// Local paper brightness: the bright end (90th percentile) of each block, smoothed and interpolated back up.
// Exported for tests.
export function paperLevel(g, W, H, block = 40) {
  const bw = Math.ceil(W / block), bh = Math.ceil(H / block), grid = new Float32Array(bw * bh);
  const tmp = [];
  for (let by = 0; by < bh; by++) for (let bx = 0; bx < bw; bx++) {
    tmp.length = 0;
    for (let y = by * block; y < Math.min(H, (by + 1) * block); y += 2) for (let xx = bx * block; xx < Math.min(W, (bx + 1) * block); xx += 2) tmp.push(g[y * W + xx]);
    tmp.sort((p, q) => p - q);
    grid[by * bw + bx] = tmp[Math.floor(tmp.length * 0.9)] || 255;
  }
  // smooth the block grid (3×3 mean, twice) so text-heavy blocks don't make dark spots
  let cur = grid;
  for (let pass = 0; pass < 2; pass++) {
    const nx = new Float32Array(bw * bh);
    for (let y = 0; y < bh; y++) for (let xx = 0; xx < bw; xx++) {
      let s = 0, k = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const yy = y + dy, xq = xx + dx; if (yy >= 0 && yy < bh && xq >= 0 && xq < bw) { s += cur[yy * bw + xq]; k++; } }
      nx[y * bw + xx] = Math.max(cur[y * bw + xx], s / k);
    }
    cur = nx;
  }
  const out = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    const fy = Math.min(bh - 1, Math.max(0, y / block - 0.5)), y0 = Math.floor(fy), y1 = Math.min(bh - 1, y0 + 1), ty = fy - y0;
    for (let xx = 0; xx < W; xx++) {
      const fx = Math.min(bw - 1, Math.max(0, xx / block - 0.5)), x0 = Math.floor(fx), x1 = Math.min(bw - 1, x0 + 1), tx = fx - x0;
      out[y * W + xx] = (cur[y0 * bw + x0] * (1 - tx) + cur[y0 * bw + x1] * tx) * (1 - ty) + (cur[y1 * bw + x0] * (1 - tx) + cur[y1 * bw + x1] * tx) * ty;
    }
  }
  return out;
}

// ---------- perspective ----------
// Homography that maps the unit square's corners (0,0),(1,0),(1,1),(0,1) onto quad corners [tl,tr,br,bl].
// Returns a function (u,v) → [x,y]. Pure math, tested in tests/test-ocr.mjs.
export function squareToQuad(q) {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q;
  const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3;
  const dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
  let g = 0, h = 0;
  if (Math.abs(dx3) > 1e-12 || Math.abs(dy3) > 1e-12) {
    const den = dx1 * dy2 - dx2 * dy1;
    if (Math.abs(den) < 1e-12) return null;
    g = (dx3 * dy2 - dx2 * dy3) / den;
    h = (dx1 * dy3 - dx3 * dy1) / den;
  }
  const a = x1 - x0 + g * x1, b = x3 - x0 + h * x3, c = x0;
  const d = y1 - y0 + g * y1, e = y3 - y0 + h * y3, f = y0;
  return (u, v) => { const w = g * u + h * v + 1; return [(a * u + b * v + c) / w, (d * u + e * v + f) / w]; };
}
export const quadFromBox = b => [[b.x, b.y], [b.x + b.w, b.y], [b.x + b.w, b.y + b.h], [b.x, b.y + b.h]];
export const isRect = q => Math.abs(q[0][1] - q[1][1]) < 1e-3 && Math.abs(q[2][1] - q[3][1]) < 1e-3 && Math.abs(q[0][0] - q[3][0]) < 1e-3 && Math.abs(q[1][0] - q[2][0]) < 1e-3;
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// Flatten a page photographed at an angle: quad corners are 0..1 fractions of the canvas.
export function warp(canvas, quad, maxSide = 2400) {
  const W0 = canvas.width, H0 = canvas.height;
  const px = quad.map(([x, y]) => [x * W0, y * H0]);
  if (isRect(quad)) return crop(canvas, { x: quad[0][0], y: quad[0][1], w: quad[1][0] - quad[0][0], h: quad[3][1] - quad[0][1] });
  let ow = Math.max(dist(px[0], px[1]), dist(px[3], px[2])), oh = Math.max(dist(px[0], px[3]), dist(px[1], px[2]));
  const k = Math.min(1, maxSide / Math.max(ow, oh)); ow = Math.max(10, Math.round(ow * k)); oh = Math.max(10, Math.round(oh * k));
  const map = squareToQuad(px);
  if (!map) return canvas;
  const src = canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W0, H0).data;
  const out = document.createElement('canvas'); out.width = ow; out.height = oh;
  const ox = out.getContext('2d'); const img = ox.createImageData(ow, oh), d = img.data;
  for (let j = 0; j < oh; j++) {
    const v = (j + 0.5) / oh;
    for (let i = 0; i < ow; i++) {
      const [x, y] = map((i + 0.5) / ow, v);
      const xi = Math.min(W0 - 1, Math.max(0, x | 0)), yi = Math.min(H0 - 1, Math.max(0, y | 0));
      const s = (yi * W0 + xi) * 4, t = (j * ow + i) * 4;
      d[t] = src[s]; d[t + 1] = src[s + 1]; d[t + 2] = src[s + 2]; d[t + 3] = 255;
    }
  }
  ox.putImageData(img, 0, 0);
  return out;
}

// Brightness (-100..100) and contrast (-100..100) for dim or washed-out photos.
export function adjust(canvas, { brightness = 0, contrast = 0 } = {}) {
  if (!brightness && !contrast) return canvas;
  const c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(canvas, 0, 0);
  const img = x.getImageData(0, 0, c.width, c.height), d = img.data;
  const lut = adjustLut(brightness, contrast);
  for (let i = 0; i < d.length; i += 4) { d[i] = lut[d[i]]; d[i + 1] = lut[d[i + 1]]; d[i + 2] = lut[d[i + 2]]; }
  x.putImageData(img, 0, 0);
  return c;
}
export function adjustLut(brightness, contrast) {
  const k = (259 * (contrast * 1.275 + 255)) / (255 * (259 - contrast * 1.275));
  const lut = new Uint8ClampedArray(256);
  for (let v = 0; v < 256; v++) lut[v] = k * (v + brightness * 1.275 - 128) + 128;
  return lut;
}

// Two-page spread: find the gutter (the darkest vertical band near the middle). Returns 0..1 or null.
export function findGutter(colMeans) {
  const n = colMeans.length; if (n < 20) return null;
  const lo = Math.floor(n * 0.35), hi = Math.ceil(n * 0.65);
  const mean = colMeans.reduce((a, b) => a + b, 0) / n;
  let best = -1, bv = Infinity;
  for (let i = lo; i < hi; i++) { const v = (colMeans[i - 1] + colMeans[i] + colMeans[i + 1]) / 3; if (v < bv) { bv = v; best = i; } }
  // the gutter must be clearly darker than the page around it
  const side = (colMeans.slice(lo - 5 > 0 ? lo - 5 : 0, lo).concat(colMeans.slice(hi, hi + 5)));
  const ref = side.length ? side.reduce((a, b) => a + b, 0) / side.length : mean;
  return bv < ref - 18 ? best / n : null;
}
export function splitSpread(canvas) {
  const W = 300, k = W / canvas.width, H = Math.max(10, Math.round(canvas.height * k));
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(canvas, 0, 0, W, H);
  const d = x.getImageData(0, 0, W, H).data;
  const cols = new Array(W).fill(0);
  for (let j = Math.floor(H * 0.1); j < H * 0.9; j++) for (let i = 0; i < W; i++) { const p = (j * W + i) * 4; cols[i] += 0.299 * d[p] + 0.587 * d[p + 1] + 0.114 * d[p + 2]; }
  const rows = Math.floor(H * 0.9) - Math.floor(H * 0.1);
  const g = findGutter(cols.map(v => v / rows));
  const at = g ?? 0.5;
  return { found: g != null, pages: [crop(canvas, { x: 0, y: 0, w: at, h: 1 }), crop(canvas, { x: at, y: 0, w: 1 - at, h: 1 })] };
}

// ---------- checking a batch ----------
// Word-shingle similarity of two page texts, 0..1. Robust to OCR noise and line breaks.
export function shingles(t, k = 3) {
  const w = String(t || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);
  const s = new Set();
  for (let i = 0; i + k <= w.length; i++) s.add(w.slice(i, i + k).join(' '));
  return s;
}
export function similarity(a, b) {
  const A = shingles(a), B = shingles(b);
  if (!A.size || !B.size) return 0;
  let n = 0; for (const x of A) if (B.has(x)) n++;
  return n / Math.min(A.size, B.size);
}
// Pages in this batch that repeat each other or a page already saved: [{ i, with: 'batch'|'saved', other, page, score }]
export function findDuplicates(batch, saved = [], threshold = 0.6) {
  const out = [];
  for (let i = 0; i < batch.length; i++) {
    const t = batch[i].text; if (!t || t.length < 80) continue;
    for (let j = 0; j < i; j++) { const sc = similarity(t, batch[j].text); if (sc >= threshold) { out.push({ i, with: 'batch', other: j, score: sc }); break; } }
    for (const p of saved) {
      if (p.page_number != null && p.page_number === batch[i].pageNumber) continue;   // same page = a deliberate rescan
      const sc = similarity(t, p.body); if (sc >= threshold) { out.push({ i, with: 'saved', page: p.page_number, score: sc }); break; }
    }
  }
  return out;
}
// Page-number problems in the order you scanned: missing numbers, repeats, gaps, going backwards.
export function orderIssues(nums) {
  const issues = [];
  const seen = new Map();
  nums.forEach((n, i) => {
    if (n == null || n === '') { issues.push({ i, kind: 'missing', msg: `Photo ${i + 1} has no page number.` }); return; }
    if (seen.has(n)) issues.push({ i, kind: 'repeat', msg: `Page ${n} appears twice (photos ${seen.get(n) + 1} and ${i + 1}).` });
    else seen.set(n, i);
    const prev = nums.slice(0, i).reverse().find(x => x != null && x !== '');
    if (prev != null && n < prev) issues.push({ i, kind: 'backwards', msg: `Page ${n} comes after page ${prev} — are the photos in order?` });
    else if (prev != null && n > prev + 2) issues.push({ i, kind: 'gap', msg: `Pages ${prev + 1}–${n - 1} are missing between photos.` });
  });
  return issues;
}
// A plain-language reading of the OCR engine's confidence. It is the engine's guess, not a check of accuracy.
export function confidenceNote(conf) {
  if (conf == null) return '';
  if (conf >= 90) return `The reader was confident (${conf}%) — still give it a skim.`;
  if (conf >= 75) return `The reader was fairly sure (${conf}%) — check names, numbers and quotes.`;
  return `The reader was unsure (${conf}%) — check this page carefully or retake the photo.`;
}

// ---------- OCR ----------
let workerP = null;
async function worker(onProgress) {
  if (!workerP) {
    workerP = (async () => {
      const T = await import('https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.esm.min.js');
      const createWorker = T.createWorker || T.default.createWorker;
      return createWorker('eng', 1, { logger: m => worker._cb?.(m) });
    })();
    workerP.catch(() => { workerP = null; });
  }
  worker._cb = onProgress;
  return workerP;
}

export async function ocr(canvas, onProgress) {
  const w = await worker(m => { if (m.status === 'recognizing text') onProgress?.(m.progress); else onProgress?.(null, m.status); });
  const { data } = await w.recognize(canvas);
  return { text: tidy(data.text || ''), confidence: Math.round(data.confidence || 0) };
}

// Joins hyphenated line breaks and single line breaks inside paragraphs. Keeps paragraph breaks.
export function tidy(t) {
  return t.replace(/\r/g, '').replace(/(\w)-\n(\w)/g, '$1$2').replace(/[ \t]+\n/g, '\n')
    .split(/\n{2,}/).map(p => p.replace(/\n/g, ' ').replace(/\s{2,}/g, ' ').trim()).filter(Boolean).join('\n\n');
}

// A lone number at the very start or end of the page text is probably the printed page number.
export function guessPageNumber(text) {
  const parts = text.trim().split(/\n+/);
  for (const s of [parts[0], parts[parts.length - 1]]) {
    const m = (s || '').trim().match(/^(\d{1,4})\b|\b(\d{1,4})$/);
    if (m && (s || '').trim().length < 60) return +(m[1] || m[2]);
  }
  return null;
}

// Drops a paragraph that is only the printed page number (top or bottom of the page).
export function stripPageNumber(text) {
  const parts = text.split(/\n{2,}/);
  while (parts.length > 1 && /^\s*\d{1,4}\s*$/.test(parts[parts.length - 1])) parts.pop();
  while (parts.length > 1 && /^\s*\d{1,4}\s*$/.test(parts[0])) parts.shift();
  return parts.join('\n\n');
}

// ---------- barcode (ISBN) ----------
export async function readBarcode(canvas) {
  if ('BarcodeDetector' in window) {
    try {
      const det = new window.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a'] });
      const r = await det.detect(canvas);
      if (r[0]) return r[0].rawValue;
    } catch { /* fall back */ }
  }
  if (!window.ZXing) {
    await new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/umd/index.min.js'; s.onload = res; s.onerror = () => rej(new Error('Could not load the barcode reader.')); document.head.appendChild(s); });
  }
  const img = await loadImage(canvas.toDataURL('image/jpeg', 0.9));
  try { const r = await new window.ZXing.BrowserMultiFormatReader().decodeFromImageElement(img); return r.getText(); }
  catch { return null; }
}

// ---------- live camera ----------
export async function openCamera(video) {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('This browser cannot open the camera here. Use “Take or choose photos” instead.');
  const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 2560 }, height: { ideal: 1920 } }, audio: false });
  video.srcObject = stream; video.setAttribute('playsinline', ''); video.muted = true;
  await video.play();
  return () => stream.getTracks().forEach(t => t.stop());
}
