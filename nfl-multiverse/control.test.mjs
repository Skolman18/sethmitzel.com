import assert from "node:assert/strict";
import season from "./season.json" with { type: "json" };
import league from "./league.json" with { type: "json" };
import prospects from "./prospects.json" with { type: "json" };
import { initialize } from "./offseason.mjs";
import { createUniverse, record, replay, modify, fork } from "./timeline.mjs";
import { winner } from "./honors.mjs";
import { totals } from "./stats.mjs";
import { finances } from "./finance.mjs";
const base = structuredClone(season);
initialize(base, { ...league, prospects });
base.seed = "Slovis";
base.current = base.week;
const d = createUniverse(structuredClone(base), "Test");
const id = "00-0036442",
  slovis = "00-0039577";
const { readCommand } = await import("./commands.mjs");
assert.equal(
  readCommand(d, "I want JJ McCarthy to win MVP in 2029").id,
  "00-0039923",
);
assert.equal(readCommand(d, "The Vikes win the Super Bowl in 2030").t, "MIN");
const edit = (e) => record(d, { edit: e });
const picks = [2027, 2028, 2029].map((y) => y + "-1-MIN");
assert.deepEqual(
  readCommand(
    d,
    "Burrow gets traded to the Vikings for 3 firsts this offseason",
  ).picks,
  picks,
);
const current = d.players[id].deal.rows[2026],
  salary = current[0] - current[2];
const old = finances(d, "CIN").payroll;
await edit({ kind: "trade", id, to: "MIN", picks, now: true, force: true });
assert.equal(d.players[id].t, "MIN");
assert.equal(d.players[id].deal.rows[2026][0], salary);
assert.ok(finances(d, "CIN").payroll < old);
for (const pick of picks) assert.equal(d.picks[pick], "CIN");
const original = structuredClone(d.universe);
const absence = structuredClone(d);
if (absence.week < 18) {
  await record(absence, { edit: { kind: "suspend", id, now: true, weeks: 1 } });
  await record(absence, { to: absence.current + 1 });
  assert.equal(absence.players[id].weeks, 1);
  assert.ok(
    !absence.games.find(
      (g) => g.week === absence.current && g.box?.MIN?.lines[id],
    ),
  );
}
const back = await replay(structuredClone(base), modify(original, "undo"));
assert.equal(back.players[id].t, "CIN");
const forward = await replay(
  structuredClone(base),
  modify(back.universe, "redo"),
);
assert.deepEqual(forward.players[id], d.players[id]);
const g = d.games.find((x) => x.hs == null && x.week <= 18);
if (g)
  await edit({
    kind: "score",
    year: 2026,
    week: g.week,
    game: g.id,
    t: g.home,
    away: g.away,
    hs: 31,
    as: 20,
  });
await edit({ kind: "starter", id: slovis, t: "ARI", duration: 4, now: true });
await assert.rejects(
  edit({ kind: "injury", id: slovis, year: 2027, week: 3, weeks: 35 }),
  /Conflicts/,
);
await edit({ kind: "pro", id: slovis, t: "ARI", year: 2027, week: 1 });
await edit({ kind: "award", prize: "MVP", id, t: "MIN", year: 2027, week: 1 });
await edit({ kind: "champ", t: "MIN", year: 2027, week: 1 });
await assert.rejects(
  edit({ kind: "champ", t: "CIN", year: 2027, week: 1 }),
  /Conflicts/,
);
await record(d, { to: 22 });
if (g) assert.deepEqual([g.hs, g.as], [31, 20]);
await record(d, { years: 1 }, () => {});
assert.equal(winner(d.games.at(-1)), "MIN");
assert.equal(d.awards.MVP[0].id, id);
assert.ok(d.pro.NFC[0].picks.slice(0, 3).some((p) => p.id === slovis));
const stat = totals(d.games.filter((g) => g.week <= 18));
console.log("2027", stat[slovis].pass, stat[id].pass);
assert.ok(stat[slovis].pass >= 4000);
const before = structuredClone(d.games);
const branch = await replay(structuredClone(base), fork(d, "Branch"), {
  year: 2027,
  week: 9,
});
assert.equal(branch.current, 9);
assert.equal(branch.games.filter((g) => g.week > 9 && g.hs != null).length, 0);
assert.notEqual(branch.universe.uid, d.universe.uid);
await record(branch, { to: 22 });
assert.deepEqual(branch.games, before);
await record(branch, {
  edit: { kind: "rating", id, now: true, fields: { ovr: 55 } },
});
assert.notEqual(d.players[id].ovr, 55);
assert.deepEqual(d.games, before);
console.log(
  "Trades, scores, outcome locks, undo, redo, replay and branch isolation passed",
);
