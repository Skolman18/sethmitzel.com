import { count, dollarsText } from "./format.mjs";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { initialize, archive } from "./offseason.mjs";
import { record, createUniverse, modify, replay } from "./timeline.mjs";
import { forecast, toPredictor, hires } from "./bridge.mjs";
import { inflate, append, startIndex, query } from "./history.mjs";
import { eligible } from "./hall.mjs";
import { winner } from "./honors.mjs";
import data from "./season.json" with { type: "json" };
import league from "./league.json" with { type: "json" };
import prospects from "./prospects.json" with { type: "json" };
import schedule from "../nfl-2026.json" with { type: "json" };
import next from "../nfl-2027.json" with { type: "json" };

assert.equal(count(5477), "5,477");
assert.equal(count(-1225.5), "-1,225.5");
assert.equal(dollarsText(1250000), "$1,250,000");
const h = await inflate(
  await readFile(new URL("./history.gz", import.meta.url)),
);
const seed = "phase6";
function base() {
  const d = structuredClone(data);
  d.seed = seed;
  d.current = d.week;
  initialize(d, { ...league, prospects });
  return createUniverse(d, "Test");
}
const d = base(),
  ctx = startIndex(h, seed);
assert.equal(ctx.years.length, 27);
assert.equal(ctx.records.NFL.season.ptd[0], 55);
assert.equal(ctx.records.MIN.career.ry[0], 11750);
assert.equal(eligible(2021), 2027);
assert.equal(eligible(2025, "Coach"), 2027);
const p = "00-0033873";
assert.equal(
  ctx.careers[p].rows.find((r) => r.y === 2018 && !r.post).line.pass,
  5097,
);
assert.ok(ctx.careers[p].pay[2018] > 0);
const rows = hires(
  {
    HC: { c: { n: "Test coach" } },
    slots: [{ role: "QB", id: "n:KC:Test assistant" }],
  },
  [],
);
const old = d.staff.MIN[0][0];
await record(d, { staffImport: { t: "MIN", rows } });
assert.ok(d.bank.some((r) => r[0] === old));
assert.ok(d.staff.MIN.some((r) => r[0] === "Test assistant"));
const restored = await replay(base(), modify(d.universe, "undo"));
assert.deepEqual(restored.staff.MIN, data.staff.MIN);
const i = schedule.games.findIndex((g) =>
  d.games.some((x) => x.id === g.id && x.hs == null),
);
if (i >= 0) {
  const g = schedule.games[i];
  const { picks } = forecast(
    "p=." + i + "aht&sc=" + i + ".34.14&po=wMIN.GB",
    schedule,
    next,
    d,
  );
  assert.equal(picks[0].win, g.away);
  assert.equal(picks.at(-1).week, 19);
  await record(d, { forecast: picks });
  await record(d, { to: 18 });
  const games = d.games.filter((g) => g.week <= 18);
  assert.deepEqual(
    [games.find((x) => x.id === g.id).as, games.find((x) => x.id === g.id).hs],
    [34, 14],
  );
  for (const pick of picks.slice(0, -1))
    assert.equal(
      winner(games.find((x) => x.home === pick.home && x.away === pick.away)) ||
        "Tie",
      pick.win,
    );
}
await record(d, { to: 22 });
const snapshot = await inflate(d.archive[0].bytes);
const original = structuredClone(snapshot);
append(ctx, { ...snapshot, current: 22 });
assert.deepEqual(snapshot, original);
assert.equal(ctx.pool.classes[0].year, 2027);
assert.equal(ctx.pool.classes[0].slate.length, 15);
assert.ok(ctx.pool.classes[0].slate.every((c) => c.first <= 2027));
assert.equal(query(ctx, "history")[0].champion, winner(d.games.at(-1)));
assert.equal(query(ctx, "team", "MIN").teams[0][1].coach[0], "Test coach");
assert.equal(query(ctx, "player", p, "Patrick Mahomes").years, 10);
assert.equal(toPredictor(d).games.length, 285);
const test = startIndex(h, seed);
const game = snapshot.games.find((g) => g.box.KC);
game.box.KC.lines[p] = { pass: 6000, ptd: 61 };
game.edited = true;
append(test, { ...snapshot, current: 22 });
assert.equal(test.records.NFL.game.pass[0], 6000);
assert.equal(test.records.KC.game.pass[0], 6000);
assert.ok(
  query(test, "records", "season", "NFL").alerts.some((a) => a.k === "ptd"),
);
assert.deepEqual(test.pool.classes, ctx.pool.classes);
console.log(
  "Career splits, HOF eligibility, record alerts, Predictor outcomes, staff replacements and undo passed",
);
