import assert from "node:assert/strict";
import { parseCommands, Clarify } from "./commands.mjs";
import { reviewIssues } from "./master.mjs";
import { suggest } from "./names.mjs";
import { verify, resting } from "./helper-schema.mjs";
import { requestHelper, candidates } from "./helper.mjs";
import worker from "../scripts/multiverse-helper/worker.mjs";
import { reviseGame } from "./box-edit.mjs";
import { initialize } from "./offseason.mjs";
import { createUniverse, record, replay, modify } from "./timeline.mjs";
import { standings } from "./standings.mjs";
import { totals } from "./stats.mjs";
import { winner } from "./honors.mjs";
import season from "./season.json" with { type: "json" };
import league from "./league.json" with { type: "json" };
import prospects from "./prospects.json" with { type: "json" };
const base = structuredClone(season);
initialize(base, { ...league, prospects });
base.current = base.week;
base.seed = "2026";
const d = createUniverse(structuredClone(base), "Master");
const read = (s, a) => parseCommands(d, s, a);
const first = (s) => read(s)[0];
const pair = read(
  "Joe Burow wins MVP in 2028 and J.J. McCarthy wins MVP in 2029",
);
assert.deepEqual(
  pair.map((x) => [x.id, x.prize, x.year]),
  [
    ["00-0036442", "MVP", 2028],
    ["00-0039923", "MVP", 2029],
  ],
);
assert.deepEqual(reviewIssues(d, pair), ["", ""]);
assert.match(
  reviewIssues(
    d,
    read("Burrow wins MVP in 2028 then McCarthy wins MVP in 2028"),
  )[1],
  /Conflicts/,
);
assert.throws(() => read("JJ wins MVP in 2028"), Clarify);
assert.equal(
  read("JJ wins MVP in 2028", { "0-player": "00-0039923" })[0].id,
  "00-0039923",
);
assert.throws(() => read("Burrow wins MVP and do something else"));
assert.throws(() => read("Burrow does not retire"));
assert.equal(
  first("Kedon Slovis becomes the starter for ten years").duration,
  10,
);
assert.equal(first("Burrow retires after 2030").year, 2031);
assert.equal(first("The Vikes win the Super Bowl next year").t, "MIN");
assert.equal(
  first("Justin Jefferson breaks the receiving yards record in 2028").id,
  "00-0036322",
);
assert.equal(first("Burrow signs with the Vikings for 3 years").length, 3);
assert.equal(first("Slovis tears his ACL in year 5 week 6").weeks, 42);
assert.equal(
  first(
    "Joe Burrow gets traded to MIN for three first-round picks this offseason",
  ).picks.length,
  3,
);
assert.equal(
  first("Burrow wins OPOY in 2029").prize,
  "Offensive Player of the Year",
);
assert.equal(first("Brian Flores gets fired").role, "DC");
assert.equal(first("Minnesota beats Carolina 31-20 in Week 13").hs, 31);
assert.equal(first("Slovis makes the Pro Bowl in 2027").kind, "pro");
assert.equal(first("Slovis makes first team All-Pro in 2027").kind, "ap");
assert.ok(suggest(d, "Burro").some((x) => x.name === "Joe Burrow"));
assert.ok(suggest(d, "wins MV").some((x) => x.name === "MVP"));
assert.ok(suggest(d, "MVP in 202").some((x) => x.name === "2028"));
const c = first("Brian Flores gets hired by the Bengals");
const staff = structuredClone(d);
await record(staff, { edit: { ...c, now: true } });
assert.ok(
  staff.staff.CIN.some((x) => x[0] === "Brian Flores" && x[2] === "HC"),
);
assert.ok(
  staff.staff.MIN.some((x) => x[0] !== "Brian Flores" && x[2] === "DC"),
);
const help = candidates(d, "Joe Burrow takes home the MVP in 2028");
assert.ok(help.safe);
const prop = {
  events: [
    {
      kind: "award",
      award: "MVP",
      who: help.context.names.find((x) => x.name === "Joe Burrow").key,
      team: "",
      year: 2028,
      week: 1,
    },
  ],
};
assert.throws(() =>
  verify(help.context, { events: [{ ...prop.events[0], code: "run" }] }),
);
assert.throws(() =>
  verify(help.context, { events: [{ ...prop.events[0], who: "p999" }] }),
);
assert.equal(
  candidates(d, "email me at someone@example.com about Joe Burrow").safe,
  false,
);
assert.equal(candidates(d, "my password is Joe Burrow").safe, false);
await assert.rejects(
  requestHelper(d, help, async () => new Response(null, { status: 429 })),
  /resting/,
);
assert.equal(
  (
    await requestHelper(d, help, async (url, opts) => {
      assert.deepEqual(Object.keys(JSON.parse(opts.body)).sort(), [
        "names",
        "sentence",
        "week",
        "year",
      ]);
      assert.equal(opts.credentials, "omit");
      return Response.json(prop);
    })
  )[0].id,
  "00-0036442",
);
const req = () =>
  new Request("https://example.invalid", {
    method: "POST",
    headers: {
      Origin: "https://sethmitzel.com",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(help.context),
  });
assert.equal((await worker.fetch(req(), {})).status, 503);
assert.deepEqual(
  await (
    await worker.fetch(req(), {
      FREE_ONLY: "verified-no-billing",
      PROVIDER: "workers-free",
      AI: { run: async () => ({ response: prop }) },
    })
  ).json(),
  prop,
);
console.log(
  "Commands, suggestions, roles, privacy, quota and schema checks passed",
);
const g = d.games.find((g) => g.id === "2026_13_PHI_ARI");
const passer = Object.keys(g.box.PHI.lines).find(
  (id) => g.box.PHI.lines[id].att > 8,
);
const patch = {
  id: g.id,
  week: 13,
  year: 2026,
  as: 42,
  hs: 24,
  stats: [["PHI", passer, "pass", 401]],
};
const result = reviseGame(d, g, patch);
assert.equal(result.box.PHI.total.pass, result.box.PHI.total.yards);
assert.equal(result.box.PHI.lines[passer].pass, 401);
assert.equal(result.as, 42);
assert.throws(() =>
  reviseGame(d, g, { ...patch, stats: [["PHI", passer, "att", -1]] }),
);
const u = structuredClone(d.universe);
u.commands.push({ box: patch, year: 2026, week: 13 });
const revised = await replay(structuredClone(base), u);
assert.equal(
  standings(revised.games).S.PHI.rec.w,
  standings(d.games).S.PHI.rec.w + 1,
);
assert.equal(
  totals(revised.games)[passer].pass - totals(d.games)[passer].pass,
  401 - g.box.PHI.lines[passer].pass,
);
assert.deepEqual(
  (await replay(structuredClone(base), modify(u, "undo"))).games,
  d.games,
);
await record(revised, { to: 22 });
const sb = revised.games.at(-1);
const updated = structuredClone(revised.universe);
updated.commands.push({
  box: { id: sb.id, year: 2026, week: 22, hs: sb.as, as: sb.hs, stats: [] },
  year: 2026,
  week: 22,
});
const final = await replay(structuredClone(base), updated);
assert.notEqual(winner(sb), winner(final.games.at(-1)));
assert.equal(final.archive[0].champion, winner(final.games.at(-1)));
assert.equal(final.awards["Super Bowl MVP"][0].t, final.archive[0].champion);
console.log(
  "Score, stat reconciliation, standings, undo, postseason and archive checks passed",
);
const story =
  "In year 5 Slovis tears his ACL, Arizona drafts a QB in round 3 who plays great the rest of the year, then they trade him for a 2nd.";
assert.throws(() => read(story), Clarify);
const edits = read(story, { "2-destination": "sim" });
assert.deepEqual(reviewIssues(d, edits), ["", "", "", "", ""]);
await record(d, { edits });
await record(d, { years: 5 }, () => {});
const rookie = d.players[d.locks[1].selection];
assert.equal(rookie.pos, "QB");
assert.equal(+rookie.round, 3);
assert.equal(rookie.t, edits[4].to);
assert.equal(d.picks[edits[4].picks[0]], "ARI");
console.log("Linked draft, starter, development and offseason trade passed");
