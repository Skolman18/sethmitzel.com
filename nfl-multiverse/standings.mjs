// Adapted from playoff-predictor.js. No mutable Predictor state is shared.
// ---------- Teams ----------
const TEAMS = [
  ["BUF", "Buffalo", "Bills", "AFC", "East", "#00338D", "#fff"],
  ["MIA", "Miami", "Dolphins", "AFC", "East", "#008E97", "#fff"],
  ["NE", "New England", "Patriots", "AFC", "East", "#002244", "#fff"],
  ["NYJ", "New York", "Jets", "AFC", "East", "#125740", "#fff"],
  ["BAL", "Baltimore", "Ravens", "AFC", "North", "#241773", "#fff"],
  ["CIN", "Cincinnati", "Bengals", "AFC", "North", "#FB4F14", "#fff"],
  ["CLE", "Cleveland", "Browns", "AFC", "North", "#311D00", "#FF8A3D"],
  ["PIT", "Pittsburgh", "Steelers", "AFC", "North", "#FFB612", "#101820"],
  ["HOU", "Houston", "Texans", "AFC", "South", "#03202F", "#fff"],
  ["IND", "Indianapolis", "Colts", "AFC", "South", "#002C5F", "#fff"],
  ["JAX", "Jacksonville", "Jaguars", "AFC", "South", "#006778", "#fff"],
  ["TEN", "Tennessee", "Titans", "AFC", "South", "#0C2340", "#8FC2F0"],
  ["DEN", "Denver", "Broncos", "AFC", "West", "#FB4F14", "#fff"],
  ["KC", "Kansas City", "Chiefs", "AFC", "West", "#E31837", "#fff"],
  ["LV", "Las Vegas", "Raiders", "AFC", "West", "#000000", "#C4C8CB"],
  ["LAC", "Los Angeles", "Chargers", "AFC", "West", "#0080C6", "#fff"],
  ["DAL", "Dallas", "Cowboys", "NFC", "East", "#003594", "#fff"],
  ["NYG", "New York", "Giants", "NFC", "East", "#0B2265", "#fff"],
  ["PHI", "Philadelphia", "Eagles", "NFC", "East", "#004C54", "#fff"],
  ["WAS", "Washington", "Commanders", "NFC", "East", "#5A1414", "#FFB612"],
  ["CHI", "Chicago", "Bears", "NFC", "North", "#0B162A", "#F58A3B"],
  ["DET", "Detroit", "Lions", "NFC", "North", "#0076B6", "#fff"],
  ["GB", "Green Bay", "Packers", "NFC", "North", "#203731", "#FFB612"],
  ["MIN", "Minnesota", "Vikings", "NFC", "North", "#4F2683", "#FFC62F"],
  ["ATL", "Atlanta", "Falcons", "NFC", "South", "#A71930", "#fff"],
  ["CAR", "Carolina", "Panthers", "NFC", "South", "#0085CA", "#fff"],
  ["NO", "New Orleans", "Saints", "NFC", "South", "#D3BC8D", "#101820"],
  ["TB", "Tampa Bay", "Buccaneers", "NFC", "South", "#D50A0A", "#fff"],
  ["ARI", "Arizona", "Cardinals", "NFC", "West", "#97233F", "#fff"],
  ["LA", "Los Angeles", "Rams", "NFC", "West", "#003594", "#FFD100"],
  ["SF", "San Francisco", "49ers", "NFC", "West", "#AA0000", "#fff"],
  ["SEA", "Seattle", "Seahawks", "NFC", "West", "#002244", "#69BE28"],
];
const T = {};
TEAMS.forEach(([a, city, name, conf, div, bg, ink]) => {
  T[a] = { a, city, name, conf, div, dv: conf + " " + div, bg, ink };
});
const ABBRS = TEAMS.map((t) => t[0]);
const CONFS = ["AFC", "NFC"];
const DIVS = ["East", "North", "South", "West"];
const EPS = 1e-9;
// ---------- Records ----------
function recOf(list) {
  let w = 0,
    l = 0,
    t = 0;
  for (const x of list) {
    if (x.r === 1) w++;
    else if (x.r === 0) l++;
    else t++;
  }
  const n = w + l + t;
  return { w, l, t, n, pct: n ? (w + t / 2) / n : 0 };
}
const recStr = (r) => r.w + "-" + r.l + (r.t ? "-" + r.t : "");
const pctStr = (p) => (p >= 1 ? "1.000" : p.toFixed(3).replace(/^0/, ""));

function compute(G) {
  const S = {};
  for (const a of ABBRS) S[a] = { a, games: [], opps: [], pf: 0, pa: 0 };
  for (const g of G) {
    S[g.home].opps.push(g.away);
    S[g.away].opps.push(g.home);
    if (g.hs == null) continue;
    const fin = true,
      hr = g.hs === g.as ? 0.5 : +(g.hs > g.as);
    const add = (team, opp, score, pf, pa) => {
      S[team].games.push({
        opp,
        r: score,
        pf,
        pa,
        fin,
        allowed: ["ptd", "rtd", "dtd", "sttd"].reduce(
          (n, k) => n + (g.box[opp].total[k] || 0),
          0,
        ),
        conf: T[team].conf === T[opp].conf,
        div: T[team].dv === T[opp].dv,
      });
      S[team].pf += pf;
      S[team].pa += pa;
    };
    const hp = g.hs,
      ap = g.as;
    for (const a of [g.home, g.away]) {
      const t = g.box[a].total;
      S[a].td =
        (S[a].td || 0) +
        (t.ptd || 0) +
        (t.rtd || 0) +
        (t.dtd || 0) +
        (t.sttd || 0);
    }
    add(g.home, g.away, hr, hp, ap);
    add(g.away, g.home, 1 - hr, ap, hp);
  }
  for (const a of ABBRS) {
    const s = S[a];
    s.rec = recOf(s.games);
    s.pct = s.rec.pct;
    s.divRec = recOf(s.games.filter((x) => x.div));
    s.confRec = recOf(s.games.filter((x) => x.conf));
  }
  const combined = (list) => {
    let w = 0,
      l = 0,
      t = 0;
    for (const o of list) {
      w += S[o].rec.w;
      l += S[o].rec.l;
      t += S[o].rec.t;
    }
    const n = w + l + t;
    return n ? (w + t / 2) / n : 0;
  };
  for (const a of ABBRS) {
    const s = S[a];
    s.sos = combined(s.opps);
    s.sov = combined(s.games.filter((x) => x.r === 1).map((x) => x.opp));
  }
  return S;
}

// ---------- NFL tiebreakers ----------
function makeRanker(S) {
  const vs = (a, opps) => recOf(S[a].games.filter((x) => opps.includes(x.opp)));
  const commonOpps = (grp) => {
    const sets = grp.map((a) => new Set(S[a].opps));
    return [...sets[0]].filter(
      (o) => !grp.includes(o) && sets.every((s) => s.has(o)),
    );
  };
  const net = (a, f) =>
    S[a].games.filter(f).reduce((n, x) => n + x.pf - x.pa, 0);
  const coin = (a) =>
    [...(a + S[a].pf + S[a].pa)].reduce(
      (n, c) => Math.imul(n ^ c.charCodeAt(0), 16777619),
      2166136261,
    );
  const combinedRank = (a, conf) =>
    -ABBRS.filter((b) => !conf || T[a].conf === T[b].conf).reduce(
      (n, b) => n + (S[b].pf > S[a].pf) + (S[b].pa < S[a].pa),
      0,
    );

  const h2h = (a, grp) => {
    const r = vs(
      a,
      grp.filter((x) => x !== a),
    );
    return r.n ? r.pct : 0.5;
  };
  const common = (a, grp) => vs(a, commonOpps(grp)).pct;

  const DIV_STEPS = [
    { name: "head-to-head", val: h2h },
    { name: "division record", val: (a) => S[a].divRec.pct },
    { name: "record in common games", val: common },
    { name: "conference record", val: (a) => S[a].confRec.pct },
    { name: "strength of victory", val: (a) => S[a].sov },
    { name: "strength of schedule", val: (a) => S[a].sos },
    { name: "combined conference ranking", val: (a) => combinedRank(a, true) },
    { name: "combined NFL ranking", val: (a) => combinedRank(a, false) },
    {
      name: "net points in common games",
      val: (a, grp) => {
        const c = commonOpps(grp);
        return net(a, (x) => c.includes(x.opp));
      },
    },
    { name: "net points in all games", val: (a) => net(a, () => true) },
    {
      name: "net touchdowns",
      val: (a) =>
        (S[a].td || 0) - S[a].games.reduce((n, x) => n + x.allowed, 0),
    },
    { name: "coin toss", val: coin },
  ];
  const WC_STEPS = [
    { name: "head-to-head", when: (g) => g.length === 2, val: h2h },
    {
      name: "head-to-head sweep",
      when: (g) => g.length > 2,
      special: (grp) => {
        const beatAll = grp.filter((a) =>
          grp.every(
            (b) =>
              b === a ||
              (() => {
                const r = vs(a, [b]);
                return r.n && r.w === r.n;
              })(),
          ),
        );
        if (beatAll.length === 1) return beatAll;
        const lostAll = grp.filter((a) =>
          grp.every(
            (b) =>
              b === a ||
              (() => {
                const r = vs(a, [b]);
                return r.n && r.l === r.n;
              })(),
          ),
        );
        if (lostAll.length && lostAll.length < grp.length)
          return grp.filter((a) => !lostAll.includes(a));
        return null;
      },
    },
    { name: "conference record", val: (a) => S[a].confRec.pct },
    {
      name: "record in common games",
      when: (grp) => {
        const c = commonOpps(grp);
        return grp.every((a) => vs(a, c).n >= 4);
      },
      val: common,
    },
    { name: "strength of victory", val: (a) => S[a].sov },
    { name: "strength of schedule", val: (a) => S[a].sos },
    { name: "combined conference ranking", val: (a) => combinedRank(a, true) },
    { name: "combined NFL ranking", val: (a) => combinedRank(a, false) },
    {
      name: "net points in conference games",
      val: (a) => net(a, (x) => x.conf),
    },
    { name: "net points in all games", val: (a) => net(a, () => true) },
    {
      name: "net touchdowns",
      val: (a) =>
        (S[a].td || 0) - S[a].games.reduce((n, x) => n + x.allowed, 0),
    },
    { name: "coin toss", val: coin },
  ];

  // Find the single best team in a tied group, NFL style.
  function best(grp, mode) {
    if (grp.length === 1) return { team: grp[0], why: null };
    if (mode === "wc") {
      const byDiv = {};
      grp.forEach((a) => (byDiv[T[a].dv] = byDiv[T[a].dv] || []).push(a));
      const divs = Object.values(byDiv);
      if (divs.length === 1) return best(grp, "div");
      const top = divs.map((l) => (l.length > 1 ? best(l, "div").team : l[0]));
      if (top.length < grp.length) grp = top;
    }
    const steps = mode === "div" ? DIV_STEPS : WC_STEPS;
    for (const st of steps) {
      if (st.when && !st.when(grp)) continue;
      let keep;
      if (st.special) {
        keep = st.special(grp);
        if (!keep) continue;
      } else {
        const vals = grp.map((a) => st.val(a, grp));
        const mx = Math.max(...vals);
        keep = grp.filter((a, i) => vals[i] >= mx - EPS);
      }
      if (keep.length < grp.length) {
        if (keep.length === 1) return { team: keep[0], why: st.name };
        const r = best(keep, mode); // fewer clubs: start over at step 1
        return { team: r.team, why: r.why || st.name };
      }
    }
    return { team: [...grp].sort()[0], why: "coin toss" };
  }

  // Order a list of teams by win pct, breaking ties one team at a time.
  function rank(teams, mode, log) {
    const sorted = [...teams].sort((x, y) => S[y].pct - S[x].pct);
    const out = [];
    for (let i = 0; i < sorted.length;) {
      let j = i;
      while (
        j < sorted.length &&
        Math.abs(S[sorted[j]].pct - S[sorted[i]].pct) < EPS
      )
        j++;
      let tier = sorted.slice(i, j);
      while (tier.length) {
        const r = best(tier, mode);
        if (tier.length > 1 && log && S[r.team].rec.n)
          log.push({
            team: r.team,
            over: tier.filter((x) => x !== r.team),
            why: r.why,
            mode,
          });
        out.push(r.team);
        tier = tier.filter((x) => x !== r.team);
      }
      i = j;
    }
    return out;
  }
  return { rank };
}

function standings(games) {
  const S = compute(games.filter((g) => g.week <= 18));
  const { rank } = makeRanker(S);
  const div = {},
    seeds = {},
    order = {},
    logs = { AFC: [], NFC: [] };
  for (const c of CONFS) {
    for (const d of DIVS)
      div[c + " " + d] = rank(
        ABBRS.filter((a) => T[a].dv === c + " " + d),
        "div",
        logs[c],
      );
    const winners = DIVS.map((d) => div[c + " " + d][0]);
    const top = rank(winners, "wc", logs[c]);
    const rest = rank(
      ABBRS.filter((a) => T[a].conf === c && !winners.includes(a)),
      "wc",
      logs[c],
    );
    seeds[c] = [...top, ...rest.slice(0, 3)];
    order[c] = [...top, ...rest];
  }
  return { S, rank, div, seeds, order, logs };
}

export { T, ABBRS, CONFS, standings, recStr };
