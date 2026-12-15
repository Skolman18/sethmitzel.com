import { T, ABBRS } from "./standings.mjs";
export const dollars = 1e6;
export const cap2026 = 301.2 * dollars;
export const round = Math.round;
export const clamp = (x, min, max) => Math.min(max, Math.max(min, x));
export { money };
import { dollarsText as money } from "./format.mjs";
export const yearOf = (d) => d.off?.year || d.year || 2026;
const pools = new WeakMap();
export function indexPlayers(d) {
  const pool = Object.values(d.players).filter(
    (p) => p.status !== "Former" && p.status !== "Retired",
  );
  pools.set(d, pool);
}
export function indexRookie(d, p) {
  pools.get(d)?.push(p);
}
export const teamPlayers = (d, t) =>
  (pools.get(d) || Object.values(d.players)).filter(
    (p) => p.t === t && p.status !== "Former",
  );
export const note = (d, type, t, text, player) =>
  d.log.push({
    year: yearOf(d),
    stage: d.off?.phase || "Week " + d.current,
    type,
    t,
    text,
    id: player?.id,
  });
const maxShare = {
  QB: 0.21,
  RB: 0.061,
  WR: 0.13,
  TE: 0.074,
  OL: 0.105,
  DL: 0.14,
  LB: 0.091,
  DB: 0.106,
  K: 0.022,
  P: 0.016,
  LS: 0.006,
};
export function minimum(y, exp = 0) {
  const floor = [885, 1050, 1120, 1190, 1275, 1275, 1275, 1345];
  return round(
    ((floor[Math.min(7, exp)] || 885) + 45 * (Math.min(y, 2030) - 2026)) *
      1000 *
      1.05 ** Math.max(0, y - 2030),
  );
}
export function market(p, cap, y) {
  const talent = clamp((p.ovr - 59) / 32, 0, 1.06);
  const discount = clamp(
    1 - Math.max(0, p.age - (p.pos === "QB" ? 34 : 29)) * 0.06,
    0.55,
    1,
  );
  return Math.max(
    minimum(y, p.experience),
    round(
      (cap *
        (maxShare[p.pos] || 0.045) *
        talent ** (p.pos === "QB" ? 4.4 : 4.1) *
        discount) /
        50000,
    ) * 50000,
  );
}
// Ledger in dollars. Rows contain cap, salary, amortized bonus, outstanding salary guarantee and cash.
export function contract(
  p,
  year,
  length,
  apy,
  source = "Simulated",
  guaranteed = 0,
  voidYears = 0,
) {
  const rows = {},
    total = round(apy * length);
  const floors = Array.from({ length }, (_, i) =>
    minimum(year + i, (p.experience || 0) + i),
  );
  const spare = Math.max(0, total - floors.reduce((a, b) => a + b, 0));
  const bonus =
    length === 1
      ? 0
      : Math.min(
          spare,
          round(total * (source.includes("Rookie") ? 0.18 : 0.19)),
          guaranteed || spare,
        );
  let g = Math.max(0, guaranteed - bonus);
  const n = Math.min(5, length + voidYears);
  let remaining = spare - bonus;
  for (let i = 0; i < Math.max(n, length); i++) {
    const share =
      i >= n
        ? 0
        : Math.floor((bonus * (i + 1)) / n) - Math.floor((bonus * i) / n);
    const extra =
      i === length - 1
        ? remaining
        : Math.floor(((spare - bonus) * (i + 1) * 2) / (length * (length + 1)));
    const base = i < length ? floors[i] + extra : 0;
    remaining -= extra;
    rows[year + i] = [
      base + share,
      base,
      share,
      Math.min(base, g),
      base + (!i ? bonus : 0),
    ];
    g = Math.max(0, g - base);
  }
  return { rows, source, end: year + length - 1, apy, guaranteed };
}
export function openingDeal(p, league) {
  const raw = league.deals[p.id];
  if (raw) {
    const [team, start, avg, guarantee, rows, length] = raw;
    if (Object.keys(rows).length && team === T[p.t]?.name) {
      const end = Math.max(
        2026,
        ...Object.keys(rows)
          .filter((y) => rows[y][0] > 0 && rows[y][4] > 0)
          .map(Number),
      );
      return {
        rows: structuredClone(rows),
        source: "OTC · reported annual figures",
        end,
        apy: round(avg * dollars),
        guaranteed: round((guarantee || 0) * dollars),
      };
    }
    if (avg && length && start + length > 2026) {
      return contract(
        { ...p, experience: Math.max(0, p.experience - (2026 - start)) },
        start,
        length,
        round(avg * dollars),
        "OTC value · estimated split",
        round((guarantee || 0) * dollars),
      );
    }
  }
  return contract(
    p,
    2026,
    1,
    minimum(2026, p.experience),
    "Estimate · minimum",
  );
}
export function rookieDeal(p, pick, league, y, cap) {
  const nearest = Object.keys(league.scale)
    .map(Number)
    .sort((a, b) => Math.abs(a - pick) - Math.abs(b - pick))[0];
  const [avg, g] = league.scale[nearest],
    factor = (dollars * cap) / cap2026;
  return contract(
    p,
    y,
    4,
    round(avg * factor),
    "Rookie · projected from slot " + nearest,
    round(g * factor),
  );
}
export function hit(p, y) {
  return p.status === "DEV"
    ? Math.round(234000 * 1.05 ** (y - 2026))
    : p.deal?.rows[y]?.[0] || 0;
}
export function finances(d, t) {
  const y = yearOf(d),
    c = d.clubs[t];
  const list = teamPlayers(d, t)
    .map((p) => hit(p, y))
    .sort((a, b) => b - a);
  const payroll = (d.off ? list.slice(0, 51) : list).reduce((s, n) => s + n, 0);
  const limit = d.cap + c.roll,
    dead = c.dead[y] || 0;
  return { limit, payroll, dead, space: limit - payroll - dead };
}
export function accelerate(
  d,
  p,
  t,
  { june = false, trade = false, retired = false } = {},
) {
  const c = d.clubs[t],
    y = yearOf(d);
  if (!p.deal) return;
  for (const [yr, row] of Object.entries(p.deal.rows)) {
    if (+yr < y) continue;
    const key = june && +yr > y ? y + 1 : y;
    c.dead[key] = (c.dead[key] || 0) + row[2] + (trade || retired ? 0 : row[3]);
    if (trade) {
      if (+yr > p.deal.end) {
        delete p.deal.rows[yr];
        continue;
      }
      row[0] = Math.max(0, row[0] - row[2]);
      row[2] = 0;
    }
  }
  if (trade) p.deal.source = "Transferred · seller retains paid bonuses";
  else delete p.deal;
}
export function release(d, p, why, june = false) {
  const t = p.t;
  accelerate(d, p, t, { june });
  note(
    d,
    "Release",
    t,
    p.name + " released" + (june ? " after June 1" : "") + " · " + why,
    p,
  );
  p.lastTeam = t;
  p.t = null;
  p.status = "FA";
  p.unsigned = 0;
}
// Option and void rows can include nominal base salaries that are never paid.
// Only move salary when the reported cap charge actually covers it.
export function coveredSalary(row) {
  return !!row && row[1] > 0 && row[0] >= row[1] + row[2];
}
export function restructure(d, p, extend = false) {
  const y = yearOf(d),
    deal = p.deal,
    row = deal?.rows[y];
  if (!coveredSalary(row) || (!extend && deal.end <= y) || deal.reworked === y)
    return 0;
  const amount = round(
    (row[1] - minimum(y, p.experience)) * (extend ? 1 : 0.85),
  );
  if (amount < dollars) return 0;
  const years = extend ? 5 : Math.min(5, deal.end - y + 1);
  if (extend)
    for (let i = 1; i < years; i++) deal.rows[y + i] ??= [0, 0, 0, 0, 0];
  if (!Array.from({ length: years }, (_, i) => deal.rows[y + i]).every(Boolean))
    return 0;
  row[0] -= amount;
  row[1] -= amount;
  row[3] = Math.max(0, row[3] - amount);
  for (let i = 0; i < years; i++) {
    const extra =
      Math.floor((amount * (i + 1)) / years) - Math.floor((amount * i) / years);
    deal.rows[y + i][0] += extra;
    deal.rows[y + i][2] += extra;
  }
  deal.reworked = y;
  deal.source = "Restructured · simulated";
  const saved = amount - Math.floor(amount / years);
  note(
    d,
    "Restructure",
    p.t,
    p.name +
      " converted salary to bonus to open " +
      money(saved) +
      " of cap room.",
    p,
  );
  return saved;
}
export function ensureRoom(d, t, reserve = 0) {
  const y = yearOf(d);
  let space = finances(d, t).space;
  if (space >= reserve) return;
  const list = teamPlayers(d, t).sort((a, b) => hit(b, y) - hit(a, y));
  for (const p of list) {
    if (space >= reserve) return;
    space += restructure(d, p, space < 0 || !d.off);
  }
  for (const p of list) {
    if (space >= reserve) return;
    if (p.status === "DEV" || p.ovr > 88 || !p.deal || p.deal.end < y) continue;
    if (!d.off) continue;
    const penalty = Object.entries(p.deal.rows).reduce(
      (s, [k, row]) => s + (+k >= y ? row[2] + row[3] : 0),
      0,
    );
    if (hit(p, y) - penalty < 1.4 * dollars) continue;
    release(d, p, "to free cap space");
    space = finances(d, t).space;
  }
}
export function initFinance(d, league) {
  d.cap = cap2026;
  d.clubs = {};
  for (const t of ABBRS) {
    d.clubs[t] = { dead: {}, roll: 0 };
    for (const p of teamPlayers(d, t)) p.deal = openingDeal(p, league);
  }
}
