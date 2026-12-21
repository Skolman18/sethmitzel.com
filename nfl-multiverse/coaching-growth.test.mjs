import assert from "node:assert/strict";
import {
  grade,
  reviewStaff,
  trackStaff,
  candidateBonus,
  staffImpact,
  schemeFit,
} from "./coaching-growth.mjs";
import { prepare, play } from "./engine.mjs";
import { initialize } from "./offseason.mjs";
import { createUniverse, record, replay, execute } from "./timeline.mjs";
import data from "./season.json" with { type: "json" };
import league from "./league.json" with { type: "json" };
import prospects from "./prospects.json" with { type: "json" };

const d = {
  year: 2027,
  staff: structuredClone(data.staff),
  games: [],
  players: { p: { pos: "QB" } },
};
const coach = d.staff.MIN[0][0],
  oc = d.staff.MIN.find((c) => c[2] === "OC")[0];
for (let i = 0; i < 17; i++) {
  const g = {
    id: "g" + i,
    week: i + 1,
    home: "MIN",
    away: "GB",
    hs: 35,
    as: 7,
    box: {
      MIN: { total: { fg: 3, fga: 3 }, lines: { p: {} } },
      GB: { total: {}, lines: {} },
    },
  };
  if (i === 10) d.staff.MIN[0][0] = "Replacement";
  trackStaff(d, g);
  d.games.push(g);
}
d.staff.MIN[0][0] = "Next hire";
const changed = structuredClone(d);
changed.coachGrades = { "coach:wesphillips": { rating: 80, years: 2 } };
reviewStaff(d);
reviewStaff(changed);
assert.equal(grade(d, coach).games, 10);
assert.equal(grade(d, "Replacement").games, 7);
assert.equal(grade(d, "Next hire").years, 0);
assert.equal(grade(d, oc).rating, 74);
assert.equal(grade(d, d.staff.GB[0][0]).rating, 66);
assert(Math.abs(changed.mentoring.p - d.mentoring.p - 0.4) < 1e-8);
reviewStaff(d);
assert.equal(grade(d, oc).years, 1);
d.staff.GB.find((c) => c[2] === "OC")[0] = oc;
assert.equal(staffImpact(d, "GB", []).OC.rating, 74);
for (let i = 0; i < 25; i++) {
  d.year++;
  reviewStaff(d);
  for (const row of Object.values(d.coachGrades))
    assert(row.rating >= 55 && row.rating <= 85 && Math.abs(row.change) <= 4);
}
assert(schemeFit(9, 1) > 0 && schemeFit(-9, 1) < 0 && schemeFit(-9, 0) === 0);
assert(
  candidateBonus(d, "OC", "Shane Day", -9).bonus >
    candidateBonus(d, "OC", "Dan Pitcher", -9).bonus,
);

const base = structuredClone(data);
base.seed = "staff-development";
base.current = base.week;
initialize(base, { ...league, prospects });
const old = createUniverse(structuredClone(base), "Previous save");
old.universe.model = 10;
const step = {
  to: 22,
  year: 2026,
  week: 14,
  playbookVersion: 10,
  hiringVersion: 9,
};
await execute(old, step);
old.universe.commands.push(step);
assert(!prepare(old).MIN.impact);
await record(old, { action: "finish" });
await record(old, { to: 2 });
const restored = await replay(structuredClone(base), old.universe);
assert.deepEqual(restored.coachGrades, old.coachGrades);
assert.deepEqual(restored.games, old.games);
assert.deepEqual(restored.players, old.players);
assert(prepare(old).MIN.impact);
console.log(
  "Coach progression, midseason changes, mentoring, fit and mixed-version replay passed",
);

// Hold roster, base play calls and random seeds fixed. Isolate fit at equal ratings.
const clubs = prepare({ ...base, year: 2027 });
const points = [];
for (const diff of [-10, 10]) {
  clubs.MIN.impact.OC.effect = 0.7 * schemeFit(diff, 1);
  let total = 0;
  for (let i = 0; i < 1500; i++) {
    const g = { id: "2027_01_GB_MIN", home: "MIN", away: "GB", week: 1 };
    play(g, clubs, "fit/" + i, 0);
    total += g.hs;
  }
  points.push(total / 1500);
}
console.log("MIN points per game for poor and strong fit", points);
assert(points[1] > points[0]);
