import assert from "node:assert/strict";
import data from "./season.json" with { type: "json" };
import { prepare, play } from "./engine.mjs";
import { gamePlan } from "./playbook.mjs";
import { execute } from "./timeline.mjs";

const base = prepare(data);
for (const club of Object.values(base))
  for (const plan of Object.values(club.plan)) assert.equal(plan.shift, 0);
const old = { ...data, universe: { model: 9 } };
await execute(old, { hiringVersion: 9, skip: true });
assert.equal(prepare(old).MIN.plan, null);
await execute(old, { playbookVersion: 10, skip: true });
assert.deepEqual(prepare(old).MIN.plan, base.MIN.plan);
const d = { ...data, year: 2027, staff: structuredClone(data.staff) };
function sample(role, name) {
  d.staff.MIN.find((c) => c[2] === role)[0] = name;
  const clubs = prepare(d);
  assert.equal(clubs.MIN.plan[role].name, name);
  let calls = 0,
    plays = 0;
  for (let i = 0; i < 1200; i++) {
    const g = { id: "2027_01_GB_MIN", week: 1, home: "MIN", away: "GB" };
    play(g, clubs, "staff/" + i, 0);
    const b = g.box[role === "DC" ? "GB" : "MIN"].total;
    const dropbacks = b.att + (b.taken || 0);
    calls +=
      role === "OC" ? dropbacks : role === "DC" ? b.taken || 0 : b.fga || 0;
    plays += role === "OC" ? dropbacks + b.rush : role === "DC" ? dropbacks : 1;
  }
  return calls / plays;
}
for (const [role, a, b] of [
  ["OC", "Shane Day", "Dan Pitcher"],
  ["DC", "Daronte Jones", "Brian Flores"],
  ["STC", "Bubba Ventrone", "Brian Mason"],
]) {
  d.staff.MIN = structuredClone(data.staff.MIN);
  const low = sample(role, a),
    high = sample(role, b);
  console.log(role, low, high);
  assert(high > low);
}
d.staff.MIN.find((c) => c[2] === "OC")[0] = "Example Coach";
assert.equal(
  gamePlan(d, "MIN").OC.score,
  gamePlan({ ...d, year: 2032 }, "MIN").OC.score,
);
