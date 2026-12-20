export const groups = {
  Passing: {
    cmp: "Cmp",
    att: "Att",
    pass: "Yds",
    ptd: "TD",
    int: "INT",
    taken: "Sacked",
    lost: "Yds lost",
  },
  Rushing: { rush: "Car", ry: "Yds", rtd: "TD" },
  Receiving: { rec: "Rec", tgt: "Tgt", yards: "Yds", td: "TD" },
  Defense: {
    tkl: "Tkl",
    solo: "Solo",
    ast: "Ast",
    tfl: "TFL",
    sack: "Sacks",
    hit: "Hits",
    pick: "INT",
    pd: "PD",
    ff: "FF",
    fr: "FR",
    dtd: "TD",
    safety: "Safeties",
  },
  Conversions: { two: "Two-point conversions" },
  Kicking: { fg: "FG", fga: "Att", xp: "XP", xpa: "XP att" },
  Punting: { punt: "Punts", puntY: "Yds", inside: "In 20" },
  Returns: { kr: "KR", ky: "KR yds", pr: "PR", py: "PR yds", sttd: "TD" },
  Discipline: { fum: "Lost fumbles", pen: "Pen", penalty: "Yds" },
};

const keys = Object.values(groups).flatMap(Object.keys);
const signed = new Set(["pass", "ry", "yards", "lost", "py", "ky", "puntY"]);
const demand = (ok, msg) => {
  if (!ok) throw Error(msg);
};
function sum(b) {
  const t = Object.fromEntries(keys.map((k) => [k, 0]));
  for (const l of Object.values(b.lines))
    for (const [k, n] of Object.entries(l)) t[k] = (t[k] || 0) + n;
  return (b.total = t);
}
function points(t) {
  return (
    6 * (t.ptd + t.rtd + t.dtd + t.sttd) +
    3 * t.fg +
    t.xp +
    2 * (t.safety + t.two)
  );
}
// Compute the same changes for the preview and the replay. Only direct user
// inputs are logged. Other games and linked stat lines stay reproducible.
export function reviseGame(d, g, change) {
  demand(
    g?.box,
    "The edited game no longer exists. Undo its box edit before changing the bracket.",
  );
  const next = structuredClone(g),
    sides = [g.away, g.home],
    box = next.box;
  const locked = new Set(),
    old = {},
    offset = {};
  for (const t of sides) {
    old[t] = { ...sum(box[t]) };
    offset[t] = (t === g.home ? g.hs : g.as) - points(old[t]);
  }
  const key = (t, id, k) => [t, id, k].join("/");
  const fixed = (t, id, k) => locked.has(key(t, id, k));
  const changed = (t, k) =>
    Object.keys(box[t].lines).some((id) => fixed(t, id, k));
  for (const [t, id, k, n] of change.stats) {
    demand(
      sides.includes(t) && Object.hasOwn(d.players, id) && keys.includes(k),
      "Unknown player or statistic.",
    );
    demand(
      Object.hasOwn(box[t].lines, id) ||
        (d.players[id].t === t &&
          !Object.hasOwn(box[t === g.home ? g.away : g.home].lines, id)),
      "Select a participant on the correct team.",
    );
    demand(
      Number.isFinite(n) &&
        Number.isInteger(n * (k === "sack" ? 2 : 1)) &&
        n >= (signed.has(k) ? -999 : 0) &&
        n <= 9999 &&
        !(k === "lost" && n > 0),
      "Use whole numbers, half sacks or negative yards lost.",
    );
    (box[t].lines[id] ??= {})[k] = n;
    locked.add(key(t, id, k));
  }
  function setTotal(t, k, value) {
    const b = box[t];
    let diff = value - sum(b)[k];
    if (!diff) return;
    const role = {
      pass: "QB",
      ptd: "QB",
      cmp: "QB",
      taken: "QB",
      int: "QB",
      rec: "WR",
      td: "WR",
      yards: "WR",
      rtd: "RB",
      fg: "K",
      xp: "K",
      two: "QB",
      sack: "DL",
      pick: "DB",
      safety: "DL",
    };
    const weight = ([id, l]) =>
      (l[k] || 0) * 10 +
      (d.players[id].pos === role[k] ? 4 : 0) +
      (l.att || l.rush || l.tgt || l.tkl || 0) / 50;
    const rows = Object.entries(b.lines)
      .filter(([id]) => !fixed(t, id, k))
      .sort((a, b) => weight(b) - weight(a));
    for (const [id, l] of rows) {
      const v = l[k] || 0;
      const n = diff < 0 ? Math.max(diff, -Math.max(0, v)) : diff;
      if (!n) continue;
      l[k] = v + n;
      diff -= n;
      if (!diff) break;
    }
    if (diff && signed.has(k) && rows.length) {
      const l = rows[0][1];
      l[k] = (l[k] || 0) + diff;
      diff = 0;
    }
    demand(
      !diff,
      "Some locked player stats conflict. Adjust " +
        t +
        " " +
        k +
        " and review again.",
    );
  }
  function pair(t, k, u, m) {
    const a = sum(box[t])[k],
      b = sum(box[u])[m];
    if (a === b) return;
    if (!changed(t, k) && !changed(u, m) && a - b === old[t][k] - old[u][m])
      return;
    demand(
      !(changed(t, k) && changed(u, m)),
      t + " " + k + " and " + u + " " + m + " must match.",
    );
    if (changed(u, m)) setTotal(t, k, b);
    else setTotal(u, m, a);
  }
  for (const t of sides) {
    const other = t === g.home ? g.away : g.home;
    pair(t, "ptd", t, "td");
    pair(t, "pass", t, "yards");
    pair(t, "cmp", t, "rec");
    pair(t, "int", other, "pick");
    pair(t, "taken", other, "sack");
    pair(t, "fum", other, "fr");
  }
  for (const t of sides) {
    const b = box[t],
      s = t === g.home ? "hs" : "as",
      x = sum(b);
    const target = change[s] ?? points(x) + offset[t];
    demand(
      Number.isInteger(target) && target >= 0 && target <= 150 && target !== 1,
      "Enter a score from 0 to 150, excluding one-point safeties.",
    );
    next[s] = target;
    if (points(x) + offset[t] !== target) {
      // Find the closest feasible mix of touchdowns, kicks and safeties.
      // Explicitly edited scoring columns are kept fixed.
      let best = null;
      const baseTD = x.ptd + x.rtd + x.dtd + x.sttd;
      const editable = ["rtd", "ptd", "dtd", "sttd"].filter(
        (k) => !changed(t, k) && !(k === "ptd" && changed(t, "td")),
      );
      const min = baseTD - editable.reduce((n, k) => n + x[k], 0);
      for (let td = min; td <= Math.floor(target / 6); td++) {
        if (!editable.length && td !== baseTD) continue;
        for (let two = 0; two <= (d.universe?.model >= 8 ? td : 0); two++)
          for (let xp = 0; xp <= td - two; xp++)
            for (let safe = 0; safe <= Math.max(2, x.safety); safe++) {
              const fg = (target - td * 6 - xp - two * 2 - safe * 2) / 3;
              if (!Number.isInteger(fg) || fg < 0) continue;
              if (
                ["xp", "fg", "safety", "two"].some(
                  (k) =>
                    changed(t, k) && x[k] !== { xp, fg, safety: safe, two }[k],
                )
              )
                continue;
              const cost =
                Math.abs(baseTD - td) * 6 +
                Math.abs(fg - x.fg) * 2 +
                Math.abs(xp - x.xp) +
                Math.abs(x.safety - safe) * 8 +
                Math.abs(two - x.two) * 2 +
                Math.max(0, td - xp - two - 1) * 3;
              if (!best || cost < best.cost)
                best = { td, xp, fg, safe, two, cost };
            }
      }
      demand(
        best,
        "That final score conflicts with the scoring stats. Change the score or clear the scoring edits.",
      );
      let diff = best.td - baseTD;
      for (const k of editable) {
        const n = diff > 0 ? diff : Math.max(-x[k], diff);
        setTotal(t, k, x[k] + n);
        diff -= n;
      }
      setTotal(t, "td", sum(b).ptd);
      setTotal(t, "fg", best.fg);
      setTotal(t, "xp", best.xp);
      setTotal(t, "two", best.two);
      if (d.universe?.model >= 8 && x.xpa > best.td - best.two)
        setTotal(t, "xpa", best.td - best.two);
      setTotal(t, "safety", best.safe);
    }
    for (const [id, l] of Object.entries(b.lines)) {
      const base = g.box[t].lines[id] || {};
      const touched = (...ks) => ks.some((k) => l[k] !== base[k]);
      const atLeast = (k, n) => {
        if ((l[k] || 0) < n) {
          demand(
            !fixed(t, id, k),
            "Check " +
              d.players[id].name +
              " · " +
              k +
              " must be at least " +
              n +
              ".",
          );
          l[k] = n;
        }
      };
      if (touched("tkl", "ast", "solo")) {
        if (!fixed(t, id, "tkl")) l.tkl = (l.solo || 0) + (l.ast || 0);
        else {
          const k = fixed(t, id, "solo") ? "ast" : "solo",
            v = l.tkl - (l[k === "solo" ? "ast" : "solo"] || 0);
          demand(
            v >= 0 && (!fixed(t, id, k) || l[k] === v),
            "Solo and assisted tackles must add up.",
          );
          l[k] = v;
        }
      }
      if (touched("td", "yards", "rec", "tgt")) {
        atLeast(
          "rec",
          Math.max(l.td || 0, Math.ceil(Math.abs(l.yards || 0) / 99)),
        );
        atLeast("tgt", l.rec || 0);
      }
      if (touched("rtd", "ry", "rush"))
        atLeast(
          "rush",
          Math.max(l.rtd || 0, Math.ceil(Math.abs(l.ry || 0) / 99)),
        );
      if (touched("ptd", "cmp", "pass"))
        atLeast(
          "cmp",
          Math.max(l.ptd || 0, Math.ceil(Math.abs(l.pass || 0) / 99)),
        );
      if (touched("fg", "fga")) atLeast("fga", l.fg || 0);
      if (touched("xp", "xpa")) atLeast("xpa", l.xp || 0);
      if (touched("punt", "inside")) atLeast("punt", l.inside || 0);
    }
    pair(t, "cmp", t, "rec");
    for (const [id, l] of Object.entries(b.lines)) {
      const min = (l.cmp || 0) + (l.int || 0);
      if ((l.att || 0) < min) {
        demand(
          !fixed(t, id, "att"),
          "Attempts cannot be lower than completions plus interceptions.",
        );
        l.att = min;
      }
      if ((l.tgt || 0) < (l.rec || 0)) {
        demand(!fixed(t, id, "tgt"), "Receptions cannot exceed targets.");
        l.tgt = l.rec;
      }
    }
    const result = sum(b);
    if (d.universe?.model >= 8 && (changed(t, "two") || result.two)) {
      demand(
        result.two + result.xpa <=
          result.ptd + result.rtd + result.dtd + result.sttd,
        "Extra-point attempts and successful two-point tries cannot exceed touchdowns.",
      );
    }
    demand(
      result.cmp === result.rec &&
        result.pass === result.yards &&
        result.ptd === result.td,
      "Passing and receiving totals must agree.",
    );
    demand(
      Number.isInteger(result.sack),
      "Team sacks must add up to a whole number.",
    );
  }
  demand(g.week <= 18 || next.as !== next.hs, "A playoff game needs a winner.");
  next.ot = Number(next.as === next.hs || change.ot);
  const duration = next.ot
    ? g.ot
      ? g.box[g.away].time + g.box[g.home].time
      : 4200
    : 3600;
  const away =
    change.time ??
    Math.round(
      (duration * g.box[g.away].time) /
        (g.box[g.away].time + g.box[g.home].time),
    );
  demand(
    Number.isInteger(away) && away >= 0 && away <= duration,
    "Possession must fit the game clock.",
  );
  box[g.away].time = away;
  box[g.home].time = duration - away;
  next.edited = true;
  return next;
}
export function correctWeek(d, w) {
  for (const c of d.revisions || []) {
    if (c.year !== d.year || c.week !== w) continue;
    const g = d.games.find((g) => g.id === c.id);
    Object.assign(g || {}, reviseGame(d, g, c));
  }
}
