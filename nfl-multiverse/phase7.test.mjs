import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { parseCommands } from "./commands.mjs";
import { initialize } from "./offseason.mjs";
import { createUniverse, fork } from "./timeline.mjs";
import { modern } from "./stats.mjs";
import { recordInjury } from "./careers.mjs";
import { inflate, sum, withGames, withHonors } from "./history.mjs";
import { careerTables, rating } from "./profile.mjs";
import { gameRows, headshot } from "./cards.mjs";
import season from "./season.json" with { type: "json" };
import league from "./league.json" with { type: "json" };
import prospects from "./prospects.json" with { type: "json" };
import index from "./portraits/index.json" with { type: "json" };
const file = (path) => readFile(new URL(path, import.meta.url));
const d = structuredClone(season);
initialize(d, { ...league, prospects });
d.current = d.week;
d.seed = "2026";
createUniverse(d, "Player cards");
assert(modern(d));
assert(modern({ universe: fork(d, "New timeline") }));
assert(!modern({ universe: { version: 4 } }));
const [trade, award, title] = parseCommands(
  d,
  "Joe Burrow gets traded to the Vikings for 3 firsts this offseason then wins MVP in 2028 then they win the Super Bowl in 2029",
);
assert.equal(trade.to, "MIN");
assert.equal(award.id, trade.id);
assert.equal(award.t, "MIN");
assert.equal(title.t, "MIN");
assert.equal(title.year, 2029);
for (const terms of [
  "$60,000,000 with $30,000,000 guaranteed",
  "$60M and $30M guaranteed",
  "$60 million, $30 million guaranteed",
]) {
  const [e] = parseCommands(
    d,
    "Kedon Slovis signs with Minnesota for 3 years " + terms,
  );
  assert.deepEqual(
    [e.to, e.length, e.pay, e.guarantee],
    ["MIN", 3, 20000000, 30000000],
  );
}
assert.throws(
  () =>
    parseCommands(
      d,
      "Kedon Slovis signs with Minnesota for 3 years $60M with $80M guaranteed",
    ),
  /guarantee/,
);
const p = structuredClone(d.players["00-0036322"]);
const before = p.ovr;
recordInjury(Object.assign(p, { injury: "Achilles tear", weeks: 44 }));
assert.equal(p.ovr, before - 5);
assert.equal(p.major, 1);
let pack, last;
for (const [
  id,
  [part, start, size, artist, filename, license, url],
] of Object.entries(index)) {
  if (part !== last) pack = await file("portraits/" + part + ".bin");
  last = part;
  assert(
    artist &&
      filename &&
      license &&
      url.startsWith("https://creativecommons.org/"),
    id,
  );
  const png = pack.subarray(start, start + size);
  assert.equal(png.toString("hex", 0, 8), "89504e470d0a1a0a");
  assert.equal(png.toString("ascii", size - 8, size - 4), "IEND");
  assert(png.includes("tRNS") || png[25] === 6);
}
// Headshots cover nearly everyone and only ever point at the NFL's server.
const shots = JSON.parse(await file("headshots.json"));
assert(
  Object.values(shots).every((x) =>
    /^(?:upload|private)\/(?:v\d+\/)?league\/[\w-]+$/.test(x),
  ),
);
const pool = Object.keys(season.players);
assert(pool.filter((id) => shots[id]).length > pool.length * 0.95);
assert.equal(
  headshot("upload/league/abc"),
  "https://static.www.nfl.com/image/upload/f_auto,q_auto,w_480/league/abc",
);
const history = await inflate(await file("history.gz"));
// Profiles: games played, passer rating and season tables.
const played = await inflate(await file("appearances.gz"));
const seasons = history.stats["00-0036322"].map(([y, t, post, line]) => ({
  y,
  t,
  post,
  line,
  source: "Real",
}));
const joined = withGames(seasons, played["00-0036322"]);
assert.equal(joined.length, seasons.length);
assert.equal(joined.find((r) => r.y === 2022 && !r.post).gp, 17);
assert.equal(joined.find((r) => r.y === 2023).gp, 10);
assert.equal(rating({ att: 20, cmp: 14, pass: 218, ptd: 2, int: 1 }), "118.3");
assert.equal(rating({ att: 10 }), "39.6");
const honors = JSON.parse(await file("honors.json"));
const tucker = Object.keys(honors).find(
  (id) => d.players[id]?.name === "Justin Tucker",
);
if (tucker) assert.equal(honors[tucker][2].length, 7);
const merged = withHonors(
  {
    awards: { 2026: ["Pro Bowl"] },
    prior: [2, 4],
    ap: 2,
    pb: 5,
    rows: joined,
  },
  "Justin Jefferson",
  honors["00-0036322"],
);
assert.equal(merged.pb, 5);
assert.equal(merged.ap, 2);
assert(merged.awards[2022].includes("First Team All-Pro"));
const ui = {
  table: (cols, rows) => rows.map((r) => r.join("|")).join("\n"),
  label: (r) => r.y,
  only: true,
};
const receiving = (mode) =>
  careerTables(d.players["00-0036322"], joined, false, { ...ui, mode });
assert.match(receiving("total"), /2022\|17\|128\|184\|1,809\|14.1\|8/);
assert.match(receiving("game"), /2022\|17\|7.5\|10.8\|106.4\|14.1\|0.5/);
for (const q of Object.values(d.players)) {
  const real = (history.stats[q.id] || []).map(([y, t, post, line]) => ({
    y,
    t,
    post,
    line,
  }));
  for (const mode of ["total", "game"])
    assert(
      !/NaN|undefined|Infinity/.test(
        careerTables(q, withGames(real, played[q.id]), false, { ...ui, mode }),
      ),
      q.name,
    );
}
const totals = new Map();
let games = 0;
for (let y = 2005; y < 2026; y++) {
  const log = await inflate(await file("logs/" + y + ".gz"));
  for (const [id, entries] of Object.entries(log.players)) {
    for (const [game, t, line] of entries) {
      const [type, , , away, home] = log.games[game];
      assert([away, home].includes(t));
      const key = [id, y, t, type !== "REG"].join();
      totals.set(key, sum(totals.get(key) || {}, line));
      games++;
    }
  }
}
for (const [id, rows] of Object.entries(history.stats)) {
  for (const [y, t, post, line] of rows) {
    const key = [id, y, t, post].join();
    assert.deepEqual(totals.get(key) || {}, line, key);
    totals.delete(key);
  }
}
assert.equal(totals.size, 0);
const current = await gameRows(d, p.id, 2026);
const archive = await gameRows(
  {
    year: 2027,
    archive: [
      {
        year: 2026,
        bytes: new TextEncoder().encode(JSON.stringify({ games: d.games })),
      },
    ],
  },
  p.id,
  2026,
);
assert.deepEqual(archive, current);
console.log(
  games,
  "historical player lines reconciled,",
  Object.keys(index).length,
  "attributed cutouts, timeline, injury and parser checks passed",
);
