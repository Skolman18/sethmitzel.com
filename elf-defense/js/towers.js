// Tower stats and the upgrade system (pure functions, no DOM).
import { TOWERS, RULES, ECONOMY } from './config.js';

const clone = (o) => JSON.parse(JSON.stringify(o));

function applyPath(obj, path, fn) {
  const keys = path.split('.');
  let o = obj;
  for (let i = 0; i < keys.length - 1; i++) { o[keys[i]] = o[keys[i]] || {}; o = o[keys[i]]; }
  const k = keys[keys.length - 1];
  o[k] = fn(o[k]);
}

export function applyFx(stats, fx) {
  if (fx.s) for (const k in fx.s) applyPath(stats, k, () => clone(fx.s[k]));
  if (fx.a) for (const k in fx.a) applyPath(stats, k, (v) => (v || 0) + fx.a[k]);
  if (fx.m) for (const k in fx.m) applyPath(stats, k, (v) => (v || 0) * fx.m[k]);
}

// Stats for a tower from its own upgrades only (no buffs from neighbors).
export function baseStats(type, tiers) {
  const def = TOWERS[type];
  const s = clone(def.base);
  s.attacks = s.attacks !== false && s.kind !== 'none';
  s.camo = !!s.camo;
  s.target = s.target || 'first';
  // Apply set-ops in path order, but adds/multiplies after, so a later "set"
  // can't erase an earlier "add" from another path.
  const ups = [];
  for (let p = 0; p < 3; p++) for (let i = 0; i < tiers[p]; i++) ups.push(def.paths[p].ups[i]);
  for (const u of ups) if (u.fx.s) applyFx(s, { s: u.fx.s });
  for (const u of ups) applyFx(s, { a: u.fx.a, m: u.fx.m });
  if (s.attacks === undefined) s.attacks = true;
  return s;
}

// What happens if the player tries to upgrade `path` on a tower with `tiers`.
export function upgradeState(type, tiers, path) {
  const def = TOWERS[type];
  const cur = tiers[path];
  if (cur >= RULES.maxTier) return { ok: false, reason: 'max', up: null };
  const up = def.paths[path].ups[cur];
  const next = cur + 1;
  if (next > RULES.crossTierCap) {
    for (let p = 0; p < 3; p++) {
      if (p !== path && tiers[p] > RULES.crossTierCap) {
        return { ok: false, reason: 'crosspath', up, cost: up.cost };
      }
    }
  }
  // If another path is already past the cap, this path stops at the cap.
  return { ok: true, up, cost: up.cost, tier: next };
}

export function sellValue(tower) {
  return Math.floor(tower.spent * ECONOMY.sellRate);
}

export function tierLabel(tiers) { return tiers.join('-'); }
