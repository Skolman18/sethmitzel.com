import { initialize, simulateYears } from "./offseason.mjs";
import { advance } from "./engine.mjs";
import { finances, teamPlayers } from "./finance.mjs";
import { ABBRS } from "./standings.mjs";
import data from "./season.json" with { type: "json" };
import l from "./league.json" with { type: "json" };
import prospects from "./prospects.json" with { type: "json" };
let d = { ...data, seed: "2026", current: data.week };
initialize(d, { ...l, prospects });
import assert from "node:assert/strict";
import { T, standings } from "./standings.mjs";
import { totals } from "./stats.mjs";
import { slots } from "./draft.mjs";
import { winner } from "./honors.mjs";
const results = [],
  drafted = {},
  starts = {},
  pros = new Set(),
  retirements = [];
const avg = (vs) => vs.reduce((s, v) => s + v, 0) / vs.length;
for (let i = 0; i < 20; i++) {
  await simulateYears(d, 1);
  const games = d.games.filter((g) => g.week <= 18);
  const rookie = d.drafts[d.year];
  const stats = Object.values(totals(games));
  const { S } = standings(games);
  assert.equal(games.length, 272);
  assert.equal(d.games.length, 285);
  assert.equal(rookie.filter((p) => !p.comp).length, 224);
  for (const p of rookie) {
    assert(!drafted[p.id]);
    drafted[p.id] = { round: p.round, year: d.year };
    assert.equal(Boolean(d.players[p.id].fictional), d.year > 2030);
  }
  for (const g of games.filter((g) => g.week === 18))
    assert.equal(T[g.home].dv, T[g.away].dv);
  for (const t of ABBRS) {
    const roster = teamPlayers(d, t).filter((p) => p.status === "ACT");
    assert.equal(roster.length, 53, t + " active roster");
    assert.equal(
      teamPlayers(d, t).filter((p) => p.status === "DEV").length,
      16,
      t + " practice squad",
    );
    for (const [pos, n] of Object.entries(slots))
      assert.equal(roster.filter((p) => p.pos === pos).length, n);
    assert(finances(d, t).space >= 0, t + " exceeds cap in " + d.year);
    assert.equal(
      new Set(
        games.filter((g) => [g.home, g.away].includes(t)).map((g) => g.week),
      ).size,
      17,
    );
    assert.equal(d.staff[t].filter((c) => c[2] === "HC").length, 1);
    for (const p of roster)
      if (p.rank === 1) starts[p.id] = (starts[p.id] || 0) + 1;
  }
  for (const p of Object.values(d.players))
    if (p.retired === d.year - 1) retirements.push(p.age - 1);
  for (const list of Object.values(d.pro))
    for (const row of list)
      row.picks
        .filter((p, j) => j < row.n || p.replaces)
        .forEach((p) => pros.add(p.id));
  const leader = (k) => Math.max(...stats.map((p) => p[k] || 0));
  const row = {
    year: d.year,
    points: avg(games.map((g) => (g.as + g.hs) / 2)),
    wins: Math.max(...ABBRS.map((t) => S[t].rec.w)),
    pass: leader("pass"),
    pass4000: stats.filter((p) => p.pass >= 4000).length,
    ry: leader("ry"),
    yards: leader("yards"),
    sack: leader("sack"),
    mvp: d.players[d.awards.MVP[0].id].pos,
    injuries: d.log.filter((x) => x.year === d.year && x.type === "Injury")
      .length,
  };
  results.push(row);
  console.log(JSON.stringify(row));
}
console.log(
  "Mean retirement age",
  avg(retirements),
  "archives MB",
  d.archive.reduce((s, a) => s + a.bytes.byteLength, 0) / 1e6,
);
for (let n = 1; n <= 7; n++) {
  const sample = Object.keys(drafted).filter(
    (id) => drafted[id].round === n && drafted[id].year <= 2039,
  );
  const startRate = avg(sample.map((id) => +((starts[id] || 0) >= 3))),
    proRate = avg(sample.map((id) => +pros.has(id)));
  assert(
    Math.abs(startRate - l.rates[n - 1][0]) < 0.1,
    "Starter rate drift in round " + n,
  );
  assert(
    Math.abs(proRate - l.rates[n - 1][1]) < 0.12,
    "Pro Bowl rate drift in round " + n,
  );
  console.log(
    "Round",
    n,
    avg(sample.map((id) => +((starts[id] || 0) >= 3))),
    avg(sample.map((id) => +pros.has(id))),
    l.rates[n - 1],
  );
}
for (const key of [
  "points",
  "wins",
  "pass",
  "pass4000",
  "ry",
  "yards",
  "sack",
]) {
  const historical = data.bench.map((b) => b[key]);
  const values = results.map((row) => row[key]),
    mean = avg(values);
  // Allow two standard errors, so one lucky seed does not read as drift.
  const slack =
    2 * Math.sqrt(avg(values.map((v) => (v - mean) ** 2)) / values.length);
  assert(
    mean >= Math.min(...historical) - slack &&
      mean <= Math.max(...historical) + slack,
    key + " leader/mean outside 2021–25 envelope: " + mean,
  );
}
assert(
  results.every((row) => row.injuries >= 517 && row.injuries <= 863),
  "Out report spells outside 2018–25 range",
);
assert(
  results.filter((row) => row.mvp === "QB").length >= 15,
  "Check QB MVP frequency",
);
// Last recorded seasons are a proxy for retirement. Announcement age can lag by an unsigned season.
assert(
  avg(retirements) >= 27.8 && avg(retirements) <= 30.5,
  "Retirement distribution drifted",
);
assert.equal(d.archive.length, 21);
assert(d.log.some((x) => x.type === "Trade"));
assert(d.log.some((x) => x.type === "Coaching"));
assert(d.tree.length > 0);
assert(d.bank.length > l.former.length);
assert(d.archive.every((a) => a.champion && a.bytes.byteLength > 0));
console.log("Continuous 20-season checks passed");

// Reconstruct the full archive, as a late-career history page would.
const { append, inflate, startIndex } = await import("./history.mjs");
const { readFile } = await import("node:fs/promises");
const index = startIndex(
  await inflate(await readFile(new URL("./history.gz", import.meta.url))),
  d.seed,
);
const inducted = new Set();
console.time("21-season history");
for (const a of d.archive) {
  const snapshot = await inflate(a.bytes);
  append(index, { ...snapshot, current: 22 });
  assert.equal(index.years.at(-1).champion, a.champion);
  const { year, slate } = index.pool.classes.at(-1);
  assert.equal(year, a.year + 1);
  const elected = slate.filter((x) => x.in);
  assert(elected.length >= 3 && elected.length <= 7);
  for (const x of elected) {
    assert(!inducted.has(x.id) && x.first <= year && x.votes >= 80);
    inducted.add(x.id);
  }
}
console.timeEnd("21-season history");
console.log(inducted.size, "different Hall of Fame inductees");
