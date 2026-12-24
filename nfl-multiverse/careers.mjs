import { growthEnabled } from "./coaching-growth.mjs";
import { hireStaff, modernHiring } from "./hiring.mjs";
import { modern, playByPlay, situational } from "./stats.mjs";
import { random, totals } from "./stats.mjs";
import { ABBRS, standings } from "./standings.mjs";
import { winner } from "./honors.mjs";
import { starters, pick } from "./draft.mjs";
import { accelerate, teamPlayers, note, clamp, round } from "./finance.mjs";

const room = (ovr) => clamp((94 - ovr) / 20, 0.03, 1);
function curve(d, p) {
  return d.league.curves[p.pos]?.[clamp(p.age - 21, 0, 20)] || [0.18, 0];
}
export function retirementOdds(d, p) {
  if (p.status === "Retired" || p.status === "Former") return 0;
  const [exit] = curve(d, p);
  // Leaving the roster is not always retirement. Downweight young players,
  // then account for health, market, age and title incentives.
  const age =
    p.age -
    (p.pos === "RB"
      ? 28
      : ["P", "K", "QB", "LS"].includes(p.pos)
        ? 35
        : p.pos === "OL"
          ? 32
          : 30);
  const context =
    (p.injuryWeeks || 0) * 0.004 +
    (p.concussions || 0) * 0.025 +
    (p.major || 0) * 0.04 +
    (p.unsigned || 0) * 0.15 +
    (modern(d)
      ? Math.min(0.09, (p.missed || 0) * 0.005) +
        (p.concussions >= 3 ? 0.045 : 0)
      : 0);
  const star = p.ovr > 82 ? 0.47 : p.t && p.deal?.end > d.year ? 0.63 : 0.84;
  return clamp(
    (age < 0
      ? 0.02 * exit
      : exit * star + age * 0.055 + Math.max(0, 73 - p.ovr) * 0.012) +
      (age > -3 ? context : context * 0.16) +
      (p.champion && age > 0 ? 0.075 : 0) +
      (p.age > 42 ? 0.55 : 0),
    0.0004,
    0.995,
  );
}
export function retire(d) {
  const champ = winner(d.games.at(-1));
  for (const p of Object.values(d.players)) {
    const r = random(d.seed + "/retirement/" + d.year + "/" + p.id);
    if (p.status === "Retired") {
      if (!p.permanent && p.age <= 33 && p.ovr >= 78 && r() < 0.018) {
        p.status = "FA";
        p.unsigned = 0;
        note(d, "Comeback", p.lastTeam, p.name + " returns to free agency.", p);
      }
      continue;
    }
    if (p.status === "Former") continue;
    p.champion = p.t === champ;
    const odds = retirementOdds(d, p);
    if (
      r() < odds &&
      !(
        p.protectedUntil >= d.year ||
        p.startThrough > d.year ||
        d.locks?.some((e) => e.id === p.id && e.year > d.year)
      )
    ) {
      const t = p.t || p.lastTeam;
      if (p.t) {
        const late = (p.deal?.rows[d.year + 1]?.[2] || 0) > 3e6;
        accelerate(d, p, t, { retired: true, june: late });
        if (late)
          note(
            d,
            "Cap",
            t,
            p.name +
              " retirement processed after June 1 to spread remaining bonus charges.",
            p,
          );
      }
      p.retired = d.year;
      p.status = "Retired";
      p.lastTeam = t;
      p.t = null;
      note(
        d,
        "Retirement",
        t,
        p.name +
          " retires after " +
          (p.experience + 1) +
          " seasons" +
          (p.champion
            ? " with a championship"
            : p.major
              ? " following major injuries"
              : "") +
          ".",
        p,
      );
    } else if (p.status === "FA") {
      p.unsigned = (p.unsigned || 0) + 1;
      if (p.unsigned >= 3 && p.ovr < 65) {
        p.status = "Former";
        p.left = d.year;
      }
    }
  }
}
export function carousel(d) {
  if (modernHiring(d)) return hireStaff(d);
  const { S } = standings(d.games);
  const r = random(d.seed + "/staff/" + d.year);
  const hot = ABBRS.filter((t) => S[t].rec.w < 8 && r() < (9 - S[t].rec.w) / 7);
  const vacancies = [];
  for (const t of hot) {
    const hc = d.staff[t].find((x) => x[2] === "HC");
    if (!hc) continue;
    vacancies.push([t, "HC"]);
    d.bank.push([hc[0], t + " head coach through " + d.year, "HC"]);
    d.staff[t] = d.staff[t].filter((a) => a !== hc);
    note(
      d,
      "Coaching",
      t,
      hc[0] +
        " dismissed after " +
        S[t].rec.w +
        " wins. Added to Former coaches.",
    );
  }
  const current = new Set(ABBRS.flatMap((t) => d.staff[t].map((c) => c[0])));
  const college = d.league.collegeStaff.flatMap(([school, list]) =>
    list.map((c) => [c[0], school, c[2]]),
  );
  for (const [t, role] of vacancies) {
    let promoted;
    if (role === "HC" && r() < 0.65) {
      const from = ABBRS.filter((a) => a !== t && S[a].rec.w >= 9).sort(
        (a, b) => S[b].rec.w - S[a].rec.w,
      );
      const candidates = from.flatMap((a) =>
        d.staff[a]
          .filter((x) => ["OC", "DC"].includes(x[2]))
          .map((x) => [x, a]),
      );
      if (candidates.length) {
        const [c, a] = pick(candidates, r);
        promoted = [c[0], a + " " + c[2], c[2]];
        d.staff[a] = d.staff[a].filter((v) => v !== c);
        d.bank.push(promoted);
        vacancies.push([a, c[2]]);
        d.tree.push({
          year: d.off.year,
          coach: c[0],
          mentor: d.staff[a].find((x) => x[2] === "HC")?.[0],
          from: a,
          to: t,
        });
      }
    }
    const available = (x) => x[0] && !current.has(x[0]) && x[2] === role;
    const options = (r() < 0.5 ? d.bank : college).filter(available);
    const hire =
      promoted || pick(options.length ? options : college.filter(available), r);
    if (!hire) throw Error("No available " + role);
    current.add(hire[0]);
    d.staff[t].unshift([
      hire[0],
      {
        HC: "Head Coach",
        OC: "Offensive Coordinator",
        DC: "Defensive Coordinator",
      }[role],
      role,
    ]);
    note(
      d,
      "Coaching",
      t,
      hire[0] + " hired as " + role + " from " + hire[1] + ".",
    );
  }
}
export function progress(d) {
  const all = totals(d.games.filter((g) => g.week <= 18));
  // Imported weeks have reports but never passed through healthWeek.
  const reported = new Map();
  if (playByPlay(d))
    for (let w = 1; w <= d.week; w++) {
      const out = new Set(
        (d.reports[w] || []).filter((r) => r[3] === "Out").map((r) => r[0]),
      );
      for (const id of out) reported.set(id, (reported.get(id) || 0) + 1);
    }
  const coaching = {};
  for (const t of ABBRS)
    coaching[t] = random(d.staff[t].find((c) => c[2] === "HC")?.[0])() - 0.5;
  for (const p of Object.values(d.players)) {
    if (["Former", "Retired"].includes(p.status)) {
      p.age++;
      continue;
    }
    const r = random(d.seed + "/growth/" + d.year + "/" + p.id);
    const l = all[p.id] || {},
      before = p.ovr;
    const [exit, workload] = curve(d, p);
    const youth = p.experience < 4;
    const reps = {
      QB: l.att / 440,
      RB: l.rush / 175,
      WR: l.tgt / 90,
      TE: l.tgt / 60,
    }[p.pos];
    const games = clamp((l.gp || 0) / 17, 0, 1);
    const opportunity =
      modern(d) && Number.isFinite(reps)
        ? games * 0.45 + 0.55 * clamp(reps, 0, 1)
        : games;
    const recovery =
      modern(d) && p.major && p.missed >= 6
        ? ["WR", "RB", "DB"].includes(p.pos)
          ? 1.5
          : 0.5
        : 0;
    const contractYear =
      modern(d) && p.deal?.end === d.year && opportunity > 0.65 && p.age < 30
        ? 0.5
        : 0;
    const development =
      (p.growth || 1) *
      (youth ? 0.21 + 0.15 * opportunity : 0.075) *
      (p.potential - before);
    const agePenalty =
      Math.max(0, exit - 0.17) * 7 +
      (playByPlay(d)
        ? Math.max(
            0,
            p.age - (p.pos === "RB" ? 27 : p.pos === "QB" ? 35 : 31),
          ) * 0.13
        : 0);
    const jump =
      youth && r() < 0.06 ? 5 : !youth && p.age < 29 && r() < 0.02 ? 4 : 0;
    const cliff = p.age >= 28 && r() < exit * 0.14 ? 7 : 0;
    let delta =
      development +
      contractYear -
      recovery +
      workload * 11 -
      agePenalty +
      (growthEnabled(d) && d.reviewYear === d.year
        ? (d.mentoring?.[p.id] ?? 0) * (youth ? 1 : 0.45)
        : (coaching[p.t] || 0) * 1.5) +
      (r() + r() - 1) * 5 +
      jump -
      cliff;
    // Gains get harder near the top. Otherwise elite ratings pile up over time.
    if (situational(d) && delta > 0 && before + delta > 82)
      delta =
        before >= 82
          ? delta * room(before)
          : 82 - before + (before + delta - 82) * room(82);
    p.ovr = clamp(round(before + delta), 40, 99);
    p.potential = clamp(p.potential + jump - cliff, 40, 99);
    p.age++;
    p.experience++;
    for (const k of Object.keys(p.attributes))
      p.attributes[k] = clamp(p.attributes[k] + p.ovr - before, 0, 99);
    if (Math.abs(p.ovr - before) >= 5)
      note(
        d,
        "Development",
        p.t,
        p.name +
          " " +
          before +
          " → " +
          p.ovr +
          " · " +
          (jump
            ? "breakout"
            : cliff
              ? "sudden decline"
              : p.ovr > before
                ? contractYear
                  ? "development in a contract year"
                  : "development and playing time"
                : recovery
                  ? "recovery from a major injury"
                  : "age and regression"),
        p,
      );
    p.priorOut = (p.missed || 0) + (reported.get(p.id) || 0);
    p.missed = 0;
    p.weeks = Math.max(0, (p.weeks || 0) - 28);
    if (!p.weeks) {
      p.injury = "";
      p.designation = "";
    }
    if (["RES", "INA", "EXE"].includes(p.status)) p.status = "ACT";
    p.snaps = 0;
    p.st = 0;
    for (const k of Object.keys(p.use))
      p.use[k] = round(0.42 * p.use[k] + (l[k] || 0));
  }
  delete d.mentoring;
}
export function depth(d, t, list) {
  const active = list
    .filter((p) => p.status === "ACT")
    .sort((a, b) => b.ovr - a.ovr);
  for (const pos in starters) {
    const group = active.filter((p) => p.pos === pos);
    group.forEach((p, i) => {
      const starts = i < starters[pos],
        usage = starts ? 1 : 0.35;
      p.rank = starts ? 1 : i - starters[pos] + 2;
      p.snaps = round(usage * 950);
      p.st = starts ? 30 : 150;
      // Preseason role priors prevent new starters inheriting a zero target share.
      if (pos === "WR" || pos === "TE")
        p.use.tgt = round(
          0.2 * p.use.tgt +
            ([238, 123, 72, 29, 10, 5][i] || 5) * (pos === "TE" ? 0.65 : 1),
        );
      if (pos === "RB") {
        p.use.rush = round(0.25 * p.use.rush + [470, 108, 34, 8][i]);
        p.use.tgt = [70, 47, 14, 7][i];
      }
      if (pos === "QB") p.use.rush = Math.max(35, p.use.rush);
      if (pos === "DL")
        p.use.sack = round(0.5 * p.use.sack + Math.max(1, 11 - i * 2));
    });
  }
}
export function recordInjury(p) {
  if (/concussion/i.test(p.injury)) p.concussions = (p.concussions || 0) + 1;
  if (p.weeks >= 20) {
    p.major = (p.major || 0) + 1;
    const loss = Math.min(
      Math.max(0, p.ovr - 40),
      /achilles/i.test(p.injury) && ["RB", "WR", "DB"].includes(p.pos) ? 5 : 3,
    );
    p.ovr -= loss;
    for (const k in p.attributes)
      p.attributes[k] = Math.max(0, p.attributes[k] - loss);
  }
  p.risk = Math.min(99, (p.risk || 0) + 3);
  p.durability = Math.max(1, (p.durability || 75) - (p.weeks >= 20 ? 4 : 1));
}
export function healthWeek(d, w, clubs) {
  const r = random(d.seed + "/health/" + d.year + "/" + w);
  d.reports[w] = [];
  const playing = new Set(
    d.games.filter((g) => g.week === w).flatMap((g) => [g.away, g.home]),
  );
  for (const t of ABBRS) {
    const roster = clubs[t].roster;
    for (const p of roster) {
      if (p.status === "DEV") continue;
      if (!p.weeks && p.designation === "Out" && w > d.week + 1) {
        p.designation = "";
        p.injury = "";
      }
      if (p.weeks) {
        if (p.firstAbsence) delete p.firstAbsence;
        else p.weeks--;
        if (!p.weeks) {
          p.designation = "";
          p.injury = "";
          p.ir = false;
          note(d, "Return", t, p.name + " cleared to return.", p);
        }
      }
      if (!playing.has(t)) continue;
      if (!(p.startThrough >= d.year) && !p.weeks && w > d.week + 1) {
        const [chance, types] = d.league.health[p.pos] || [0, []];
        const exposure = playByPlay(d)
          ? clamp(
              1 +
                (75 - (p.durability ?? 75)) * 0.003 +
                Math.max(0, p.age - 30) * 0.012,
              0.9,
              1.2,
            )
          : 1;
        if (
          r() <
          exposure * chance * (0.75 + p.risk / 60) * (p.rank === 1 ? 1.35 : 0.8)
        ) {
          let ticket = r() * types.reduce((s, a) => s + a[2], 0);
          const [type, n] =
            types.find((a) => (ticket -= a[2]) <= 0) || types[0];
          p.injury = type;
          p.weeks = n;
          if (/knee/i.test(type) && r() < 0.1) {
            p.injury = "ACL tear";
            p.weeks = 38 + Math.floor(11 * r());
          }
          if (/achilles/i.test(type)) {
            p.weeks = 37 + Math.floor(16 * r());
          }
          if (modern(d)) recordInjury(p);
          else {
            if (/concussion/i.test(type))
              p.concussions = (p.concussions || 0) + 1;
            if (p.weeks >= 20) {
              p.major = (p.major || 0) + 1;
              p.ovr = Math.max(40, p.ovr - 3);
            }
            p.risk = Math.min(99, p.risk + 3);
          }
          p.ir = p.weeks >= 4;
          p.designation = "Out";
          note(
            d,
            "Injury",
            t,
            p.name +
              " · " +
              p.injury +
              ", out " +
              p.weeks +
              " weeks" +
              (p.ir ? " · IR" : ""),
            p,
          );
        }
      }
      if (p.weeks) {
        p.missed = (p.missed || 0) + 1;
        p.injuryWeeks++;
        d.reports[w].push([p.id, t, p.injury, "Out"]);
      }
    }
  }
}
