import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { advance, prepare, play } from "./engine.mjs";
import { reviseGame } from "./box-edit.mjs";
import data from "./season.json" with { type: "json" };

// Frozen before the model 8 release. The fixture is also used by cloud saves.
const snapshot =
  "d6a15da2192768f49e59829856df40afc718519de2d492e2f9b53cd156770e8b";
const raw = readFileSync(
  new URL("./snapshots/" + snapshot + ".json", import.meta.url),
);
assert.equal(createHash("sha256").update(raw).digest("hex"), snapshot);
const old = JSON.parse(raw);
old.current = old.week;
old.seed = "legacy";
old.universe = { model: 7 };
advance(old, 22);
assert.equal(
  createHash("sha256").update(JSON.stringify(old.games)).digest("hex"),
  "cd7d41ee6edf9ee9a50ecfbd499e0d49e1bed008c51cf97ec505910b1c42ec32",
);
const d = { ...data, universe: { model: 8 } };
const clubs = prepare(d);
const { id, home, away, week } = d.games[0];
const game = { id, home, away, week };
play(game, clubs, 6, 0, { as: 7, hs: 25 });
const edited = reviseGame(d, game, { as: 8, stats: [] });
assert.equal(edited.box[away].total.two, 1);
assert.equal(edited.box[away].total.xpa, 0);
assert.equal(edited.box[away].total.safety, 0);
assert.equal(game.as, 7);
const qb = Object.keys(game.box[away].lines).find(
  (i) => d.players[i].pos === "QB",
);
assert.throws(
  () => reviseGame(d, game, { stats: [[away, qb, "two", 4]] }),
  /touchdowns/,
);
d.players[qb].weeks = 1;
const next = { id, week, home, away };
play(next, clubs, 6, 0);
assert(!next.box[away].lines[qb]);
console.log("Legacy replay, conversions and injured QB replacement passed");
