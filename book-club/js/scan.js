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

// Clarity boost for reading: grayscale + contrast stretch between the 2nd and 98th percentile.
export function enhance(canvas) {
  const c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(canvas, 0, 0);
  const img = x.getImageData(0, 0, c.width, c.height), d = img.data, n = d.length / 4;
  const hist = new Uint32Array(256), g = new Uint8ClampedArray(n);
  for (let i = 0; i < n; i++) { const v = (0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]) | 0; g[i] = v; hist[v]++; }
  let acc = 0, lo = 0, hi = 255;
  for (let i = 0; i < 256; i++) { acc += hist[i]; if (acc > n * 0.02) { lo = i; break; } }
  acc = 0; for (let i = 255; i >= 0; i--) { acc += hist[i]; if (acc > n * 0.02) { hi = i; break; } }
  const span = Math.max(1, hi - lo);
  for (let i = 0; i < n; i++) { const v = Math.max(0, Math.min(255, ((g[i] - lo) * 255) / span)); d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; }
  x.putImageData(img, 0, 0);
  return c;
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
