// North Pole map: enemy path, blocked areas, and decoration layout (world units).
import { datan2, dhypot } from './dmath.js';
import { WORLD } from './config.js';

export const PATH_WIDTH = 50; // drawn width of the snow path

// Map 1 — North Pole Village: the path winds through the village toward Santa's workshop.
const VILLAGE_PATH = [
  [-40, 140], [330, 140], [330, 400], [140, 400], [140, 730], [560, 730], [560, 260],
  [820, 260], [820, 610], [1080, 610], [1080, 160], [1360, 160], [1360, 520], [1220, 520],
  [1220, 790], [1430, 790],
];
// Decorations. b = blocking radius for tower placement (0 = can build over).
const VILLAGE_DECOR = [
  { t: 'sign', x: 45, y: 215, b: 22 },
  { t: 'house', x: 55, y: 560, b: 44 },
  { t: 'house', x: 690, y: 95, b: 46, v: 1 },
  { t: 'house', x: 960, y: 820, b: 46, v: 2 },
  { t: 'xmasTree', x: 470, y: 845, b: 40 },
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

// Map 2 — Frozen Lake Crossing (unlocks at round 40): a shorter, tighter path
// around a big frozen lake you can't build on.
const LAKE_PATH = [
  [-40, 200], [260, 200], [260, 560], [560, 560], [560, 170], [900, 170], [900, 500],
  [1220, 500], [1220, 200], [1480, 200], [1480, 740], [1080, 740],
];
const LAKE_DECOR = [
  { t: 'pond', x: 640, y: 765, rx: 200, ry: 85, b: 1, ell: true },
  { t: 'pond', x: 1350, y: 610, rx: 62, ry: 44, b: 1, ell: true },
  { t: 'sign', x: 120, y: 110, b: 22 },
  { t: 'house', x: 110, y: 400, b: 44, v: 1 },
  { t: 'house', x: 1060, y: 85, b: 46 },
  { t: 'house', x: 1330, y: 845, b: 40, v: 2 },
  { t: 'xmasTree', x: 730, y: 380, b: 40 },
  { t: 'reindeer', x: 380, y: 760, b: 26 },
  { t: 'reindeer', x: 300, y: 830, b: 22, flip: true },
  { t: 'snowman', x: 1060, y: 330, b: 20 }, { t: 'snowman', x: 400, y: 330, b: 20 }, { t: 'snowman', x: 1580, y: 420, b: 18 },
  { t: 'pine', x: 40, y: 40, b: 20, s: 1 }, { t: 'pine', x: 380, y: 60, b: 20, s: 1.1 }, { t: 'pine', x: 440, y: 100, b: 16, s: 0.7 },
  { t: 'pine', x: 720, y: 60, b: 20, s: 1 }, { t: 'pine', x: 1300, y: 60, b: 20, s: 1.1 }, { t: 'pine', x: 1570, y: 60, b: 16, s: 0.8 },
  { t: 'pine', x: 40, y: 620, b: 20, s: 1 }, { t: 'pine', x: 60, y: 860, b: 20, s: 1.1 }, { t: 'pine', x: 160, y: 700, b: 16, s: 0.75 },
  { t: 'pine', x: 1580, y: 860, b: 20, s: 1 }, { t: 'pine', x: 1580, y: 280, b: 16, s: 0.8 }, { t: 'pine', x: 920, y: 860, b: 18, s: 0.9 },
  { t: 'pine', x: 1150, y: 860, b: 16, s: 0.75 }, { t: 'pine', x: 770, y: 250, b: 14, s: 0.65 }, { t: 'pine', x: 1100, y: 400, b: 14, s: 0.65 },
  { t: 'gifts', x: 800, y: 440, b: 0 }, { t: 'gifts', x: 1300, y: 700, b: 0 }, { t: 'gifts', x: 60, y: 300, b: 0 },
  { t: 'cane', x: 310, y: 250, b: 0 }, { t: 'cane', x: 610, y: 520, b: 0 }, { t: 'cane', x: 950, y: 220, b: 0 },
  { t: 'cane', x: 1270, y: 450, b: 0 }, { t: 'cane', x: 1430, y: 690, b: 0 },
  { t: 'lamp', x: 310, y: 610, b: 10 }, { t: 'lamp', x: 850, y: 120, b: 10 }, { t: 'lamp', x: 1530, y: 160, b: 10 },
  { t: 'elf', x: 330, y: 650, b: 0 }, { t: 'elf', x: 1300, y: 300, b: 0, v: 1 }, { t: 'elf', x: 1000, y: 610, b: 0, v: 2 },
];

// Map 3 — Candy Cane Lane (unlocks at round 50): a frosting-pink candy land with a
// peppermint road, gumdrops, lollipop trees and a chocolate pond.
const CANDY_PATH = [
  [200, -140], [200, 280], [500, 280], [500, 110], [820, 110], [820, 430], [1180, 430],
  [1180, 140], [1460, 140], [1460, 560], [1000, 560], [1000, 780], [380, 780], [380, 560], [225, 560],
];
const CANDY_DECOR = [
  { t: 'choco', x: 1280, y: 755, rx: 122, ry: 56, b: 1, ell: true },
  { t: 'sign', x: 90, y: 110, b: 22, v: 'candy' },
  { t: 'house', x: 95, y: 290, b: 44, v: 1 },
  { t: 'house', x: 1500, y: 835, b: 44 },
  { t: 'house', x: 700, y: 860, b: 40, v: 2 },
  { t: 'lollitree', x: 1560, y: 330, b: 26, v: 0 }, { t: 'lollitree', x: 1555, y: 640, b: 24, v: 1 },
  { t: 'lollitree', x: 60, y: 830, b: 24, v: 2 }, { t: 'lollitree', x: 330, y: 40, b: 22, v: 1 },
  { t: 'lollitree', x: 1050, y: 40, b: 22, v: 0 }, { t: 'lollitree', x: 940, y: 860, b: 22, v: 2 },
  { t: 'lollitree', x: 40, y: 450, b: 20, v: 0 },
  { t: 'gumdrop', x: 660, y: 45, b: 18, v: 0 }, { t: 'gumdrop', x: 705, y: 65, b: 14, v: 2, s: 0.75 },
  { t: 'gumdrop', x: 1590, y: 60, b: 18, v: 1 }, { t: 'gumdrop', x: 520, y: 860, b: 18, v: 3 },
  { t: 'gumdrop', x: 1100, y: 830, b: 16, v: 0 }, { t: 'gumdrop', x: 1590, y: 480, b: 14, v: 1, s: 0.8 },
  { t: 'gumdrop', x: 1310, y: 60, b: 16, v: 3 }, { t: 'gumdrop', x: 25, y: 650, b: 14, v: 2, s: 0.8 },
  { t: 'cupcake', x: 1410, y: 610, b: 20 }, { t: 'cupcake', x: 260, y: 860, b: 20 }, { t: 'cupcake', x: 900, y: 40, b: 18 },
  { t: 'mint', x: 1060, y: 620, b: 0 }, { t: 'mint', x: 380, y: 850, b: 0 }, { t: 'mint', x: 1210, y: 860, b: 0 },
  { t: 'mint', x: 1540, y: 200, b: 0 }, { t: 'mint', x: 140, y: 30, b: 0 },
  { t: 'cane', x: 1120, y: 600, b: 0 }, { t: 'cane', x: 820, y: 850, b: 0 }, { t: 'cane', x: 1520, y: 420, b: 0 },
  { t: 'cane', x: 590, y: 70, b: 0 }, { t: 'cane', x: 160, y: 420, b: 0 },
  { t: 'elf', x: 1380, y: 800, b: 0 }, { t: 'elf', x: 760, y: 50, b: 0, v: 1 }, { t: 'elf', x: 300, y: 720, b: 0, v: 2 },
];

// Map 4 — Reindeer Ranch (unlocks at round 60): Santa's snowy ranch where the
// reindeer live and train. Winding trails, barns, hay, feeding troughs, frozen
// ponds, and fenced paddocks inside the trail loops that make natural tower spots.
const RANCH_PATH = [
  [-140, 140], [310, 140], [455, 285], [445, 630], [185, 630], [185, 860], [550, 860], [550, 720],
  [745, 785], [745, 180], [985, 200], [960, 720], [1110, 715], [1130, 150], [1440, 155], [1550, 345],
  [1560, 790], [1430, 860], [1370, 860], [1370, 775], [1338, 775],
];
const RANCH_DECOR = [
  // paddock fences (no-block; they frame the open ground inside the trail loops)
  { t: 'pen', x: 300, y: 385, b: 0, keep: true, pts: [[210, 200], [290, 200], [390, 300], [385, 570], [210, 570]] },
  { t: 'pen', x: 855, y: 455, b: 0, keep: true, pts: [[800, 250], [920, 262], [905, 660], [800, 660]] },
  { t: 'pen', x: 1340, y: 430, b: 0, keep: true, pts: [[1190, 215], [1400, 215], [1490, 370], [1500, 640], [1190, 640]] },
  { t: 'pen', x: 368, y: 745, b: 0, keep: true, pts: [[245, 690], [490, 690], [490, 800], [245, 800]] },
  // barns
  { t: 'stable', x: 100, y: 395, b: 62, s: 0.8 },
  // feeding stations, hay and reindeer
  { t: 'trough', x: 330, y: 45, b: 22 }, { t: 'trough', x: 1250, y: 60, b: 20 },
  { t: 'hay', x: 120, y: 60, b: 16 }, { t: 'hay', x: 205, y: 72, b: 16, v: 1 }, { t: 'hay', x: 560, y: 60, b: 16 },
  { t: 'hay', x: 625, y: 92, b: 14, v: 1, s: 0.85 }, { t: 'hay', x: 850, y: 100, b: 14 }, { t: 'hay', x: 1180, y: 62, b: 14, v: 1 },
  { t: 'hay', x: 1360, y: 70, b: 16 }, { t: 'hay', x: 1575, y: 245, b: 14, v: 1, s: 0.85 }, { t: 'hay', x: 640, y: 870, b: 14 },
  { t: 'deer', x: 430, y: 70, b: 14 }, { t: 'deer', x: 905, y: 60, b: 14, flip: true }, { t: 'deer', x: 1010, y: 95, b: 14 },
  { t: 'deer', x: 1510, y: 60, b: 14, flip: true }, { t: 'deer', x: 60, y: 250, b: 14, flip: true }, { t: 'deer', x: 55, y: 565, b: 14 },
  // frozen pond, tree, lanterns and the sign
  { t: 'pond', x: 80, y: 760, rx: 45, ry: 80, b: 1, ell: true },
  { t: 'xmasTree', x: 1570, y: 110, b: 30 },
  { t: 'lamp', x: 20, y: 610, b: 0 }, { t: 'lamp', x: 1590, y: 700, b: 0 }, { t: 'lamp', x: 700, y: 40, b: 0 },
  { t: 'sign', x: 40, y: 60, b: 22 },
];

export const MAPS = {
  village: { id: 'village', name: 'North Pole Village', blurb: 'A long, winding path through the village.', unlockRound: 0,
    theme: 'snow', path: VILLAGE_PATH, workshop: { x: 1500, y: 760, w: 170, h: 150 }, decor: VILLAGE_DECOR },
  lake: { id: 'lake', name: 'Frozen Lake Crossing', blurb: 'A shorter path around a frozen lake. Less room, less time.', unlockRound: 40,
    theme: 'ice', path: LAKE_PATH, workshop: { x: 990, y: 745, w: 170, h: 150, flip: true }, decor: LAKE_DECOR },
  candy: { id: 'candy', name: 'Candy Cane Lane', blurb: 'A peppermint road through candy land, past a chocolate pond.', unlockRound: 50,
    theme: 'candy', path: CANDY_PATH, workshop: { x: 130, y: 590, w: 170, h: 150, flip: true }, decor: CANDY_DECOR },
  ranch: { id: 'ranch', name: 'Reindeer Ranch', blurb: 'Winding trails through Santa\'s reindeer ranch. Fenced paddocks make great tower spots.', unlockRound: 60,
    theme: 'ranch', path: RANCH_PATH, workshop: { x: 1250, y: 775, w: 170, h: 150, flip: true }, decor: RANCH_DECOR },
};
export const MAP_ORDER = ['village', 'lake', 'candy', 'ranch'];

// Is a point inside a pocket of the track (path on at least 3 of 4 sides)?
// Nothing decorative is allowed there, so those spots stay open for towers.
function insideTrack(x, y, path) {
  let hits = 0;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    let hit = false;
    for (let i = 0; i < path.length - 1 && !hit; i++) {
      const [x1, y1] = path[i], [x2, y2] = path[i + 1];
      if (dx) { // horizontal ray hits vertical-ish segment
        if ((y1 - y) * (y2 - y) > 0 || y1 === y2) continue;
        const xi = x1 + ((y - y1) / (y2 - y1)) * (x2 - x1);
        if ((xi - x) * dx > 0) hit = true;
      } else {
        if ((x1 - x) * (x2 - x) > 0 || x1 === x2) continue;
        const yi = y1 + ((x - x1) / (x2 - x1)) * (y2 - y1);
        if ((yi - y) * dy > 0) hit = true;
      }
    }
    if (hit) hits++;
  }
  return hits >= 3;
}
for (const m of Object.values(MAPS)) m.decor = m.decor.filter((d) => d.keep || !insideTrack(d.x, d.y, m.path));

export let MAP = MAPS.village;
export let WAYPOINTS = MAP.path;
export let WORKSHOP = MAP.workshop;
export let DECOR = MAP.decor;

// --- Path geometry -----------------------------------------------------------
let segs = [];
export let PATH_LENGTH = 0;
export let SEGMENTS = segs;
function buildSegments() {
  segs = []; let total = 0;
  for (let i = 0; i < WAYPOINTS.length - 1; i++) {
    const [x1, y1] = WAYPOINTS[i], [x2, y2] = WAYPOINTS[i + 1];
    const len = dhypot(x2 - x1, y2 - y1);
    segs.push({ x1, y1, x2, y2, len, start: total, dx: (x2 - x1) / len, dy: (y2 - y1) / len });
    total += len;
  }
  PATH_LENGTH = total; SEGMENTS = segs;
}
buildSegments();

// Switch the active map (only one game runs at a time).
export function setMap(id) {
  MAP = MAPS[id] || MAPS.village;
  WAYPOINTS = MAP.path; WORKSHOP = MAP.workshop; DECOR = MAP.decor;
  buildSegments();
  return MAP;
}

// Position (and heading) at a distance along the path.
export function pointAt(d, out = {}) {
  if (d <= 0) { const s = segs[0]; out.x = s.x1 + s.dx * d; out.y = s.y1 + s.dy * d; out.a = datan2(s.dy, s.dx); return out; }
  let lo = 0, hi = segs.length - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (segs[mid].start <= d) lo = mid; else hi = mid - 1; }
  const s = segs[lo];
  const t = Math.min(d - s.start, s.len + (lo === segs.length - 1 ? 1e9 : 0));
  out.x = s.x1 + s.dx * t; out.y = s.y1 + s.dy * t; out.a = datan2(s.dy, s.dx);
  return out;
}

// Shortest distance from a point to the path centerline, and the path distance there.
export function nearestOnPath(x, y) {
  let best = Infinity, bestD = 0;
  for (const s of segs) {
    let t = ((x - s.x1) * s.dx + (y - s.y1) * s.dy);
    t = Math.max(0, Math.min(s.len, t));
    const px = s.x1 + s.dx * t, py = s.y1 + s.dy * t;
    const d = dhypot(x - px, y - py);
    if (d < best) { best = d; bestD = s.start + t; }
  }
  return { dist: best, along: bestD };
}

// Can a tower with footprint radius r be placed at (x, y)?
// How far past the map border towers may be placed (the forest edge shown on wide or tall screens).
export const EDGE_OUT = 220;
// Only big buildings and ponds stop a tower; everything else is scenery a tower can stand on.
const BLOCKERS = new Set(['house', 'stable', 'pond', 'choco']);
export function placementBlocked(x, y, r, towers) {
  // Towers can go anywhere you can see, even past the border into the forest edge.
  if (x < -EDGE_OUT || y < -EDGE_OUT || x > WORLD.W + EDGE_OUT || y > WORLD.H + EDGE_OUT) return 'edge';
  if (nearestOnPath(x, y).dist < PATH_WIDTH / 2 + r - 2) return 'path';
  const w = WORKSHOP;
  if (x > w.x - w.w / 2 - r && x < w.x + w.w / 2 + r && y > w.y - w.h / 2 - r && y < w.y + w.h / 2 + r) return 'decor';
  for (const d of DECOR) {
    if (!d.b || !BLOCKERS.has(d.t)) continue; // small things (trees, hay, candy...) never block
    if (d.ell) {
      const ex = (x - d.x) / (d.rx + 8 + r * 0.6), ey = (y - d.y) / (d.ry + 8 + r * 0.6);
      if (ex * ex + ey * ey < 1) return 'decor';
    } else if (dhypot(x - d.x, y - d.y) < d.b + r * 0.7) return 'decor';
  }
  for (const t of towers) {
    if (dhypot(x - t.x, y - t.y) < t.r + r - 2) return 'tower';
  }
  return null;
}
