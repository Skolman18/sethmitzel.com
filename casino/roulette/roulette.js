import { mountBar, wallet, el, fmt, toast, tween } from '../js/shell.js';
import * as sound from '../js/sound.js';
const { unlock } = sound;
const clack = (g) => sound.clack?.(g);
import { celebrate } from '../js/celebrate.js';
import { WHEEL, DZ, name, color, CHIPS, SPOT_MAX, TABLE_MAX, covers, oddsOn, label, spin, settle, validate, drawBoost, asBoost } from './engine.js';

const GAME = 'roulette';
const SAVE = 'mitzel-casino:roulette:v1';
const NS = 'http://www.w3.org/2000/svg';
const $ = (id) => document.getElementById(id);

mountBar({ root: '../', title: 'Roulette', sound: true });

// Any winning bet that pays more than 5 to 1 gets the jackpot treatment.
const CELEBRATE_ABOVE = 5;

// ---------- saved state: history, last bets, a spin that was interrupted ----------
const saved = (() => { try { return JSON.parse(localStorage.getItem(SAVE)) || {}; } catch { return {}; } })();
let history = Array.isArray(saved.history) ? saved.history.filter((n) => Number.isInteger(n) && n >= 0 && n <= DZ).slice(0, 60) : [];
let lastBets = saved.lastBets && !validate(saved.lastBets) ? saved.lastBets : null;
const persist = (extra = {}) => { try { localStorage.setItem(SAVE, JSON.stringify({ history, lastBets, ...extra })); } catch {} };

let bets = {};          // key -> amount
let undoStack = [];     // snapshots of bets
let chip = 25;
let spinning = false;
let settledView = false; // the table shows the last result until the next bet

if (saved.pending) {    // the page closed mid-spin: pay it out now
  const { pending } = saved;
  try {
    const r = settle(pending.bets, pending.n, asBoost(pending.boost || pending.boosted));
    wallet.settle(GAME, r.returned, r.staked, `Ball landed on ${name(pending.n)}`);
    history.unshift(pending.n);
    toast(`Your last spin landed on ${name(pending.n)}. ${r.returned ? fmt(r.returned) + ' paid back.' : 'No winners.'}`);
  } catch {}
  persist();
}

// ---------- the wheel ----------
const wheelSvg = $('wheel');
const A = 360 / WHEEL.length;
const svg = (tag, attrs = {}, parent) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); parent && parent.append(n); return n; };
const polar = (r, deg) => { const t = (deg - 90) * Math.PI / 180; return [r * Math.cos(t), r * Math.sin(t)]; };

function buildWheel() {
  const defs = svg('defs', {}, wheelSvg);
  defs.innerHTML = `
    <radialGradient id="wood" cx="0" cy="0" r="200" gradientUnits="userSpaceOnUse">
      <stop offset=".8" stop-color="oklch(0.33 0.07 45)"/><stop offset=".9" stop-color="oklch(0.42 0.09 50)"/><stop offset="1" stop-color="oklch(0.24 0.05 40)"/></radialGradient>
    <radialGradient id="cone" cx="0" cy="-30" r="130" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="oklch(0.42 0.08 50)"/><stop offset="1" stop-color="oklch(0.22 0.05 40)"/></radialGradient>
    <linearGradient id="brass" x1="0" y1="-1" x2="0" y2="1">
      <stop offset="0" stop-color="oklch(0.93 0.08 90)"/><stop offset=".5" stop-color="oklch(0.78 0.12 80)"/><stop offset="1" stop-color="oklch(0.52 0.1 65)"/></linearGradient>
    <radialGradient id="ballg" cx="-.35" cy="-.35" r="1.1"><stop offset="0" stop-color="#fffdf6"/><stop offset=".55" stop-color="oklch(0.9 0.01 90)"/><stop offset="1" stop-color="oklch(0.6 0.01 90)"/></radialGradient>`;
  svg('circle', { r: 198, fill: 'url(#wood)' }, wheelSvg);
  svg('circle', { r: 186, fill: 'none', stroke: 'url(#brass)', 'stroke-width': 2 }, wheelSvg);
  // the ball track
  svg('circle', { r: 172, fill: 'oklch(0.27 0.05 42)' }, wheelSvg);
  svg('circle', { r: 160, fill: 'none', stroke: 'oklch(0 0 0 / .45)', 'stroke-width': 3 }, wheelSvg);
  // deco diamonds on the track
  for (let i = 0; i < 8; i++) {
    const g = svg('g', { transform: `rotate(${i * 45 + 22.5}) translate(0 -166)` }, wheelSvg);
    svg('path', { d: 'M0 -5 L3 0 L0 5 L-3 0 Z', fill: 'url(#brass)' }, g);
  }
  const rotor = svg('g', { id: 'rotor' }, wheelSvg);
  const pockets = new Map();
  WHEEL.forEach((n, i) => {
    const a0 = i * A - A / 2, a1 = a0 + A;
    const [x0, y0] = polar(158, a0), [x1, y1] = polar(158, a1), [x2, y2] = polar(112, a1), [x3, y3] = polar(112, a0);
    const fill = color(n) === 'green' ? 'oklch(0.5 0.13 155)' : color(n) === 'red' ? 'oklch(0.48 0.17 25)' : 'oklch(0.2 0.015 250)';
    pockets.set(n, svg('path', { class: 'pk', d: `M${x0} ${y0} A158 158 0 0 1 ${x1} ${y1} L${x2} ${y2} A112 112 0 0 0 ${x3} ${y3} Z`, fill, stroke: 'oklch(0.85 0.1 85 / .9)', 'stroke-width': .8 }, rotor));
    const g = svg('g', { transform: `rotate(${i * A}) translate(0 -144)` }, rotor);
    const t = svg('text', { 'text-anchor': 'middle', 'dominant-baseline': 'central', fill: 'oklch(0.97 0.02 88)', 'font-size': n === DZ ? 11 : 12, 'font-family': 'Instrument Sans, sans-serif', 'font-weight': 700 }, g);
    t.textContent = name(n);
    // pocket floor
    const [p0x, p0y] = polar(128, a0), [p1x, p1y] = polar(128, a1), [p2x, p2y] = polar(112, a1), [p3x, p3y] = polar(112, a0);
    svg('path', { d: `M${p0x} ${p0y} A128 128 0 0 1 ${p1x} ${p1y} L${p2x} ${p2y} A112 112 0 0 0 ${p3x} ${p3y} Z`, fill: 'oklch(0 0 0 / .28)' }, rotor);
  });
  svg('circle', { r: 128, fill: 'none', stroke: 'url(#brass)', 'stroke-width': 1.6 }, rotor);
  svg('circle', { r: 112, fill: 'url(#cone)', stroke: 'url(#brass)', 'stroke-width': 2 }, rotor);
  // the turret: a four-armed deco cross
  for (let i = 0; i < 4; i++) {
    const g = svg('g', { transform: `rotate(${i * 90})` }, rotor);
    svg('path', { d: 'M-5 -16 L-2.5 -84 Q0 -94 2.5 -84 L5 -16 Z', fill: 'url(#brass)' }, g);
    svg('circle', { cx: 0, cy: -88, r: 6, fill: 'url(#brass)' }, g);
  }
  svg('circle', { r: 64, fill: 'none', stroke: 'oklch(0.8 0.115 82 / .35)', 'stroke-width': 1, 'stroke-dasharray': '2 5' }, rotor);
  svg('circle', { r: 20, fill: 'url(#brass)' }, rotor);
  svg('circle', { r: 9, fill: 'oklch(0.3 0.06 45)' }, rotor);
  const ball = svg('circle', { id: 'ball', r: 6.5, fill: 'url(#ballg)', opacity: 0 }, wheelSvg);
  return { rotor, ball, pockets };
}
const { rotor, ball, pockets } = buildWheel();

// Wheel motion: the rotor always turns; a spin speeds it up and throws the ball.
// The ball's path is planned relative to the rotor, in three acts:
//   1. it rides the outer track for about six seconds, slowing all the while,
//   2. it loses speed, drops off the track and clacks over the diamonds,
//   3. it bounces across a few pockets, each hop smaller, and settles.
let wheelAngle = Math.random() * 360, wheelSpeed = 14, ballRel = 0, ballR = 172, ballShown = false;
let spinAnim = null; // { t0, plan, resolve }
const IDLE = 14, TRACK = 172, FLOOR = 120;
function frame(now) {
  const dt = Math.min(0.05, (now - (frame.last || now)) / 1000); frame.last = now;
  wheelSpeed += (IDLE - wheelSpeed) * (1 - Math.exp(-dt * 0.3));
  wheelAngle = (wheelAngle + wheelSpeed * dt) % 360;
  if (spinAnim) {
    const t = (now - spinAnim.t0) / 1000;
    const pos = spinAnim.plan.at(t);
    ballRel = pos.rel; ballR = pos.r;
    for (const c of spinAnim.plan.clacks) if (!c.done && t >= c.t) { c.done = true; clack(c.g); }
    if (pos.done) { const r = spinAnim.resolve; spinAnim = null; r(); }
  }
  rotor.setAttribute('transform', `rotate(${wheelAngle})`);
  if (ballShown) {
    const [x, y] = polar(ballR, wheelAngle + ballRel);
    ball.setAttribute('cx', x); ball.setAttribute('cy', y); ball.setAttribute('opacity', 1);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

function callNumber(n) {
  const c = $('wheel-call');
  if (n == null) { c.classList.remove('on'); return; }
  c.textContent = name(n); c.dataset.color = color(n); c.classList.add('on');
}

// Plan a throw that ends in pocket i. Returns { at(t) -> {rel, r, done}, clacks, total }.
function planThrow(i, rel0) {
  const target = i * A;
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  // Where the ball first lands: a few pockets before the winner (it travels toward lower rel).
  const H = 3 + Math.floor(Math.random() * 3);            // 3..5 pockets out
  const m = 1 + Math.floor(Math.random() * (H - 1));      // second landing
  const k = pick([1, -1, 1, 2 <= m ? 2 : 1]);             // third: sometimes kicks back past it
  const stops = [H, m, k, 0];
  // Act 1+2: the roll. Speed relative to the rotor eases from v0 down to v1 over T1 seconds.
  const T1 = 6.4, P = 1.7, v1 = -55;
  let S = (target + H * A) - rel0;
  S = ((S % 360) + 360) % 360 - 360;                      // in (-360, 0]
  const want = (-720 - v1) * T1 / (P + 1) + v1 * T1;      // what a v0 near -720 would cover
  S += -360 * Math.max(0, Math.round((S - want) / 360));
  const v0 = (S - v1 * T1) * (P + 1) / T1 + v1;
  const K = (v0 - v1) * T1 / (P + 1);
  const DROP = 1.25;                                      // last seconds of the roll: off the track
  const clacks = [];
  const dropAt = T1 - DROP;
  // Diamonds: two or three knocks on the way down.
  const knocks = [0.22, 0.5, 0.78].filter(() => Math.random() < 0.85);
  for (const f of knocks) clacks.push({ t: dropAt + f * DROP, g: 0.7 });
  // Act 3: the hops.
  const hops = [];
  const durs = [0.52, 0.4, 0.3, 0.22], highs = [15, 9, 5, 2.4];
  let t = T1;
  for (let h = 1; h < stops.length; h++) {
    const d = durs[h - 1];
    hops.push({ t0: t, d, a: target + stops[h - 1] * A, b: target + stops[h] * A, hi: highs[h - 1] });
    t += d;
    clacks.push({ t, g: 1 - h * 0.2 });
  }
  clacks.push({ t: T1, g: 1 });                           // first landing
  const SETTLE = 0.45, total = t + SETTLE;
  function at(t) {
    if (t <= T1) {
      const u = Math.max(0, t) / T1;
      const rel = rel0 + v1 * t + K * (1 - Math.pow(1 - u, P + 1));
      let r = TRACK;
      if (t > dropAt) {
        const d = (t - dropAt) / DROP;
        const fall = d * d * (3 - 2 * d);                 // smoothstep off the track
        r = Math.min(TRACK, TRACK - (TRACK - 128) * fall + Math.abs(Math.sin(d * Math.PI * 3)) * 6 * (1 - d));
      }
      return { rel, r, done: false };
    }
    for (let h = 0; h < hops.length; h++) {
      const hp = hops[h];
      if (t <= hp.t0 + hp.d) {
        const u = (t - hp.t0) / hp.d;
        const base = h === 0 ? 128 + (FLOOR - 128) * u : FLOOR;
        return { rel: hp.a + (hp.b - hp.a) * u, r: base + hp.hi * Math.sin(Math.PI * u), done: false };
      }
    }
    // Settling: a last tiny rattle in the pocket.
    const u = Math.min(1, (t - (total - SETTLE)) / SETTLE);
    return { rel: target + Math.sin(u * Math.PI * 4) * 1.2 * (1 - u), r: FLOOR, done: u >= 1 };
  }
  return { at, clacks, total };
}

function throwBall(n) {
  callNumber(null);
  const i = WHEEL.indexOf(n);
  const rel0 = ballShown ? ballRel : 180 + Math.random() * 180;
  ballShown = true;
  wheelSpeed = 95;
  const plan = planThrow(i, rel0);
  return new Promise((resolve) => { spinAnim = { t0: performance.now(), plan, resolve }; });
}

// ---------- the layout ----------
// Everything is placed in "table units", 14 wide by 5 tall: the 0/00 column,
// 12 number columns, the 2-to-1 column; then the dozens row and the even-money row.
const layout = $('layout');
const pos = (x, y) => ({ l: x / 14, t: y / 5 });
function place(node, x, y, w, h) {
  Object.assign(node.style, { left: (x / 14) * 100 + '%', top: (y / 5) * 100 + '%', width: (w / 14) * 100 + '%', height: (h / 5) * 100 + '%' });
}
const numCell = (n) => ({ x: Math.ceil(n / 3), y: 2 - ((n - 1) % 3) }); // top-left in units

// Center of each bet in table units (where its chips sit).
function betPoint(key) {
  const [t, a] = key.split(':'); const n = Number(a);
  if (t === 'n') { if (a === '00') return [0.5, 0.75]; if (n === 0) return [0.5, 2.25]; const c = numCell(n); return [c.x + 0.5, c.y + 0.5]; }
  if (t === 'col') return [13.5, 3 - n + 0.5];
  if (t === 'd') return [1 + 4 * (n - 1) + 2, 3.5];
  const even = { low: 2, even: 4, red: 6, black: 8, odd: 10, high: 12 };
  if (t in even) return [even[t], 4.5];
  if (t === 'st') { const c = numCell(n); return [c.x + 0.5, 3]; }
  if (t === 'l') { const c = numCell(n); return [c.x + 1, 3]; }
  if (t === 'c') { const c = numCell(n); return [c.x + 1, c.y]; }
  if (t === 'tr') return { '0-1-2': [1, 2], '0-00-2': [1, 1.5], '00-2-3': [1, 1] }[a];
  if (t === 'f') return [1, 3];
  if (t === 's') {
    const zs = { '0-00': [0.5, 1.5], '0-1': [1, 2.5], '00-3': [1, 0.5] };
    if (zs[a]) return zs[a];
    const [x, y] = a.split('-').map(Number);
    const c = numCell(x);
    return y - x === 3 ? [c.x + 1, c.y + 0.5] : [c.x + 0.5, c.y];
  }
}

const cells = new Map(); // number -> cell node (for highlights)
const spotNodes = new Map(); // bet key -> node
function buildLayout() {
  layout.classList.toggle('narrow', layout.clientWidth < 480);
  layout.replaceChildren();
  cells.clear(); spotNodes.clear();
  const mk = (key, x, y, w, h, cls, content, aria) => {
    const b = el('button', { type: 'button', class: 'cell ' + cls, 'data-bet': key, 'aria-label': aria || label(key) }, content);
    place(b, x, y, w, h); layout.append(b); spotNodes.set(key, b); return b;
  };
  const pocket = (t) => el('span', { class: 'pocket' }, el('b', {}, t));
  cells.set(DZ, mk('n:00', 0, 0, 1, 1.5, 'zero dz', pocket('00')));
  cells.set(0, mk('n:0', 0, 1.5, 1, 1.5, 'zero', pocket('0')));
  for (let n = 1; n <= 36; n++) {
    const c = numCell(n);
    cells.set(n, mk('n:' + n, c.x, c.y, 1, 1, 'num ' + color(n), pocket(String(n)), `Straight ${n}, ${color(n)}`));
  }
  ['1st', '2nd', '3rd'].forEach((t, i) => mk('col:' + (i + 1), 13, 2 - i, 1, 1, 'out col', el('span', {}, el('b', {}, t[0]), el('sup', {}, t.slice(1).toUpperCase())), `${t} column, 2 to 1`));
  ['1-12', '13-24', '25-36'].forEach((t, i) => mk('d:' + (i + 1), 1 + 4 * i, 3, 4, 1, 'out dozen', el('span', {}, t)));
  const ev = [['low', '1-18'], ['even', 'EVEN'], ['red', ''], ['black', ''], ['odd', 'ODD'], ['high', '19-36']];
  ev.forEach(([k, t], i) => mk(k, 1 + 2 * i, 4, 2, 1, 'out even ' + k, k === 'red' || k === 'black' ? el('i', { class: 'lozenge' }) : el('span', {}, t)));
  // hot spots on the lines between numbers
  const hot = [];
  for (let n = 1; n <= 36; n++) {
    if (n <= 33) hot.push('s:' + n + '-' + (n + 3));
    if (n % 3 !== 0) hot.push('s:' + n + '-' + (n + 1));
    if (n % 3 !== 0 && n <= 32) hot.push('c:' + n);
    if (n % 3 === 1) hot.push('st:' + n);
    if (n % 3 === 1 && n <= 31) hot.push('l:' + n);
  }
  hot.push('s:0-00', 's:0-1', 's:00-3', 'tr:0-1-2', 'tr:0-00-2', 'tr:00-2-3', 'f:0-00-1-2-3');
  for (const key of hot) {
    const [x, y] = betPoint(key);
    const p = pos(x, y);
    const b = el('button', { type: 'button', class: 'hot', 'data-bet': key, 'aria-label': label(key) });
    b.style.left = p.l * 100 + '%'; b.style.top = p.t * 100 + '%';
    layout.append(b); spotNodes.set(key, b);
  }
  layout.append(el('div', { class: 'chip-layer', id: 'chip-layer', 'aria-hidden': 'true' }));
  drawChips();
}

// ---------- chips on the table ----------
function chipFor(amount) { let d = CHIPS[0]; for (const c of CHIPS) if (c <= amount) d = c; return d; }
const short = (n) => (n >= 10000 ? Math.round(n / 1000) + 'K' : n >= 1000 ? (n / 1000).toFixed(n % 1000 ? 1 : 0) + 'K' : String(n));
function drawChips(winners = null) {
  const layer = $('chip-layer'); if (!layer) return;
  layer.replaceChildren();
  for (const [key, amt] of Object.entries(bets)) {
    const [x, y] = betPoint(key); const p = pos(x, y);
    const c = el('span', { class: 'chip on-table' + (winners ? (winners.includes(key) ? ' won' : ' lost') : ''), 'data-d': chipFor(amt) }, short(amt));
    c.style.left = p.l * 100 + '%'; c.style.top = p.t * 100 + '%';
    layer.append(c);
  }
  const total = Object.values(bets).reduce((a, b) => a + b, 0);
  tween($('bet-total'), total, 300);
  const empty = total === 0;
  $('spin').disabled = !spinning && empty;   // while the ball rolls, Spin skips to the number
  $('undo').disabled = spinning || !undoStack.length;
  $('clear').disabled = spinning || empty;
  $('rebet').disabled = spinning || !lastBets || !empty;
  $('double').disabled = spinning || empty;
}

// ---------- lucky numbers ----------
function showLucky(boost) {
  for (const t of boost.tiers) for (const n of t.numbers) {
    const mega = t.odds >= 120 ? ' mega' : '';
    const cell = cells.get(n);
    if (cell) { cell.classList.add('lucky'); if (mega) cell.classList.add('mega'); cell.append(el('span', { class: 'lucky-tag' + mega, 'aria-hidden': 'true' }, t.odds + '×')); }
    const pk = pockets.get(n);
    if (pk) { const glow = pk.cloneNode(); glow.setAttribute('class', 'pk-glow' + mega); glow.setAttribute('fill', 'none'); rotor.append(glow); }
  }
  const both = boost.tiers.length > 1;
  const top = Math.max(...boost.tiers.map((t) => t.odds));
  const count = boost.numbers.length;
  const kicker = both ? 'Double lucky! 90× and 120×' : `${top >= 120 ? 'Super lucky' : 'Lucky'} ${count > 1 ? 'numbers' : 'number'}! ${top}×`;
  const line = boost.tiers.map((t) => `${t.numbers.map(name).join(' and ')} ${t.numbers.length > 1 ? 'pay' : 'pays'} ${t.odds} to 1`).join(', ');
  setResult(kicker, null, `${line} straight up this spin.`, 'lucky');
}
function clearLucky() {
  document.querySelectorAll('.cell.lucky').forEach((c) => c.classList.remove('lucky', 'mega'));
  document.querySelectorAll('.lucky-tag').forEach((t) => t.remove());
  rotor.querySelectorAll('.pk-glow').forEach((g) => g.remove());
}

function snapshot() { undoStack.push({ ...bets }); if (undoStack.length > 80) undoStack.shift(); }
function clearResultView() {
  if (!settledView) return;
  settledView = false;
  bets = {}; undoStack = [];
  document.querySelectorAll('.cell.hit').forEach((c) => c.classList.remove('hit'));
  clearLucky();
  setResult('Place your bets', null, 'Pick a chip, then tap the layout.');
}
function tableTotal(b = bets) { return Object.values(b).reduce((a, x) => a + x, 0); }

function addBet(key, amount) {
  if (spinning) return;
  clearResultView();
  const cur = bets[key] || 0;
  const room = Math.min(SPOT_MAX - cur, TABLE_MAX - tableTotal(), wallet.balance - tableTotal());
  if (room <= 0) {
    toast(wallet.balance - tableTotal() <= 0 ? 'Not enough chips for that bet.' : cur >= SPOT_MAX ? 'That spot is at its 5,000 limit.' : 'The table limit is 50,000 per spin.');
    return;
  }
  snapshot();
  bets[key] = cur + Math.min(amount, room);
  if (Math.min(amount, room) < amount) toast('Bet trimmed to fit the limit.');
  drawChips();
}
function removeBet(key) {
  if (spinning || !bets[key]) return;
  clearResultView();
  snapshot();
  bets[key] -= Math.min(bets[key], chip);
  if (!bets[key]) delete bets[key];
  drawChips();
}

layout.addEventListener('click', (e) => { const t = e.target.closest('[data-bet]'); if (t) addBet(t.dataset.bet, chip); });
layout.addEventListener('contextmenu', (e) => { const t = e.target.closest('[data-bet]'); if (t) { e.preventDefault(); removeBet(t.dataset.bet); } });
// show what a spot covers
layout.addEventListener('pointerover', (e) => {
  const t = e.target.closest('[data-bet]'); if (!t) return;
  const c = covers(t.dataset.bet) || [];
  c.forEach((n) => cells.get(n)?.classList.add('cover'));
});
layout.addEventListener('pointerout', () => document.querySelectorAll('.cell.cover').forEach((c) => c.classList.remove('cover')));
// keyboard focus shows coverage too
layout.addEventListener('focusin', (e) => { const t = e.target.closest('[data-bet]'); if (t) (covers(t.dataset.bet) || []).forEach((n) => cells.get(n)?.classList.add('cover')); });
layout.addEventListener('focusout', () => document.querySelectorAll('.cell.cover').forEach((c) => c.classList.remove('cover')));

// ---------- chip rack ----------
const rack = $('chips');
CHIPS.forEach((d) => {
  const b = el('button', { type: 'button', class: 'chip pick', 'data-d': d, role: 'radio', 'aria-checked': d === chip ? 'true' : 'false', 'aria-label': d + ' chip' }, short(d));
  b.addEventListener('click', () => { chip = d; rack.querySelectorAll('.pick').forEach((x) => x.setAttribute('aria-checked', x === b ? 'true' : 'false')); });
  rack.append(b);
});

$('undo').addEventListener('click', () => { if (undoStack.length) { bets = undoStack.pop(); drawChips(); } });
$('clear').addEventListener('click', () => { clearResultView(); if (tableTotal()) { snapshot(); bets = {}; drawChips(); } });
$('rebet').addEventListener('click', () => {
  clearResultView();
  if (!lastBets) return;
  if (tableTotal(lastBets) > wallet.balance) { toast('Not enough chips to repeat that bet.'); return; }
  snapshot(); bets = { ...lastBets }; drawChips();
});
$('double').addEventListener('click', () => {
  clearResultView();
  const next = Object.fromEntries(Object.entries(bets).map(([k, v]) => [k, v * 2]));
  const err = validate(next);
  if (err) { toast(err); return; }
  if (tableTotal(next) > wallet.balance) { toast('Not enough chips to double.'); return; }
  snapshot(); bets = next; drawChips();
});

// ---------- result panel ----------
function setResult(kicker, n, line, tone = '') {
  $('result-kicker').textContent = kicker;
  const num = $('result-num');
  num.textContent = n == null ? '\u00a0' : name(n);
  num.dataset.color = n == null ? 'none' : color(n);
  num.classList.remove('pop'); void num.offsetWidth; if (n != null) num.classList.add('pop');
  $('result-line').textContent = line;
  $('result').dataset.tone = tone;
}
function drawHistory() {
  const ol = $('hist'); ol.replaceChildren();
  history.slice(0, 18).forEach((n, i) => ol.append(el('li', { class: color(n) + (i === 0 ? ' latest' : ''), 'aria-label': `${name(n)} ${color(n)}` }, name(n))));
  const last = history.slice(0, 50);
  const dl = $('split'); dl.replaceChildren();
  if (!last.length) return;
  const cnt = { red: 0, black: 0, green: 0 }; last.forEach((n) => cnt[color(n)]++);
  for (const k of ['red', 'black', 'green']) dl.append(el('div', { class: k }, el('dt', {}, k === 'green' ? 'Zero' : k[0].toUpperCase() + k.slice(1)), el('dd', {}, Math.round(cnt[k] / last.length * 100) + '%')));
  dl.append(el('div', { class: 'of' }, el('dt', {}, 'of last'), el('dd', {}, String(last.length))));
}

// ---------- spin ----------
// A second click on Spin (a double-click) skips straight to the number.
function skipSpin() {
  if (!spinAnim) return;
  spinAnim.plan.clacks.forEach((c) => { c.done = true; });
  spinAnim.t0 = performance.now() - spinAnim.plan.total * 1000;
}
$('spin').addEventListener('click', async () => {
  if (spinning) { skipSpin(); return; }
  if (settledView) return;
  const total = tableTotal();
  const err = validate(bets);
  if (!total) return;
  if (err) { toast(err); return; }
  if (!wallet.wager(GAME, total, `Spin · ${Object.keys(bets).length} bet${Object.keys(bets).length > 1 ? 's' : ''}`)) { toast('Not enough chips for these bets.'); return; }
  spinning = true; drawChips();
  unlock();   // sound may only start from a tap, so wake it up now
  document.body.classList.add('is-spinning');
  const n = spin();
  const boost = drawBoost();   // drawn with the result, after bets are locked in
  const placed = { ...bets };
  persist({ pending: { bets: placed, n, boost } });
  setResult('No more bets', null, 'The ball is in play.');
  const landed = throwBall(n);
  $('spin').textContent = 'Skip';
  let luckyShown = false;
  const luckyTimer = boost.numbers.length ? setTimeout(() => { luckyShown = true; showLucky(boost); }, 1100) : 0;
  await landed;
  $('spin').textContent = 'Spin';
  if (boost.numbers.length && !luckyShown) { clearTimeout(luckyTimer); showLucky(boost); }
  const r = settle(placed, n, boost);
  const net = wallet.settle(GAME, r.returned, r.staked, `Ball landed on ${name(n)}`);
  history.unshift(n); history = history.slice(0, 60);
  lastBets = placed;
  persist();
  spinning = false; settledView = true;
  document.body.classList.remove('is-spinning');
  cells.get(n)?.classList.add('hit');
  callNumber(n);
  drawChips(r.winners);
  drawHistory();
  const called = `${name(n)} ${color(n)}`;
  if (r.returned > 0) {
    const best = r.winners.map((k) => `${label(k)} pays ${oddsOn(k, boost)} to 1`).slice(0, 3).join(' · ');
    const luckyHit = r.winners.some((k) => oddsOn(k, boost) >= 90);
    setResult(luckyHit ? `Lucky hit! You win ${fmt(net)}` : net > 0 ? `You win ${fmt(net)}` : net === 0 ? 'Even' : `Back ${fmt(r.returned)} of ${fmt(r.staked)}`, n, `${called}. ${best}.`, net > 0 ? 'win' : '');
  } else {
    setResult(`${fmt(r.staked)} to the house`, n, `${called}. No winning bets this time.`, 'loss');
  }
  // the long shots: anything paying more than 5 to 1
  const shots = r.winners.map((k) => ({ k, odds: oddsOn(k, boost) })).filter((w) => w.odds > CELEBRATE_ABOVE).sort((a, b) => b.odds - a.odds);
  if (shots.length) {
    const top = shots[0];
    const level = top.odds >= 90 ? 3 : top.odds >= 17 ? 2 : 1;
    const hit = placed[top.k] * (top.odds + 1);
    celebrate({ level, amount: net > 0 ? net : hit, detail: `${label(top.k)} pays ${top.odds} to 1`, fmt });
  }
  if (wallet.canRefill()) toast('Running low? The cage on the casino floor will top you up.');
});

// keyboard: space spins, Z undoes
document.addEventListener('keydown', (e) => {
  if (e.target.closest('input, textarea, select')) return;
  if (e.key === ' ' && !e.target.closest('button')) { e.preventDefault(); $('spin').click(); }
  if ((e.key === 'z' || e.key === 'Z') && (e.metaKey || e.ctrlKey)) { e.preventDefault(); $('undo').click(); }
});

new ResizeObserver(() => layout.classList.toggle('narrow', layout.clientWidth < 480)).observe(layout);
buildLayout();
drawHistory();
if (history.length) { ballShown = true; ballRel = WHEEL.indexOf(history[0]) * A; ballR = 120; callNumber(history[0]); }
