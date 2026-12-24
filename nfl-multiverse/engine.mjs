import { growthEnabled, staffImpact, trackStaff } from "./coaching-growth.mjs";
import { gamePlan } from "./playbook.mjs";
import { simulate, splitScore } from "./field.mjs";
import { modern, playByPlay, situational, staffPaths } from "./stats.mjs";
import { prediction } from "./bridge.mjs";
import { correctWeek } from "./box-edit.mjs";
import {
  production,
  activate,
  protect,
  goals,
  fillDepth,
  seasonGoal,
  locks,
} from "./control.mjs";
import { winner } from "./honors.mjs";
import { closeness, gameGoals, reachGoals } from "./stat-goals.mjs";
import { standings } from "./standings.mjs";
import { tradeWindow } from "./transactions.mjs";
import { healthWeek } from "./careers.mjs";
import { random } from "./stats.mjs";
export { random, totals } from "./stats.mjs";
import { vote, schedule, calendar } from "./honors.mjs";
import { ABBRS } from "./standings.mjs";
export const rules = {
  regular: 18,
  end: calendar.superBowl,
  otSeconds: 600,
  playoffOT: 900,
};
const clamp = (x, min, max) => Math.min(max, Math.max(min, x));
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const group = (list, ...positions) =>
  list.filter((p) => positions.includes(p.pos));
// Chemistry, scheme changes and other effects that ratings miss. Fixed for the
// season, so a club can beat or miss its roster the way real clubs do.
function seasonSwing(d, t) {
  const r = random(d.seed + "/swing/" + d.year + "/" + t);
  return 0.034 * Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.2831853 * r());
}
export function prepare(d) {
  const clubs = {};
  // Preserve player iteration order across worker resumes and trades.
  const rosters = Object.fromEntries(ABBRS.map((t) => [t, []]));
  for (const p of Object.values(d.players))
    if (rosters[p.t] && ["ACT", "INA", "DEV"].includes(p.status))
      rosters[p.t].push(p);
  for (const t of ABBRS) {
    const roster = rosters[t];
    const real = (d.history || d.games).filter(
      (g) => g.real && [g.home, g.away].includes(t),
    );
    // Team residual captures system, blocking and coaching effects missed by individual box scores.
    const margin =
      real.reduce((n, g) => n + (g.home === t ? 1 : -1) * (g.hs - g.as), 0) /
      (real.length + 6);
    const passRate =
      mean(
        real.map((g) => {
          let b = g.box[t].total;
          return b.att / (b.att + b.rush);
        }),
      ) || 0.55;
    clubs[t] = {
      roster,
      modern: modern(d),
      field: playByPlay(d),
      late: situational(d),
      swing: situational(d) && d.year > 2026 ? seasonSwing(d, t) : 0,
      plan:
        !d.universe || d.universe.model >= 10 || d.playbookVersion === 10
          ? gamePlan(d, t)
          : null,
      coach: d.staff?.[t]?.find((c) => c[2] === "HC")?.[0],
      margin: real.length ? margin : (d.priorWins[t] - 8.5) * 1.25,
      passRate:
        playByPlay(d) && !real.length && d.clubs?.[t]?.passing
          ? 0.55 + 0.77 * (d.clubs[t].passing - 0.54)
          : passRate,
    };
  }
  if (d.league && growthEnabled(d) && playByPlay(d))
    for (const t of ABBRS)
      clubs[t].impact = staffImpact(d, t, clubs[t].roster, clubs[t].plan);
  return clubs;
}
function scoring(n) {
  const out = [];
  while (n >= 6 && n !== 8) {
    let points = n === 6 || n === 9 ? 6 : 7;
    out.push(points);
    n -= points;
  }
  while (n >= 3 && n !== 4) {
    out.push(3);
    n -= 3;
  }
  while (n >= 2) {
    out.push(2);
    n -= 2;
  }
  return out;
}
export function play(g, clubs, seed, baseWeek, fixed) {
  const field = clubs[g.home].field;
  const future = Number(g.id.slice(0, 4)) > 2026;
  const rand = random(seed + "/" + g.id);
  const norm = () =>
    Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(6.2831853 * rand());
  const count = (avg, sd, lo = 0, hi = 100) =>
    clamp(Math.round(avg + norm() * sd), lo, hi);
  function choice(arr, weight) {
    let weights = arr.map(weight),
      x = rand() * weights.reduce((a, b) => a + b, 0);
    return arr.find((_, i) => (x -= weights[i]) < 0) || arr.at(-1);
  }
  function side(t) {
    const { roster, margin, passRate } = clubs[t];
    const rated = roster
      .map((p) => {
        let missing =
          p.status === "DEV" ||
          p.weeks > 0 ||
          (g.week === baseWeek + 1 &&
            (p.designation === "Out" ||
              (p.designation === "Doubtful" && rand() < 0.85) ||
              (p.designation === "Questionable" && rand() < 0.2)));
        return {
          ...p,
          missing,
          priority:
            p.ovr -
            p.rank * 3 +
            (p.startThrough >= Number(g.id.slice(0, 4)) ? 100 : 0) -
            (missing ? 350 : 0),
        };
      })
      .sort((a, b) => b.priority - a.priority);
    const get = (...pos) => group(rated, ...pos);
    const active = (pos) => get(pos).filter((p) => p.priority > 0);
    const qb = field
        ? get("QB").find((p) => !p.missing) || get("QB")[0]
        : get("QB")[
            !(get("QB")[0].startThrough >= Number(g.id.slice(0, 4))) &&
            rand() <
              (future && clubs[t].modern
                ? get("QB")[0].ovr >= 83
                  ? 0.075
                  : 0.12
                : 0.1) &&
            get("QB")[1]?.priority > 0
              ? 1
              : 0
          ],
      k = get("K")[0],
      punter = get("P")[0];
    const backs = active("RB").slice(0, 3),
      catchers = [
        ...active("WR").slice(0, 5),
        ...active("TE").slice(0, 3),
        ...backs,
      ];
    if (!backs.length) backs.push(get("RB")[0]);
    const defenders = get("DB", "DL", "LB")
      .filter((p) => p.priority > 0)
      .slice(0, 19);
    const offense = mean(
      [...catchers.slice(0, 4), ...get("OL").slice(0, 5), backs[0]].map(
        (p) => p.ovr,
      ),
    );
    // Defenses shift coverage when one target dominates. Redistribute the
    // excess opportunity to other eligible receivers before sampling.
    if (future || field) {
      for (const p of catchers)
        p.weight =
          (13 + Math.min(260, p.use.tgt)) ** (field ? 1.11 : 1.21) *
          (p.ovr / 80) ** (future && clubs[t].late ? 3.2 : 1.8);
      const all = catchers.reduce((s, p) => s + p.weight, 0);
      for (const p of catchers)
        p.weight = Math.min(p.weight, (all - p.weight) * 0.615);
    }
    const defense = mean(defenders.slice(0, 11).map((p) => p.ovr));
    const box = { lines: {}, total: {}, time: 0 };
    // Include participants with no counting stats in game appearances.
    for (const p of [
      qb,
      k,
      punter,
      ...get("OL").slice(0, 5),
      ...catchers,
      ...defenders,
      ...active("LS"),
    ])
      box.lines[p.id] = {};
    const add = (p, k, n = 1) => {
      const line = (box.lines[p.id] ??= {});
      line[k] = (line[k] || 0) + n;
      box.total[k] = (box.total[k] || 0) + n;
    };
    const returner = (key) =>
      choice([...catchers, ...active("DB")], (p) => 0.01 + p.use[key] ** 2);
    return {
      t,
      impact: clubs[t].impact,
      late: clubs[t].late,
      swing: clubs[t].swing,
      plan: clubs[t].plan,
      coach: clubs[t].coach,
      reserve: field ? get("QB").find((p) => p !== qb && !p.missing) : null,
      line: get("OL").slice(0, 5),
      qb,
      k,
      punter,
      backs,
      catchers,
      defenders,
      offense,
      defense,
      box,
      add,
      margin,
      passRate,
      score: 0,
      kr: returner("kr"),
      pr: returner("pr"),
    };
  }
  const a = side(g.away),
    h = side(g.home);
  if (fixed) {
    const split = field ? splitScore : scoring;
    a.script = split(fixed.as);
    h.script = split(fixed.hs);
  }
  const pace = Math.max(
    count(10.7, 0.8, 8, 14),
    a.script?.length || 0,
    h.script?.length || 0,
  );
  for (const [o, d] of [
    [a, h],
    [h, a],
  ]) {
    o.edge = clamp(
      (o.qb.ovr - 80) * 0.0037 +
        (o.offense - 79) * 0.004 -
        (d.defense - 80) * 0.005 +
        (o.margin - d.margin) * 0.005 +
        (g.neutral ? 0 : o === h ? 0.012 : -0.012),
      -0.14,
      0.16,
    );
    o.form = norm() * 0.011;
  }
  if (field && !fixed) return simulate(g, a, h, rand, count, choice);
  function drive(o, d, ot = false, sudden = false, reply = false) {
    const { add, qb, k } = o;
    // Late clock management: end a tied game safely or set up a tying field goal.
    const draw =
        o.last && d.score === o.score && rand() < 0.6
          ? 0.8
          : o.last && d.score - o.score === 3 && rand() < 0.54
            ? 0.32
            : rand(),
      edge =
        o.edge + o.form + clamp((d.score - o.score) * 0.002, -0.055, 0.055);
    const scripted = o.script?.shift() || 0;
    if (scripted === 2) {
      o.score += 2;
      add(o.defenders[0], "safety");
    }
    const td = fixed ? scripted >= 6 : draw < 0.227 + edge,
      fg = fixed ? scripted === 3 : !td && draw < 0.426 + edge * 1.14;
    const turnover = !td && !fg && draw < 0.54 + edge * 0.95;
    const interception = turnover && rand() < 0.62;
    const plays = count(td ? 7.3 : fg ? 7.5 : 4.5, 2.3, turnover ? 1 : 3, 14);
    o.box.time += Math.round(plays * (23 + rand() * 11));
    const defender = () => choice(d.defenders, (p) => 10 + p.use.tkl);
    const passRate = clamp(
      o.passRate + 0.023 + (d.score - o.score) * 0.005,
      0.4,
      0.79,
    );
    for (let i = 1; i <= plays; i++) {
      const end = i === plays,
        score = end && td,
        pick = end && interception;
      const pass = pick || rand() < (score ? 0.58 : passRate);
      let carrier = qb;
      if (pass) {
        if (!pick && !score && rand() < 0.072) {
          const rusher = choice(
            d.defenders,
            (p) =>
              1 +
              p.use.sack ** (future ? 1.14 : 1.21) +
              (p.pos === "DL" ? 2 : 0),
          );
          add(qb, "taken");
          add(qb, "lost", -count(6.7, 3, 1, 19));
          d.add(rusher, "sack");
          d.add(rusher, "hit");
          d.add(rusher, "tfl");
        } else {
          const target = choice(o.catchers, (p) =>
            future || field
              ? p.weight
              : (13 + Math.min(197, p.use.tgt)) ** 1.09 * (p.ovr / 80) ** 1.8,
          );
          add(qb, "att");
          add(target, "tgt");
          if (pick) {
            add(qb, "int");
            d.add(
              choice(d.defenders, (p) => (p.pos === "DB" ? 5 : 1)),
              "pick",
            );
          } else if (score || rand() < 0.657 + edge * 0.45) {
            const y = score
              ? count(10, 11, 1, 65)
              : count((future ? 10.1 : 9.8) + edge * 18, 8, -4, 48) +
                (rand() < 0.026 ? 22 : 0);
            add(qb, "cmp");
            add(qb, "pass", y);
            add(target, "rec");
            add(target, "yards", y);
            carrier = target;
            if (score) {
              add(qb, "ptd");
              add(target, "td");
            }
          } else {
            if (rand() < 0.37) d.add(defender(), "pd");
            if (!(end && turnover)) continue;
            // On a failed final dropback, account for the loose ball as a strip sack.
            add(qb, "att", -1);
            add(target, "tgt", -1);
            add(qb, "taken");
            add(qb, "lost", -6);
            const strip = d.defenders[0];
            d.add(strip, "sack");
            d.add(strip, "hit");
          }
        }
      } else {
        carrier = choice(
          [...o.backs, qb, ...o.catchers.filter((p) => p.pos === "WR")],
          (p) => (p.pos === "RB" ? 36 : 4) + p.use.rush,
        );
        const y = score
          ? count(4, 5, 1, 25)
          : count(3.61 + edge * 6, 4, -5, 22) + (rand() < 0.035 ? 16 : 0);
        add(carrier, "rush");
        add(carrier, "ry", y);
        if (score) add(carrier, "rtd");
        if (y < 0) d.add(defender(), "tfl");
      }
      if (end && turnover && !pick) {
        add(carrier, "fum");
        d.add(defender(), "ff");
        d.add(defender(), "fr");
      }
      if (!score && !pick) {
        const tackler = defender();
        d.add(tackler, "solo");
        d.add(tackler, "tkl");
        if (rand() < 0.43) {
          let helper = defender();
          if (helper !== tackler) {
            d.add(helper, "ast");
            d.add(helper, "tkl");
          }
        }
      }
    }
    let scored = o;
    if (td || (!fixed && turnover && rand() < 0.094)) {
      if (!td) {
        scored = d;
        d.add(defender(), "dtd");
      }
      scored.score += 6;
      if (!(ot && (sudden || !td || (reply && scored.score > d.score)))) {
        if (scripted === 8) {
          scored.add(qb, "two");
          scored.score += 2;
          return;
        }
        scored.add(scored.k, "xpa");
        if (fixed ? scripted === 7 : rand() < 0.954) {
          scored.add(scored.k, "xp");
          scored.score++;
        }
      }
    } else if (fg) {
      add(k, "fga");
      if (fixed || rand() < 0.852 + (k.ovr - 80) * 0.004) {
        add(k, "fg");
        o.score += 3;
      }
    } else if (!turnover && rand() < 0.87) {
      add(o.punter, "punt");
      add(o.punter, "puntY", count(46, 8, 17, 72));
      if (rand() < 0.4) add(o.punter, "inside");
      if (rand() < 0.42) {
        d.add(d.pr, "pr");
        d.add(d.pr, "py", count(9, 7, -5, 50));
      }
    }
  }
  for (let j = 0; j < pace; j++) {
    drive(a, h);
    h.last = j === pace - 1;
    drive(h, a);
    h.last = false;
  }
  // Both clubs get an opening possession unless the defense scores or
  // regulation overtime expires. Subsequent scores end the game immediately.
  let extra = 0;
  if (a.score === h.score && !fixed) {
    g.ot = 1;
    let first = rand() < 0.5 ? a : h,
      second = first === a ? h : a;
    const post = g.week > rules.regular;
    for (let i = 0; post || extra < rules.otSeconds; i++) {
      const [o, d] = i % 2 ? [second, first] : [first, second];
      const before = d.score;
      drive(o, d, true, i >= 2, i === 1);
      extra += count(152, 50, 40, 300);
      if (!post) extra = Math.min(extra, rules.otSeconds);
      if (d.score > before || (i >= 1 && a.score !== h.score)) break;
    }
  }
  const seconds = 3600 + extra;
  a.box.time = Math.round((seconds * a.box.time) / (a.box.time + h.box.time));
  h.box.time = seconds - a.box.time;
  for (const [o, d] of [
    [a, h],
    [h, a],
  ]) {
    for (let j = 0, n = count(6, 2.4); j < n; j++) {
      let p = choice([...o.catchers, ...o.defenders], () => 1);
      o.add(p, "pen");
      o.add(p, "penalty", rand() < 0.55 ? 5 : rand() < 0.65 ? 10 : 15);
    }
    for (let j = 0; j < 1 + (d.box.total.fg || 0) + (d.box.total.xpa || 0); j++)
      if (rand() < 0.74) {
        o.add(o.kr, "kr");
        o.add(o.kr, "ky", count(26, 7, 6, 60));
      }
  }
  Object.assign(g, {
    as: a.score,
    hs: h.score,
    box: { [a.t]: a.box, [h.t]: h.box },
  });
}
export function advance(d, to, progress = () => {}) {
  let clubs = prepare(d);
  if (d.current >= 16 && !d.pro) vote(d, 16);
  if (d.current >= 18 && !d.ap) vote(d, 18);
  while (d.current < Math.min(to, rules.end)) {
    const w = ++d.current;
    progress(w);
    // Injuries can lower ratings, so a long jump must see what weekly play sees.
    if (staffPaths(d)) clubs = prepare(d);
    if (d.locks?.length) {
      activate(d, d.year, w);
      fillDepth(d);
      clubs = prepare(d);
      if (
        w === 19 &&
        seasonGoal(d) &&
        !Object.values(standings(d.games).seeds).flat().includes(seasonGoal(d))
      )
        throw Error(
          "The locked champion cannot reach the playoffs. Branch earlier or remove conflicting results.",
        );
    }
    if (w > rules.regular) schedule(d, w);
    if (d.league) {
      healthWeek(d, w, clubs);
      tradeWindow(d, w, clubs);
      if (playByPlay(d) && w >= 6 && w <= 9 && d.year > 2026)
        clubs = prepare(d);
      if (d.locks?.length) protect(d);
    }
    for (const g of d.games.filter((g) => g.week === w && g.hs == null)) {
      const plan = d.locks?.length ? goals(d, g) : {};
      const stats = d.locks?.length ? gameGoals(d, g, locks(d)) : [];
      const pick = prediction(d, g);
      if (pick && !plan.key) {
        if (pick.as != null || pick.win === "Tie")
          plan.key = { as: pick.as ?? 20, hs: pick.hs ?? 20 };
        else plan.win = pick.win;
        g.forced = true;
      }
      let attempt = 0,
        best = -Infinity,
        selected;
      do {
        delete g.ot;
        play(
          g,
          clubs,
          attempt ? d.seed + "/lock/" + attempt : d.seed,
          d.week,
          plan.key,
        );
        if (
          (!plan.win && !plan.playerGoals?.length && !stats.length) ||
          plan.key
        )
          break;
        const score =
          (plan.win && winner(g) !== plan.win ? -1e6 : 0) +
          (stats.length ? closeness(g, stats) : 0) +
          (plan.playerGoals || []).reduce((v, e) => {
            const l = g.box[e.t].lines[e.id] || {};
            return (
              v +
              (l.pass || 0) / 20 +
              (l.ry || 0) / 8 +
              (l.yards || 0) / 8 +
              (l.ptd || l.td || l.rtd || l.sack || l.pick || 0) * 6 -
              (l.int || 0) * 4
            );
          }, 0);
        if (score > best) {
          best = score;
          selected = { ...g };
        }
        attempt++;
      } while (
        attempt < 80 &&
        ((plan.win && best < 0) ||
          (stats.length && attempt < 12) ||
          (plan.playerGoals?.length && attempt < 2 && g.week % 2 === 0))
      );
      if (selected) {
        delete g.ot;
        Object.assign(g, selected);
      }
      if (plan.win && !plan.key && winner(g) !== plan.win)
        play(
          g,
          clubs,
          d.seed,
          d.week,
          g.home === plan.win ? { as: 20, hs: 24 } : { as: 24, hs: 20 },
        );
      if (w <= 18 && d.league) trackStaff(d, g);
      if (plan.key) {
        plan.key.done = true;
        g.forced = true;
      }
      if (plan.playerGoals?.length) production(d, g, plan.playerGoals);
      if (stats.length) reachGoals(d, g, stats, !!plan.key, plan.win);
    }
    correctWeek(d, w);
    const champion = seasonGoal(d);
    if (
      w >= 19 &&
      champion &&
      d.games.some(
        (g) =>
          g.week === w &&
          [g.away, g.home].includes(champion) &&
          winner(g) !== champion,
      )
    )
      throw Error(
        "This result eliminates the locked champion. Remove that lock first.",
      );
    vote(d, w);
  }
  return d;
}
