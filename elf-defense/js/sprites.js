// Figurines and procedural artwork for ELF DEFENSE.
// All functions draw centered at (0,0) in world units.

// Figurine art, seen from above (cut-out images). Towers without art fall back to drawn sprites.
// ax/ay = the figure's center; aim = the direction (radians, screen space) the
// weapon points in the image, so the figure can turn to face its target.
export const ART = {
  dart: { motion: 'art/dart-motion.webp', src: 'art/dart.webp', card: 'art/dart-card.webp', w: 304, h: 320, ax: 146, ay: 155, size: 320, aim: 0.35 },
  sniper: { motion: 'art/sniper-motion.webp', src: 'art/sniper.webp', card: 'art/sniper-card.webp', w: 316, h: 320, ax: 118, ay: 149, size: 320, aim: 0.6 },
  present: { motion: 'art/present-motion.webp', src: 'art/present.webp', card: 'art/present-card.webp', w: 241, h: 320, ax: 107, ay: 162, size: 320, aim: 0.6 },
  kris: { motion: 'art/kris-motion.webp', src: 'art/kris.webp', card: 'art/kris-card.webp', w: 320, h: 313, ax: 151, ay: 150, size: 320, aim: 1.571 },
  gingerbread: { motion: 'art/gingerbread-motion.webp', src: 'art/gingerbread.webp', card: 'art/gingerbread-card.webp', w: 261, h: 320, ax: 132, ay: 185, size: 320, aim: 1.571 },
  ninja: { poses: 'art/ninja-poses.webp', crop: [20, 8, 72, 91], src: 'art/ninja.webp', card: 'art/ninja-card.webp', w: 319, h: 320, ax: 160, ay: 160, size: 320, aim: 1.571, boost: 1.2 },
  candy: { src: 'art/candy.webp', card: 'art/candy-card.webp', w: 216, h: 320, ax: 124, ay: 161, size: 320, aim: -1.571, boost: 1.35 },
  reindeer: { src: 'art/reindeer.webp', w: 271, h: 320, ax: 134, ay: 160, size: 320, aim: 0.95, boost: 1.2 },
  wrap: { src: 'art/wrap.webp', card: 'art/wrap-card.webp', w: 284, h: 320, ax: 142, ay: 182, size: 320, aim: 0.48, boost: 1.2 },
  cocoa: { src: 'art/cocoa.webp', card: 'art/cocoa-card.webp', w: 320, h: 320, ax: 160, ay: 160, size: 320, aim: null, boost: 1.25 },
  workshop: { src: 'art/workshop.webp', card: 'art/workshop-card.webp', w: 320, h: 302, ax: 160, ay: 151, size: 320, aim: null, boost: 1.25 },
  melter: { motion: 'art/melter-motion.webp', src: 'art/melter.webp', card: 'art/melter-card.webp', w: 320, h: 303, ax: 160, ay: 157, size: 320, aim: null, boost: 1.25 },
};
function loadImg(src, done) {
  return new Promise((res) => {
    const img = new Image();
    img.onload = () => { done(img); res(); };
    img.onerror = () => res();
    img.src = src;
  });
}
let giants, rolling;
export function loadArt() {
  const towers = Object.values(ART).flatMap((a) => [
    loadImg(a.src, (img) => { a.img = img; }),
    ...(a.motion ? [loadImg(a.motion, img => { a.frames = img; })] : []),
    ...(a.poses ? [loadImg(a.poses, (img) => { a.sheet = img; })] : []),
    ...(a.card ? [loadImg(a.card, (img) => { a.cardImg = img; })] : []),
  ]);
  return Promise.all([
    ...towers,
    loadImg('art/frost-poses.webp', img => { giants = img; }),
    loadImg('art/rolling.webp', img => { rolling = img; }),
  ]);
}

export const PATH_COLORS = ['#c41e3a', '#1f7a3c', '#c9a227'];
const TAU = Math.PI * 2;

function circ(c, x, y, r, fill, stroke, lw = 2) {
  c.beginPath(); c.arc(x, y, r, 0, TAU);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); }
}
function ell(c, x, y, rx, ry, fill, rot = 0) { c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, TAU); c.fillStyle = fill; c.fill(); }
function rr(c, x, y, w, h, r, fill, stroke, lw = 2) {
  c.beginPath(); c.roundRect(x, y, w, h, r);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); }
}
function radial(c, x, y, r, stops) {
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  stops.forEach(([o, col]) => g.addColorStop(o, col));
  return g;
}
function star(c, x, y, r, n = 5, inner = 0.45, fill = '#ffd84a') {
  c.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const rad = i % 2 ? r * inner : r, a = (i / (n * 2)) * TAU - Math.PI / 2;
    c.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
  }
  c.closePath(); c.fillStyle = fill; c.fill();
}

// ---------------------------------------------------------------- elves
function elfHead(c, x, y, s, hat = '#d62839', opts = {}) {
  // ears
  c.fillStyle = '#f2c6a0';
  c.beginPath(); c.moveTo(x - 7 * s, y); c.lineTo(x - 13 * s, y - 5 * s); c.lineTo(x - 6 * s, y - 4 * s); c.fill();
  c.beginPath(); c.moveTo(x + 7 * s, y); c.lineTo(x + 13 * s, y - 5 * s); c.lineTo(x + 6 * s, y - 4 * s); c.fill();
  circ(c, x, y, 7.5 * s, radial(c, x, y, 7.5 * s, [[0, '#ffe0c4'], [1, '#e9b58c']]));
  // face
  circ(c, x - 2.6 * s, y + 0.5 * s, 1.1 * s, '#2b1d14'); circ(c, x + 2.6 * s, y + 0.5 * s, 1.1 * s, '#2b1d14');
  circ(c, x - 3.8 * s, y + 3 * s, 1.4 * s, 'rgba(230,90,90,.35)'); circ(c, x + 3.8 * s, y + 3 * s, 1.4 * s, 'rgba(230,90,90,.35)');
  if (opts.goggles) {
    rr(c, x - 6.5 * s, y - 2 * s, 13 * s, 4.6 * s, 2 * s, opts.goggles, '#203040', 1);
  }
  if (opts.mask) { rr(c, x - 7.6 * s, y + 1.5 * s, 15.2 * s, 5 * s, 2 * s, opts.mask); }
  // pointy hat
  c.fillStyle = hat;
  c.beginPath(); c.moveTo(x - 8 * s, y - 3 * s); c.quadraticCurveTo(x, y - 12 * s, x + 8 * s, y - 3 * s);
  c.quadraticCurveTo(x + 6 * s, y - 14 * s, x + 12 * s, y - 19 * s); c.quadraticCurveTo(x - 2 * s, y - 16 * s, x - 8 * s, y - 3 * s); c.fill();
  rr(c, x - 8.5 * s, y - 5 * s, 17 * s, 3.5 * s, 1.5 * s, opts.band || '#f6f6f6');
  circ(c, x + 12 * s, y - 19 * s, 2.3 * s, opts.pom || '#ffd84a');
}

function bodyBlob(c, s, color, belt = '#6b3e1f') {
  ell(c, 0, 9 * s, 12 * s, 10 * s, radial(c, 0, 9 * s, 13 * s, [[0, lighten(color)], [1, color]]));
  rr(c, -11 * s, 9 * s, 22 * s, 3.5 * s, 1.5 * s, belt);
  rr(c, -2.5 * s, 8.4 * s, 5 * s, 4.6 * s, 1, '#e8c547');
}

function lighten(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, (n >> 16) + 50), g = Math.min(255, ((n >> 8) & 255) + 50), b = Math.min(255, (n & 255) + 50);
  return `rgb(${r},${g},${b})`;
}

// Arm + held item rotated toward the aim angle.
function aimArm(c, s, angle, kick, drawItem) {
  c.save();
  c.translate(0, 4 * s);
  c.rotate(angle);
  c.translate(-kick * 4 * s, 0);
  drawItem(c, s);
  c.restore();
}

// ---------------------------------------------------------------- towers
export function drawTowerBase(c, type, r, tiers, t) {
  const max = Math.max(...tiers);
  const dom = tiers.indexOf(max);
  // ground shadow + snowy platform
  ell(c, 0, r * 0.55, r * 1.05, r * 0.45, 'rgba(20,40,70,.22)');
  // upgrade glow
  if (max >= 4) {
    const pulse = 0.55 + Math.sin(t * 3) * 0.2;
    const g = c.createRadialGradient(0, 0, r * 0.3, 0, 0, r * (max === 5 ? 2.0 : 1.6));
    g.addColorStop(0, hexA(PATH_COLORS[dom], 0.45 * pulse)); g.addColorStop(1, hexA(PATH_COLORS[dom], 0));
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, r * (max === 5 ? 2.0 : 1.6), 0, TAU); c.fill();
  }
  circ(c, 0, r * 0.2, r * 0.95, radial(c, 0, r * 0.2, r, [[0, '#ffffff'], [1, '#dbe7f3']]), max >= 3 ? PATH_COLORS[dom] : '#b9c9d9', max >= 3 ? 3 : 1.5);
}

export function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
}

export function drawTierPips(c, r, tiers) {
  const y = r * 1.12;
  for (let p = 0; p < 3; p++) {
    const x0 = (p - 1) * 13 - 6;
    for (let i = 0; i < 5; i++) {
      const on = i < tiers[p];
      if (!on && i > 1) continue;
      c.fillStyle = on ? PATH_COLORS[p] : 'rgba(40,60,90,.25)';
      c.fillRect(x0 + (i % 5) * 2.6, y, 2, 3.4);
    }
  }
}

// Main tower drawing. `t` is the engine tower, `time` seconds.
export function drawTower(c, tw, time, aimAngle) {
  const { type, tiers } = tw;
  const r = tw.r;
  const max = Math.max(...tiers);
  const dom = tiers.indexOf(max);
  const kick = Math.max(0, tw.fireT || 0) / 0.12;
  const sc = 1 + max * 0.04;
  const s = (r / 20) * sc;
  const art = ART[type];
  if (art && art.img) {
    drawArtTower(c, tw, art, time, aimAngle, r, max, dom, kick, sc);
    drawTierPips(c, r, tiers);
    return;
  }
  drawTowerBase(c, type, r, tiers, time);
  c.save();
  if (tw.frozenT > 0) c.filter = 'saturate(0.3) brightness(1.15)';
  const accent = max ? PATH_COLORS[dom] : null;
  const A = aimAngle;
  switch (type) {
    case 'dart': {
      bodyBlob(c, s, '#2f8f46', '#6b3e1f');
      if (tiers[2] >= 4) { // commander cape
        c.fillStyle = '#1f5fa8'; c.beginPath(); c.moveTo(-11 * s, 2 * s); c.lineTo(11 * s, 2 * s); c.lineTo(14 * s, 20 * s); c.lineTo(-14 * s, 20 * s); c.fill();
      }
      aimArm(c, s, A, kick, (c, s) => {
        rr(c, 0, -2.5 * s, 13 * s, 5 * s, 2.5 * s, '#2f8f46');
        circ(c, 14 * s, 0, 3 * s, '#f2c6a0');
        const n = tiers[1] >= 3 ? 3 : tiers[0] >= 2 ? 2 : 1;
        for (let i = 0; i < n; i++) {
          const off = (i - (n - 1) / 2) * 3.5 * s;
          c.fillStyle = tiers[0] >= 5 ? '#ffd84a' : '#8b5a2b';
          c.fillRect(13 * s, off - 1 * s, (tiers[0] >= 5 ? 20 : 14) * s, 2 * s);
          c.fillStyle = '#cfd8e3'; c.beginPath(); c.moveTo((tiers[0] >= 5 ? 33 : 27) * s, off - 2.4 * s); c.lineTo((tiers[0] >= 5 ? 38 : 31) * s, off); c.lineTo((tiers[0] >= 5 ? 33 : 27) * s, off + 2.4 * s); c.fill();
          c.fillStyle = '#e63946'; c.fillRect(12 * s, off - 2 * s, 3 * s, 4 * s);
        }
      });
      elfHead(c, 0, -4 * s, s, tiers[1] >= 4 ? '#f2b632' : '#d62839', { goggles: tiers[2] >= 2 ? '#7fd8ff' : null, band: accent || '#f6f6f6' });
      if (tiers[0] >= 3) { rr(c, -15 * s, 4 * s, 5 * s, 12 * s, 2 * s, '#8b5a2b'); } // quiver
      break;
    }
    case 'melter': {
      c.save(); c.rotate(tw.spin || 0);
      const hr = 17 * s;
      c.beginPath();
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; c.lineTo(Math.cos(a) * hr, Math.sin(a) * hr); }
      c.closePath();
      c.fillStyle = radial(c, 0, 0, hr, [[0, '#d9dee4'], [1, tiers[0] >= 3 ? '#8a3b22' : '#6d7782']]); c.fill();
      c.strokeStyle = '#3c434b'; c.lineWidth = 2; c.stroke();
      const nozzles = tiers[1] >= 3 ? 12 : 6;
      for (let i = 0; i < nozzles; i++) {
        const a = (i / nozzles) * TAU;
        c.save(); c.rotate(a); rr(c, hr - 3 * s, -2.4 * s, 8 * s, 4.8 * s, 1.5, '#b87333', '#5a3417', 1); c.restore();
      }
      c.restore();
      const heat = tiers[0] >= 3 || tiers[2] >= 3 ? 1 : 0.6;
      circ(c, 0, 0, 8 * s, radial(c, 0, 0, 8 * s, [[0, '#fff3b0'], [0.5, '#ff8c1a'], [1, `rgba(200,40,0,${heat})`]]));
      // little operator elf
      elfHead(c, 0, -2 * s, s * 0.7, '#d62839', { band: accent || '#f6f6f6' });
      break;
    }
    case 'sniper': {
      bodyBlob(c, s, '#e8eef3', '#7a8a96');
      // camo blotches
      ell(c, -5 * s, 8 * s, 3 * s, 2 * s, '#9fb3a5'); ell(c, 5 * s, 12 * s, 3 * s, 2 * s, '#9fb3a5');
      aimArm(c, s, A, kick, (c, s) => {
        rr(c, 0, -3 * s, 12 * s, 6 * s, 3 * s, '#e8eef3');
        c.fillStyle = '#3b3f45'; c.fillRect(6 * s, -2 * s, (tiers[0] >= 5 ? 40 : 32) * s, 3.2 * s);
        rr(c, 10 * s, -5.5 * s, 10 * s, 3 * s, 1.5, tiers[2] >= 3 ? '#ff5a3c' : '#1e2328');
        c.fillStyle = '#6b4a2e'; c.fillRect(2 * s, -2.5 * s, 9 * s, 5 * s);
        if (tiers[1] >= 3) { c.fillStyle = '#3b3f45'; c.fillRect(6 * s, 2 * s, 30 * s, 2.6 * s); }
      });
      elfHead(c, 0, -4 * s, s, '#e8eef3', { goggles: tiers[2] >= 3 ? '#ff8c66' : '#9ad1ff', band: accent || '#9fb3a5', pom: '#e8eef3' });
      break;
    }
    case 'ninja': {
      bodyBlob(c, s, tiers[1] >= 4 ? '#2a1a3a' : '#7a1020', '#111');
      aimArm(c, s, A, kick, (c, s) => {
        rr(c, 0, -2.5 * s, 12 * s, 5 * s, 2.5 * s, '#7a1020');
        drawCookie(c, 16 * s, 0, 5 * s, time * 6);
      });
      elfHead(c, 0, -4 * s, s, tiers[1] >= 4 ? '#2a1a3a' : '#1d6b35', { mask: '#151515', band: accent || '#d62839', pom: '#d62839' });
      if (tiers[2] >= 5 || tiers[0] >= 5) star(c, 0, -26 * s, 5 * s, 5, 0.45, '#ffd84a');
      break;
    }
    case 'gingerbread': {
      drawGingerMan(c, 0, 4 * s, s * 1.15, tiers[0] >= 5 ? '#a0522d' : '#b5651d');
      aimArm(c, s, A, kick, (c, s) => { drawGingerMan(c, 17 * s, 0, s * 0.45); });
      if (tiers[1] >= 3) { c.strokeStyle = '#ffffff'; c.lineWidth = 2 * s; c.beginPath(); c.arc(0, 4 * s, 14 * s, 0.3, 2.8); c.stroke(); }
      if (accent) { rr(c, -7 * s, -16 * s, 14 * s, 3 * s, 1.5, accent); }
      break;
    }
    case 'present': {
      // mortar tube wrapped like a present
      aimArm(c, s, A, kick, (c, s) => {
        const L = (tiers[0] >= 4 ? 24 : 18) * s;
        rr(c, 0, -7 * s, L, 14 * s, 3 * s, tiers[2] >= 4 ? '#2b2b2b' : '#1f7a3c', '#0f3d1e', 1.5);
        c.fillStyle = '#f2b632'; c.fillRect(L * 0.45, -7 * s, 3 * s, 14 * s);
        circ(c, L, 0, 5 * s, '#0f3d1e');
      });
      rr(c, -12 * s, -6 * s, 24 * s, 20 * s, 4 * s, '#c81d25', '#7d1015', 1.5);
      c.fillStyle = '#f2b632'; c.fillRect(-2 * s, -6 * s, 4 * s, 20 * s); c.fillRect(-12 * s, 2 * s, 24 * s, 4 * s);
      drawBow(c, 0, -7 * s, 6 * s, '#f2b632');
      if (tiers[1] >= 5) { for (let i = -1; i <= 1; i += 2) rr(c, i * 15 * s - 3 * s, -2 * s, 6 * s, 14 * s, 2, '#f2b632'); }
      if (accent) circ(c, 10 * s, 12 * s, 3 * s, accent);
      break;
    }
    case 'candy': {
      circ(c, 0, 4 * s, 13 * s, '#7a4a2a');
      aimArm(c, s, A, kick, (c, s) => {
        const L = (tiers[0] >= 3 ? 34 : 26) * s;
        const w = (tiers[1] >= 3 ? 12 : 9) * s;
        c.save(); c.beginPath(); c.roundRect(-2 * s, -w / 2, L, w, w / 2); c.clip();
        c.fillStyle = '#fff'; c.fillRect(-2 * s, -w / 2, L, w);
        c.fillStyle = '#e02434';
        for (let x = -6; x < L / s; x += 7) { c.beginPath(); c.moveTo(x * s, -w / 2); c.lineTo((x + 4) * s, -w / 2); c.lineTo((x + 7) * s, w / 2); c.lineTo((x + 3) * s, w / 2); c.fill(); }
        c.restore();
        if (tiers[1] >= 2) { c.save(); c.translate(0, w * 0.9); c.scale(0.7, 0.7); c.fillStyle = '#e02434'; c.fillRect(0, -w / 2, L, w); c.restore(); }
      });
      circ(c, 0, 4 * s, 7 * s, '#4d2c17');
      elfHead(c, 0, -2 * s, s * 0.7, '#e02434', { band: accent || '#ffffff' });
      break;
    }
    case 'wrap': {
      bodyBlob(c, s, '#b0174a', '#f2b632');
      aimArm(c, s, A, kick, (c, s) => {
        rr(c, 0, -2.5 * s, 10 * s, 5 * s, 2.5 * s, '#b0174a');
        rr(c, 9 * s, -6 * s, 8 * s, 12 * s, 3 * s, tiers[2] >= 3 ? '#7b2cbf' : '#e63946', '#fff', 1.2);
        c.fillStyle = '#ffd84a'; c.fillRect(11 * s, -6 * s, 1.5 * s, 12 * s); c.fillRect(14 * s, -6 * s, 1.5 * s, 12 * s);
        if (tiers[1] >= 4) { rr(c, 9 * s, 8 * s, 8 * s, 10 * s, 3 * s, '#2a9d8f'); rr(c, 9 * s, -18 * s, 8 * s, 10 * s, 3 * s, '#f2b632'); }
      });
      elfHead(c, 0, -4 * s, s, '#2a9d8f', { band: accent || '#f6f6f6' });
      if (tiers[1] >= 5) { c.strokeStyle = 'rgba(230,57,70,.6)'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 26 * s, time * 4, time * 4 + 4); c.stroke(); }
      break;
    }
    case 'reindeer': {
      const n = Math.min(tw.s?.summons || 0, 8);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + time;
        c.save(); c.translate(Math.cos(a) * 34, Math.sin(a) * 34); c.scale(0.55, 0.55); drawReindeer(c, 1, time, 0, false); c.restore();
      }
      drawReindeer(c, s, time, A, tiers[0] >= 5);
      if (accent) rr(c, -8 * s, 14 * s, 16 * s, 3 * s, 1.5, accent);
      break;
    }
    case 'cocoa': {
      // stall with striped awning
      rr(c, -16 * s, -2 * s, 32 * s, 18 * s, 3 * s, '#8b5a2b', '#5a3417', 1.5);
      for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? '#ffffff' : (tiers[1] >= 3 ? '#2a9d8f' : '#d62839'); c.fillRect(-18 * s + i * 6 * s, -12 * s, 6 * s, 10 * s); }
      rr(c, -18 * s, -14 * s, 36 * s, 4 * s, 2, '#7a1020');
      // giant mug
      const mg = tiers[0] >= 3 ? 1.3 : 1;
      rr(c, -6 * mg * s, 0, 12 * mg * s, 12 * mg * s, 2 * s, '#f6f6f6', '#c8d3df', 1);
      c.strokeStyle = '#f6f6f6'; c.lineWidth = 2.4 * s; c.beginPath(); c.arc(7 * mg * s, 6 * mg * s, 3.5 * s, -1.2, 1.2); c.stroke();
      ell(c, 0, 1 * s, 5.5 * mg * s, 2 * s, '#5a3417');
      if (tiers[0] >= 1) { circ(c, -2 * s, 0, 1.8 * s, '#fff'); circ(c, 2 * s, 0.5 * s, 1.8 * s, '#fff'); }
      for (let i = 0; i < 3; i++) {
        const y = -6 * s - ((time * 14 + i * 7) % 20) * s; c.strokeStyle = `rgba(255,255,255,${0.6 - ((time * 14 + i * 7) % 20) / 34})`;
        c.lineWidth = 2; c.beginPath(); c.moveTo((i - 1) * 3 * s, y); c.quadraticCurveTo((i - 1) * 3 * s + 3, y - 4, (i - 1) * 3 * s, y - 8); c.stroke();
      }
      if (tiers[2] >= 3) { circ(c, 12 * s, 10 * s, 5 * s, '#f2b632', '#a87b16', 1); c.fillStyle = '#7a5a10'; c.font = `bold ${7 * s}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('$', 12 * s, 10.5 * s); }
      if (accent) rr(c, -16 * s, 14 * s, 32 * s, 3 * s, 1.5, accent);
      break;
    }
    case 'workshop': {
      const w = 40 * s, h = 26 * s;
      rr(c, -w / 2, -h / 2 + 4 * s, w, h, 3 * s, '#a63d2b', '#6e2418', 1.5);
      c.fillStyle = '#ffffff';
      c.beginPath(); c.moveTo(-w / 2 - 4 * s, -h / 2 + 6 * s); c.lineTo(0, -h / 2 - 12 * s); c.lineTo(w / 2 + 4 * s, -h / 2 + 6 * s); c.fill();
      c.fillStyle = '#2f6f4e'; c.beginPath(); c.moveTo(-w / 2 - 2 * s, -h / 2 + 4 * s); c.lineTo(0, -h / 2 - 9 * s); c.lineTo(w / 2 + 2 * s, -h / 2 + 4 * s); c.fill();
      rr(c, -5 * s, 2 * s, 10 * s, 12 * s, 2, '#5a3417');
      rr(c, -16 * s, 0, 8 * s, 7 * s, 1, '#ffd36b'); rr(c, 8 * s, 0, 8 * s, 7 * s, 1, '#ffd36b');
      rr(c, 10 * s, -22 * s, 6 * s, 10 * s, 1, '#6e2418');
      // gear
      c.save(); c.translate(-14 * s, -12 * s); c.rotate(time * 1.5); drawGear(c, 5 * s, '#c9cfd6'); c.restore();
      if (tw.s?.attacks) {
        aimArm(c, s, A, kick, (c, s) => { rr(c, 6 * s, -3 * s, 16 * s, 6 * s, 2, '#3b3f45'); });
      }
      if (tiers[1] >= 3) { rr(c, 14 * s, 6 * s, 10 * s, 8 * s, 2, '#e63946'); c.fillStyle = '#f2b632'; c.fillRect(18 * s, 6 * s, 2 * s, 8 * s); }
      if (accent) rr(c, -w / 2, h / 2 + 2 * s, w, 3 * s, 1.5, accent);
      break;
    }
    case 'kris': {
      drawKris(c, s, A, kick, tiers, time);
      break;
    }
  }
  // tier-5 flourish
  if (max === 5) {
    c.save(); c.globalAlpha = 0.85;
    for (let i = 0; i < 4; i++) {
      const a = time * 2 + (i * TAU) / 4;
      star(c, Math.cos(a) * r * 1.35, Math.sin(a) * r * 1.35 - 4, 3.2, 4, 0.4, PATH_COLORS[dom]);
    }
    c.restore();
  }
  c.restore();
  drawTierPips(c, r, tiers);
}

function drawKris(c, s, A, kick, tiers, time) {
  const max = Math.max(...tiers);
  const glow = tiers[2] >= 3 || max >= 4;
  if (glow) {
    const g = c.createRadialGradient(0, 0, 4, 0, 0, 34 * s);
    g.addColorStop(0, 'rgba(255,230,120,.0)'); g.addColorStop(0.6, `rgba(255,215,90,${0.25 + Math.sin(time * 4) * 0.08})`); g.addColorStop(1, 'rgba(255,215,90,0)');
    c.fillStyle = g; circ(c, 0, 0, 34 * s, g);
  }
  // huge shoulders / body
  ell(c, 0, 8 * s, 20 * s, 14 * s, radial(c, 0, 6 * s, 20 * s, [[0, '#ff4d4d'], [1, '#b3121b']]));
  // fur trim
  rr(c, -3 * s, -2 * s, 6 * s, 22 * s, 3, '#f8f8f8');
  // black belt + buckle
  rr(c, -19 * s, 12 * s, 38 * s, 5 * s, 2, '#111');
  rr(c, -4 * s, 11 * s, 8 * s, 7 * s, 1.5, tiers[0] >= 5 ? '#fff6c2' : '#f2b632');
  // arms: two massive arms, the punching one rotates toward the target
  const punch = (side) => {
    c.save(); c.translate(side * 15 * s, 2 * s); c.rotate(A + side * 0.25);
    const ext = kick * 6 * s;
    ell(c, 9 * s + ext, 0, 11 * s, 6.5 * s, '#c4161f');
    // bicep bulge
    ell(c, 6 * s + ext, -3 * s, 6 * s, 4 * s, '#d8262f');
    rr(c, 17 * s + ext, -5 * s, 4 * s, 10 * s, 2, '#f8f8f8');
    circ(c, 25 * s + ext, 0, 6 * s, tiers[1] >= 3 ? '#ffe07a' : '#e9b58c', '#8a5a3a', 1);
    if (tiers[1] >= 4 || tiers[2] >= 4) circ(c, 25 * s + ext, 0, 8.5 * s, null, 'rgba(255,220,90,.8)', 2);
    c.restore();
  };
  punch(-1); punch(1);
  // head + big beard
  circ(c, 0, -10 * s, 9 * s, '#f0c39c');
  c.fillStyle = '#ffffff';
  c.beginPath(); c.moveTo(-10 * s, -10 * s); c.quadraticCurveTo(-12 * s, 6 * s, 0, 10 * s); c.quadraticCurveTo(12 * s, 6 * s, 10 * s, -10 * s); c.quadraticCurveTo(0, -2 * s, -10 * s, -10 * s); c.fill();
  // stern eyebrows + eyes
  c.strokeStyle = '#ffffff'; c.lineWidth = 2.4 * s;
  c.beginPath(); c.moveTo(-6 * s, -15 * s); c.lineTo(-1.5 * s, -13 * s); c.moveTo(6 * s, -15 * s); c.lineTo(1.5 * s, -13 * s); c.stroke();
  circ(c, -3.5 * s, -11.5 * s, 1.2 * s, '#1c1c1c'); circ(c, 3.5 * s, -11.5 * s, 1.2 * s, '#1c1c1c');
  // mustache
  ell(c, -3.5 * s, -6.5 * s, 4.5 * s, 2.2 * s, '#f2f2f2', 0.25); ell(c, 3.5 * s, -6.5 * s, 4.5 * s, 2.2 * s, '#f2f2f2', -0.25);
  // hat
  c.fillStyle = '#c4161f'; c.beginPath(); c.moveTo(-9 * s, -16 * s); c.quadraticCurveTo(0, -28 * s, 12 * s, -24 * s); c.lineTo(9 * s, -16 * s); c.fill();
  rr(c, -10 * s, -18 * s, 20 * s, 4 * s, 2, '#f8f8f8'); circ(c, 13 * s, -24 * s, 3 * s, '#f8f8f8');
  if (max >= 5) { star(c, 0, -34 * s, 6 * s, 5, 0.45, '#ffe066'); }
  if (tiers[2] >= 5) {
    c.save(); c.globalAlpha = 0.5; c.strokeStyle = '#ffe066'; c.lineWidth = 2;
    c.beginPath(); c.arc(0, 0, 40 * s, time, time + 5); c.stroke(); c.restore();
  }
}

function drawReindeer(c, s, time, A, glowNose) {
  ell(c, 0, 6 * s, 11 * s, 13 * s, radial(c, 0, 6 * s, 13 * s, [[0, '#b07a4f'], [1, '#7a4a2a']]));
  c.save(); c.rotate(A + Math.PI / 2);
  ell(c, 0, -8 * s, 7 * s, 9 * s, '#8a5a35');
  // antlers
  c.strokeStyle = '#d9b382'; c.lineWidth = 2.2 * s; c.lineCap = 'round';
  for (const side of [-1, 1]) {
    c.beginPath(); c.moveTo(side * 4 * s, -12 * s); c.lineTo(side * 11 * s, -20 * s); c.lineTo(side * 15 * s, -19 * s);
    c.moveTo(side * 8 * s, -16 * s); c.lineTo(side * 7 * s, -23 * s); c.stroke();
  }
  circ(c, -3 * s, -10 * s, 1.2 * s, '#1c1c1c'); circ(c, 3 * s, -10 * s, 1.2 * s, '#1c1c1c');
  const nose = glowNose ? '#ffe066' : '#3b2416';
  if (glowNose) circ(c, 0, -17 * s, 6 * s, 'rgba(255,230,100,.35)');
  circ(c, 0, -16.5 * s, 2.6 * s, nose);
  c.restore();
  rr(c, -8 * s, 0, 16 * s, 3 * s, 1.5, '#d62839');
  circ(c, 0, 3 * s, 2 * s, '#f2b632');
}

export function drawGingerMan(c, x, y, s, col = '#b5651d') {
  c.save(); c.translate(x, y);
  c.fillStyle = col;
  circ(c, 0, -9 * s, 6 * s, col);
  c.beginPath(); c.roundRect(-5 * s, -4 * s, 10 * s, 12 * s, 3 * s); c.fill();
  c.lineCap = 'round'; c.strokeStyle = col; c.lineWidth = 4 * s;
  c.beginPath(); c.moveTo(-4 * s, -1 * s); c.lineTo(-10 * s, 3 * s); c.moveTo(4 * s, -1 * s); c.lineTo(10 * s, 3 * s);
  c.moveTo(-3 * s, 7 * s); c.lineTo(-6 * s, 14 * s); c.moveTo(3 * s, 7 * s); c.lineTo(6 * s, 14 * s); c.stroke();
  c.strokeStyle = '#fff'; c.lineWidth = 1 * s;
  c.beginPath(); c.arc(0, -8 * s, 3 * s, 0.3, 2.8); c.stroke();
  circ(c, -2 * s, -10 * s, 0.9 * s, '#fff'); circ(c, 2 * s, -10 * s, 0.9 * s, '#fff');
  circ(c, 0, 0, 1.1 * s, '#e63946'); circ(c, 0, 4 * s, 1.1 * s, '#2a9d8f');
  c.restore();
}

export function drawCookie(c, x, y, r, rot) {
  c.save(); c.translate(x, y); c.rotate(rot);
  c.beginPath();
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, rad = i % 2 ? r * 0.45 : r; c.lineTo(Math.cos(a) * rad, Math.sin(a) * rad); }
  c.closePath(); c.fillStyle = '#d08a46'; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = Math.max(1, r * 0.18); c.stroke();
  circ(c, 0, 0, r * 0.22, '#e63946');
  c.restore();
}

function drawBow(c, x, y, r, col) {
  c.fillStyle = col;
  c.beginPath(); c.ellipse(x - r * 0.7, y, r * 0.8, r * 0.5, -0.5, 0, TAU); c.fill();
  c.beginPath(); c.ellipse(x + r * 0.7, y, r * 0.8, r * 0.5, 0.5, 0, TAU); c.fill();
  circ(c, x, y, r * 0.35, '#c98f12');
}

function drawGear(c, r, col) {
  c.fillStyle = col;
  c.beginPath();
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, rad = i % 2 ? r : r * 0.75; c.lineTo(Math.cos(a) * rad, Math.sin(a) * rad); }
  c.closePath(); c.fill(); circ(c, 0, 0, r * 0.35, '#7a828c');
}

// ---------------------------------------------------------------- enemies
// Enemy sprites are pre-rendered into small canvases for speed.
const enemyCache = new Map();

export function enemySprite(type, def, pxScale) {
  const key = type + '@' + pxScale;
  if (enemyCache.has(key)) return enemyCache.get(key);
  const pad = def.boss ? 30 : 8;
  const size = Math.ceil((def.r * 2 + pad * 2) * pxScale);
  const cv = makeCanvas(size, size);
  const c = cv.getContext('2d');
  c.scale(pxScale, pxScale);
  c.translate(def.r + pad, def.r + pad);
  if (!drawEnemyFrame(c, type, def.r, 0)) drawEnemyShape(c, type, def);
  const out = { cv, half: (def.r + pad), size };
  enemyCache.set(key, out);
  return out;
}

// The guide and game use the same model. Draw the moving pose directly
// from the sheet to avoid caching a dozen extra canvases per pixel scale.
export function drawEnemyFrame(c, type, r, phase) {
  if (rolling && (type === 'basic' || type === 'giant')) {
    const cell = rolling.height, frame = Math.floor(phase * 8) % 16;
    const lift = .14 * r * Math.sin(phase * Math.PI) ** 2;
    ell(c, .12 * r, .92 * r, r * .86, r * .23, 'rgba(35,56,100,.23)');
    c.drawImage(rolling, frame * cell, 0, cell, cell, -1.1*r, -1.1*r - lift, 2.2*r, 2.2*r);
    return true;
  }
  if (!giants || (type !== 'frostGiant' && type !== 'colossus')) return false;
  const cell = giants.height / 2;
  const frame = Math.floor(phase * 12) % 12;
  const height = 2.5 * r + (type === 'colossus' ? 6 : 0);
  const lift = Math.abs(Math.sin(phase * TAU)) * .09 * r;
  ell(c, .07 * r, .98 * r, r * .96, r * .23, 'rgba(35,56,100,.23)');
  c.drawImage(giants, frame * cell + 9, (type === 'colossus' ? cell : 0) + 20, 142, 112,
    -1.33 * r, r - height - lift, 2.66 * r, height);
  return true;
}

function makeCanvas(w, h) {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
}

function snowball(c, r, base, shade, opts = {}) {
  // soft contact shadow, lit from the top-left like the figurines
  const sg = c.createRadialGradient(r * 0.15, r * 0.85, 0, r * 0.15, r * 0.85, r);
  sg.addColorStop(0, 'rgba(30,50,85,.35)'); sg.addColorStop(1, 'rgba(30,50,85,0)');
  c.save(); c.translate(0, r * 0.85); c.scale(1, 0.32); c.translate(0, -r * 0.85); c.fillStyle = sg; c.beginPath(); c.arc(r * 0.15, r * 0.85, r, 0, TAU); c.fill(); c.restore();
  const g = c.createRadialGradient(-r * 0.38, -r * 0.42, r * 0.05, 0, 0, r * 1.02);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.45, base); g.addColorStop(0.85, shade); g.addColorStop(1, darken(shade));
  circ(c, 0, 0, r, g);
  // rim light from below and a glossy highlight
  c.save(); c.beginPath(); c.arc(0, 0, r, 0, TAU); c.clip();
  c.strokeStyle = 'rgba(190,225,255,.55)'; c.lineWidth = r * 0.14; c.beginPath(); c.arc(r * 0.05, r * 0.08, r * 0.95, 0.35, 1.9); c.stroke();
  c.restore();
  ell(c, -r * 0.38, -r * 0.48, r * 0.3, r * 0.16, 'rgba(255,255,255,.9)', -0.6);
  // packed-snow texture
  c.fillStyle = 'rgba(255,255,255,.55)';
  for (let i = 0; i < 7; i++) { const a = i * 1.7, d = r * (0.25 + (i % 3) * 0.2); c.beginPath(); c.arc(Math.cos(a) * d, Math.sin(a) * d, r * 0.07, 0, TAU); c.fill(); }
  if (opts.face !== false) face(c, r);
}
// The grumpy face every snowball shares.
function face(c, r, ink = '#1a2232', glint = '#ffffff') {
  const ey = -r * 0.08, ex = r * 0.3, er = Math.max(1.4, r * 0.14);
  for (const sx of [-ex, ex]) {
    circ(c, sx, ey, er, ink);
    circ(c, sx - er * 0.35, ey - er * 0.35, er * 0.42, glint);
  }
  c.strokeStyle = ink; c.lineWidth = Math.max(1.3, r * 0.1); c.lineCap = 'round';
  c.beginPath(); c.moveTo(-ex - er * 1.4, ey - er * 2.1); c.lineTo(-ex + er * 0.9, ey - er * 1.2); c.moveTo(ex + er * 1.4, ey - er * 2.1); c.lineTo(ex - er * 0.9, ey - er * 1.2); c.stroke();
  c.beginPath(); c.arc(0, r * 0.46, r * 0.2, Math.PI + 0.5, TAU - 0.5); c.stroke();
  circ(c, -r * 0.5, r * 0.18, r * 0.11, 'rgba(255,120,140,.35)'); circ(c, r * 0.5, r * 0.18, r * 0.11, 'rgba(255,120,140,.35)');
}
// A cut block of ice: flat facets, brightest toward the top-left light.
function gem(c, r, [hi, light, mid, dark]) {
  ell(c, r * 0.12, r * 0.92, r * 0.85, r * 0.24, 'rgba(30,50,85,.26)');
  const N = 9, at = (i, k) => { const a = (i / N) * TAU - 0.35; return [Math.cos(a) * r * k, Math.sin(a) * r * k]; };
  for (let i = 0; i < N; i++) {
    const m = ((i + 0.5) / N) * TAU - 0.35, l = Math.cos(m - (-Math.PI * 0.75)); // 1 = facing the light
    c.beginPath(); c.moveTo(...at(i, 1.03)); c.lineTo(...at(i + 1, 1.03)); c.lineTo(...at(i + 1, 0.66)); c.lineTo(...at(i, 0.66)); c.closePath();
    c.fillStyle = l > 0.6 ? hi : l > 0 ? light : l > -0.6 ? mid : dark; c.fill();
    c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 0.7; c.stroke();
  }
  c.beginPath(); for (let i = 0; i < N; i++) c.lineTo(...at(i, 0.67)); c.closePath();
  const g = c.createLinearGradient(-r * 0.6, -r * 0.6, r * 0.6, r * 0.6);
  g.addColorStop(0, hi); g.addColorStop(0.5, light); g.addColorStop(1, mid);
  c.fillStyle = g; c.fill(); c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 0.9; c.stroke();
}
// Plates of clear ice bolted around a snowball, leaving the face showing.
function icePlates(c, r) {
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.52, b = a + TAU / 6 - 0.1, l = Math.cos((a + b) / 2 + Math.PI * 0.75);
    const p = (ang, k) => [Math.cos(ang) * r * k, Math.sin(ang) * r * k];
    c.beginPath(); c.moveTo(...p(a, 1.24)); c.lineTo(...p(b, 1.24)); c.lineTo(...p(b, 0.78)); c.lineTo(...p(a, 0.78)); c.closePath();
    c.fillStyle = l > 0.4 ? 'rgba(225,246,255,.94)' : l > -0.4 ? 'rgba(122,196,242,.92)' : 'rgba(44,124,192,.92)'; c.fill();
    c.strokeStyle = '#2873b4'; c.lineWidth = 0.9; c.stroke();
    c.beginPath(); c.moveTo(...p(a + 0.12, 1.14)); c.lineTo(...p(b - 0.3, 1.14)); c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 1.1; c.stroke();
  }
}
function darken(col) {
  if (col[0] !== '#') return col;
  const n = parseInt(col.slice(1), 16);
  return `rgb(${Math.round((n >> 16) * 0.72)},${Math.round(((n >> 8) & 255) * 0.72)},${Math.round((n & 255) * 0.78)})`;
}

function drawEnemyShape(c, type, def) {
  const r = def.r;
  switch (type) {
    case 'basic': snowball(c, r, '#f1f6fb', '#c2d3e4'); break;
    case 'fast': snowball(c, r, '#e3f4ff', '#8fc1ec'); break; // its speed streaks are drawn by the renderer
    case 'packed':
      snowball(c, r, '#e3ebf3', '#9fb2c6');
      c.strokeStyle = 'rgba(120,140,165,.5)'; c.lineWidth = 1.2;
      c.beginPath(); c.arc(0, 0, r * 0.75, 0.2, 1.4); c.stroke(); c.beginPath(); c.arc(0, 0, r * 0.6, 3.4, 4.6); c.stroke();
      break;
    case 'armored':
      snowball(c, r, '#e7f4ff', '#9cc7e6', { face: true });
      icePlates(c, r);
      break;
    case 'camo':
      snowball(c, r, '#d8e0d4', '#8f9e88', { face: false });
      for (const [x, y, w, col] of [[-0.4, -0.3, 0.35, '#7f9474'], [0.35, 0.2, 0.3, '#a2b099'], [-0.1, 0.5, 0.25, '#6d8062'], [0.4, -0.45, 0.2, '#8da482']]) ell(c, x * r, y * r, w * r, w * r * 0.7, col);
      face(c, r);
      break;
    case 'explosive':
      snowball(c, r, '#ffe3d2', '#e07a48', { face: false });
      for (const [col, w] of [['rgba(255,90,20,.45)', r * 0.34], ['#ff5a1f', r * 0.17], ['#ffe08a', r * 0.07]]) { // glowing cracks
        c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round';
        c.beginPath(); c.moveTo(-r * 0.92, -r * 0.1); c.lineTo(-r * 0.6, r * 0.12); c.lineTo(-r * 0.66, r * 0.5); c.moveTo(r * 0.5, -r * 0.8); c.lineTo(r * 0.62, -r * 0.42); c.lineTo(r * 0.92, -r * 0.2); c.moveTo(r * 0.3, r * 0.9); c.lineTo(r * 0.45, r * 0.55); c.stroke();
      }
      face(c, r);
      c.strokeStyle = '#5a3417'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -r); c.quadraticCurveTo(r * 0.3, -r * 1.15, r * 0.1, -r * 1.28); c.stroke();
      circ(c, r * 0.1, -r * 1.28, 4, 'rgba(255,170,40,.45)'); circ(c, r * 0.1, -r * 1.28, 2.2, '#fff0a0');
      break;
    case 'frozen':
      gem(c, r, ['#f2fbff', '#a9dcfa', '#58b0ea', '#1d68ab']);
      face(c, r);
      break;
    case 'giant':
      snowball(c, r, '#f6f9fd', '#b3c6da');
      ell(c, -r * 0.3, -r * 0.55, r * 0.35, r * 0.15, 'rgba(255,255,255,.8)', -0.4);
      break;
    case 'reinforced': {
      snowball(c, r, '#dfe7ef', '#8ea1b4', { face: false });
      // riveted steel bands, lit from the top-left
      const steel = c.createLinearGradient(-r, -r, r, r);
      steel.addColorStop(0, '#dfe6ee'); steel.addColorStop(0.45, '#7f8d9d'); steel.addColorStop(1, '#3c4857');
      const bands = () => { c.beginPath(); c.arc(0, 0, r * 0.96, 0, TAU); c.moveTo(-r * 0.86, r * 0.36); c.quadraticCurveTo(0, r * 0.84, r * 0.86, r * 0.36); c.moveTo(-r * 0.62, -r * 0.7); c.quadraticCurveTo(0, -r * 0.34, r * 0.62, -r * 0.7); };
      bands(); c.strokeStyle = 'rgba(25,35,50,.45)'; c.lineWidth = r * 0.27; c.stroke();
      bands(); c.strokeStyle = steel; c.lineWidth = r * 0.2; c.stroke();
      for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.39; circ(c, Math.cos(a) * r * 0.96, Math.sin(a) * r * 0.96, r * 0.075, '#f3f6fa', '#4a5667', 0.6); }
      face(c, r * 0.85);
      break;
    }
    case 'elite': {
      const aura = c.createRadialGradient(0, 0, r * 0.7, 0, 0, r * 1.4);
      aura.addColorStop(0, 'rgba(123,92,255,.55)'); aura.addColorStop(1, 'rgba(123,92,255,0)');
      circ(c, 0, 0, r * 1.4, aura);
      // crown of ice shards
      for (const [x, h, lean] of [[-0.5, 0.36, -0.2], [0.5, 0.36, 0.2], [-0.25, 0.48, -0.08], [0.25, 0.48, 0.08], [0, 0.6, 0]]) {
        c.beginPath(); c.moveTo((x - 0.15) * r, -r * 0.72); c.lineTo((x + lean) * r, -r * (0.85 + h)); c.lineTo((x + 0.15) * r, -r * 0.72);
        c.fillStyle = '#ddd2ff'; c.fill(); c.strokeStyle = '#6a4fe0'; c.lineWidth = 0.8; c.stroke();
      }
      gem(c, r, ['#f4efff', '#bba8ff', '#7d5ff2', '#35198f']);
      face(c, r, '#160a45', '#bff4ff');
      break;
    }
    case 'frostGiant': drawFrostGiant(c, r, '#7fc8f8', '#2f7fbf'); break;
    case 'colossus': drawFrostGiant(c, r, '#4f9fe3', '#173f80', true); break;
    case 'jackFrost': drawJack(c, r); break;
  }
}

function drawFrostGiant(c, r, light, dark, big) {
  ell(c, 0, r * 0.8, r * 1.05, r * 0.32, 'rgba(10,30,60,.25)');
  // arms
  for (const side of [-1, 1]) {
    ell(c, side * r * 0.95, r * 0.15, r * 0.38, r * 0.5, dark, side * 0.4);
    // icicle claws
    c.fillStyle = '#e8f6ff';
    for (let i = 0; i < 3; i++) { const x = side * (r * 1.05 + i * 4 - 4); c.beginPath(); c.moveTo(x - 3, r * 0.55); c.lineTo(x, r * 0.9); c.lineTo(x + 3, r * 0.55); c.fill(); }
  }
  circ(c, 0, 0, r, radial(c, 0, 0, r, [[0, '#eaf8ff'], [0.5, light], [1, dark]]));
  // ice crystals on head
  c.fillStyle = '#e8f6ff';
  for (let i = -2; i <= 2; i++) { const x = i * r * 0.28; c.beginPath(); c.moveTo(x - 5, -r * 0.8); c.lineTo(x, -r * (1.25 + (i === 0 ? 0.25 : 0)) - (big ? 6 : 0)); c.lineTo(x + 5, -r * 0.8); c.fill(); }
  // face
  c.fillStyle = '#0d2747'; c.beginPath(); c.moveTo(-r * 0.5, -r * 0.2); c.lineTo(-r * 0.12, -r * 0.05); c.lineTo(-r * 0.45, r * 0.05); c.fill();
  c.beginPath(); c.moveTo(r * 0.5, -r * 0.2); c.lineTo(r * 0.12, -r * 0.05); c.lineTo(r * 0.45, r * 0.05); c.fill();
  circ(c, -r * 0.3, -r * 0.05, 2.5, big ? '#ff5a5a' : '#9ff3ff'); circ(c, r * 0.3, -r * 0.05, 2.5, big ? '#ff5a5a' : '#9ff3ff');
  c.fillStyle = '#0d2747'; rr(c, -r * 0.35, r * 0.3, r * 0.7, r * 0.18, 3, '#0d2747');
  c.fillStyle = '#e8f6ff'; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(-r * 0.3 + i * r * 0.18, r * 0.3); c.lineTo(-r * 0.22 + i * r * 0.18, r * 0.42); c.lineTo(-r * 0.14 + i * r * 0.18, r * 0.3); c.fill(); }
  if (big) { c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, r * 0.85, 3.6, 5.2); c.stroke(); }
}

function drawJack(c, r) {
  // Jack Frost: an original icy sorcerer in a fur-trimmed frost cape, with a snowflake staff.
  const grad = (x0, y0, x1, y1, ...stops) => { const g = c.createLinearGradient(x0 * r, y0 * r, x1 * r, y1 * r); stops.forEach(([o, col]) => g.addColorStop(o, col)); return g; };
  const shape = (fill, fn, line) => { c.beginPath(); fn((x, y) => c.moveTo(x * r, y * r), (x, y) => c.lineTo(x * r, y * r), (a, b, x, y) => c.quadraticCurveTo(a * r, b * r, x * r, y * r)); c.closePath(); c.fillStyle = fill; c.fill(); if (line) { c.strokeStyle = line; c.lineWidth = 1; c.stroke(); } };
  c.lineJoin = c.lineCap = 'round';
  const cold = c.createRadialGradient(0, 0, r * 0.3, 0, 0, r * 1.5);
  cold.addColorStop(0, 'rgba(120,215,255,.5)'); cold.addColorStop(1, 'rgba(120,215,255,0)');
  circ(c, 0, 0, r * 1.5, cold);
  ell(c, r * 0.1, r * 0.92, r * 1.05, r * 0.24, 'rgba(20,40,80,.35)');
  // cape: billowing, with folds and a ragged icy hem
  shape(grad(-1, -0.4, 1, 0.9, [0, '#3f8be0'], [0.5, '#1c4f9e'], [1, '#0b2559']), (m, l, q) => {
    m(-0.36, -0.3); q(-0.95, 0.1, -1.08, 0.82); l(-0.84, 0.72); l(-0.66, 0.95); l(-0.44, 0.76); l(-0.2, 0.98); l(0.02, 0.8); l(0.24, 0.98); l(0.46, 0.76); l(0.68, 0.95); l(0.84, 0.72); l(1.06, 0.82); q(0.92, 0.1, 0.36, -0.3);
  }, '#0a2350');
  c.strokeStyle = 'rgba(8,28,74,.5)'; c.lineWidth = r * 0.05;
  for (const x of [-0.62, 0.62]) { c.beginPath(); c.moveTo(x * r * 0.6, -r * 0.05); c.quadraticCurveTo(x * r, r * 0.3, x * r * 1.05, r * 0.78); c.stroke(); }
  // robe
  shape(grad(-0.4, -0.2, 0.45, 0.9, [0, '#f4fcff'], [0.45, '#a9dbf7'], [1, '#4c8fcb']), (m, l, q) => { m(-0.27, -0.22); q(-0.4, 0.4, -0.46, 0.86); q(0, 1.0, 0.46, 0.86); q(0.4, 0.4, 0.27, -0.22); }, '#3f7fb8');
  c.strokeStyle = 'rgba(50,110,170,.4)'; c.lineWidth = r * 0.03;
  for (const x of [-0.2, 0.2]) { c.beginPath(); c.moveTo(x * r * 0.5, r * 0.32); c.lineTo(x * r * 1.2, r * 0.88); c.stroke(); }
  rr(c, -r * 0.36, r * 0.2, r * 0.72, r * 0.12, r * 0.04, grad(-0.36, 0, 0.36, 0, [0, '#3a78c9'], [1, '#123a7d']));
  star(c, 0, r * 0.26, r * 0.13, 6, 0.45, '#e9fbff');
  // staff, held in his right-hand glove
  c.strokeStyle = '#1b4c86'; c.lineWidth = r * 0.12; c.beginPath(); c.moveTo(r * 0.72, r * 0.9); c.lineTo(r * 0.82, -r * 0.72); c.stroke();
  c.strokeStyle = '#a8e2ff'; c.lineWidth = r * 0.06; c.stroke();
  const orb = c.createRadialGradient(r * 0.83, -r * 0.92, 0, r * 0.83, -r * 0.92, r * 0.46);
  orb.addColorStop(0, 'rgba(255,255,255,.95)'); orb.addColorStop(0.35, 'rgba(110,215,255,.65)'); orb.addColorStop(1, 'rgba(110,215,255,0)');
  circ(c, r * 0.83, -r * 0.92, r * 0.46, orb);
  c.strokeStyle = '#ffffff'; c.lineWidth = r * 0.045;
  for (let i = 0; i < 6; i++) {
    c.save(); c.translate(r * 0.83, -r * 0.92); c.rotate((i / 6) * TAU);
    c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -r * 0.3); c.moveTo(-r * 0.08, -r * 0.26); c.lineTo(0, -r * 0.17); c.lineTo(r * 0.08, -r * 0.26); c.stroke(); c.restore();
  }
  // sleeves and gloves
  for (const [x1, y1, x2, y2] of [[-0.3, -0.08, -0.6, 0.3], [0.3, -0.08, 0.72, 0.16]]) {
    c.strokeStyle = '#2f6db0'; c.lineWidth = r * 0.27; c.beginPath(); c.moveTo(x1 * r, y1 * r); c.lineTo(x2 * r, y2 * r); c.stroke();
    c.strokeStyle = '#9fd4f5'; c.lineWidth = r * 0.2; c.stroke();
    circ(c, x2 * r, y2 * r, r * 0.13, radial(c, x2 * r, y2 * r, r * 0.13, [[0, '#4f8fdc'], [1, '#143a78']]));
  }
  // fur collar
  for (let i = -4; i <= 4; i++) { const x = i * r * 0.105, y = -r * 0.16 - Math.abs(i) * r * 0.02; circ(c, x, y, r * 0.115, radial(c, x, y, r * 0.115, [[0, '#ffffff'], [1, '#c3d9ec']])); }
  // swept-back hair behind the face
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.1, h = 1.2 - Math.abs(i) * 0.08;
    shape(grad(0, -1.2, 0, -0.5, [0, '#ffffff'], [1, '#79c6f2']), (m, l) => { m(x - 0.11, -0.6); l(x + i * 0.09, -h); l(x + 0.11, -0.6); }, '#5aa9dc');
  }
  // face: pointed chin, sharp brows, glowing eyes and a crooked grin
  const skin = c.createRadialGradient(-r * 0.12, -r * 0.62, r * 0.04, 0, -r * 0.48, r * 0.4);
  skin.addColorStop(0, '#ffffff'); skin.addColorStop(0.55, '#d2efff'); skin.addColorStop(1, '#7dbde6');
  for (const s of [-1, 1]) shape('#a9d8f3', (m, l) => { m(s * 0.28, -0.56); l(s * 0.46, -0.66); l(s * 0.27, -0.4); }, '#5a9fce');
  shape(skin, (m, l, q) => { m(-0.32, -0.6); q(-0.32, -0.88, 0, -0.88); q(0.32, -0.88, 0.32, -0.6); q(0.3, -0.34, 0, -0.14); q(-0.3, -0.34, -0.32, -0.6); }, '#5a9fce');
  shape(grad(0, -0.95, 0, -0.65, [0, '#ffffff'], [1, '#a5dbf8']), (m, l) => { m(-0.33, -0.66); l(-0.25, -0.96); l(0.25, -0.96); l(0.33, -0.66); l(0.17, -0.77); l(0.07, -0.66); l(-0.04, -0.78); l(-0.17, -0.67); });
  for (const s of [-1, 1]) {
    circ(c, s * r * 0.14, -r * 0.51, r * 0.1, 'rgba(0,170,255,.35)');
    shape('#0b2a55', (m, l, q) => { m(s * 0.05, -0.47); q(s * 0.14, -0.6, s * 0.25, -0.57); q(s * 0.2, -0.44, s * 0.05, -0.47); });
    circ(c, s * r * 0.145, -r * 0.515, r * 0.035, '#5fe4ff');
    c.strokeStyle = '#2a6ba6'; c.lineWidth = r * 0.045; c.beginPath(); c.moveTo(s * r * 0.05, -r * 0.56); c.lineTo(s * r * 0.27, -r * 0.68); c.stroke();
  }
  c.strokeStyle = '#143f73'; c.lineWidth = r * 0.035; c.beginPath(); c.moveTo(-r * 0.11, -r * 0.33); c.quadraticCurveTo(r * 0.03, -r * 0.24, r * 0.15, -r * 0.37); c.stroke();
}

// ---------------------------------------------------------------- projectiles
// A twisting strip with a red face, green reverse, and gold foil seams.
// Project each edge separately so the paper narrows as it turns edge-on.
function drawPaper(c, p, towerScale) {
  const tw = p.src;
  const scale = towerScale * artScale(tw.r, 1 + .04 * Math.max(...tw.tiers), ART.wrap);
  // The paper leaves the spool at (230, 194) in the overhead image.
  const turn = tw.angle - ART.wrap.aim;
  const dx = p.x - tw.x, dy = p.y - tw.y;
  const sx = (230 - ART.wrap.ax) * scale, sy = (194 - ART.wrap.ay) * scale;
  if (Math.hypot(dx, dy) <= Math.hypot(sx, sy)) return;
  const x0 = Math.cos(turn) * sx - Math.sin(turn) * sy;
  const y0 = Math.sin(turn) * sx + Math.cos(turn) * sy;
  const length = Math.hypot(dx - x0, dy - y0);
  c.save();
  c.rotate(Math.atan2(dy - y0, dx - x0));
  const steps = Math.ceil(length / 4);
  let x = -length, y = 0, edge = 4;
  for (let i = 1; i <= steps; i++) {
    const u = i / steps;
    const a = u * length * .075 - p.spin;
    const nx = (u - 1) * length;
    const ny = Math.sin(a) * Math.sin(Math.PI * u) * Math.min(7, length * .12);
    const next = 4 * Math.cos(a);
    const front = next + edge >= 0;
    c.beginPath();
    c.moveTo(x, y - edge); c.lineTo(nx, ny - next);
    c.lineTo(nx, ny + next); c.lineTo(x, y + edge); c.closePath();
    c.fillStyle = front ? '#c52630' : '#146045';
    c.fill();
    c.strokeStyle = '#efbb56'; c.lineWidth = .75;
    c.beginPath(); c.moveTo(x, y - edge); c.lineTo(nx, ny - next);
    c.moveTo(x, y + edge); c.lineTo(nx, ny + next); c.stroke();
    if (i % 3 === 0 && Math.abs(next) > 2.5) star(c, nx - 2, ny, 2.3, 4, .4, '#ffe68d');
    x = nx; y = ny; edge = next;
  }
  c.restore();
}

export function drawWrapped(c, r, remaining) {
  c.save();
  c.globalAlpha *= Math.min(1, remaining * 5);
  c.rotate(-.23);
  c.lineCap = 'round';
  for (const [color, width] of [['#ffcc62', .49], ['#b81930', .37]]) {
    c.strokeStyle = color; c.lineWidth = width * r;
    c.beginPath(); c.moveTo(-.85*r,.17*r); c.quadraticCurveTo(0,.64*r,.85*r,.17*r); c.stroke();
  }
  for (const side of [-1, 1]) {
    ell(c, side*.26*r, .38*r, .29*r, .17*r, '#116443', side*-.47);
  }
  star(c, 0, .4*r, .24*r, 5, .5, '#ffda65');
  c.restore();
}

export function drawProjectile(c, p, rot, towerScale = 1) {
  const a = p.angle + rot;
  switch (p.sprite) {
    case 'dart': case 'bigdart': {
      const L = p.sprite === 'bigdart' ? 18 : 12;
      c.save(); c.rotate(a);
      c.fillStyle = p.sprite === 'bigdart' ? '#ffd84a' : '#8b5a2b'; c.fillRect(-L / 2, -1.1, L, 2.2);
      c.fillStyle = '#dfe6ee'; c.beginPath(); c.moveTo(L / 2, -2.6); c.lineTo(L / 2 + 5, 0); c.lineTo(L / 2, 2.6); c.fill();
      c.fillStyle = '#e63946'; c.fillRect(-L / 2 - 1, -2.4, 3, 4.8);
      c.restore(); break;
    }
    case 'nail': c.save(); c.rotate(a); c.fillStyle = '#ff7a1a'; c.fillRect(-5, -1.3, 10, 2.6); c.fillStyle = '#fff1a8'; c.fillRect(2, -1, 4, 2); c.restore(); break;
    case 'cookie': drawCookie(c, 0, 0, 6, p.spin); break;
    case 'ginger': drawGingerMan(c, 0, 0, 0.55); break;
    case 'cane': case 'spear': {
      const L = p.sprite === 'spear' ? 30 : 18, w = p.sprite === 'spear' ? 5 : 3.4;
      c.save(); c.rotate(a);
      c.fillStyle = '#fff'; c.fillRect(-L / 2, -w / 2, L, w);
      c.fillStyle = '#e02434'; for (let x = -L / 2; x < L / 2; x += 5) c.fillRect(x, -w / 2, 2.2, w);
      c.strokeStyle = '#e02434'; c.lineWidth = w; c.beginPath(); c.arc(-L / 2, -w * 1.2, w * 1.2, Math.PI * 0.5, Math.PI * 1.5); c.stroke();
      c.restore(); break;
    }
    case 'wrap': drawPaper(c, p, towerScale); break;
    case 'orb': {
      const g = c.createRadialGradient(0, 0, 0, 0, 0, 8); g.addColorStop(0, '#ffffff'); g.addColorStop(0.4, '#9ff3ff'); g.addColorStop(1, 'rgba(80,140,255,0)');
      c.fillStyle = g; c.beginPath(); c.arc(0, 0, 8, 0, TAU); c.fill(); break;
    }
    case 'punch': case 'star': {
      if (p.sprite === 'star') { star(c, 0, 0, 8, 5, 0.45, '#ffe066'); break; }
      c.save(); c.rotate(a);
      c.fillStyle = 'rgba(255,220,120,.45)'; c.beginPath(); c.ellipse(-6, 0, 10, 4, 0, 0, TAU); c.fill();
      circ(c, 2, 0, 5.5, '#f0c39c', '#8a5a3a', 1);
      c.restore(); break;
    }
    case 'bullet': c.save(); c.rotate(a); c.fillStyle = '#ffcf3a'; c.fillRect(-4, -1.2, 8, 2.4); c.restore(); break;
    case 'shard': c.save(); c.rotate(a); c.fillStyle = '#d7f0ff'; c.beginPath(); c.moveTo(5, 0); c.lineTo(-4, -2); c.lineTo(-4, 2); c.fill(); c.restore(); break;
    default: circ(c, 0, 0, 3, '#fff');
  }
}

export function drawPresentProjectile(c, p) {
  const sz = p.s && p.s.bossMul >= 4 ? 13 : 10;
  c.save(); c.rotate(p.spin);
  if (p.sprite === 'coal') { circ(c, 0, 0, sz * 0.7, '#2a2a2a'); circ(c, -2, -2, 2, '#555'); c.restore(); return; }
  const paper = c.createLinearGradient(-sz/2, -sz/2, sz/2, sz/2);
  paper.addColorStop(0, '#ff6450'); paper.addColorStop(1, '#8b0821');
  rr(c, -sz / 2, -sz / 2, sz, sz, 2, paper, '#7a1628', .6);
  drawBow(c, 0, -sz/2, sz * .26, '#ffc548');
  c.fillStyle = '#f2b632'; c.fillRect(-1.5, -sz / 2, 3, sz); c.fillRect(-sz / 2, -1.5, sz, 3);
  c.restore();
}

// ---------------------------------------------------------------- decor
export function drawDecor(c, d) {
  c.save(); c.translate(d.x, d.y);
  if (d.flip) c.scale(-1, 1);
  switch (d.t) {
    case 'pine': drawPine(c, (d.s || 1) * 1.45); break;
    case 'house': c.scale(1.25, 1.25); drawHouse(c, d.v || 0); break;
    case 'xmasTree': drawPine(c, 2.5, true); break;
    case 'pond': {
      ell(c, 0, 0, d.rx + 6, d.ry + 6, '#ffffff');
      c.fillStyle = (() => { const g = c.createLinearGradient(-d.rx, -d.ry, d.rx, d.ry); g.addColorStop(0, '#bfe6ff'); g.addColorStop(1, '#7cc2ee'); return g; })();
      c.beginPath(); c.ellipse(0, 0, d.rx, d.ry, 0, 0, TAU); c.fill();
      c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(-d.rx * 0.5, -d.ry * 0.3); c.lineTo(-d.rx * 0.1, -d.ry * 0.45); c.moveTo(d.rx * 0.1, d.ry * 0.2); c.lineTo(d.rx * 0.55, d.ry * 0.05); c.stroke();
      break;
    }
    case 'reindeer': c.save(); c.scale(1.2, 1.2); drawReindeer(c, 1, 0, -Math.PI / 2, false); c.restore(); break;
    case 'snowman': {
      c.scale(1.3, 1.3);
      ell(c, 0, 16, 14, 5, 'rgba(20,40,70,.18)');
      circ(c, 0, 8, 12, '#ffffff', '#cfdbe7', 1.5); circ(c, 0, -8, 8.5, '#ffffff', '#cfdbe7', 1.5);
      circ(c, -3, -9, 1.2, '#222'); circ(c, 3, -9, 1.2, '#222');
      c.fillStyle = '#ff8c1a'; c.beginPath(); c.moveTo(0, -7); c.lineTo(8, -5.5); c.lineTo(0, -5); c.fill();
      rr(c, -8, -3, 16, 3, 1.5, '#d62839');
      rr(c, -6, -21, 12, 7, 1, '#222'); rr(c, -9, -15, 18, 2.5, 1, '#222');
      break;
    }
    case 'gifts': {
      c.scale(1.3, 1.3);
      const cols = [['#c81d25', '#f2b632'], ['#1f7a3c', '#ffffff'], ['#2a6fdb', '#f2b632']];
      [[-12, 4, 18], [8, 6, 14], [-2, -8, 12]].forEach(([x, y, s], i) => {
        rr(c, x - s / 2, y - s / 2, s, s, 2, cols[i][0]); c.fillStyle = cols[i][1]; c.fillRect(x - 1.5, y - s / 2, 3, s); c.fillRect(x - s / 2, y - 1.5, s, 3);
      });
      break;
    }
    case 'cane': {
      c.lineCap = 'round'; c.lineWidth = 5;
      c.strokeStyle = '#ffffff'; c.beginPath(); c.moveTo(0, 14); c.lineTo(0, -8); c.arc(-6, -8, 6, 0, Math.PI, true); c.stroke();
      c.strokeStyle = '#e02434'; c.setLineDash([4, 4]); c.stroke(); c.setLineDash([]);
      break;
    }
    case 'lamp': {
      c.fillStyle = '#2b3440'; c.fillRect(-1.6, -22, 3.2, 26);
      circ(c, 0, -24, 5, '#ffe7a0');
      break;
    }
    case 'sign': {
      // the North Pole: striped pole with a gold ball (text drawn upright later)
      c.fillStyle = '#ffffff'; c.fillRect(-4, -34, 8, 44);
      c.fillStyle = '#e02434'; for (let y = -34; y < 10; y += 8) { c.beginPath(); c.moveTo(-4, y); c.lineTo(4, y + 4); c.lineTo(4, y + 8); c.lineTo(-4, y + 4); c.fill(); }
      circ(c, 0, -37, 6, '#f2b632', '#b8861a', 1);
      break;
    }
  }
  c.restore();
}

function drawPine(c, s, lit) {
  ell(c, 0, 18 * s, 18 * s, 6 * s, 'rgba(20,40,70,.2)');
  c.fillStyle = '#6b3e1f'; c.fillRect(-3 * s, 8 * s, 6 * s, 10 * s);
  const layers = [[22, 10, '#1f6b3a'], [18, -4, '#23783f'], [13, -16, '#2a8a49']];
  for (const [w, y, col] of layers) {
    c.fillStyle = col;
    c.beginPath(); c.moveTo(-w * s, (y + 12) * s); c.lineTo(0, (y - 12) * s); c.lineTo(w * s, (y + 12) * s); c.fill();
    c.fillStyle = '#ffffff';
    c.beginPath(); c.moveTo(-w * 0.55 * s, (y - 1) * s); c.lineTo(0, (y - 12) * s); c.lineTo(w * 0.55 * s, (y - 1) * s);
    c.quadraticCurveTo(0, (y - 5) * s, -w * 0.55 * s, (y - 1) * s); c.fill();
  }
  if (lit) {
    c.fillStyle = '#ffd84a';
    c.beginPath();
    for (let i = 0; i < 10; i++) { const rad = i % 2 ? 3 * s : 7 * s, a = (i / 10) * TAU - Math.PI / 2; c.lineTo(Math.cos(a) * rad, -30 * s + Math.sin(a) * rad); }
    c.fill();
  }
}

function drawHouse(c, v) {
  const walls = ['#b5651d', '#9c4a2a', '#c27c3a'][v];
  ell(c, 0, 30, 48, 10, 'rgba(20,40,70,.2)');
  rr(c, -36, -8, 72, 40, 4, walls, '#6b3e1f', 2);
  // icing trim
  c.strokeStyle = '#ffffff'; c.lineWidth = 3;
  c.beginPath(); for (let x = -36; x <= 36; x += 9) c.arc(x + 4.5, -8, 4.5, 0, Math.PI); c.stroke();
  // roof with snow
  c.fillStyle = '#7a1020'; c.beginPath(); c.moveTo(-44, -6); c.lineTo(0, -40); c.lineTo(44, -6); c.fill();
  c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(-46, -6); c.lineTo(0, -42); c.lineTo(46, -6); c.lineTo(38, -10); c.lineTo(0, -34); c.lineTo(-38, -10); c.fill();
  // door, windows, candy
  rr(c, -8, 10, 16, 22, 6, '#5a3417');
  rr(c, -28, 2, 12, 11, 2, '#ffd36b', '#ffffff', 2); rr(c, 16, 2, 12, 11, 2, '#ffd36b', '#ffffff', 2);
  for (const x of [-32, 32]) { circ(c, x, 26, 3, '#e63946'); circ(c, x, 18, 3, '#2a9d8f'); }
  c.fillStyle = '#6e2418'; c.fillRect(18, -36, 8, 14);
}

export function drawWorkshop(c, w, time) {
  c.save(); c.translate(w.x, w.y);
  ell(c, 0, w.h / 2, w.w * 0.6, 14, 'rgba(20,40,70,.25)');
  rr(c, -w.w / 2, -w.h / 2 + 30, w.w, w.h - 30, 6, '#a63d2b', '#6e2418', 3);
  // timber stripes
  c.fillStyle = 'rgba(110,36,24,.5)'; for (let x = -w.w / 2 + 20; x < w.w / 2; x += 30) c.fillRect(x, -w.h / 2 + 30, 4, w.h - 30);
  // big roof
  c.fillStyle = '#2f6f4e';
  c.beginPath(); c.moveTo(-w.w / 2 - 14, -w.h / 2 + 34); c.lineTo(0, -w.h / 2 - 34); c.lineTo(w.w / 2 + 14, -w.h / 2 + 34); c.fill();
  c.fillStyle = '#fff'; c.beginPath(); c.moveTo(-w.w / 2 - 16, -w.h / 2 + 34); c.lineTo(0, -w.h / 2 - 36); c.lineTo(w.w / 2 + 16, -w.h / 2 + 34); c.lineTo(w.w / 2 + 2, -w.h / 2 + 28); c.lineTo(0, -w.h / 2 - 22); c.lineTo(-w.w / 2 - 2, -w.h / 2 + 28); c.fill();
  // chimney
  rr(c, 40, -w.h / 2 - 28, 18, 34, 2, '#6e2418'); c.fillStyle = '#fff'; c.fillRect(38, -w.h / 2 - 30, 22, 6);
  // doors (path enters here)
  rr(c, -w.w / 2 + 4, 10, 46, 52, 20, '#5a3417', '#3a1f0c', 2);
  c.fillStyle = '#f2b632'; circ(c, -w.w / 2 + 40, 38, 3, '#f2b632');
  // windows glowing
  const glow = 0.8 + Math.sin(time * 2) * 0.1;
  for (const x of [10, 48]) { rr(c, x, -6, 26, 22, 3, `rgba(255,211,107,${glow})`, '#ffffff', 3); }
  // star sign
  star(c, 0, -w.h / 2 - 2, 14, 5, 0.45, '#ffd84a');
  c.restore();
}

// Orthographic renders of the articulated model. Column 0 faces down,
// column 4 faces right. Project the target onto its ground plane first.
function drawElf(c, tw, art, time, angle, k) {
  const facing = tw.aimed ? Math.atan2(Math.cos(angle) * Math.sin(.61), Math.sin(angle)) : TAU / 16;
  const column = (Math.round(facing * 16 / TAU) + 16) % 16;
  const phase = time * 2.8 + (tw.id || 0) * 1.7;
  const active = !(tw.frozenT > 0);
  const breath = active ? Math.sin(phase) : 0;
  let row = breath > .55 ? 1 : 0;
  if (active && tw.fireT > 0) {
    row = tw.fireT > .068 ? 3 : 4;
  } else if (active && tw.cd > 0) {
    // Wind up as the cooldown expires. Rest if no new target appears.
    const lead = Math.min(.22, tw.s.cd * .45);
    if (tw.cd < lead) row = tw.cd < lead * .55 ? 2 : 1;
    else if (tw.s.cd - tw.cd < .21) row = 3;
  }
  // Use the same art rectangle and pivot as the still sprite for all
  // directions. A common crop across poses avoids resizing on each frame.
  const [x, y, w, h] = art.crop;
  const cell = art.sheet.height / 5;
  c.scale(k, k);
  c.drawImage(art.sheet, column * cell + x, row * cell + y, w, h,
    -art.ax, -art.ay - 3 * breath, art.w, art.h);
}

function artScale(r, sc, art) {
  return (r * 2.7 * sc * (art.boost || 1)) / art.size;
}

// Loose end spiraling around the rim, in the overhead image's coordinates.
function paperCurl(c, time) {
  const sway = Math.sin(time * 3) * 6;
  c.save();
  c.beginPath();
  c.moveTo(95, 15);
  c.bezierCurveTo(131, 35, 142, -36, 122 + sway, -63);
  c.strokeStyle = '#ffcc68'; c.lineWidth = 15; c.stroke();
  c.strokeStyle = '#c11e30'; c.lineWidth = 12; c.stroke();
  c.beginPath();
  c.moveTo(122 + sway, -63);
  c.bezierCurveTo(109, -92, 82, -80, 79 + sway, -63);
  c.strokeStyle = '#195e40'; c.stroke();
  for (const [x,y] of [[111,17],[128,-14],[124+sway,-53],[96,-76]]) {
    star(c, x, y, 5, 4, .38, '#ffd371');
  }
  c.restore();
}

// Each strip contains rest, anticipation and action poses. Keep the figure
// upright, turning toward the target without rotating the whole base.
function drawFigure(c, tw, art, time, angle, size) {
  const frozen = tw.frozenT > 0;
  const radial = tw.type === 'melter';
  const rapid = tw.type === 'kris';
  const t = frozen ? 0 : time;
  const phase = t * 3 + (tw.id || 0);
  const firing = !frozen && tw.fireT > 0;
  const winding = !frozen && tw.cd > 0 && tw.cd < Math.min(.2, tw.s.cd * .32);
  let pose = firing ? 2 : winding ? 1 : 0;
  // Kris attacks faster than a single punch animation. Group consecutive
  // hits into a readable wind-up and follow-through.
  if (rapid && firing) pose = Math.sin(12 * t) > 0 ? 2 : 1;
  const facing = tw.aimed && Math.cos(angle) < 0 ? -1 : 1;
  if (!radial) {
    c.scale(facing, 1);
    const tilt = tw.aimed ? Math.sin(angle) * .12 : 0;
    c.translate(firing ? size * .035 : 0, Math.sin(phase) * size * .012);
    c.rotate(tilt + (pose === 1 ? -.075 : pose === 2 ? .055 : 0));
  }
  const cell = art.frames.height;
  c.drawImage(art.frames, pose * cell, 0, cell, cell, -size/2, -size/2, size, size);
  if (radial && firing) {
    c.globalAlpha *= Math.min(1, tw.fireT / .12);
    for (let i = 0; i < 6; i++) {
      c.rotate(TAU / 6);
      star(c, size * .405, 0, size * .105, 6, .33, '#ffad36');
      star(c, size * .405, 0, size * .066, 4, .44, '#fff9cb');
    }
  }
}

function drawArtTower(c, tw, art, time, aimAngle, r, max, dom, kick, sc) {
  const k = artScale(r, sc, art);
  const standing = art.sheet || (art.frames && tw.type !== 'melter');
  if (standing) {
    c.save();
    c.translate(-1, r * .73 * sc);
    c.scale(1, .41);
  }
  // soft round shadow under the figure
  const sg = c.createRadialGradient(3, 5, 0, 3, 5, r * 1.25 * sc);
  sg.addColorStop(0, 'rgba(30,50,85,.35)'); sg.addColorStop(1, 'rgba(30,50,85,0)');
  c.fillStyle = sg; c.beginPath(); c.arc(3, 5, r * 1.25 * sc, 0, TAU); c.fill();
  if (standing) c.restore();
  if (max >= 4) {
    const pulse = 0.55 + Math.sin(time * 3) * 0.2, rad = r * (max === 5 ? 1.9 : 1.6);
    const g = c.createRadialGradient(0, 0, r * 0.4, 0, 0, rad);
    g.addColorStop(0, hexA(PATH_COLORS[dom], 0.5 * pulse)); g.addColorStop(1, hexA(PATH_COLORS[dom], 0));
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, rad, 0, TAU); c.fill();
  }
  if (max >= 3) { c.strokeStyle = PATH_COLORS[dom]; c.lineWidth = 2.5; c.beginPath(); c.arc(0, 0, r * 1.18 * sc, 0, TAU); c.stroke(); }
  c.save();
  if (tw.frozenT > 0) c.filter = 'saturate(0.3) brightness(1.15)';
  if (art.frames) {
    drawFigure(c, tw, art, time, aimAngle, k * art.size);
  } else if (art.sheet) {
    drawElf(c, tw, art, time, aimAngle, k);
  } else {
    if (art.aim != null && tw.aimed) {
      c.rotate(aimAngle - art.aim);
      c.translate(Math.cos(art.aim) * -kick * 3, Math.sin(art.aim) * -kick * 3);
    }
    const pop = 1 + kick * 0.04;
    c.scale(k * pop, k * pop);
    c.drawImage(art.img, -art.ax, -art.ay, art.w, art.h);
    if (tw.type === 'wrap' && !kick) paperCurl(c, tw.frozenT > 0 ? 0 : time);
  }
  c.restore();
  if (max === 5) {
    c.save(); c.globalAlpha = 0.9;
    for (let i = 0; i < 5; i++) { const a = time * 2 + (i * TAU) / 5; star(c, Math.cos(a) * r * 1.35, Math.sin(a) * r * 1.35, 3.2, 4, 0.4, PATH_COLORS[dom]); }
    c.restore();
  }
}
