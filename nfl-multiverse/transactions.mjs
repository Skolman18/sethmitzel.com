import { modern } from "./stats.mjs";
import { standings, ABBRS } from "./standings.mjs";
import { random } from "./stats.mjs";
import {
  coveredSalary,
  yearOf,
  hit,
  finances,
  accelerate,
  note,
  money,
} from "./finance.mjs";
import { shuffle } from "./schedule.mjs";

// A contender can take on the remainder of a veteran's expiring salary.
// Include a reserve at the same position in return to keep both rosters whole.
export function tradeWindow(d, w, clubs) {
  if (!d.year || d.year < 2027 || w < 6 || w > 9) return;
  const r = random(d.seed + "/deadline/" + d.year + "/" + w),
    year = yearOf(d);
  const { S } = standings(d.games);
  const sellers = shuffle(
    ABBRS.filter((t) => S[t].pct <= 0.36),
    r,
  );
  const buyers = shuffle(
    ABBRS.filter((t) => S[t].pct >= 0.6),
    r,
  );
  const eligible = (p) =>
    p.status === "ACT" &&
    (!modern(d) ||
      (!(p.keepThrough >= year) &&
        !(p.startThrough >= year) &&
        !d.locks?.some((e) => e.id === p.id && !e.done && e.year >= year))) &&
    !p.weeks &&
    p.moved !== year &&
    p.deal?.end === year &&
    coveredSalary(p.deal.rows[year]) &&
    !["QB", "K", "P", "LS"].includes(p.pos);
  for (const a of sellers) {
    if (!buyers.length || r() > 0.56) continue;
    const veteran = clubs[a].roster
      .filter((p) => eligible(p) && p.age >= 26 && p.ovr >= 76)
      .sort((x, y) => y.ovr - x.ovr)[0];
    if (!veteran) continue;
    // Rank suitors by actual starter upgrade, injury cover and playoff position.
    // Stable ties retain the deterministic shuffle from above.
    function fit(t) {
      const group = clubs[t].roster.filter(
        (p) => p.pos === veteran.pos && p.rank === 1,
      );
      return (
        S[t].pct * 4 +
        Math.max(
          0,
          ...group.map((p) => veteran.ovr - p.ovr + Math.min(10, p.weeks || 0)),
        )
      );
    }
    const market = modern(d)
      ? buyers.slice().sort((a, b) => fit(b) - fit(a))
      : buyers;
    for (const b of market) {
      const backup = clubs[b].roster
        .filter(
          (p) =>
            eligible(p) &&
            p.pos === veteran.pos &&
            p.rank > 1 &&
            p.ovr < veteran.ovr - 4,
        )
        .sort((x, y) => x.ovr - y.ovr)[0];
      if (!backup) continue;
      const starters = clubs[b].roster.filter(
        (p) => p.rank === 1 && p.pos === veteran.pos,
      );
      if (!starters.some((p) => p.weeks || p.ovr < veteran.ovr - 2)) continue;
      const cost = (p) => Math.round((p.deal.rows[year][1] * (19 - w)) / 18);
      const diff = cost(veteran) - cost(backup);
      const round = Math.max(
        2,
        Math.min(
          7,
          6 -
            Math.floor((veteran.ovr - 76) / 4) +
            Number(veteran.age >= 31) +
            Number(diff > d.cap * 0.04),
        ),
      );
      const key = [year + 1, round, b].join("-");
      if (
        d.picks[key] ||
        d.locks?.some(
          (e) =>
            e.picks?.includes(key) ||
            (e.kind === "draft" &&
              e.year === year + 1 &&
              e.t === b &&
              e.round === round),
        ) ||
        finances(d, b).space < diff ||
        finances(d, a).space < -diff
      )
        continue;
      for (const [p, from, to, rank] of [
        [veteran, a, b, 1],
        [backup, b, a, 2],
      ]) {
        const annual = p.deal.rows[year],
          paid = hit(p, year) - cost(p) - annual[2];
        if (paid < 0) throw Error("Invalid remaining salary");
        d.clubs[from].dead[year] = (d.clubs[from].dead[year] || 0) + paid;
        accelerate(d, p, from, { trade: true, june: true });
        const balance = cost(p);
        p.deal.rows[year] = [
          balance,
          balance,
          0,
          Math.min(annual[3], balance),
          balance,
        ];
        p.t = to;
        p.rank = rank;
        p.moved = year;
        clubs[from].roster = clubs[from].roster.filter((q) => q !== p);
        clubs[to].roster.push(p);
      }
      d.picks[key] = a;
      note(
        d,
        "Trade",
        b,
        "Acquired " +
          veteran.name +
          " from " +
          a +
          " to strengthen " +
          veteran.pos +
          (modern(d)
            ? (starters.some((p) => p.weeks)
                ? " while a starter recovers"
                : " with a " + veteran.ovr + " OVR veteran") +
              " for a round " +
              round +
              " pick and " +
              backup.name +
              ". Net salary "
            : " for a playoff run. Net salary ") +
          money(diff) +
          ".",
        veteran,
      );
      note(
        d,
        "Trade",
        a,
        "Moved an expiring contract for " +
          backup.name +
          " and a " +
          (year + 1) +
          " round " +
          round +
          " pick from " +
          b +
          ".",
        backup,
      );
      // Keep the same ordering as a fresh worker resumed mid-season.
      const order = new Map(Object.keys(d.players).map((id, i) => [id, i]));
      for (const t of [a, b])
        clubs[t].roster.sort((p, q) => order.get(p.id) - order.get(q.id));
      buyers.splice(buyers.indexOf(b), 1);
      break;
    }
  }
}
