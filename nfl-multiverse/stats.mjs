// Replays and branches retain the model in use when the parent was created.
export const modern = (d) => !d.universe || d.universe.model >= 7;
export function random(key) {
  let x = 1779033703;
  for (const c of String(key)) x = Math.imul(x ^ c.charCodeAt(0), 3432918353);
  return () => {
    x = (x + 0x6d2b79f5) | 0;
    let t = Math.imul(x ^ (x >>> 15), 1 | x);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function totals(games) {
  const all = {};
  for (const g of games)
    for (const [t, b] of Object.entries(g.box || {}))
      for (const [id, line] of Object.entries(b.lines)) {
        const r = (all[id] ??= { id, t, gp: 0 });
        r.t = t;
        r.gp++;
        for (const [k, v] of Object.entries(line)) r[k] = (r[k] || 0) + v;
      }
  return all;
}
export const playByPlay = (d) => !d.universe || d.universe.model >= 8;
// Late-game tactics and the ratings ceiling. Older commands keep their rules.
export const situational = (d) =>
  !d.universe || d.universe.model >= 12 || d.lateGameVersion === 12;
// Model 13: coordinator career paths and weekly staff refreshes.
export const staffPaths = (d) =>
  !d.universe || d.universe.model >= 13 || d.staffPathVersion === 13;
