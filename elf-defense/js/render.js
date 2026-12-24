// Canvas renderer. Draws the North Pole, towers, snowballs and effects.
// In tall (portrait) layouts the whole map is turned 90° so it fills the
// phone screen; sprites are counter-rotated so they always stand upright.
import { WORLD, TOWERS } from './config.js';
import { WAYPOINTS, PATH_WIDTH, DECOR, WORKSHOP, MAP, pointAt, PATH_LENGTH, nearestOnPath } from './map.js';
import { scenery, drawGround, drawGrassTufts, drawPath, drawDecor3D, drawWorkshop3D } from './board.js?v=3';
import { ART, drawTower, drawEnemyFrame, drawWrapped, enemySprite, drawProjectile, drawPresentProjectile, drawGingerMan, drawCookie, hexA } from './sprites.js?v=22';

const TAU = Math.PI * 2;
const PT = {};      // scratch point
const TS = 1.4;   // how big tower figurines are drawn on the board (display only)
const BLEED = 260; // forest drawn around the map to fill any spare screen space
const { W, H } = WORLD;

// Light strings (world coords) that twinkle.
let LIGHTS = [];
function addString(x1, y1, x2, y2, n, sag = 8, ax = 0, ay = 0) {
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    LIGHTS.push({ x: x1 + (x2 - x1) * t, y: y1 + (y2 - y1) * t + Math.sin(t * Math.PI) * sag, k: LIGHTS.length, ax, ay });
  }
}
// Light strings follow the current map's buildings.
function buildLights() {
  LIGHTS = [];
  // Keep the bulbs on the eaves, including on mirrored workshops.
  function roof(d, scaleX, scaleY, offset) {
    const sign = d.flip ? -1 : 1;
    const x = d.x - sign * 23 * scaleX, y = d.y + offset;
    for (const side of [-1, 1]) {
      addString(x, y, x + side * sign * 87 * scaleX, y + (46 + side * 11) * scaleY,
        scaleX === 1 ? 9 : 5, 0, d.x, d.y);
    }
  }
  if (scenery['north-pole']) roof(WORKSHOP, 1, 1, -39);
  else {
    addString(WORKSHOP.x - 100, WORKSHOP.y - 45, WORKSHOP.x, WORKSHOP.y - 112, 9, -4, WORKSHOP.x, WORKSHOP.y);
    addString(WORKSHOP.x, WORKSHOP.y - 112, WORKSHOP.x + 100, WORKSHOP.y - 45, 9, -4, WORKSHOP.x, WORKSHOP.y);
  }
  for (const d of DECOR) {
    if (d.t === 'house') {
      if (scenery.cottage) roof(d, .54, .51, -18);
      else {
        addString(d.x - 55, d.y - 8, d.x, d.y - 50, 5, -2, d.x, d.y);
        addString(d.x, d.y - 50, d.x + 55, d.y - 8, 5, -2, d.x, d.y);
      }
    }
    if (d.t === 'xmasTree') {
      if (scenery.fir) for (const [y, w, n] of [[-24, 19, 4], [4, 31, 6], [31, 43, 8]]) addString(d.x - w, d.y + y - 3, d.x + w, d.y + y - 3, n, 9, d.x, d.y); // along the garlands
      else for (let row = 0; row < 4; row++) addString(d.x - 42 + row * 9, d.y + 24 - row * 19, d.x + 42 - row * 9, d.y + 18 - row * 19, 7 - row, 5, d.x, d.y);
    }
  }
}
const LIGHT_COLORS = ['#ff4d4d', '#ffd84a', '#4dd2ff', '#6cff8a', '#ff8cf0'];

// Little effect pictures drawn once and reused, so big fights stay smooth.
const stamps = {};
function stamp(name) {
  if (stamps[name]) return stamps[name];
  const cv = document.createElement('canvas'), c = cv.getContext('2d');
  cv.width = 64; cv.height = name === 'streaks' ? 40 : 64;
  if (name === 'puff') {
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,.85)'); g.addColorStop(0.6, 'rgba(228,240,252,.5)'); g.addColorStop(1, 'rgba(228,240,252,0)');
    c.fillStyle = g; c.fillRect(0, 0, 64, 64);
  } else if (name === 'chunk') {
    c.fillStyle = 'rgba(105,140,190,.75)'; c.beginPath(); c.arc(38, 41, 22, 0, TAU); c.fill();
    c.fillStyle = '#ffffff'; c.beginPath(); c.arc(32, 32, 22, 0, TAU); c.fill();
  } else {
    c.lineWidth = 5; c.lineCap = 'round';
    for (const [x, y] of [[20, 7], [4, 20], [20, 33]]) {
      const g = c.createLinearGradient(x, 0, 60, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,.95)');
      c.strokeStyle = g; c.beginPath(); c.moveTo(x, y); c.lineTo(60, y); c.stroke();
    }
  }
  return (stamps[name] = cv);
}

export class Renderer {
  constructor(canvas) {
    this.cv = canvas;
    this.c = canvas.getContext('2d');
    this.dpr = 1; this.cssW = 1; this.cssH = 1;
    this.rot = 0; this.s = 1; this.ox = 0; this.oy = 0;
    this.quality = 'high';
    this.flakes = [];
    this.bg = null; this.bgScale = 0;
    this.shake = 0;
    this.clock = 0;
  }

  // Fit the map into the canvas. `forceRot` lets the UI decide orientation.
  resize(cssW, cssH, dpr, rot) {
    this.cssW = cssW; this.cssH = cssH;
    this.dpr = Math.min(dpr || 1, 2);
    this.cv.width = Math.round(cssW * this.dpr); this.cv.height = Math.round(cssH * this.dpr);
    this.cv.style.width = cssW + 'px'; this.cv.style.height = cssH + 'px';
    this.rot = rot ? 1 : 0;
    const ew = this.rot ? H : W, eh = this.rot ? W : H;
    this.s = Math.min(cssW / ew, cssH / eh);
    this.ox = (cssW - ew * this.s) / 2; this.oy = (cssH - eh * this.s) / 2;
    const need = Math.min(1.75, Math.max(0.6, this.s * this.dpr));
    if (!this.bg || Math.abs(need - this.bgScale) > 0.15 || this.bgRot !== this.rot || this.bgMap !== MAP.id) this.buildBackground(need);
    const n = this.quality === 'low' ? 0 : Math.round(Math.min(160, (cssW * cssH) / 9000));
    this.flakes = Array.from({ length: n }, () => this.newFlake(true));
  }

  newFlake(anywhere) {
    return { x: Math.random() * this.cssW, y: anywhere ? Math.random() * this.cssH : -10, r: 0.8 + Math.random() * 2.2, v: 18 + Math.random() * 30, w: Math.random() * TAU };
  }

  // World -> CSS pixel transform (as a canvas matrix).
  worldMatrix() {
    const S = this.s * this.dpr;
    if (this.rot) return [0, S, -S, 0, (this.ox + H * this.s) * this.dpr, this.oy * this.dpr];
    return [S, 0, 0, S, this.ox * this.dpr, this.oy * this.dpr];
  }
  screenToWorld(x, y) {
    if (this.rot) return { x: (y - this.oy) / this.s, y: H - (x - this.ox) / this.s };
    return { x: (x - this.ox) / this.s, y: (y - this.oy) / this.s };
  }
  worldToScreen(x, y) {
    if (this.rot) return { x: this.ox + (H - y) * this.s, y: this.oy + x * this.s };
    return { x: this.ox + x * this.s, y: this.oy + y * this.s };
  }
  get R() { return this.rot ? Math.PI / 2 : 0; }

  // ------------------------------------------------------------ background
  buildBackground(q) {
    this.bgScale = q; this.bgRot = this.rot; this.bgMap = MAP.id;
    buildLights();
    const R = this.rot ? Math.PI / 2 : 0;
    const cv = document.createElement('canvas');
    cv.width = Math.ceil((W + BLEED * 2) * q); cv.height = Math.ceil((H + BLEED * 2) * q);
    const c = cv.getContext('2d');
    c.scale(q, q); c.translate(BLEED, BLEED);
    const upright = (d, fn) => { c.save(); c.translate(d.x, d.y); c.rotate(-R); c.translate(-d.x, -d.y); fn(); c.restore(); };
    drawGround(c, BLEED, MAP.theme, R);
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    // forest outside the playfield (only seen when the screen has spare room)
    const edge = [];
    for (let i = 0; i < 260; i++) {
      const x = -BLEED + rnd() * (W + BLEED * 2), y = -BLEED + rnd() * (H + BLEED * 2);
      if (x > -20 && x < W + 20 && y > -20 && y < H + 20) continue;
      if (nearestOnPath(x, y).dist < PATH_WIDTH / 2 + 90) continue; // keep the path entrance clear
      const k = MAP.theme === 'candy' ? rnd() : 0;
      edge.push(MAP.theme === 'candy' ? (k < 0.45 ? { t: 'lollitree', x, y, v: Math.floor(k * 7) } : { t: 'gumdrop', x, y, v: Math.floor(k * 9), s: 1.2 }) : { t: 'pine', x, y, s: 0.7 + rnd() * 0.7 });
    }
    const key = this.rot ? (d) => d.x : (d) => d.y;
    edge.sort((a, b) => key(a) - key(b)).forEach((d) => upright(d, () => drawDecor3D(c, d)));
    drawGrassTufts(c, MAP.theme, R);
    drawPath(c, MAP.theme, R);
    // decorations (static)
    // flat things (ponds, paddock fences) lie on the ground in map space, so they
    // keep their true shape when the map is turned for a tall screen
    const FLAT = new Set(['pond', 'choco', 'pen']);
    for (const d of DECOR) if (FLAT.has(d.t)) drawDecor3D(c, d);
    const sorted = DECOR.filter((d) => d.t !== 'elf' && !FLAT.has(d.t)).sort((a, b) => key(a) - key(b));
    for (const d of sorted) upright(d, () => drawDecor3D(c, d));
    upright(WORKSHOP, () => drawWorkshop3D(c, WORKSHOP));
    this.bg = cv;
  }

  // ------------------------------------------------------------ frame
  draw(game, view, dt) {
    const c = this.c;
    const R = this.R;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = MAP.theme === 'candy' ? '#f8d3e2' : '#e6eef7';
    c.fillRect(0, 0, this.cv.width, this.cv.height);
    const M = this.worldMatrix();
    let sx = 0, sy = 0;
    if (this.shake > 0) { this.shake = Math.max(0, this.shake - dt * 2); sx = (Math.random() - 0.5) * this.shake * 10 * this.dpr; sy = (Math.random() - 0.5) * this.shake * 10 * this.dpr; }
    c.setTransform(M[0], M[1], M[2], M[3], M[4] + sx, M[5] + sy);
    c.drawImage(this.bg, -BLEED, -BLEED, W + BLEED * 2, H + BLEED * 2);
    this.clock += dt;
    const t = this.clock;
    const hi = this.quality !== 'low';

    // Upright helper: translate to a world point and undo the map rotation.
    const up = (x, y) => { c.save(); c.translate(x, y); if (R) c.rotate(-R); };

    // Twinkling lights.
    for (const L0 of LIGHTS) {
      // Upright decor in the turned view: spin the light around its anchor too.
      const L = this.rot && L0.ax ? { x: L0.ax + (L0.y - L0.ay), y: L0.ay - (L0.x - L0.ax), k: L0.k } : L0;
      const on = (Math.sin(t * 2.2 + L.k * 1.7) + 1) / 2;
      const col = LIGHT_COLORS[L.k % LIGHT_COLORS.length];
      if (hi) { c.fillStyle = hexA(col, 0.18 * on); c.beginPath(); c.arc(L.x, L.y, 6, 0, TAU); c.fill(); }
      c.fillStyle = on > 0.35 ? col : '#5a6672';
      c.beginPath(); c.arc(L.x, L.y, 2.2, 0, TAU); c.fill();
    }
    // Tree star glow.
    const tree = DECOR.find((d) => d.t === 'xmasTree');
    if (tree && hi) {
      const gx = this.rot ? tree.x - 75 : tree.x, gy = this.rot ? tree.y : tree.y - 30 * 2.5, gr = 26 + Math.sin(t * 3) * 4;
      const gg = c.createRadialGradient(gx, gy, 0, gx, gy, gr);
      gg.addColorStop(0, 'rgba(255,230,120,.8)'); gg.addColorStop(1, 'rgba(255,230,120,0)');
      c.fillStyle = gg; c.beginPath(); c.arc(gx, gy, gr, 0, TAU); c.fill();
    }
    // Chimney smoke.
    if (hi) for (let i = 0; i < 4; i++) {
      const k = ((t * 0.35 + i / 4) % 1);
      c.fillStyle = `rgba(235,240,248,${0.5 * (1 - k)})`;
      const ox = (WORKSHOP.flip ? -49 : 49) + Math.sin(k * 6 + i) * 6, oy = (scenery['north-pole'] ? -93 : -112) - k * 60;
      const px = this.rot ? WORKSHOP.x + oy : WORKSHOP.x + ox, py = this.rot ? WORKSHOP.y - ox : WORKSHOP.y + oy;
      c.beginPath(); c.arc(px, py, 6 + k * 12, 0, TAU); c.fill();
    }
    // Warm light spilling onto the snow. Draw in local coordinates so the
    // glow stays under the doors when the board turns on a phone.
    if (hi && scenery['north-pole']) {
      up(WORKSHOP.x, WORKSHOP.y);
      c.translate(WORKSHOP.flip ? 23 : -23, 54);
      c.scale(1, .4);
      const pool = c.createRadialGradient(0, 0, 0, 0, 0, 54);
      pool.addColorStop(0, `rgba(255,183,70,${.42 + .06 * Math.sin(t * 3)})`);
      pool.addColorStop(1, 'rgba(255,177,67,0)');
      c.fillStyle = pool;
      c.fillRect(-54, -54, 108, 108);
      c.restore();
    }
    // Working elves (little hammering bob).
    for (const d of DECOR) {
      if (d.t !== 'elf') continue;
      const bob = Math.abs(Math.sin(t * 5 + d.x)) * 3;
      up(d.x, d.y); c.translate(0, -bob);
      c.scale(0.55, 0.55);
      c.fillStyle = ['#2f8f46', '#b0174a', '#1f5fa8'][d.v || 0];
      c.beginPath(); c.ellipse(0, 8, 10, 9, 0, 0, TAU); c.fill();
      c.fillStyle = '#f2c6a0'; c.beginPath(); c.arc(0, -4, 7, 0, TAU); c.fill();
      c.fillStyle = '#d62839'; c.beginPath(); c.moveTo(-7, -6); c.lineTo(9, -20); c.lineTo(7, -5); c.fill();
      c.save(); c.translate(10, 2); c.rotate(-0.8 + Math.abs(Math.sin(t * 5 + d.x)) * 1.2);
      c.fillStyle = '#6b3e1f'; c.fillRect(0, -1.5, 12, 3); c.fillStyle = '#9aa4ad'; c.fillRect(10, -4, 5, 8); c.restore();
      // a toy on the bench
      c.fillStyle = '#e63946'; c.fillRect(-18, 6, 8, 8); c.fillStyle = '#f2b632'; c.fillRect(-15, 6, 2, 8);
      c.restore();
    }

    // Upright labels.
    const sign = DECOR.find((d) => d.t === 'sign');
    if (sign) {
      up(sign.x, sign.y); c.translate(0, -52);
      c.font = '700 13px "Instrument Sans", system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      const w = c.measureText('NORTH POLE').width + 14;
      c.fillStyle = '#7a1020'; c.beginPath(); c.roundRect(-w / 2, -11, w, 22, 4); c.fill();
      c.fillStyle = '#fff'; c.fillText('NORTH POLE', 0, 1);
      c.restore();
    }
    up(WORKSHOP.x, WORKSHOP.y); c.translate(0, WORKSHOP.h / 2 + 16);
    c.font = '800 12px "Instrument Sans", system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.roundRect(-70, -10, 140, 20, 10); c.fill();
    c.fillStyle = '#7a1020'; c.fillText("SANTA'S WORKSHOP", 0, 1);
    c.restore();

    // Traps.
    for (const tr of game.traps) { up(tr.x, tr.y); drawCookie(c, 0, 0, 11, t); c.restore(); }

    // Range rings (selected tower / ghost).
    const ring = (x, y, r, ok) => {
      c.beginPath(); c.arc(x, y, r, 0, TAU);
      c.fillStyle = ok ? 'rgba(255,255,255,.35)' : 'rgba(110,11,27,.22)'; c.fill();
      c.strokeStyle = ok ? 'rgba(196,30,58,.85)' : 'rgba(110,11,27,.9)'; c.lineWidth = 2 / (this.s); c.setLineDash([8, 6]); c.stroke(); c.setLineDash([]);
    };
    if (view.selected && game.towers.includes(view.selected)) {
      const s = view.selected;
      ring(s.x, s.y, Math.min(s.s?.range || 0, 2000), true);
      if (s.s?.buff) { c.beginPath(); c.arc(s.x, s.y, s.s.buff.r, 0, TAU); c.strokeStyle = 'rgba(31,122,60,.7)'; c.lineWidth = 1.5; c.stroke(); }
    }

    // Soldiers marching up the path.
    for (const u of game.soldiers) { up(u.x, u.y); drawGingerMan(c, 0, 0, u.big ? 1.3 : 0.75); c.restore(); }

    // Towers.
    const towers = game.towers.slice().sort((a, b) => this.depth(a) - this.depth(b));
    for (const tw of towers) {
      if (tw.beam) {
        c.strokeStyle = 'rgba(255,240,150,.85)'; c.lineWidth = 6; c.beginPath(); c.moveTo(tw.x, tw.y); c.lineTo(tw.beam.x, tw.beam.y); c.stroke();
        c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke();
      }
      up(tw.x, tw.y);
      const pop = tw.flash > 0 ? 1 + Math.sin((0.6 - tw.flash) * 10) * 0.08 : 1;
      c.scale(pop * TS, pop * TS);
      drawTower(c, tw, t, (tw.angle || 0) + R);
      if (tw.frozenT > 0) {
        c.fillStyle = 'rgba(180,230,255,.45)'; c.beginPath(); c.arc(0, 0, tw.r * 1.1, 0, TAU); c.fill();
        c.strokeStyle = '#e8fbff'; c.lineWidth = 2; c.stroke();
      }
      if (view.selected === tw) { c.strokeStyle = '#ffffff'; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, tw.r + 4, 0, TAU); c.stroke(); }
      c.restore();
    }

    // Snowballs.
    const px = this.s * this.dpr;
    const ps = Math.max(0.5, Math.min(3, Math.round(px * 4) / 4));
    for (const e of game.enemies) {
      if (!e.alive || e.d < -30) continue;
      up(e.x, e.y);
      // Distance drives the stride, so slow and stun effects carry over.
      const stride = Math.max(0, e.d) / (3 * e.r) + e.id;
      const bob = e.boss ? Math.sin(t * 3 + e.id) * 1.5 : 0;
      if (hi && e.type === 'fast') { // speed streaks trail behind whichever way it's rolling
        pointAt(e.d, PT);
        c.save(); c.rotate(PT.a + R);
        c.drawImage(stamp('streaks'), -e.r * 3.1, -e.r * 0.8, e.r * 2.6, e.r * 1.6);
        c.restore();
      }
      if (e.camo) c.globalAlpha = 0.72;
      if (!drawEnemyFrame(c, e.type, e.r, hi ? stride : 0)) {
        const sp = enemySprite(e.type, e.def, ps);
        const sz = sp.size / ps;
        if (hi && !e.boss) {
          const step = Math.sin(stride * Math.PI);
          const lift = step * step * e.r * .19;
          c.fillStyle = 'rgba(37,65,112,.16)';
          c.beginPath(); c.ellipse(1, e.r, e.r * .8, e.r * .23, 0, 0, TAU); c.fill();
          c.save();
          c.translate(0, -lift);
          c.rotate(step * .14);
          c.drawImage(sp.cv, -sp.half, -sp.half, sz, sz);
          c.restore();
        } else c.drawImage(sp.cv, -sp.half, -sp.half + bob, sz, sz);
      }
      c.globalAlpha = 1;
      if (e.hitFlash > 0) { c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.arc(0, bob, e.r, 0, TAU); c.fill(); }
      if (!e.armored && e.def.armored) { c.fillStyle = 'rgba(255,140,60,.35)'; c.beginPath(); c.arc(0, 0, e.r, 0, TAU); c.fill(); }
      if (e.wrapUntil > e.age && e.slowT > 0) drawWrapped(c, e.r, e.wrapUntil - e.age);
      else if (e.slowT > 0 && e.slowF < 1) { c.strokeStyle = 'rgba(150,90,40,.8)'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, e.r + 2, 0.3, 2.8); c.stroke(); }
      if (e.stunT > 0) { c.strokeStyle = 'rgba(160,230,255,.95)'; c.lineWidth = 3; c.beginPath(); c.roundRect(-e.r - 3, -e.r - 3, e.r * 2 + 6, e.r * 2 + 6, 4); c.stroke(); }
      if (e.burn) { c.fillStyle = 'rgba(255,120,30,.5)'; c.beginPath(); c.arc(Math.sin(t * 20) * 3, -e.r * 0.6, 4, 0, TAU); c.fill(); }
      if (e.boss && !e.def.jack) this.bar(c, e, -e.r - 12, e.r * 1.6);
      c.restore();
    }

    // Projectiles (drawn in world space; their angles are world angles).
    for (const p of game.projectiles) {
      c.save(); c.translate(p.x, p.y);
      if (p.kind === 'lob') {
        c.fillStyle = 'rgba(20,40,70,.18)'; c.beginPath(); c.ellipse(0, 0, 6, 3, 0, 0, TAU); c.fill();
        if (R) c.rotate(-R);
        c.translate(0, -(p.h || 0));
        drawPresentProjectile(c, p);
      } else if (p.sprite === 'ginger' || p.sprite === 'cookie') {
        if (R) c.rotate(-R);
        drawProjectile(c, p, 0);
      } else drawProjectile(c, p, 0, TS);
      c.restore();
    }

    // Effects.
    this.drawFx(game, c, up, t, hi);

    // Placement ghost.
    const gh = view.ghost;
    if (gh && gh.x != null) {
      const def = TOWERS[gh.type];
      ring(gh.x, gh.y, Math.min(def.base.range, 2000), gh.ok);
      up(gh.x, gh.y); c.globalAlpha = 0.75; c.scale(TS, TS);
      drawTower(c, { type: gh.type, r: def.r, tiers: [0, 0, 0], angle: -Math.PI / 2, s: {} }, t, -Math.PI / 2 + R);
      c.globalAlpha = 1; c.restore();
    }

    // Snowfall (screen space).
    if (this.flakes.length) {
      c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      c.fillStyle = 'rgba(255,255,255,.85)';
      for (const f of this.flakes) {
        f.y += f.v * dt; f.w += dt; f.x += Math.sin(f.w) * 12 * dt;
        if (f.y > this.cssH + 5) Object.assign(f, this.newFlake(false));
        c.beginPath(); c.arc(f.x, f.y, f.r, 0, TAU); c.fill();
      }
    }
  }

  depth(tw) { return this.rot ? tw.x : tw.y; }

  bar(c, e, y, w) {
    const f = Math.max(0, e.hp / e.maxHp);
    c.fillStyle = 'rgba(10,25,45,.7)'; c.fillRect(-w / 2 - 1, y - 1, w + 2, 6);
    c.fillStyle = f > 0.5 ? '#57d68d' : f > 0.25 ? '#f2b632' : '#e63946'; c.fillRect(-w / 2, y, w * f, 4);
  }

  drawFx(game, c, up, t, hi) {
    if (game.fx.length > 60) hi = false; // too busy to see the detail, so keep the frame rate up
    for (const f of game.fx) {
      const k = Math.min(1, f.t / f.life);
      if (k >= 1) continue;
      switch (f.kind) {
        case 'pop': {
          const n = hi ? (f.boss ? 26 : 9) : 4;
          const ease = 1 - (1 - k) * (1 - k); // burst out fast, then settle
          const spread = (f.r + 8) * (0.35 + ease * 1.5) * (f.boss ? 2.2 : 1);
          if (hi) { // puff of powder
            const pr = f.r * (0.8 + ease * 1.1) * (f.boss ? 1.6 : 1);
            c.globalAlpha = 1 - k;
            c.drawImage(stamp('puff'), f.x - pr, f.y - pr, pr * 2, pr * 2);
            c.globalAlpha = 1;
          }
          for (let i = 0; i < n; i++) { // chunks of snow, shaded underneath
            const a = (i / n) * TAU + (f.x % 7), far = spread * (0.7 + ((i * 37) % 10) / 20);
            const rr = (f.boss ? 5 : 2.9) * (1 - k * 0.7) * (0.7 + ((i * 53) % 10) / 14);
            const x = f.x + Math.cos(a) * far, y = f.y + Math.sin(a) * far;
            if (hi) { c.globalAlpha = 1 - k * k; c.drawImage(stamp('chunk'), x - rr * 1.4, y - rr * 1.4, rr * 2.8, rr * 2.8); c.globalAlpha = 1; continue; }
            c.fillStyle = `rgba(255,255,255,${1 - k * k})`; c.beginPath(); c.arc(x, y, rr, 0, TAU); c.fill();
          }
          if (f.color && f.color !== '#ffffff') { c.fillStyle = hexA(f.color.length === 7 ? f.color : '#ffffff', 0.5 * (1 - k)); c.beginPath(); c.arc(f.x, f.y, f.r * (0.5 + k), 0, TAU); c.fill(); }
          break;
        }
        case 'boom': {
          const r = f.r * (0.4 + k * 0.8);
          const g = c.createRadialGradient(f.x, f.y, 0, f.x, f.y, r);
          const heat = f.dtype === 'heat';
          g.addColorStop(0, `rgba(255,250,210,${0.9 * (1 - k)})`);
          g.addColorStop(0.5, heat ? `rgba(255,140,40,${0.7 * (1 - k)})` : `rgba(255,190,70,${0.7 * (1 - k)})`);
          g.addColorStop(1, 'rgba(230,57,70,0)');
          c.fillStyle = g; c.beginPath(); c.arc(f.x, f.y, r, 0, TAU); c.fill();
          if (hi) { // shockwave ring, then confetti (presents) or embers (heat)
            c.strokeStyle = `rgba(255,255,255,${0.8 * (1 - k)})`; c.lineWidth = 3 * (1 - k) + 0.5;
            c.beginPath(); c.arc(f.x, f.y, r * 1.05, 0, TAU); c.stroke();
            const cols = heat ? ['#ffd24a', '#ff8a2a', '#ff5a1f'] : ['#e63946', '#f2b632', '#2a9d8f'];
            c.globalAlpha = 1 - k * k;
            for (let i = 0; i < 10; i++) {
              const a = i * 0.63 + f.x, far = r * (0.6 + ((i * 7) % 5) / 8);
              c.save(); c.translate(f.x + Math.cos(a) * far, f.y + Math.sin(a) * far); c.rotate(a + k * 6);
              c.fillStyle = cols[i % 3]; c.fillRect(-2.5, -1.2, heat ? 3 : 5, 2.4); c.restore();
            }
            c.globalAlpha = 1;
          }
          break;
        }
        case 'ring': {
          c.strokeStyle = f.ice ? `rgba(150,220,255,${1 - k})` : `rgba(255,120,30,${0.9 * (1 - k)})`;
          c.lineWidth = (f.big ? 10 : 6) * (1 - k) + 1;
          c.beginPath(); c.arc(f.x, f.y, f.r * (0.3 + 0.7 * k), 0, TAU); c.stroke();
          if (f.ice && k < 0.1) this.shake = Math.max(this.shake, 0.6);
          break;
        }
        case 'shock': {
          c.strokeStyle = `rgba(255,225,110,${1 - k})`; c.lineWidth = 8 * (1 - k) + 1;
          c.beginPath(); c.arc(f.x, f.y, f.r * k, 0, TAU); c.stroke();
          if (k < 0.05) this.shake = Math.max(this.shake, 0.4);
          break;
        }
        case 'frost': {
          c.fillStyle = `rgba(170,225,255,${0.5 * (1 - k)})`; c.beginPath(); c.arc(f.x, f.y, f.r * (0.5 + k * 0.5), 0, TAU); c.fill();
          c.strokeStyle = `rgba(255,255,255,${1 - k})`; c.lineWidth = 2;
          for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; c.beginPath(); c.moveTo(f.x, f.y); c.lineTo(f.x + Math.cos(a) * f.r * 0.8, f.y + Math.sin(a) * f.r * 0.8); c.stroke(); }
          break;
        }
        case 'splash': c.fillStyle = hexA(f.color, 0.3 * (1 - k)); c.beginPath(); c.arc(f.x, f.y, f.r * (0.5 + k * 0.5), 0, TAU); c.fill(); break;
        case 'wind': {
          c.strokeStyle = `rgba(200,235,255,${0.8 * (1 - k)})`; c.lineWidth = 3;
          for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(f.x, f.y, f.r * (0.3 + i * 0.25) * (0.6 + k * 0.4), k * 6 + i, k * 6 + i + 2); c.stroke(); }
          break;
        }
        case 'tracer': {
          c.strokeStyle = `rgba(255,250,200,${1 - k})`; c.lineWidth = 2.2;
          c.beginPath(); c.moveTo(f.x1, f.y1); c.lineTo(f.x2, f.y2); c.stroke();
          break;
        }
        case 'bolt': {
          up(f.x, f.y);
          c.strokeStyle = `rgba(200,240,255,${1 - k})`; c.lineWidth = 3;
          c.beginPath(); let y = -120, x = 0; c.moveTo(x, y);
          while (y < 0) { y += 20; x = (Math.sin(y * 13.7 + f.x) * 10); c.lineTo(x, Math.min(0, y)); }
          c.stroke(); c.restore();
          break;
        }
        case 'clink': c.fillStyle = `rgba(120,200,255,${1 - k})`; c.beginPath(); c.arc(f.x, f.y, 3 + k * 6, 0, TAU); c.fill(); break;
        case 'cash': case 'gift': {
          up(f.x, f.y - k * 26);
          c.globalAlpha = 1 - k * k;
          if (f.kind === 'gift') { c.fillStyle = '#c81d25'; c.fillRect(-14, -6, 10, 10); c.fillStyle = '#f2b632'; c.fillRect(-10, -6, 2, 10); }
          c.font = '800 13px "Instrument Sans", system-ui, sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle';
          c.lineWidth = 3; c.strokeStyle = 'rgba(10,40,20,.6)'; c.strokeText('+$' + f.amt, 0, 0);
          c.fillStyle = '#7dffa6'; c.fillText('+$' + f.amt, 0, 0);
          c.globalAlpha = 1; c.restore();
          break;
        }
        case 'crit': {
          up(f.x, f.y - k * 20);
          c.globalAlpha = 1 - k; c.font = '900 13px "Instrument Sans", system-ui, sans-serif'; c.textAlign = 'center';
          c.lineWidth = 3; c.strokeStyle = '#5a0f16'; c.strokeText('CRIT!', 0, 0); c.fillStyle = '#ffd84a'; c.fillText('CRIT!', 0, 0);
          c.globalAlpha = 1; c.restore();
          break;
        }
      }
    }
  }
}

// Draw a tower portrait for menus (offscreen canvas -> data URL).
export function towerPortrait(type, tiers = [0, 0, 0], size = 96) {
  const cv = document.createElement('canvas');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = cv.height = size * dpr;
  const c = cv.getContext('2d');
  c.scale(dpr, dpr);
  const def = TOWERS[type];
  const art = ART[type];
  const pic = art && (art.cardImg || art.img);
  if (pic) {
    const w = pic.naturalWidth, h = pic.naturalHeight;
    const k = Math.min((size * 0.96) / h, (size * 0.96) / w);
    c.drawImage(pic, (size - w * k) / 2, (size - h * k) / 2, w * k, h * k);
    return cv;
  }
  const sc = (size / 2.6) / (def.r * 1.25);
  c.translate(size / 2, size / 2 + 4);
  c.scale(sc, sc);
  drawTower(c, { type, r: def.r, tiers, angle: -0.6, s: {} }, 0.5, -0.6);
  return cv;
}
