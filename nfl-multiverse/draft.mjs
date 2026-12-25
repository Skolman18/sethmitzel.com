import { modern, playByPlay } from "./stats.mjs";
import { ABBRS, T, standings } from "./standings.mjs";
import { winner } from "./honors.mjs";
import { random } from "./stats.mjs";
import { shuffle } from "./schedule.mjs";
import {
  indexRookie,
  clamp,
  round,
  rookieDeal,
  contract,
  minimum,
  note,
  teamPlayers,
} from "./finance.mjs";

export const slots = {
  QB: 3,
  RB: 4,
  WR: 6,
  TE: 3,
  OL: 9,
  DL: 9,
  LB: 6,
  DB: 10,
  K: 1,
  P: 1,
  LS: 1,
};
export const starters = {
  QB: 1,
  RB: 1,
  WR: 3,
  TE: 1,
  OL: 5,
  DL: 4,
  LB: 3,
  DB: 4,
  K: 1,
  P: 1,
  LS: 1,
};
const roles = {
  QB: ["QB"],
  RB: ["RB", "RB", "RB", "RB", "RB", "RB", "FB"],
  WR: ["WR"],
  TE: ["TE"],
  OL: ["T", "G", "C", "G", "T"],
  DL: ["DE", "DT", "DE", "DT"],
  LB: ["ILB", "OLB"],
  DB: ["CB", "SS", "CB", "FS"],
  K: ["K"],
  P: ["P"],
  LS: ["LS"],
};
const map = {
  PK: "K",
  EDGE: "DL",
  OT: "OL",
  G: "OL",
  C: "OL",
  FB: "RB",
  DT: "DL",
  DE: "DL",
  NT: "DL",
  S: "DB",
  CB: "DB",
};
export const pick = (arr, r) => arr[Math.floor(r() * arr.length)];
const descending = (a, b) =>
  b.grade - a.grade || (a.consensus || 0) - (b.consensus || 0);
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
export function importBoard(text, board) {
  const entries = text.trim().split(/\r?\n/),
    order = [],
    unmatched = [];
  for (const entry of entries) {
    const fields = entry
      .replaceAll('"', "")
      .split(",")
      .map((s) => s.trim());
    const name = fields
      .find((s) => /[a-z]/i.test(s))
      ?.replace(/^\d+[.)\s]+/, "");
    if (!name || /^(player|name|player name)$/i.test(name)) continue;
    let matches = board.filter((p) => norm(p.name) === norm(name));
    if (matches.length > 1)
      matches = matches.filter((p) =>
        fields.some((s) => norm(s) === norm(p.college)),
      );
    if (matches.length === 1) {
      if (!order.includes(matches[0].id)) order.push(matches[0].id);
    } else unmatched.push(name);
  }
  return { order, unmatched };
}
// Prospect rows from late 2026 on can carry a scouting rank, a status and a
// precise position. Older universes replay from files without them.
export const scouted = (data) => data.prospects.some((p) => p[8]);
// How strong each program is, from how many ranked players it has.
function programs(data) {
  const n = {};
  for (const p of data.prospects)
    if (p[8] && p[8] <= 300) n[p[2]] = (n[p[2]] || 0) + 1;
  return n;
}
export function buildBoard(d, data, year) {
  // An older universe can adopt the real rankings for its 2027 class.
  const adopted = d.rankedBoard === year;
  const real = scouted(data) || adopted;
  const r = random(d.seed + "/scouting/" + year);
  const ps = [];
  if (year <= 2030) {
    for (const [
      i,
      name,
      college,
      role,
      level,
      height,
      weight,
      score,
      board = 0,
      status = "",
      precise = "",
    ] of data.prospects) {
      // Project early declarations from production. No prospect appears twice.
      const early =
        random(d.seed + "/declare/" + i)() <
        Math.min(0.64, 0.2 + score * 0.012);
      let eligible = level === 4 ? 2027 : 2031 - level - (early ? 1 : 0);
      // Real rankings decide who is in the 2027 class.
      if (real) {
        if (board) eligible = 2027;
        else if (status === "Returning") eligible = 2028;
        else if (level < 4) eligible = Math.max(2028, eligible);
      }
      const assigned = Object.entries(d.boards || {}).find(([, ids]) =>
        ids.includes("cfb-" + i),
      );
      if (
        (assigned ? Number(assigned[0]) : eligible) !== year ||
        d.players["cfb-" + i]
      )
        continue;
      const pos = map[role] || role;
      if (!Object.hasOwn(slots, pos)) continue;
      const fit =
        precise ||
        (roles[pos].includes(role) && role !== pos
          ? role
          : pick(roles[pos], r));
      ps.push({
        id: "cfb-" + i,
        name,
        college,
        role: fit,
        pos,
        height,
        weight,
        age: 18 + level + year - 2027,
        level,
        score,
        ...(board ? { consensus: board } : {}),
        ...(status ? { status } : {}),
      });
    }
  } else {
    const pool = data.prospects;
    const first = pool.map((p) => p[1].split(" ")[0]),
      last = pool.map((p) => p[1].split(" ").slice(1).join(" "));
    const names = new Set(pool.map((p) => p[1]));
    const groups = Object.fromEntries(
      Object.keys(slots).map((pos) => [
        pos,
        pool.filter((p) => (map[p[3]] || p[3]) === pos),
      ]),
    );
    for (const [pos, n] of Object.entries(slots))
      for (let i = 0; i < n * 24; i++) {
        let name;
        do {
          name = pick(first, r) + " " + pick(last, r);
        } while (names.has(name));
        names.add(name);
        const group = groups[pos];
        const sample = pick(group, r);
        ps.push({
          id: "gen-" + year + "-" + ps.length,
          name,
          college: sample[2],
          role: pick(roles[pos], r),
          pos,
          height: sample[5],
          weight: sample[6],
          age: 21 + Math.floor(3 * r()),
          fictional: true,
          score: r() * 16,
        });
      }
  }
  const manual = d.boards?.[year] || [];
  const strength = real && year <= 2030 ? programs(data) : {};
  if (adopted)
    for (const p of ps) {
      const i = manual.indexOf(p.id);
      if (i >= 0) p.consensus = i + 1;
    }
  for (const p of ps) {
    const film = r() + r() + r();
    p.scout =
      film +
      Math.min(p.score, 27) * 0.073 +
      Math.min(6, strength[p.college] || 0) * 0.25 +
      (p.status === "Returning" ? 1.5 : 0);
  }
  // Normalize across positions. Counting stats are sparse for linemen.
  for (const pos in slots) {
    const group = ps
      .filter((p) => p.pos === pos)
      .sort((a, b) => b.scout - a.scout);
    group.forEach((p, i) => {
      const index = manual.indexOf(p.id);
      p.grade =
        index >= 0 && !adopted
          ? 5000 - index
          : round(
              100 -
                18 * Math.log1p((i + r()) / slots[pos]) +
                r() * 6 -
                (slots[pos] === 1 ? 46 : 0) -
                (p.role === "FB" ? 26 : 0),
            );
      if ((index < 0 || adopted) && p.consensus)
        p.grade = round(99 - 8 * Math.log((6 + p.consensus) / 7));
      else if (index < 0 && real && year === 2027)
        p.grade = round(Math.min(56, p.grade * 0.55));
    });
  }
  return ps.sort(descending).map((p, i) => ({ ...p, rank: i + 1 }));
}
// Scouts' opinion of a ranked prospect counts as much as where he was picked,
// so reaching for a long shot in round one does not turn him into a star.
const tiers = [32, 64, 100, 135, 175, 215, 257];
function talentRound(x, roundNo, number) {
  if (!x.consensus) return roundNo;
  const spot = (x.consensus + (number || 300)) / 2;
  return tiers.findIndex((n) => spot <= n) + 1;
}
export function draftOrder(d, y = d.year + 1) {
  const { S, rank } = standings(d.games);
  const elimination = Object.fromEntries(ABBRS.map((t) => [t, 0]));
  for (const g of d.games.filter((g) => g.week > 18 && g.hs != null)) {
    elimination[g.home] = elimination[g.away] = g.week;
    if (g.week === 22) elimination[winner(g)]++;
  }
  const sorted = ABBRS.slice().sort(
    (a, b) =>
      elimination[a] - elimination[b] ||
      S[a].pct - S[b].pct ||
      S[a].sos - S[b].sos ||
      (T[a].conf === T[b].conf
        ? rank([a, b], "wc")[0] === a
          ? 1
          : -1
        : a.localeCompare(b)),
  );
  const groups = [];
  for (const a of sorted) {
    const b = groups.at(-1)?.[0];
    if (b && elimination[a] === elimination[b] && S[a].pct === S[b].pct)
      groups.at(-1).push(a);
    else groups.push([a]);
  }
  const order = [];
  for (let round = 1; round <= 7; round++) {
    for (const tied of groups) {
      const shift = (round - 1) % tied.length;
      for (const via of tied.slice(shift).concat(tied.slice(0, shift))) {
        const t = d.picks?.[y + "-" + round + "-" + via] || via;
        order.push({ round, via, t, pick: order.length + 1 });
      }
    }
    for (const c of (d.comp?.[y] || []).filter((c) => c.round === round))
      order.push({ ...c, pick: order.length + 1, via: c.t, comp: true });
  }
  for (const [year, round, a, b, first, second] of d.league.earlier || []) {
    const pair = order.filter(
      (s) =>
        year === y && s.round === round && !s.comp && [a, b].includes(s.via),
    );
    const owners = pair.map((s) => s.t).sort();
    if (String(owners) === String([first, second].sort()))
      [pair[0].t, pair[1].t] = [first, second];
  }
  return order;
}
function rookie(d, x, t, roundNo = 0, number = 0) {
  const y = d.off.year,
    r = random(d.seed + "/rookie/" + x.id),
    tier = talentRound(x, roundNo, number);
  const [hit, star, retention] = d.league.rates[tier - 1] || [
    0.025, 0.005, 0.16,
  ];
  // Elite picks see the field earlier. Use the historical star prior
  // to allocate additional upside among first-round starters.
  const roll = r();
  // Historical starter, Pro Bowl and short-career frequencies set priors,
  // then opportunity, development and health determine realized results.
  const ceiling =
    roll < star
      ? 89 + r() * 10
      : roll < hit
        ? 80 + r() * 10
        : roll < retention
          ? 69 + r() * 11
          : 53 + r() * 14;
  const ovr = round(
    clamp(
      59 + (tier ? 8 - tier * 1.5 : -5) + r() * 9 + (ceiling - 75) * 0.27,
      49,
      84,
    ),
  );
  const p = {
    ...x,
    year: String(y),
    t,
    round: roundNo || "",
    pick: number || "",
    draftTeam: t,
    ovr,
    age: x.age,
    experience: 0,
    potential: round(ceiling),
    growth: (playByPlay(d) && tier === 1 ? 0.78 : 0.6) + r() * 0.8,
    rank: 9,
    status: "ACT",
    snaps: 0,
    st: 0,
    injuryWeeks: 0,
    priorOut: 0,
    risk: round(8 + 38 * r()),
    durability: round(65 + 34 * r()),
    attributes: {},
    use: { rush: 0, tgt: 0, kr: 0, pr: 0, att: 0, sack: 0, tkl: 0 },
  };
  const example = d.league.attributes[x.pos] || [];
  for (const k of example)
    p.attributes[k] = clamp(ovr + round(12 * r() - 6), 0, 99);
  p.deal = number
    ? rookieDeal(p, number, d.league, y, d.cap)
    : contract(p, y, 3, minimum(y), "UDFA");
  d.players[p.id] = p;
  indexRookie(d, p);
  return p;
}
// Real classes: clubs weigh the grade first, then need and position.
const premium = { QB: 5, OL: 1, DL: 1, WR: 1, DB: 1, RB: -2, TE: -2 };
function boardValue(x, need, slot) {
  const early = slot.round <= 2 ? 1 : 0.4;
  // A mid-round passer is not a first-round answer, however thin the depth.
  const passer = x.pos === "QB" && slot.round === 1,
    desperate = passer && need > 10 && x.consensus <= 45;
  if (passer && !desperate) need = Math.min(need, 0);
  return (
    x.grade * 2 +
    clamp(need, -26, 22) * 0.55 +
    (premium[x.pos] ?? -1) * early +
    // A club without a quarterback reaches for one at the top of the draft.
    (desperate ? 8 : 0) -
    (["G", "C", "FS", "SS"].includes(x.role) ? 1.5 * early : 0)
  );
}
// Give each requested player a pick: the club's own pick closest to where he
// is ranked, or a trade up when it has none that makes sense.
function seat(d, f, board, requests) {
  const wanted = requests
    .filter((e) => e.prospect)
    .map((e) => ({ e, x: board.find((x) => x.id === e.prospect) }));
  if (!wanted.length) return;
  for (const { e, x } of wanted)
    if (!x)
      throw Error(
        e.name +
          " isn’t in the " +
          f.year +
          " draft class. Remove that draft event under Everything you’ve set.",
      );
  const used = new Set();
  for (const e of requests)
    if (!e.prospect)
      used.add(
        f.order.find((s) => !s.id && s.t === e.t && s.round === e.round)?.pick,
      );
  const open = (e, s) =>
    !s.id &&
    !used.has(s.pick) &&
    (e.overall ? s.pick === e.overall : !e.round || s.round === e.round);
  const rank = (x) => x.consensus || x.rank;
  // Exact picks and rounds first, then the best players.
  const strict = (e) => (e.overall ? 0 : e.round ? 1 : 2);
  wanted.sort((a, b) => strict(a.e) - strict(b.e) || rank(a.x) - rank(b.x));
  for (const { e } of wanted) {
    const s = f.order.find((s) => s.pick === e.slot);
    if (s && !s.id && s.t === e.t) used.add(s.pick);
    else delete e.slot;
  }
  for (const { e, x } of wanted) {
    if (e.slot) continue;
    const gap = (s) => Math.abs(Math.log((s.pick + 6) / (rank(x) + 6)));
    const best = (list) => list.sort((a, b) => gap(a) - gap(b))[0];
    let s = best(f.order.filter((s) => s.t === e.t && open(e, s)));
    if (!s || (!e.overall && !e.round && s.pick > rank(x) + 40)) {
      const all = f.order.filter((s) => open(e, s));
      const up =
        best(all) || best(f.order.filter((s) => !s.id && !used.has(s.pick)));
      if (!up) throw Error("No pick is left for " + e.name + ".");
      if (up.t !== e.t) {
        const from = up.t;
        const key = [1, 2, 3, 4, 5, 6, 7]
          .filter((r) => r >= up.round)
          .map((r) => [f.year + 1, r, e.t].join("-"))
          .find(
            (k) => !d.picks[k] && !d.locks.some((l) => l.picks?.includes(k)),
          );
        // Swap this year's next pick when the club has one to give.
        const back = f.order.find(
          (k) => !k.id && k.t === e.t && k.pick > up.pick && !used.has(k.pick),
        );
        if (back) back.t = from;
        if (key) d.picks[key] = from;
        up.t = e.t;
        note(
          d,
          "Draft trade",
          e.t,
          "Moved up to #" +
            up.pick +
            " with " +
            from +
            " to draft " +
            e.name +
            (back ? ", sending #" + back.pick : "") +
            (key
              ? (back ? " and" : ", sending") +
                " a " +
                (f.year + 1) +
                " round " +
                key.split("-")[1] +
                " pick"
              : "") +
            ".",
        );
      }
      s = up;
    }
    e.slot = s.pick;
    used.add(s.pick);
  }
}
export function draft(d, limit = Infinity, manual) {
  const f = d.off;
  f.order ??= draftOrder(d);
  const rosters = Object.fromEntries(ABBRS.map((t) => [t, teamPlayers(d, t)]));
  const selected = new Set(f.order.filter((x) => x.id).map((x) => x.id));
  const board = f.board.filter((x) => !selected.has(x.id));
  const requests = (d.locks || []).filter(
    (e) => e.kind === "draft" && e.year === f.year && !e.done,
  );
  seat(d, f, board, requests);
  const reserved = (slot) =>
    requests.find((e) => !e.done && e.prospect && e.slot === slot.pick) ||
    requests.find(
      (e) => !e.done && !e.prospect && e.t === slot.t && e.round === slot.round,
    );
  // Nobody else may take a player who is already spoken for.
  const spoken = (x) =>
    requests.find((e) => !e.done && e.prospect === x?.id && x);
  const free = (list) =>
    requests.some((e) => e.prospect) ? list.filter((x) => !spoken(x)) : list;
  for (const e of requests)
    if (
      !e.prospect &&
      !f.order.some((s) => !s.id && s.t === e.t && s.round === e.round)
    )
      throw Error(
        "The locked draft pick is unavailable. Review the pick transfers.",
      );
  for (const slot of f.order) {
    if (slot.id) continue;
    if (limit-- <= 0) break;
    const r = random(d.seed + "/draft/" + f.year + "/" + slot.pick);
    let t = slot.t;
    // Trade up for a sliding prospect in exchange for a later pick and future capital.
    const plan = reserved(slot);
    if (
      !plan &&
      !manual &&
      slot.t !== f.you &&
      slot.round <= 5 &&
      !slot.comp &&
      r() < 0.065
    ) {
      const next = f.order.find(
        (k) =>
          !reserved(k) &&
          k.pick > slot.pick + 3 &&
          k.pick < slot.pick + 13 &&
          k.round === slot.round &&
          !k.comp &&
          k.t !== t &&
          k.t !== f.you,
      );
      if (next) {
        const cost = slot.round === 1 ? 3 : Math.min(7, slot.round + 2);
        const key = [f.year + 1, cost, next.t].join("-");
        if (
          !d.picks[key] &&
          !d.locks?.some(
            (e) =>
              e.picks?.includes(key) ||
              (e.kind === "draft" &&
                e.year === f.year + 1 &&
                e.t === next.t &&
                e.round === cost),
          )
        ) {
          d.picks[key] = t;
          note(
            d,
            "Draft trade",
            next.t,
            "Moved up from #" +
              next.pick +
              " to #" +
              slot.pick +
              " with " +
              t +
              " for a future round " +
              cost +
              " pick.",
          );
          slot.t = next.t;
          next.t = t;
          t = slot.t;
        }
      }
    }
    const needs = {},
      succession = {};
    for (const pos in slots) {
      const depth = rosters[t]
        .filter((p) => p.pos === pos)
        .sort((a, b) => b.ovr - a.ovr);
      needs[pos] =
        Math.max(0, 80 - (depth[starters[pos] - 1]?.ovr || 56)) * 0.9 +
        (depth.length < slots[pos] ? 4 : 0);
      if (pos === "QB") needs[pos] += (depth[0]?.ovr || 0) < 73 ? 14 : -18;
      if (modern(d)) {
        const starter = depth[0];
        if (playByPlay(d) && starter)
          needs[pos] +=
            Math.min(5, (starter.weeks || 0) * 0.25) -
            (starter.age <= 24
              ? Math.max(0, starter.potential - starter.ovr) * 0.25
              : 0);
        const successionAge = pos === "QB" ? 34 : pos === "RB" ? 28 : 31;
        if (
          starter &&
          starter.age >= successionAge &&
          starter.deal?.end <= f.year + 1
        ) {
          succession[pos] = true;
          needs[pos] += pos === "QB" ? 14 : 4;
        }
        // Give recent high picks a development window, especially at quarterback.
        if (
          pos === "QB" &&
          depth.some(
            (p) => p.experience <= 1 && +p.round === 1 && p.potential >= 75,
          )
        )
          needs[pos] -= 35;
        if (slot.round <= 2 && ["OL", "DL", "DB"].includes(pos))
          needs[pos] += 2;
      }
      if (slots[pos] === 1 && depth.length) needs[pos] -= 30;
    }
    // Losing clubs keep looking until they have a young franchise passer.
    if (board[0]?.consensus && slot.round === 1) {
      const passers = rosters[t].filter((p) => p.pos === "QB"),
        settled = passers.some(
          (p) =>
            (p.ovr >= 80 && p.age < 34) ||
            (p.potential >= 82 && p.age < 28) ||
            (+p.round === 1 && p.experience <= 1),
        );
      if (!settled) needs.QB = Math.max(needs.QB, 14);
    }
    const held = manual && spoken(board.find((x) => x.id === manual));
    if (held && held !== plan)
      throw Error(
        held.name +
          " is set to go to " +
          held.t +
          ". Pick someone else or remove that draft event.",
      );
    if (plan?.prospect && manual && manual !== plan.prospect)
      throw Error(
        "This pick is set for " +
          plan.name +
          ". Take him or remove that draft event.",
      );
    if (plan && manual && board.find((x) => x.id === manual)?.pos !== plan.pos)
      throw Error("Select a " + plan.pos + " or remove this draft lock.");
    let x =
      plan && !manual
        ? plan.prospect
          ? board.find((x) => x.id === plan.prospect)
          : free(board).find((x) => x.pos === plan.pos)
        : manual
          ? board.find((x) => x.id === manual)
          : free(board)
              .slice(0, 70)
              .map((x, i) => ({
                x,
                value: x.consensus
                  ? boardValue(x, needs[x.pos], slot) + r() * 5
                  : needs[x.pos] - i * 0.53 + r() * 4,
              }))
              .sort((a, b) => b.value - a.value)[0]?.x;
    if (!x) throw Error("No eligible prospect for pick " + slot.pick);
    const p = rookie(d, x, t, slot.round, slot.pick);
    board.splice(board.indexOf(x), 1);
    rosters[t].push(p);
    slot.id = p.id;
    if (plan) {
      plan.done = true;
      plan.selection = p.id;
      p.keepThrough = f.year;
      for (const e of d.locks) if (e.id === plan.ref) e.id = p.id;
    }
    note(
      d,
      "Draft",
      t,
      "#" +
        slot.pick +
        " " +
        p.name +
        " · " +
        p.role +
        " from " +
        p.college +
        (slot.via !== t ? " via " + slot.via : "") +
        (plan || manual
          ? " · user selection"
          : succession[p.pos]
            ? " · developing a successor behind an aging starter"
            : needs[p.pos] >= 10
              ? " · roster need"
              : " · board value"),
      p,
    );
    manual = null;
  }
  if (f.order.every((x) => x.id)) f.phase = "UDFA";
}
export function undrafted(d) {
  const f = d.off,
    r = random(d.seed + "/udfa/" + f.year),
    left = f.board.filter((x) => !d.players[x.id]);
  for (const t of shuffle(ABBRS, r)) {
    const list = teamPlayers(d, t);
    for (const [pos, n] of Object.entries(slots)) {
      const size = list.filter((p) => p.pos === pos).length;
      const count = Math.max(0, n + Math.round(0.27 * n) - size);
      for (let i = 0; i < count; i++) {
        const idx = left.findIndex((p) => p.pos === pos);
        if (idx < 0) break;
        const p = rookie(d, left.splice(idx, 1)[0], t);
        note(
          d,
          "UDFA",
          t,
          p.name + " signed after the draft to compete at " + p.role + ".",
          p,
        );
      }
    }
  }
  // Keep undrafted depth available to replace losses during cutdowns.
  const reserves = {};
  for (const x of left) {
    if ((reserves[x.pos] || 0) >= 16) continue;
    reserves[x.pos] = (reserves[x.pos] || 0) + 1;
    const p = rookie(d, x, null);
    p.status = "FA";
    delete p.deal;
  }
}
