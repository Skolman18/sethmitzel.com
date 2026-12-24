import {
  candidateBonus,
  growthEnabled,
  strengths,
} from "./coaching-growth.mjs";
import profiles from "./coach-profiles.mjs";
import { ABBRS, standings } from "./standings.mjs";
import { random, staffPaths } from "./stats.mjs";
import { note, yearOf } from "./finance.mjs";

export const modernHiring = (d) =>
  !d.universe || d.universe.model >= 9 || d.hiringVersion === 9;
// Coordinator searches weighted toward the jobs that usually lead there.
const path = {
  OC: { QB: 5, PGC: 5, WR: 1, TE: 1, AHC: 0, RGC: -2, SOA: -2, AOC: -2 },
  DC: { DPGC: 5, DB: 4, LB: 4, AHC: 0, PGC: 5, S: 1, CB: 1, ILB: 0, DRGC: 0 },
  STC: { AST: 3 },
};
const pathBonus = (role, k) => path[role][k] ?? (role === "STC" ? 0 : -6);
const title = {
  HC: "Head Coach",
  OC: "Offensive Coordinator",
  DC: "Defensive Coordinator",
  STC: "Special Teams Coordinator",
};
const roleIndex = { HC: 3, OC: 4, DC: 5, STC: 6 };
const lanes = {
  OC: ["PGC", "QB", "RGC", "OL", "WR", "TE", "RB", "SOA", "AOC"],
  DC: [
    "DPGC",
    "DRGC",
    "DL",
    "LB",
    "DB",
    "EDGE",
    "ILB",
    "CB",
    "S",
    "SDA",
    "ADC",
    "DE",
  ],
  STC: ["AST", "STQC", "SSTA"],
};
const job = (d, t, k) => d.staff[t].find((row) => row[2] === k);
const history = (name) => (Object.hasOwn(profiles, name) ? profiles[name] : []);
const eligible = (row, role) => {
  const [name, label, k] = row;
  if (k === "AHC") return history(name)[8] === role;
  if (/defens|outside linebacker/i.test(label) && ["RGC", "PGC"].includes(k))
    return role === "DC";
  return lanes[role]?.includes(k);
};
// Shared titles such as "Pass Game Coordinator/Secondary" name their own side.
const defender =
  /defens|secondary|linebacker|defender|cornerback|safet|nickel|edge/i;
const suited = (row, role) =>
  ["RGC", "PGC", "SOA"].includes(row[2]) && defender.test(row[1])
    ? role === "DC"
    : eligible(row, role);
const years = (profile, k) => profile?.[roleIndex[k]] || 0;
// The profile fields are first season, NFL seasons, last season, HC/OC/DC/STC
// seasons, college HC seasons, specialty, recent team history and current HC tenure.
const interim = (row) => row?.[1]?.startsWith("Interim ");
const byName = (n) => "coach:" + n.toLowerCase().replace(/[^a-z0-9]/g, "");

export function interimReplacement(d, t, role, old) {
  const staff = d.staff[t];
  // Promote an assistant within the organization. Leave the permanent search to the offseason.
  const pool = staff.filter(
    (row) =>
      row !== old &&
      !Object.hasOwn(title, row[2]) &&
      (role === "HC"
        ? [
            "AHC",
            "SOA",
            "SDA",
            "PGC",
            "DPGC",
            "QB",
            "DL",
            "OL",
            "DB",
            "LB",
          ].includes(row[2])
        : eligible(row, role)),
  );
  const rank = ([n, , k]) =>
    (k === "AHC" ? 15 : 0) + (history(n)[1] || 0) + years(history(n), role) * 3;
  const row = pool.sort((a, b) => rank(b) - rank(a))[0];
  if (!row) return "Interim " + role + " · " + t;
  staff.splice(staff.indexOf(row), 1);
  return row[0];
}

function ratings(games) {
  const output = {};
  for (const t of ABBRS) {
    const rows = games.filter((g) => g.home === t || g.away === t);
    let offense = 0,
      defense = 0,
      special = 0;
    for (const g of rows) {
      const home = g.home === t,
        own = g.box[t].total,
        opp = g.box[home ? g.away : g.home].total;
      const points = (x, score) =>
        score - 6 * ((x.dtd || 0) + (x.sttd || 0)) - 2 * (x.safety || 0);
      offense += points(own, home ? g.hs : g.as);
      defense -= points(opp, home ? g.as : g.hs);
      special +=
        (own.fg || 0) -
        0.85 * (own.fga || 0) +
        0.08 * (own.inside || 0) +
        0.3 * ((own.sttd || 0) - (opp.sttd || 0));
    }
    output[t] = { OC: offense, DC: defense, STC: special };
  }
  const rank = Object.fromEntries(ABBRS.map((t) => [t, {}]));
  for (const k of Object.keys(lanes))
    [...ABBRS]
      .sort((a, b) => output[b][k] - output[a][k])
      .forEach((t, i) => (rank[t][k] = i + 1));
  return rank;
}
function remember(d, name, t, k) {
  const { year } = d;
  const bio = history(name);
  const book = d.coaching.people;
  const id = byName(name);
  const p = (book[id] ??= {
    nfl: Math.max(0, (bio[1] || 0) - (bio[2] === 2026 ? 1 : 0)),
    HC: 0,
    OC: 0,
    DC: 0,
    STC: 0,
    teams: { ...bio[9] },
    side: bio[8],
  });
  if (!p.last) for (const r of Object.keys(title)) p[r] = years(bio, r);
  if (p.last === year) return p;
  p.tenure =
    p.last === year - 1 && p.team === t && p.role === k ? p.tenure + 1 : 1;
  if (!p.last && year === 2026 && k === "HC" && bio[9]?.[t] === year)
    p.tenure = bio[10] || 1;
  p.nfl++;
  if (
    Object.hasOwn(title, k) &&
    !(year === 2026 && bio[2] === year && years(bio, k))
  )
    p[k]++;
  if (k === "OC" || k === "DC") p.side = k;
  p.start ??= year;
  p.last = year;
  p.team = t;
  p.role = k;
  p.teams[t] = year;
  return p;
}

export function hireStaff(d) {
  const year = d.year,
    next = yearOf(d),
    rand = random(d.seed + "/coaches/" + year);
  const reg = d.games.filter((g) => g.week <= 18);
  const { S, seeds } = standings(reg),
    playoffs = new Set(Object.values(seeds).flat());
  const rank = ratings(reg);
  const state = (d.coaching ??= {
    people: {},
    moves: [],
    retired: [],
    lastWins: {},
  });
  const people = state.people,
    person = (n) => people[byName(n)];
  const taken = new Set(),
    blocked = new Set(state.retired);
  const head = {},
    vacancies = [],
    assistants = [],
    moves = [];
  const fictional = random(d.seed + "/new-staff/" + year);
  const samples = Object.keys(profiles).filter((n) =>
    /^[A-Z][a-z]+ [A-Z][a-z]+$/.test(n),
  );
  const invent = () => {
    const pick = () =>
      samples[Math.floor(fictional() * samples.length)].split(" ");
    let n;
    do n = pick()[0] + " " + pick()[1];
    while (
      !available(n) ||
      person(n) ||
      inCollege.has(byName(n)) ||
      Object.hasOwn(profiles, n)
    );
    state.generated ??= [];
    state.generated.push(n);
    return n;
  };
  const college = d.league.collegeStaff.flatMap(([school, list]) =>
    list.map(([n, label, k]) => ({ n, label, k, school })),
  );
  const inCollege = new Set(college.map((c) => byName(c.n)));
  const hired = new Set();
  const paths = staffPaths(d);
  const fixed = (t, k) =>
    d.locks?.some(
      (e) =>
        e.kind === "coach" &&
        e.t === t &&
        e.role === k &&
        e.done &&
        e.year === next &&
        e.coach === job(d, t, k)?.[0],
    );
  const log = (t, text) => note(d, "Coaching", t, text);
  const move = (t, k, n, source, why, origin, prior) => {
    hired.add(byName(n));
    taken.add(byName(n));
    d.staff[t].unshift([n, title[k], k]);
    moves.push({
      year: next,
      t,
      k,
      n,
      source,
      why,
      origin,
      ...(paths && prior && { prior }),
    });
    log(t, n + " hired as " + k + " from " + source + ". " + why);
  };
  function remove(t, row, reason, retired = false) {
    const [n, , k] = row;
    d.staff[t].splice(d.staff[t].indexOf(row), 1);
    taken.delete(byName(n));
    if (retired) {
      blocked.add(byName(n));
      state.retired.push(byName(n));
    } else if (!n.startsWith("Interim "))
      d.bank.push([n, t + " " + k + " through " + year, k]);
    log(t, n + " " + reason);
  }
  const tenure = (n) => year - (history(n)[0] || person(n)?.start || year);
  const available = (n) =>
    !!n &&
    !taken.has(byName(n)) &&
    !blocked.has(byName(n)) &&
    !n.startsWith("Interim ");
  const choose = (pool) => {
    if (!pool.length) return null;
    // Sample in proportion to merit, with small variations between interviews.
    const peak = Math.max(...pool.map((x) => x.value));
    const weights = pool.map((x) => Math.exp((x.value - peak) / 5));
    let draw = rand() * weights.reduce((a, b) => a + b, 0);
    return pool.find((_, i) => (draw -= weights[i]) < 0) || pool.at(-1);
  };
  for (const t of ABBRS) {
    head[t] = job(d, t, "HC")?.[0];
    for (const [n, , k] of d.staff[t]) {
      taken.add(byName(n));

      remember(d, n, t, k);
    }
  }
  for (const t of ABBRS) {
    const hc = job(d, t, "HC"),
      w = S[t].rec.w;
    if (!hc) {
      vacancies.push(t);
      continue;
    }
    const p = person(hc[0]);
    const prior = state.lastWins[t];
    const success = playoffs.has(t);
    const firing = success
      ? 0
      : Math.max(
          0,
          Math.min(
            0.98,
            (w <= 4
              ? 0.92
              : w === 5
                ? 0.78
                : w === 6
                  ? 0.63
                  : w === 7
                    ? 0.39
                    : w === 8
                      ? 0.19
                      : 0.07) *
              (p.tenure === 1 ? 0.18 : p.tenure === 2 ? 0.85 : 1.15) *
              (prior >= 11 ? 0.65 : prior < 8 ? 1.12 : 1),
          ),
        );
    const retiring =
      tenure(hc[0]) >= 40 &&
      rand() < Math.min(0.85, 0.1 + (tenure(hc[0]) - 40) * 0.055);
    state.lastWins[t] = w;
    if (!fixed(t, "HC") && (interim(hc) || retiring || rand() < firing)) {
      remove(
        t,
        hc,
        interim(hc)
          ? "finished an interim stint."
          : retiring
            ? "retired after the season."
            : "dismissed after a " + w + "-win season.",
        retiring,
      );
      vacancies.push(t);
    }
  }
  // Search all NFL staffs before turning over the coordinators on losing teams.
  for (const t of vacancies.sort((a, b) => S[b].rec.w - S[a].rec.w)) {
    const promotion = [],
      veterans = [],
      collegeHeads = [];
    for (const a of ABBRS)
      for (const k of ["OC", "DC", "STC"]) {
        const row = job(d, a, k);
        if (!row || interim(row) || fixed(a, k) || hired.has(byName(row[0])))
          continue;
        const n = row[0],
          p = person(n),
          unit = rank[a][k];
        if (p.nfl < 3 || unit > 18 || tenure(n) > 43 || (a === t && unit > 6))
          continue;
        if (k === "STC" && (p.STC < 5 || unit > 4 || rand() > 0.09)) continue;
        if (p[k] < 2 && (unit > 7 || p.nfl < 5)) continue;
        promotion.push({
          n,
          k,
          a,
          row,
          unit,
          value:
            23 -
            unit +
            Math.min(5, p[k]) +
            Number(playoffs.has(a)) * 5 +
            (k === "OC" ? 3 : 0) +
            Math.min(3, p.HC) +
            Number(p.teams[t] < year) * 2,
        });
      }
    const seen = new Set();
    for (const [n, , k] of [...d.bank].reverse()) {
      const id = byName(n);
      if (seen.has(id)) continue;
      seen.add(id);
      if (k !== "HC" || !available(n) || inCollege.has(id) || tenure(n) > 42)
        continue;
      const p = person(n),
        bio = history(n);
      const last = p?.last || bio[2],
        exp = p?.HC || bio[3];
      if (
        !(exp >= 2) ||
        !(last >= year - 3) ||
        p?.team === t ||
        (!p && bio[9]?.[t] === last)
      )
        continue;
      if (p?.last === year && S[p.team].rec.w < 6) continue;
      veterans.push({
        n,
        last,
        exp,
        value: Math.min(9, exp) + 3 * (last - year) + (p ? S[p.team].rec.w : 7),
      });
    }
    for (const c of college) {
      const b = history(c.n);
      if (
        c.k === "HC" &&
        available(c.n) &&
        !person(c.n) &&
        b[7] >= 3 &&
        b[1] >= 3 &&
        b[2] >= year - 10 &&
        tenure(c.n) <= 40
      )
        collegeHeads.push({ ...c, value: b[1] + Math.min(6, b[7]) });
    }
    const draw = rand();
    const collegeHire = draw < 0.025 && choose(collegeHeads);
    const veteran =
      !collegeHire && (draw < 0.27 || !promotion.length) && choose(veterans);
    if (collegeHire) {
      const { n, school } = collegeHire;
      move(
        t,
        "HC",
        n,
        school + " HC",
        history(n)[1] +
          " prior NFL seasons and collegiate head coaching experience.",
        "collegeHC",
      );
    } else if (veteran) {
      move(
        t,
        "HC",
        veteran.n,
        "Former NFL head coach",
        veteran.exp +
          " NFL head coaching seasons. Last NFL season " +
          veteran.last +
          ".",
        "formerHC",
      );
    } else {
      const pool = promotion.length
        ? promotion
        : ABBRS.flatMap((a) =>
            ["OC", "DC"].flatMap((k) => {
              const row = job(d, a, k);
              return row &&
                !interim(row) &&
                !fixed(a, k) &&
                a !== t &&
                person(row[0])?.nfl >= 2
                ? [
                    {
                      n: row[0],
                      row,
                      a,
                      k,
                      unit: rank[a][k],
                      value: -rank[a][k],
                    },
                  ]
                : [];
            }),
          );
      const candidate = choose(pool);
      if (!candidate) throw Error("No qualified NFL head coach available.");
      const { n, a, k, row, unit } = candidate;
      d.staff[a].splice(d.staff[a].indexOf(row), 1);
      d.tree.push({
        year: next,
        coach: n,
        mentor: head[a] || "—",
        from: a,
        to: t,
      });
      move(
        t,
        "HC",
        n,
        a + " " + k,
        "No. " +
          unit +
          " " +
          {
            OC: "scoring offense",
            DC: "scoring defense",
            STC: "special teams unit",
          }[k] +
          " with " +
          S[a].rec.w +
          " wins.",
        k,
      );
    }
  }
  const openings = [];
  for (const t of ABBRS)
    for (const k of Object.keys(lanes)) {
      let row = job(d, t, k);
      if (row && fixed(t, k)) continue;
      const reset = vacancies.includes(t);
      const odds = reset
        ? k === "STC"
          ? 0.4
          : rank[t][k] <= 8
            ? 0.32
            : 0.77
        : rank[t][k] >= 26
          ? 0.51
          : rank[t][k] >= 20
            ? 0.18
            : 0.04;
      const retire = row && tenure(row[0]) >= 43 && rand() < 0.4;
      if (row && (interim(row) || retire || rand() < odds)) {
        remove(
          t,
          row,
          retire
            ? "retired."
            : interim(row)
              ? "finished an interim stint."
              : reset
                ? "departed after a head coaching change."
                : "released after the unit ranked No. " + rank[t][k] + ".",
          retire,
        );
        row = null;
      }
      if (!row) openings.push([t, k]);
    }
  for (const [t, k] of openings) {
    const boss = person(job(d, t, "HC")[0]),
      pool = [];
    for (const a of ABBRS)
      for (const row of d.staff[a]) {
        const [n, , role] = row,
          p = person(n);
        if (
          !p ||
          p.nfl < (paths ? 5 : 2) ||
          !(paths ? suited(row, k) : eligible(row, k)) ||
          hired.has(byName(n)) ||
          tenure(n) > 44
        )
          continue;
        const overlap = boss?.teams[a] === year && a !== t;
        const score =
          16 -
          rank[a][k] * 0.45 +
          Math.min(p.nfl, 10) * 0.7 +
          Math.min(p[k], 4) +
          (a === t ? 8 : 0) +
          (overlap ? 10 : 0) -
          (paths
            ? -pathBonus(k, role)
            : Math.max(0, lanes[k].indexOf(role)) * 0.65);
        pool.push({
          n,
          a,
          row,
          role,
          value: score,
          why:
            a === t
              ? "Internal promotion."
              : overlap
                ? "Worked with the new head coach at " + a + "."
                : a +
                  " ranked No. " +
                  rank[a][k] +
                  " in " +
                  {
                    OC: "offensive scoring",
                    DC: "scoring defense",
                    STC: "special teams",
                  }[k] +
                  ".",
        });
      }
    const seen = new Set();
    for (const [n, source, role] of [...d.bank].reverse()) {
      const id = byName(n);
      if (seen.has(id)) continue;
      seen.add(id);
      if (!available(n) || inCollege.has(id) || tenure(n) > 44) continue;
      const p = person(n),
        b = history(n);
      const exp = p?.[k] || years(b, k);
      if (
        !(exp || (role === "HC" && (p?.side || b[8]) === k)) ||
        (p?.last || b[2] || 0) < year - 3 ||
        p?.team === t
      )
        continue;
      // Long-time head coaches rarely step back into a coordinator job.
      if (paths && (p?.HC ?? b[3] ?? 0) >= 8) continue;
      pool.push({
        n,
        source,
        role,
        value: (paths ? 23 : 22) + Math.min(exp, 5),
        why: "Prior NFL " + (exp ? k : "head coaching") + " experience.",
      });
    }
    if (growthEnabled(d) && d.players) {
      const difference = strengths(
        Object.values(d.players).filter((p) => p.t === t),
      )[k];
      for (const candidate of pool) {
        const { fit, bonus } = candidateBonus(d, k, candidate.n, difference);
        candidate.value += bonus;
        if (fit >= 0.2) candidate.why += " Scheme matches the roster.";
      }
    }
    const best = choose(pool);
    if (!best) throw Error("No qualified " + k + " for " + t);
    const { n, a, row, source, role, why } = best;
    if (row) {
      d.staff[a].splice(d.staff[a].indexOf(row), 1);
      assistants.push([a, row]);
    }
    move(
      t,
      k,
      n,
      a ? a + " " + role : source,
      why,
      row ? "assistant" : "veteran",
      row?.[1],
    );
  }
  // Most staffs refill with NFL coaches who are out of work. Some hire from college.
  const veteran = (k, side) => {
    const near = (role) =>
      role === side ? 3 : role === k ? 4 : lanes[side].includes(role) ? 1 : 0;
    const pool = d.bank
      .map(([n, source, role]) => ({ n, source, value: near(role) }))
      .filter(
        (c) =>
          c.value &&
          available(c.n) &&
          !inCollege.has(byName(c.n)) &&
          (history(c.n)[1] || person(c.n)?.nfl) &&
          (person(c.n)?.HC || 0) < 3 &&
          tenure(c.n) < 39,
      );
    return pool.length && choose(pool);
  };
  // College coordinators enter through position and assistant jobs, never the HC pool.
  const used = new Set(Object.keys(people));
  for (const [t, [, label, k]] of assistants) {
    const side =
      lanes.DC.includes(k) || /defens|lineback/i.test(label) ? "DC" : "OC";
    const special = lanes.STC.includes(k);
    const route = paths ? rand() : 1;
    const back = paths && route >= 0.2 && veteran(k, special ? "STC" : side);
    if (back) {
      taken.add(byName(back.n));
      d.staff[t].push([back.n, label, k]);
      log(t, back.n + " joined as " + label + ". " + back.source + ".");
      continue;
    }
    const pool = college.filter(
      (c) =>
        !special &&
        (!paths || route < 0.2) &&
        c.k === side &&
        available(c.n) &&
        !used.has(byName(c.n)) &&
        tenure(c.n) < 39,
    );
    const recruit = pool[Math.floor(rand() * pool.length)];
    const n = recruit?.n || invent();
    taken.add(byName(n));
    const feeder = {
      QB: "AQB",
      WR: "AWR",
      OL: "AOL",
      DL: "ADL",
      LB: "ALB",
      DB: "ADB",
      RB: "ARB",
      TE: "ATE",
      PGC: "QB",
      DPGC: "DB",
      RGC: "OL",
      DRGC: "DL",
    }[k];
    const junior =
      feeder &&
      d.staff[t].find(
        (x) =>
          x[2] === feeder && !hired.has(byName(x[0])) && person(x[0])?.nfl >= 2,
      );
    const refill = junior ? junior.slice(1) : [label, k];
    if (junior) {
      junior[1] = label;
      junior[2] = k;
      hired.add(byName(junior[0]));
      log(t, junior[0] + " promoted internally to " + label + ".");
    }
    d.staff[t].push([n, ...refill]);
    log(
      t,
      n +
        " joined as " +
        refill[0] +
        (recruit ? " from " + recruit.school : " through staff development") +
        ".",
    );
  }
  // Active coaches cannot appear as available free agents.
  const names = new Set();
  d.bank = d.bank
    .slice()
    .reverse()
    .filter(([n]) => {
      if (!available(n) || names.has(byName(n))) return false;
      names.add(byName(n));
      return true;
    })
    .reverse();
  state.moves.push(...moves);
  d.staffDate = "Simulated " + next;
}
