import { gamePlan, tendency } from "./playbook.mjs";
import { random } from "./stats.mjs";

const roles = ["HC", "OC", "DC", "STC"];
const clamp = (x, lo = -1, hi = 1) => Math.min(hi, Math.max(lo, x));
const key = (n) => "coach:" + n.toLowerCase().replace(/[^a-z0-9]/g, "");
export const growthEnabled = (d) =>
  !d.universe || d.universe.model >= 11 || d.growthVersion === 11;
export const grade = (d, n) =>
  (n && d.coachGrades?.[key(n)]) || { rating: 70, change: 0, years: 0 };
export function staffNames(d, t) {
  return Object.fromEntries(
    roles.map((k) => [k, d.staff[t].find((c) => c[2] === k)?.[0]]),
  );
}
export function trackStaff(d, g) {
  const history = (d.seasonStaff ??= {});
  history[g.id] = Object.fromEntries(
    [g.home, g.away].map((t) => [t, staffNames(d, t)]),
  );
}
const positionRole = (pos) =>
  ["DB", "DL", "LB"].includes(pos)
    ? "DC"
    : ["K", "P", "LS"].includes(pos)
      ? "STC"
      : "OC";

function teaching(name, pos) {
  return name ? (random(name + "/teaching/" + pos)() - 0.5) * 0.8 : 0;
}
export function specialties(role, name) {
  return [
    "QB",
    "RB",
    "WR",
    "TE",
    "OL",
    "DL",
    "LB",
    "DB",
    "K",
    "P",
    "LS",
  ].filter((pos) => positionRole(pos) === role && teaching(name, pos) > 0.15);
}

// Use completed regular-season appearances, including games before trades.
// Evaluate the outgoing staff before next year's manual hires and carousel.
export function reviewStaff(d) {
  if (!growthEnabled(d) || d.reviewYear === d.year) return;
  const totals = new Map(),
    reps = new Map();
  const rates = {};
  for (const g of d.games) {
    if (g.week > 18 || !g.box) continue;
    for (const t of [g.home, g.away]) {
      const home = t === g.home,
        own = g.box[t],
        other = g.box[home ? g.away : g.home].total;
      const staff = d.seasonStaff?.[g.id]?.[t] ?? staffNames(d, t);
      const points = (s, x) =>
        s - 6 * ((x.dtd || 0) + (x.sttd || 0)) - 2 * (x.safety || 0);
      const a = home ? g.hs : g.as,
        b = home ? g.as : g.hs,
        x = own.total;
      const performance = {
        HC: Math.sign(a - b),
        OC: (points(a, x) - 21) / 10,
        DC: (21 - points(b, other)) / 10,
        STC:
          (x.fg || 0) -
          0.85 * (x.fga || 0) +
          0.08 * ((x.inside || 0) - 1.5) +
          0.5 * ((x.sttd || 0) - (other.sttd || 0)),
      };
      for (const role of roles) {
        const name = staff[role];
        if (!name) continue;
        const id = key(name),
          r = totals.get(id) ?? { games: 0, value: 0 };
        r.games++;
        r.value += clamp(performance[role]);
        totals.set(id, r);
      }
      for (const id of Object.keys(own.lines)) {
        const p = d.players[id];
        if (!p) continue;
        const role = positionRole(p.pos),
          n = staff[role];
        const trait = teaching(n, p.pos);
        const influence =
          (grade(d, staff.HC).rating - 70) * 0.02 +
          (grade(d, n).rating - 70) * 0.04 +
          trait;
        const row = reps.get(id) ?? { games: 0, total: 0 };
        row.games++;
        row.total += influence;
        reps.set(id, row);
      }
    }
  }
  for (const [id, r] of reps)
    rates[id] = clamp(r.total / Math.max(8, r.games), -0.85, 0.85);
  d.mentoring = rates;
  const book = (d.coachGrades ??= {});
  for (const [id, r] of totals) {
    const old = book[id] ?? { rating: 70, years: 0 };
    const change = clamp(
      Math.round((r.value * 7 - (old.rating - 70) * 0.12 * r.games) / 17),
      -4,
      4,
    );
    const rating = clamp(old.rating + change, 55, 85);
    book[id] = {
      rating,
      change: rating - old.rating,
      years: old.years + 1,
      year: d.year,
      games: r.games,
    };
  }
  d.reviewYear = d.year;
  delete d.seasonStaff;
}

// Compare the strengths of likely starters. A balanced playbook has no fit penalty.
export function strengths(roster) {
  const players = roster
    .filter((p) => ["ACT", "INA"].includes(p.status))
    .sort((a, b) => b.ovr - a.ovr);
  function unit(pos, n, attr) {
    const group = players.filter((p) => p.pos === pos).slice(0, n);
    return group.length
      ? group.reduce((sum, p) => sum + (p.attributes?.[attr] ?? p.ovr), 0) /
          group.length
      : 75;
  }
  const pass =
    (unit("QB", 1, "Accuracy") +
      unit("WR", 3, "Separation") +
      unit("OL", 5, "Pass blocking")) /
    3;
  const run = (unit("RB", 1, "Rushing") + unit("OL", 5, "Run blocking")) / 2;
  return {
    OC: pass - run,
    DC: unit("DL", 4, "Pressure") - unit("DB", 5, "Coverage"),
    STC: unit("K", 1, "Accuracy") - unit("P", 1, "Placement"),
  };
}
export function schemeFit(difference, score) {
  return clamp(difference / 10) * score;
}
export function candidateBonus(d, role, name, difference) {
  const fit = schemeFit(difference, tendency(role, name).score);
  return { fit, bonus: fit * 4 + (grade(d, name).rating - 70) * 0.3 };
}
export function staffImpact(d, t, roster, plan = gamePlan(d, t)) {
  const diff = strengths(roster),
    names = staffNames(d, t);
  const result = { HC: { name: names.HC, ...grade(d, names.HC) } };
  for (const role of ["OC", "DC", "STC"]) {
    const name = names[role],
      history = grade(d, name);
    const fit = schemeFit(diff[role], plan[role].score);
    const skill =
      (history.rating - 70) * 0.045 + (result.HC.rating - 70) * 0.025;
    // Existing opening form includes the original scheme.
    const active = (d.year ?? 2026) > 2026 || plan[role].shift !== 0;
    result[role] = {
      name,
      ...history,
      fit,
      difference: diff[role],
      effect: active && name ? clamp(skill + 0.7 * fit) : 0,
    };
  }
  return result;
}
