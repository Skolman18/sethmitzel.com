// Plain-language season totals: reading them, and actually reaching them.
import assert from "node:assert/strict";
import { parseCommands } from "./commands.mjs";
import { reviewIssues } from "./master.mjs";
import { matches } from "./names.mjs";
import { initialize } from "./offseason.mjs";
import { createUniverse, record, replay } from "./timeline.mjs";
import { totals } from "./stats.mjs";
import season from "./season.json" with { type: "json" };
import league from "./league.json" with { type: "json" };
import prospects from "./prospects.json" with { type: "json" };

const base = structuredClone(season);
initialize(base, { ...league, prospects });
base.current = base.week;
base.seed = "goals";
const make = () => createUniverse(structuredClone(base), "Goals");
const d = make(),
  y = d.year + 1;
// Rosters refresh twice a day, so pick real players instead of fixed names.
const used = new Set(["MIN", "GB"]);
const star = (pos) => {
  const p = Object.values(d.players)
    .filter(
      (p) =>
        p.pos === pos &&
        p.status === "ACT" &&
        p.t &&
        !used.has(p.t) &&
        matches(d, "player", p.name).length === 1,
    )
    .sort((a, b) => b.ovr - a.ovr)[0];
  used.add(p.t);
  return p;
};
const [qb, rb, wr, te, dl, db] = ["QB", "RB", "WR", "TE", "DL", "DB"].map(star);
const read = (s) => parseCommands(d, s);
const goals = (e) => Object.fromEntries(e.goals.map((g) => [g.k, g.n]));
const same = (text, p, want, year = y) => {
  const [e] = read(text);
  assert.equal(e.id, p.id, text);
  assert.deepEqual(goals(e), want, text);
  if (year) assert.equal(e.year, year, text);
  return read(text);
};
for (const text of [
  "N throws for 4,000 passing yards next season",
  "oh, N to throw for 4k yards next year",
  "I want N to pass for four thousand yards next season",
])
  same(text.replace("N", qb.name), qb, { pass: 4000 });
same(rb.name + " to rush for 2,000 rushing yards in " + y, rb, { ry: 2000 });
same(rb.name + " runs for 2000 next season", rb, { ry: 2000 });
same(
  qb.name + " throws for 5,000 yards, 45 touchdowns and 6 picks next season",
  qb,
  { pass: 5000, ptd: 45, int: 6 },
);
same(
  wr.name + " catches 120 passes for 1,800 yards and 14 touchdowns in " + y,
  wr,
  { rec: 120, yards: 1800, td: 14 },
);
same(dl.name + " gets 22 sacks next season", dl, { sack: 22 });
assert.equal(
  read(qb.name + " throws for at least 4,500 yards")[0].goals[0].min,
  true,
);
const addison = same(
  wr.name +
    " to have 15 receiving touchdowns and 1,300 receiving yards and win Offensive Player of the Year in " +
    y,
  wr,
  { td: 15, yards: 1300 },
);
assert.equal(addison.length, 2);
assert.equal(addison[1].prize, "Offensive Player of the Year");
assert.deepEqual(
  addison.map((e) => [e.id, e.year]),
  [
    [wr.id, y],
    [wr.id, y],
  ],
);
// The same outcome in another order.
assert.deepEqual(
  read(wr.name + " wins OPOY with 1,300 yards and 15 TDs in " + y).map(
    (e) => e.kind,
  ),
  ["stats", "award"],
);
assert.equal(read("The Vikings go 14-3 in " + y)[0].n, 14);
assert.equal(read("The Packers go 2 and 15 next season")[0].n, 2);
// A playoff spot can't be locked, so it becomes a record that gets there.
assert.equal(read("The Vikings make the playoffs")[0].n, 12);
for (const [text, reason] of [
  ["Zzyzx Qwerty throws for 4,000 yards", /anyone called “zzyzx qwerty”/],
  [rb.name + " throws for 4,000 yards", /doesn’t fit/],
  [qb.name + " throws for 400 yards against Dallas", /season totals/],
  ["The Vikings go 14-14", /17 games/],
  ["The Vikings get the top seed", /13-4/],
])
  assert.throws(() => read(text), reason, text);
assert.match(
  reviewIssues(d, read(qb.name + " throws for 9,000 yards in " + y))[0],
  /most is/,
);

const edits = read(
  [
    qb.name + " throws for 4,000 yards, 30 touchdowns and 8 interceptions",
    rb.name + " rushes for 2,000 yards and 18 touchdowns",
    wr.name +
      " has 15 receiving touchdowns and 1,300 receiving yards and wins Offensive Player of the Year",
    te.name + " has 1,100 receiving yards",
    dl.name + " gets 22 sacks",
    db.name + " gets 10 interceptions",
    "The Vikings go 14-3",
    "The Packers go 2-15",
  ]
    .map((s) => s + " in " + y)
    .join("; "),
);
assert(reviewIssues(d, edits).every((x) => !x));
await record(d, { edits });
await record(d, { years: 1 }, () => {});
const regular = d.games.filter((g) => g.week <= 18),
  all = totals(regular);
for (const e of edits) {
  for (const g of e.goals || [])
    assert.equal(all[e.id][g.k], g.n, d.players[e.id].name + " " + g.k);
  if (e.kind === "wins")
    assert.equal(
      regular.filter((g) =>
        g.home === e.t ? g.hs > g.as : g.away === e.t && g.as > g.hs,
      ).length,
      e.n,
    );
}
assert.equal(d.awards["Offensive Player of the Year"][0].id, wr.id);
// Every box score still balances after steering.
for (const g of d.games)
  for (const t of [g.home, g.away]) {
    const b = g.box[t],
      foe = g.box[t === g.home ? g.away : g.home].total,
      x = (k) => b.total[k] || 0;
    assert.equal(x("pass"), x("yards"), g.id);
    assert.equal(x("cmp"), x("rec"), g.id);
    assert.equal(x("ptd"), x("td"), g.id);
    assert.equal(x("int"), foe.pick || 0, g.id);
    assert.equal(x("taken"), foe.sack || 0, g.id);
    assert.equal(
      6 * (x("ptd") + x("rtd") + x("dtd") + x("sttd")) +
        3 * x("fg") +
        x("xp") +
        2 * (x("two") + x("safety")),
      t === g.home ? g.hs : g.as,
      g.id,
    );
    for (const l of Object.values(b.lines)) {
      assert((l.td || 0) <= (l.rec || 0) && (l.rec || 0) <= (l.tgt || 0), g.id);
      assert((l.rtd || 0) <= (l.rush || 0), g.id);
      assert((l.cmp || 0) + (l.int || 0) <= (l.att || 0), g.id);
    }
  }
const again = await replay(structuredClone(base), structuredClone(d.universe));
assert.deepEqual(again.games, d.games);
console.log("Season totals, records, balanced box scores and replay passed");
