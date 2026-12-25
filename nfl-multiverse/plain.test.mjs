// Everyday sentences in the AI box, checked down to who, where and when, then
// played through a real offseason and draft.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { understand, parseCommands } from "./commands.mjs";
import { initialize } from "./offseason.mjs";
import { createUniverse, record, replay } from "./timeline.mjs";
import { totals } from "./stats.mjs";
import { reviewIssues, sentenceFor } from "./master.mjs";
import { rephrase, request } from "./translate.mjs";

const json = async (f) =>
  JSON.parse(await readFile(new URL(f, import.meta.url)));
const [season, league, prospects] = await Promise.all(
  ["season.json", "league.json", "prospects.json"].map(json),
);
const fresh = () => {
  const d = structuredClone(season);
  initialize(d, structuredClone({ ...league, prospects }));
  d.current = d.week;
  d.seed = "plain";
  return createUniverse(d, "Plain words");
};
const d = fresh();
const id = (name) => Object.values(d.players).find((p) => p.name === name).id;
// One short code per event: kind, who, and the club he ends up with.
const code = (e) =>
  [
    e.kind,
    e.prospect ? e.name : d.players[e.id]?.name || e.name || e.coach,
    e.to || e.t,
  ].join(" · ");
const nacua = "sign · Puka Nacua · LV",
  becker = "draft · Charlie Becker · LV";
const cases = {
  "I want Puka Nakua to sign with the Raiders and have the Raiders draft Charlie Becker":
    [nacua, becker],
  "have puka nakua sign with the raiders and the raiders draft charlie becker":
    [nacua, becker],
  "Puka Nacua goes to the Raiders and they draft Charlie Becker": [
    nacua,
    becker,
  ],
  "The Raiders sign Puka and draft Becker": [nacua, becker],
  "Raiders: sign Puka Nacua, draft Charlie Becker": [nacua, becker],
  "Raiders bring in Puka Nacua and Charlie Becker": [nacua, becker],
  "Vegas signs Puka Nacua": [nacua],
  "Puka Nacua becomes a Raider": [nacua],
  "What if the Raiders got Puka Nacua": [nacua],
  "Puka Nacua doesn't re-sign with the Rams and joins the Raiders": [nacua],
  "Charlie Becker gets drafted by the Raiders": [becker],
  "The Raiders use their first round pick on Charlie Becker": [becker],
  "The Jets draft Jeremiah Smith and Charlie Becker": [
    "draft · Jeremiah Smith · NYJ",
    "draft · Charlie Becker · NYJ",
  ],
  "Vikings select Drew Messamaker with their first round pick": [
    "draft · Drew Mestemaker · MIN",
  ],
  "Trade Joe Burrow to the Vikings": ["trade · Joe Burrow · MIN"],
  "Joe Burrow to Minnesota": ["trade · Joe Burrow · MIN"],
  "The Vikings acquire Joe Burrow for 2 firsts": ["trade · Joe Burrow · MIN"],
  "The Vikings trade a first round pick to the Bengals for Joe Burrow": [
    "trade · Joe Burrow · MIN",
  ],
  "Chiefs get Justin Jefferson from the Vikings for three first round picks": [
    "trade · Justin Jefferson · KC",
  ],
  "Justin Jefferson requests a trade and the Vikings send him to the Raiders": [
    "trade · Justin Jefferson · LV",
  ],
  "Josh Allen and Joe Burrow make the Pro Bowl": [
    "pro · Josh Allen · BUF",
    "pro · Joe Burrow · CIN",
  ],
  "The Giants fire their coach and hire Mike Vrabel": [
    "fire ·  · NYG",
    "coach · Mike Vrabel · NYG",
  ],
  "Brian Flores takes over as Raiders head coach": [
    "coach · Brian Flores · LV",
  ],
  "The Vikings beat the Packers in the Super Bowl": ["champ ·  · MIN"],
  "Bills finally win the Super Bowl with Josh Allen as MVP": [
    "champ ·  · BUF",
    "award · Josh Allen · BUF",
  ],
  "Lamar Jackson and the Ravens win the Super Bowl": ["champ ·  · BAL"],
  "The Rams let Puka Nacua walk and he signs with the Raiders for 5 years and 175 million":
    [nacua],
  "Joe Burrow and Ja'Marr Chase both get traded to the Vikings": [
    "trade · Joe Burrow · MIN",
    "trade · Ja'Marr Chase · MIN",
  ],
  "The Raiders draft Charlie Becker and he becomes a star": [
    becker,
    "elite · Charlie Becker · LV",
  ],
  "The Raiders draft Charlie Becker and he wins rookie of the year": [
    becker,
    "award · Charlie Becker · LV",
  ],
  "Bo Nix is the starter for ten years": ["starter · Bo Nix · DEN"],
  "Will Anderson gets 20 sacks": ["stats · Will Anderson Jr. · HOU"],
  "Saquon Barkley gets old and falls off": ["decline · Saquon Barkley · PHI"],
  "Patrick Mahomes tears his ACL and misses next season": [
    "injury · Patrick Mahomes · KC",
  ],
  "Caleb Williams wins MVP in 2027 and 2028": [
    "award · Caleb Williams · CHI",
    "award · Caleb Williams · CHI",
  ],
};
for (const [text, want] of Object.entries(cases)) {
  const { list, misses, ask } = understand(d, text);
  assert.deepEqual(misses, [], text);
  assert.equal(ask, null, text);
  assert.deepEqual(list.map(code), want, text);
  assert.deepEqual(reviewIssues(d, list).filter(Boolean), [], text);
}
const one = (text) => parseCommands(d, text);
assert.deepEqual(
  one("Caleb Williams wins MVP in 2027 and 2028").map((e) => e.year),
  [2027, 2028],
);
// The price can sit on either side of the trade.
const swap = one(
  "Justin Herbert gets traded to the Giants for a first, a second and Malik Nabers",
)[0];
assert.equal(swap.picks.length, 2);
assert.equal(swap.other, id("Malik Nabers"));
// A star under contract moves in the offseason, on star money, unless told now.
const [deal] = one("Puka Nacua signs with the Raiders");
assert.equal(deal.year, 2027);
assert.equal(deal.week, 0);
assert(deal.pay > 15e6 && deal.length === 4 && deal.guarantee > 0);
assert.equal(one("Puka Nacua signs with the Raiders right now")[0].now, true);
const [priced] = one(
  "Raiders give Puka Nacua a 4 year 140 million dollar contract",
);
assert.equal(priced.pay * priced.length, 140e6);
assert.equal(
  one("Jeremiah Smith goes first overall to the Jets")[0].overall,
  1,
);
assert.equal(
  one("Raiders take Charlie Becker in the second round")[0].round,
  2,
);
// Wrong people and wrong clubs are named, never swapped for someone similar.
for (const [text, reason] of [
  ["Tom Brady comes out of retirement", /Tom Brady/],
  ["The Raiders draft Patrick Mahomes", /already in the NFL/],
  ["The Raiders draft Zeb Qwertyuiop", /draft classes/],
  ["The Raiders trade for Maxx Crosby", /already plays/],
  ["Kyle Shanahan signs with the Raiders", /Shanahan/],
  ["The Jets trade Joe Burrow", /plays for the Bengals/],
  ["The Eagles release Joe Burrow", /on the Bengals/],
  ["Charlie Becker wins MVP", /still in college/],
])
  assert.match(understand(d, text).misses[0]?.message || "", reason, text);
// A part that fails doesn't take the rest down with it.
const partial = understand(
  d,
  "Puka Nacua signs with the Raiders and the moon turns purple",
);
assert.deepEqual(partial.list.map(code), [nacua]);
assert.equal(partial.misses.length, 1);

// Play it: both players have to end up in Las Vegas, and a replay must match.
const edits = one(
  "Have Puka Nacua sign with the Raiders and the Raiders draft Charlie Becker, then Becker has 1,100 receiving yards",
);
assert.match(sentenceFor(d, edits[2]), /Charlie Becker: 1,100/);
const all = [
  ...edits,
  ...one("The Jets draft Jeremiah Smith and Drew Mestemaker"),
];
await record(d, { edits: all });
await record(d, { to: 22 });
await record(d, { action: "finish" });
const drafted = (name, x = d) =>
  Object.values(x.players).find((p) => p.name === name);
assert.equal(d.players[id("Puka Nacua")].t, "LV");
assert.equal(drafted("Charlie Becker").t, "LV");
assert.equal(drafted("Jeremiah Smith").t, "NYJ");
assert.equal(drafted("Drew Mestemaker").t, "NYJ");
await record(d, { to: 22 });
const line = totals(d.games.filter((g) => g.week <= 18))[
  drafted("Charlie Becker").id
];
assert.equal(line.yards, 1100);
const again = fresh();
await replay(again, structuredClone(d.universe));
const roster = (x) =>
  Object.values(x.players)
    .map((p) => [p.id, p.t, p.ovr].join())
    .sort();
assert.deepEqual(roster(again), roster(d));

// The optional AI only rewrites text. Bad replies are refused.
const reply =
  (body, ok = true) =>
  async (url, init) => {
    const sent = JSON.parse(init.body);
    assert.deepEqual(Object.keys(sent), ["text", "year", "week", "prospects"]);
    return { ok, json: async () => body };
  };
const e = fresh();
assert(request(e, "x").prospects.includes("Charlie Becker"));
assert.deepEqual(
  await rephrase(
    e,
    "get puka in silver and black",
    reply({ steps: ["Puka Nacua signs with the Raiders"] }),
    "https://example.test",
  ),
  ["Puka Nacua signs with the Raiders"],
);
for (const bad of [
  {},
  { steps: [] },
  { steps: [5] },
  { steps: ["a".repeat(200)] },
])
  await assert.rejects(rephrase(e, "x", reply(bad), "https://example.test"));
await assert.rejects(
  rephrase(e, "x", reply({}, false), "https://example.test"),
);
console.log("Plain-language commands, named draft picks and replay OK");
