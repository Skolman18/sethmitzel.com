import { modernHiring, interimReplacement } from "./hiring.mjs";
import { modern } from "./stats.mjs";
import { recordInjury } from "./careers.mjs";
import { ABBRS } from "./standings.mjs";
import {
  accelerate,
  contract,
  release,
  ensureRoom,
  finances,
  teamPlayers,
  yearOf,
  market,
  note,
  indexPlayers,
  hit,
} from "./finance.mjs";
import { slots } from "./draft.mjs";
import { totals } from "./stats.mjs";
import {
  goalIssue,
  goalText,
  statKeys,
  winPlan,
  winsIssue,
} from "./stat-goals.mjs";

export const kinds = {
  stats: "Season stat totals",
  wins: "Season record",
  starter: "Make starter",
  draft: "Draft a player",
  trade: "Trade builder",
  rating: "Edit player & ratings",
  injury: "Injure",
  suspend: "Suspend",
  heal: "Clear injury",
  award: "Win an award",
  pro: "Make Pro Bowl",
  ap: "First-team All-Pro",
  champ: "Win Super Bowl",
  score: "Set final score",
  record: "Break a season record",
  elite: "Become elite",
  decline: "Decline",
  sign: "Sign / extend",
  contract: "Edit annual contract",
  cut: "Release",
  retire: "Retire",
  return: "Unretire",
  stay: "Block retirement",
  coach: "Hire / replace coach",
  fire: "Fire coach",
  pick: "Transfer draft pick",
};
export const awards = [
  "MVP",
  "Offensive Player of the Year",
  "Defensive Player of the Year",
  "Offensive Rookie of the Year",
  "Defensive Rookie of the Year",
  "Comeback Player of the Year",
  "Walter Payton Man of the Year",
  "Super Bowl MVP",
  "Coach of the Year",
  "Assistant Coach of the Year",
];
export const records = {
  pass: [5477, "Passing yards", "QB"],
  yards: [1964, "Receiving yards", "WR", "TE", "RB"],
  ry: [2105, "Rushing yards", "RB", "QB"],
  sack: [23, "Sacks", "DL", "LB", "DB"],
};
export const teamOnly = (e) =>
  ["champ", "coach", "fire", "pick", "score", "draft", "wins"].includes(
    e.kind,
  ) ||
  (e.kind === "award" && e.prize?.includes("Coach"));
const star = (e) =>
  ["pro", "ap", "award", "record"].includes(e.kind) && !teamOnly(e);
const plays = (e) => star(e) || ["starter", "stats"].includes(e.kind);
// Stat goals follow the player. Other lineup locks name a club.
const bound = (e) => plays(e) && e.kind !== "stats";
const out = (e) => ["injury", "suspend"].includes(e.kind);
const check = (ok, msg) => {
  if (!ok) throw Error(msg);
};
const num = (v, a, b) => {
  check(
    Number.isInteger(v) && v >= a && v <= b,
    "Enter a whole number from " + a + " through " + b + ".",
  );
  return v;
};
const club = (t) => check(ABBRS.includes(t), "Select a valid NFL team.");
export function describe(d, e) {
  const p = d.players[e.id],
    name = teamOnly(e)
      ? e.t
      : p?.name ||
        e.name ||
        (e.ref ? e.ref.split("/").join(" · ") + " rookie" : e.id);
  return [
    name,
    kinds[e.kind],
    e.prize,
    e.goals && goalText(e),
    e.kind === "wins" && e.n + "–" + (17 - e.n),
    e.kind === "draft" &&
      (e.prospect
        ? [
            e.name + " · " + e.pos,
            e.overall ? "Pick " + e.overall : e.round && "Round " + e.round,
          ]
            .filter(Boolean)
            .join(" · ")
        : "Round " + e.round + " · " + e.pos),
    e.kind === "sign" &&
      e.length +
        " years · $" +
        Number(e.pay).toLocaleString("en-US") +
        " per year · $" +
        Number(e.guarantee || 0).toLocaleString("en-US") +
        " guaranteed",
    e.kind === "trade" && e.force && "Forced",
    e.kind === "score" ? e.away + " " + e.as + " – " + e.t + " " + e.hs : "",
    e.stat && records[e.stat]?.[1],
    e.injury,
    e.coach,
    e.role,
    e.to && "→ " + e.to,
    e.kind === "starter" && e.t,
    e.picks?.join(", "),
    e.other && d.players[e.other]?.name,
    e.duration > 1 && e.duration + " seasons",
    e.weeks && e.weeks + " weeks",
    e.fields?.ovr != null && "OVR " + e.fields.ovr,
  ]
    .filter(Boolean)
    .join(" · ");
}
export const locks = (d, y = d.year) =>
  d.locks?.filter((e) => e.year <= y && (e.end || e.year) >= y) || [];
const stamp = (e) => e.year * 60 + e.week;
export function validate(d, e) {
  check(Object.hasOwn(kinds, e.kind), "Unknown event");
  const plan =
    e.ref &&
    e.kind !== "draft" &&
    d.locks?.find((l) => l.kind === "draft" && l.ref === e.ref);
  const p =
      d.players[e.id] ||
      (plan && {
        id: plan.ref,
        t: plan.t,
        pos: plan.pos,
        name: plan.name,
        year: plan.year,
      }),
    y = yearOf(d);
  if (e.kind === "draft") {
    check(e.year > d.year && e.week === 0 && !e.now, "Choose a future draft.");
    if (!e.prospect || e.round != null) num(e.round, 1, 7);
    check(Object.hasOwn(slots, e.pos), "Choose a position.");
  }
  if (e.kind === "draft" && e.prospect) {
    // A named player. The club trades up when it has no suitable pick.
    check(
      typeof e.prospect === "string" && typeof e.name === "string" && e.name,
      "Choose a prospect.",
    );
    if (e.overall != null) num(e.overall, 1, 260);
    e.ref = e.prospect;
    check(!d.players[e.prospect], e.name + " is already in the NFL.");
    check(
      d.off?.year !== e.year ||
        !d.off.board ||
        d.off.board.some((x) => x.id === e.prospect),
      e.name + " isn’t in the " + e.year + " draft class.",
    );
    for (const l of d.locks || [])
      if (l.kind === "draft" && l.prospect && !l.done) {
        check(
          l.prospect !== e.prospect,
          e.name + " is already set to be drafted by " + l.t + ".",
        );
        check(
          !e.overall || l.year !== e.year || l.overall !== e.overall,
          "Pick " + e.overall + " is already set for " + l.name + ".",
        );
      }
  } else if (e.kind === "draft") {
    const ref = [e.year, e.t, e.round, e.pos].join("/");
    check(
      !e.ref || e.ref === ref,
      "Draft details changed. Update linked rookie events too.",
    );
    e.ref = ref;
    check(
      !(d.locks || []).some(
        (l) =>
          l.kind === "draft" &&
          !l.prospect &&
          l.t === e.t &&
          l.year === e.year &&
          l.round === e.round,
      ),
      "That draft slot already has a lock.",
    );
    check(
      ABBRS.some((t) => (d.picks[[e.year, e.round, t].join("-")] || t) === e.t),
      "That team has no pick in that round.",
    );
  }
  if (e.ref && e.kind !== "draft")
    check(
      plan && (e.year > plan.year || (e.year === plan.year && e.week > 0)),
      "Keep the draft selection before events involving that rookie.",
    );
  if (!teamOnly(e))
    check(p?.id === e.id && !!e.id, "Select a player from the list.");
  if (e.t || plays(e) || teamOnly(e)) club(e.t);
  if (["trade", "pick", "sign"].includes(e.kind)) club(e.to);
  if (e.to) club(e.to);
  num(e.year, y, y + 50);
  num(e.week, 0, 22);
  if (!e.now)
    check(
      e.year > y || (!d.off && e.week > d.current) || (d.off && e.week > 0),
      "That point has passed. Branch from an earlier week.",
    );
  if (e.year === d.year && !d.off) {
    const cutoff = {
      pro: 16,
      ap: 18,
      record: 18,
      stats: 18,
      wins: 18,
      champ: 19,
      award: e.prize === "Super Bowl MVP" ? 19 : 21,
    }[e.kind];
    if (cutoff)
      check(
        d.current < cutoff && e.week <= cutoff,
        "The deadline for this outcome has passed. Branch to an earlier week or select a future season.",
      );
  }
  if ((star(e) || ["champ", "stats", "wins"].includes(e.kind)) && !e.now)
    check(e.week <= 1, "Season outcomes need to start by Week 1.");
  if (e.duration != null) num(e.duration, 1, 50);
  e.end = e.year + (e.duration || 1) - 1;
  if (out(e)) num(e.weeks, 1, 104);
  if (e.kind === "award") {
    check(awards.includes(e.prize), "Select an award.");
    if (e.prize.includes("Rookie"))
      check(+p.year === e.year, "That player is not a rookie that season.");
  }
  if (e.kind === "record")
    check(
      Object.hasOwn(records, e.stat) &&
        records[e.stat].slice(2).includes(p.pos),
      "Choose a record matching this position.",
    );
  if (e.kind === "stats") {
    check(e.goals?.length, "Enter at least one stat total.");
    for (const x of e.goals) {
      check(Object.hasOwn(statKeys, x.k), "Choose a stat.");
      num(x.n, 0, 9999);
      check(
        statKeys[x.k][1].includes(p.pos),
        "A " + p.pos + " can’t be set to " + statKeys[x.k][0] + ".",
      );
    }
    const issue = goalIssue(d, e);
    check(!issue, issue);
    // Leave some passing yards and scores for everyone else on the team.
    const rows = [...(d.locks || []), e].filter(
      (x) =>
        x.kind === "stats" && x.t === e.t && x.year <= e.end && e.year <= x.end,
    );
    for (const [qb, wr] of [
      ["pass", "yards"],
      ["ptd", "td"],
    ]) {
      const all = (k) =>
        rows.flatMap((x) => x.goals.filter((y) => y.k === k).map((y) => y.n));
      const most = all(qb)[0];
      check(
        most == null || all(wr).reduce((a, b) => a + b, 0) <= most * 0.9,
        "The receivers would need more " +
          statKeys[wr][0] +
          " than the quarterback’s total allows.",
      );
    }
  }
  if (e.kind === "wins") {
    num(e.n, 0, 17);
    const issue = winsIssue(d, e);
    check(!issue, issue);
  }
  if (e.kind === "score") {
    const g = d.games.find((g) => g.id === e.game && g.hs == null);
    check(
      g &&
        g.home === e.t &&
        g.away === e.away &&
        g.week === e.week &&
        d.year === e.year,
      "Choose an upcoming game.",
    );
    num(e.as, 0, 100);
    num(e.hs, 0, 100);
    check(![e.as, e.hs].includes(1), "A one-point safety is unsupported.");
  }
  if (e.kind === "trade") {
    club(e.to);
    club(p.t);
    check(p.t !== e.to, "Choose a different destination.");
    if (e.other)
      check(
        d.players[e.other]?.t === e.to,
        "The return player must belong to the receiving team.",
      );
  }
  if (["pick", "trade"].includes(e.kind)) {
    club(e.to);
    if (e.kind === "pick") check(e.picks?.length, "Choose a pick.");
    for (const key of e.picks || []) {
      const [yr, round, via] = key.split("-");
      club(via);
      num(+round, 1, 7);
      num(+yr, Math.max(d.year + 1, e.year + (e.week > 0 ? 1 : 0)), y + 6);
      check(
        (d.picks[key] || via) === (e.kind === "trade" ? e.to : e.t),
        "This club no longer owns " + key + ".",
      );
      check(
        !d.off?.order?.some(
          (s) =>
            s.id && !s.comp && key === [d.off.year, s.round, s.via].join("-"),
        ),
        "That pick has already been made.",
      );
    }
  }
  if (["coach", "fire"].includes(e.kind))
    check(["HC", "OC", "DC", "STC"].includes(e.role), "Choose a staff role.");
  for (const b of d.locks || []) {
    const transfersDraftPick = (a, b) =>
      a.kind === "draft" &&
      !a.prospect &&
      b.picks?.some(
        (key) =>
          key.startsWith(a.year + "-" + a.round + "-") &&
          (b.kind === "trade" ? b.to : b.t) === a.t,
      );
    check(
      !transfersDraftPick(e, b) && !transfersDraftPick(b, e),
      "A draft lock needs this pick. Change the draft or the trade first.",
    );
    const overlap = e.year <= b.end && b.year <= e.end;
    const same = e.id && e.id === b.id;
    if (
      overlap &&
      same &&
      ((plays(e) && b.kind === "cut") || (plays(b) && e.kind === "cut"))
    )
      throw Error(
        "A released player cannot be locked into the lineup. Remove the conflicting event first.",
      );
    const unavailable = (a, z) =>
      out(a) &&
      plays(z) &&
      stamp(a) <= z.end * 60 + 22 &&
      stamp(a) + a.weeks > stamp(z);
    const retirement = (a, z) =>
      a.kind === "retire" &&
      (plays(z) || z.kind === "stay") &&
      stamp(a) <= z.end * 60 + 22;
    const clash =
      (overlap &&
        ((e.kind === b.kind &&
          (["champ"].includes(e.kind) ||
            (e.kind === "stats" &&
              same &&
              e.goals.some((x) => b.goals.some((y) => y.k === x.k))) ||
            (e.kind === "wins" && e.t === b.t) ||
            (e.kind === "award" && b.prize === e.prize) ||
            (e.kind === "record" && e.stat === b.stat) ||
            (e.kind === "score" && e.game === b.game))) ||
          (plays(e) &&
            plays(b) &&
            !same &&
            p?.pos === "QB" &&
            d.players[b.id]?.pos === "QB" &&
            e.t === b.t) ||
          (same &&
            ((bound(e) && bound(b) && e.t !== b.t) ||
              (["trade", "sign"].includes(e.kind) &&
                bound(b) &&
                b.t !== e.to) ||
              (["trade", "sign"].includes(b.kind) &&
                bound(e) &&
                e.t !== b.to) ||
              (["elite", "decline"].includes(e.kind) &&
                ["elite", "decline"].includes(b.kind)))))) ||
      (same &&
        (unavailable(e, b) ||
          unavailable(b, e) ||
          retirement(e, b) ||
          retirement(b, e))) ||
      (overlap &&
        [
          [e, b],
          [b, e],
        ].some(
          ([a, z]) =>
            (a.kind === "record" &&
              z.kind === "stats" &&
              same &&
              z.goals.some((x) => x.k === a.stat)) ||
            (a.kind === "champ" &&
              z.kind === "wins" &&
              a.t === z.t &&
              z.n < 11),
        )) ||
      e.picks?.some((k) => b.picks?.includes(k)) ||
      (overlap &&
        [e, b].some(
          (a, i) =>
            a.kind === "champ" &&
            [b, e][i].prize === "Super Bowl MVP" &&
            [b, e][i].t !== a.t,
        ));
    check(
      !clash,
      "Conflicts with " +
        describe(d, b) +
        " (" +
        b.year +
        "). Remove or edit that lock first, or keep it and change this event.",
    );
  }
}
function sign(d, p, t, e = {}) {
  const y = yearOf(d);
  if (p.t && p.deal) accelerate(d, p, p.t, { june: !d.off });
  const value = e.pay || market(p, d.cap, y);
  p.deal = contract(
    p,
    y,
    num(e.length || 1, 1, 10),
    num(value, 1, 1e9),
    "User signing",
    num(e.guarantee || 0, 0, value * (e.length || 1)),
  );
  p.t = t;
  p.status = "ACT";
  p.unsigned = 0;
  delete p.retired;
}
function move(d, p, t) {
  if (!p.t || !p.deal || p.deal.end < yearOf(d)) {
    sign(d, p, t);
    return;
  }
  if (p.t !== t) accelerate(d, p, p.t, { trade: true, june: !d.off });
  p.t = t;
  p.status = "ACT";
  p.moved = yearOf(d);
}
export function estimate(d, e) {
  const p = d.players[e.id],
    q = d.players[e.other],
    y = yearOf(d);
  const cost = (a) =>
    a ? Math.max(0, hit(a, y) - (a.deal?.rows[y]?.[2] || 0)) : 0;
  const value = (a) =>
    a
      ? Math.max(
          1,
          (a.ovr - 61) ** 2 *
            (a.pos === "QB" ? 4 : 1) *
            Math.max(0.25, 1 - (a.age - 26) * 0.07) -
            cost(a) / 200000,
        )
      : 0;
  const offer =
    value(q) +
    (e.picks || []).reduce((n, k) => {
      const [yr, r] = k.split("-");
      return (
        n +
        [0, 1050, 490, 240, 105, 55, 25, 10][r] * 0.9 ** Math.max(0, yr - y - 1)
      );
    }, 0);
  return {
    room: finances(d, e.to).space - cost(p) + cost(q),
    fair: offer >= value(p) * 0.7 && offer <= value(p) * 1.5,
  };
}
export function staff(d, e) {
  const list = d.staff[e.t],
    old = list.find((x) => x[2] === e.role);
  if (e.kind === "fire" && e.coach && old?.[0] !== e.coach) return;
  const appoint = e.kind === "fire" && modernHiring(d);
  const name = appoint
    ? interimReplacement(d, e.t, e.role, old)
    : e.kind === "fire"
      ? d.bank.find(
          (c) =>
            c[2] === e.role &&
            c[0] !== old?.[0] &&
            !ABBRS.some((t) => d.staff[t].some((s) => s[0] === c[0])),
        )?.[0] || "Interim " + e.role + " · " + e.t
      : e.coach;
  check(
    typeof name === "string" && name.trim() && name.length <= 90,
    "Enter a coach.",
  );
  if (e.kind === "coach") {
    if (old?.[0] === name) return;
    for (const t of ABBRS) {
      const current = d.staff[t].find((row) => row[0] === name);
      if (!current) continue;
      const role = current[2];
      if (["HC", "OC", "DC", "STC"].includes(role))
        staff(d, { kind: "fire", t, role, coach: name });
      else {
        d.bank.push([name, t + " through " + yearOf(d), role]);
        if (modernHiring(d)) d.staff[t].splice(d.staff[t].indexOf(current), 1);
        else d.staff[t] = d.staff[t].filter((c) => c !== current);
      }
      note(d, "Coaching", t, name + " left for " + e.t + " · " + e.role);
    }
  }

  if (old) {
    d.bank.push([old[0], e.t + " through " + yearOf(d), old[2]]);
    list.splice(list.indexOf(old), 1);
  }
  if (modernHiring(d)) d.bank = d.bank.filter((c) => c[0] !== name);
  list.unshift([
    name,
    appoint
      ? "Interim " + e.role
      : old?.[1]?.startsWith("Interim ")
        ? e.role
        : old?.[1] || e.role,
    e.role,
  ]);
}
function apply(d, e) {
  const p = d.players[e.id],
    from = p?.t,
    y = yearOf(d),
    k = e.kind;
  if (k === "trade" || k === "pick") {
    const target = k === "trade" ? e.from : e.to;
    if (k === "trade") {
      if (!e.force) {
        const q = estimate(d, e);
        check(
          q.fair && q.room >= 0,
          "Offer rejected on value or cap space. Adjust the offer or choose Force trade.",
        );
      }
      move(d, p, e.to);
      if (e.other) move(d, d.players[e.other], target);
    }
    for (const key of e.picks || []) {
      d.picks[key] = target;
      const row = d.off?.order?.find(
        (s) => !s.comp && [d.off.year, s.round, s.via].join("-") === key,
      );
      if (row && !row.id) row.t = target;
    }
  }
  if (k === "draft") return;
  if (k === "coach" || k === "fire") staff(d, e);
  if (k === "rating") {
    const f = e.fields;
    for (const key of ["ovr", "risk", "potential", "durability", "age", "rank"])
      if (f[key] != null)
        p[key] = num(f[key], key === "age" ? 18 : key === "rank" ? 1 : 0, 99);
    if (f.pos && p.pos !== f.pos) {
      check(Object.hasOwn(slots, f.pos), "Invalid position.");
      p.pos = f.pos;
      p.role = { OL: "T", DB: "CB", DL: "DE", LB: "ILB" }[f.pos] || f.pos;
    }
    for (const key of Object.keys(p.attributes))
      if (f[key] != null) p.attributes[key] = num(f[key], 0, 99);
    if (e.to && p.t !== e.to) move(d, p, e.to);
  }
  if (k === "contract") {
    check(p.deal, "Sign this player first.");
    const row = e.row.map((n) => num(n, 0, 1e9));
    check(
      row.length === 5 && row[0] >= row[1] + row[2] && row[3] <= row[1],
      "Cap must cover salary and prorated bonus. Guaranteed salary cannot exceed salary.",
    );
    const yr = num(e.contractYear, y, y + 10);
    p.deal.rows[yr] = row;
    p.deal.end = Math.max(p.deal.end, yr);
    p.deal.source = "User contract";
  }
  if (k === "sign") {
    sign(d, p, e.to, e);
    p.moved = y;
  }
  if (k === "cut" && p.t) release(d, p, "User decision", e.june);
  if (k === "retire") {
    p.lastTeam = p.t || p.lastTeam;
    if (p.t) accelerate(d, p, p.t, { retired: true });
    p.t = null;
    p.status = "Retired";
    p.retired = d.year;
    p.permanent = true;
  }
  if (k === "return") {
    delete p.permanent;
    delete p.retired;
    if (!p.t) p.status = "FA";
    if (e.to) sign(d, p, e.to);
  }
  if (k === "stay") p.protectedUntil = e.end;
  if (k === "elite" || k === "decline") {
    p.ovr = k === "elite" ? Math.max(94, p.ovr) : Math.min(60, p.ovr - 12);
    p.potential = p.ovr;
  }
  if (out(e) || k === "heal") {
    p.weeks = e.weeks || 0;
    // healthWeek counts down before kick-off. Preserve the full first week
    // of a user-imposed absence, including a one-week suspension.
    p.firstAbsence = !!p.weeks;
    p.injury = k === "injury" ? e.injury : k === "suspend" ? "Suspension" : "";
    if (modern(d) && k === "injury" && p.weeks) recordInjury(p);
    p.ir = k === "injury" && p.weeks >= 4;
    p.designation = p.weeks ? "Out" : "";
    if (!p.weeks && p.t) p.status = "ACT";
  }
  if (plays(e)) promote(d, e);
  if (
    ["trade", "sign", "contract", "return", "rating", "cut", "retire"].includes(
      k,
    )
  )
    for (const t of new Set([from, p?.t, e.from].filter(Boolean)))
      ensureRoom(d, t);
  e.done = true;
  note(
    d,
    k === "trade" ? "Trade" : k === "injury" ? "Injury" : "User edit",
    p?.t || from || e.t,
    describe(d, e),
    p,
  );
}
function promote(d, e) {
  const p = d.players[e.id];
  if (e.kind === "stats" && p.t) e.t = p.t;
  if (!p.t || p.t !== e.t) move(d, p, e.t);
  p.status = "ACT";
  p.rank = 1;
  p.startThrough = Math.max(p.startThrough || 0, e.end);
  p.moved = d.year;
  p.weeks = 0;
  p.injury = "";
  p.designation = "";
  p.ir = false;
  if (star(e)) {
    p.ovr = Math.max(p.ovr, e.prize === "MVP" ? 97 : 92);
    p.potential = Math.max(p.potential, p.ovr);
    if (["TE", "WR"].includes(p.pos)) p.use.tgt = Math.max(p.use.tgt, 290);
    if (p.pos === "RB") p.use.rush = Math.max(p.use.rush, 510);
    if (["LB", "DL"].includes(p.pos)) p.use.sack = Math.max(p.use.sack, 16);
  }
}
export function addEdit(d, input) {
  const e = structuredClone(input);
  if (e.now) {
    e.year = yearOf(d);
    e.week = d.off ? 0 : d.current;
  }
  if (e.kind === "trade") e.from = d.players[e.id]?.t || e.t;
  validate(d, e);
  (d.locks ??= []).push(e);
  if (e.now) apply(d, e);
}
export function activate(d, y, w) {
  for (const e of locks(d, y)) {
    if (!e.done && y === e.year && e.week === w) apply(d, e);
    if (e.done && plays(e) && w > 0) promote(d, e);
    if (e.done && e.kind === "elite" && w === 1)
      d.players[e.id].ovr = Math.max(d.players[e.id].ovr, 94);
  }
}
export function protect(d) {
  for (const e of locks(d)) if (e.done && plays(e)) promote(d, e);
}
export function fillDepth(d) {
  indexPlayers(d);
  for (const t of ABBRS) {
    let list = teamPlayers(d, t);
    for (const pos of ["QB", "RB", "K", "P"]) {
      if (
        list.some(
          (p) =>
            p.pos === pos &&
            ["ACT", "INA"].includes(p.status) &&
            !p.weeks &&
            p.designation !== "Out",
        )
      )
        continue;
      let p =
        list.find((p) => p.pos === pos && p.status === "DEV") ||
        Object.values(d.players).find(
          (p) => p.pos === pos && p.status === "FA" && !p.weeks,
        );
      if (!p) {
        const available = list.filter(
          (x) =>
            x.status === "ACT" &&
            !x.weeks &&
            !x.startThrough &&
            ["WR", "TE", "DB", "OL", "LB"].includes(x.pos),
        );
        p = available.at(-1);
        check(p, "No emergency reserve available for " + t);
        p.emergency = p.pos;
        p.pos = pos;
      }
      if (!p.t) sign(d, p, t);
      p.status = "ACT";
      note(d, "Depth", t, p.name + " activated as emergency " + pos, p);
    }
  }
}
export function seasonGoal(d) {
  const a = locks(d);
  return (
    a.find((e) => e.kind === "champ")?.t ||
    a.find((e) => e.prize === "Super Bowl MVP")?.t
  );
}
export function goals(d, g) {
  const a = locks(d),
    final = seasonGoal(d),
    key = a.find((e) => e.kind === "score" && e.game === g.id);
  const playerGoals = a.filter(
    (e) => star(e) && [g.home, g.away].includes(e.t) && g.week <= 18,
  );
  const chase =
    [g.home, g.away].includes(final) &&
    (g.week > 18 ||
      d.games.filter(
        (x) =>
          x.week <= 18 &&
          x.hs != null &&
          ((x.home === final && x.hs > x.as) ||
            (x.away === final && x.as > x.hs)),
      ).length < 12);
  const record = g.week <= 18 && winPlan(d, g, a);
  const win = record
    ? record
    : chase
      ? final
      : playerGoals.find((e) => e.prize === "MVP" && g.week % 4 !== 0)?.t;
  return { win, key, playerGoals };
}
export function production(d, g, goals) {
  // Distribute remaining record yardage across remaining games. Add connected
  // passing and receiving stats in pairs so team and player totals reconcile.
  for (const e of goals) {
    const p = d.players[e.id],
      box = g.box[e.t],
      line = box.lines[p.id];
    if (!line) continue;
    const season = d.games.filter((x) => x.week <= 18 && x !== g),
      past = totals(season)[p.id] || {};
    const left =
      1 +
      season.filter((x) => x.hs == null && [x.away, x.home].includes(e.t))
        .length;
    const stat =
      e.stat ||
      { QB: "pass", RB: "ry", WR: "yards", TE: "yards", DL: "sack" }[p.pos];
    if (!stat) continue;
    if (
      locks(d).some(
        (x) =>
          x.kind === "stats" &&
          x.id === e.id &&
          x.goals.some((y) => y.k === stat),
      )
    )
      continue;
    const target = e.stat
      ? Math.max(
          records[stat][0],
          d.seasonHighs?.[stat] || 0,
          ...Object.values(totals(season)).map((l) => l[stat] || 0),
        ) + 1
      : { pass: 4600, ry: 1480, yards: 1450, sack: 15 }[stat];
    const add = (b, id, k, n) => {
      let l = b.lines[id];
      l[k] = (l[k] || 0) + n;
      b.total[k] = (b.total[k] || 0) + n;
    };
    // Only make up a shortfall on ordinary awards late in a full season.
    if (!e.stat && (left > 5 || e.week > 4)) continue;
    const n = Math.min(
      e.stat ? Infinity : { pass: 68, ry: 28, yards: 29, sack: 1 }[stat],
      Math.ceil((target - (past[stat] || 0)) / left) - (line[stat] || 0),
    );
    if (n <= 0) continue;
    const find = (k) =>
      Object.keys(box.lines).sort(
        (a, b) => (box.lines[b][k] || 0) - (box.lines[a][k] || 0),
      )[0];
    if (stat === "sack") {
      const opp = g.box[e.t === g.home ? g.away : g.home],
        id = Object.keys(opp.lines).find((id) => d.players[id].pos === "QB");
      add(opp, id, "taken", n);
      add(opp, id, "lost", -6 * n);
      add(box, p.id, "sack", n);
    } else if (stat === "ry") {
      add(box, p.id, stat, n);
      add(box, p.id, "rush", Math.ceil(n / 9));
    } else if (stat !== "ptd") {
      const qb = stat === "pass" ? p.id : find("att"),
        wr = stat === "pass" ? find("tgt") : p.id,
        count = Math.ceil(n / 22);
      for (const [id, k, v] of [
        [qb, "pass", n],
        [qb, "att", count],
        [qb, "cmp", count],
        [wr, "yards", n],
        [wr, "tgt", count],
        [wr, "rec", count],
      ])
        add(box, id, k, v);
    }
  }
}
