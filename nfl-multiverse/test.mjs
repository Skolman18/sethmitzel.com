import assert from "node:assert/strict";
import { advance, totals, rules } from "./engine.mjs";
import { winner } from "./honors.mjs";
import { standings, ABBRS, T } from "./standings.mjs";
import data from "./season.json" with { type: "json" };
const mean = (a) => a.reduce((n, v) => n + v, 0) / a.length;
const sd = (a) => Math.sqrt(mean(a.map((x) => (x - mean(a)) ** 2)));
const start = (seed) => ({
  ...structuredClone(data),
  current: data.week,
  seed,
});
const first = advance(start(42), rules.end);
assert.deepEqual(first, advance(advance(start(42), data.week + 1), rules.end));
assert.deepEqual(
  first.games.filter((g) => g.real),
  data.games.filter((g) => g.real),
);
assert.equal(ABBRS.length, 32);
assert.equal(
  first.games.filter((g) => g.week <= 18 && g.hs != null).length,
  272,
);
const runs = [];
let qbMVP = 0,
  topMVP = 0;
function postseason(d) {
  const play = d.games.filter((g) => g.week > 18);
  assert.deepEqual(
    [19, 20, 21, 22].map((w) => play.filter((g) => g.week === w).length),
    [6, 4, 2, 1],
  );
  assert(play.every((g) => g.hs !== g.as));
  const title = play.at(-1);
  assert(title.neutral);
  const finalists = [title.home, title.away];
  const { seeds } = standings(d.games);
  for (const c of ["AFC", "NFC"]) {
    const s = seeds[c];
    let alive = s.slice();
    for (const w of [19, 20, 21]) {
      const pair = play.filter((g) => g.week === w && T[g.home].conf === c);
      if (w === 19) alive.shift();
      for (const g of pair) {
        assert.equal(g.home, alive.shift());
        assert.equal(g.away, alive.pop());
      }
      alive = s.filter(
        (t, i) => pair.map(winner).includes(t) || (w === 19 && !i),
      );
    }
    assert(finalists.includes(alive[0]));
    assert.equal(
      d.pro[c].reduce((n, r) => n + r.picks.slice(0, r.n).length, 0),
      44,
    );
    for (const r of d.pro[c]) {
      const originals = r.picks.slice(0, r.n);
      const subs = r.picks.filter((x) => x.replaces);
      assert.equal(subs.length, originals.filter((x) => x.out).length);
      for (const p of [...originals, ...subs]) {
        const t = d.players[p.id].t;
        assert.equal(T[t].conf, c);
        assert(!finalists.includes(t) || p.out === "Super Bowl");
      }
    }
  }
  for (const r of d.ap) assert.equal(r.picks.length, 3 * r.n);
  assert.equal(Object.keys(d.awards).length, 10);
  for (const [k, rows] of Object.entries(d.awards)) {
    assert.equal(
      rows.reduce((n, r) => n + r.first, 0),
      k === "Super Bowl MVP" ? 20 : 50,
    );
    assert.equal(
      rows.reduce((n, r) => n + r.points, 0),
      k === "Super Bowl MVP" ? 20 : 1050,
    );
    if (k.includes("Rookie"))
      assert(rows.every((r) => d.players[r.id].year === "2026"));
  }
  assert.equal(d.awards["Super Bowl MVP"][0].t, winner(title));
  const m = d.awards.MVP[0];
  if (d.players[m.id].pos === "QB") qbMVP++;
  if (seeds[T[m.t].conf].slice(0, 3).includes(m.t)) topMVP++;
}
for (let seed = 1; seed <= 24; seed++) {
  const d = start(seed);
  d.current = d.week = 0;
  d.history = data.games;
  d.games = d.games.map(({ home, away, id, week, neutral }) => ({
    home,
    away,
    id,
    week,
    neutral,
  }));
  advance(d, rules.end);
  postseason(d);
  const games = d.games.filter((g) => g.week <= 18);
  for (const g of d.games)
    for (const t of [g.home, g.away]) {
      const b = g.box[t],
        x = b.total,
        opp = g.box[t === g.home ? g.away : g.home].total;
      for (const k in x)
        assert.equal(
          Object.values(b.lines).reduce((n, v) => n + (v[k] || 0), 0),
          x[k],
        );
      assert.equal(x.cmp, x.rec);
      assert.equal(x.yards, x.pass);
      assert.equal(x.td, x.ptd);
      assert.equal(x.int, opp.pick);
      assert.equal(x.taken, opp.sack);
      assert.equal(
        (x.xp || 0) +
          2 * ((x.two || 0) + (x.safety || 0)) +
          (x.fg || 0) * 3 +
          ((x.ptd || 0) + (x.rtd || 0) + (x.dtd || 0)) * 6,
        g.home === t ? g.hs : g.as,
      );
      assert(
        Object.values(b.lines).every((l) =>
          Object.values(l).every(Number.isFinite),
        ),
      );
    }
  let players = Object.values(totals(games)),
    scores = games.flatMap((g) => [g.hs, g.as]);
  let wins = Object.values(standings(games).S).map((s) => {
    assert.equal(s.rec.n, 17);
    return s.rec.w;
  });
  const m = {
    points: mean(scores),
    spread: sd(scores),
    ot: games.filter((g) => g.ot).length / 272,
    wins: Math.max(...wins),
    winSD: sd(wins),
  };
  for (const [k, v] of [
    ["pass", 4000],
    ["pass", 5000],
    ["ry", 1000],
    ["yards", 1000],
    ["sack", 15],
  ]) {
    m[k] = Math.max(...players.map((p) => p[k] || 0));
    m[k + v] = players.filter((p) => p[k] >= v).length;
  }
  const record = Object.fromEntries(ABBRS.map((t) => [t, [0, 0]]));
  const upsets = [];
  for (const g of games) {
    const a = record[g.away],
      h = record[g.home],
      delta = a[0] * h[1] - h[0] * a[1],
      diff = Math.sign(g.as - g.hs);
    if (g.week >= 5 && delta && diff) upsets.push(+(delta * diff < 0));
    a[0] += 1 + diff;
    h[0] += 1 - diff;
    a[1]++;
    h[1]++;
  }
  m.upsets = mean(upsets);
  runs.push(m);
}
const report = {};
for (const k in runs[0]) {
  const history = data.bench.map((b) => b[k]),
    actual = mean(runs.map((r) => r[k]));
  report[k] = {
    low: Math.min(...history),
    avg: +actual.toFixed(4),
    high: Math.max(...history),
  };
}
console.table(report);
console.log(
  "MVPs in 24 seasons:",
  qbMVP,
  "quarterbacks,",
  topMVP,
  "on top-three seeds",
);
assert(qbMVP >= 18 && topMVP >= 16, "Check MVP profiles");
for (const [k, { low, avg, high }] of Object.entries(report))
  assert(
    avg >= low && avg <= high,
    k + " outside five-season historical range",
  );
