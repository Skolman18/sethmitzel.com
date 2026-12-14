import assert from "node:assert/strict";
import { advance } from "./engine.mjs";
import { coveredSalary, restructure, accelerate } from "./finance.mjs";
import { initialize, offseason } from "./offseason.mjs";
import { buildBoard, importBoard } from "./draft.mjs";
import { nextSchedule } from "./schedule.mjs";
import { standings, ABBRS } from "./standings.mjs";
import season from "./season.json" with { type: "json" };
import predictor from "../nfl-2027.json" with { type: "json" };
import league from "./league.json" with { type: "json" };
import prospects from "./prospects.json" with { type: "json" };
const d = { ...structuredClone(season), seed: "league", current: season.week };
initialize(d, { ...league, prospects });
const player = d.players["00-0036442"];
assert.equal(player.deal.source, "OTC · reported annual figures");
const ledger = (p) =>
  Object.values(p.deal.rows).reduce((n, row) => n + row[0], 0);
const before = ledger(player);
const isolated = structuredClone(player);
const copy = structuredClone(d);
assert(!coveredSalary([941666, 6750000, 2291667, 0, 7190000]));
assert(coveredSalary([14000000, 10000000, 4000000, 0, 10000000]));
const saved = restructure(copy, isolated);
assert(saved > 0);
assert.equal(ledger(isolated), before);
accelerate(copy, isolated, "CIN", { trade: true, june: true });
assert.equal(
  ledger(isolated) +
    Object.values(copy.clubs.CIN.dead).reduce((a, b) => a + b, 0),
  before,
);
const weekly = structuredClone(d);
for (let w = weekly.week + 1; w <= 22; w++) advance(weekly, w);
advance(d, 22);
assert.deepEqual(weekly.games, d.games);
assert.deepEqual(weekly.awards, d.awards);
const slots = {};
for (const [k, teams] of Object.entries(standings(d.games).div))
  teams.forEach((t, i) => (slots[k[0] + k[4] + (i + 1)] = t));
const expected = predictor.games
  .map((g) => {
    const a = slots[g.a],
      b = slots[g.b];
    const home = ["conf", "inter"].includes(g.k)
      ? predictor.venue[[a, b].sort().join("-")]
      : g.leg
        ? b
        : a;
    return (home === a ? b : a) + "@" + home;
  })
  .sort();
assert.deepEqual(
  nextSchedule(d, league.reference)
    .map((g) => g.away + "@" + g.home)
    .sort(),
  expected,
);
for (let year = 2027; year <= 2051; year++)
  nextSchedule({ ...d, year }, league.reference);
const prev = d.bank.length;
do {
  offseason(d);
} while (d.off.phase !== "Draft");
assert(d.bank.length >= prev);
const candidate = d.off.board[30];
const imported = importBoard(
  "Name,College\n" +
    candidate.name +
    "," +
    candidate.college +
    "\nNot A Prospect",
  d.off.board,
);
assert.equal(imported.order[0], candidate.id);
assert.equal(imported.unmatched.length, 1);
offseason(d, { limit: 1, player: candidate.id });
assert.equal(d.off.order[0].id, candidate.id);
while (d.off) offseason(d);
assert.equal(standings(d.games).seeds.AFC.length, 7);
const jump = structuredClone(d);
advance(jump, 22);
for (let w = 1; w <= 22; w++) advance(d, w);
assert.deepEqual(d.games, jump.games);
assert.deepEqual(d.log, jump.log);
assert.deepEqual(d.awards, jump.awards);
console.log("Cap, schedule, manual pick and seeded replay checks passed");
