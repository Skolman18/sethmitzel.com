import { random } from "./stats.mjs";
import { hallRules as rules, mvps } from "./history-rules.mjs";
export const eligible = (last, role = "Player") => last + rules.wait[role] + 1;

// Scores are a simulation heuristic, not actual Hall probabilities. Loud
// peaks count, but one huge season can't replace sustained recognition.
export function resume(x) {
  const score =
    x.ap * 10 +
    x.pb * 4 +
    x.rings * 4 +
    x.mvp * 17 +
    x.awards * 5 +
    Math.min(16, x.years) +
    Math.min(24, x.peak * 9 + x.production * 1.4);
  return Math.round(score);
}
export function initialBallot(h) {
  const players = {},
    coaches = {};
  for (const [id, [name, last, ap, pb, av, pos]] of Object.entries(
    h.candidates,
  )) {
    const mvp = mvps.filter((m) => m.includes(name)).length;
    players[id] = {
      id,
      name,
      pos,
      last,
      score: ap * 10 + pb * 4 + mvp * 17 + Math.min(30, Math.round(av * 0.25)),
      role: "Player",
    };
  }
  for (const [year, clubs] of Object.entries(h.teams))
    addCoaches(coaches, clubs, +year);
  return { players, coaches, classes: [], elected: {} };
}
export function addCoaches(coaches, clubs, year) {
  for (const { coach, w, title } of Object.values(clubs)) {
    for (const name of coach) {
      const item = (coaches[name] ??= {
        id: "hc/" + name,
        name,
        role: "Coach",
        score: 0,
      });
      item.last = year;
      item.score += (w / coach.length) * 0.36 + (title ? 24 : 0);
    }
  }
}
// No senior-player category. The single coach and contributor finalist join
// the player slate. Model committee votes using an independent seed stream.
const contributors = [
  "Robert Kraft",
  "Art Modell",
  "Ralph Hay",
  "Bucko Kilroy",
  "Eddie Kotal",
  "Bob Harlan",
  "Seymour Siwoff",
  "Pat Summerall",
  "Don Ohlmeyer",
  "Howard Cosell",
  "John McVay",
  "Roone Arledge",
  "Jerry Markbreit",
];
export function elect(pool, year, seed, active, staff) {
  const candidates = Object.values(pool.players).filter(
    (c) => !active.has(c.id),
  );
  candidates.push(
    ...Object.values(pool.coaches).filter(
      (c) =>
        !staff.has(c.name) &&
        ![
          "Tony Dungy",
          "Bill Cowher",
          "Jimmy Johnson",
          "Dick Vermeil",
        ].includes(c.name),
    ),
  );
  contributors.forEach((name, i) =>
    candidates.push({
      name,
      role: "Contributor",
      id: "con/" + name,
      score: 72 - i,
      last: 0,
    }),
  );
  const eligiblePool = candidates.filter(
    (c) => !pool.elected[c.id] && eligible(c.last, c.role) <= year,
  );
  const rng = random(seed + "/hall/" + year);
  const slate = [];
  for (const [role, count] of [
    ["Player", rules.players],
    ["Coach", rules.coaches],
    ["Contributor", rules.contributors],
  ]) {
    const group = eligiblePool
      .filter((c) => c.role === role)
      .map((c) => {
        const first = eligible(c.last, c.role);
        return {
          ...c,
          score: Math.round(c.score),
          first,
          weight: c.score + Math.min(10, (year - first) * 1.5) + rng() * 19,
        };
      })
      .sort((a, b) => b.weight - a.weight);
    slate.push(...group.slice(0, count));
  }
  slate.sort((a, b) => b.weight - a.weight);
  const size = Math.min(
    slate.length,
    Math.max(
      rules.minimum,
      Math.min(
        rules.maximum,
        Math.floor(3 + rng() * 4) +
          (slate.filter((c) => c.weight > 106).length > 2 ? 1 : 0),
      ),
    ),
  );
  slate.forEach((c, i) => {
    c.votes =
      i < size
        ? Math.min(
            100,
            rules.approval + 2 * Math.floor((size - i) * 1.3 + rng() * 3),
          )
        : Math.max(
            20,
            rules.approval - 2 - 2 * (i - size) - Math.floor(rng() * 6) * 2,
          );
    c.in = c.votes >= rules.approval;
    if (c.in) pool.elected[c.id] = year;
  });
  pool.classes.push({ year, slate });
}
