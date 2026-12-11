// Automated tests for ELF DEFENSE's core game logic. Run: node tests/run-tests.mjs
import { Game, STEP } from '../js/engine.js';
import { TOWERS, TOWER_ORDER, ECONOMY, ENEMIES, RULES } from '../js/config.js';
import { CAMPAIGN, getRound, rbe } from '../js/rounds.js';
import { upgradeState, baseStats, sellValue } from '../js/towers.js';
import { placementBlocked, pointAt, PATH_LENGTH, nearestOnPath, setMap, MAPS, MAP_ORDER, DECOR, PATH_WIDTH, WAYPOINTS } from '../js/map.js';
import { Store, MemoryBackend } from '../js/storage.js';
import { playCampaign, Bot, PLAN as PLAN_FOR_TESTS, PLAN_STRONG as PLAN_STRONG_T } from './bot.mjs';
import { replayRound } from '../js/verify.js';
import { TOWER_INFO, TRAITS } from '../js/towerinfo.js';
import { dsin, dcos, datan2 } from '../js/dmath.js';

let pass = 0, fail = 0;
const results = [];
function test(name, fn) {
  try { fn(); pass++; results.push('  ok   ' + name); }
  catch (e) { fail++; results.push('  FAIL ' + name + '\n       ' + e.message); }
}
function assert(c, msg) { if (!c) throw new Error(msg || 'assertion failed'); }
function eq(a, b, msg) { if (a !== b) throw new Error(`${msg || ''} expected ${b}, got ${a}`); }

const newGame = (o = {}) => new Game({ seed: 1, fx: false, ...o });
const runWave = (g, max = 60 * 60 * 10) => { let k = 0; while (g.phase === 'wave' && k++ < max) g.step(STEP); };
// A free spot right beside the path at a given distance along it.
function spotNear(d, r = 22, g) {
  const p = pointAt(d);
  for (let off = 40; off < 120; off += 6) for (let a = 0; a < 16; a++) {
    const x = p.x + Math.cos(a * Math.PI / 8) * off, y = p.y + Math.sin(a * Math.PI / 8) * off;
    if (!placementBlocked(x, y, r, g ? g.towers : [])) return { x, y };
  }
  throw new Error('no spot');
}

// ---------------------------------------------------------------- economy
test('starts with exactly $650', () => eq(newGame().money, 650));
test('$650 buys a Dart Elf', () => assert(newGame().canAfford(TOWERS.dart.cost)));
test('placing a tower costs its price', () => {
  const g = newGame(); const s = spotNear(500, 20, g);
  assert(g.place('dart', s.x, s.y).ok); eq(g.money, 650 - TOWERS.dart.cost);
});
test('cannot place without enough money', () => {
  const g = newGame(); g.money = 100; const s = spotNear(500, 20, g);
  eq(g.place('dart', s.x, s.y).reason, 'money');
});
test('cannot place on the path, on decorations, or on another tower', () => {
  const g = newGame(); const p = pointAt(800);
  eq(placementBlocked(p.x, p.y, 20, []), 'path');
  const s = spotNear(500, 20, g); g.place('dart', s.x, s.y);
  eq(g.placeReason('dart', s.x + 5, s.y), 'tower');
  eq(placementBlocked(690, 95, 20, []), 'decor');
});
test('selling refunds 70% of everything invested, upgrades included', () => {
  const g = newGame(); g.money = 5000; const s = spotNear(500, 20, g);
  const t = g.place('dart', s.x, s.y).tower; g.upgrade(t, 0); g.upgrade(t, 1);
  const invested = TOWERS.dart.cost + TOWERS.dart.paths[0].ups[0].cost + TOWERS.dart.paths[1].ups[0].cost;
  eq(t.spent, invested); eq(sellValue(t), Math.floor(invested * 0.7));
  const before = g.money; const v = g.sell(t);
  eq(g.money, before + v); eq(g.towers.length, 0);
});
test('round completion pays a bonus', () => {
  const g = newGame(); g.startRound(); g.spawnQueue.length = 0; g.enemies.length = 0;
  const m = g.money; g.step(); eq(g.phase, 'build'); eq(g.money, m + ECONOMY.roundBonus(1));
});
test('destroying snowballs pays cash', () => {
  const g = newGame(); const e = g.spawnEnemy('packed', 300); g.grid.add(e);
  const m = g.money; g.damage(e, 5); assert(g.money > m);
});

// ---------------------------------------------------------------- upgrades
test('every tower has 3 paths x 5 tiers with rising prices', () => {
  eq(TOWER_ORDER.length, 12);
  for (const k of TOWER_ORDER) {
    const d = TOWERS[k]; eq(d.paths.length, 3, k);
    for (const p of d.paths) {
      eq(p.ups.length, 5, k + ' ' + p.name);
      for (let i = 1; i < 5; i++) assert(p.ups[i].cost > p.ups[i - 1].cost, `${k} ${p.name} tier ${i + 1} not pricier`);
    }
  }
});
test('only one path may go past tier 2', () => {
  let tiers = [3, 2, 0];
  assert(!upgradeState('dart', tiers, 1).ok, 'second path to 3 should be blocked');
  eq(upgradeState('dart', tiers, 1).reason, 'crosspath');
  assert(upgradeState('dart', tiers, 2).ok, 'third path to 1 allowed');
  tiers = [2, 2, 2];
  assert(upgradeState('dart', tiers, 0).ok, '2-2-2 can push one path to 3');
  assert(!upgradeState('dart', [5, 0, 0], 0).ok, 'max tier');
});
test('upgrades cost money and are refused when broke', () => {
  const g = newGame(); const s = spotNear(500, 20, g); const t = g.place('dart', s.x, s.y).tower;
  g.money = 10; eq(g.upgrade(t, 0).reason, 'money'); eq(t.tiers[0], 0);
});
test('every upgrade changes the tower', () => {
  for (const k of TOWER_ORDER) for (let p = 0; p < 3; p++) for (let i = 1; i <= 5; i++) {
    const a = [0, 0, 0], b = [0, 0, 0]; a[p] = i - 1; b[p] = i;
    assert(JSON.stringify(baseStats(k, a)) !== JSON.stringify(baseStats(k, b)), `${k} path ${p + 1} tier ${i} does nothing`);
  }
});

// Damage dealt in 25s to an endless stream of tough snowballs (attack paths).
function damageOutput(type, tiers, mix = ['giant', 'armored', 'giant', 'camo']) {
  let total = 0;
  for (const at of [0.42, 0.66, 0.2]) {
    const g = newGame(); g.money = 1e9; g.round = 40;
    const s = spotNear(PATH_LENGTH * at, TOWERS[type].r, g);
    const t = g.place(type, s.x, s.y).tower;
    for (let p = 0; p < 3; p++) for (let i = 0; i < tiers[p]; i++) g.upgrade(t, p);
    g.phase = 'wave';
    const orig = g.damage.bind(g);
    g.damage = (e, amt, src) => { total += Math.min(amt, e.hp); orig(e, amt, src); };
    for (let i = 0; i < 20 * 60; i++) {
      if (i % 20 === 0) g.spawnEnemy(mix[(i / 20) % mix.length], PATH_LENGTH * at - 300, 400, 0.6);
      g.step(STEP);
    }
  }
  return total;
}
test('attack upgrades increase damage output', () => {
  // Measured on a real lane against a mix of giant, armored and camo snowballs.
  // Range/utility tiers can wobble a little with geometry, so single tiers may
  // dip up to 20%, but each path must climb clearly overall.
  const skip = { cocoa: [0, 1, 2], workshop: [0, 1], wrap: [0, 1] };
  for (const k of TOWER_ORDER) for (let p = 0; p < 3; p++) {
    if ((skip[k] || []).includes(p)) continue;
    const out = [];
    for (let i = 0; i <= 5; i++) { const t = [0, 0, 0]; t[p] = i; out.push(damageOutput(k, t)); }
    for (let i = 1; i <= 5; i++) assert(out[i] >= out[i - 1] * 0.8, `${k} path ${p + 1} tier ${i}: ${out.map(Math.round).join('/')}`);
    assert(out[5] > out[0] * 1.5 && out[5] >= Math.max(...out.slice(0, 5)), `${k} path ${p + 1} tier 5 not clearly better: ${out.map(Math.round).join('/')}`);
    assert(out[4] >= out[0], `${k} path ${p + 1} tier 4 worse than tier 0`);
  }
});
test('paper follows the wrapping slow, including split snowballs and boss immunity', () => {
  const g = newGame();
  const e = g.spawnEnemy('packed', 20);
  const wrap = baseStats('wrap', [0, 0, 0]);
  g.applyEffects(e, wrap);
  eq(e.slowF, 0.5);
  eq(e.wrapUntil, 3);
  g.applyEffects(e, { slow: { f: 0.6, dur: 5 } });
  eq(e.slowT, 5);
  eq(e.wrapUntil, 3);
  const child = g.spawnEnemy('basic', 20, 1, 1, e);
  eq(child.wrapUntil, 1.5);
  const boss = g.spawnEnemy('frostGiant', 20);
  g.applyEffects(boss, wrap);
  eq(boss.wrapUntil, undefined);
  g.applyEffects(boss, baseStats('wrap', [5, 0, 0]));
  assert(boss.wrapUntil > 0);
});
test('wrapping paper tiers slow snowballs more', () => {
  const slowAt = (tiers) => { const s = baseStats('wrap', tiers); return (s.stun || 0) * 3 + s.slow.dur * (1 - s.slow.f) + (s.aura ? 3 : 0) + (s.splash ? 2 : 0) + s.pierce * 0.1 + 1 / s.cd + (s.count || 1); };
  for (let p = 0; p < 2; p++) for (let i = 1; i <= 5; i++) {
    const a = [0, 0, 0], b = [0, 0, 0]; a[p] = i - 1; b[p] = i;
    assert(slowAt(b) > slowAt(a), `wrap path ${p + 1} tier ${i}`);
  }
});
test('income towers earn more as they upgrade', () => {
  const income = (type, tiers) => {
    const g = newGame(); g.money = 1e9; g.round = 30; const s = spotNear(2000, 26, g);
    const t = g.place(type, s.x, s.y).tower;
    for (let p = 0; p < 3; p++) for (let i = 0; i < tiers[p]; i++) g.upgrade(t, p);
    g.money = 1000; g.round = 0; g.startRound(); g.spawnQueue = [{ t: 60, type: 'basic', hp: 1, speed: 1 }];
    runWave(g); return g.money;
  };
  for (const [type, paths] of [['cocoa', [0, 2]], ['workshop', [0, 1]]]) for (const p of paths) {
    let prev = income(type, [0, 0, 0]);
    for (let i = 1; i <= 5; i++) {
      const tiers = [0, 0, 0]; tiers[p] = i;
      const m = income(type, tiers);
      assert(m > prev, `${type} path ${p + 1} tier ${i} income ${m} vs ${prev}`); prev = m;
    }
  }
});
test('support buffs make nearby towers stronger', () => {
  const g = newGame(); g.money = 1e9; g.round = 30;
  const s = spotNear(1500, 22, g); const d = g.place('dart', s.x, s.y).tower;
  g.recalcTowers(); const cd0 = d.s.cd;
  const c = g.place('cocoa', s.x + 50, s.y + 30).ok ? g.towers[1] : g.place('cocoa', s.x - 50, s.y - 30).tower;
  for (let i = 0; i < 3; i++) g.upgrade(c, 1);
  g.recalcTowers(); assert(d.s.cd < cd0, 'cocoa buff should speed up the dart');
});

// ---------------------------------------------------------------- enemies
test('snowballs split into their inner layers', () => {
  const g = newGame(); const e = g.spawnEnemy('packed', 300);
  g.damage(e, 2); eq(g.enemies.filter((x) => x.alive && x.type === 'basic').length, 2);
});
test('lives drop when a snowball escapes', () => {
  const g = newGame(); g.phase = 'wave';
  g.spawnEnemy('packed', PATH_LENGTH - 1);
  g.step(); eq(g.lives, ECONOMY.startLives - rbe('packed'));
});
test('game over at 0 lives', () => {
  const g = newGame(); g.lives = 3; g.phase = 'wave';
  g.spawnEnemy('giant', PATH_LENGTH - 1); g.step(); eq(g.phase, 'over'); eq(g.lives, 0);
});
test('camo snowballs can only be targeted with camo detection', () => {
  const g = newGame(); g.money = 1e9; const s = spotNear(1000, 20, g);
  const t = g.place('dart', s.x, s.y).tower; g.recalcTowers();
  const e = g.spawnEnemy('camo', nearestOnPath(s.x, s.y).along); g.grid.clear(); g.grid.add(e);
  eq(g.findTarget(t), null);
  g.upgrade(t, 2); g.upgrade(t, 2); g.recalcTowers();
  eq(g.findTarget(t), e);
});
test('ice armor resists plain darts; armor-cracking upgrades fix it', () => {
  const g = newGame(); g.money = 1e9; const s = spotNear(1000, 20, g);
  const t = g.place('dart', s.x, s.y).tower; g.recalcTowers();
  const e = g.spawnEnemy('armored', 300);
  g.hit(e, t.s, t); assert(e.hp > ENEMIES.armored.hp - 1, 'sharp should only chip armor');
  const e2 = g.spawnEnemy('armored', 300);
  for (let i = 0; i < 3; i++) g.upgrade(t, 2); g.recalcTowers();
  g.hit(e2, t.s, t); assert(e2.hp <= ENEMIES.armored.hp - 1, 'armor-piercing darts deal full damage');
});
test('bosses ignore stuns from normal attacks', () => {
  const g = newGame(); const b = g.spawnEnemy('frostGiant', 300);
  g.applyEffects(b, { stun: 2 }); eq(b.stunT, 0);
});

// ---------------------------------------------------------------- rounds
test('campaign has 100 designed rounds', () => eq(CAMPAIGN.length, 100));
test('rounds get harder overall', () => {
  const size = (r) => { const d = getRound(r); return d.groups.reduce((a, g) => a + rbe(g.type) * g.count, 0) * d.hp; };
  const avg = (a, b) => { let s = 0; for (let r = a; r <= b; r++) s += size(r); return s / (b - a + 1); };
  const bands = [[1, 5], [6, 10], [11, 20], [21, 40], [41, 60], [61, 80], [81, 100]].map(([a, b]) => avg(a, b));
  for (let i = 1; i < bands.length; i++) assert(bands[i] > bands[i - 1], 'band ' + i + ' not harder');
});
test('round 100 has Jack Frost', () => assert(getRound(100).groups.some((x) => x.type === 'jackFrost')));
test('endless rounds keep going past 100 and keep getting tougher', () => {
  const a = getRound(101), b = getRound(150), c = getRound(400);
  assert(a.groups.length && b.groups.length && c.groups.length);
  assert(c.hp > b.hp && b.hp > a.hp && b.speed >= a.speed);
});
test('can play past round 100 in endless', () => {
  const g = newGame(); g.money = 1e9; g.round = 100; g.won = true;
  assert(g.startRound()); eq(g.round, 101); assert(g.spawnQueue.length > 0);
});
test('cannot start a round while one is running (no forced rounds)', () => {
  const g = newGame(); g.startRound(); assert(!g.startRound()); eq(g.round, 1);
  g.spawnQueue.length = 0; g.enemies.length = 0; g.step(); eq(g.phase, 'build');
  g.step(); g.step(); eq(g.round, 1, 'next round must not auto-start');
});
test('rounds 1-5 are easy: three Dart Elves lose no lives', () => {
  const g = newGame(); const bot = new Bot(g, [['p', 'dart'], ['p', 'dart'], ['p', 'dart']]);
  for (let r = 1; r <= 5; r++) { bot.act(); g.startRound(); runWave(g); }
  eq(g.lives, ECONOMY.startLives);
});
test('a sensible player survives the early game but can not coast to the end', () => {
  const basic = playCampaign({ seed: 5 });
  assert(basic.reached >= 30, 'basic strategy died too early: round ' + basic.reached);
  assert(basic.reached < 100, 'basic strategy should not beat the game');
});
test('the economy is lean: kills plus round bonuses pay under $130k over the campaign', () => {
  const cash = (t) => { const e = ENEMIES[t]; let c = e.reward; for (const [k, n] of e.children) c += cash(k) * n; return c; };
  let tot = ECONOMY.startMoney;
  for (let r = 1; r <= 99; r++) { const d = getRound(r); for (const g of d.groups) tot += cash(g.type) * g.count * ECONOMY.killMult(r); tot += ECONOMY.roundBonus(r); }
  assert(tot < 130000, 'campaign cash too generous: ' + Math.round(tot));
  assert(tot > 80000, 'campaign cash too stingy: ' + Math.round(tot));
});
function wallTest(round, builds, budget) {
  const g = newGame(); g.money = 1e9; g.round = round - 1;
  const bot = new Bot(g, []);
  for (const [type, tiers, target] of builds) {
    const s = bot.spotFor(type); const t = g.place(type, s.x, s.y).tower;
    for (let p = 0; p < 3; p++) for (let i = 0; i < tiers[p]; i++) g.upgrade(t, p);
    t.target = target || 'first';
  }
  const spent = g.towers.reduce((a, t) => a + t.spent, 0);
  assert(spent <= budget, `round ${round} defense costs ${spent}, over ${budget}`);
  g.money = 0; let lost = 0; g.on('leak', ({ cost }) => { lost += cost; });
  g.startRound(); runWave(g, 60 * 60 * 6);
  return lost;
}
test('a well-built defense clears the round 70 Colossus wall within a realistic budget', () => {
  const lost = wallTest(70, [['kris', [0, 4, 2], 'strong'], ['kris', [0, 2, 2]], ['dart', [0, 2, 4]], ['ninja', [4, 0, 2]], ['present', [4, 0, 2], 'strong'], ['melter', [2, 0, 4]], ['sniper', [2, 2, 0], 'strong'], ['dart', [2, 3, 0]]], 80000);
  assert(lost === 0, 'lost ' + lost + ' lives');
});
test('round 90 is beatable with an economy-backed defense', () => {
  const lost = wallTest(90, [['kris', [0, 5, 2], 'strong'], ['kris', [0, 4, 2], 'strong'], ['kris', [0, 2, 2]], ['dart', [0, 2, 4]], ['ninja', [4, 0, 2]], ['present', [4, 0, 2], 'strong'], ['melter', [2, 0, 4]], ['sniper', [2, 2, 0], 'strong']], 220000);
  assert(lost === 0, 'lost ' + lost + ' lives');
});
test('Jack Frost is beatable with a defense a player can afford', () => {
  const g = newGame(); g.money = 1e9; g.round = 99;
  const bot = new Bot(g, []);
  const build = (type, tiers, target = 'first') => {
    const s = bot.spotFor(type); const t = g.place(type, s.x, s.y).tower;
    for (let p = 0; p < 3; p++) for (let i = 0; i < tiers[p]; i++) g.upgrade(t, p);
    t.target = target;
  };
  build('kris', [0, 5, 2], 'strong'); build('kris', [0, 5, 2], 'strong');
  build('kris', [0, 4, 2]); build('kris', [0, 4, 2]); build('ninja', [2, 0, 4]); build('dart', [0, 4, 2]);
  const spent = g.towers.reduce((a, t) => a + t.spent, 0);
  assert(spent < 400000, 'defense too expensive: ' + spent);
  g.money = 0; let won = false; g.on('jackDefeated', () => { won = true; });
  g.startRound(); runWave(g, 60 * 60 * 6);
  assert(won && g.phase !== 'over', 'Jack Frost should be defeated');
  assert(g.won, 'campaign should be marked complete');
});

// ---------------------------------------------------------------- snowbox & saving
test('Snowbox has unlimited money and all towers', () => {
  const g = newGame({ mode: 'snowbox' });
  eq(g.money, Infinity);
  for (const k of TOWER_ORDER) assert(g.isUnlocked(k));
  const s = spotNear(900, 26, g); const t = g.place('kris', s.x, s.y).tower;
  for (let i = 0; i < 5; i++) g.upgrade(t, 0);
  eq(t.tiers[0], 5); eq(g.money, Infinity);
});
test('Snowbox can spawn any snowball with custom health and speed', () => {
  const g = newGame({ mode: 'snowbox' });
  g.spawnCustom('frozen', 5, 0.1, 3, 2);
  for (let i = 0; i < 60; i++) g.step();
  const e = g.enemies[0]; eq(e.type, 'frozen'); eq(e.maxHp, ENEMIES.frozen.hp * 3);
  eq(g.enemies.length, 5);
});
test('Snowbox unlocks at round 26 and is saved; Snowbox never touches campaign records', () => {
  const st = new Store(new MemoryBackend());
  assert(!st.data.snowboxUnlocked);
  st.recordRound(25, 'campaign'); assert(!st.data.snowboxUnlocked);
  const unlocked = st.recordRound(26, 'campaign'); assert(unlocked.snowbox && st.data.snowboxUnlocked);
  st.recordRound(80, 'snowbox'); eq(st.data.bestRound, 26);
  const st2 = new Store(st.backend); assert(st2.data.snowboxUnlocked); eq(st2.data.bestRound, 26);
});
test('campaign progress saves and loads', () => {
  const g = newGame(); g.money = 5000; const s = spotNear(700, 20, g);
  const t = g.place('dart', s.x, s.y).tower; g.upgrade(t, 1); g.setTargeting(t, 'strong');
  g.round = 12; g.lives = 99;
  const st = new Store(new MemoryBackend()); st.saveCampaign(g.toSave());
  const g2 = newGame(); g2.load(new Store(st.backend).loadCampaign());
  eq(g2.round, 12); eq(g2.lives, 99); eq(g2.money, g.money); eq(g2.towers.length, 1);
  eq(g2.towers[0].tiers[1], 1); eq(g2.towers[0].target, 'strong'); eq(g2.towers[0].spent, t.spent);
});
test('achievements unlock once', () => {
  const st = new Store(new MemoryBackend());
  assert(st.unlock('firstPop')); assert(!st.unlock('firstPop'));
  st.recordRound(10, 'campaign'); assert(st.data.achievements.round10);
});

// ---------------------------------------------------------------- maps
test('nothing decorative sits inside the track loops', () => {
  for (const id of MAP_ORDER) {
    setMap(id);
    for (const d of DECOR) {
      let sides = 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        for (let k = 30; k < 1700; k += 15) if (nearestOnPath(d.x + dx * k, d.y + dy * k).dist < 5) { sides++; break; }
      }
      assert(sides < 3 || d.t === 'elf' || (d.keep && !d.b), `${id}: ${d.t} at ${d.x},${d.y} is inside a loop of the track`);
    }
  }
  setMap('village');
});
test('every map has a clean layout: nothing blocking sits on the path', () => {
  for (const id of MAP_ORDER) {
    setMap(id);
    for (const d of DECOR) {
      if (!d.b) continue;
      if (d.ell) {
        for (let a = 0; a < 6.28; a += 0.1) assert(nearestOnPath(d.x + Math.cos(a) * d.rx, d.y + Math.sin(a) * d.ry).dist > PATH_WIDTH / 2, `${id}: lake on path`);
      } else assert(nearestOnPath(d.x, d.y).dist > PATH_WIDTH / 2 + 4, `${id}: ${d.t} at ${d.x},${d.y} sits on the path`);
    }
    assert(WAYPOINTS[0][0] < 0 || WAYPOINTS[0][1] < 0, `${id}: path must start off-screen`);
  }
  setMap('village');
});
test('Frozen Lake Crossing: the path is shorter, the lake blocks building, early rounds are fair', () => {
  const g = new Game({ seed: 1, fx: false, map: 'lake' });
  assert(PATH_LENGTH < 4200, 'lake path should be shorter than the village');
  eq(placementBlocked(640, 765, 20, []), 'decor');
  const bot = new Bot(g, [['p', 'dart'], ['p', 'dart'], ['p', 'dart']]);
  for (let r = 1; r <= 5; r++) { bot.act(); g.startRound(); runWave(g); }
  eq(g.lives, ECONOMY.startLives);
  setMap('village');
});
test('Frozen Lake Crossing: a sensible player survives the first 20 rounds', () => {
  setMap('lake');
  const g = new Game({ seed: 5, fx: false, map: 'lake' });
  const bot = new Bot(g, PLAN_FOR_TESTS);
  while (g.round < 20 && g.phase !== 'over') { bot.act(); g.startRound(); runWave(g); }
  assert(g.phase !== 'over', 'died on round ' + g.round);
  setMap('village');
});
test('saves remember the map', () => {
  const g = new Game({ seed: 1, fx: false, map: 'lake' }); g.round = 7;
  const g2 = new Game({ seed: 1, fx: false }); g2.load(g.toSave());
  eq(g2.mapId, 'lake'); eq(Math.round(PATH_LENGTH), Math.round(new Game({ fx: false, map: 'lake' }) && PATH_LENGTH));
  setMap('village');
});
test('Frozen Lake Crossing unlocks at round 40', () => {
  const st = new Store(new MemoryBackend());
  assert(!st.mapUnlocked('lake'));
  st.recordRound(39, 'campaign'); assert(!st.mapUnlocked('lake'));
  const res = st.recordRound(40, 'campaign'); eq(res.newMap, 'lake'); assert(st.mapUnlocked('lake'));
  eq(st.recordRound(41, 'campaign').newMap, null);
  st.recordRound(60, 'snowbox'); eq(st.data.bestRound, 41);
});
test('towers can be placed right up against the border', () => {
  setMap('village');
  const g = new Game({ seed: 1, fx: false });
  let ok = 0;
  for (let x = 10; x < 1600; x += 40) for (const y of [8, 892]) if (!placementBlocked(x, y, 20, [])) ok++;
  assert(ok > 20, 'only ' + ok + ' border spots');
  eq(placementBlocked(-250, 450, 20, []), 'edge');
  eq(placementBlocked(-120, 450, 20, []), null);
});
test('Candy Cane Lane unlocks at round 50 (after Frozen Lake)', () => {
  const st = new Store(new MemoryBackend());
  st.recordRound(45, 'campaign'); assert(st.mapUnlocked('lake')); assert(!st.mapUnlocked('candy'));
  const res = st.recordRound(50, 'campaign'); eq(res.newMap, 'candy'); assert(st.mapUnlocked('candy'));
  assert(res.achievements.includes('candyMap'));
});
test('Reindeer Ranch unlocks at round 60; paddocks are open ground, a sensible player survives 20 rounds', () => {
  const st = new Store(new MemoryBackend());
  st.recordRound(55, 'campaign'); assert(st.mapUnlocked('candy')); assert(!st.mapUnlocked('ranch'));
  const res = st.recordRound(60, 'campaign'); eq(res.newMap, 'ranch'); assert(res.achievements.includes('ranchMap'));
  setMap('ranch');
  eq(placementBlocked(300, 390, 20, []), null);
  eq(placementBlocked(855, 455, 20, []), null);
  eq(placementBlocked(1340, 430, 20, []), null);
  eq(placementBlocked(80, 760, 20, []), 'decor');
  const g = new Game({ seed: 5, fx: false, map: 'ranch' });
  const bot = new Bot(g, PLAN_FOR_TESTS);
  while (g.round < 20 && g.phase !== 'over') { bot.act(); g.startRound(); runWave(g); }
  assert(g.phase !== 'over', 'died on round ' + g.round);
  setMap('village');
});
test('Candy Cane Lane: chocolate pond blocks building, a sensible player survives 20 rounds', () => {
  setMap('candy');
  eq(placementBlocked(1280, 755, 20, []), 'decor');
  const g = new Game({ seed: 5, fx: false, map: 'candy' });
  const bot = new Bot(g, PLAN_FOR_TESTS);
  while (g.round < 20 && g.phase !== 'over') { bot.act(); g.startRound(); runWave(g); }
  assert(g.phase !== 'over', 'died on round ' + g.round);
  setMap('village');
});
test('figurine guide covers every tower and names real upgrades', () => {
  for (const [k, d] of Object.entries(TOWERS)) {
    const info = TOWER_INFO[k]; assert(info, 'no guide entry for ' + k);
    for (const t of TRAITS) assert(info.rate[t.id] && [0, 1, 2].includes(info.rate[t.id][0]), `${k}: missing ${t.id}`);
    const text = Object.values(info.rate).map((r) => r[1]).join(' | ');
    for (const m of text.matchAll(/\(([^,()]+), tier (\d)\)/g)) {
      const path = d.paths.find((p) => p.name === m[1].trim());
      assert(path, `${k}: no path called ${m[1]}`);
      const before = text.slice(0, m.index).trimEnd();
      assert(before.endsWith(path.ups[+m[2] - 1].name), `${k}: "${before.slice(-40)}" should name ${path.ups[+m[2] - 1].name}`);
    }
  }
});

// ---------------------------------------------------------------- leaderboard honesty
test('deterministic math matches the built-in math', () => {
  for (let i = 0; i < 5000; i++) {
    const x = (i - 2500) * 0.0137, y = ((i * 7919) % 5000 - 2500) * 0.011;
    assert(Math.abs(dsin(x) - Math.sin(x)) < 1e-14 && Math.abs(dcos(x) - Math.cos(x)) < 1e-14, 'sin/cos ' + x);
    assert(Math.abs(datan2(y, x) - Math.atan2(y, x)) < 1e-14, 'atan2 ' + x + ',' + y);
  }
});
function verifiedPlay(map, rounds, midWave) {
  const g = new Game({ fx: true, map, seed: 99 });
  g.verified = { seed: 123456789 };
  const bot = new Bot(g, PLAN_STRONG_T);
  const out = []; let start = g.toSave(), pending = null;
  g.on('verifyRound', (v) => { pending = v; });
  while (g.round < rounds && g.phase !== 'over') {
    bot.act();
    for (const t of g.towers) g.setTargeting(t, t.type === 'sniper' ? 'strong' : 'first');
    if (g.round === 6 && g.towers.length > 2) g.sell(g.towers[1]);
    g.startRound();
    let n = 0;
    while (g.phase === 'wave') { g.step(STEP); if (midWave && g.phase === 'wave' && ++n % 240 === 0) bot.act(); }
    out.push({ start, v: pending, end: g.toSave() }); start = g.toSave();
  }
  return out;
}
test('leaderboard server replays every round exactly (moves during rounds too)', () => {
  for (const map of ['village', 'lake', 'candy', 'ranch']) {
    const rounds = verifiedPlay(map, 30, true);
    assert(rounds.length >= 20, 'played ' + rounds.length);
    for (const r of rounds) {
      const res = replayRound(r.start, 123456789, r.v.round, r.v.actions);
      eq(JSON.stringify(res.state), JSON.stringify(r.end), `round ${r.v.round} on ${map}`);
      eq(res.over, r.v.over);
    }
  }
  setMap('village');
});
test('leaderboard server ignores made-up moves', () => {
  const rounds = verifiedPlay('village', 3, false);
  const r = rounds[1];
  const res = replayRound(r.start, 123456789, r.v.round, [{ a: 'p', t: 'kris', x: 300, y: 300, n: -1 }, { a: 'u', i: 99, p: 0, n: -1 }, ...r.v.actions]);
  assert(!res.state.towers.some((t) => t.type === 'kris'), 'locked Kris was built');
  let threw = false; try { replayRound(r.start, 123456789, r.v.round + 5, r.v.actions); } catch (e) { threw = true; }
  assert(threw, 'skipping rounds was allowed');
  const fake = { ...r.start, money: 1e9 };
  const honest = replayRound(r.start, 123456789, r.v.round, r.v.actions);
  assert(honest.money < 1e6);
});

console.log(results.join('\n'));
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
