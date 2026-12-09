// A headless "player" used to test balance: places and upgrades towers the way a
// sensible player would, then plays rounds at full simulation speed.
import { Game, STEP } from '../js/engine.js';
import { TOWERS, ENEMIES } from '../js/config.js';
import { getRound } from '../js/rounds.js';
import { WORLD } from '../js/config.js';
import { pointAt, PATH_LENGTH, placementBlocked } from '../js/map.js';

// Score every buildable spot by how much path it covers.
export function rankSpots(range = 150, r = 26) {
  const samples = [];
  for (let d = 0; d < PATH_LENGTH; d += 20) samples.push(pointAt(d));
  const spots = [];
  for (let x = 40; x < WORLD.W - 40; x += 20) {
    for (let y = 40; y < WORLD.H - 40; y += 20) {
      if (placementBlocked(x, y, r, [])) continue;
      let cover = 0, early = 0;
      for (let i = 0; i < samples.length; i++) {
        const s = samples[i];
        if (Math.hypot(s.x - x, s.y - y) <= range) { cover++; early += i; }
      }
      if (cover) spots.push({ x, y, cover, avgIdx: early / cover });
    }
  }
  spots.sort((a, b) => b.cover - a.cover);
  return spots;
}

// The bot's build order. [action, ...args]; 'p' = place, 'u' = upgrade
// (index of the tower of that type, path).
export const PLAN = [
  // Early: darts that throw fast.
  ['p', 'dart'], ['p', 'dart'], ['p', 'dart'],
  ['u', 'dart', 0, 1], ['u', 'dart', 1, 1], ['u', 'dart', 0, 1], ['u', 'dart', 1, 1],
  ['p', 'dart'], ['u', 'dart', 3, 2], ['u', 'dart', 3, 2],
  ['p', 'present'], ['u', 'present', 0, 0], ['u', 'dart', 2, 1], ['u', 'dart', 2, 1],
  // Armor answer: melter with a melting aura.
  ['p', 'melter'], ['u', 'melter', 0, 2], ['u', 'melter', 0, 2], ['u', 'melter', 0, 2], ['u', 'melter', 0, 1],
  ['u', 'present', 0, 0], ['u', 'dart', 0, 0], ['u', 'dart', 1, 0],
  ['p', 'ninja'], ['u', 'ninja', 0, 0], ['u', 'ninja', 0, 0], ['u', 'ninja', 0, 0],
  ['p', 'workshop'], ['u', 'workshop', 0, 1], ['u', 'workshop', 0, 1],
  ['p', 'sniper'], ['u', 'sniper', 0, 2], ['u', 'sniper', 0, 1], ['u', 'sniper', 0, 1],
  ['u', 'dart', 3, 2], ['u', 'present', 0, 0], ['u', 'dart', 0, 0], ['u', 'dart', 1, 0],
  ['u', 'sniper', 0, 2], ['u', 'ninja', 0, 1], ['u', 'ninja', 0, 1],
  ['u', 'workshop', 0, 1], ['p', 'ninja'], ['u', 'ninja', 1, 1], ['u', 'ninja', 1, 1], ['u', 'ninja', 1, 1],
  ['p', 'kris'], ['u', 'kris', 0, 2], ['u', 'kris', 0, 1], ['u', 'kris', 0, 1],
  ['u', 'present', 0, 1], ['u', 'present', 0, 1], ['u', 'sniper', 0, 1], ['u', 'sniper', 0, 1],
  ['u', 'kris', 0, 0], ['u', 'kris', 0, 0], ['u', 'kris', 0, 1],
  ['p', 'workshop'], ['u', 'workshop', 1, 1], ['u', 'workshop', 1, 1], ['u', 'workshop', 1, 1],
  ['u', 'ninja', 0, 0], ['u', 'present', 0, 0], ['u', 'melter', 0, 2],
  ['u', 'workshop', 0, 1], ['u', 'workshop', 1, 1],
  ['p', 'kris'], ['u', 'kris', 1, 1], ['u', 'kris', 1, 1], ['u', 'kris', 1, 1], ['u', 'kris', 1, 2], ['u', 'kris', 1, 2], ['u', 'kris', 1, 1],
  ['u', 'sniper', 0, 1], ['u', 'kris', 0, 0],
  ['p', 'kris'], ['u', 'kris', 2, 2], ['u', 'kris', 2, 2], ['u', 'kris', 2, 2], ['u', 'kris', 2, 1], ['u', 'kris', 2, 1], ['u', 'kris', 2, 2],
  ['u', 'kris', 1, 1], ['u', 'ninja', 0, 0], ['u', 'sniper', 0, 1],
  ['p', 'kris'], ['u', 'kris', 3, 2], ['u', 'kris', 3, 0], ['u', 'kris', 3, 0], ['u', 'kris', 3, 0], ['u', 'kris', 3, 0], ['u', 'kris', 3, 1],
  ['u', 'kris', 2, 2], ['u', 'kris', 3, 0],
  ['p', 'kris'], ['u', 'kris', 4, 2], ['u', 'kris', 4, 1], ['u', 'kris', 4, 1], ['u', 'kris', 4, 1], ['u', 'kris', 4, 1], ['u', 'kris', 4, 0],
  ['p', 'sniper'], ['u', 'sniper', 1, 0], ['u', 'sniper', 1, 0], ['u', 'sniper', 1, 0], ['u', 'sniper', 1, 0], ['u', 'sniper', 1, 2], ['u', 'sniper', 1, 2],
  ['u', 'kris', 4, 1], ['u', 'kris', 1, 1], ['u', 'kris', 0, 1], ['u', 'sniper', 1, 0],
  ['p', 'kris'], ['u', 'kris', 5, 2], ['u', 'kris', 5, 0], ['u', 'kris', 5, 0], ['u', 'kris', 5, 0], ['u', 'kris', 5, 0], ['u', 'kris', 5, 0],
  ['p', 'kris'], ['u', 'kris', 6, 2], ['u', 'kris', 6, 1], ['u', 'kris', 6, 1], ['u', 'kris', 6, 1], ['u', 'kris', 6, 1], ['u', 'kris', 6, 1],
  ['u', 'kris', 5, 1], ['u', 'kris', 6, 0],
  ['p', 'kris'], ['u', 'kris', 7, 2], ['u', 'kris', 7, 0], ['u', 'kris', 7, 0], ['u', 'kris', 7, 0], ['u', 'kris', 7, 0], ['u', 'kris', 7, 0],
  ['p', 'kris'], ['u', 'kris', 8, 2], ['u', 'kris', 8, 1], ['u', 'kris', 8, 1], ['u', 'kris', 8, 1], ['u', 'kris', 8, 1], ['u', 'kris', 8, 1],
];

// A stronger strategy: same opening, then heavy economy and a wall of Kris Kringles.
export const PLAN_STRONG = [
  ...PLAN.slice(0, 26),
  ['p', 'workshop'], ['u', 'workshop', 0, 1], ['u', 'workshop', 0, 1],
  ['p', 'sniper'], ['u', 'sniper', 0, 2], ['u', 'sniper', 0, 1], ['u', 'sniper', 0, 1],
  ['p', 'workshop'], ['u', 'workshop', 1, 1], ['u', 'workshop', 1, 1], ['u', 'workshop', 0, 1],
  ['u', 'ninja', 0, 1], ['u', 'ninja', 0, 1],
  ['p', 'kris'], ['u', 'kris', 0, 1], ['u', 'kris', 0, 1], ['u', 'kris', 0, 2],
  ['u', 'workshop', 1, 1], ['u', 'workshop', 0, 1],
  ['u', 'kris', 0, 1], ['u', 'kris', 0, 2], ['u', 'kris', 0, 1],
  ['p', 'workshop'], ['u', 'workshop', 2, 1], ['u', 'workshop', 2, 1], ['u', 'workshop', 2, 1], ['u', 'workshop', 2, 0], ['u', 'workshop', 2, 0],
  ['p', 'kris'], ['u', 'kris', 1, 1], ['u', 'kris', 1, 1], ['u', 'kris', 1, 2], ['u', 'kris', 1, 2], ['u', 'kris', 1, 1],
  ['u', 'workshop', 0, 1], ['u', 'workshop', 1, 1],
  ['p', 'kris'], ['u', 'kris', 2, 2], ['u', 'kris', 2, 2], ['u', 'kris', 2, 2], ['u', 'kris', 2, 1], ['u', 'kris', 2, 1],
  ['u', 'kris', 0, 1], ['u', 'kris', 1, 1],
  ['p', 'kris'], ['u', 'kris', 3, 2], ['u', 'kris', 3, 0], ['u', 'kris', 3, 0], ['u', 'kris', 3, 0], ['u', 'kris', 3, 0],
  ['u', 'workshop', 2, 1], ['u', 'kris', 2, 2], ['u', 'kris', 3, 0],
  ['p', 'kris'], ['u', 'kris', 4, 2], ['u', 'kris', 4, 1], ['u', 'kris', 4, 1], ['u', 'kris', 4, 1], ['u', 'kris', 4, 1],
  ['u', 'kris', 4, 1], ['u', 'kris', 1, 1], ['u', 'kris', 0, 1],
  ['p', 'kris'], ['u', 'kris', 5, 2], ['u', 'kris', 5, 0], ['u', 'kris', 5, 0], ['u', 'kris', 5, 0], ['u', 'kris', 5, 0], ['u', 'kris', 5, 0],
  ['p', 'kris'], ['u', 'kris', 6, 2], ['u', 'kris', 6, 1], ['u', 'kris', 6, 1], ['u', 'kris', 6, 1], ['u', 'kris', 6, 1], ['u', 'kris', 6, 1],
  ['p', 'kris'], ['u', 'kris', 7, 2], ['u', 'kris', 7, 1], ['u', 'kris', 7, 1], ['u', 'kris', 7, 1], ['u', 'kris', 7, 1], ['u', 'kris', 7, 1],
  ['p', 'kris'], ['u', 'kris', 8, 2], ['u', 'kris', 8, 0], ['u', 'kris', 8, 0], ['u', 'kris', 8, 0], ['u', 'kris', 8, 0], ['u', 'kris', 8, 0],
  ['p', 'kris'], ['u', 'kris', 9, 2], ['u', 'kris', 9, 1], ['u', 'kris', 9, 1], ['u', 'kris', 9, 1], ['u', 'kris', 9, 1], ['u', 'kris', 9, 1],
];

// Fight first, then invest: the basic opening, then workshops, then Kris Kringles.
export let HYB_CUT = 56;
// Fight through the early game, build a workshop economy from round ~45, then Kris Kringles.
export const PLAN_ECON = [
  ...PLAN.slice(0, 56),
  ['p', 'workshop'], ['u', 'workshop', 1, 1], ['u', 'workshop', 1, 1], ['u', 'workshop', 1, 1],
  ['p', 'workshop'], ['u', 'workshop', 2, 1], ['u', 'workshop', 2, 1], ['u', 'workshop', 2, 1],
  ['p', 'workshop'], ['u', 'workshop', 3, 1], ['u', 'workshop', 3, 1], ['u', 'workshop', 3, 1],
  ['u', 'workshop', 1, 1], ['u', 'workshop', 2, 1], ['u', 'workshop', 3, 1],
  ['p', 'workshop'], ['u', 'workshop', 4, 1], ['u', 'workshop', 4, 1], ['u', 'workshop', 4, 1], ['u', 'workshop', 4, 1],
  ['u', 'workshop', 1, 1], ['u', 'workshop', 2, 1], ['u', 'workshop', 1, 0], ['u', 'workshop', 2, 0],
  ['p', 'kris'], ['u', 'kris', 1, 1], ['u', 'kris', 1, 1], ['u', 'kris', 1, 1], ['u', 'kris', 1, 2], ['u', 'kris', 1, 2], ['u', 'kris', 1, 1],
  ['u', 'workshop', 3, 1], ['u', 'workshop', 4, 1],
  ...PLAN_STRONG.slice(PLAN_STRONG.findIndex((x, i) => i > 70 && x[0] === 'p' && x[1] === 'kris')),
];
export const PLAN_HYBRID = [
  ...PLAN.slice(0, HYB_CUT),
  ['p', 'workshop'], ['u', 'workshop', 0, 1], ['u', 'workshop', 0, 1], ['u', 'workshop', 0, 1],
  ['p', 'workshop'], ['u', 'workshop', 1, 1], ['u', 'workshop', 1, 1], ['u', 'workshop', 1, 1],
  ['u', 'kris', 0, 0], ['u', 'kris', 0, 0],
  ['p', 'workshop'], ['u', 'workshop', 2, 1], ['u', 'workshop', 2, 1], ['u', 'workshop', 2, 1],
  ['u', 'workshop', 0, 1], ['u', 'workshop', 1, 1],
  ...PLAN_STRONG.slice(PLAN_STRONG.findIndex((x, i) => i > 60 && x[0] === 'p' && x[1] === 'kris')),
];
export class Bot {
  constructor(game, plan = PLAN) {
    this.g = game; this.plan = plan.slice(); this.i = 0;
    this.spots = {};
  }
  // Pick a free spot that covers the most path, preferring path no tower covers yet.
  spotFor(type) {
    const def = TOWERS[type];
    const range = Math.min(def.base.range || 150, 400);
    if (!this.samples) { this.samples = []; for (let d = 0; d < PATH_LENGTH; d += 20) this.samples.push(pointAt(d)); }
    const covered = this.samples.map((p) => this.g.towers.some((t) => Math.hypot(p.x - t.x, p.y - t.y) <= (t.s?.range || 150)));
    let best = null, bestV = -1;
    for (let x = 40; x < WORLD.W - 40; x += 20) {
      for (let y = 40; y < WORLD.H - 40; y += 20) {
        let cover = 0, fresh = 0;
        for (let i = 0; i < this.samples.length; i++) {
          const p = this.samples[i];
          if (Math.abs(p.x - x) > range || Math.abs(p.y - y) > range) continue;
          if (Math.hypot(p.x - x, p.y - y) <= range) { cover++; if (!covered[i]) fresh++; }
        }
        const v = cover + fresh * 0.6;
        if (v > bestV && !placementBlocked(x, y, def.r, this.g.towers)) { bestV = v; best = { x, y }; }
      }
    }
    return best;
  }
  // When saving up for something far away, spend spare cash on extra
  // Kris Kringles (2-0-2) the way a real player would.
  filler(goal) {
    const g = this.g;
    if (goal < g.money * 1.5 || g.money < 15000) return;
    while (g.money > 9000) {
      const s = this.spotFor('kris');
      if (!s) return;
      const t = g.place('kris', s.x, s.y).tower;
      if (!t) return;
      for (const p of [1, 1, 1, 2, 2, 1]) if (g.upgradeInfo(t, p).ok) g.upgrade(t, p);
    }
  }
  act() {
    const g = this.g;
    while (this.i < this.plan.length) {
      const [op, type, idx, path] = this.plan[this.i];
      if (op === 'p') {
        if (!g.isUnlocked(type)) return;
        if (!g.canAfford(TOWERS[type].cost)) return;
        const s = this.spotFor(type);
        if (!s) { this.i++; continue; }
        g.place(type, s.x, s.y);
      } else {
        const list = g.towers.filter((t) => t.type === type);
        const t = list[idx];
        if (!t) { this.i++; continue; }
        const st = g.upgradeInfo(t, path);
        if (!st.ok && st.reason === 'money') { if (this.spendSurplus) this.filler(st.cost); return; }
        if (st.ok) g.upgrade(t, path);
      }
      this.i++;
    }
  }
}

// Play the campaign; returns per-round results.
export function playCampaign({ seed = 7, maxRound = 100, plan, log = false, spendSurplus = false } = {}) {
  const g = new Game({ seed, fx: false });
  const bot = new Bot(g, plan);
  bot.spendSurplus = spendSurplus;
  const rounds = [];
  while (g.round < maxRound && g.phase !== 'over') {
    bot.act();
    // Like a real player: point everything at the boss on boss rounds.
    const next = getRound(g.round + 1);
    const bossy = next.groups.some((x) => ENEMIES[x.type].boss);
    for (const t of g.towers) t.target = (t.type === 'sniper' || (bossy && t.type === 'kris')) ? 'strong' : 'first';
    const livesBefore = g.lives;
    g.startRound();
    let guard = 0;
    while (g.phase === 'wave' && guard++ < 60 * 60 * 15) g.step(STEP);
    const lost = livesBefore - g.lives;
    rounds.push({ round: g.round, lives: g.lives, lost, money: Math.floor(g.money), towers: g.towers.length, planStep: bot.i });
    if (log && (lost > 0 || g.round % 10 === 0)) console.log(`r${g.round} lives=${g.lives} lost=${lost} $${Math.floor(g.money)} towers=${g.towers.length} plan=${bot.i}/${bot.plan.length}`);
  }
  return { game: g, rounds, reached: g.round, survived: g.phase !== 'over' };
}
