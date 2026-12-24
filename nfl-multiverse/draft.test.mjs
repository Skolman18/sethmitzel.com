// The real 2027 class: who is in it, how clubs pick, and mock drafts.
import assert from "node:assert/strict";
import { buildBoard, draft, draftOrder, scouted } from "./draft.mjs";
import {
  available,
  canMock,
  finishMock,
  onClock,
  pickMock,
  report,
  startMock,
} from "./mock.mjs";
import { initialize } from "./offseason.mjs";
import { createUniverse, record, replay } from "./timeline.mjs";
import season from "./season.json" with { type: "json" };
import league from "./league.json" with { type: "json" };
import prospects from "./prospects.json" with { type: "json" };

const base = structuredClone(season);
initialize(base, { ...league, prospects });
base.current = base.week;
base.seed = "draft";
const make = (list = prospects) => {
  const d = structuredClone(base);
  d.league.prospects = list;
  return createUniverse(d, "Draft");
};
const d = make(),
  board = buildBoard(d, d.league, 2027);
assert(scouted(d.league));
// The board follows the published order, whatever the seed.
const ranked = prospects.filter((p) => p[8]).sort((a, b) => a[8] - b[8]);
assert(ranked.length > 480);
const ids = new Set(Object.keys(d.players));
assert.deepEqual(
  board.slice(0, 200).map((p) => p.id),
  ranked
    .map((p) => "cfb-" + p[0])
    .filter((id) => !ids.has(id))
    .slice(0, 200),
);
assert.equal(new Set(board.map((p) => p.id)).size, board.length);
for (const [name, college] of [
  ["Jeremiah Smith", "Ohio State"],
  ["Drew Mestemaker", "Oklahoma State"],
  ["Charlie Becker", "Indiana"],
]) {
  const row = prospects.find((p) => p[1] === name && p[2] === college);
  // Anyone can still announce a return, so follow the data.
  if (row[8])
    assert(
      board.find((p) => p.name === name && p.college === college).rank <= 60,
    );
}
// Players staying in school move to 2028.
const back = prospects.filter((p) => p[9] === "Returning");
const next = buildBoard(d, d.league, 2028);
for (const p of back) {
  assert(!board.some((x) => x.id === "cfb-" + p[0]), p[1]);
  assert(
    next.some((x) => x.id === "cfb-" + p[0]),
    p[1],
  );
}

// Traded picks: every pick has one owner, and the Jets get the earlier of two.
const order = draftOrder(d, 2027);
assert.equal(order.length, 224);
const first = Object.fromEntries(
  order.filter((s) => s.round === 1).map((s) => [s.via, s]),
);
assert.equal(first.LA.t, "CLE");
assert.equal(first.CHI.t, "TEN");
const pair = [first.DAL, first.GB].sort((a, b) => a.pick - b.pick);
assert.deepEqual(
  pair.map((s) => s.t),
  ["NYJ", "DAL"],
);

// Mock drafts leave the universe alone and stop at your picks.
const before = JSON.stringify([
  Object.keys(d.players).length,
  d.picks,
  d.log.length,
  d.off,
]);
const early = [];
for (let seed = 0; seed < 12; seed++) {
  const m = startMock(d, { team: "NYJ", rounds: 3, seed });
  while (onClock(m)) {
    assert.equal(onClock(m).t, "NYJ");
    const best = available(m)[0];
    pickMock(m, best.id);
    assert.equal(m.players[best.id].t, "NYJ");
  }
  assert.throws(() => pickMock(m), /finished/);
  const picks = m.off.order;
  assert(picks.every((s) => s.id && s.round <= 3));
  assert.equal(new Set(picks.map((s) => s.id)).size, picks.length);
  assert.equal(
    report(m).mine.length,
    order.filter((s) => s.t === "NYJ" && s.round <= 3).length,
  );
  const rank = Object.fromEntries(m.off.board.map((x) => [x.id, x.rank]));
  for (const s of picks.slice(0, 32)) early.push(rank[s.id] - s.pick);
}
assert(Math.max(...early) <= 45, "first-round reach " + Math.max(...early));
assert.equal(
  JSON.stringify([Object.keys(d.players).length, d.picks, d.log.length, d.off]),
  before,
);
const watch = startMock(d, { team: "", rounds: 1, seed: 1 });
assert.equal(onClock(watch), undefined);
const rest = startMock(d, { team: "MIA", rounds: 7, seed: 2 });
finishMock(rest);
assert.equal(rest.off.order.filter((s) => s.id).length, 224);

// The real draft: skip ahead to a club, then take a named player.
await record(d, { to: 22 });
for (let i = 0; i < 4; i++) await record(d, { action: "step" });
assert.equal(d.off.phase, "Draft");
assert(canMock(d));
await record(d, { action: "pick", count: 3 });
assert.equal(d.off.order.filter((s) => s.id).length, 3);
assert(!canMock(d));
const choice = d.off.board.find((p) => !d.players[p.id]);
await record(d, { action: "pick", player: choice.id });
assert.equal(d.off.order[3].id, choice.id);
await record(d, { action: "finish" });
const again = await replay(structuredClone(base), structuredClone(d.universe));
assert.deepEqual(again.drafts, d.drafts);

// A timeline saved before the rankings can switch to them at any point.
const old = make(
  prospects.filter((p) => !p[0].startsWith("x-")).map((p) => p.slice(0, 8)),
);
assert(!scouted(old.league));
const real = ranked
  .filter((p) => !p[0].startsWith("x-"))
  .map((p) => "cfb-" + p[0]);
await record(old, { board: real, ranked: true });
assert.deepEqual(
  buildBoard(old, old.league, 2027)
    .slice(0, 50)
    .map((p) => p.id),
  real.filter((id) => !ids.has(id)).slice(0, 50),
);
const adopted = startMock(old, { team: "", rounds: 1, seed: 3 });
const place = Object.fromEntries(adopted.off.board.map((x) => [x.id, x.rank]));
assert(adopted.off.order.every((s) => place[s.id] - s.pick <= 45));
assert(adopted.off.order.slice(0, 3).every((s) => place[s.id] <= 15));
console.log("Real class, pick trades, mock drafts and draft room passed");
