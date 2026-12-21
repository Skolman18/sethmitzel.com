import { random } from "./stats.mjs";
import model from "./model8.mjs";

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const logistic = (x) => 1 / (1 + Math.exp(-x));
const skill = (p, k) => p.attributes?.[k] ?? p.ovr;
const unit = (ps, k) => ps.reduce((sum, p) => sum + skill(p, k), 0) / ps.length;
const tables = [[]];
export function splitScore(n) {
  if (!Number.isInteger(n) || n === 1 || n < 0 || n > 150)
    throw Error("Unsupported football score");
  // Prefer ordinary PATs and field goals to failed tries and rare safeties.
  const cost = { 2: 30, 3: 1.5, 6: 4, 7: 1, 8: 3 };
  const price = (a) => a.reduce((s, p) => s + cost[p], 0);
  for (let i = tables.length; i <= n; i++) {
    tables[i] = [7, 3, 8, 6, 2]
      .filter((v) => tables[i - v])
      .map((v) => [v, ...tables[i - v]])
      .sort((a, b) => price(a) - price(b))[0];
  }
  return tables[n].slice();
}
export function kickChance(distance, rating) {
  const [a, b, c] = model.kick;
  return logistic(
    a + b * distance + c * Math.max(0, distance - 40) + (rating - 80) * 0.025,
  );
}
export function fourthChance(yards, toGoal, urgent, coach) {
  const [a, b, c, d, e] = model.fourth;
  return logistic(
    a +
      b * Math.min(10, yards) +
      c * Math.max(0, toGoal - 40) +
      d * Math.max(0, 40 - toGoal) +
      e * urgent +
      5 * (model.coach[coach] || 0),
  );
}
function sampler(players, weight, rand) {
  const sums = [];
  let total = 0;
  for (const p of players) sums.push((total += weight(p)));
  return () => {
    const x = rand() * total;
    let i = 0;
    while (i + 1 < sums.length && x >= sums[i]) i++;
    return players[i];
  };
}
export function simulate(g, a, h, rand, count, choice) {
  const sample = (arr) => arr[Math.floor(rand() * arr.length)];
  for (const [o, d] of [
    [a, h],
    [h, a],
  ]) {
    o.box.situations = { third: [0, 0], fourth: [0, 0], long: 0 };
    const scheme = random((o.coach || o.t) + "/scheme/" + g.id.slice(0, 4));
    o.passBias = (scheme() + scheme() - 1) * 0.095;
    // Future clubs lean on franchise quarterbacks as the roster evolves.
    if (Number(g.id.slice(0, 4)) > 2026)
      o.passBias += clamp((o.qb.ovr - 80) * 0.0015, -0.02, 0.025);
    const front = d.defenders.slice(0, 11);
    o.pressure = unit(front, "Pressure") - unit(o.line, "Pass blocking");
    o.block = unit(o.line, "Run blocking") - unit(front, "Tackling");
    o.cover = unit(front, "Coverage");
    if (o.plan) o.passBias += 0.03 * o.plan.OC.shift;
    if (d.plan) {
      // An extra rusher comes at the expense of coverage.
      o.pressure += 4 * d.plan.DC.shift;
      o.cover -= 1.5 * d.plan.DC.shift;
    }
    if (o.impact && d.impact)
      o.edge += 0.009 * (o.impact.OC.effect - d.impact.DC.effect);
    o.target = sampler(o.catchers, (p) => p.weight, rand);
    o.runner = sampler(
      [...o.backs, o.qb, ...o.catchers.filter((p) => p.pos === "WR")],
      (p) => (p.pos === "RB" ? 65 : p.pos === "QB" ? 4 : 1) + p.use.rush,
      rand,
    );
    o.tackle = sampler(o.defenders, (p) => 10 + p.use.tkl, rand);
    o.rusher = sampler(
      o.defenders,
      (p) => 1 + p.use.sack ** 1.17 + (p.pos === "DL" ? 2 : 0),
      rand,
    );
  }
  let clock,
    ot = false,
    sudden = false;
  function touchdown(o, d, defensive = false) {
    o.score += 6;
    if (ot && (defensive || sudden || (o.reply && o.score > d.score))) return;
    if (
      ((!o.firstHalf && clock < 480) || ot) &&
      [-2, 1, 5].includes(o.score - d.score)
    ) {
      if (rand() < 0.48) {
        o.score += 2;
        o.add(o.qb, "two");
      }
    } else {
      o.add(o.k, "xpa");
      if (rand() < 0.955 + 0.001 * (skill(o.k, "Conversion") - 80)) {
        o.add(o.k, "xp");
        o.score++;
      }
    }
  }
  function spend(o, n) {
    const dt = Math.min(clock, n);
    clock -= dt;
    o.box.time += dt;
    // A postseason period break does not end the current possession.
    if (!clock && ot && g.week > 18) clock = 900;
  }
  function drive(o, d, start) {
    const { add } = o;
    let qb = o.injured
      ? o.reserve
      : !ot &&
          !o.firstHalf &&
          clock < 540 &&
          Math.abs(o.score - d.score) >= 21 &&
          o.reserve
        ? o.reserve
        : o.qb;
    let spot = start,
      down = 1,
      need = Math.min(10, spot);
    while (clock > 0) {
      const diff = o.score - d.score;
      if (
        !o.firstHalf &&
        !ot &&
        diff > 0 &&
        clock <= (4 - down) * 35 &&
        spot < 99
      ) {
        add(qb, "rush");
        add(qb, "ry", -1);
        spot++;
        need++;
        down++;
        spend(o, 39);
        continue;
      }
      const hurry = clock < 120 && diff <= 0;
      const must = diff < 0 && !o.firstHalf && (clock < 145 || ot);
      const kick = spot + 17;
      const finalKick =
        (clock <= 12 ||
          (!ot && !o.firstHalf && diff === -3 && clock <= 24 && kick <= 55) ||
          (ot && (sudden || o.reply) && diff >= -2 && kick <= 36)) &&
        kick <= 65 &&
        (o.firstHalf || (diff >= -3 && diff <= 0));
      if (
        finalKick ||
        (down === 4 &&
          !(must && (diff < -3 || kick > 60)) &&
          ((must && diff >= -3 && kick <= 53) ||
            rand() >
              fourthChance(
                need,
                spot,
                diff < -3 && clock < 300 && !o.firstHalf,
                o.coach,
              )))
      ) {
        spend(o, 6);
        if (
          kick <= count(57 + 2 * (o.plan?.STC.shift ?? 0), 3, 51, 65) ||
          finalKick ||
          must
        ) {
          add(o.k, "fga");
          if (
            rand() <
            kickChance(
              kick,
              skill(o.k, "Accuracy") + 4 * (o.impact?.STC.effect ?? 0),
            )
          ) {
            o.box.situations.long = Math.max(o.box.situations.long, kick);
            add(o.k, "fg");
            o.score += 3;
            return kickoff(d);
          }
          return Math.min(80, 100 - spot - 7);
        }
        const gross = count(
          47 + (skill(o.punter, "Power") - 80) * 0.12,
          8,
          15,
          75,
        );
        const distance = Math.min(
          gross,
          spot +
            count(1 - (skill(o.punter, "Placement") - 80) * 0.15, 6, -12, 12),
        );
        add(o.punter, "punt");
        add(o.punter, "puntY", Math.min(spot, distance));
        if (distance >= spot) return 80;
        let back = 0;
        if (rand() < 0.42) {
          back = count(9, 7, -4, 48);
          d.add(d.pr, "pr");
          d.add(d.pr, "py", back);
        }
        const next = clamp(100 - spot + distance - back, 1, 99);
        if (next > 80) add(o.punter, "inside");
        return next;
      }
      if (o.injured) qb = o.reserve;
      const context =
        spot <= 12 ? 2 : need <= 2 ? 1 : down >= 3 && need >= 6 ? 3 : 0;
      const [b0, b1, b2, b3, b4] = model.pass;
      const pass =
        rand() <
        clamp(
          logistic(
            b0 +
              b1 * Math.min(3, down) +
              b2 * Math.min(need, 10) +
              b3 * Math.max(0, 20 - spot) +
              b4 * (must || hurry),
          ) -
            0.071 +
            o.passBias +
            (o.passRate - 0.55) * 0.82 -
            diff * 0.005,
          0.08,
          0.96,
        );
      let y = 0,
        carrier = qb,
        pick = false,
        incomplete = false,
        sacked = false;
      const edge =
        o.edge -
        (Number(g.id.slice(0, 4)) > 2026 ? 0.007 : 0) +
        (qb.ovr - o.qb.ovr) * 0.0037 +
        o.form +
        (g.neutral ? 0 : o === h ? 0.008 : -0.008);
      if (pass) {
        if (
          rand() <
          clamp(
            0.069 +
              0.0014 * o.pressure -
              0.001 * (skill(qb, "Pocket") - 80) -
              edge * 0.11,
            0.025,
            0.15,
          )
        ) {
          y = -count(6.6, 3, 1, 18);
          sacked = true;
          add(qb, "taken");
          add(qb, "lost", Math.max(y, spot - 100));
          const r = d.rusher();
          for (const key of ["sack", "hit", "tfl"]) d.add(r, key);
        } else {
          carrier = o.target();
          const air = Math.min(spot + 5, sample(model.air[context]));
          add(qb, "att");
          add(carrier, "tgt");
          const [c0, c1, c2] = model.catch;
          const chance = logistic(
            c0 +
              0.048 +
              c1 * Math.max(0, air) +
              c2 * 0.45 * Math.max(0, 20 - spot) +
              0.01 * (skill(qb, "Accuracy") - 80) +
              0.009 * (skill(carrier, "Hands") - o.cover) +
              0.007 * (skill(carrier, "Separation") - o.cover) +
              0.00055 * Math.max(air, 0) * (skill(qb, "Arm") - 80) +
              edge * 1.5,
          );
          if (
            rand() <
            clamp(
              0.021 +
                0.0005 * (air - 7) +
                0.0006 * (o.cover - skill(qb, "Decisions")) -
                edge * 0.04,
              0.006,
              0.07,
            )
          ) {
            pick = true;
            add(qb, "int");
            d.add(
              choice(d.defenders, (p) => (p.pos === "DB" ? 5 : 1)),
              "pick",
            );
            y = air;
          } else if (rand() < chance) {
            y = clamp(
              air +
                sample(model.after[context]) +
                (rand() < (spot <= 12 ? 0.98 : 0.47) ? 1 : 0),
              spot - 100,
              spot,
            );
            add(qb, "cmp");
            add(qb, "pass", y);
            add(carrier, "rec");
            add(carrier, "yards", y);
          } else {
            incomplete = true;
            if (rand() < 0.37) d.add(d.tackle(), "pd");
          }
        }
      } else {
        carrier = o.runner();
        if (carrier === o.qb) carrier = qb;
        y = clamp(
          sample(model.run[context]) +
            Math.round(
              edge * 5 +
                (spot <= 12 ? 1.1 : -0.02) +
                0.025 * o.block +
                0.02 *
                  (skill(carrier, carrier === qb ? "Mobility" : "Rushing") -
                    80) +
                rand() -
                0.5,
            ),
          spot - 100,
          spot,
        );
        add(carrier, "rush");
        add(carrier, "ry", y);
        if (y < 0) d.add(d.tackle(), "tfl");
      }
      if (
        sacked &&
        o.reserve &&
        qb === o.qb &&
        !(qb.startThrough >= Number(g.id.slice(0, 4))) &&
        rand() < 0.02 + (qb.risk || 0) * 0.00045
      )
        o.injured = true;
      const fumble =
        !pick && !incomplete && y < spot && rand() < (sacked ? 0.075 : 0.006);
      if (fumble) {
        add(carrier, "fum");
        d.add(d.tackle(), "ff");
        d.add(d.tackle(), "fr");
      }
      if (down >= 3) {
        const result = o.box.situations[down === 3 ? "third" : "fourth"];
        result[1]++;
        if (!pick && !fumble && y >= need) result[0]++;
      }
      const stop =
        incomplete || pick || fumble || y >= spot || (down === 4 && y < need);
      // Preserve a last kick after a gain in bounds, using a timeout or a spike.
      const saveKick =
        !ot &&
        !o.firstHalf &&
        diff === -3 &&
        clock >= 9 &&
        clock <= 40 &&
        !stop &&
        spot - y <= 40 &&
        spot - y > 0;
      const elapsed = stop
        ? count(11, 3, 3, 17)
        : hurry
          ? count(17, 5, 7, 30)
          : count(34.5, 6, 8, 45);
      spend(o, saveKick ? Math.min(clock - 2, elapsed) : elapsed);
      spot -= y;
      if (pick || fumble) {
        if (spot <= 0) return 80;
        if (rand() < 0.082) {
          d.add(d.tackle(), "dtd");
          touchdown(d, o, true);
          return kickoff(o);
        }
        return clamp(100 - spot - count(6, 8, 0, 42), 1, 99);
      }
      if (spot <= 0) {
        if (pass) {
          add(qb, "ptd");
          add(carrier, "td");
        } else add(carrier, "rtd");
        touchdown(o, d);
        return kickoff(d);
      }
      if (spot >= 100) {
        d.add(d.tackle(), "safety");
        d.score += 2;
        return 65;
      }
      if (!incomplete) {
        const t = d.tackle();
        d.add(t, "solo");
        d.add(t, "tkl");
        if (rand() < 0.43) {
          const u = d.tackle();
          if (u !== t) {
            d.add(u, "ast");
            d.add(u, "tkl");
          }
        }
      }
      if (y >= need) {
        down = 1;
        need = Math.min(10, spot);
      } else if (++down > 4) return 100 - spot;
      else need -= y;
    }
  }
  function kickoff(o) {
    if (rand() > 0.74) return 65;
    const y = count(26, 7, 6, 60);
    o.add(o.kr, "kr");
    o.add(o.kr, "ky", y);
    return 95 - y;
  }
  const first = rand() < 0.5 ? a : h;
  for (const half of [1, 2, 3]) {
    ot = half === 3;
    if (ot && a.score !== h.score) break;
    if (ot) g.ot = 1;
    const post = g.week > 18;
    // Postseason possession and downs carry over period breaks.
    clock = ot ? (post ? 900 : 600) : 1800;
    let o = ot
      ? rand() < 0.5
        ? a
        : h
      : half === 1
        ? first
        : first === a
          ? h
          : a;
    let spot = kickoff(o);
    for (let i = 0; clock > 0; i++) {
      const d = o === a ? h : a;
      o.firstHalf = half === 1;
      o.reply = ot && i === 1;
      sudden = ot && i > 1;
      const before = d.score;
      spot = drive(o, d, spot);
      if (ot && (d.score > before || (i >= 1 && a.score !== h.score))) break;

      o = d;
    }
  }
  for (const o of [a, h]) {
    const pool = [...o.catchers, ...o.defenders, ...o.line];
    for (let j = count(6, 2.4); j > 0; j--) {
      const p = sample(pool);
      o.add(p, "pen");
      o.add(p, "penalty", rand() < 0.55 ? 5 : rand() < 0.65 ? 10 : 15);
    }
  }
  Object.assign(g, {
    as: a.score,
    hs: h.score,
    box: { [a.t]: a.box, [h.t]: h.box },
  });
}
