// North Pole map: enemy path, blocked areas, and decoration layout (world units).
import { WORLD } from './config.js';

export const PATH_WIDTH = 50; // drawn width of the snow path

// The path winds through the village toward Santa's workshop.
export const WAYPOINTS = [
  [-40, 140], [330, 140], [330, 400], [140, 400], [140, 730], [560, 730], [560, 260],
  [820, 260], [820, 610], [1080, 610], [1080, 160], [1360, 160], [1360, 520], [1220, 520],
  [1220, 790], [1430, 790],
];

export const WORKSHOP = { x: 1500, y: 760, w: 170, h: 150 };

// Decorations. b = blocking radius for tower placement (0 = can build over).
export const DECOR = [
  { t: 'sign', x: 230, y: 270, b: 22 },
  { t: 'house', x: 55, y: 560, b: 44 },
  { t: 'house', x: 690, y: 95, b: 46, v: 1 },
  { t: 'house', x: 960, y: 820, b: 46, v: 2 },
  { t: 'xmasTree', x: 690, y: 470, b: 40 },
  { t: 'pond', x: 1500, y: 360, rx: 85, ry: 55, b: 70 },
  { t: 'reindeer', x: 1480, y: 90, b: 26 },
  { t: 'reindeer', x: 1545, y: 135, b: 22, flip: true },
  { t: 'snowman', x: 40, y: 860, b: 20 },
  { t: 'snowman', x: 950, y: 450, b: 20 },
  { t: 'snowman', x: 1250, y: 340, b: 20 },
  { t: 'pine', x: 40, y: 290, b: 24, s: 1.1 }, { t: 'pine', x: 90, y: 250, b: 20, s: 0.8 },
  { t: 'pine', x: 470, y: 60, b: 22, s: 1 }, { t: 'pine', x: 520, y: 100, b: 18, s: 0.75 },
  { t: 'pine', x: 960, y: 60, b: 24, s: 1.1 }, { t: 'pine', x: 1010, y: 95, b: 18, s: 0.75 },
  { t: 'pine', x: 1210, y: 60, b: 18, s: 0.8 }, { t: 'pine', x: 1570, y: 560, b: 22, s: 1 },
  { t: 'pine', x: 1560, y: 230, b: 18, s: 0.8 }, { t: 'pine', x: 300, y: 860, b: 22, s: 1 },
  { t: 'pine', x: 700, y: 860, b: 22, s: 0.9 }, { t: 'pine', x: 1100, y: 860, b: 20, s: 0.85 },
  { t: 'pine', x: 420, y: 560, b: 18, s: 0.8 }, { t: 'pine', x: 30, y: 30, b: 18, s: 0.8 },
  { t: 'pine', x: 75, y: 70, b: 22, s: 1.2 }, { t: 'pine', x: 140, y: 40, b: 16, s: 0.8 }, { t: 'pine', x: 600, y: 40, b: 18, s: 0.9 },
  { t: 'pine', x: 1160, y: 85, b: 18, s: 0.9 }, { t: 'pine', x: 1290, y: 50, b: 16, s: 0.7 }, { t: 'pine', x: 1580, y: 40, b: 16, s: 0.8 },
  { t: 'pine', x: 1440, y: 230, b: 18, s: 0.9 }, { t: 'pine', x: 1590, y: 470, b: 16, s: 0.75 }, { t: 'pine', x: 1150, y: 410, b: 16, s: 0.8 },
  { t: 'pine', x: 30, y: 420, b: 16, s: 0.8 }, { t: 'pine', x: 30, y: 690, b: 18, s: 0.9 }, { t: 'pine', x: 380, y: 830, b: 16, s: 0.75 },
  { t: 'pine', x: 820, y: 860, b: 18, s: 0.9 }, { t: 'pine', x: 880, y: 820, b: 14, s: 0.65 }, { t: 'pine', x: 1180, y: 870, b: 14, s: 0.65 },
  { t: 'pine', x: 760, y: 560, b: 14, s: 0.7 }, { t: 'pine', x: 620, y: 560, b: 14, s: 0.65 }, { t: 'pine', x: 250, y: 800, b: 14, s: 0.6 },
  { t: 'snowman', x: 1000, y: 140, b: 18 }, { t: 'snowman', x: 460, y: 290, b: 18 },
  { t: 'gifts', x: 1340, y: 860, b: 0 }, { t: 'gifts', x: 760, y: 410, b: 0 }, { t: 'gifts', x: 70, y: 470, b: 0 }, { t: 'gifts', x: 1590, y: 650, b: 0 },
  { t: 'cane', x: 380, y: 190, b: 0 }, { t: 'cane', x: 610, y: 690, b: 0 }, { t: 'cane', x: 870, y: 300, b: 0 },
  { t: 'cane', x: 1130, y: 570, b: 0 }, { t: 'cane', x: 1300, y: 210, b: 0 },
  { t: 'elf', x: 1395, y: 690, b: 0 }, { t: 'elf', x: 760, y: 130, b: 0, v: 1 }, { t: 'elf', x: 235, y: 610, b: 0, v: 2 },
  { t: 'lamp', x: 380, y: 100, b: 10 }, { t: 'lamp', x: 1030, y: 650, b: 10 }, { t: 'lamp', x: 600, y: 300, b: 10 },
];

// --- Path geometry -----------------------------------------------------------
const segs = [];
let total = 0;
for (let i = 0; i < WAYPOINTS.length - 1; i++) {
  const [x1, y1] = WAYPOINTS[i], [x2, y2] = WAYPOINTS[i + 1];
  const len = Math.hypot(x2 - x1, y2 - y1);
  segs.push({ x1, y1, x2, y2, len, start: total, dx: (x2 - x1) / len, dy: (y2 - y1) / len });
  total += len;
}
export const PATH_LENGTH = total;
export const SEGMENTS = segs;

// Position (and heading) at a distance along the path.
export function pointAt(d, out = {}) {
  if (d <= 0) { const s = segs[0]; out.x = s.x1 + s.dx * d; out.y = s.y1 + s.dy * d; out.a = Math.atan2(s.dy, s.dx); return out; }
  let lo = 0, hi = segs.length - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (segs[mid].start <= d) lo = mid; else hi = mid - 1; }
  const s = segs[lo];
  const t = Math.min(d - s.start, s.len + (lo === segs.length - 1 ? 1e9 : 0));
  out.x = s.x1 + s.dx * t; out.y = s.y1 + s.dy * t; out.a = Math.atan2(s.dy, s.dx);
  return out;
}

// Shortest distance from a point to the path centerline, and the path distance there.
export function nearestOnPath(x, y) {
  let best = Infinity, bestD = 0;
  for (const s of segs) {
    let t = ((x - s.x1) * s.dx + (y - s.y1) * s.dy);
    t = Math.max(0, Math.min(s.len, t));
    const px = s.x1 + s.dx * t, py = s.y1 + s.dy * t;
    const d = Math.hypot(x - px, y - py);
    if (d < best) { best = d; bestD = s.start + t; }
  }
  return { dist: best, along: bestD };
}

// Can a tower with footprint radius r be placed at (x, y)?
export function placementBlocked(x, y, r, towers) {
  const m = 4;
  if (x < r + m || y < r + m || x > WORLD.W - r - m || y > WORLD.H - r - m) return 'edge';
  if (nearestOnPath(x, y).dist < PATH_WIDTH / 2 + r - 2) return 'path';
  const w = WORKSHOP;
  if (x > w.x - w.w / 2 - r && x < w.x + w.w / 2 + r && y > w.y - w.h / 2 - r && y < w.y + w.h / 2 + r) return 'decor';
  for (const d of DECOR) {
    if (!d.b) continue;
    if (Math.hypot(x - d.x, y - d.y) < d.b + r * 0.7) return 'decor';
  }
  for (const t of towers) {
    if (Math.hypot(x - t.x, y - t.y) < t.r + r - 2) return 'tower';
  }
  return null;
}
