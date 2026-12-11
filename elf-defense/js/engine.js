// ELF DEFENSE game engine: simulation only (no DOM, no drawing).
// Runs in a fixed 1/60 s step so the game plays the same on every device.
import { dsin, dcos, datan2, dhypot } from './dmath.js';
import { ENEMIES, TOWERS, ECONOMY, RULES, JACK, WORLD } from './config.js';
import { pointAt, nearestOnPath, placementBlocked, PATH_LENGTH, setMap } from './map.js';
import { getRound, rbe, roundScale } from './rounds.js';
import { baseStats, upgradeState, sellValue } from './towers.js';

export const STEP = 1 / 60;
// Bump when a change could make the same moves play out differently (leaderboard checks).
export const ENGINE_VERSION = 7;
// Every verified round gets its own random seed, made from the run's seed.
export function roundSeed(seed, round) {
  let h = (seed ^ Math.imul(round + 1, 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}
const RBE = {}; for (const k in ENEMIES) RBE[k] = rbe(k);

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// --- Spatial grid for fast collision checks -----------------------------------
const CELL = 80;
const GW = Math.ceil((WORLD.W + 200) / CELL), GH = Math.ceil((WORLD.H + 200) / CELL);
class Grid {
  constructor() { this.cells = Array.from({ length: GW * GH }, () => []); this.used = []; }
  clear() { for (const i of this.used) this.cells[i].length = 0; this.used.length = 0; }
  key(x, y) {
    const cx = Math.max(0, Math.min(GW - 1, Math.floor((x + 100) / CELL)));
    const cy = Math.max(0, Math.min(GH - 1, Math.floor((y + 100) / CELL)));
    return cy * GW + cx;
  }
  add(e) { const k = this.key(e.x, e.y); const c = this.cells[k]; if (!c.length) this.used.push(k); c.push(e); }
  query(x, y, r, out) {
    out.length = 0;
    const x0 = Math.max(0, Math.floor((x - r + 100) / CELL)), x1 = Math.min(GW - 1, Math.floor((x + r + 100) / CELL));
    const y0 = Math.max(0, Math.floor((y - r + 100) / CELL)), y1 = Math.min(GH - 1, Math.floor((y + r + 100) / CELL));
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
      const c = this.cells[cy * GW + cx];
      for (let i = 0; i < c.length; i++) out.push(c[i]);
    }
    return out;
  }
}

export class Game {
  constructor(opts = {}) {
    this.mode = opts.mode || 'campaign';
    this.snowbox = this.mode === 'snowbox';
    this.rng = mulberry32(opts.seed ?? (Date.now() & 0xffffffff));
    this.fxOn = opts.fx !== false;
    this.mapId = setMap(opts.map || 'village').id;
    this.listeners = {};
    this.reset();
  }

  reset() {
    this.money = this.snowbox ? Infinity : ECONOMY.startMoney;
    this.lives = this.snowbox ? Infinity : ECONOMY.startLives;
    this.round = 0;          // last round started
    this.phase = 'build';    // build | wave | over
    this.time = 0;
    this.towers = []; this.enemies = []; this.projectiles = []; this.soldiers = []; this.traps = [];
    this.fx = []; this.spawnQueue = []; this.waveTime = 0;
    this.nextId = 1; this.towersDirty = true;
    this.stats = { pops: 0, bossKills: 0, leaks: 0, cashEarned: 0 };
    this.won = false; this.endless = false;
    this.ticks = 0; this.vlog = [];
    this.grid = new Grid(); this._q = [];
    this.jack = null;
  }

  on(ev, fn) { (this.listeners[ev] ||= []).push(fn); }
  // Leaderboard runs record every move so the server can replay the round exactly.
  logMove(m) { if (this.verified) { m.n = this.phase === 'wave' ? this.ticks : -1; this.vlog.push(m); } }
  flushMoves(over) {
    if (!this.verified) return;
    const actions = this.vlog; this.vlog = [];
    this.emit('verifyRound', { round: this.round, actions, over: !!over });
  }
  emit(ev, data) { const l = this.listeners[ev]; if (l) for (const f of l) f(data); }
  addFx(f) { if (this.fxOn && this.fx.length < 600) { f.t = 0; this.fx.push(f); } }

  // ------------------------------------------------------------------ money
  canAfford(c) { return this.money >= c; }
  spend(c) { if (!this.snowbox) this.money -= c; this.emit('money', this.money); }
  earn(c, x, y) {
    if (this.snowbox || c <= 0) return;
    this.money += c; this.stats.cashEarned += c;
    this.emit('money', this.money);
  }

  // ------------------------------------------------------------------ towers
  isUnlocked(type) { return this.snowbox || TOWERS[type].unlock <= Math.max(1, this.round + 1); }

  placeReason(type, x, y) {
    const def = TOWERS[type];
    if (!def) return 'unknown';
    if (!this.isUnlocked(type)) return 'locked';
    if (!this.canAfford(def.cost)) return 'money';
    return placementBlocked(x, y, def.r, this.towers);
  }

  place(type, x, y) {
    const why = this.placeReason(type, x, y);
    if (why) return { ok: false, reason: why };
    const def = TOWERS[type];
    this.spend(def.cost);
    const t = {
      id: this.nextId++, type, x, y, r: def.r, tiers: [0, 0, 0], spent: def.cost,
      target: def.base.target || 'first', cd: 0, angle: -Math.PI / 2, frozenT: 0, kills: 0,
      timers: {}, spin: 0, fireT: 0, built: this.time,
    };
    this.towers.push(t);
    this.towersDirty = true;
    this.logMove({ a: 'p', t: type, x, y });
    this.emit('place', t);
    return { ok: true, tower: t };
  }

  upgradeInfo(t, path) {
    const st = upgradeState(t.type, t.tiers, path);
    if (st.ok && !this.canAfford(st.cost)) return { ...st, ok: false, reason: 'money' };
    return st;
  }

  upgrade(t, path) {
    const st = this.upgradeInfo(t, path);
    if (!st.ok) return st;
    this.logMove({ a: 'u', i: this.towers.indexOf(t), p: path });
    this.spend(st.cost);
    t.spent += st.cost;
    t.tiers[path]++;
    t.flash = 0.6;
    this.towersDirty = true;
    this.emit('upgrade', { tower: t, path });
    return st;
  }

  sell(t) {
    const i = this.towers.indexOf(t);
    if (i < 0) return 0;
    const v = sellValue(t);
    this.logMove({ a: 's', i });
    this.towers.splice(i, 1);
    if (!this.snowbox) { this.money += v; this.emit('money', this.money); }
    this.traps = this.traps.filter((tr) => tr.owner !== t.id);
    this.towersDirty = true;
    this.emit('sell', { tower: t, value: v });
    return v;
  }

  setTargeting(t, mode) {
    if (t.target === mode) return;
    const i = this.towers.indexOf(t); if (i < 0) return;
    t.target = mode; this.logMove({ a: 't', i, m: mode });
  }

  // Recompute every tower's stats, including buffs from support towers.
  recalcTowers() {
    for (const t of this.towers) t.own = baseStats(t.type, t.tiers);
    for (const t of this.towers) {
      const s = { ...t.own };
      let cdMul = 1, rangeAdd = 0, dmgAdd = 0, pierceAdd = 0, camo = false;
      for (const o of this.towers) {
        const b = o.own.buff;
        if (!b || o === t) continue;
        if (b.elvesOnly && !TOWERS[t.type].elf) continue;
        if (dhypot(o.x - t.x, o.y - t.y) > b.r) continue;
        if (b.cdMul) cdMul = Math.min(cdMul, b.cdMul);
        if (b.rangeAdd) rangeAdd = Math.max(rangeAdd, b.rangeAdd);
        if (b.dmgAdd) dmgAdd = Math.max(dmgAdd, b.dmgAdd);
        if (b.pierceAdd) pierceAdd = Math.max(pierceAdd, b.pierceAdd);
        if (b.camo) camo = true;
      }
      if (s.attacks) {
        s.cd *= cdMul; s.range += rangeAdd;
        if (s.dmg > 0) s.dmg += dmgAdd;
        s.pierce += pierceAdd;
      }
      if (camo) s.camo = true;
      s.buffed = cdMul < 1 || rangeAdd || dmgAdd || pierceAdd || camo;
      t.s = s;
    }
    this.towersDirty = false;
  }

  // ------------------------------------------------------------------ rounds
  startRound() {
    if (this.phase === 'over') return false;
    if (this.phase === 'wave' && !this.snowbox) return false;
    if (this.verified) {
      // Start every verified round from a clean copy of the board with a known seed,
      // exactly like the leaderboard server does.
      const vlog = this.vlog;
      this.load(this.toSave());
      this.vlog = vlog;
      this.rng = mulberry32(roundSeed(this.verified.seed, this.round + 1));
    }
    this.ticks = 0;
    this.round++;
    this.queueRound(this.round);
    this.phase = 'wave';
    this.emit('roundStart', this.round);
    return true;
  }

  queueRound(r, mods = {}) {
    const def = getRound(r);
    const hp = def.hp * (mods.hp || 1), speed = def.speed * (mods.speed || 1);
    const base = this.waveTime;
    for (const g of def.groups) {
      for (let i = 0; i < g.count; i++) {
        this.spawnQueue.push({ t: base + g.start + i * g.gap, type: g.type, hp, speed });
      }
    }
    this.spawnQueue.sort((a, b) => a.t - b.t);
  }

  // Snowbox: send any snowballs right now.
  spawnCustom(type, count, gap = 0.5, hpMul = 1, speedMul = 1) {
    const base = this.waveTime;
    for (let i = 0; i < count; i++) this.spawnQueue.push({ t: base + i * gap, type, hp: hpMul, speed: speedMul });
    this.spawnQueue.sort((a, b) => a.t - b.t);
    this.phase = 'wave';
  }

  endRound() {
    this.phase = 'build';
    this.waveTime = 0;
    this.traps.length = 0; this.soldiers.length = 0;
    if (this.snowbox) { this.emit('roundEnd', { round: this.round, bonus: 0 }); return; }
    let bonus = ECONOMY.roundBonus(this.round);
    let regen = 0;
    for (const t of this.towers) {
      const s = t.s || baseStats(t.type, t.tiers);
      if (s.roundIncome) bonus += s.roundIncome;
      if (s.livesRegen) regen += s.livesRegen;
    }
    // Interest (best single bank only).
    let interest = 0;
    for (const t of this.towers) {
      const s = t.s; if (s && s.interest) interest = Math.max(interest, Math.min(s.interest.cap, Math.floor(this.money * s.interest.pct)));
    }
    bonus += interest;
    this.earn(bonus);
    if (regen) { this.lives += regen; this.emit('lives', this.lives); }
    const r = this.round;
    const justWon = r === RULES.campaignRounds && !this.won;
    if (justWon) { this.won = true; this.endless = true; }
    this.flushMoves(false);
    this.emit('roundEnd', { round: r, bonus });
    if (justWon) this.emit('victory', r);
  }

  // ------------------------------------------------------------------ enemies
  spawnEnemy(type, d, hpMul = 1, speedMul = 1, inherit) {
    const def = ENEMIES[type];
    const e = {
      id: this.nextId++, type, def, d, x: 0, y: 0, r: def.r,
      hp: def.hp * hpMul, maxHp: def.hp * hpMul, hpMul, speedMul,
      speed: def.speed * ECONOMY.speedUnit * speedMul,
      camo: !!def.camo, armored: !!def.armored, frozen: !!def.frozen, boss: !!def.boss,
      slowF: 1, slowT: 0, stunT: 0, burn: null, vuln: null, alive: true, hitFlash: 0, age: 0,
    };
    if (inherit) {
      e.slowF = inherit.slowF;
      e.slowT = inherit.slowT * 0.5;
      if (inherit.wrapUntil > inherit.age) e.wrapUntil = (inherit.wrapUntil - inherit.age) * 0.5;
    }
    const p = pointAt(d); e.x = p.x; e.y = p.y; e.a = p.a;
    this.enemies.push(e);
    if (def.jack) {
      this.jack = e; e.timers = { freeze: 3, summon: 5 };
      this.emit('boss', e);
    } else if (e.boss) this.emit('boss', e);
    return e;
  }

  strength(e) { return e.hp + (RBE[e.type] - e.def.hp) * e.hpMul; }

  leakCost(e) {
    if (e.def.jack) return Infinity;
    return Math.ceil(this.strength(e));
  }

  killEnemy(e, overflow, src) {
    if (!e.alive) return;
    e.alive = false;
    this.stats.pops++;
    if (src) src.kills = (src.kills || 0) + 1;
    const mult = ECONOMY.killMult(this.round);
    this.earn(e.def.reward * mult);
    if (e.boss) this.stats.bossKills++;
    this.emit('pop', e);
    this.addFx({ kind: 'pop', x: e.x, y: e.y, r: e.r, color: e.def.color, boss: e.boss, life: e.boss ? 1.2 : 0.45 });
    let first = true;
    let i = 0;
    for (const [ct, n] of e.def.children) {
      for (let k = 0; k < n; k++) {
        const c = this.spawnEnemy(ct, Math.max(-20, e.d - i * 7), e.hpMul, e.speedMul, e);
        i++;
        if (first && overflow > 0) { first = false; this.damage(c, overflow, src); }
      }
    }
    if (e.def.jack) {
      this.jack = null;
      this.emit('jackDefeated', e);
    }
  }

  damage(e, amt, src) {
    if (!e.alive || amt <= 0) return;
    e.hp -= amt;
    e.hitFlash = 0.08;
    if (e.hp <= 1e-6) this.killEnemy(e, -e.hp, src);
  }

  // A tower's projectile/effect hits an enemy.
  hit(e, s, src, opts = {}) {
    if (!e.alive) return false;
    const dtype = opts.dtype || s.dtype;
    let dmg = opts.dmg ?? s.dmg;
    let resist = 1;
    if (e.armored && dtype === 'sharp' && !s.armorPierce) {
      // Ice armor: sharp attacks only chip it.
      resist = ECONOMY.armorResist;
      if (this.fxOn && Math.random() < 0.25) this.addFx({ kind: 'clink', x: e.x, y: e.y, life: 0.3 });
    }
    if (dmg > 0) {
      dmg *= resist;
      if (e.armored && s.armorBonus) dmg += s.armorBonus;
      if (e.boss && s.bossMul) dmg *= s.bossMul;
      if (e.frozen && dtype === 'blast' && !s.blastFull) dmg *= 0.5;
      if (s.crit && this.rng() < s.crit.ch) { dmg *= s.crit.mult; this.addFx({ kind: 'crit', x: e.x, y: e.y - e.r, life: 0.6 }); }
      if (e.vuln && e.vuln.t > 0) dmg += e.vuln.amt;
      if (s.execute && !e.boss) dmg = Math.max(dmg, e.hp);
    }
    if (!opts.noEffects) this.applyEffects(e, s);
    if (s.knock && !e.boss) e.d = Math.max(-10, e.d - s.knock);
    if (dmg > 0) this.damage(e, dmg, src);
    return true;
  }

  applySlow(e, factor, duration, wrapper) {
    if (factor <= e.slowF || e.slowT <= 0) e.slowF = factor;
    e.slowT = Math.max(e.slowT, duration);
    // Visual only. Frost and icing can outlast the wrapping paper.
    if (wrapper) e.wrapUntil = Math.max(e.wrapUntil || 0, e.age + duration);
  }

  applyEffects(e, s) {
    if (!e.alive) return;
    const immuneCold = e.frozen && !s.wrapper;
    if (s.slow && !immuneCold) {
      let f = s.slow.f;
      if (e.boss) f = s.slowBoss ? Math.max(f, 0.5) : 1;
      if (f < 1) this.applySlow(e, f, s.slow.dur, s.wrapper);
    }
    if (s.stun && !e.boss && !immuneCold) e.stunT = Math.max(e.stunT, s.stun);
    if (s.burn) {
      if (!e.burn || e.burn.dps <= s.burn.dps) e.burn = { dps: s.burn.dps, t: s.burn.dur, tick: 0 };
      else e.burn.t = Math.max(e.burn.t, s.burn.dur);
    }
    if (s.vuln) e.vuln = { amt: s.vuln, t: (s.slow?.dur || 3) };
  }

  // Area damage around a point.
  blast(x, y, r, dmg, cap, s, src, dtype = 'blast', effects = true) {
    const list = this.grid.query(x, y, r + 30, []);
    let n = 0;
    for (const e of list) {
      if (!e.alive) continue;
      if (dhypot(e.x - x, e.y - y) > r + e.r) continue;
      this.hit(e, s, src, { dmg, dtype, noEffects: !effects });
      if (++n >= cap) break;
    }
    this.addFx({ kind: 'boom', x, y, r, dtype, life: 0.35 });
    return n;
  }

  splashEffects(x, y, r, s, except) {
    const list = this.grid.query(x, y, r + 30, []);
    let n = 0;
    for (const e of list) {
      if (e === except || !e.alive) continue;
      if (dhypot(e.x - x, e.y - y) > r + e.r) continue;
      this.applyEffects(e, s);
      if (++n >= 12) break;
    }
    this.addFx({ kind: 'splash', x, y, r, life: 0.3, color: s.wrapper ? '#e53950' : '#c98a4b' });
  }

  // ------------------------------------------------------------------ targeting
  canSee(t, e) { return !e.camo || t.s.camo; }

  findTarget(t, range = t.s.range, mode = t.target, exclude) {
    const s = t.s;
    let best = null, bestV = -Infinity;
    const list = range > 1500 ? this.enemies : this.grid.query(t.x, t.y, range + 50, this._q);
    for (const e of list) {
      if (!e.alive || e === exclude || e.d < 0) continue;
      if (e.camo && !s.camo) continue;
      const dist = dhypot(e.x - t.x, e.y - t.y);
      if (dist > range + e.r) continue;
      let v;
      switch (mode) {
        case 'last': v = -e.d; break;
        case 'strong': v = this.strength(e) * 1000 + e.d; break;
        case 'close': v = -dist; break;
        default: v = e.d;
      }
      if (v > bestV) { bestV = v; best = e; }
    }
    return best;
  }

  enemiesInRange(x, y, r, needCamo, out = []) {
    out.length = 0;
    for (const e of this.grid.query(x, y, r + 50, [])) {
      if (!e.alive || e.d < 0) continue;
      if (e.camo && !needCamo) continue;
      if (dhypot(e.x - x, e.y - y) <= r + e.r) out.push(e);
    }
    return out;
  }

  // ------------------------------------------------------------------ firing
  fire(t, target) {
    const s = t.s;
    const a = datan2(target.y - t.y, target.x - t.x);
    t.angle = a; t.fireT = 0.12; t.aimed = true;
    const volleys = 1 + (s.summons || 0);
    if (s.kind === 'hitscan') {
      for (let k = 0; k < (s.shots || 1); k++) {
        let tg = target;
        if (k > 0 && !tg.alive) tg = this.findTarget(t);
        if (!tg) break;
        this.addFx({ kind: 'tracer', x1: t.x, y1: t.y, x2: tg.x, y2: tg.y, life: 0.12 });
        const bx = tg.x, by = tg.y;
        this.hit(tg, s, t);
        if (s.blastOnHit) this.blast(bx, by, s.blastOnHit.r, s.blastOnHit.dmg, s.blastOnHit.cap || 8, s, t, 'blast');
      }
      this.emit('shoot', t);
      return;
    }
    if (s.kind === 'radial') {
      if (s.ring) {
        const list = this.enemiesInRange(t.x, t.y, s.range, true, []);
        for (const e of list) this.hit(e, s, t, { dtype: 'heat' });
        this.addFx({ kind: 'ring', x: t.x, y: t.y, r: s.range, life: 0.35, big: !!s.bossMul });
      } else {
        t.spin += Math.PI / s.count;
        for (let i = 0; i < s.count; i++) {
          const ang = t.spin + (i / s.count) * Math.PI * 2;
          this.launch(t, s, t.x, t.y, ang, null, s.range + 10);
        }
      }
      this.emit('shoot', t);
      return;
    }
    for (let vol = 0; vol < volleys; vol++) {
      let ox = t.x, oy = t.y;
      if (vol > 0) { const oa = (vol / volleys) * Math.PI * 2 + this.time; ox += dcos(oa) * 34; oy += dsin(oa) * 34; }
      // Aim where the snowball will be when the projectile arrives.
      let px = target.x, py = target.y;
      if (s.kind !== 'lob') {
        const v = target.stunT > 0 ? 0 : target.speed * (target.slowT > 0 ? target.slowF : 1);
        let tt = dhypot(px - ox, py - oy) / s.speed;
        for (let k = 0; k < 2; k++) {
          const p = pointAt(target.d + v * tt);
          px = p.x; py = p.y; tt = dhypot(px - ox, py - oy) / s.speed;
        }
      }
      let aa = datan2(py - oy, px - ox);
      // Piercing shots aim down the line that crosses the most snowballs.
      if (s.kind === 'proj' && s.pierce >= 6 && !s.homing && t.target !== 'strong') aa = this.bestLine(t, s, ox, oy, aa);
      if (vol === 0) t.angle = aa;
      if (s.kind === 'lob') {
        for (let i = 0; i < s.count; i++) {
          const jitter = s.count > 1 ? (i - (s.count - 1) / 2) * 26 : 0;
          // Lead the target a little.
          const lead = dhypot(target.x - ox, target.y - oy) / s.speed;
          const p = pointAt(target.d + target.speed * target.slowF * lead * 0.9);
          this.projectiles.push({
            kind: 'lob', x: ox, y: oy, sx: ox, sy: oy, tx: p.x + jitter * dcos(aa + 1.57), ty: p.y + jitter * dsin(aa + 1.57),
            speed: s.speed, s, src: t, sprite: s.proj, prog: 0, spin: 0,
          });
        }
      } else {
        for (let i = 0; i < s.count; i++) {
          const ang = aa + (i - (s.count - 1) / 2) * (s.spread || 0.15);
          this.launch(t, s, ox, oy, ang, s.homing ? target : null, s.range * 1.25 + 40);
        }
      }
    }
    this.emit('shoot', t);
  }

  bestLine(t, s, ox, oy, fallback) {
    const list = this.enemiesInRange(ox, oy, s.range, s.camo, []);
    if (list.length < 3) return fallback;
    const reach = s.range * 1.25 + 40;
    let best = fallback, bestN = -1;
    const cands = list.length > 14 ? list.sort((a, b) => b.d - a.d).slice(0, 14) : list;
    const score = (a) => {
      const dx = dcos(a), dy = dsin(a);
      let n = 0;
      for (const e of list) {
        const rx = e.x - ox, ry = e.y - oy;
        const along = rx * dx + ry * dy;
        if (along < 0 || along > reach) continue;
        if (Math.abs(rx * dy - ry * dx) <= e.r + 8) n++;
      }
      return n;
    };
    bestN = score(fallback);
    for (const e of cands) {
      const a = datan2(e.y - oy, e.x - ox);
      const n = score(a);
      if (n > bestN + 1) { bestN = n; best = a; }
    }
    return best;
  }

  launch(t, s, x, y, ang, homingTarget, life) {
    const big = s.proj === 'bigdart' || s.proj === 'spear' ? 10 : s.proj === 'punch' || s.proj === 'star' || s.proj === 'cane' ? 9 : 6;
    this.projectiles.push({
      kind: 'proj', x, y, vx: dcos(ang), vy: dsin(ang), speed: s.speed, life,
      pierce: s.pierce, hit: new Set(), s, src: t, sprite: s.proj, r: big,
      homing: homingTarget, bounce: s.bounce || 0, angle: ang, spin: 0,
    });
  }

  spawnFrags(p) {
    const f = p.s.frags; if (!f) return;
    const fs = { ...p.s, dmg: f.dmg, pierce: f.pierce, slow: null, stun: 0, burn: null, frags: null, blastOnHit: null, bounce: 0, homing: false, knock: 0, proj: 'shard', speed: 620 };
    for (let i = 0; i < f.n; i++) {
      const a = (i / f.n) * Math.PI * 2 + this.rng() * 0.3;
      this.launch(p.src, fs, p.x, p.y, a, null, 140);
    }
  }

  // ------------------------------------------------------------------ update
  step(dt = STEP) {
    if (this.phase === 'over') return;
    if (this.phase === 'wave') this.ticks++;
    if (this.towersDirty) this.recalcTowers();
    this.time += dt;
    if (this.phase === 'wave') this.waveTime += dt;

    // Spawns.
    while (this.spawnQueue.length && this.spawnQueue[0].t <= this.waveTime) {
      const q = this.spawnQueue.shift();
      this.spawnEnemy(q.type, -12, q.hp, q.speed);
    }

    // Grid.
    this.grid.clear();
    for (const e of this.enemies) if (e.alive) this.grid.add(e);

    this.updateEnemies(dt);
    this.updateTowers(dt);
    this.updateProjectiles(dt);
    this.updateSoldiers(dt);
    this.updateTraps();

    // Cleanup.
    if (this.enemies.some((e) => !e.alive)) this.enemies = this.enemies.filter((e) => e.alive);
    if (this.fxOn) {
      for (const f of this.fx) f.t += dt;
      if (this.fx.length && this.fx[0].t > 3) this.fx = this.fx.filter((f) => f.t < f.life);
      else if (this.fx.length > 200) this.fx = this.fx.filter((f) => f.t < f.life);
    }

    if (this.phase === 'wave' && !this.spawnQueue.length && !this.enemies.length) this.endRound();
  }

  updateEnemies(dt) {
    const tmp = {};
    for (const e of this.enemies) {
      if (!e.alive) continue;
      e.age += dt;
      if (e.hitFlash > 0) e.hitFlash -= dt;
      if (e.burn) {
        e.burn.t -= dt; e.burn.tick += dt;
        if (e.burn.tick >= 0.25) { this.damage(e, e.burn.dps * e.burn.tick, null); e.burn.tick = 0; }
        if (e.burn.t <= 0) e.burn = null;
        if (!e.alive) continue;
      }
      if (e.vuln) { e.vuln.t -= dt; if (e.vuln.t <= 0) e.vuln = null; }
      if (e.def.jack) this.updateJack(e, dt);
      let sp = e.speed;
      if (e.slowT > 0) { e.slowT -= dt; sp *= e.slowF; } else e.slowF = 1;
      if (e.stunT > 0) { e.stunT -= dt; sp = 0; }
      e.d += sp * dt;
      pointAt(e.d, tmp); e.x = tmp.x; e.y = tmp.y; e.a = tmp.a;
      if (e.d >= PATH_LENGTH) {
        e.alive = false;
        const cost = this.leakCost(e);
        this.stats.leaks++;
        this.emit('leak', { enemy: e, cost });
        if (!this.snowbox) {
          this.lives = Math.max(0, this.lives - cost);
          this.emit('lives', this.lives);
          if (this.lives <= 0) { this.phase = 'over'; this.flushMoves(true); this.emit('gameOver', this.round); return; }
        }
        if (e.def.jack) this.jack = null;
      }
    }
  }

  updateJack(e, dt) {
    const tm = e.timers;
    tm.freeze -= dt; tm.summon -= dt;
    if (!e.enraged && e.hp < e.maxHp * JACK.enrageAt) {
      e.enraged = true; e.speed *= JACK.enrageSpeed;
      this.emit('jackEnrage', e);
      this.addFx({ kind: 'ring', x: e.x, y: e.y, r: 200, life: 0.8, ice: true });
    }
    if (tm.freeze <= 0) {
      tm.freeze = JACK.freezeEvery;
      for (const t of this.towers) {
        if (t.s?.aura?.melt) continue; // heat auras resist the freeze
        if (dhypot(t.x - e.x, t.y - e.y) < JACK.freezeRange) t.frozenT = JACK.freezeTime;
      }
      this.addFx({ kind: 'ring', x: e.x, y: e.y, r: JACK.freezeRange, life: 0.9, ice: true });
      this.emit('jackFreeze', e);
    }
    if (tm.summon <= 0) {
      tm.summon = JACK.summonEvery;
      for (let i = 0; i < JACK.summonCount; i++) this.spawnEnemy(JACK.summonType, Math.max(0, e.d - 30 - i * 14), e.hpMul * 0.5, 1);
    }
  }

  updateTowers(dt) {
    const wave = this.phase === 'wave';
    for (const t of this.towers) {
      const s = t.s;
      if (t.flash > 0) t.flash -= dt;
      if (t.fireT > 0) t.fireT -= dt;
      if (t.frozenT > 0) { t.frozenT -= dt; continue; }
      const tm = t.timers;

      // Economy.
      if (wave && s.incomeTick) {
        tm.income = (tm.income || 0) + dt;
        if (tm.income >= s.incomeTick.every) {
          tm.income = 0; this.earn(s.incomeTick.amt);
          this.addFx({ kind: 'cash', x: t.x, y: t.y - 30, amt: s.incomeTick.amt, life: 1 });
        }
      }
      if (wave && s.present) {
        tm.present = (tm.present || 0) + dt;
        if (tm.present >= s.present.every) {
          tm.present = 0; this.earn(s.present.amt);
          this.addFx({ kind: 'gift', x: t.x + (this.rng() - 0.5) * 50, y: t.y - 10, amt: s.present.amt, life: 1.2 });
        }
      }
      if (!wave) continue;

      // Auras.
      if (s.aura) {
        tm.aura = (tm.aura || 0) + dt;
        if (tm.aura >= 0.25) {
          const list = this.enemiesInRange(t.x, t.y, s.range, true, []);
          for (const e of list) {
            if (s.aura.melt && !e.boss) { e.armored = false; e.frozen = false; }
            if (s.aura.slow && !(e.frozen && !s.wrapper)) {
              const f = e.boss ? (s.aura.bossSlow || 1) : s.aura.slow;
              if (f < 1) this.applySlow(e, f, 0.3, s.wrapper);
            }
            if (s.aura.dps) this.hit(e, s, t, { dmg: s.aura.dps * tm.aura, dtype: 'heat', noEffects: true });
          }
          tm.aura = 0;
        }
      }

      // Specials on timers.
      if (s.soldiers) {
        tm.sold = (tm.sold || 0) + dt;
        if (tm.sold >= s.soldiers.every) {
          tm.sold = 0;
          this.soldiers.push({ d: PATH_LENGTH - 10, hp: s.soldiers.hp, dmg: s.soldiers.dmg + (s.dmg - 1), s, src: t, cool: 0, big: s.soldiers.big, x: 0, y: 0 });
        }
      }
      if (s.trap) {
        tm.trap = (tm.trap || 0) + dt;
        if (tm.trap >= s.trap.cd && this.traps.filter((x) => x.owner === t.id).length < 4) {
          tm.trap = 0;
          const near = nearestOnPath(t.x, t.y);
          for (let k = 0; k < 12; k++) {
            const d = near.along + (this.rng() - 0.3) * s.range * 2;
            if (d < 30 || d > PATH_LENGTH - 30) continue;
            const p = pointAt(d);
            if (dhypot(p.x - t.x, p.y - t.y) <= s.range) { this.traps.push({ d, x: p.x, y: p.y, cap: s.trap.cap, owner: t.id, src: t }); break; }
          }
        }
      }
      if (s.frostBomb) {
        tm.fb = (tm.fb || 0) + dt;
        if (tm.fb >= s.frostBomb.cd) {
          const tg = this.findTarget(t, s.range, 'strong');
          if (tg) {
            tm.fb = 0;
            const fb = s.frostBomb;
            const bs = { dtype: 'cold', slow: { f: fb.slow, dur: fb.dur }, stun: fb.stun || 0, armorPierce: true };
            for (const e of this.enemiesInRange(tg.x, tg.y, fb.r, true, [])) {
              this.hit(e, bs, t, { dmg: fb.dmg });
              if (e.boss && fb.bossStun && e.alive) e.stunT = Math.max(e.stunT, fb.bossStun);
            }
            this.addFx({ kind: 'frost', x: tg.x, y: tg.y, r: fb.r, life: 0.5 });
          }
        }
      }
      if (s.shockwave) {
        tm.shock = (tm.shock || 0) + dt;
        if (tm.shock >= s.shockwave.cd) {
          const list = this.enemiesInRange(t.x, t.y, s.range * 0.85, true, []);
          if (list.length) {
            tm.shock = 0;
            const ss = { ...s, stun: s.shockwave.stun, slow: null, knock: 0, burn: null };
            for (const e of list) this.hit(e, ss, t, { dmg: s.shockwave.dmg, dtype: 'magic' });
            this.addFx({ kind: 'shock', x: t.x, y: t.y, r: s.range * 0.85, life: 0.6 });
            this.emit('shockwave', t);
          }
        }
      }
      if (s.storm) {
        tm.storm = (tm.storm || 0) + dt;
        if (tm.storm >= s.storm.cd) {
          const list = this.enemiesInRange(t.x, t.y, s.range * 1.6, s.camo, []);
          if (list.length) {
            tm.storm = 0;
            for (let k = 0; k < s.storm.n && list.length; k++) {
              const e = list.splice(Math.floor(this.rng() * list.length), 1)[0];
              this.addFx({ kind: 'bolt', x: e.x, y: e.y, life: 0.3 });
              this.hit(e, s, t, { dmg: s.storm.dmg, dtype: 'magic', noEffects: true });
            }
            this.emit('storm', t);
          }
        }
      }
      if (s.wind) {
        tm.wind = (tm.wind || 0) + dt;
        if (tm.wind >= s.wind.cd) {
          const list = this.enemiesInRange(t.x, t.y, s.range, true, []);
          if (list.length) {
            tm.wind = 0;
            for (const e of list) if (!e.boss) e.d = Math.max(-10, e.d - s.wind.dist);
            this.addFx({ kind: 'wind', x: t.x, y: t.y, r: s.range, life: 0.6 });
          }
        }
      }
      if (s.beam) {
        const tg = this.findTarget(t, s.range, 'strong');
        t.beam = tg ? { x: tg.x, y: tg.y } : null;
        if (tg) { t.aimed = true; t.angle = datan2(tg.y - t.y, tg.x - t.x); this.hit(tg, s, t, { dmg: s.beam.dps * dt, dtype: 'magic', noEffects: true }); }
      }

      // Main attack.
      if (!s.attacks) continue;
      t.cd -= dt;
      if (t.cd > 0) continue;
      const target = this.findTarget(t);
      if (!target) { t.cd = 0; continue; }
      t.cd += s.cd;
      if (t.cd < -s.cd) t.cd = 0;
      this.fire(t, target);
    }
  }

  updateProjectiles(dt) {
    const keep = [];
    const q = [];
    for (const p of this.projectiles) {
      if (p.kind === 'lob') {
        const total = dhypot(p.tx - p.sx, p.ty - p.sy) || 1;
        p.prog += (p.speed * dt) / total;
        p.x = p.sx + (p.tx - p.sx) * Math.min(1, p.prog);
        p.y = p.sy + (p.ty - p.sy) * Math.min(1, p.prog);
        p.h = dsin(Math.min(1, p.prog) * Math.PI) * Math.min(60, total * 0.3);
        p.spin += dt * 8;
        if (p.prog >= 1) {
          const s = p.s;
          this.blast(p.tx, p.ty, s.blastR, s.dmg, s.blastCap, s, p.src, 'blast', true);
          if (s.cluster) for (let i = 0; i < s.cluster.n; i++) {
            const a = this.rng() * Math.PI * 2, rr = 30 + this.rng() * 50;
            this.blast(p.tx + dcos(a) * rr, p.ty + dsin(a) * rr, s.cluster.r, s.cluster.dmg, 6, s, p.src, 'blast', false);
          }
          if (s.frags) this.spawnFrags(p);
          this.emit('boom', p);
        } else keep.push(p);
        continue;
      }
      // Straight / homing projectiles.
      if (p.homing && p.homing.alive) {
        const ta = datan2(p.homing.y - p.y, p.homing.x - p.x);
        let da = ta - p.angle;
        while (da > Math.PI) da -= Math.PI * 2;
        while (da < -Math.PI) da += Math.PI * 2;
        p.angle += Math.max(-10 * dt, Math.min(10 * dt, da));
        p.vx = dcos(p.angle); p.vy = dsin(p.angle);
      }
      const stepLen = p.speed * dt;
      // Sub-step fast projectiles so they don't skip past small snowballs.
      const n = Math.max(1, Math.ceil(stepLen / 14));
      let dead = false;
      for (let k = 0; k < n && !dead; k++) {
        p.x += p.vx * stepLen / n; p.y += p.vy * stepLen / n;
        const list = this.grid.query(p.x, p.y, p.r + 50, q);
        for (const e of list) {
          if (!e.alive || p.hit.has(e.id)) continue;
          if (Math.abs(e.x - p.x) > e.r + p.r || Math.abs(e.y - p.y) > e.r + p.r) continue;
          if (dhypot(e.x - p.x, e.y - p.y) > e.r + p.r) continue;
          p.hit.add(e.id);
          const s = p.s;
          const landed = this.hit(e, s, p.src);
          if (landed && s.blastOnHit) this.blast(p.x, p.y, s.blastOnHit.r, s.blastOnHit.dmg, s.blastOnHit.cap || 8, s, p.src, s.dtype === 'heat' ? 'heat' : 'blast', false);
          if (landed && s.splash) this.splashEffects(p.x, p.y, s.splash, s, e);
          p.pierce--;
          if (p.bounce > 0) {
            const nx = this.nearestUnhit(p, 150);
            if (nx) {
              p.bounce--; p.pierce = Math.max(p.pierce, 1);
              p.angle = datan2(nx.y - p.y, nx.x - p.x); p.vx = dcos(p.angle); p.vy = dsin(p.angle);
              p.homing = nx; p.life = Math.max(p.life, 200);
              break;
            }
          }
          if (p.pierce <= 0) { dead = true; break; }
        }
      }
      p.life -= stepLen;
      p.spin += dt * 14;
      if (p.life <= 0 || p.x < -80 || p.y < -80 || p.x > WORLD.W + 80 || p.y > WORLD.H + 80) dead = true;
      if (dead) { if (p.s.frags) this.spawnFrags(p); continue; }
      keep.push(p);
    }
    this.projectiles = keep;
  }

  nearestUnhit(p, r) {
    let best = null, bd = r;
    for (const e of this.grid.query(p.x, p.y, r, [])) {
      if (!e.alive || p.hit.has(e.id) || e.d < 0) continue;
      if (e.camo && !p.s.camo) continue;
      const d = dhypot(e.x - p.x, e.y - p.y);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  updateSoldiers(dt) {
    if (!this.soldiers.length) return;
    const tmp = {};
    for (const u of this.soldiers) {
      u.d -= (u.big ? 55 : 75) * dt;
      pointAt(u.d, tmp); u.x = tmp.x; u.y = tmp.y; u.a = tmp.a;
      u.cool -= dt;
      if (u.cool > 0) continue;
      for (const e of this.grid.query(u.x, u.y, 60, [])) {
        if (!e.alive || u.hp <= 0) continue;
        if (dhypot(e.x - u.x, e.y - u.y) > e.r + 14) continue;
        if (e.boss) { this.hit(e, u.s, u.src, { dmg: u.dmg * 5, dtype: 'sharp', noEffects: true }); u.hp -= 5; u.cool = 0.25; }
        else { this.hit(e, { ...u.s, armorPierce: true }, u.src, { dmg: u.dmg, noEffects: true }); u.hp -= 1; }
      }
    }
    this.soldiers = this.soldiers.filter((u) => u.hp > 0 && u.d > 0);
  }

  updateTraps() {
    if (!this.traps.length) return;
    for (const tr of this.traps) {
      for (const e of this.grid.query(tr.x, tr.y, 60, [])) {
        if (!e.alive || e.boss || tr.cap <= 0) continue;
        if (dhypot(e.x - tr.x, e.y - tr.y) > e.r + 12) continue;
        const cost = this.strength(e);
        tr.cap -= cost;
        // Swallow the whole snowball (all layers) and pay for it.
        e.alive = false;
        this.stats.pops++;
        this.earn(Math.round(cost * ECONOMY.killMult(this.round)));
        this.addFx({ kind: 'pop', x: e.x, y: e.y, r: e.r, color: '#c58b4a', life: 0.4 });
        this.emit('pop', e);
      }
    }
    this.traps = this.traps.filter((t) => t.cap > 0);
  }

  // ------------------------------------------------------------------ saving
  toSave() {
    return {
      v: 1, mode: this.mode, map: this.mapId, round: this.round, money: this.money, lives: this.lives,
      won: this.won, endless: this.endless, stats: this.stats,
      towers: this.towers.map((t) => ({ type: t.type, x: t.x, y: t.y, tiers: t.tiers.slice(), target: t.target, spent: t.spent, kills: t.kills || 0 })),
    };
  }

  load(save) {
    this.mapId = setMap(save.map || 'village').id;
    this.reset();
    this.round = save.round; this.money = save.money; this.lives = save.lives;
    this.won = !!save.won; this.endless = !!save.endless;
    this.stats = { ...this.stats, ...(save.stats || {}) };
    for (const d of save.towers) {
      const def = TOWERS[d.type];
      if (!def) continue;
      this.towers.push({
        id: this.nextId++, type: d.type, x: d.x, y: d.y, r: def.r, tiers: d.tiers.slice(), spent: d.spent,
        target: d.target, cd: 0, angle: -Math.PI / 2, frozenT: 0, kills: d.kills || 0, timers: {}, spin: 0, fireT: 0, built: 0,
      });
    }
    this.towersDirty = true;
  }

  // ------------------------------------------------------------------ helpers
  bossOnField() {
    let b = null;
    for (const e of this.enemies) if (e.alive && e.boss && (!b || e.def.hp > b.def.hp || (e.def.hp === b.def.hp && e.d > b.d))) b = e;
    return b;
  }
}

export { RBE, roundScale };
