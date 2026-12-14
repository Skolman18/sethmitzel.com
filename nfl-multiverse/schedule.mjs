import { T, ABBRS, standings } from "./standings.mjs";
import { random } from "./stats.mjs";

const division = (t) => T[t].dv;
const key = (a, b) => [a, b].sort().join("/");
export function shuffle(input, r) {
  const list = input.slice();
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}
// Predictor place slots generalized to the three- and four-year rotation.
// Reverse venues from the preceding full divisional matchup. The extra
// interconference game alternates its host conference every season.
export function nextSchedule(d, reference) {
  const { div } = standings(d.games),
    year = d.year + 1,
    r = random(d.seed + "/calendar/" + year);
  const divisions = Object.keys(div);
  const rounds = [],
    place = [],
    hosts = {};
  for (const cycle of [3, 4]) {
    const offset = year - 2027,
      rows = reference[2027 - cycle + (offset % cycle)];
    const flip = Math.floor(offset / cycle) % 2 === 0;
    const pairs = {};
    for (const [a, b] of rows) {
      if (
        division(a) === division(b) ||
        (cycle === 3) !== (T[a].conf === T[b].conf)
      )
        continue;
      (pairs[key(division(a), division(b))] ??= []).push([a, b]);
    }
    let full = [],
      extra = [];
    for (const [k, list] of Object.entries(pairs)) {
      const [x, y] = k.split("/");
      if (list.length === 16) {
        full.push([x, y, shuffle([0, 1, 2, 3], r)]);
        for (const [a, b] of list) hosts[key(a, b)] = flip ? a : b;
      } else {
        const [a, b] = list[0];
        const home =
          cycle === 3
            ? flip
              ? division(a)
              : division(b)
            : [x, y].find((e) => e.startsWith(year % 2 ? "AFC" : "NFC"));
        extra.push([x, y, home]);
      }
    }
    for (let i = 0; i < 4; i++)
      rounds.push(
        full.flatMap(([x, y, shifts]) =>
          div[x].map((a, j) => {
            const b = div[y][(j + shifts[i]) % 4];
            return hosts[key(a, b)] === a ? [b, a] : [a, b];
          }),
        ),
      );
    if (cycle === 3) place.push(...extra);
    else
      rounds.push(
        extra.flatMap(([x, y, h]) =>
          div[x].map((a, i) => (h === x ? [div[y][i], a] : [a, div[y][i]])),
        ),
      );
  }
  // Two same-place pairings per division form even cycles.
  for (let i = 0; i < 2; i++) {
    const used = new Set(),
      round = [];
    for (const [x, y, h] of place.slice()) {
      if (used.has(x) || used.has(y)) continue;
      used.add(x);
      used.add(y);
      place.splice(
        place.findIndex((pair) => pair[0] === x && pair[1] === y),
        1,
      );
      div[x].forEach((a, j) =>
        round.push(h === x ? [div[y][j], a] : [a, div[y][j]]),
      );
    }
    if (round.length !== 16) throw Error("Incomplete same-place round");
    rounds.push(round);
  }
  // Six divisional matchups and one bye per team, with the return
  // legs in the second half. Bye slots fall in weeks 5 through 14.
  const solo = [2, 5, 8, 10, 12, 14, 18],
    weeks = shuffle(rounds, r);
  const calendar = Array.from({ length: 18 }, (_, i) =>
    solo.includes(i + 1) ? [] : weeks.pop(),
  );
  const match = [
    [
      [0, 1],
      [2, 3],
    ],
    [
      [0, 2],
      [1, 3],
    ],
    [
      [0, 3],
      [1, 2],
    ],
  ];
  shuffle(divisions, r).forEach((x, i) => {
    const bye = solo[1 + (i % 5)];
    const slots = solo.filter((w) => w !== bye);
    shuffle(match, r).forEach((pairs, j) => {
      for (const [a, b] of pairs) {
        const fixture = shuffle([div[x][a], div[x][b]], r);
        calendar[slots[j] - 1].push(fixture);
        calendar[slots[j + 3] - 1].push(fixture.slice().reverse());
      }
    });
  });
  const games = calendar.flatMap((round, i) =>
    round.map(([away, home]) => ({
      week: i + 1,
      away,
      home,
      id: year + "_" + String(i + 1).padStart(2, "0") + "_" + away + "_" + home,
    })),
  );
  if (
    games.length !== 272 ||
    calendar.some((a) => new Set(a.flat()).size !== 2 * a.length) ||
    ABBRS.some(
      (t) =>
        games.filter((g) => g.home === t).length !==
        8 + Number(T[t].conf === (year % 2 ? "AFC" : "NFC")),
    )
  )
    throw Error("Invalid schedule for " + year);
  return games;
}
