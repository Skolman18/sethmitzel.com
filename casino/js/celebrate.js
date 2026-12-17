// The win celebration. Words slam onto the screen one by one ("BOOM! BOOM!
// JACKPOT!"), each with a boom, a flash and a shake; then a flashing neon
// "YOU WIN" banner with chasing lights, the amount counting up, a fanfare and
// a rain of gold coins. Tap anywhere to skip.
import { boom, jackpot, tick } from './sound.js';

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const BEAT = 0.46; // seconds between slams

const SCRIPTS = {
  1: ['WINNER!'],
  2: ['BOOM!', 'BOOM!', 'BIG WIN!'],
  3: ['BOOM!', 'BOOM!', 'BOOM!', 'JACKPOT!'],
};

let timers = [];
function later(ms, fn) { timers.push(setTimeout(fn, ms)); }
function stop() { timers.forEach(clearTimeout); timers = []; document.documentElement.classList.remove('cb-shake'); }

export function celebrate({ level = 1, amount = 0, detail = '', fmt = String } = {}) {
  stop();
  document.querySelector('.celebrate')?.remove();
  const calm = reduced();
  const words = SCRIPTS[level] || SCRIPTS[1];

  const wrap = document.createElement('div');
  wrap.className = 'celebrate lv' + level;
  wrap.setAttribute('role', 'status');
  wrap.setAttribute('aria-live', 'assertive');
  wrap.setAttribute('aria-label', `${words.at(-1)} You win ${fmt(amount)}. ${detail}`);
  wrap.innerHTML = '<div class="cb-rays"></div><div class="cb-flash"></div><canvas></canvas><div class="cb-stage"></div>'
    + '<p class="cb-skip">Tap to continue</p>';
  document.body.append(wrap);
  const stage = wrap.querySelector('.cb-stage');
  const flash = wrap.querySelector('.cb-flash');
  const end = () => { stop(); wrap.classList.add('out'); setTimeout(() => wrap.remove(), 600); };
  wrap.addEventListener('click', end);

  const hit = (strong) => {
    flash.classList.remove('go'); void flash.offsetWidth; flash.classList.add('go');
    if (calm) return;
    const root = document.documentElement;
    root.classList.remove('cb-shake'); void root.offsetWidth; root.classList.add('cb-shake');
    root.style.setProperty('--shake', strong ? '14px' : '8px');
  };

  // 1. the slams
  words.forEach((w, i) => {
    later(i * BEAT * 1000, () => {
      const last = i === words.length - 1;
      stage.replaceChildren(Object.assign(document.createElement('p'), { className: 'cb-slam' + (last ? ' big' : ''), textContent: w }));
      hit(last);
    });
    boom(i * BEAT, i === words.length - 1 ? 0.8 : 1);
  });

  // 2. the banner, the count-up and the fanfare
  const t1 = words.length * BEAT + 0.35;
  jackpot(level, t1);
  later(t1 * 1000, () => {
    const banner = document.createElement('div');
    banner.className = 'cb-banner';
    const lights = document.createElement('div'); lights.className = 'cb-lights';
    const N = 30;
    for (let i = 0; i < N; i++) { const b = document.createElement('i'); b.style.setProperty('--d', (i % 3) * 0.12 + 's'); lights.append(b); }
    const kick = document.createElement('p'); kick.className = 'cb-kick'; kick.textContent = words.at(-1);
    const title = document.createElement('p'); title.className = 'cb-title';
    [...'YOU WIN'].forEach((ch, i) => { const s = document.createElement('span'); s.textContent = ch === ' ' ? '\u00a0' : ch; s.style.setProperty('--i', i); title.append(s); });
    const amt = document.createElement('p'); amt.className = 'cb-amount'; amt.textContent = '+0';
    const det = document.createElement('p'); det.className = 'cb-detail'; det.textContent = detail;
    banner.append(lights, kick, title, amt, det);
    stage.replaceChildren(banner);
    placeLights(banner, lights);
    hit(true);
    // count up
    const dur = calm ? 1 : 1100 + level * 250, t0 = performance.now();
    let lastTick = 0;
    const step = (now) => {
      const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      amt.textContent = '+' + fmt(Math.round(amount * e));
      if (now - lastTick > 55 && k < 1) { tick(); lastTick = now; }
      if (k < 1 && wrap.isConnected) requestAnimationFrame(step);
      else amt.classList.add('done');
    };
    requestAnimationFrame(step);
    coins(wrap.querySelector('canvas'), level, wrap, calm);
  });

  const life = (t1 + 2.6 + level * 1.1) * 1000;
  later(life, end);
}

function placeLights(banner, lights) {
  requestAnimationFrame(() => {
    const w = banner.offsetWidth, h = banner.offsetHeight, inset = 9;
    const pts = [], per = 2 * (w + h - 4 * inset), bulbs = lights.children;
    for (let i = 0; i < bulbs.length; i++) {
      let d = (i / bulbs.length) * per, x, y;
      const W = w - 2 * inset, H = h - 2 * inset;
      if (d < W) { x = d; y = 0; } else if ((d -= W) < H) { x = W; y = d; } else if ((d -= H) < W) { x = W - d; y = H; } else { d -= W; x = 0; y = H - d; }
      bulbs[i].style.left = inset + x + 'px'; bulbs[i].style.top = inset + y + 'px';
    }
  });
}

function coins(canvas, level, wrap, calm) {
  if (calm) return;
  const dpr = Math.min(2, devicePixelRatio || 1);
  const W = innerWidth, H = innerHeight;
  canvas.width = W * dpr; canvas.height = H * dpr;
  const g = canvas.getContext('2d');
  g.scale(dpr, dpr);
  const size = Math.max(12, Math.min(W, H) / 32);
  const list = [];
  const L = level - 1;
  // The payout: jets of coins and bills shooting up out of the bottom, like a machine paying out.
  const jets = level >= 2 ? [[W / 2, 0], [W * 0.08, 0.55], [W * 0.92, -0.55]] : [[W / 2, 0]];
  const shots = [70, 120, 180][L], spray = [1.2, 1.7, 2.3][L];
  for (let i = 0; i < shots; i++) {
    const [jx, lean] = jets[i % jets.length];
    const a = -Math.PI / 2 + lean + (Math.random() - 0.5) * 0.7, v = H * (1.25 + Math.random() * 0.6);
    list.push({ kind: Math.random() < 0.28 ? 'bill' : 'coin', x: jx + (Math.random() - 0.5) * 30, y: H + size,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v, delay: Math.pow(Math.random(), 1.3) * spray });
  }
  // Then it rains: bills flutter down among the coins.
  const rain = [40, 80, 150][L];
  for (let i = 0; i < rain; i++) list.push({ kind: Math.random() < 0.4 ? 'bill' : 'coin', x: Math.random() * W, y: -size * 3 - Math.random() * H * 0.4,
    vx: (Math.random() - 0.5) * 70, vy: H * (0.08 + Math.random() * 0.3), delay: 0.5 + Math.random() * (1.4 + level * 0.6) });
  for (const c of list) {
    c.spin = 4 + Math.random() * 9; c.phase = Math.random() * 6.28; c.r = size * (0.7 + Math.random() * 0.6);
    c.rot = Math.random() * 6.28; c.vr = (Math.random() - 0.5) * 6; c.sway = Math.random() * 6.28;
  }
  const t0 = performance.now();
  let last = t0;
  const frame = (now) => {
    if (!wrap.isConnected) return;
    const dt = Math.min(0.033, (now - last) / 1000); last = now;
    const age = (now - t0) / 1000;
    g.clearRect(0, 0, W, H);
    let live = 0;
    for (const c of list) {
      if (age < c.delay) { live++; continue; }
      if (c.kind === 'bill') {
        // paper: heavy air drag, a slow tumble and a side-to-side sway once it starts falling
        c.vy += H * 1.15 * dt; c.vx *= Math.pow(0.35, dt);
        if (c.vy > H * 0.22) c.vy = H * 0.22;
        c.sway += dt * 3; c.rot += c.vr * dt;
        c.x += (c.vx + (c.vy > 0 ? Math.sin(c.sway) * 60 : 0)) * dt; c.y += c.vy * dt;
      } else { c.vy += H * 1.15 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.phase += c.spin * dt; }
      if (c.y > H + c.r * 4 && c.vy > 0) continue;
      live++;
      if (c.kind === 'bill') { bill(g, c, size); continue; }
      const sx = Math.abs(Math.cos(c.phase)) * c.r + 1.5;
      const grad = g.createLinearGradient(c.x - sx, c.y - c.r, c.x + sx, c.y + c.r);
      grad.addColorStop(0, '#fff6cc'); grad.addColorStop(0.45, '#e8b94a'); grad.addColorStop(1, '#8a6420');
      g.fillStyle = grad;
      g.beginPath(); g.ellipse(c.x, c.y, sx, c.r, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(110,75,15,.8)'; g.lineWidth = 1.2; g.stroke();
      if (sx > c.r * 0.45) { g.beginPath(); g.ellipse(c.x, c.y, sx * 0.62, c.r * 0.62, 0, 0, Math.PI * 2); g.strokeStyle = 'rgba(255,240,190,.6)'; g.stroke(); }
    }
    if (live) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

// A banknote, foreshortened as it tumbles.
function bill(g, c, size) {
  const w = size * 2.5, h = size * 1.15 * (0.25 + 0.75 * Math.abs(Math.cos(c.rot * 0.7)));
  g.save(); g.translate(c.x, c.y); g.rotate(c.rot);
  g.fillStyle = '#5fa86f'; g.fillRect(-w / 2, -h / 2, w, h);
  g.strokeStyle = '#2f6b3d'; g.lineWidth = 1.2; g.strokeRect(-w / 2 + 2, -h / 2 + 2, w - 4, Math.max(0, h - 4));
  g.fillStyle = '#c9e6c4'; g.beginPath(); g.ellipse(0, 0, w * 0.18, h * 0.32, 0, 0, Math.PI * 2); g.fill();
  if (h > size * 0.6) { g.fillStyle = '#1f4f2c'; g.font = `700 ${Math.round(h * 0.5)}px serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('$', 0, 1); }
  g.restore();
}
