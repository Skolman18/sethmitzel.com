// Board art in the style of the tower figurines: soft 3D lighting from the
// top-left, stone bases, puffy snow, grass tufts. Drawn once into the
// background image, so it can afford gradients and detail.
import { WORLD } from './config.js';
import { WAYPOINTS, PATH_WIDTH, PATH_LENGTH, pointAt, nearestOnPath, DECOR, WORKSHOP } from './map.js';

const TAU = Math.PI * 2;
const { W, H } = WORLD;

// Shared by the cached scenery and the animated lights above it.
export const scenery = {};
export async function loadScenery() {
  await Promise.all(['fir', 'cottage', 'north-pole', 'snowman'].map(async name => {
    const img = new Image();
    img.src = 'art/' + name + '.webp';
    try {
      await img.decode();
      scenery[name] = img;
    } catch { /* Keep the procedural version if an asset is unavailable. */ }
  }));
}

let seed = 11;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

function lin(c, x0, y0, x1, y1, stops) { const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach(([o, col]) => g.addColorStop(o, col)); return g; }
function rad(c, x, y, r, stops, ox = -0.35, oy = -0.4) { const g = c.createRadialGradient(x + r * ox, y + r * oy, r * 0.05, x, y, r); stops.forEach(([o, col]) => g.addColorStop(o, col)); return g; }
function ell(c, x, y, rx, ry, fill, rot = 0) { c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, TAU); c.fillStyle = fill; c.fill(); }
function softShadow(c, x, y, rx, ry, a = 0.22) {
  const g = c.createRadialGradient(x, y, 0, x, y, rx);
  g.addColorStop(0, `rgba(40,60,95,${a})`); g.addColorStop(1, 'rgba(40,60,95,0)');
  c.save(); c.translate(x, y); c.scale(1, ry / rx); c.translate(-x, -y);
  c.fillStyle = g; c.beginPath(); c.arc(x, y, rx, 0, TAU); c.fill(); c.restore();
}

// ---------------------------------------------------------------- ground
export function drawGround(c, bleed, theme = 'snow', turn = 0) {
  seed = 11;
  if (theme === 'candy') return candyGround(c, bleed);
  if (theme === 'ranch') return ranchGround(c, bleed);
  c.fillStyle = theme === 'ice' ? lin(c, 0, 0, W, H, [[0, '#eef6fd'], [0.5, '#e2eff9'], [1, '#d3e5f3']]) : lin(c, 0, 0, W, H, [[0, '#fff7ee'], [0.5, '#e0ecfb'], [1, '#bfd4ed']]);
  c.fillRect(-bleed, -bleed, W + bleed * 2, H + bleed * 2);
  // broad, quiet light and shade so the snow isn't one flat sheet
  for (let i = 0; i < 46; i++) {
    const x = -bleed + rnd() * (W + bleed * 2), y = -bleed + rnd() * (H + bleed * 2), r = 90 + rnd() * 150;
    const lit = i % 2, g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, lit ? 'rgba(255,255,255,.55)' : 'rgba(118,154,207,.16)'); g.addColorStop(1, lit ? 'rgba(255,255,255,0)' : 'rgba(118,154,207,0)');
    c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 150; i++) drift(c, -bleed + rnd() * (W + bleed * 2), -bleed + rnd() * (H + bleed * 2), 26 + rnd() * 60, turn);
  // sparkles
  for (let i = 0; i < 4800; i++) {
    const x = rnd() * W, y = rnd() * H;
    c.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,.85)' : `rgba(170,195,225,${0.25 + rnd() * 0.25})`;
    c.fillRect(x, y, 1.6, 1.6);
  }
}

// A wind-blown ridge: a crisp lit crest with a soft blue shadow falling below it.
function drift(c, x, y, w, turn) {
  const h = w * 0.2;
  c.save(); c.translate(x, y); c.rotate(-turn - 0.12 + rnd() * 0.24);
  const crest = () => { c.moveTo(-w, 0); c.bezierCurveTo(-w * 0.5, -h * 1.3, w * 0.25, -h * 1.1, w, 0); };
  c.beginPath(); crest(); c.bezierCurveTo(w * 0.4, h * 0.9, -w * 0.4, h * 1.1, -w, 0);
  c.fillStyle = lin(c, 0, -h, 0, h, [[0, 'rgba(112,146,196,.24)'], [1, 'rgba(112,146,196,0)']]); c.fill();
  c.beginPath(); crest(); c.lineWidth = 2.2; c.lineCap = 'round';
  c.strokeStyle = lin(c, -w, 0, w, 0, [[0, 'rgba(255,255,255,0)'], [0.45, 'rgba(255,255,255,.95)'], [1, 'rgba(255,255,255,0)']]); c.stroke();
  c.restore();
}

// Candy land: strawberry-frosting ground covered in sprinkles.
const SPRINKLES = ['#ff5d8f', '#ffd23f', '#3ec7a8', '#59a5ff', '#b67cff', '#ffffff', '#ff8a3d'];
function candyGround(c, bleed) {
  c.fillStyle = lin(c, 0, 0, W, H, [[0, '#ffeaf2'], [0.5, '#fddbe8'], [1, '#f8cadd']]);
  c.fillRect(-bleed, -bleed, W + bleed * 2, H + bleed * 2);
  for (let i = 0; i < 80; i++) { // soft frosting swirls
    const x = -bleed + rnd() * (W + bleed * 2), y = -bleed + rnd() * (H + bleed * 2), r = 40 + rnd() * 110;
    const sh = c.createRadialGradient(x + r * 0.25, y + r * 0.3, 0, x + r * 0.25, y + r * 0.3, r);
    sh.addColorStop(0, 'rgba(214,120,160,.18)'); sh.addColorStop(1, 'rgba(214,120,160,0)');
    c.fillStyle = sh; c.fillRect(x - r, y - r, r * 2.6, r * 2.6);
    const hl = c.createRadialGradient(x - r * 0.25, y - r * 0.3, 0, x - r * 0.25, y - r * 0.3, r * 0.9);
    hl.addColorStop(0, 'rgba(255,250,252,.8)'); hl.addColorStop(1, 'rgba(255,250,252,0)');
    c.fillStyle = hl; c.fillRect(x - r * 1.2, y - r * 1.2, r * 2, r * 2);
  }
  for (let i = 0; i < 1100; i++) { // sprinkles
    const x = -bleed + rnd() * (W + bleed * 2), y = -bleed + rnd() * (H + bleed * 2);
    c.save(); c.translate(x, y); c.rotate(rnd() * Math.PI);
    c.fillStyle = 'rgba(150,60,100,.18)'; c.beginPath(); c.roundRect(-3, -0.2, 7, 2.6, 1.3); c.fill();
    c.fillStyle = SPRINKLES[Math.floor(rnd() * SPRINKLES.length)]; c.beginPath(); c.roundRect(-3.5, -1.3, 7, 2.6, 1.3); c.fill();
    c.restore();
  }
}

export function drawGrassTufts(c, theme = 'snow', turn = 0) {
  if (theme === 'candy') return;
  seed = 23;
  for (let i = 0; i < 160; i++) {
    const x = 10 + rnd() * (W - 20), y = 10 + rnd() * (H - 20);
    if (nearestOnPath(x, y).dist < PATH_WIDTH / 2 + 26) continue;
    if (Math.abs(x - WORKSHOP.x) < 110 && Math.abs(y - WORKSHOP.y) < 110) continue;
    if (DECOR.some((d) => d.ell && ((x - d.x) / (d.rx + 10)) ** 2 + ((y - d.y) / (d.ry + 10)) ** 2 < 1)) continue;
    c.save(); c.translate(x, y); c.rotate(-turn); // stand upright when the map is turned
    tuft(c, 0, 0, 0.7 + rnd() * 0.6);
    c.restore();
  }
}
function tuft(c, x, y, s) {
  c.save(); c.translate(x, y); c.scale(s, s);
  ell(c, 0, 1, 7, 2.4, 'rgba(120,150,185,.25)');
  const blades = [[-4, -9, -0.35], [-1, -12, -0.1], [2, -10, 0.2], [5, -7, 0.45]];
  for (const [bx, h, lean] of blades) {
    c.beginPath(); c.moveTo(bx - 1.4, 0); c.quadraticCurveTo(bx + lean * 6, h * 0.5, bx + lean * 9, h); c.quadraticCurveTo(bx + lean * 4, h * 0.5, bx + 1.4, 0); c.closePath();
    c.fillStyle = lin(c, 0, 0, 0, h, [[0, '#3f7d34'], [1, '#8fcf6a']]); c.fill();
  }
  ell(c, 0, 0.5, 6, 1.8, '#ffffff');
  c.restore();
}

// ---------------------------------------------------------------- path
// Traces a line `off` pixels to the side of the path, with rounded corners.
function sideLine(c, off, radius = 26) {
  const w = WAYPOINTS, n = w.length, pts = [];
  const dir = (i) => { const dx = w[i + 1][0] - w[i][0], dy = w[i + 1][1] - w[i][1], l = Math.hypot(dx, dy) || 1; return [dx / l, dy / l]; };
  for (let i = 0; i < n; i++) {
    const a = dir(Math.max(0, i - 1)), b = dir(Math.min(n - 2, i));
    const k = Math.max(0.35, 1 + a[0] * b[0] + a[1] * b[1]);
    pts.push([w[i][0] - ((a[1] + b[1]) / k) * off, w[i][1] + ((a[0] + b[0]) / k) * off]);
  }
  c.beginPath(); c.moveTo(...pts[0]);
  for (let i = 1; i < n - 1; i++) {
    const cross = dir(i - 1)[0] * dir(i)[1] - dir(i - 1)[1] * dir(i)[0];
    c.arcTo(...pts[i], ...pts[i + 1], Math.max(4, radius - Math.sign(cross) * off));
  }
  c.lineTo(...pts[n - 1]);
}
export function drawPath(c, theme = 'snow', turn = 0) {
  if (theme === 'candy') return candyPath(c);
  if (theme === 'ranch') return ranchPath(c);
  const ice = theme === 'ice';
  const trace = () => { c.beginPath(); WAYPOINTS.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); };
  c.lineJoin = 'round'; c.lineCap = 'round';
  // soft drop shadow around the trench
  c.save(); c.shadowColor = 'rgba(50,75,110,.35)'; c.shadowBlur = 18; c.shadowOffsetX = 4; c.shadowOffsetY = 6;
  trace(); c.strokeStyle = '#92acc9'; c.lineWidth = PATH_WIDTH + 20; c.stroke(); c.restore();
  // packed-snow trail, sunken: shaded under the upper-left bank, lit toward the middle
  trace(); c.strokeStyle = ice ? '#7fb2d4' : '#6d8bb0'; c.lineWidth = PATH_WIDTH + 2; c.stroke();
  const bed = ice ? ['#9ccbe6', '#b5dbf0', '#cbe8f8', '#dcf2fc'] : ['#93b3d2', '#abc8e1', '#c0d8eb', '#d2e4f2'];
  bed.forEach((col, i) => { c.save(); c.translate(1 + i * 0.9, 1.5 + i * 1.1); trace(); c.strokeStyle = col; c.lineWidth = PATH_WIDTH - 5 - i * 8; c.stroke(); c.restore(); });
  // churned-up snow: little lumps, each with a lit top and a shaded underside
  seed = 31;
  for (let d = 0; d < PATH_LENGTH; d += 3.2) {
    const p = pointAt(d), o = (rnd() - 0.5) * (PATH_WIDTH - 16), r = 0.8 + rnd() * 2.2;
    const x = p.x - Math.sin(p.a) * o, y = p.y + Math.cos(p.a) * o;
    ell(c, x + 0.7, y + 0.9, r * 1.3, r * 0.8, 'rgba(82,116,162,.26)');
    ell(c, x, y, r * 1.2, r * 0.7, 'rgba(255,255,255,.62)');
  }
  if (ice) { // glints on the ice
    seed = 9;
    for (let d = 20; d < PATH_LENGTH; d += 46) { const p = pointAt(d); const o = (rnd() - 0.5) * 20; c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 2; c.beginPath(); c.moveTo(p.x - Math.sin(p.a) * o - 6, p.y + Math.cos(p.a) * o - 3); c.lineTo(p.x - Math.sin(p.a) * o + 5, p.y + Math.cos(p.a) * o + 2); c.stroke(); }
  }
  // sled runner grooves
  c.lineCap = 'round';
  for (const off of [-10, 10]) {
    c.save(); c.translate(0.9, 1.2); sideLine(c, off); c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 2.6; c.stroke(); c.restore();
    sideLine(c, off); c.strokeStyle = 'rgba(92,126,172,.5)'; c.lineWidth = 2.2; c.stroke();
  }
  // cobblestone borders, like the stone rims on the figurine bases
  seed = 5;
  const stones = [];
  for (let d = -10; d <= PATH_LENGTH + 10; d += 13) {
    const p = pointAt(d);
    for (const side of [-1, 1]) {
      const off = side * (PATH_WIDTH / 2 + 5);
      const x = p.x - Math.sin(p.a) * off + (rnd() - 0.5) * 3, y = p.y + Math.cos(p.a) * off + (rnd() - 0.5) * 3;
      // skip stones that would sit inside the path at corners
      if (nearestOnPath(x, y).dist < PATH_WIDTH / 2 - 2) continue;
      stones.push({ x, y, r: 6 + rnd() * 3.5, a: p.a + (rnd() - 0.5) * 0.6, t: rnd() });
    }
  }
  // the outside of each corner, which the walk above skips past
  for (let i = 1; i < WAYPOINTS.length - 1; i++) {
    const [x, y] = WAYPOINTS[i], [ax, ay] = WAYPOINTS[i - 1], [bx, by] = WAYPOINTS[i + 1];
    const a1 = Math.atan2(y - ay, x - ax), a2 = Math.atan2(by - y, bx - x);
    const bend = Math.atan2(Math.sin(a2 - a1), Math.cos(a2 - a1));
    const R = PATH_WIDTH / 2 + 5, side = bend > 0 ? -1 : 1, n = Math.round((Math.abs(bend) * R) / 13);
    for (let k = 1; k < n; k++) {
      const a = a1 + (bend * k) / n;
      stones.push({ x: x - Math.sin(a) * R * side + rnd() * 2, y: y + Math.cos(a) * R * side + rnd() * 2, r: 6 + rnd() * 3, a: a + (rnd() - 0.5) * 0.4, t: rnd() });
    }
  }
  const depth = turn ? (s) => s.x : (s) => s.y;
  stones.sort((a, b) => depth(a) - depth(b));
  for (const s of stones) stone(c, s);
  // snow caps on some stones, always on the side facing up the screen
  for (const s of stones) if (s.t < 0.62) { c.save(); c.translate(s.x, s.y); c.rotate(-turn); snowCap(c, -1, -s.r * 0.55, s.r * 0.95); c.restore(); }
  // start arrows
  for (const d of [70, 170]) {
    const p = pointAt(d);
    c.save(); c.translate(p.x, p.y); c.rotate(p.a);
    c.fillStyle = 'rgba(196,30,58,.75)'; c.beginPath(); c.moveTo(11, 0); c.lineTo(-6, -9); c.lineTo(-6, 9); c.fill();
    c.restore();
  }
}
// Candy land: a peppermint-striped frosting road edged with gumdrops.
function candyPath(c) {
  const trace = () => { c.beginPath(); WAYPOINTS.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); };
  c.lineJoin = 'round'; c.lineCap = 'round';
  c.save(); c.shadowColor = 'rgba(120,40,70,.35)'; c.shadowBlur = 18; c.shadowOffsetX = 4; c.shadowOffsetY = 6;
  trace(); c.strokeStyle = '#7a3e22'; c.lineWidth = PATH_WIDTH + 18; c.stroke(); c.restore(); // chocolate edge
  trace(); c.strokeStyle = '#5c2c16'; c.lineWidth = PATH_WIDTH + 8; c.stroke();
  trace(); c.strokeStyle = '#fff7fb'; c.lineWidth = PATH_WIDTH; c.stroke(); // white candy road
  c.save(); trace(); c.lineCap = 'butt'; c.setLineDash([12, 14]); c.strokeStyle = '#e8304f'; c.lineWidth = PATH_WIDTH - 6; c.stroke(); c.restore();
  c.save(); c.translate(-2, -3); trace(); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = PATH_WIDTH - 26; c.stroke(); c.restore();
  // gumdrop border
  seed = 5;
  const drops = [];
  for (let d = -10; d <= PATH_LENGTH + 10; d += 16) {
    const p = pointAt(d);
    for (const side of [-1, 1]) {
      const off = side * (PATH_WIDTH / 2 + 10);
      const x = p.x - Math.sin(p.a) * off, y = p.y + Math.cos(p.a) * off;
      if (nearestOnPath(x, y).dist < PATH_WIDTH / 2 + 4) continue;
      drops.push({ x, y, r: 5 + rnd() * 1.6, col: GUM[Math.floor(rnd() * GUM.length)] });
    }
  }
  drops.sort((a, b) => a.y - b.y);
  for (const g of drops) {
    ell(c, g.x + 1.5, g.y + 2.5, g.r * 1.1, g.r * 0.6, 'rgba(110,30,60,.25)');
    c.beginPath(); c.ellipse(g.x, g.y, g.r, g.r * 0.9, 0, 0, TAU);
    c.fillStyle = rad(c, g.x, g.y, g.r * 1.2, [[0, '#ffffff'], [0.25, g.col], [1, shade(g.col)]]); c.fill();
  }
  for (const d of [170, 270]) {
    const p = pointAt(d);
    c.save(); c.translate(p.x, p.y); c.rotate(p.a);
    c.fillStyle = 'rgba(31,122,60,.85)'; c.beginPath(); c.moveTo(11, 0); c.lineTo(-6, -9); c.lineTo(-6, 9); c.fill();
    c.restore();
  }
}
const GUM = ['#ff4f7b', '#ffcf33', '#38c172', '#4aa3ff', '#a66bff', '#ff8a3d'];

// Mostly cool grey, with a few warmer stones so the wall doesn't look stamped out.
const STONE = [
  [[0, '#d5dae1'], [0.55, '#9aa3af'], [1, '#626b78']],
  [[0, '#c6ccd6'], [0.55, '#8791a0'], [1, '#555f6e']],
  [[0, '#dcd6d0'], [0.55, '#a79f98'], [1, '#6d655f']],
];
function stone(c, s) {
  c.save(); c.translate(s.x, s.y); c.rotate(s.a);
  ell(c, 1.5, 2.5, s.r * 1.25, s.r * 0.85, 'rgba(40,55,80,.28)');
  c.beginPath(); c.roundRect(-s.r * 1.2, -s.r * 0.8, s.r * 2.4, s.r * 1.6, s.r * 0.6);
  c.fillStyle = rad(c, 0, 0, s.r * 1.4, STONE[Math.floor((s.t * 97) % STONE.length)]); c.fill();
  c.strokeStyle = 'rgba(60,68,80,.35)'; c.lineWidth = 0.8; c.stroke();
  c.restore();
}
function snowCap(c, x, y, r) {
  c.beginPath();
  c.ellipse(x, y, r, r * 0.55, 0, Math.PI, TAU); c.quadraticCurveTo(x + r * 0.4, y + r * 0.35, x - r, y);
  c.fillStyle = rad(c, x, y - r * 0.2, r, [[0, '#ffffff'], [1, '#dbe6f2']]); c.fill();
}

// ---------------------------------------------------------------- decor
export function drawDecor3D(c, d) {
  c.save(); c.translate(d.x, d.y);
  if (d.flip) c.scale(-1, 1);
  // Source rectangles exclude the transparent render margins. Destination
  // rectangles match the original scenery's visible bounds in world units.
  if (d.t === 'snowman' && scenery.snowman) {
    softShadow(c, 5.2, 23.4, 23.4, 7.8, .3);
    c.drawImage(scenery.snowman, 21.5, 8, 101, 125.5, -15.6, -27.4, 31.2, 53.4);
    c.restore();
    return;
  }
  if (d.t === 'pine' && scenery.fir) {
    const s = d.s || 1;
    c.scale(s, s);
    softShadow(c, 11.6, 29, 37.7, 14.5, .3);
    c.drawImage(scenery.fir, 37, 14.5, 153, 201, -31.8, -42, 63.6, 77.6);
    c.restore();
    return;
  }
  if (d.t === 'house' && scenery.cottage) {
    softShadow(c, 7, 32, 70, 20, .34);
    c.drawImage(scenery.cottage, 13.8, 23.45, 224.4, 215.55, -58.6, -55, 117.2, 96.4);
    c.restore();
    return;
  }
  switch (d.t) {
    case 'pine': pine(c, (d.s || 1) * 1.45); break;
    case 'xmasTree': scenery.fir ? christmasTree(c) : pine(c, 2.5, true); break;
    case 'house': c.scale(1.25, 1.25); gingerHouse(c, d.v || 0); break;
    case 'snowman': c.scale(1.3, 1.3); snowman(c); break;
    case 'pond': pond(c, d); break;
    case 'gifts': c.scale(1.3, 1.3); gifts(c); break;
    case 'cane': cane(c); break;
    case 'lamp': lantern(c); break;
    case 'sign': northPole(c); break;
    case 'reindeer': reindeerStatue(c); break;
    case 'choco': chocoPond(c, d); break;
    case 'lollitree': lolliTree(c, d.v || 0); break;
    case 'gumdrop': c.scale(d.s || 1, d.s || 1); gumdrop(c, d.v || 0); break;
    case 'cupcake': cupcake(c); break;
    case 'mint': mint(c); break;
    case 'pen': c.translate(-d.x, -d.y); pen(c, d.pts); break;
    case 'stable': c.scale(d.s || 1, d.s || 1); stable(c); break;
    case 'hay': c.scale(d.s || 1, d.s || 1); hay(c, d.v || 0); break;
    case 'trough': trough(c); break;
    case 'deer': deer(c); break;
  }
  c.restore();
}

function pine(c, s, lit) {
  softShadow(c, 8 * s, 20 * s, 26 * s, 10 * s, 0.3);
  c.fillStyle = lin(c, -3 * s, 0, 3 * s, 0, [[0, '#7a4a26'], [1, '#4e2d16']]); c.fillRect(-3 * s, 8 * s, 6 * s, 11 * s);
  const layers = [[22, 10], [18, -4], [13, -16]];
  layers.forEach(([w, y], i) => {
    const top = (y - 13) * s, bot = (y + 12) * s;
    c.beginPath();
    c.moveTo(0, top);
    c.quadraticCurveTo(w * 0.35 * s, (y - 2) * s, w * s, bot);
    c.quadraticCurveTo(0, bot + 5 * s, -w * s, bot);
    c.quadraticCurveTo(-w * 0.35 * s, (y - 2) * s, 0, top);
    c.fillStyle = lin(c, -w * s, top, w * s, bot, [[0, i === 2 ? '#4fae5d' : '#3e9a4f'], [0.55, '#257a3a'], [1, '#14522a']]);
    c.fill();
    // snow clumps sitting on the branches
    for (let k = -1; k <= 1; k++) {
      const cx = k * w * 0.45 * s, cy = bot - 3 * s - Math.abs(k) * 1 * s;
      c.beginPath(); c.ellipse(cx, cy, w * 0.32 * s, 3.4 * s, 0, Math.PI, TAU); c.quadraticCurveTo(cx, cy + 2.6 * s, cx - w * 0.32 * s, cy);
      c.fillStyle = rad(c, cx, cy - 2 * s, w * 0.35 * s, [[0, '#ffffff'], [1, '#d5e2ef']]); c.fill();
    }
    c.beginPath(); c.ellipse(0, top + 4 * s, w * 0.22 * s, 4 * s, 0, 0, TAU); c.fillStyle = 'rgba(255,255,255,.9)'; c.fill();
  });
  if (lit) {
    // ornaments
    const orns = [[-10, 14, '#c41e3a'], [9, 6, '#e8b93a'], [-5, -4, '#2f6fd6'], [7, -12, '#c41e3a'], [-14, 2, '#e8b93a'], [13, 16, '#2f6fd6']];
    for (const [x, y, col] of orns) {
      c.beginPath(); c.arc(x * s * 0.9, y * s, 2.4 * s, 0, TAU);
      c.fillStyle = rad(c, x * s * 0.9, y * s, 2.4 * s, [[0, '#ffffff'], [0.35, col], [1, col]]); c.fill();
    }
    c.save(); c.translate(0, -31 * s);
    c.beginPath();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 3 * s : 7.5 * s, a = (i / 10) * TAU - Math.PI / 2; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    c.closePath(); c.fillStyle = rad(c, 0, 0, 8 * s, [[0, '#fff6c2'], [0.5, '#f2c23a'], [1, '#c98f12']]); c.fill();
    c.restore();
  }
}

// The big tree: the same fir as the forest, dressed with garlands, baubles and a star.
function christmasTree(c) {
  softShadow(c, 20, 50, 70, 24, 0.36);
  c.drawImage(scenery.fir, 37, 14.5, 153, 201, -56, -72, 112, 134);
  for (const [y, w] of [[-24, 19], [4, 31], [31, 43]]) {
    const garland = () => { c.beginPath(); c.moveTo(-w, y - 3); c.quadraticCurveTo(0, y + 15, w, y - 3); };
    c.lineCap = 'round';
    garland(); c.strokeStyle = 'rgba(80,45,0,.35)'; c.lineWidth = 4.5; c.stroke();
    garland(); c.strokeStyle = '#e9b93c'; c.lineWidth = 3; c.stroke();
    garland(); c.strokeStyle = '#fff0b0'; c.lineWidth = 1; c.setLineDash([2, 4]); c.stroke(); c.setLineDash([]);
  }
  const baubles = [[-8, -36, 0], [9, -30, 1], [-17, -8, 2], [3, -8, 0], [18, -3, 1], [-29, 18, 1], [-9, 21, 0], [12, 20, 2], [30, 17, 0], [-37, 43, 2], [-17, 46, 1], [5, 47, 0], [25, 45, 1], [40, 41, 2]];
  for (const [x, y, k] of baubles) {
    const col = ['#d2203c', '#f0b92f', '#2f73d8'][k];
    ell(c, x + 1.2, y + 1.8, 5.2, 4.8, 'rgba(10,40,25,.35)');
    circ(c, x, y, 5, rad(c, x, y, 5.4, [[0, '#ffffff'], [0.3, col], [1, shade(col)]]));
  }
  c.save(); c.translate(0, -74);
  c.beginPath();
  for (let i = 0; i < 10; i++) { const r = i % 2 ? 7.5 : 17, a = (i / 10) * TAU - Math.PI / 2; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  c.closePath(); c.fillStyle = rad(c, 0, 0, 18, [[0, '#fffbe0'], [0.45, '#f7cb45'], [1, '#c07f0c']]); c.fill();
  c.lineJoin = 'round'; c.strokeStyle = 'rgba(130,80,0,.45)'; c.lineWidth = 1; c.stroke();
  c.restore();
}

function gingerHouse(c, v) {
  const walls = [['#c9824a', '#8e4f22'], ['#b86a3a', '#7d3e18'], ['#d18d52', '#94572a']][v];
  softShadow(c, 10, 32, 58, 14, 0.32);
  // walls
  c.beginPath(); c.roundRect(-36, -8, 72, 40, 5);
  c.fillStyle = lin(c, -36, -8, 36, 32, [[0, walls[0]], [1, walls[1]]]); c.fill();
  // side shading
  c.fillStyle = 'rgba(60,25,5,.18)'; c.fillRect(20, -8, 16, 40);
  // icing scallops
  c.strokeStyle = '#ffffff'; c.lineWidth = 3.2; c.lineCap = 'round';
  c.beginPath(); for (let x = -36; x <= 36; x += 9) c.arc(x + 4.5, -6, 4.5, 0, Math.PI); c.stroke();
  // door with frosting frame
  c.beginPath(); c.roundRect(-8, 10, 16, 22, [8, 8, 2, 2]); c.fillStyle = lin(c, -8, 10, 8, 32, [[0, '#7a3e1a'], [1, '#4a220c']]); c.fill();
  c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke();
  circ(c, 4, 22, 1.4, '#f2c23a');
  // glowing windows
  for (const x of [-28, 16]) {
    c.beginPath(); c.roundRect(x, 2, 12, 11, 2);
    c.fillStyle = rad(c, x + 6, 7, 9, [[0, '#fff3b8'], [1, '#f2a93a']], 0, 0); c.fill();
    c.strokeStyle = '#fff'; c.lineWidth = 2.2; c.stroke();
    c.fillStyle = '#fff'; c.fillRect(x + 5.2, 2, 1.6, 11);
  }
  // gumdrops
  [[-32, 26, '#e23b4f'], [-32, 17, '#2fa35a'], [32, 26, '#f2c23a'], [32, 17, '#e23b4f']].forEach(([x, y, col]) => {
    c.beginPath(); c.arc(x, y, 3.4, Math.PI, TAU); c.lineTo(x + 3.4, y + 2); c.lineTo(x - 3.4, y + 2); c.closePath();
    c.fillStyle = rad(c, x, y, 4, [[0, '#ffffff'], [0.3, col], [1, col]]); c.fill();
  });
  // roof: red tiles under thick snow
  c.beginPath(); c.moveTo(-44, -5); c.lineTo(0, -40); c.lineTo(44, -5); c.closePath();
  c.fillStyle = lin(c, -44, -40, 44, -5, [[0, '#d8364e'], [1, '#8a1022']]); c.fill();
  c.beginPath(); c.moveTo(-47, -6); c.quadraticCurveTo(-22, -30, 0, -44); c.quadraticCurveTo(22, -30, 47, -6);
  c.quadraticCurveTo(40, -2, 34, -8); c.quadraticCurveTo(28, -3, 22, -10); c.quadraticCurveTo(0, -24, -22, -10); c.quadraticCurveTo(-28, -3, -34, -8); c.quadraticCurveTo(-40, -2, -47, -6);
  c.fillStyle = lin(c, -40, -44, 30, -4, [[0, '#ffffff'], [1, '#d3e0ee']]); c.fill();
  // icicles
  c.fillStyle = 'rgba(210,235,255,.9)';
  for (let x = -30; x <= 30; x += 10) { c.beginPath(); c.moveTo(x - 2, -6); c.lineTo(x, 2 + (x % 20 === 0 ? 4 : 0)); c.lineTo(x + 2, -6); c.fill(); }
  // chimney
  c.fillStyle = lin(c, 18, -38, 26, -22, [[0, '#9b4a36'], [1, '#5e2818']]); c.fillRect(18, -38, 9, 16);
  c.beginPath(); c.ellipse(22.5, -38, 6.5, 3, 0, 0, TAU); c.fillStyle = '#fff'; c.fill();
}

function circ(c, x, y, r, fill) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = fill; c.fill(); }
function ball(c, x, y, r) { circ(c, x, y, r, rad(c, x, y, r, [[0, '#ffffff'], [0.6, '#eef3f9'], [1, '#b9cadd']])); }

function snowman(c) {
  softShadow(c, 4, 18, 18, 6, 0.3);
  ball(c, 0, 8, 12); ball(c, 0, -7, 8.5);
  circ(c, -3, -8.5, 1.3, '#1d2533'); circ(c, 3, -8.5, 1.3, '#1d2533');
  c.beginPath(); c.moveTo(0, -6.5); c.lineTo(8, -5); c.lineTo(0, -4.4); c.fillStyle = '#ff8c1a'; c.fill();
  c.beginPath(); c.roundRect(-8, -2.5, 16, 3.4, 1.6); c.fillStyle = lin(c, -8, 0, 8, 0, [[0, '#e23b4f'], [1, '#9b1027']]); c.fill();
  c.fillStyle = '#b5162d'; c.fillRect(4, -1, 3.2, 8);
  circ(c, 0, 5, 1.2, '#1d2533'); circ(c, 0, 9.5, 1.2, '#1d2533');
  c.fillStyle = lin(c, -6, -21, 6, -14, [[0, '#3a3f48'], [1, '#121418']]);
  c.fillRect(-5.5, -21, 11, 7); c.beginPath(); c.ellipse(0, -14.4, 9, 2.4, 0, 0, TAU); c.fill();
  c.fillStyle = '#c41e3a'; c.fillRect(-5.5, -16.6, 11, 2);
}

function pond(c, d) {
  softShadow(c, 6, 10, d.rx + 16, d.ry + 12, 0.25);
  // snowy rim with stones
  c.beginPath(); c.ellipse(0, 0, d.rx + 10, d.ry + 9, 0, 0, TAU); c.fillStyle = rad(c, 0, 0, d.rx + 10, [[0, '#ffffff'], [1, '#d5e2ef']]); c.fill();
  seed = 41;
  const ns = Math.max(18, Math.round((d.rx + d.ry) / 6));
  for (let i = 0; i < ns; i++) { const a = (i / ns) * TAU; stone(c, { x: Math.cos(a) * (d.rx + 4), y: Math.sin(a) * (d.ry + 3), r: 5 + rnd() * 2, a: a + 1.57, t: 1 }); }
  c.beginPath(); c.ellipse(0, 0, d.rx - 2, d.ry - 2, 0, 0, TAU);
  c.fillStyle = lin(c, -d.rx, -d.ry, d.rx, d.ry, [[0, '#d9f1ff'], [0.5, '#8fcff2'], [1, '#4f9fd6']]); c.fill();
  c.save(); c.clip();
  c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 4;
  c.beginPath(); c.moveTo(-d.rx * 0.6, -d.ry * 0.1); c.lineTo(-d.rx * 0.1, -d.ry * 0.55); c.stroke();
  c.lineWidth = 2; c.beginPath(); c.moveTo(d.rx * 0.05, d.ry * 0.3); c.lineTo(d.rx * 0.55, -d.ry * 0.05); c.stroke();
  c.restore();
}

function gifts(c) {
  softShadow(c, 2, 12, 22, 6, 0.28);
  const g = [[-12, 4, 18, '#c41e3a', '#f2c23a'], [8, 6, 14, '#1f7a3c', '#ffffff'], [-2, -8, 12, '#2f6fd6', '#f2c23a']];
  for (const [x, y, s, col, rib] of g) {
    c.beginPath(); c.roundRect(x - s / 2, y - s / 2, s, s, 2.5);
    c.fillStyle = lin(c, x - s / 2, y - s / 2, x + s / 2, y + s / 2, [[0, col], [1, shade(col)]]); c.fill();
    c.fillStyle = rib; c.fillRect(x - 1.6, y - s / 2, 3.2, s); c.fillRect(x - s / 2, y - 1.6, s, 3.2);
    c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(x - s / 2 + 1.5, y - s / 2 + 1.5, s * 0.35, s * 0.2);
    circ(c, x - 2.6, y - s / 2, 2.4, rib); circ(c, x + 2.6, y - s / 2, 2.4, rib);
  }
}
function shade(hex) {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${Math.round((n >> 16) * 0.55)},${Math.round(((n >> 8) & 255) * 0.55)},${Math.round((n & 255) * 0.55)})`;
}

function cane(c) {
  softShadow(c, 5, 14, 9, 3.5, 0.3);
  c.lineCap = 'round'; c.lineWidth = 5.5;
  const pth = () => { c.beginPath(); c.moveTo(0, 14); c.lineTo(0, -8); c.arc(-6, -8, 6, 0, Math.PI, true); };
  pth(); c.strokeStyle = '#ffffff'; c.stroke();
  pth(); c.strokeStyle = '#d42344'; c.setLineDash([4, 4]); c.stroke(); c.setLineDash([]);
  c.lineWidth = 1.6; pth(); c.strokeStyle = 'rgba(255,255,255,.6)'; c.translate(-1.2, 0); c.stroke();
}

function lantern(c) {
  softShadow(c, 4, 4, 9, 3, 0.3);
  c.fillStyle = lin(c, -2, 0, 2, 0, [[0, '#4a525c'], [1, '#1f242a']]); c.fillRect(-1.8, -22, 3.6, 26);
  c.beginPath(); c.roundRect(-5, -32, 10, 11, 2); c.fillStyle = '#2b3138'; c.fill();
  c.beginPath(); c.roundRect(-3.6, -30.5, 7.2, 8, 1.5); c.fillStyle = rad(c, 0, -26.5, 6, [[0, '#fff8d6'], [1, '#f2b23a']], 0, 0); c.fill();
  c.beginPath(); c.ellipse(0, -33, 6.5, 2.6, 0, 0, TAU); c.fillStyle = '#fff'; c.fill();
}

function northPole(c) {
  softShadow(c, 6, 10, 14, 5, 0.3);
  c.beginPath(); c.ellipse(0, 8, 11, 5, 0, 0, TAU); c.fillStyle = rad(c, 0, 8, 11, [[0, '#ffffff'], [1, '#d5e2ef']]); c.fill();
  c.save(); c.beginPath(); c.roundRect(-4.5, -34, 9, 44, 4); c.clip();
  c.fillStyle = lin(c, -4.5, 0, 4.5, 0, [[0, '#ffffff'], [1, '#cfd8e2']]); c.fillRect(-5, -34, 10, 44);
  c.fillStyle = '#d42344'; for (let y = -34; y < 12; y += 8) { c.beginPath(); c.moveTo(-5, y); c.lineTo(5, y + 4); c.lineTo(5, y + 8); c.lineTo(-5, y + 4); c.fill(); }
  c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(1.5, -34, 3, 44);
  c.restore();
  circ(c, 0, -37, 6.5, rad(c, 0, -37, 6.5, [[0, '#fff6c2'], [0.45, '#f2c23a'], [1, '#a87410']]));
}

function reindeerStatue(c) {
  c.save(); c.scale(1.2, 1.2);
  softShadow(c, 3, 14, 16, 6, 0.3);
  ell(c, 0, 6, 11, 13, rad(c, 0, 6, 13, [[0, '#c48d5e'], [1, '#6d3f1f']]));
  ell(c, 0, -8, 7, 8, rad(c, 0, -8, 8, [[0, '#b8804f'], [1, '#6d3f1f']]));
  c.strokeStyle = '#e2c299'; c.lineWidth = 2.2; c.lineCap = 'round';
  for (const sd of [-1, 1]) { c.beginPath(); c.moveTo(sd * 4, -13); c.lineTo(sd * 11, -21); c.lineTo(sd * 15, -20); c.moveTo(sd * 8, -17); c.lineTo(sd * 7, -24); c.stroke(); }
  circ(c, -3, -9, 1.3, '#1d1d1d'); circ(c, 3, -9, 1.3, '#1d1d1d'); circ(c, 0, -3.5, 2.4, '#3b2416');
  c.beginPath(); c.roundRect(-8, 0, 16, 3, 1.5); c.fillStyle = '#c41e3a'; c.fill(); circ(c, 0, 3, 2, '#f2c23a');
  c.restore();
}

// ---------------------------------------------------------------- workshop
export function drawWorkshop3D(c, w) {
  c.save(); c.translate(w.x, w.y);
  if (w.flip) c.scale(-1, 1);
  if (scenery['north-pole']) {
    softShadow(c, 14, w.h / 2 - 2, w.w * .68, 20, .35);
    c.drawImage(scenery['north-pole'], 23.7, 41, 393.3, 376.6, -115.8, -113, 218.8, 190);
    c.restore();
    return;
  }
  softShadow(c, 14, w.h / 2 - 2, w.w * 0.68, 20, 0.35);
  // stone foundation like the figurine bases
  c.beginPath(); c.roundRect(-w.w / 2 - 6, w.h / 2 - 16, w.w + 12, 18, 6); c.fillStyle = lin(c, 0, w.h / 2 - 16, 0, w.h / 2 + 2, [[0, '#b3bac3'], [1, '#6f7782']]); c.fill();
  // walls
  c.beginPath(); c.roundRect(-w.w / 2, -w.h / 2 + 30, w.w, w.h - 44, 6);
  c.fillStyle = lin(c, -w.w / 2, 0, w.w / 2, 0, [[0, '#c23a2c'], [0.7, '#962618'], [1, '#6e1a10']]); c.fill();
  c.fillStyle = 'rgba(70,20,8,.35)'; for (let x = -w.w / 2 + 18; x < w.w / 2; x += 26) c.fillRect(x, -w.h / 2 + 30, 3, w.h - 44);
  // candy-cane corner posts
  for (const x of [-w.w / 2 + 2, w.w / 2 - 10]) {
    c.save(); c.beginPath(); c.roundRect(x, -w.h / 2 + 28, 8, w.h - 40, 4); c.clip();
    c.fillStyle = '#fff'; c.fillRect(x, -w.h / 2 + 28, 8, w.h);
    c.fillStyle = '#d42344'; for (let y = -w.h / 2 + 20; y < w.h / 2; y += 10) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + 8, y + 5); c.lineTo(x + 8, y + 10); c.lineTo(x, y + 5); c.fill(); }
    c.restore();
  }
  // roof under thick snow
  c.beginPath(); c.moveTo(-w.w / 2 - 14, -w.h / 2 + 36); c.lineTo(0, -w.h / 2 - 32); c.lineTo(w.w / 2 + 14, -w.h / 2 + 36); c.closePath();
  c.fillStyle = lin(c, 0, -w.h / 2 - 32, 0, -w.h / 2 + 36, [[0, '#2f8a4f'], [1, '#14522a']]); c.fill();
  c.beginPath();
  c.moveTo(-w.w / 2 - 18, -w.h / 2 + 36); c.quadraticCurveTo(-w.w / 4, -w.h / 2 - 6, 0, -w.h / 2 - 38); c.quadraticCurveTo(w.w / 4, -w.h / 2 - 6, w.w / 2 + 18, -w.h / 2 + 36);
  for (let i = 0; i <= 8; i++) { const x = w.w / 2 + 18 - i * ((w.w + 36) / 8); c.quadraticCurveTo(x - 6, -w.h / 2 + 44, x - (w.w + 36) / 16, -w.h / 2 + 34); }
  c.fillStyle = lin(c, -w.w / 2, -w.h / 2 - 38, w.w / 2, -w.h / 2 + 40, [[0, '#ffffff'], [1, '#cfdbe8']]); c.fill();
  // chimney
  c.fillStyle = lin(c, 40, 0, 58, 0, [[0, '#9b4a36'], [1, '#5e2818']]); c.fillRect(40, -w.h / 2 - 26, 18, 30);
  c.beginPath(); c.ellipse(49, -w.h / 2 - 26, 12, 4.5, 0, 0, TAU); c.fillStyle = '#fff'; c.fill();
  // big doors (the path ends here)
  c.beginPath(); c.roundRect(-w.w / 2 + 6, 6, 46, 50, [22, 22, 2, 2]);
  c.fillStyle = lin(c, 0, 6, 0, 56, [[0, '#6b3a18'], [1, '#3a1c08']]); c.fill();
  c.strokeStyle = '#f2c23a'; c.lineWidth = 3; c.stroke();
  circ(c, -w.w / 2 + 42, 34, 3, '#f2c23a');
  // glowing windows
  for (const x of [8, 46]) {
    c.beginPath(); c.roundRect(x, -8, 26, 22, 4);
    c.fillStyle = rad(c, x + 13, 3, 18, [[0, '#fff6c8'], [1, '#f2a93a']], 0, 0); c.fill();
    c.strokeStyle = '#fff'; c.lineWidth = 3; c.stroke(); c.fillStyle = '#fff'; c.fillRect(x + 12, -8, 2.5, 22);
  }
  // gear and gold star
  c.save(); c.translate(-w.w / 2 + 26, -w.h / 2 + 46);
  c.beginPath(); for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, r = i % 2 ? 10 : 7.5; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath();
  c.fillStyle = rad(c, 0, 0, 10, [[0, '#6fc27a'], [1, '#1f6b3a']]); c.fill(); circ(c, 0, 0, 3.5, '#c9a227'); c.restore();
  c.save(); c.translate(0, -w.h / 2 - 4);
  c.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 6 : 15, a = (i / 10) * TAU - Math.PI / 2; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath();
  c.fillStyle = rad(c, 0, 0, 15, [[0, '#fff6c2'], [0.5, '#f2c23a'], [1, '#b8860b']]); c.fill(); c.restore();
  c.restore();
}

export { DECOR };

// ---------------------------------------------------------------- candy land decor
function chocoPond(c, d) {
  softShadow(c, 6, 10, d.rx + 16, d.ry + 12, 0.25);
  c.beginPath(); c.ellipse(0, 0, d.rx + 12, d.ry + 10, 0, 0, TAU); c.fillStyle = rad(c, 0, 0, d.rx + 12, [[0, '#fff3f8'], [1, '#f2c6d8']]); c.fill();
  seed = 43;
  const n = Math.max(18, Math.round((d.rx + d.ry) / 7));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, x = Math.cos(a) * (d.rx + 5), y = Math.sin(a) * (d.ry + 4), col = GUM[i % GUM.length];
    c.beginPath(); c.ellipse(x, y, 6, 5.4, 0, 0, TAU); c.fillStyle = rad(c, x, y, 7, [[0, '#ffffff'], [0.25, col], [1, shade(col)]]); c.fill();
  }
  c.beginPath(); c.ellipse(0, 0, d.rx - 2, d.ry - 2, 0, 0, TAU);
  c.fillStyle = lin(c, -d.rx, -d.ry, d.rx, d.ry, [[0, '#a3613a'], [0.5, '#6e3518'], [1, '#4a210c']]); c.fill();
  c.save(); c.clip();
  c.strokeStyle = 'rgba(255,220,190,.35)'; c.lineWidth = 3;
  for (const k of [0.35, 0.65]) { c.beginPath(); c.ellipse(-d.rx * 0.1, -d.ry * 0.05, d.rx * k, d.ry * k, 0, 3.6, 5.6); c.stroke(); }
  // marshmallows floating
  for (const [mx, my] of [[-0.45, 0.2], [0.3, -0.3], [0.5, 0.35]]) {
    c.beginPath(); c.roundRect(d.rx * mx - 8, d.ry * my - 6, 16, 12, 4); c.fillStyle = lin(c, 0, d.ry * my - 6, 0, d.ry * my + 6, [[0, '#ffffff'], [1, '#e9dcd2']]); c.fill();
  }
  c.restore();
}
const LOLLI = [['#ff4f7b', '#ffffff'], ['#38c172', '#fff4a8'], ['#4aa3ff', '#ffffff']];
function lolliTree(c, v) {
  const [a, b] = LOLLI[v % LOLLI.length];
  softShadow(c, 6, 4, 22, 7, 0.28);
  c.fillStyle = lin(c, -3, 0, 3, 0, [[0, '#ffffff'], [1, '#d9cfd6']]); c.fillRect(-3, -38, 6, 42);
  const r = 22, cy = -48;
  circ(c, 3, cy + 4, r, 'rgba(90,20,50,.22)');
  circ(c, 0, cy, r, a);
  c.save(); c.beginPath(); c.arc(0, cy, r - 1, 0, TAU); c.clip();
  c.strokeStyle = b; c.lineWidth = 6;
  c.beginPath(); for (let t = 0; t < 4.2 * Math.PI; t += 0.15) { const rr = (t / (4.2 * Math.PI)) * r; const x = Math.cos(t) * rr, y = cy + Math.sin(t) * rr; t ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke();
  c.restore();
  circ(c, 0, cy, r, rad(c, 0, cy, r, [[0, 'rgba(255,255,255,.55)'], [0.4, 'rgba(255,255,255,0)'], [1, 'rgba(0,0,0,.18)']]));
}
function gumdrop(c, v) {
  const col = GUM[v % GUM.length];
  softShadow(c, 4, 6, 18, 6, 0.28);
  c.beginPath(); c.moveTo(-17, 4); c.quadraticCurveTo(-17, -22, 0, -24); c.quadraticCurveTo(17, -22, 17, 4); c.quadraticCurveTo(0, 9, -17, 4); c.closePath();
  c.fillStyle = rad(c, 0, -10, 24, [[0, '#ffffff'], [0.2, col], [1, shade(col)]]); c.fill();
  seed = 60 + v;
  c.fillStyle = 'rgba(255,255,255,.8)';
  for (let i = 0; i < 14; i++) { const x = (rnd() - 0.5) * 26, y = -18 + rnd() * 20; c.fillRect(x, y, 1.6, 1.6); }
}
function cupcake(c) {
  softShadow(c, 5, 10, 20, 7, 0.3);
  c.beginPath(); c.moveTo(-14, -4); c.lineTo(14, -4); c.lineTo(10, 12); c.lineTo(-10, 12); c.closePath();
  c.fillStyle = lin(c, -14, 0, 14, 0, [[0, '#ff9ab8'], [1, '#d9567f']]); c.fill();
  c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 1;
  for (let x = -10; x <= 10; x += 4) { c.beginPath(); c.moveTo(x, -4); c.lineTo(x * 0.75, 12); c.stroke(); }
  for (const [x, y, r] of [[-8, -8, 8], [8, -8, 8], [0, -12, 9], [0, -20, 6]]) circ(c, x, y, r, rad(c, x, y, r, [[0, '#ffffff'], [1, '#f1dbe4']]));
  seed = 77;
  for (let i = 0; i < 10; i++) { c.fillStyle = SPRINKLES[i % SPRINKLES.length]; c.fillRect(-10 + rnd() * 20, -22 + rnd() * 16, 2.6, 1.3); }
  circ(c, 0, -27, 4.5, rad(c, 0, -27, 4.5, [[0, '#ff8fa3'], [1, '#c8102e']]));
}
function mint(c) {
  softShadow(c, 2, 3, 12, 5, 0.22);
  circ(c, 0, 0, 11, '#ffffff');
  c.fillStyle = '#e8304f';
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 10.5, a, a + TAU / 12); c.closePath(); c.fill(); }
  circ(c, 0, 0, 11, rad(c, 0, 0, 11, [[0, 'rgba(255,255,255,.6)'], [0.5, 'rgba(255,255,255,0)'], [1, 'rgba(0,0,0,.15)']]));
}

// ---------------------------------------------------------------- reindeer ranch
// Warm evening snow: soft drifts with amber lantern glow.
function ranchGround(c, bleed) {
  c.fillStyle = lin(c, 0, 0, W, H, [[0, '#f7f1ea'], [0.55, '#efe5da'], [1, '#e6d8c9']]);
  c.fillRect(-bleed, -bleed, W + bleed * 2, H + bleed * 2);
  for (let i = 0; i < 70; i++) { // drifts
    const x = -bleed + rnd() * (W + bleed * 2), y = -bleed + rnd() * (H + bleed * 2), r = 50 + rnd() * 120;
    const sh = c.createRadialGradient(x + r * 0.3, y + r * 0.3, 0, x + r * 0.3, y + r * 0.3, r);
    sh.addColorStop(0, 'rgba(120,96,130,.12)'); sh.addColorStop(1, 'rgba(120,96,130,0)');
    c.fillStyle = sh; c.fillRect(x - r, y - r, r * 2.6, r * 2.6);
    const hl = c.createRadialGradient(x - r * 0.25, y - r * 0.3, 0, x - r * 0.25, y - r * 0.3, r * 0.9);
    hl.addColorStop(0, 'rgba(255,253,248,.85)'); hl.addColorStop(1, 'rgba(255,253,248,0)');
    c.fillStyle = hl; c.fillRect(x - r * 1.2, y - r * 1.2, r * 2, r * 2);
  }
  for (let i = 0; i < 14; i++) { // warm light pools
    const x = rnd() * W, y = rnd() * H, r = 120 + rnd() * 160;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255,190,110,.16)'); g.addColorStop(1, 'rgba(255,190,110,0)');
    c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 260; i++) { // hoof prints scattered in the snow
    const x = -bleed + rnd() * (W + bleed * 2), y = -bleed + rnd() * (H + bleed * 2), a = rnd() * TAU;
    c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = 'rgba(140,110,90,.16)';
    c.beginPath(); c.ellipse(-2, 0, 1.6, 2.6, 0, 0, TAU); c.ellipse(2, 0, 1.6, 2.6, 0, 0, TAU); c.fill(); c.restore();
  }
  for (let i = 0; i < 500; i++) { c.fillStyle = `rgba(255,255,255,${0.5 + rnd() * 0.5})`; c.fillRect(-bleed + rnd() * (W + bleed * 2), -bleed + rnd() * (H + bleed * 2), 1.4, 1.4); }
}
// A packed-snow ranch trail with sled ruts, hoof prints and wooden posts along it.
function ranchPath(c) {
  const trace = () => { c.beginPath(); WAYPOINTS.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); };
  c.lineJoin = 'round'; c.lineCap = 'round';
  c.save(); c.shadowColor = 'rgba(90,60,40,.3)'; c.shadowBlur = 16; c.shadowOffsetX = 3; c.shadowOffsetY = 5;
  trace(); c.strokeStyle = '#a58767'; c.lineWidth = PATH_WIDTH + 12; c.stroke(); c.restore();
  trace(); c.strokeStyle = '#d8c6b1'; c.lineWidth = PATH_WIDTH + 2; c.stroke();
  trace(); c.strokeStyle = '#ebe0d3'; c.lineWidth = PATH_WIDTH - 10; c.stroke();
  for (const off of [-11, 11]) { // sled ruts
    c.save(); c.beginPath();
    for (let d = 0; d <= PATH_LENGTH; d += 6) { const p = pointAt(d); const x = p.x - Math.sin(p.a) * off, y = p.y + Math.cos(p.a) * off; d ? c.lineTo(x, y) : c.moveTo(x, y); }
    c.strokeStyle = 'rgba(150,120,95,.35)'; c.lineWidth = 3; c.stroke(); c.restore();
  }
  seed = 9;
  for (let d = 0; d < PATH_LENGTH; d += 22) { // hoof prints down the middle
    const p = pointAt(d), side = (Math.floor(d / 22) % 2 ? 1 : -1) * 4;
    c.save(); c.translate(p.x - Math.sin(p.a) * side, p.y + Math.cos(p.a) * side); c.rotate(p.a + Math.PI / 2);
    c.fillStyle = 'rgba(120,90,70,.28)'; c.beginPath(); c.ellipse(-1.7, 0, 1.4, 2.4, 0, 0, TAU); c.ellipse(1.7, 0, 1.4, 2.4, 0, 0, TAU); c.fill(); c.restore();
  }
  const posts = [];
  for (let d = 30; d <= PATH_LENGTH - 20; d += 64) {
    const p = pointAt(d);
    for (const side of [-1, 1]) {
      const off = side * (PATH_WIDTH / 2 + 9);
      const x = p.x - Math.sin(p.a) * off, y = p.y + Math.cos(p.a) * off;
      if (nearestOnPath(x, y).dist < PATH_WIDTH / 2 + 3) continue;
      posts.push({ x, y });
    }
  }
  posts.sort((a, b) => a.y - b.y);
  for (const q of posts) post(c, q.x, q.y, 0.8);
  for (const d of [70, 170]) {
    const p = pointAt(d);
    c.save(); c.translate(p.x, p.y); c.rotate(p.a);
    c.fillStyle = 'rgba(196,30,58,.8)'; c.beginPath(); c.moveTo(11, 0); c.lineTo(-6, -9); c.lineTo(-6, 9); c.fill();
    c.restore();
  }
}
function post(c, x, y, s = 1) {
  c.save(); c.translate(x, y); c.scale(s, s);
  ell(c, 2, 3, 6, 3, 'rgba(70,45,25,.25)');
  c.beginPath(); c.roundRect(-3.5, -14, 7, 16, 2); c.fillStyle = lin(c, -3.5, 0, 3.5, 0, [[0, '#a8764a'], [1, '#6b4426']]); c.fill();
  c.beginPath(); c.ellipse(0, -14, 4.5, 2.4, 0, 0, TAU); c.fillStyle = '#ffffff'; c.fill();
  c.restore();
}
// Split-rail paddock fence around a polygon (closed).
function pen(c, pts) {
  const segs = pts.map((a, i) => [a, pts[(i + 1) % pts.length]]);
  c.lineCap = 'round';
  for (const [a, b] of segs) { // rails
    for (const [dy, w] of [[-9, 3.2], [-4, 3.2]]) {
      c.beginPath(); c.moveTo(a[0], a[1] + dy); c.lineTo(b[0], b[1] + dy);
      c.strokeStyle = 'rgba(60,35,18,.35)'; c.lineWidth = w + 1.5; c.stroke();
      c.strokeStyle = '#9b6b42'; c.lineWidth = w; c.stroke();
      c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(a[0], a[1] + dy - 1.5); c.lineTo(b[0], b[1] + dy - 1.5); c.stroke();
    }
  }
  const ps = [];
  for (const [a, b] of segs) {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(len / 48));
    for (let i = 0; i < n; i++) ps.push([a[0] + (b[0] - a[0]) * (i / n), a[1] + (b[1] - a[1]) * (i / n)]);
  }
  ps.sort((p, q) => p[1] - q[1]);
  for (const [x, y] of ps) post(c, x, y, 1);
  // a wreath on the first corner post
  const [wx, wy] = pts[0];
  c.save(); c.translate(wx, wy - 16);
  c.strokeStyle = '#2a7a3a'; c.lineWidth = 3.5; c.beginPath(); c.arc(0, 0, 5.5, 0, TAU); c.stroke();
  circ(c, 0, 5, 2.2, '#c41e3a'); c.restore();
}
// The big red barn from the ranch photo: snowy roof, string lights, wreath, warm windows.
function stable(c) {
  softShadow(c, 10, 52, 98, 18, 0.32);
  const w = 160, h = 92, top = -34;
  // wing
  c.beginPath(); c.roundRect(-w / 2 - 34, top + 26, 46, h - 26, 4); c.fillStyle = lin(c, -w / 2 - 34, 0, -w / 2 + 12, 0, [[0, '#a8301f'], [1, '#7c1f12']]); c.fill();
  c.beginPath(); c.moveTo(-w / 2 - 40, top + 30); c.lineTo(-w / 2 - 10, top + 6); c.lineTo(-w / 2 + 16, top + 30); c.closePath(); c.fillStyle = '#fbfdff'; c.fill();
  // main walls with board lines
  c.beginPath(); c.roundRect(-w / 2, top, w, h, 4); c.fillStyle = lin(c, -w / 2, 0, w / 2, 0, [[0, '#c43a28'], [0.7, '#a12a19'], [1, '#781d10']]); c.fill();
  c.fillStyle = 'rgba(60,15,6,.28)'; for (let x = -w / 2 + 10; x < w / 2; x += 12) c.fillRect(x, top, 2, h);
  // stone foundation
  c.beginPath(); c.roundRect(-w / 2 - 4, top + h - 10, w + 8, 12, 4); c.fillStyle = lin(c, 0, top + h - 10, 0, top + h + 2, [[0, '#b7b0a8'], [1, '#77706a']]); c.fill();
  // roof under snow
  c.beginPath(); c.moveTo(-w / 2 - 14, top + 6); c.lineTo(0, top - 52); c.lineTo(w / 2 + 14, top + 6); c.closePath();
  c.fillStyle = lin(c, 0, top - 52, 0, top + 6, [[0, '#ffffff'], [1, '#dbe5ef']]); c.fill();
  c.strokeStyle = 'rgba(150,170,190,.6)'; c.lineWidth = 1.5; c.stroke();
  // string lights along the roof
  const cols = ['#ffd36b', '#ff7a5c', '#fff1b8', '#ffb347'];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16, x = -w / 2 - 12 + (w + 24) * t, y = t < 0.5 ? top + 6 - (t / 0.5) * 57 : top - 51 + ((t - 0.5) / 0.5) * 57;
    circ(c, x, y + 3, 4.5, 'rgba(255,200,110,.25)'); circ(c, x, y + 3, 2, cols[i % cols.length]);
  }
  // hayloft window and big doors
  c.beginPath(); c.roundRect(-11, top - 22, 22, 18, 2); c.fillStyle = '#5a1a0e'; c.fill();
  c.strokeStyle = '#f5e9d8'; c.lineWidth = 2; c.strokeRect(-11, top - 22, 22, 18);
  c.beginPath(); c.roundRect(-26, top + 30, 52, h - 38, 2); c.fillStyle = lin(c, 0, top + 30, 0, top + h, [[0, '#8a2416'], [1, '#5e170c']]); c.fill();
  c.strokeStyle = '#f5e9d8'; c.lineWidth = 2.4;
  c.strokeRect(-26, top + 30, 52, h - 38); c.beginPath(); c.moveTo(0, top + 30); c.lineTo(0, top + h - 8);
  c.moveTo(-26, top + 30); c.lineTo(0, top + h - 8); c.moveTo(0, top + 30); c.lineTo(-26, top + h - 8);
  c.moveTo(0, top + 30); c.lineTo(26, top + h - 8); c.moveTo(26, top + 30); c.lineTo(0, top + h - 8); c.stroke();
  // warm windows
  for (const x of [-60, 46]) {
    c.beginPath(); c.roundRect(x, top + 30, 16, 16, 2); c.fillStyle = rad(c, x + 8, top + 38, 12, [[0, '#fff6d0'], [1, '#f2a93a']], 0, 0); c.fill();
    c.strokeStyle = '#f5e9d8'; c.lineWidth = 1.6; c.strokeRect(x, top + 30, 16, 16);
    circ(c, x + 8, top + 38, 18, 'rgba(255,190,90,.12)');
  }
  // wreath with a red bow
  c.strokeStyle = '#2a7a3a'; c.lineWidth = 6; c.beginPath(); c.arc(0, top + 14, 9, 0, TAU); c.stroke();
  c.strokeStyle = '#3f9a4f'; c.lineWidth = 2; c.beginPath(); c.arc(0, top + 14, 9, 0, TAU); c.stroke();
  c.fillStyle = '#c41e3a'; c.beginPath(); c.moveTo(0, top + 22); c.lineTo(-6, top + 18); c.lineTo(-6, top + 26); c.closePath(); c.moveTo(0, top + 22); c.lineTo(6, top + 18); c.lineTo(6, top + 26); c.closePath(); c.fill();
  // lanterns either side of the doors
  for (const x of [-34, 34]) { circ(c, x, top + 40, 9, 'rgba(255,190,90,.25)'); c.beginPath(); c.roundRect(x - 3.5, top + 35, 7, 9, 2); c.fillStyle = '#ffd77a'; c.fill(); }
}
// Round hay bale with a snow cap and a red bow.
function hay(c, v) {
  softShadow(c, 4, 12, 22, 7, 0.3);
  c.beginPath(); c.ellipse(0, 0, 19, 15, 0, 0, TAU); c.fillStyle = rad(c, 0, 0, 20, [[0, '#e9c776'], [0.7, '#c99a45'], [1, '#8f6a2a']]); c.fill();
  c.strokeStyle = 'rgba(120,85,30,.45)'; c.lineWidth = 1;
  for (let r = 4; r < 16; r += 4) { c.beginPath(); c.ellipse(-3, 2, r, r * 0.75, 0, 0, TAU); c.stroke(); }
  c.beginPath(); c.ellipse(0, -10, 16, 7, 0, 0, TAU); c.fillStyle = rad(c, 0, -10, 16, [[0, '#ffffff'], [1, '#e2e8ef']]); c.fill();
  if (v === 0) { c.fillStyle = '#c41e3a'; c.fillRect(-2, -15, 4, 28); c.beginPath(); c.moveTo(0, -12); c.lineTo(-8, -17); c.lineTo(-8, -7); c.closePath(); c.moveTo(0, -12); c.lineTo(8, -17); c.lineTo(8, -7); c.closePath(); c.fill(); }
}
// Wooden feeding trough full of hay.
function trough(c) {
  softShadow(c, 4, 12, 26, 7, 0.3);
  for (const x of [-18, 18]) { c.strokeStyle = '#6b4426'; c.lineWidth = 3.5; c.beginPath(); c.moveTo(x - 6, 12); c.lineTo(x, -4); c.lineTo(x + 6, 12); c.stroke(); }
  c.beginPath(); c.moveTo(-24, -6); c.lineTo(24, -6); c.lineTo(19, 8); c.lineTo(-19, 8); c.closePath();
  c.fillStyle = lin(c, 0, -6, 0, 8, [[0, '#a8764a'], [1, '#6b4426']]); c.fill();
  c.beginPath(); c.ellipse(0, -7, 23, 5, 0, 0, TAU); c.fillStyle = '#d9b25a'; c.fill();
  c.strokeStyle = 'rgba(140,100,40,.7)'; c.lineWidth = 1;
  for (let i = -18; i <= 18; i += 5) { c.beginPath(); c.moveTo(i, -8); c.lineTo(i + 3, -12); c.stroke(); }
  c.beginPath(); c.ellipse(-10, -9, 9, 3, 0, 0, TAU); c.fillStyle = '#ffffff'; c.fill();
}
// A reindeer standing in the snow (side view).
function deer(c) {
  c.save(); c.scale(1.15, 1.15);
  softShadow(c, 2, 13, 18, 5, 0.3);
  c.strokeStyle = '#5a3a22'; c.lineWidth = 2.6; c.lineCap = 'round';
  for (const x of [-9, -5, 7, 11]) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + (x > 0 ? 1 : -1), 12); c.stroke(); }
  ell(c, 0, -2, 14, 7, rad(c, 0, -2, 14, [[0, '#b5845a'], [1, '#6e4426']]));
  ell(c, -2, 1, 9, 3.5, 'rgba(240,226,206,.7)');
  c.beginPath(); c.moveTo(10, -5); c.lineTo(15, -14); c.lineTo(19, -12); c.lineTo(15, -3); c.closePath(); c.fillStyle = '#8b5a34'; c.fill();
  ell(c, 18, -15, 5, 3.6, '#9a6a40', -0.3);
  circ(c, 22.5, -14, 1.6, '#c41e3a');
  c.strokeStyle = '#e4cfae'; c.lineWidth = 1.6;
  c.beginPath(); c.moveTo(16, -18); c.lineTo(13, -26); c.lineTo(9, -28); c.moveTo(14, -23); c.lineTo(18, -27); c.moveTo(18, -18); c.lineTo(19, -25); c.lineTo(23, -28); c.stroke();
  circ(c, 18.5, -16, 0.9, '#1d1d1d');
  ell(c, -14, -5, 3, 2.2, '#f3e9da');
  c.restore();
}
