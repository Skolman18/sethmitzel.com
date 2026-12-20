import assert from "node:assert/strict";
import profiles from "./coach-profiles.mjs";
import { hireStaff } from "./hiring.mjs";
import { staff } from "./control.mjs";
import { ABBRS } from "./standings.mjs";
import data from "./season.json" with { type: "json" };
import league from "./league.json" with { type: "json" };
import prospects from "./prospects.json" with { type: "json" };
import { advance } from "./engine.mjs";
const frozen = {
  ...structuredClone(data),
  seed: "coach-test",
  current: data.week,
};
advance(frozen, 22);
const make = (seed) => ({
  year: 2026,
  seed,
  off: { year: 2027, phase: "Coaching carousel" },
  log: [],
  bank: structuredClone(league.former),
  league: { collegeStaff: league.collegeStaff },
  staff: structuredClone(data.staff),
  games: frozen.games,
  tree: [],
});
const positions = ["HC", "OC", "DC", "STC"];
const counts = {},
  hcs = [],
  all = [];
function test(d) {
  const before = new Map(
    Object.entries(d.staff).flatMap(([t, list]) =>
      list.map(([n, , k]) => [n, t + " " + k]),
    ),
  );
  hireStaff(d);
  const jobs = Object.values(d.staff).flat();
  assert.equal(
    new Set(jobs.map((c) => c[0])).size,
    jobs.length,
    "duplicate active coaches",
  );
  for (const t of ABBRS)
    for (const k of positions)
      assert.equal(d.staff[t].filter((c) => c[2] === k).length, 1, t + " " + k);
  const moves = d.coaching.moves.filter((x) => x.year === d.off.year);
  const heads = moves.filter((x) => x.k === "HC");
  for (const m of moves) {
    assert(!/^(Interim |Development coach )/.test(m.n), m.n);
    if (m.k === "HC")
      assert(["OC", "DC", "STC", "collegeHC", "formerHC"].includes(m.origin));
    if (m.k === "HC" && m.origin === "collegeHC") {
      assert(
        league.collegeStaff.some(
          ([school, rows]) =>
            school + " HC" === m.source &&
            rows.some(([n, , k]) => m.n === n && k === "HC"),
        ),
      );
      assert(profiles[m.n][1] >= 3 && profiles[m.n][7] >= 3);
    } else if (m.k === "HC" && m.origin !== "formerHC") {
      assert.equal(before.get(m.n), m.source);
      assert.match(m.source, / (OC|DC|STC)$/);
    }
    assert(!d.bank.some((row) => row[0] === m.n));
    counts[m.k + " " + m.origin] = (counts[m.k + " " + m.origin] || 0) + 1;
  }
  hcs.push(heads.length);
  all.push(...heads);
}
const a = make("a"),
  b = make("a");
hireStaff(a);
hireStaff(b);
assert.deepEqual(a.staff, b.staff);
console.table(a.coaching.moves.filter((m) => m.k === "HC"));
const manual = make("manual");
staff(manual, { kind: "fire", t: "MIN", role: "HC" });
assert(manual.staff.MIN[0][1].startsWith("Interim "));
hireStaff(manual);
assert(manual.staff.MIN.some((c) => c[2] === "HC" && c[1] === "Head Coach"));
const locked = make("forced");
staff(locked, {
  kind: "coach",
  t: "MIN",
  role: "HC",
  coach: "My handpicked coach",
});
locked.locks = [
  {
    kind: "coach",
    t: "MIN",
    role: "HC",
    year: 2027,
    done: true,
    coach: "My handpicked coach",
  },
];
hireStaff(locked);
assert(
  locked.staff.MIN.some((c) => c[2] === "HC" && c[0] === "My handpicked coach"),
);
for (let i = 0; i < 40; i++) test(make(i));
console.log(counts, all.length / hcs.length);
function roll(d) {
  // Rotate the same completed schedule through franchises to vary the hot seats.
  const byTeam = Object.fromEntries(
    ABBRS.map((t, i) => [t, ABBRS[(i + 7) % 32]]),
  );
  d.games = d.games.map((g) => ({
    ...g,
    home: byTeam[g.home],
    away: byTeam[g.away],
    box: { [byTeam[g.home]]: g.box[g.home], [byTeam[g.away]]: g.box[g.away] },
  }));
  d.year++;
  d.off.year++;
}
for (let i = 0; i < 5; i++) {
  const d = make("career" + i);
  for (let y = 0; y < 50; y++) {
    test(d);
    roll(d);
  }
}
console.log("Total", counts, all.length / hcs.length);
assert(all.length / hcs.length >= 5 && all.length / hcs.length <= 10);
assert((counts["HC OC"] + counts["HC DC"]) / all.length > 0.6);
assert((counts["HC collegeHC"] || 0) / all.length < 0.06);

// Continue a pre-upgrade timeline, then reconstruct it from the stored commands.
const { initialize } = await import("./offseason.mjs");
const { createUniverse, record, replay } = await import("./timeline.mjs");
const base = structuredClone(data);
base.current = base.week;
base.seed = "existing-timeline";
initialize(base, { ...league, prospects });
const existing = createUniverse(structuredClone(base), "Returning user");
existing.universe.model = 8;
await record(existing, { to: 22 });
delete existing.universe.commands[0].hiringVersion;
await record(existing, { action: "step" });
assert(existing.coaching.moves.length);
const restored = await replay(structuredClone(base), existing.universe);
assert.deepEqual(restored.staff, existing.staff);
assert.deepEqual(restored.coaching, existing.coaching);
console.log("Existing universe and replay match.");
