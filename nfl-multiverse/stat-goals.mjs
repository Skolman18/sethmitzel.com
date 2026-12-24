// Season stat totals and team records chosen by the user. Each game is steered
// toward the goal and connected numbers move with it, so passing still equals
// receiving and touchdowns still equal the score.
import { random, totals } from "./stats.mjs";

// [label, positions, most per game]
export const statKeys = {
  pass: ["passing yards", ["QB"], 400],
  ptd: ["passing TDs", ["QB"], 5],
  int: ["interceptions thrown", ["QB"], 4],
  ry: ["rushing yards", ["RB", "QB", "WR", "TE"], 190],
  rtd: ["rushing TDs", ["RB", "QB", "WR", "TE"], 3],
  yards: ["receiving yards", ["WR", "TE", "RB"], 190],
  td: ["receiving TDs", ["WR", "TE", "RB"], 3],
  rec: ["catches", ["WR", "TE", "RB"], 13],
  sack: ["sacks", ["DL", "LB", "DB"], 3],
  pick: ["interceptions", ["DB", "LB", "DL"], 2],
  tkl: ["tackles", ["LB", "DB", "DL"], 15],
};
export const seasonGames = 17;
const counts = ["ptd", "int", "rtd", "td", "sack", "pick"];
export const goalText = (e) =>
  e.goals
    .map(
      (x) =>
        x.n.toLocaleString("en-US") +
        (x.min ? "+ " : " ") +
        (x.n === 1
          ? statKeys[x.k][0].replace(
              /(TD|sack|tackle|yard|interception)s\b/,
              "$1",
            )
          : statKeys[x.k][0]),
    )
    .join(", ");
const regular = (d, t) =>
  d.games.filter((g) => g.week <= 18 && [g.home, g.away].includes(t));
// What a player has so far and how many games are left in the chosen season.
export function outlook(d, id, t, year) {
  if (d.off || year !== d.year) return { past: {}, left: seasonGames };
  return {
    past: totals(d.games.filter((g) => g.week <= 18 && g.hs != null))[id] || {},
    left: regular(d, t).filter((g) => g.hs == null).length,
  };
}
export function teamOutlook(d, t, year) {
  if (d.off || year !== d.year) return { w: 0, played: 0, left: seasonGames };
  const games = regular(d, t),
    done = games.filter((g) => g.hs != null);
  return {
    w: done.filter((g) => (g.home === t ? g.hs > g.as : g.as > g.hs)).length,
    played: done.length,
    left: games.length - done.length,
  };
}
// scale 1 is the hard limit. Smaller values test whether a goal is plausible.
export function goalIssue(d, e, scale = 1) {
  const { past, left } = outlook(d, e.id, e.t, e.year);
  for (const { k, n, min } of e.goals) {
    const have = past[k] || 0,
      name = statKeys[k][0];
    if (have > n && !min)
      return "Already at " + have.toLocaleString("en-US") + " " + name + ".";
    const most = Math.floor(have + left * statKeys[k][2] * scale);
    if (n > most)
      return (
        "Too many " +
        name +
        (left === seasonGames
          ? " for one season"
          : " with " + left + (left === 1 ? " game" : " games") + " left") +
        ". The most is " +
        most.toLocaleString("en-US") +
        "."
      );
  }
  return "";
}
export function winsIssue(d, e) {
  const { w, left } = teamOutlook(d, e.t, e.year);
  return e.n < w || e.n > w + left
    ? "The " +
        e.year +
        " record can only finish between " +
        w +
        " and " +
        (w + left) +
        " wins."
    : "";
}
// Spread the remaining wins over the remaining schedule. When both clubs have a
// chosen record, the better one wins every meeting so neither runs out of room.
export function winPlan(d, g, locks) {
  const goals = Object.fromEntries(
    locks.filter((e) => e.kind === "wins").map((e) => [e.t, e.n]),
  );
  const head = (x) => (goals[x.home] >= goals[x.away] ? x.home : x.away);
  const shared = (x) => x.home in goals && x.away in goals;
  if (shared(g)) return head(g);
  const t = [g.home, g.away].find((t) => t in goals);
  if (!t) return null;
  const { w } = teamOutlook(d, t, d.year);
  const rest = regular(d, t).filter((x) => x.hs == null),
    open = rest.filter((x) => !shared(x));
  const need =
    goals[t] - w - rest.filter((x) => shared(x) && head(x) === t).length;
  return random(d.seed + "/wins/" + t + g.id)() < need / open.length
    ? t
    : t === g.home
      ? g.away
      : g.home;
}

function share(d, e, x, g) {
  const { past, left } = outlook(d, e.id, d.players[e.id].t, d.year);
  const need = Math.max(0, x.n - (past[x.k] || 0));
  if (left <= 1) return need;
  const rand = random(d.seed + "/goal/" + e.id + x.k + g.id),
    pace = need / left;
  if (counts.includes(x.k)) {
    const cap = Math.ceil(pace) + 2;
    let v = 0;
    for (let p = rand(); p > Math.exp(-pace); p *= rand()) v++;
    return Math.min(
      need,
      Math.max(
        need - (left - 1) * Math.max(1, Math.ceil(pace)),
        Math.min(v, cap),
      ),
    );
  }
  return Math.round(pace * (0.62 + rand() * 0.76));
}
export function gameGoals(d, g, locks) {
  if (g.week > 18) return [];
  const list = [];
  for (const e of locks) {
    const p = d.players[e.id];
    if (e.kind !== "stats" || ![g.home, g.away].includes(p?.t)) continue;
    const last = regular(d, p.t).filter((x) => x.hs == null).length <= 1;
    for (const x of e.goals)
      list.push({
        id: e.id,
        t: p.t,
        k: x.k,
        n: share(d, e, x, g),
        min: x.min,
        last,
      });
  }
  return list;
}
// Prefer the version of the game that already looks closest to the goal.
export const closeness = (g, list) =>
  1000 /
  (1 +
    list.reduce((sum, x) => {
      const v = g.box[x.t].lines[x.id]?.[x.k] || 0;
      const off = x.min ? Math.max(0, x.n - v) : Math.abs(x.n - v);
      return sum + off / (statKeys[x.k][2] / 5);
    }, 0));

export function reachGoals(d, g, list, fixed, favored) {
  const wanted = (id, k) => list.some((x) => x.id === id && x.k === k);
  const held = (id, k) =>
    wanted(id, k) ||
    d.locks.some((e) => e.kind === "record" && e.id === id && e.stat === k);
  const get = (l, k) => l[k] || 0;
  const bump = (l, k, n) => {
    if (n) l[k] = Math.round((get(l, k) + n) * 2) / 2;
  };
  const top = (rows, k) => rows.sort((a, b) => get(b[1], k) - get(a[1], k))[0];
  const side = (t) => {
    const lines = g.box[t].lines;
    const rows = (id, k) =>
      Object.entries(lines).filter(([i]) => i !== id && !held(i, k));
    return {
      t,
      lines,
      rows,
      foe: () => side(t === g.home ? g.away : g.home),
      qb: () =>
        Object.entries(lines).sort(
          (a, b) => get(b[1], "att") - get(a[1], "att"),
        )[0],
    };
  };
  // Move n of a counting stat between teammates. Returns what did not fit.
  function trade(s, id, k, n, floor = () => 0, ok = () => true) {
    const me = (s.lines[id] ??= {});
    const unit = 0.5;
    while (n >= unit) {
      const row = top(
        s.rows(id, k).filter(([, l]) => get(l, k) - floor(l) >= unit),
        k,
      );
      if (!row) break;
      const v = Math.min(1, n, get(row[1], k) - floor(row[1]));
      bump(row[1], k, -v);
      bump(me, k, v);
      n -= v;
    }
    while (n <= -unit) {
      const row = top(
        s.rows(id, k).filter(([i, l]) => ok(i, l)),
        k,
      );
      if (!row) break;
      const v = Math.min(1, -n);
      bump(row[1], k, v);
      bump(me, k, -v);
      n += v;
    }
    return n;
  }
  // Move yards in proportion to what teammates already have.
  function spread(s, id, k, n, keep, ok) {
    const me = (s.lines[id] ??= {});
    const rows = s
      .rows(id, k)
      .filter(([, l]) => (n > 0 ? get(l, k) > 0 : ok(l)))
      .sort((a, b) => get(b[1], k) - get(a[1], k));
    const pool = rows.reduce((v, [, l]) => v + Math.max(1, get(l, k)), 0);
    let moved = 0;
    for (const [, l] of rows) {
      const part =
        n > 0
          ? Math.min(
              Math.floor(get(l, k) * keep),
              Math.ceil((n * get(l, k)) / pool),
              n - moved,
            )
          : -Math.min(
              -n - moved,
              Math.ceil((-n * Math.max(1, get(l, k))) / pool),
            );
      bump(l, k, -part);
      moved += Math.abs(part);
    }
    moved *= Math.sign(n);
    bump(me, k, moved);
    return n - moved;
  }
  const catches = (l) => Math.max(1, get(l, "td"));
  const caught = (i, l) => get(l, "rec") > 0;
  // One more completion (or one fewer) for the quarterback and a receiver.
  function completions(s, n) {
    const qb = s.qb();
    for (let i = 0; i < Math.abs(n); i++) {
      const rows = s
        .rows(qb[0], "rec")
        .filter(([, l]) => (n > 0 ? caught(0, l) : get(l, "rec") > catches(l)));
      if (!rows.length) return;
      const l = rows[(i * 7 + g.week) % rows.length][1],
        v = Math.sign(n);
      bump(l, "rec", v);
      bump(l, "tgt", v);
      bump(qb[1], "cmp", v);
      bump(qb[1], "att", v);
    }
  }
  const lead = () => Math.sign(g.hs - g.as);
  // A touchdown the simulated game did not have. Swap field goals for it when
  // possible and keep the winner whenever another result depends on it.
  function extraTouchdown(s) {
    if (fixed) return false;
    const key = s.t === g.home ? "hs" : "as",
      kick =
        Object.entries(s.lines).find(
          ([, l]) => get(l, "fg") || get(l, "xpa") || get(l, "fga"),
        ) || Object.entries(s.lines).find(([i]) => d.players[i].pos === "K");
    if (!kick) return false;
    const before = lead(),
      l = kick[1];
    const options = [];
    for (const [fg, xp] of [
      [2, 1],
      [2, 0],
      [1, 1],
      [1, 0],
      [0, 1],
      [0, 0],
    ])
      if (get(l, "fg") >= fg) options.push([fg, xp]);
    const apply = ([fg, xp]) => {
      g[key] += 6 + xp - 3 * fg;
      bump(l, "fg", -fg);
      bump(l, "fga", -fg);
      bump(l, "xpa", 1);
      bump(l, "xp", xp);
    };
    const undo = ([fg, xp]) => {
      g[key] -= 6 + xp - 3 * fg;
      bump(l, "fg", fg);
      bump(l, "fga", fg);
      bump(l, "xpa", -1);
      bump(l, "xp", -xp);
    };
    for (const o of options) {
      apply(o);
      if (lead() === before) return true;
      undo(o);
    }
    if (favored) return false;
    apply(options.at(-2));
    if (!lead() && !g.ot) {
      undo(options.at(-2));
      apply(options.at(-1));
    }
    return true;
  }
  const ground = (s, id) =>
    top(
      s.rows(id, "rtd").filter(([, l]) => get(l, "rtd") >= 1),
      "rtd",
    );
  // Turn a rushing score into a passing score, or add one.
  function airScore(s) {
    const run = ground(s);
    if (run) bump(run[1], "rtd", -1);
    return run || extraTouchdown(s);
  }
  function receiverFor(s, id) {
    return top(
      s.rows(id, "td").filter(([, l]) => get(l, "rec") > get(l, "td")),
      "yards",
    );
  }
  function groundScore(s) {
    const back = top(
      s
        .rows(null, "rtd")
        .filter(
          ([i, l]) =>
            get(l, "rush") > get(l, "rtd") && d.players[i].pos === "RB",
        ),
      "ry",
    );
    if (back) bump(back[1], "rtd", 1);
    return back;
  }
  const act = {
    pass(s, id, n) {
      const me = s.lines[id];
      let left = n;
      const rows = s
        .rows(id, "yards")
        .filter(([, l]) => get(l, "rec") > 0 && (n > 0 || get(l, "yards") > 4))
        .sort((a, b) => get(b[1], "yards") - get(a[1], "yards"));
      const pool = rows.reduce(
        (v, [, l]) => v + Math.max(5, get(l, "yards")),
        0,
      );
      for (const [, l] of rows) {
        let v = Math.ceil((Math.abs(n) * Math.max(5, get(l, "yards"))) / pool);
        v = Math.min(v, Math.abs(left));
        if (n < 0) v = Math.min(v, get(l, "yards") - 3);
        v *= Math.sign(n);
        bump(l, "yards", v);
        bump(me, "pass", v);
        left -= v;
      }
      completions(s, Math.trunc(n / 14));
    },
    ptd(s, id, n) {
      const me = s.lines[id];
      for (; n >= 1; n--) {
        const to = receiverFor(s, id);
        if (!to || !airScore(s)) return;
        bump(me, "ptd", 1);
        bump(to[1], "td", 1);
      }
      for (; n <= -1; n++) {
        const from = top(
          s.rows(id, "td").filter(([, l]) => get(l, "td") >= 1),
          "td",
        );
        if (!from || !groundScore(s)) return;
        bump(me, "ptd", -1);
        bump(from[1], "td", -1);
      }
    },
    int(s, id, n) {
      const foe = s.foe(),
        me = s.lines[id];
      for (; n >= 1; n--) {
        const to = foe
          .rows(null, "pick")
          .find(([i]) => d.players[i].pos === "DB");
        const at = top(
          s.rows(id, "rec").filter(([, l]) => get(l, "tgt")),
          "tgt",
        );
        if (!to || !at) return;
        bump(me, "int", 1);
        bump(me, "att", 1);
        bump(at[1], "tgt", 1);
        bump(to[1], "pick", 1);
      }
      for (; n <= -1; n++) {
        const from = top(
          foe.rows(null, "pick").filter(([, l]) => get(l, "pick") >= 1),
          "pick",
        );
        if (!from) return;
        bump(me, "int", -1);
        bump(from[1], "pick", -1);
      }
    },
    ry(s, id, n) {
      const me = s.lines[id],
        goal = get(me, "ry") + n;
      const rate = Math.min(
        6.2,
        Math.max(4.1, goal / 30, get(me, "ry") / (get(me, "rush") || 1)),
      );
      const runs = Math.max(
        get(me, "rtd"),
        Math.ceil(goal / rate),
        goal ? 1 : 0,
      );
      const spare = trade(
        s,
        id,
        "rush",
        runs - get(me, "rush"),
        (l) => Math.max(get(l, "rtd"), get(l, "ry") ? 1 : 0),
        (i, l) => get(l, "rush") > 0,
      );
      bump(me, "rush", spare);
      bump(
        me,
        "ry",
        spread(s, id, "ry", n, 0.72, (l) => get(l, "rush") > 0),
      );
    },
    rtd(s, id, n) {
      const me = s.lines[id];
      n = trade(
        s,
        id,
        "rtd",
        n,
        undefined,
        (i, l) => get(l, "rush") > get(l, "rtd"),
      );
      for (; n >= 1; n--) {
        const [q, l] = s.qb();
        const from =
          get(l, "ptd") >= 1 &&
          !held(q, "ptd") &&
          top(
            s.rows(id, "td").filter(([, r]) => get(r, "td") >= 1),
            "td",
          );
        if (from) {
          bump(l, "ptd", -1);
          bump(from[1], "td", -1);
        } else if (!extraTouchdown(s)) return;
        bump(me, "rtd", 1);
      }
      if (get(me, "rush") < get(me, "rtd")) me.rush = me.rtd;
    },
    rec(s, id, n) {
      const me = s.lines[id],
        qb = s.qb()[1];
      const left = trade(s, id, "rec", n, catches, caught);
      const moved = n - left;
      // Targets follow the catches so nobody catches more than they saw.
      trade(s, id, "tgt", moved, (l) => get(l, "rec"), caught);
      if (left > 0) {
        bump(me, "rec", left);
        bump(me, "tgt", left);
        bump(qb, "cmp", left);
        bump(qb, "att", left);
      }
      for (const [, l] of Object.entries(s.lines))
        if (get(l, "tgt") < get(l, "rec")) l.tgt = l.rec;
    },
    yards(s, id, n, last) {
      const me = s.lines[id],
        [q, qb] = s.qb(),
        goal = get(me, "yards") + n;
      if (!wanted(id, "rec")) {
        const rate = Math.min(
          17,
          Math.max(9.5, get(me, "yards") / (get(me, "rec") || 1)),
        );
        const want = Math.max(get(me, "td"), Math.ceil(goal / rate));
        act.rec(s, id, want - get(me, "rec"));
      }
      let left = spread(s, id, "yards", n, 0.62, (l) => get(l, "rec") > 0);
      if (left > 0 && held(q, "pass"))
        left = spread(s, id, "yards", left, last ? 0.97 : 0.8, () => 0);
      if (left > 0 && (!held(q, "pass") || last)) {
        bump(me, "yards", left);
        bump(qb, "pass", left);
      }
    },
    td(s, id, n) {
      const me = s.lines[id],
        [q, qb] = s.qb();
      n = trade(
        s,
        id,
        "td",
        n,
        undefined,
        (i, l) => get(l, "rec") > get(l, "td"),
      );
      for (; n >= 1; n--) {
        if (held(q, "ptd") || !airScore(s)) break;
        bump(qb, "ptd", 1);
        bump(me, "td", 1);
      }
      if (get(me, "rec") < get(me, "td"))
        act.rec(s, id, get(me, "td") - get(me, "rec"));
      if (get(me, "td") && !wanted(id, "yards") && get(me, "yards") < 3)
        act.yards(s, id, 8 * get(me, "td"));
    },
    sack(s, id, n) {
      const me = s.lines[id];
      n = trade(s, id, "sack", n, undefined, (i) =>
        ["DL", "LB"].includes(d.players[i].pos),
      );
      if (n > 0) {
        const whole = Math.ceil(n),
          foe = s.foe().qb()[1];
        bump(me, "sack", n);
        if (whole > n)
          bump(
            s.rows(id, "sack").find(([i]) => d.players[i].pos === "DL")[1],
            "sack",
            whole - n,
          );
        bump(foe, "taken", whole);
        bump(foe, "lost", -7 * whole);
      }
      for (const k of ["hit", "tfl"])
        if (get(me, k) < Math.floor(get(me, "sack")))
          me[k] = Math.floor(me.sack);
    },
    pick(s, id, n) {
      n = trade(s, id, "pick", n, undefined, (i) => d.players[i].pos === "DB");
      const foe = s.foe();
      for (; n >= 1; n--) {
        const [q, l] = foe.qb();
        const at = top(
          foe.rows(q, "rec").filter(([, r]) => get(r, "tgt")),
          "tgt",
        );
        if (held(q, "int") || !at) return;
        bump(l, "int", 1);
        bump(l, "att", 1);
        bump(at[1], "tgt", 1);
        bump(s.lines[id], "pick", 1);
      }
    },
    tkl(s, id, n) {
      const me = s.lines[id];
      for (; n >= 1; n--) {
        const from = top(
          s.rows(id, "tkl").filter(([, l]) => get(l, "solo") > 1),
          "tkl",
        );
        if (from) {
          bump(from[1], "solo", -1);
          bump(from[1], "tkl", -1);
        }
        bump(me, "solo", 1);
        bump(me, "tkl", 1);
      }
      for (; n <= -1; n++) {
        const k = get(me, "solo") ? "solo" : "ast",
          to = top(
            s.rows(id, "tkl").filter(([, l]) => get(l, "tkl")),
            "tkl",
          );
        if (!to || !get(me, "tkl")) return;
        bump(me, k, -1);
        bump(me, "tkl", -1);
        bump(to[1], k, 1);
        bump(to[1], "tkl", 1);
      }
    },
  };
  const order = Object.keys(act);
  for (const x of list
    .slice()
    .sort((a, b) => order.indexOf(a.k) - order.indexOf(b.k))) {
    const s = side(x.t),
      line = (s.lines[x.id] ??= {});
    const n = x.n - get(line, x.k);
    if (n > 0 || (n < 0 && !x.min)) act[x.k](s, x.id, n, x.last);
  }
  for (const t of [g.home, g.away]) {
    const box = g.box[t],
      total = {};
    for (const l of Object.values(box.lines))
      for (const [k, v] of Object.entries(l)) total[k] = (total[k] || 0) + v;
    box.total = total;
  }
}
