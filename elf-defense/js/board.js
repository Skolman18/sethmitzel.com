// Board art in the style of the tower figurines: soft 3D lighting from the
// top-left, stone bases, puffy snow, grass tufts. Drawn once into the
// background image, so it can afford gradients and detail.
import { WORLD } from './config.js';
import { WAYPOINTS, PATH_WIDTH, PATH_LENGTH, pointAt, nearestOnPath, DECOR, WORKSHOP } from './map.js';

const TAU = Math.PI * 2;
const { W, H } = WORLD;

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
export function drawGround(c, bleed, theme = 'snow') {
  seed = 11;
  c.fillStyle = theme === 'ice' ? lin(c, 0, 0, W, H, [[0, '#eef6fd'], [0.5, '#e2eff9'], [1, '#d3e5f3']]) : lin(c, 0, 0, W, H, [[0, '#f6f9fd'], [0.5, '#eef4fa'], [1, '#e6eef7']]);
  c.fillRect(-bleed, -bleed, W + bleed * 2, H + bleed * 2);
  // rolling snow drifts: each a soft mound lit from the top-left
  for (let i = 0; i < 90; i++) {
    const x = -bleed + rnd() * (W + bleed * 2), y = -bleed + rnd() * (H + bleed * 2), r = 40 + rnd() * 110;
    const sh = c.createRadialGradient(x + r * 0.25, y + r * 0.3, 0, x + r * 0.25, y + r * 0.3, r);
    sh.addColorStop(0, 'rgba(150,175,210,.22)'); sh.addColorStop(1, 'rgba(150,175,210,0)');
    c.fillStyle = sh; c.fillRect(x - r, y - r, r * 2.6, r * 2.6);
    const hl = c.createRadialGradient(x - r * 0.25, y - r * 0.3, 0, x - r * 0.25, y - r * 0.3, r * 0.9);
    hl.addColorStop(0, 'rgba(255,255,255,.85)'); hl.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = hl; c.fillRect(x - r * 1.2, y - r * 1.2, r * 2, r * 2);
  }
  // sparkles
  for (let i = 0; i < 700; i++) {
    const x = rnd() * W, y = rnd() * H;
    c.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,.95)' : `rgba(170,195,225,${0.25 + rnd() * 0.25})`;
    c.fillRect(x, y, 1.6, 1.6);
  }
}

export function drawGrassTufts(c) {
  seed = 23;
  for (let i = 0; i < 160; i++) {
    const x = 10 + rnd() * (W - 20), y = 10 + rnd() * (H - 20);
    if (nearestOnPath(x, y).dist < PATH_WIDTH / 2 + 26) continue;
    if (Math.abs(x - WORKSHOP.x) < 110 && Math.abs(y - WORKSHOP.y) < 110) continue;
    if (DECOR.some((d) => d.ell && ((x - d.x) / (d.rx + 10)) ** 2 + ((y - d.y) / (d.ry + 10)) ** 2 < 1)) continue;
    tuft(c, x, y, 0.7 + rnd() * 0.6);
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
export function drawPath(c, theme = 'snow') {
  const ice = theme === 'ice';
  const trace = () => { c.beginPath(); WAYPOINTS.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); };
  c.lineJoin = 'round'; c.lineCap = 'round';
  // soft drop shadow around the trench
  c.save(); c.shadowColor = 'rgba(50,75,110,.35)'; c.shadowBlur = 18; c.shadowOffsetX = 4; c.shadowOffsetY = 6;
  trace(); c.strokeStyle = '#a7b3c0'; c.lineWidth = PATH_WIDTH + 20; c.stroke(); c.restore();
  // packed-snow trail, sunken: dark rim on the upper-left, light on the lower-right
  trace(); c.strokeStyle = ice ? '#8fbfdd' : '#b8c8da'; c.lineWidth = PATH_WIDTH + 2; c.stroke();
  c.save(); c.translate(3, 4); trace(); c.strokeStyle = ice ? '#c3e3f5' : '#d9e4ef'; c.lineWidth = PATH_WIDTH - 8; c.stroke(); c.restore();
  trace(); c.strokeStyle = ice ? '#d6eefb' : '#e3ecf5'; c.lineWidth = PATH_WIDTH - 18; c.stroke();
  if (ice) { // glints on the ice
    seed = 9;
    for (let d = 20; d < PATH_LENGTH; d += 46) { const p = pointAt(d); const o = (rnd() - 0.5) * 20; c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 2; c.beginPath(); c.moveTo(p.x - Math.sin(p.a) * o - 6, p.y + Math.cos(p.a) * o - 3); c.lineTo(p.x - Math.sin(p.a) * o + 5, p.y + Math.cos(p.a) * o + 2); c.stroke(); }
  }
  // sled runner tracks
  for (const off of [-9, 9]) {
    c.beginPath();
    for (let d = 0; d <= PATH_LENGTH; d += 8) { const p = pointAt(d); const x = p.x - Math.sin(p.a) * off, y = p.y + Math.cos(p.a) * off; d ? c.lineTo(x, y) : c.moveTo(x, y); }
    c.strokeStyle = 'rgba(140,165,195,.45)'; c.lineWidth = 2; c.stroke();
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
  stones.sort((a, b) => a.y - b.y);
  for (const s of stones) stone(c, s);
  // snow caps on some stones
  for (const s of stones) if (s.t < 0.55) snowCap(c, s.x - 1, s.y - s.r * 0.55, s.r * 0.95);
  // start arrows
  for (const d of [70, 170]) {
    const p = pointAt(d);
    c.save(); c.translate(p.x, p.y); c.rotate(p.a);
    c.fillStyle = 'rgba(196,30,58,.75)'; c.beginPath(); c.moveTo(11, 0); c.lineTo(-6, -9); c.lineTo(-6, 9); c.fill();
    c.restore();
  }
}
function stone(c, s) {
  c.save(); c.translate(s.x, s.y); c.rotate(s.a);
  ell(c, 1.5, 2.5, s.r * 1.25, s.r * 0.85, 'rgba(40,55,80,.28)');
  c.beginPath(); c.roundRect(-s.r * 1.2, -s.r * 0.8, s.r * 2.4, s.r * 1.6, s.r * 0.6);
  c.fillStyle = rad(c, 0, 0, s.r * 1.4, [[0, '#c9ced5'], [0.6, '#9aa2ac'], [1, '#6f7782']]); c.fill();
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
  switch (d.t) {
    case 'pine': pine(c, (d.s || 1) * 1.45); break;
    case 'xmasTree': pine(c, 2.5, true); break;
    case 'house': c.scale(1.25, 1.25); gingerHouse(c, d.v || 0); break;
    case 'snowman': c.scale(1.3, 1.3); snowman(c); break;
    case 'pond': pond(c, d); break;
    case 'gifts': c.scale(1.3, 1.3); gifts(c); break;
    case 'cane': cane(c); break;
    case 'lamp': lantern(c); break;
    case 'sign': northPole(c); break;
    case 'reindeer': reindeerStatue(c); break;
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
