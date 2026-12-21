import { reviewStaff, trackStaff } from "./coaching-growth.mjs";
import { modern, playByPlay } from "./stats.mjs";
import { activate } from "./control.mjs";
import { T, ABBRS, standings } from "./standings.mjs";
import { random, totals } from "./stats.mjs";
import { winner } from "./honors.mjs";
import { advance } from "./engine.mjs";
import { shuffle, nextSchedule } from "./schedule.mjs";
import {
  slots,
  starters,
  draft,
  undrafted,
  buildBoard,
  draftOrder,
} from "./draft.mjs";
import {
  indexPlayers,
  dollars,
  money,
  minimum,
  hit,
  yearOf,
  market,
  contract,
  accelerate,
  release,
  finances,
  initFinance,
  ensureRoom,
  teamPlayers,
  note,
  round,
} from "./finance.mjs";
import { retire, carousel, progress, depth } from "./careers.mjs";

export function initialize(d, assets) {
  if (d.league) return;
  const { deals, former, ...league } = assets;
  indexPlayers(d);
  d.baseWeek = d.week;
  d.year = 2026;
  for (const g of d.games) if (g.real && g.week <= 18) trackStaff(d, g);
  d.log = [];
  d.bank = structuredClone(former);
  d.tree = [];
  d.archive = [];
  d.comp = {};
  d.picks = {};
  d.boards = {};
  d.league = { ...league, attributes: {} };
  for (const p of Object.values(d.players))
    if (p.status === "ACT")
      d.league.attributes[p.pos] ??= Object.keys(p.attributes);
  for (const [y, n, gave, received, conditional] of league.moves) {
    if (!conditional && T[gave] && T[received]) {
      const key = [y, n, gave].join("-");
      if (!d.picks[key]) d.picks[key] = received;
    }
  }
  initFinance(d, assets);
}
function clearDeal(d, p) {
  const old = p.deal;
  const y = yearOf(d);
  const remaining = Object.entries(old?.rows || {})
    .filter(([yr]) => +yr >= y)
    .reduce((s, [yr, r]) => s + r[2], 0);
  if (remaining) d.clubs[p.t].dead[y] = (d.clubs[p.t].dead[y] || 0) + remaining;
  delete p.deal;
}
function sign(d, t, p, apy, years, kind, why) {
  const y = yearOf(d);
  const bonus =
    years > 1
      ? round(apy * years * (p.ovr > 84 ? 0.49 : 0.32))
      : kind.includes("tag")
        ? apy
        : 0;
  p.deal = contract(
    p,
    y,
    years,
    apy,
    kind,
    bonus,
    years === 3 && apy > d.cap * 0.06 ? 2 : 0,
  );
  p.t = t;
  p.status = "ACT";
  p.unsigned = 0;
  note(
    d,
    kind,
    t,
    p.name + " · " + years + " yr, " + money(years * apy) + " · " + why,
    p,
  );
}
function renew(d) {
  const { year: y } = d.off;
  const r = random(d.seed + "/renew/" + y);
  for (const t of ABBRS) {
    let list = teamPlayers(d, t).sort((a, b) => b.ovr - a.ovr);
    const expiring = [];
    for (const p of list) {
      if (p.status === "DEV" || p.deal?.end < y || !p.deal) {
        const bonus = Object.entries(p.deal?.rows || {})
          .filter(([yr]) => +yr >= y)
          .reduce((s, [yr, row]) => s + row[2], 0);
        // Negotiate before voiding when acceleration would crowd out a useful starter.
        if (
          p.status !== "DEV" &&
          bonus > d.cap * 0.034 &&
          p.ovr >= 68 &&
          p.age < 35
        ) {
          const old = p.deal.rows;
          const apy = market(p, d.cap, y);
          const ext = contract(
            p,
            y,
            2,
            apy,
            "Pre-void extension",
            round(apy * 0.65),
          );
          for (const [yr, row] of Object.entries(old))
            if (+yr >= y && row[2]) {
              const x = (ext.rows[yr] ??= [0, 0, 0, 0, 0]);
              x[2] += row[2];
              x[0] += row[2];
            }
          p.deal = ext;
          note(
            d,
            "Extension",
            t,
            p.name +
              " extended before void date to preserve " +
              money(bonus) +
              " in existing bonus proration.",
            p,
          );
          continue;
        }
        clearDeal(d, p);
        p.lastTeam = t;
        p.t = null;
        p.status = "FA";
        p.unsigned = 0;
        expiring.push(p);
      }
    }
    ensureRoom(d, t, d.cap * 0.095);
    let space = Math.min(
      finances(d, t).space - d.cap * 0.14,
      d.cap * 1.04 - list.reduce((s, p) => s + (p.t ? hit(p, y + 1) : 0), 0),
    );
    let tagged = false;
    for (const p of expiring) {
      if (p.ovr < 70) continue;
      const rate = market(p, d.cap, y);
      if (space < rate * 1.2) continue;
      const keep =
        r() <
        Math.min(
          0.9,
          0.29 + (p.ovr - 70) * 0.034 + (p.pos === "QB" ? 0.19 : 0),
        );
      if (keep) {
        const n = p.age >= 31 ? 2 : 3 + Number(p.ovr >= 83);
        sign(d, t, p, rate, n, "Re-signing", "kept a productive " + p.role);
      } else if (!tagged && p.ovr >= 84) {
        const tag = r() < 0.85 ? "Franchise tag" : "Transition tag";
        const top = Object.values(d.players)
          .filter((q) => q.pos === p.pos && q.deal)
          .map((q) => q.deal.apy)
          .sort((a, b) => b - a)
          .slice(0, tag === "Franchise tag" ? 5 : 10);
        const value = Math.max(
          round(top.reduce((s, x) => s + x, 0) / (top.length || 1)),
          round((p.lastPay || 0) * 1.2),
        );
        if (value > space) continue;
        sign(
          d,
          t,
          p,
          value,
          1,
          tag,
          "retained a pending free agent for one year",
        );
        tagged = true;
      } else continue;
      space -= Math.max(hit(p, y), p.deal.apy);
    }
    // Extend core players beyond the final year, retaining the existing ledger.
    for (const p of list.filter(
      (p) => p.t === t && p.deal.end === y && p.ovr >= 83 && p.age < 31,
    )) {
      if (r() > 0.6 || space < market(p, d.cap, y + 1)) continue;
      const value = market(p, d.cap, y + 1);
      space -= value;
      const ext = contract(p, y + 1, 3, value, "Extension", round(value * 1.3));
      for (const [yr, row] of Object.entries(ext.rows)) {
        const old = p.deal.rows[yr]?.[2] || 0;
        row[2] += old;
        row[0] += old;
        p.deal.rows[yr] = row;
      }
      p.deal.end = y + 3;
      p.deal.source = "Extended · simulated";
      note(
        d,
        "Extension",
        t,
        p.name +
          " extended three seasons at " +
          money(value) +
          " per year to secure a core starter.",
        p,
      );
    }
  }
}
function freeAgency(d) {
  const { year: y } = d.off,
    r = random(d.seed + "/market/" + y);
  const free = Object.values(d.players)
    .filter((p) => p.status === "FA" && p.ovr >= 60)
    .sort((a, b) => b.ovr - a.ovr);
  const teams = ABBRS.map((t) => ({
    t,
    space: Math.min(
      finances(d, t).space,
      d.cap * 1.07 - teamPlayers(d, t).reduce((s, p) => s + hit(p, y + 1), 0),
    ),
    list: teamPlayers(d, t),
    net: [],
  }));
  const byTeam = Object.fromEntries(teams.map((c) => [c.t, c]));
  for (const p of free) {
    const value = market(p, d.cap, y);
    const offers = [];
    for (const c of teams) {
      if (c.space < value + d.cap * 0.15 || c.t === p.lastTeam) continue;
      const group = c.list.filter((q) => q.pos === p.pos);
      if (group.length >= slots[p.pos] + 1) continue;
      const start =
        group.filter((q) => q.ovr >= p.ovr).length < starters[p.pos];
      const hole = group.length < slots[p.pos];
      if ((!hole && !start) || (!start && value > d.cap * 0.018)) continue;
      const bid = Math.max(
        minimum(y, p.experience),
        round(
          value *
            (0.9 + r() * 0.23) *
            (playByPlay(d) ? 1 - Math.min(0.12, (p.priorOut || 0) * 0.007) : 1),
        ),
      );
      const odds = d.priorWins[c.t] / 17;
      const rebuilding = odds < 0.4,
        contender = odds >= 0.59;
      if (
        modern(d) &&
        (bid > c.space - d.cap * 0.15 ||
          (rebuilding && p.age >= 32 && bid > d.cap * 0.035))
      )
        continue;
      offers.push({
        c,
        bid,
        start,
        score:
          (modern(d)
            ? rebuilding && p.age <= 25
              ? 0.09
              : contender && start && p.ovr >= 78
                ? 0.07
                : 0
            : 0) +
          bid / value +
          Number(start) * 0.21 +
          odds * (p.age > 29 ? 0.33 : 0.1) +
          r() * 0.13,
      });
    }
    const offer = offers.sort((a, b) => b.score - a.score)[0];
    if (!offer) continue;
    const { c, bid, start } = offer;
    sign(
      d,
      c.t,
      p,
      bid,
      p.ovr >= 75 && p.age < 31 ? 3 : 1,
      "Signing",
      (start
        ? "opportunity to start at " + p.role
        : "added depth at " + p.role) +
        (modern(d)
          ? (d.priorWins[c.t] <= 6 && p.age <= 25
              ? " during the rebuild"
              : d.priorWins[c.t] >= 10 && start
                ? " for a playoff push"
                : "") +
            " · " +
            offers.length +
            (offers.length === 1 ? " offer" : " competing offers")
          : ""),
    );
    c.space -= Math.max(hit(p, y), p.deal.apy);
    c.list.push(p);
    if (bid > d.cap * 0.014 && byTeam[p.lastTeam]) {
      c.net.push(-bid);
      byTeam[p.lastTeam].net.push(bid);
    }
  }
  // One-year lag, qualifying gains cancel losses. Public APY proxy for the undisclosed CFA formula.
  const awards = [];
  for (const c of teams) {
    const gains = c.net.filter((v) => v < 0).length;
    const losses = c.net
      .filter((v) => v > 0)
      .sort((a, b) => b - a)
      .slice(gains, gains + 4);
    for (const value of losses)
      awards.push({
        t: c.t,
        value,
        round:
          value > d.cap * 0.06
            ? 3
            : value > d.cap * 0.045
              ? 4
              : value > d.cap * 0.032
                ? 5
                : value > d.cap * 0.022
                  ? 6
                  : 7,
      });
  }
  d.comp[y + 1] = awards.sort((a, b) => b.value - a.value).slice(0, 32);
}
function camp(d) {
  const y = yearOf(d);
  const free = Object.values(d.players)
    .filter((p) => p.status === "FA")
    .sort((a, b) => b.ovr - a.ovr);
  const active = {},
    surplus = [];
  for (const t of ABBRS) {
    const cost = (p) =>
      (p.deal?.rows[y]?.[2] || 0) + (p.deal?.rows[y]?.[3] || 0);
    const keep = (p) =>
      (p.startThrough >= y || p.keepThrough >= y ? 100 : 0) +
      p.ovr +
      (p.potential || 0) * 0.08 +
      Math.min(13, (cost(p) / dollars) * 1.7);
    const list = teamPlayers(d, t).sort((a, b) => keep(b) - keep(a));
    active[t] = [];
    for (const [pos, n] of Object.entries(slots)) {
      const group = list.filter((p) => p.pos === pos);
      active[t].push(...group.slice(0, n));
      surplus.push(...group.slice(n));
    }
  }
  for (const p of surplus) {
    release(d, p, "camp cut", true);
    free.push(p);
  }
  free.sort((a, b) => b.ovr - a.ovr);
  for (const t of ABBRS) {
    for (const [pos, n] of Object.entries(slots)) {
      const gap = n - active[t].filter((p) => p.pos === pos).length;
      for (let i = 0; i < gap; i++) {
        const idx = free.findIndex((p) => p.pos === pos);
        if (idx < 0) throw Error("Insufficient " + pos + " depth in " + y);
        const [p] = free.splice(idx, 1);
        sign(
          d,
          t,
          p,
          minimum(y, p.experience),
          1,
          "Claim",
          "filled the final roster opening at " + p.role,
        );
        active[t].push(p);
      }
    }
    for (const p of active[t]) p.status = "ACT";
    depth(d, t, active[t]);
  }
  // Prioritize younger developmental players. Practice-squad cap hits count in season.
  for (let n = 0; n < 16; n++)
    for (const t of ABBRS) {
      const idx = free.findIndex(
        (p) => (n >= 10 || p.experience <= 2) && p.age <= 32,
      );
      if (idx < 0) continue;
      const [p] = free.splice(idx, 1);
      p.t = t;
      p.status = "DEV";
      p.deal = contract(p, y, 1, minimum(y, p.experience), "Practice squad");
    }
}
function startYear(d) {
  const y = d.off.year;
  const games = nextSchedule(d, d.league.reference);
  d.drafts ??= {};
  d.drafts[y] = d.off.order;
  d.year = y;
  delete d.seasonStaff;
  d.games = games;
  d.week = 0;
  d.current = 0;
  d.reports = {};
  d.staffDate = "Simulated " + y;
  for (const key of ["off", "pro", "ap", "awards"]) delete d[key];
  for (const t of ABBRS) {
    d.rosterWeeks[t] = 1;
    ensureRoom(d, t, 0);
  }
}
export const stages = [
  "Coaching carousel",
  "Retirements",
  "Contracts & tags",
  "Free agency",
  "Draft",
  "UDFA",
  "Training camp",
];
export function offseason(d, opts = {}) {
  indexPlayers(d);
  if (d.current !== 22) throw Error("Complete the Super Bowl first.");
  if (!d.off) {
    reviewStaff(d);
    const { S } = standings(d.games),
      year = d.year + 1;
    for (const t of ABBRS) {
      d.priorWins[t] = S[t].rec.w;
      if (playByPlay(d)) {
        let attempts = 0,
          runs = 0;
        for (const game of d.games) {
          const line = game.box?.[t]?.total;
          if (line && game.week <= 18) {
            attempts += line.att || 0;
            runs += line.rush || 0;
          }
        }
        d.clubs[t].passing = (attempts + 110) / (attempts + runs + 200);
      }
      d.clubs[t].roll = d.year === 2026 ? 0 : Math.max(0, finances(d, t).space);
    }
    for (const p of Object.values(d.players)) p.lastPay = hit(p, d.year);
    const growth = 0.045 + random(d.seed + "/cap/" + year)() * 0.055;
    d.cap = round((d.cap * (1 + growth)) / 100000) * 100000;
    d.off = { year, phase: stages[0], board: buildBoard(d, d.league, year) };
  }
  if (!d.off.started) {
    activate(d, d.off.year, 0);
    d.off.started = true;
  }
  const o = d.off;
  const i = stages.indexOf(o.phase);
  if (i === 0) carousel(d);
  if (i === 1) {
    retire(d);
    progress(d);
  }
  if (i === 2) renew(d);
  if (i === 3) {
    freeAgency(d);
    o.order = draftOrder(d);
  }
  if (i === 4) {
    draft(d, opts.limit, opts.player);
    return;
  }
  if (i === 5) undrafted(d);
  if (i === 6) {
    camp(d);
    startYear(d);
    return;
  }
  o.phase = stages[i + 1];
}
export async function archive(d) {
  if (d.archive.at(-1)?.year === d.year) return;
  const { S } = standings(d.games);
  const game = d.games.at(-1);
  // A future record lock must beat the high-water mark in this timeline.
  d.seasonHighs ??= {};
  for (const line of Object.values(totals(d.games.filter((g) => g.week <= 18))))
    for (const key of ["pass", "ry", "yards", "sack"])
      d.seasonHighs[key] = Math.max(d.seasonHighs[key] || 0, line[key] || 0);
  const snapshot = {
    year: d.year,
    players: Object.fromEntries(
      Object.entries(d.players).filter(
        ([, p]) => p.t || p.lastTeam || p.lastTeam === p.t || d.locks?.length,
      ),
    ),
    games: d.games,
    awards: d.awards,
    pro: d.pro,
    ap: d.ap,
    staff: d.staff,
    reports: d.reports,
  };
  const stream = new Blob([JSON.stringify(snapshot)])
    .stream()
    .pipeThrough(new CompressionStream("gzip"));
  const bytes = await new Response(stream).arrayBuffer();
  d.archive.push({
    year: d.year,
    champion: winner(game),
    mvp: d.awards.MVP[0].id,
    bytes,
    cap: d.cap,
    records: ABBRS.map((t) => S[t].rec.w),
  });
}
export async function simulateYears(d, n, progress = () => {}) {
  if (!Number.isInteger(n) || n < 1 || n > 50)
    throw Error("Choose 1–50 seasons per jump.");
  for (let i = 0; i < n; i++) {
    if (d.current < 22) advance(d, 22, (w) => progress(d.year, w, i));
    await archive(d);
    do {
      progress(d.year + 1, 0, i, d.off?.phase || stages[0]);
      offseason(d);
    } while (d.off);
    advance(d, 22, (w) => progress(d.year, w, i));
    await archive(d);
  }
  return d;
}
