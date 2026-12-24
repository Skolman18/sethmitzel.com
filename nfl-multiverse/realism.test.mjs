import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { advance, prepare, play } from "./engine.mjs";
import { tactics } from "./field.mjs";
import { initialize, simulateYears } from "./offseason.mjs";
import { createUniverse, execute, record, replay } from "./timeline.mjs";
import data from "./season.json" with { type: "json" };
import league from "./league.json" with { type: "json" };
import prospects from "./prospects.json" with { type: "json" };

const hash = (x) => createHash("sha256").update(x).digest("hex");
const pinned = (id) => {
  const raw = readFileSync(
    new URL("./snapshots/" + id + ".json", import.meta.url),
  );
  assert.equal(hash(raw), id);
  return JSON.parse(raw);
};
// Model 11 results frozen before the model 12 release, through one offseason.
const old = {
  ...pinned("d6a15da2192768f49e59829856df40afc718519de2d492e2f9b53cd156770e8b"),
  seed: "model-11",
};
old.current = old.week;
initialize(old, {
  ...pinned("2ba49e57b548601a96b18a0fd58d24773eb3640971336d40c61ef69266bc4213"),
  prospects: pinned(
    "02386614bca0d68047a05375a19c080e5bb77e77a52dfa6faef735a3d4aa1b82",
  ),
});
createUniverse(old, "Frozen");
old.universe.model = 11;
const versions = { hiringVersion: 9, playbookVersion: 10, growthVersion: 11 };
for (const step of [{ to: 22 }, { action: "finish" }, { to: 22 }])
  await execute(old, { ...step, ...versions });
assert.equal(
  hash(
    JSON.stringify([
      old.games,
      Object.values(old.players).map((p) => [p.id, p.ovr, p.t]),
    ]),
  ),
  "8236afb4081076086f672269fbbb32867254d79c09b5720e86abf9acba4dce21",
);

// A new universe replays to the same games.
const base = { ...structuredClone(data), current: data.week, seed: "twelve" };
initialize(base, { ...league, prospects });
const live = createUniverse(structuredClone(base), "New");
await record(live, { to: 22 });
const again = await replay(structuredClone(base), live.universe);
assert.deepEqual(again.games, live.games);

// Chasing teams throw and hurry. Leaders run and bleed the clock.
assert(tactics(-10, 200).pass > tactics(10, 200).pass);
assert(tactics(-10, 200).pace < tactics(10, 200).pace);

// Score shapes, compared with 1,359 regular-season games from 2021-25.
const clubs = prepare(data),
  games = [];
for (let s = 0; s < 40; s++)
  for (const { id, week, neutral, home, away } of data.games) {
    if (week > 18) continue;
    const g = { id, week, neutral, home, away };
    play(g, clubs, "shape/" + s, 0);
    games.push({ margin: Math.abs(g.hs - g.as), ot: g.ot });
  }
const share = (f) => games.filter(f).length / games.length;
const actual = {
  "within 3": share((g) => g.margin <= 3),
  "within 8": share((g) => g.margin <= 8),
  "17 or more": share((g) => g.margin >= 17),
  overtime: share((g) => g.ot),
  tie: share((g) => !g.margin),
};
const real = {
  "within 3": [0.2517, 0.02],
  "within 8": [0.535, 0.025],
  "17 or more": [0.2612, 0.03],
  overtime: [0.0611, 0.012],
  tie: [0.0029, 0.004],
};
console.log(games.length, "games", actual);
for (const [k, [target, room]] of Object.entries(real))
  assert(Math.abs(actual[k] - target) <= room, k + " outside target");

// Elite ratings stay rare instead of accumulating every offseason.
const stars = (d) =>
  Object.values(d.players).filter(
    (p) => p.status === "ACT" && p.t && p.ovr >= 90,
  ).length;
const opening = stars(base);
await simulateYears(base, 8);
console.log(
  "Players rated 90+:",
  opening,
  "now,",
  stars(base),
  "in",
  base.year,
);
assert(stars(base) <= 90, "Ratings inflation");
console.log("Model 11 replay, game shape and rating ceiling checks passed");
