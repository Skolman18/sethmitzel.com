import { locks } from "./control.mjs";
import { standings, CONFS, T, ABBRS } from "./standings.mjs";
import { random, totals } from "./stats.mjs";

export const calendar = { proBowl: 16, allPro: 18, honors: 21, superBowl: 22 };
export const proSlots = {
  QB: 3,
  RB: 3,
  FB: 1,
  WR: 4,
  TE: 2,
  T: 3,
  G: 3,
  C: 2,
  DE: 3,
  DT: 3,
  OLB: 3,
  ILB: 2,
  CB: 4,
  FS: 1,
  SS: 2,
  K: 1,
  P: 1,
  LS: 1,
  Returner: 1,
  ST: 1,
};
const apSlots = {
  QB: 1,
  RB: 1,
  FB: 1,
  WR: 3,
  TE: 1,
  T: 2,
  G: 2,
  C: 1,
  EDGE: 2,
  DT: 2,
  LB: 3,
  CB: 2,
  Slot: 1,
  S: 2,
  K: 1,
  P: 1,
  LS: 1,
  KR: 1,
  PR: 1,
  ST: 1,
};
export const winner = (g) =>
  g.hs === g.as ? null : g.hs > g.as ? g.home : g.away;
export function schedule(d, w) {
  const { seeds } = standings(d.games);
  const add = (away, home) =>
    d.games.push({
      id: (d.year || 2026) + "_" + w + "_" + away + "_" + home,
      away,
      home,
      week: w,
      neutral: w === calendar.superBowl,
    });
  const prior = d.games.filter((g) => g.week === w - 1).map(winner);
  if (w === calendar.superBowl) {
    add(prior[0], prior[1]);
    return;
  }
  for (const c of CONFS) {
    const s = seeds[c];
    if (w === 19) {
      for (let i = 1; i <= 3; i++) add(s[7 - i], s[i]);
      continue;
    }
    const alive = s.filter((t, i) => prior.includes(t) || (w === 20 && !i));
    while (alive.length) add(alive.pop(), alive.shift());
  }
}
function performance(p, l = {}) {
  const x = (k) => l[k] || 0;
  const pass =
    x("pass") / 110 + 1.6 * x("ptd") - 1.8 * x("int") - 0.21 * x("taken");
  const skill =
    (x("ry") + x("yards")) / 32 + 2.7 * (x("td") + x("rtd")) - 2 * x("fum");
  const defense =
    x("tkl") * 0.24 +
    x("tfl") * 0.8 +
    x("sack") * 3.4 +
    x("pick") * 7 +
    x("pd") * 1.4 +
    x("ff") * 3 +
    x("dtd") * 5;
  const special = x("ky") / 24 + x("py") / 12 + 10 * x("sttd");
  const role = p.role;
  let merit =
    role === "QB"
      ? pass + skill
      : role === "K"
        ? x("fg") * 4 - x("fga") * 2.5 + x("xp") * 0.3
        : role === "P"
          ? x("inside") + x("puntY") / Math.max(x("punt"), 1)
          : p.pos === "OL" || p.pos === "LS"
            ? p.ovr * 0.62 + p.snaps / 60
            : role === "FB"
              ? p.ovr * 0.46 + skill
              : Math.max(skill, defense);
  return { ...p, merit, skill, defense, special, l };
}
function eligible(p, role) {
  if (role === "ST") return p.st > 45 && !["K", "P", "LS"].includes(p.role);
  if (role === "Returner") return p.special > 0;
  if (role === "KR" || role === "PR") return p.l[role.toLowerCase()] > 0;
  if (role === "Slot") return p.role === "CB";
  if (role === "EDGE") return p.role === "DE" || p.role === "OLB";
  if (role === "LB") return ["ILB", "MLB", "LB"].includes(p.role);
  if (role === "S") return ["FS", "SS", "S"].includes(p.role);
  return (
    ({ NT: "DT", MLB: "ILB", LB: "ILB", S: "FS" }[p.role] || p.role) === role
  );
}
const descending = (a, b) => b.points - a.points || b.first - a.first;
function positionVote(pool, role, count, pro, rng) {
  const candidates = pool
    .filter((p) => eligible(p, role))
    .map((p) => {
      const score =
        role === "ST"
          ? p.st / 6 + (p.l.tkl || 0) * 0.05
          : role === "PR"
            ? (p.l.py || 0) / 10
            : role === "KR"
              ? (p.l.ky || 0) / 20
              : role === "Returner"
                ? p.special
                : p.merit;
      return {
        id: p.id,
        score,
        ovr: p.ovr,
        points: 0,
        first: 0,
        votes: [0, 0, 0],
      };
    });
  // Three equally weighted panels. AP ballots give 3 points for first and 1 for second.
  for (let j = 0; j < (pro ? 3 : 50); j++) {
    const weight = pro ? [0.7, 0.28, 0.17][j] : 0.12;
    let ballot = candidates
      .map((c) => ({
        c,
        v: c.score + c.ovr * weight + (rng() - 0.5) * (pro ? 7 : 16),
      }))
      .sort((a, b) => b.v - a.v);
    ballot.forEach(({ c }, i) => {
      if (pro) {
        c.votes[j] = ballot.length - i;
        c.points += c.votes[j];
      } else if (i < count * 2) {
        c.points += i < count ? 3 : 1;
        if (i < count) c.first++;
      }
    });
  }
  return candidates
    .sort(descending)
    .map(({ id, first, points, votes }) => ({ id, first, points, votes }));
}
function selections(d, pool, conference) {
  const pro = !!conference,
    slots = pro ? proSlots : apSlots;
  const rows = [];
  for (const [role, n] of Object.entries(slots)) {
    let candidates = pool.filter(
      (p) => !conference || T[p.t].conf === conference,
    );
    if (role === "Slot")
      candidates = candidates.filter(
        (p) =>
          !rows.some(
            (r) =>
              r.role === "CB" && r.picks.slice(0, 6).some((x) => x.id === p.id),
          ),
      );
    const guarantees = locks(d).filter(
      (e) =>
        e.kind === (pro ? "pro" : "ap") &&
        candidates.some((p) => p.id === e.id && eligible(p, role)) &&
        !["Slot", "ST", "Returner", "KR", "PR"].includes(role),
    );
    if (guarantees.length > n)
      throw Error("Too many locks for the " + role + " ballot.");
    if (guarantees.length)
      candidates = candidates.map((p) =>
        guarantees.some((e) => e.id === p.id) ? { ...p, merit: 10000 } : p,
      );
    const picks = positionVote(
      candidates,
      role,
      n,
      pro,
      random(d.seed + role + (conference || "AP")),
    );
    rows.push({ role, n, picks: pro ? picks : picks.slice(0, n * 3) });
  }
  return rows;
}
function replacements(d) {
  const finalists = d.games.filter((g) => g.week === 21).map(winner);
  for (const c of CONFS)
    for (const row of d.pro[c]) {
      const rng = random(d.seed + c + row.role + "alternate");
      const reason = (p) =>
        finalists.includes(p.t)
          ? "Super Bowl"
          : p.status === "RES" || p.weeks > 0
            ? "Injured"
            : rng() < 0.045
              ? "Withdrew"
              : "";
      let index = row.n;
      for (const orig of row.picks.slice(0, row.n)) {
        orig.out = reason(d.players[orig.id]);
        if (!orig.out) continue;
        while (index < row.picks.length) {
          const alt = row.picks[index++];
          alt.out = reason(d.players[alt.id]);
          if (!alt.out) {
            alt.replaces = orig.id;
            break;
          }
        }
      }
    }
}
function award(d, title, list, points = [10, 5, 3, 2, 1], voters = 50) {
  const rng = random(d.seed + "vote" + title);
  const guarantee = locks(d).find((e) => e.prize === title);
  if (guarantee) {
    let target = list.find((x) =>
      guarantee.id ? x.id === guarantee.id : x.t === guarantee.t,
    );
    if (!target && guarantee.id) {
      target = { id: guarantee.id, t: guarantee.t };
      list.push(target);
    }
    if (!target) throw Error("Missing candidate for " + title);
    target.score = Math.max(10, ...list.map((p) => p.score || 0)) * 2.4;
  }
  const sorted = list
    .filter((x) => Number.isFinite(x.score))
    .sort((a, b) => b.score - a.score)
    .slice(0, 12);
  const scores = sorted.map((p) => ({ ...p, points: 0, first: 0 }));
  if (!scores.length) throw Error("No candidates for " + title);
  for (let i = 0; i < voters; i++) {
    const ballot = scores
      .map((p) => ({
        p,
        v:
          p.score +
          (rng() + rng() - 1) * Math.max(2, Math.abs(scores[0].score) * 0.26),
      }))
      .sort((a, b) => b.v - a.v);
    ballot.slice(0, points.length).forEach(({ p }, j) => {
      p.points += points[j];
      if (!j) p.first++;
    });
  }
  d.awards[title] = scores
    .sort(descending)
    .filter((p, i) => i < 5 || p.points > 0);
}
function honors(d, pool, games) {
  const { S, seeds } = standings(games);
  const wins = (t) => S[t].rec.w;
  const seeded = (t) => seeds[T[t].conf].indexOf(t);
  d.awards = {};
  const elect = (title, ps, f) =>
    award(
      d,
      title,
      ps.map((p) => ({ id: p.id, t: p.t, score: f(p) })),
    );
  const rookie = (p) => p.year === String(d.year || 2026);
  const defense = pool.filter((p) => ["LB", "DL", "DB"].includes(p.pos));
  const offense = pool.filter((p) => ["WR", "TE", "RB", "QB"].includes(p.pos));
  const bonus = (p) => wins(p.t) * 1.8;
  elect(
    "MVP",
    offense,
    (p) =>
      p.merit * (p.pos === "QB" ? 1 : d.year > 2026 ? 0.455 : 0.51) +
      wins(p.t) * 4 +
      ([0, 1].includes(seeded(p.t)) ? 21 : 0),
  );
  elect(
    "Offensive Player of the Year",
    offense,
    (p) => p.merit * (p.pos === "QB" ? 0.95 : 1) + bonus(p) * 0.4,
  );
  elect(
    "Defensive Player of the Year",
    defense,
    (p) => p.defense + bonus(p) * 0.5,
  );
  elect(
    "Offensive Rookie of the Year",
    offense.filter(rookie),
    (p) => p.merit + bonus(p) * 0.5,
  );
  elect(
    "Defensive Rookie of the Year",
    defense.filter(rookie),
    (p) => p.defense + bonus(p) * 0.4,
  );
  elect(
    "Comeback Player of the Year",
    pool.filter((p) => p.priorOut >= 4 && !rookie(p)),
    (p) => p.merit + p.priorOut * 2 + bonus(p) * 0.4,
  );
  const staff = [];
  for (const t of ABBRS)
    for (const [name, job, role] of d.staff[t]) {
      if (!["HC", "OC", "DC", "STC"].includes(role)) continue;
      const improvement = wins(t) - (d.priorWins[t] || 0);
      const unit =
        role === "OC" ? S[t].pf : role === "DC" ? 800 - S[t].pa : 400;
      staff.push({
        name,
        t,
        job,
        role,
        score:
          role === "HC"
            ? wins(t) * 5 + improvement * 3
            : unit / 8 + 2 * wins(t),
      });
    }
  award(
    d,
    "Coach of the Year",
    staff.filter((x) => x.role === "HC"),
  );
  award(
    d,
    "Assistant Coach of the Year",
    staff.filter((x) => x.role !== "HC"),
  );
  // Community activity isn't in nflverse. Simulate one nomination per club without inventing biographical claims.
  const rng = random(d.seed + "community");
  elect(
    "Walter Payton Man of the Year",
    ABBRS.map(
      (t) =>
        pool.filter((p) => p.t === t).sort((a, b) => b.ovr - a.ovr)[
          Math.floor(rng() * 10)
        ],
    ),
    (p) => rng() * 70 + p.ovr * 0.3,
  );
}
export function vote(d, w) {
  if (!Object.values(calendar).includes(w)) return;
  if (w === calendar.superBowl) {
    const g = d.games.at(-1),
      t = winner(g);
    const list = Object.entries(g.box[t].lines).map(([id, l]) => {
      const p = performance(d.players[id], l);
      return {
        id,
        t,
        score: Math.max(
          p.skill,
          p.defense * 0.8,
          p.pos === "QB" ? p.merit : 0,
          (l.fg || 0) * 1.3,
        ),
      };
    });
    award(d, "Super Bowl MVP", list, [1], 20);
    return;
  }
  const games = d.games.filter((g) => g.week <= Math.min(w, 18));
  const all = totals(games);
  const pool = Object.values(d.players)
    .filter(
      (p) =>
        T[p.t] &&
        p.status !== "Former" &&
        p.status !== "DEV" &&
        (p.snaps || all[p.id]),
    )
    .map((p) => performance(p, all[p.id]));
  if (w === calendar.proBowl)
    d.pro = Object.fromEntries(CONFS.map((c) => [c, selections(d, pool, c)]));
  if (w === calendar.allPro) d.ap = selections(d, pool);
  if (w === calendar.honors) {
    replacements(d);
    honors(d, pool, games);
  }
}
