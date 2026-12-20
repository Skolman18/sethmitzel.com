import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import data from "./season.json" with { type: "json" };
import { prepare, play } from "./engine.mjs";
import { splitScore, kickChance, fourthChance } from "./field.mjs";

const clubs = prepare(data),
  fixture = data.games[0];
function score(x) {
  return (
    6 * ((x.ptd || 0) + (x.rtd || 0) + (x.dtd || 0)) +
    3 * (x.fg || 0) +
    (x.xp || 0) +
    2 * ((x.safety || 0) + (x.two || 0))
  );
}
assert.throws(() => splitScore(1));
for (let n = 0; n <= 150; n++) {
  if (n === 1) continue;
  const split = splitScore(n);
  assert.equal(
    split.reduce((s, v) => s + v, 0),
    n,
  );
  if (n >= 6) assert(!split.includes(2));
  const g = { ...fixture };
  play(g, clubs, 44, 0, { as: n, hs: 8 });
  assert.equal(g.as, n);
  assert.equal(g.hs, 8);
  assert.equal(score(g.box[g.away].total), n);
  assert.equal(g.box[g.home].total.two, 1);
}
assert(kickChance(27, 72) > kickChance(59, 92));
assert(kickChance(50, 90) > kickChance(50, 65));
assert(fourthChance(1, 46, false) > fourthChance(8, 46, false));
assert(fourthChance(3, 50, true) > fourthChance(3, 50, false));
const games = Number(process.env.SEASONS || 24);
const stats = {};
let home = 0,
  points = 0,
  n = 0;
for (let i = 0; i < games; i++) {
  for (const row of data.games.filter((g) => g.week <= 18)) {
    const { week, id, neutral, away, home: host } = row;
    const g = { week, id, neutral, away, home: host };
    play(g, clubs, "validation/" + (Number(process.env.START || 0) + i), 0);
    const duration = g.box[host].time + g.box[away].time;
    assert(g.ot ? duration > 3600 && duration <= 4200 : duration === 3600);
    for (const t of [host, away]) {
      const b = g.box[t].total;
      assert.equal(score(b), t === host ? g.hs : g.as);
      assert((b.cmp || 0) + (b.int || 0) <= (b.att || 0));
      for (const [k, v] of Object.entries(b)) stats[k] = (stats[k] || 0) + v;
      n++;
    }
    points += g.hs + g.as;
    home += g.hs === g.as ? 0.5 : Number(g.hs > g.as);
  }
}
const actual = {
  points: points / n,
  passing: stats.pass / n,
  rushing: stats.ry / n,
  sacks: stats.taken / n,
  interceptions: stats.int / n,
  completions: stats.cmp / stats.att,
  kicking: stats.fg / stats.fga,
  home: (2 * home) / n,
};
const reference = process.argv[2]
  ? JSON.parse(readFileSync(process.argv[2]))
  : null;
const expected = reference?.metrics ?? {
  points: 22.512,
  passing: 234.664,
  rushing: 117.234,
  sacks: 2.411,
  interceptions: 0.7561,
  completions: 0.6462,
  kicking: 0.8513,
  home: 0.5408,
};
console.log(n / 2, "games", actual);
if (reference) {
  const [avoid, go] = reference.fourth.map(
    (rows) =>
      rows.reduce((s, [y, z]) => s + fourthChance(y, z, false), 0) /
      rows.length,
  );
  console.log("nfl4th strong negative / positive go boost", avoid, go);
  assert(go > avoid + 0.2);
}
for (const [key, value] of Object.entries(expected)) {
  const tolerance =
    { home: 0.03, completions: 0.02, kicking: 0.03 }[key] ??
    value * (key === "points" ? 0.03 : 0.05);
  assert(
    Math.abs(actual[key] - value) <= tolerance,
    key + " outside accuracy target",
  );
}
