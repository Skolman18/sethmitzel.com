import { nfl, categories, mvps, hallRules } from "./history-rules.mjs";
import { initialBallot, addCoaches, elect, resume, eligible } from "./hall.mjs";
import { ABBRS, standings } from "./standings.mjs";
import { winner } from "./honors.mjs";

export async function inflate(bytes) {
  const bin = new Uint8Array(bytes);
  if (bin[0] !== 31) return JSON.parse(new TextDecoder().decode(bin));
  return new Response(
    new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip")),
  ).json();
}
export function sum(a, b) {
  for (const [k, v] of Object.entries(b))
    if (typeof v === "number") a[k] = (a[k] || 0) + v;
  return a;
}
function badges(d) {
  const out = {};
  const add = (id, title) => {
    if (id) (out[id] ??= []).push(title);
  };
  for (const [title, list] of Object.entries(d.awards || {}))
    add(list[0].id, title);
  for (const rows of Object.values(d.pro || {}))
    for (const r of rows)
      r.picks.forEach((p, i) => {
        if (i < r.n || p.replaces)
          add(p.id, i < r.n ? "Pro Bowl" : "Pro Bowl (replacement)");
      });
  for (const r of d.ap || [])
    r.picks.forEach((p, i) => {
      if (i < 3 * r.n)
        add(
          p.id,
          ["First", "Second", "Third"][Math.floor(i / r.n)] + " Team All-Pro",
        );
    });
  return out;
}
const keys = Object.keys(categories);
export function startIndex(h, seed) {
  const records = structuredClone(h.records);
  records.NFL = {};
  for (const [mode, fields] of Object.entries(nfl)) {
    records.NFL[mode] = {};
    for (const [k, [n, name, y]] of Object.entries(fields))
      records.NFL[mode][k] = [n, null, name, y];
  }
  const ctx = {
    seed,
    records,
    teams: { ...h.teams },
    stats: {},
    pool: initialBallot(h),
    alerts: [],
    years: [],
    careers: {},
    honors: h.honors,
    cash: h.cash,
    injuries: h.injuries,
    drafts: h.drafts,
  };
  for (const [id, rows] of Object.entries(h.stats)) {
    for (const [y, t, post, line] of rows) {
      const c = career(ctx, id);
      c.rows.push({ y, t, post, line, source: "Real" });
      if (!post) {
        sum(c.total, line);
        sum((c.teams[t] ??= {}), line);
        if (ctx.teams[y][t]?.title && !c.rings.includes(y)) c.rings.push(y);
      }
    }
  }
  for (const [y, clubs] of Object.entries(h.teams)) {
    const champion = Object.keys(clubs).find((t) => clubs[t].title);
    ctx.years.push({
      y: +y,
      champion,
      mvp: mvps[y - 1999],
      pick: h.drafts[y]?.[0]?.[4],
    });
  }
  return ctx;
}
function career(ctx, id) {
  return (ctx.careers[id] ??= {
    rows: [],
    total: {},
    teams: {},
    rings: [],
    awards: {},
    pay: { ...ctx.cash[id] },
    injuries: [...(ctx.injuries[id] || [])],
    prior: ctx.honors[id] || [0, 0],
  });
}
function profile(c, name) {
  const years = new Set(),
    prod = {},
    awards = Object.values(c.awards).flat();
  for (const { y, post, line } of c.rows)
    if (!post) {
      years.add(y);
      prod[y] =
        (prod[y] || 0) +
        Math.max(
          (line.pass || 0) / 4500,
          (line.ry || 0) / 1400,
          (line.yards || 0) / 1400,
          (line.sack || 0) / 15,
          (line.pick || 0) / 6,
          (line.fg || 0) / 36,
          (line.tkl || 0) / 140,
        );
    }
  const pb = c.prior[1] + awards.filter((x) => x.startsWith("Pro Bowl")).length;
  const ap =
    c.prior[0] + awards.filter((x) => x.startsWith("First Team")).length;
  const mv =
    awards.filter((x) => x === "MVP").length +
    mvps.filter((x) => x === name).length;
  const n = awards.filter(
    (x) =>
      !x.includes("Pro Bowl") &&
      !x.includes("All-Pro") &&
      x !== "MVP" &&
      !x.includes("Man of"),
  ).length;
  const score = resume({
    pb,
    ap,
    mvp: mv,
    rings: c.rings.length,
    awards: n,
    years: years.size,
    peak: Math.max(0, ...Object.values(prod)),
    production: Object.values(prod).reduce((a, b) => a + b, 0),
  });
  return {
    score,
    pb,
    ap,
    mvp: mv,
    years: years.size,
    last: Math.max(0, ...years),
    qualified:
      years.size >= hallRules.minSeasons &&
      !!(pb + ap + mv + n || awards.includes("Second Team All-Pro")),
  };
}
export function append(ctx, d) {
  const y = d.year,
    full = d.current >= 22,
    champ = full ? winner(d.games.at(-1)) : null;
  const annual = {},
    awards = badges(d),
    teams = {},
    active = new Set();
  const track = (scope, mode, k, n, id, g, t) => {
    const book = ctx.records[scope][mode],
      old = book[k];
    if (!n || n <= (old?.[0] || 0)) return;
    const next = [n, id, d.players[id]?.name || id, y, g.week, t, g.id];
    book[k] = next;
    if (
      (mode === "game" ||
        old?.[1] !== id ||
        (mode === "season" && old[3] !== y)) &&
      (!g.real || g.edited)
    )
      ctx.alerts.push({ scope, mode, k, old, next });
  };
  for (const g of d.games) {
    if (!g.box) continue;
    const post = g.week > 18;
    for (const [t, b] of Object.entries(g.box))
      for (const [id, line] of Object.entries(b.lines)) {
        const c = career(ctx, id),
          a = (annual[id] ??= { rows: {}, total: {}, teams: {} });
        const source =
          g.edited || g.forced ? "Edited" : g.real ? "Real" : "Simulated";
        const row = (a.rows[t + post] ??= { y, t, post, source, line: {} });
        row.gp = (row.gp || 0) + 1;
        if (row.source !== source) row.source = "Mixed";
        sum(row.line, line);
        if (post) continue;
        sum(a.total, line);
        sum(c.total, line);
        const ac = sum((a.teams[t] ??= {}), line),
          cc = sum((c.teams[t] ??= {}), line);
        for (const k of keys)
          if (line[k] > 0) {
            track("NFL", "game", k, line[k], id, g, t);
            track("NFL", "season", k, a.total[k], id, g, t);
            track("NFL", "career", k, c.total[k], id, g, t);
            track(t, "game", k, line[k], id, g, t);
            track(t, "season", k, ac[k], id, g, t);
            track(t, "career", k, cc[k], id, g, t);
          }
      }
  }
  for (const [id, p] of Object.entries(d.players)) {
    if (!["Retired", "Former"].includes(p.status)) active.add(id);
    if (!annual[id] && !p.t && !ctx.careers[id]) continue;
    const c = career(ctx, id);
    if (annual[id]) c.rows.push(...Object.values(annual[id].rows));
    if (
      p.t &&
      !annual[id]?.teams[p.t] &&
      !["Former", "Retired"].includes(p.status)
    )
      c.rows.push({
        y,
        t: p.t,
        post: false,
        line: {},
        gp: 0,
        source: y === 2026 && d.current === d.week ? "Real" : "Simulated",
      });
    if (awards[id]) c.awards[y] = awards[id];
    if (p.t && p.t === champ) c.rings.push(y);
    const pay = p.deal?.rows?.[y]?.[4];
    if (pay) c.pay[y] = pay;
    if (!active.has(id) && !ctx.pool.players[id]) {
      const f = profile(c, p.name);
      if (f.qualified)
        ctx.pool.players[id] = {
          id,
          name: p.name,
          pos: p.role,
          last: f.last,
          score: f.score,
          role: "Player",
        };
    } else if (active.has(id)) delete ctx.pool.players[id];
  }
  for (const list of Object.values(d.reports || {}))
    for (const [id, , type] of list) {
      const c = ctx.careers[id];
      if (
        c &&
        type &&
        !c.injuries.some(([yr, inj]) => yr === y && inj === type)
      )
        c.injuries.push([y, type]);
    }
  const { S } = standings(d.games);
  for (const t of ABBRS) {
    const post = d.games.findLast(
      (g) => g.week > 18 && g.box && [g.home, g.away].includes(t),
    );
    teams[t] = {
      ...S[t].rec,
      coach: d.staff[t].filter((row) => row[2] === "HC").map((row) => row[0]),
      post: post ? ["WC", "DIV", "CON", "SB"][post.week - 19] : "",
      title: t === champ,
    };
  }
  ctx.teams[y] = teams;
  ctx.years.push({
    y,
    champion: champ,
    mvp: d.players[d.awards?.MVP?.[0].id]?.name,
    pick: ctx.drafts[y]?.[0]?.[4],
    awards: Object.entries(d.awards || {}).map(([title, [x]]) => [
      title,
      x.name || d.players[x.id]?.name,
    ]),
  });
  addCoaches(ctx.pool.coaches, teams, y);
  if (d.current >= 21)
    elect(
      ctx.pool,
      y + 1,
      ctx.seed,
      active,
      new Set(
        Object.values(d.staff)
          .flat()
          .map((x) => x[0]),
      ),
    );
  return ctx;
}
// Real honors through 2025 by season: first team, second team, Pro Bowls.
// Hall of Fame scoring keeps the draft-file counts, so elections do not move.
export function withHonors(
  c,
  name,
  [first = [], second = [], bowls = []] = [],
) {
  const awards = structuredClone(c.awards);
  const add = (y, title) => (awards[y] ??= []).push(title);
  mvps.forEach((x, i) => {
    if (x === name && c.rows.some((r) => r.y === 1999 + i))
      add(1999 + i, "MVP");
  });
  for (const y of first) add(y, "First Team All-Pro");
  for (const y of second) add(y, "Second Team All-Pro");
  for (const y of bowls) add(y, "Pro Bowl");
  // Keep the larger official count where a year could not be matched.
  const [ap, pb] = c.prior;
  return {
    ...c,
    awards,
    ap: c.ap - ap + Math.max(ap, first.length),
    pb: c.pb - pb + Math.max(pb, bowls.length),
  };
}
// Add games played through 2025, including seasons without a statistic.
export function withGames(rows, list = []) {
  const found = new Map(
    list.map(([y, t, post, gp]) => [[y, t, post].join(), { y, t, post, gp }]),
  );
  const out = rows.map((r) => {
    if (r.y >= 2026) return r;
    const key = [r.y, r.t, r.post].join(),
      hit = found.get(key);
    found.delete(key);
    if (hit) return { ...r, gp: hit.gp };
    // Snap counts are complete since 2013, so no entry means no games.
    return r.y >= 2013 ? { ...r, gp: 0 } : r;
  });
  for (const r of found.values()) out.push({ ...r, line: {}, source: "Real" });
  return out;
}
export function query(ctx, page, arg, scope) {
  if (page === "player") {
    const c = career(ctx, arg),
      f = profile(c, scope),
      inducted = ctx.pool.elected[arg];
    const held = [];
    for (const [t, modes] of Object.entries(ctx.records))
      for (const [m, fields] of Object.entries(modes))
        for (const [k, [n, id]] of Object.entries(fields))
          if (id === arg) held.push([t, m, k, n]);
    return {
      ...c,
      ...f,
      inducted,
      held,
      eligible: eligible(f.last),
      odds: Math.round(100 / (1 + Math.exp((78 - f.score) / 12))),
    };
  }
  if (page === "team")
    return {
      teams: Object.entries(ctx.teams)
        .reverse()
        .filter(([, clubs]) => clubs[arg])
        .map(([year, clubs]) => [year, clubs[arg]]),
      drafts: Object.entries(ctx.drafts)
        .reverse()
        .flatMap(([y, picks]) =>
          picks.filter((p) => p[2] === arg).map((p) => [y, ...p]),
        ),
      records: ctx.records[arg].career,
    };
  if (page === "leaders")
    return Object.entries(ctx.careers)
      .map(([id, c]) => [id, c.total[arg] || 0, c.rows.at(-1)?.t])
      .filter(([, v]) => v > 0)
      .sort((a, b) => b[1] - a[1]);
  if (page === "history")
    return ctx.years
      .slice()
      .reverse()
      .map((r) => ({
        ...r,
        clubs: ctx.teams[r.y],
        picks: (ctx.drafts[r.y] || []).filter((p) => p[1] === 1),
      }));
  if (page === "hall") return ctx.pool.classes.slice().reverse();
  if (page === "records")
    return {
      fields: ctx.records[scope][arg],
      alerts: ctx.alerts
        .filter((x) => x.scope === scope && x.mode === arg)
        .reverse(),
    };
  const y = ctx.years.at(-1).y;
  return {
    alerts: ctx.alerts
      .filter(
        (x) =>
          x.next[3] === y &&
          (page === "home"
            ? x.scope === "NFL"
            : x.next[4] === arg && (scope === "all" || scope === x.next[5])),
      )
      .reverse(),
    hall: ctx.pool.classes.find((c) => c.year === y + 1),
  };
}
