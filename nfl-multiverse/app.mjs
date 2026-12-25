import { growthEnabled, staffImpact, specialties } from "./coaching-growth.mjs";
import { gamePlan } from "./playbook.mjs";
import { bio, gameLog, wireCard, directory } from "./cards.mjs";
import {
  startMock,
  pickMock,
  finishMock,
  mockPage,
  prospectTable,
  bindBoard,
  clearFind,
} from "./mock.mjs";
import { count } from "./format.mjs";
import { museum, shelf } from "./museum.mjs";
import { seasonLine } from "./profile.mjs";
import { connections, wireConnections, sendSeason } from "./connections.mjs";
import { masterBox } from "./master.mjs";
import { gameEditor, wireGame } from "./game-editor.mjs";
import { groups } from "./box-edit.mjs";
import { initialize, stages } from "./offseason.mjs";
import { retirementOdds } from "./careers.mjs";
import { buildBoard, importBoard, draftOrder, scouted } from "./draft.mjs";
import { finances, money, hit, yearOf, teamPlayers } from "./finance.mjs";
import { checkpoint, digest, push, legacyBase, token } from "./local.mjs";
import { createUniverse } from "./timeline.mjs";
import { eventsPage, hub, connect, shortcuts } from "./desk.mjs";
let deskClick = null,
  syncTimer,
  syncing = false;
import { winner } from "./honors.mjs";
import { T, ABBRS, standings, recStr } from "./standings.mjs";
import { rules, totals } from "./engine.mjs";
const $ = (s) => document.querySelector(s);
const main = $("main"),
  dialog = $("dialog"),
  form = $("form");
const esc = (v) =>
  String(v ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const tabs = {
  home: "Dashboard",
  scores: "Scores",
  standings: "Standings",
  team: "Teams",
  player: "Players",
  news: "News",
  leaders: "Leaders",
  playoffs: "Playoffs",
  awards: "Awards",
  offseason: "Offseason",
  history: "History",
  records: "Records",
  hall: "Hall of Fame",
  events: "Events",
  universes: "Universes",
};
let renderedState,
  d,
  st,
  stats,
  fresh,
  busy = false;
const logo = (t) =>
  `<img class="logo" alt="" src="marks/${{ LA: "lar", WAS: "wsh" }[t] || t.toLowerCase()}.png">`;
let mock, mockError;
const prospectStatus = (p) => (p.status ? esc(p.status) : "—");
const club = (t, short = false) =>
  `<span class="team">${logo(t)}${short ? t : T[t].name}</span>`;
const team = (t) =>
  !T[t] ? "Free agent" : `<a href="#team/${t}">${club(t)}</a>`;
const player = (id) => `<a href="#player/${id}">${esc(d.players[id].name)}</a>`;
const panel = (title, body, link = "") =>
  `<section class="panel"><h2>${title}${link}</h2>${body}</section>`;
const link = (url, label) => `<a class="link" href="#${url}">${label} →</a>`;
const table = (cols, rows) =>
  `<div class="scroll"><table><thead><tr>${cols.map((c) => "<th>" + c + "</th>").join("")}</tr></thead><tbody>${rows.map((r) => "<tr>" + r.map((v) => "<td>" + (v ?? "—") + "</td>").join("") + "</tr>").join("")}</tbody></table></div>`;
const tiles = (items) =>
  `<div class="tile ${Object.values(items).some((v) => typeof v === "string" && v.includes("$")) ? "financial" : ""}">${Object.entries(
    items,
  )
    .map(
      ([k, v]) =>
        `<div class="stat"><small>${esc(k)}</small><b>${v ?? "—"}</b></div>`,
    )
    .join("")}</div>`;
const head = (k, h, extra = "") =>
  `<div class="head"><div><div class="label">${k}</div><h1>${h}</h1></div>${extra}</div>`;
const sub = (items, current) =>
  `<div class="tabs">${Object.entries(items)
    .map(
      ([hash, label]) =>
        `<a href="#${hash}" class="${current === hash ? "on" : ""}">${label}</a>`,
    )
    .join("")}</div>`;
const period = (w) =>
  ["Wild Card", "Divisional", "Conference finals", "Super Bowl"][w - 19] ||
  "Week " + w;
const mark = (g) =>
  g.edited || g.forced
    ? '<span class="tag sim">Edited</span>'
    : g.real
      ? '<span class="tag">Real</span>'
      : g.hs == null
        ? "<small>Upcoming</small>"
        : '<span class="tag sim">Simulated</span>';
const games = (w) => d.games.filter((g) => g.week === w);
const score = (g, t) => g[t === g.home ? "hs" : "as"] ?? "–";
const record = (t) => recStr(st.S[t].rec);
const tag = (g) =>
  g.hs == null ? g.date || period(g.week) : g.ot ? "Final / OT" : "Final";
const ticker = (g) =>
  `<a class="ticker" href="#box/${g.id}"><small>${tag(g)}</small>${[g.away, g.home].map((t) => `<div class="row">${club(t, true)}<b>${score(g, t)}</b></div>`).join("")}</a>`;
const fixture = (g) =>
  `<a class="fixture" style="--a:${T[g.home].bg}" href="#box/${g.id}"><div class="row"><small>${tag(g)}</small>${mark(g)}</div>${[g.away, g.home].map((t) => `<div class="row">${club(t)}<strong>${score(g, t)}</strong></div>`).join("")}</a>`;
function hero(g) {
  const { away: a, home: b } = g;
  return `<a class="hero" href="#box/${g.id}" style="--a:${T[a].bg};--b:${T[b].bg}"><div class="row"><span class="label">${period(g.week)} &nbsp; / &nbsp; ${g.date || (g.week <= 18 ? "Regular season" : "Postseason")}</span>${mark(g)}</div>
 <div class="match"><div class="club">${logo(a)}${T[a].name}</div><div><small>${tag(g)}</small><div class="number">${g.hs == null ? "VS" : g.as + " – " + g.hs}</div></div><div class="club">${logo(b)}${T[b].name}</div></div>
 <div class="row"><b>${g.hs == null ? "Matchup" : g.hs === g.as ? "Overtime draw" : g.week === 22 ? T[winner(g)].name + " win Super Bowl" : T[g.as > g.hs ? a : b].name + " win by " + Math.abs(g.hs - g.as)}</b><small>${g.hs == null ? "Preview" : "Box score"} →</small></div></a>`;
}
function controls() {
  if (viewing)
    return panel(
      "Archived season",
      '<div class="pad">Viewing ' +
        d.year +
        ' results.<br><button class="primary" data-return>Back to current season</button></div>',
    );

  const done = d.current >= rules.end;
  return `<section class="panel pad controls"><div class="row"><span class="label">Season controls</span><small>${d.year}</small></div><h1>${done ? "Season complete" : period(d.current + 1)}</h1>
 <p class="muted">${done ? "Review the season or start a new one." : (d.current >= 18 ? [6, 4, 2, 1][d.current - 18] : games(d.current + 1).length) + (d.current === 21 ? " game ahead" : " games ahead")} · Seed ${esc(d.seed)} · ${d.universe?.model >= 8 ? "Play-by-play" : "Classic"}</p>
 <div class="track">${Array.from({ length: rules.end }, (_, i) => `<i class="${i < d.week ? "done" : i < d.current ? "future" : ""}"></i>`).join("")}</div>
 ${done ? "" : `<button class="primary full" data-to="${d.current + 1}">Simulate ${period(d.current + 1)} →</button><div class="actions"><select aria-label="Jump destination" id="jump">${Array.from({ length: rules.end - d.current }, (_, i) => `<option value="${rules.end - i}">${period(rules.end - i)}</option>`).join("")}</select><button data-to="jump">Jump to</button></div>`}
 ${done ? `<div class="actions"><button data-hub class="primary">${d.off ? "Continue offseason" : "Enter offseason"} →</button></div>` : ""}
 <div class="actions"><select aria-label="Additional seasons" id="years">${[1, 2, 3, 5, 10, 15, 20, 25].map((n) => `<option value="${n}">+${n} season${n > 1 ? "s" : ""}</option>`).join("")}</select><button data-years>Sim seasons</button></div>
 <div class="actions"><button data-new>New season</button><button data-update>Update to today</button></div></section>`;
}
function standingsTable(ts, mini = false) {
  return table(
    mini
      ? ["Team", "W", "L", "T", "Diff"]
      : [
          "Team",
          "W",
          "L",
          "T",
          "Pct",
          "PF",
          "PA",
          "Diff",
          "Div",
          "Conf",
          "SOS",
          "SOV",
        ],
    ts.map((t) => {
      let s = st.S[t],
        r = s.rec;
      let row = [team(t), r.w, r.l, r.t],
        diff = s.pf - s.pa;
      return mini
        ? [...row, diff]
        : [
            ...row,
            s.pct.toFixed(3),
            s.pf,
            s.pa,
            diff,
            recStr(s.divRec),
            recStr(s.confRec),
            s.sos.toFixed(3),
            s.sov.toFixed(3),
          ];
    }),
  );
}
const categories = {
  pass: "Passing yards",
  ry: "Rushing yards",
  yards: "Receiving yards",
  tkl: "Tackles",
  sack: "Sacks",
  pick: "Interceptions",
};
function leaders() {
  if (!d.current)
    return panel(
      "Season opener",
      '<div class="pad">The roster is set. ' +
        link("scores/1", "Week 1 schedule") +
        "</div>",
    );

  return panel(
    "League leaders",
    Object.entries(categories)
      .map(([key, title]) => {
        let r = Object.values(stats).sort(
          (a, b) => (b[key] || 0) - (a[key] || 0),
        )[0];
        return `<a href="#player/${r.id}" class="list"><span class="player">${logo(r.t)}<span><small>${title}</small><br>${esc(d.players[r.id].name)}</span></span><b>${count(r[key])}</b></a>`;
      })
      .join(""),
  );
}
function home() {
  if (d.off && !viewing) return offseasonPage();

  const g = games(d.current || 1).sort(
    (a, b) =>
      b.as +
      b.hs -
      2 * Math.abs(b.hs - b.as) -
      (a.as + a.hs - 2 * Math.abs(a.hs - a.as)),
  )[0];
  return (
    (viewing ? "" : shortcuts(d)) +
    head(
      d.year +
        " season / " +
        (d.off
          ? d.off.phase
          : !d.current
            ? "Opening week"
            : period(d.current) + " complete"),
      "League dashboard",
      `<small>Real data through ${d.asOf} · ${d.year === 2026 ? "Week " + d.week : "Simulated"}</small>`,
    ) +
    `<div class="grid wide">${hero(g)}${controls()}</div>${shelf}<div class="grid three">${["AFC", "NFC"].map((c) => panel(c + " playoff picture", standingsTable(st.order[c].slice(0, 7), true), link("standings/conf", "Full standings"))).join("")}${leaders()}</div>${panel(
      "Latest headlines",
      headlines(d.current) +
        games(d.current)
          .slice(0, 4)
          .map((g) => story(g))
          .join(""),
      link("news", "All news"),
    )}`
  );
}
function standingsPage(mode = "div") {
  const groups =
    mode === "div"
      ? st.div
      : mode === "conf"
        ? st.order
        : { NFL: [...ABBRS].sort((a, b) => st.S[b].pct - st.S[a].pct) };
  return (
    head("Regular season", "Standings") +
    sub(
      {
        "standings/div": "Division",
        "standings/conf": "Conference",
        "standings/all": "League",
      },
      "standings/" + mode,
    ) +
    Object.entries(groups)
      .map(([k, ts]) => panel(k, standingsTable(ts)) + "<br>")
      .join("") +
    panel(
      "Tiebreakers",
      Object.values(st.logs)
        .flat()
        .map(
          (x) =>
            `<p class="pad">${x.team} over ${x.over.join(", ")} on ${x.why}.</p>`,
        )
        .join("") || '<p class="pad">No ties.</p>',
    )
  );
}
function lines(entries, first = "Player", chronological = false) {
  return Object.entries(groups)
    .map(([name, cols]) => {
      const keys = Object.keys(cols);
      const rows = entries
        .filter(([, l]) => keys.some((k) => l[k]))
        .sort((a, b) =>
          chronological ? 0 : (b[1][keys[0]] || 0) - (a[1][keys[0]] || 0),
        );
      return !rows.length
        ? ""
        : panel(
            name,
            table(
              [first, ...Object.values(cols)],
              rows.map(([label, l]) => [
                label,
                ...keys.map((k) => count(l[k] || 0)),
              ]),
            ),
          ) + "<br>";
    })
    .join("");
}
function box(id) {
  const g = d.games.find((g) => g.id === id);
  if (!g) return home();
  const pair = [g.away, g.home];
  let html =
    head(
      period(g.week),
      "Game center",
      link("scores/" + g.week, "All scores"),
    ) +
    hero(g) +
    "<br>";
  if (!g.box)
    return (
      html +
      (viewing ? "" : link("events/score/" + g.id, "Set score")) +
      standingsTable(pair)
    );
  html +=
    '<div class="commandbar">' +
    link("editbox/" + g.id, "Edit score & box score") +
    (g.edited ? "<small>Edited in this universe</small>" : "") +
    "</div>";
  const sides = pair.map((t) => g.box[t]);
  const situations = !g.edited && !g.forced && sides.every((b) => b.situations);
  const data = sides.map(({ total: x, time, situations: detail }) => [
    (x.pass || 0) + (x.ry || 0) + (x.lost || 0),
    (x.pass || 0) + (x.lost || 0),
    x.ry || 0,
    (x.int || 0) + (x.fum || 0),
    x.sack || 0,
    (x.pen || 0) + " / " + (x.penalty || 0),
    Math.floor(time / 60) + ":" + String(time % 60).padStart(2, "0"),
    ...(situations
      ? [
          detail.third.join(" / "),
          detail.fourth.join(" / "),
          detail.long ? detail.long + " yd" : "–",
        ]
      : []),
  ]);
  return (
    html +
    (g.week === 22
      ? panel(
          "Super Bowl MVP",
          '<div class="pad">' +
            player(d.awards["Super Bowl MVP"][0].id) +
            "</div>",
        )
      : "") +
    panel(
      "Team stats",
      table(
        ["", ...pair.map(team)],
        [
          "Total yards",
          "Net passing",
          "Rushing",
          "Turnovers",
          "Sacks",
          "Penalties / yards",
          "Possession",
          ...(situations
            ? ["Third downs", "Fourth downs", "Longest field goal"]
            : []),
        ].map((k, i) => [k, ...data.map((s) => count(s[i]))]),
      ),
    ) +
    `<div class="grid">${pair.map((t) => `<div>${head(period(g.week), team(t))}${lines(Object.entries(g.box[t].lines).map(([i, l]) => [player(i), l]))}</div>`).join("")}</div>`
  );
}
function growthPanel(t) {
  if (viewing || !growthEnabled(d)) return "";
  const staff = staffImpact(d, t, teamPlayers(d, t));
  const units = {
    OC: ["Passing", "Rushing"],
    DC: ["Pressure", "Coverage"],
    STC: ["Kicking", "Punting"],
  };
  const rows = Object.entries(staff).map(([role, c]) => {
    if (!c.name) return "";
    const delta = c.change > 0 ? "+" + c.change : String(c.change);
    const record = c.years
      ? `${c.year} · ${c.games} games · ${delta === "0" ? "unchanged" : delta + " rating"}`
      : "Starting rating";
    let detail = "";
    if (role !== "HC") {
      const fit =
        c.fit >= 0.15
          ? "Strong fit"
          : c.fit <= -0.15
            ? "Poor fit"
            : "Neutral fit";
      const [a, b] = units[role];
      const diff = Math.round(Math.abs(c.difference));
      const reason = diff
        ? (c.difference > 0 ? a : b) + " leads by " + diff
        : "Evenly matched";
      const focus = specialties(role, c.name);
      detail =
        `<p><b>${fit}</b> · ${reason} <small>(${a} vs. ${b})</small></p>` +
        (focus.length
          ? `<small>Teaching strengths · ${focus.join(", ")}</small>`
          : "");
    }
    return `<div class="list"><div><b>${role} · ${esc(c.name)}</b><br><small>${record}</small>${detail}</div><strong>${c.rating}</strong></div>`;
  });
  return (
    panel(
      "Coach development &amp; scheme fit",
      rows.join("") +
        `<details class="pad"><summary>How ratings work</summary><p>Each coach starts at 70 and can gain or lose up to 4 points per season. Head coaches earn grades from wins and losses. Coordinators earn them from their unit’s results. Ratings follow coaches between teams.</p><p>Fit compares the coordinator’s style with estimated starter skills. The gap is in skill points. Teaching strengths are simulated by position. Players in their first four seasons benefit most. Opening team form already accounts for the starting scheme. These are simulated ratings.</p></details>`,
    ) + "<br>"
  );
}
function planPanel(t) {
  if (viewing || (d.universe && !(d.universe.model >= 8))) return "";
  const labels = {
    OC: ["Run lean", "Pass lean", "plays"],
    DC: ["Favor coverage", "Favor pressure", "dropbacks"],
    STC: ["Shorter FG range", "Longer FG range", "kick or punt decisions"],
  };
  const rows = Object.entries(gamePlan(d, t)).map(
    ([role, { name, source, score }]) => {
      const [low, high, unit] = labels[role];
      const style =
        Math.abs(score) < 0.15 ? "Balanced" : score > 0 ? high : low;
      const detail = source
        ? source.team + " · " + source.plays + " " + unit
        : name
          ? "Simulated style"
          : "Team default";
      return `<div class="list"><span><b>${role} · ${esc(name || "Unassigned")}</b><br><small>${detail}</small></span><strong>${style}</strong></div>`;
    },
  );
  return (
    panel(
      "Coordinator game plan",
      rows.join("") +
        '<div class="pad muted">Estimates from 2026 team play through Week 14. Sack rate suggests pressure, which trades off against coverage. Long kicks depend on field position and the clock. Opening team form already includes the original staff.</div>',
    ) + "<br>"
  );
}
function teamPage(t) {
  if (!ABBRS.includes(t))
    return (
      head("NFL", "Teams") +
      '<div class="grid three">' +
      Object.entries(st.div)
        .map(([k, ts]) =>
          panel(
            k,
            ts
              .map(
                (t) =>
                  `<a class="list" href="#team/${t}">${club(t)} <b>${record(t)}</b></a>`,
              )
              .join(""),
          ),
        )
        .join("") +
      "</div>"
    );
  const ps = Object.values(d.players)
    .filter((p) => p.t === t && p.status !== "Former")
    .sort((a, b) => b.ovr - a.ovr);
  return (
    head(T[t].dv + " · " + record(t), club(t), link("team", "All teams")) +
    shelf +
    (viewing
      ? ""
      : '<div class="commandbar">' +
        link("events/coach/" + t, "Edit coaches") +
        link("connect/staff/" + t, "Import staff") +
        link("events/pick/" + t, "Trade picks") +
        link("events/champ/" + t, "Lock title") +
        "</div>" +
        capTable(t)) +
    `<div class="grid wide"><div>${panel(
      "Roster · Week " + d.rosterWeeks[t],
      table(
        ["Player", "Pos", "OVR", "Age", "Depth", "Status", "Injury"],
        ps.map((p) => [
          player(p.id),
          p.role,
          p.ovr,
          p.age,
          p.rank === 9 ? "—" : p.rank,
          p.designation || p.status,
          esc(p.injury),
        ]),
      ),
    )}</div><div>${panel(
      "Schedule",
      d.games
        .filter((g) => [g.home, g.away].includes(t))
        .map(
          (g) =>
            `<a class="list" href="#box/${g.id}"><small>${period(g.week)}</small>${club(t === g.home ? g.away : g.home)} <b>${score(g, g.away)}–${score(g, g.home)}</b></a>`,
        )
        .join(""),
    )}<br>${planPanel(t)}${growthPanel(t)}${panel(
      "Staff · " + esc(d.staffDate),
      table(
        ["Coach", "Title"],
        d.staff[t].map(([n, r]) => [
          esc(n) + (d.coaching?.generated?.includes(n) ? " · Fictional" : ""),
          esc(r),
        ]),
      ),
    )}</div></div>`
  );
}
const profileTab = (tab) =>
  ["stats", "log", "ratings", "deal"].includes(tab) ? tab : "overview";
function playerPage(id, scope, year) {
  if (!Object.hasOwn(d.players, id))
    return (
      head("League directory", "Players") +
      panel(
        "Find a player",
        '<div class="pad"><input id="findPlayer" type="search" class="full" placeholder="Name, team or position" aria-label="Find a player"></div><div id="playerList"></div>',
      )
    );
  const p = d.players[id],
    tab = profileTab(scope);
  const content =
    tab === "log"
      ? gameLog(d, p, year)
      : tab === "ratings"
        ? panel(
            "Estimated ratings",
            tiles({
              ...p.attributes,
              "Real snaps": count(p.snaps),
              Potential: p.potential,
              Durability: p.durability,
            }) +
              '<p class="pad muted">Production and playing time through ' +
              d.asOf +
              " inform these estimates. Blocking and specialist grades rely heavily on workload and depth.</p>",
          )
        : tab === "deal"
          ? playerDeal(p) ||
            panel("Contract", '<p class="pad">No current contract on file.</p>')
          : tab === "stats"
            ? shelf
            : seasonLine(
                p,
                d.year,
                stats,
                d.games.filter(
                  (g) =>
                    g.week <= 18 &&
                    Object.values(g.box || {}).some((b) => b.lines[id]),
                ).length,
              ) +
              panel(
                "<span>Recent games</span>",
                '<div id="performances" class="gameLogs"><p class="pad">Loading games…</p></div>',
                link("player/" + id + "/log", "Game log"),
              ) +
              shelf +
              honorsList(id);
  return (
    bio(p, tab, d.year, { esc, team, logo }) +
    (viewing
      ? ""
      : '<details class="cardActions"><summary>Player actions</summary><div class="commandbar">' +
        ["rating", "starter", "trade", "injury", "award", "contract", "retire"]
          .map((k, i) =>
            link(
              "events/" + k + "/" + id,
              [
                "Edit player",
                "Make starter",
                "Trade",
                "Injury",
                "Award",
                "Contract",
                "Retire",
              ][i],
            ),
          )
          .join("") +
        "</div></details>") +
    content +
    // The honors in the header come from the same career history.
    (["log", "ratings", "deal"].includes(tab)
      ? shelf.replace("<div", "<div hidden")
      : "")
  );
}
function render() {
  let [page = "home", arg, scope, year] = location.hash.slice(1).split("/");
  if (!page) page = "home";
  if (page === "standings" && !["div", "conf", "all"].includes(arg))
    arg = "div";
  if (page === "awards" && !["honors", "AFC", "NFC", "ap"].includes(arg))
    arg = "honors";
  if (renderedState !== d) {
    st = standings(d.games);
    stats = totals(d.games.filter((g) => g.week <= 18));
    renderedState = d;
  }
  $("#nav").innerHTML = Object.entries(tabs)
    .map(
      ([p, l]) =>
        `<a href="#${p}" class="${(page === "story" ? "news" : page === "box" ? "scores" : page) === p ? "on" : ""}">${l}</a>`,
    )
    .join("");
  $("#ticker").innerHTML = games(d.current || 1)
    .map(ticker)
    .join("");
  const w = Number(arg) || d.current || 1;
  const pages = {
    home,
    master: () => (viewing ? seasonList() : masterBox(d)),
    events: () => (viewing ? seasonList() : eventsPage(d, arg, scope)),
    universes: () => (viewing ? seasonList() : hub(d)),
    offseason: () => (viewing ? seasonList() : offseasonPage(arg, scope)),
    history: seasonList,
    hall: () => shelf,
    records: () => shelf,
    connect: () =>
      viewing
        ? seasonList()
        : connections(d, arg, scope, { head, panel, sub, esc }),
    news: () =>
      d.current ? news(+arg, scope) : offseasonReport("all") + activity(),
    story: () =>
      !d.current
        ? home()
        : story(
            d.games.find((g) => g.id === arg && g.box) || games(d.current)[0],
            true,
          ),
    leaders: () => leaderPage(arg, scope),
    awards: () => awards(arg),
    playoffs: bracket,
    standings: () => standingsPage(arg),
    team: () => teamPage(arg),
    player: () => playerPage(arg, scope, year),
    box: () => box(arg),
    editbox: () => gameEditor(d, arg),
    scores: () =>
      '<div class="commandbar"><button data-export>Open ' +
      d.year +
      " in Playoff Predictor ↗</button></div>" +
      head(
        d.year + " season",
        "Scores & schedule",
        `<select id="week" aria-label="Week">${Array.from({ length: Math.max(18, d.current) }, (_, i) => `<option value="${i + 1}" ${w === i + 1 ? "selected" : ""}>${period(i + 1)}</option>`).join("")}</select>`,
      ) +
      '<p class="muted">Select a matchup to set the score or edit a completed box score.</p>' +
      `<div class="grid three">${games(w).map(fixture).join("")}</div>`,
  };
  main.innerHTML =
    (viewing
      ? `<div class="list panel"><b>${d.year} · Archived season</b><button data-return>Return to ${viewing.year}</button></div>`
      : "") + (Object.hasOwn(pages, page) ? pages[page] : home)();
  if ($(".cardActions"))
    $(".cardActions").open = matchMedia("(min-width: 641px)").matches;
  if ($("#findPlayer")) directory(d, { logo, esc });
  bindBoard();
  if ($(".portrait"))
    wireCard(d, d.players[arg], { esc, logo, mark, period, table });
  $("#masterLink").onclick = (event) => {
    event.preventDefault();
    if (busy) return;
    if (viewing) {
      d = viewing;
      viewing = null;
    }
    if ($("#sentence")) {
      $("#sentence").focus();
      $("#sentence").scrollIntoView({ block: "center" });
    } else location.hash = "master";
  };
  if ($("#museum"))
    museum(
      d,
      viewing &&
        ["connect", "events", "master", "universes", "offseason"].includes(page)
        ? "history"
        : page,
      arg,
      scope,
      {
        panel,
        head,
        table,
        tiles,
        sub,
        club,
        link,
        player,
        esc,
        tab: page === "player" ? profileTab(scope) : "",
        mode: year,
      },
    );
  if (page === "connect" && !viewing)
    wireConnections(arg, {
      esc,
      panel,
      table,
      run,
      busy: () => busy,
      base: async () => fresh ?? (fresh = await load()),
      start: (data, title, picks) => {
        const state = structuredClone(data);
        state.seed = String(crypto.getRandomValues(new Uint32Array(1))[0]);
        state.current = state.week;
        createUniverse(
          state,
          title || "Predictor timeline",
          "Imported from Playoff Predictor",
        );
        state.universe.commands.push({
          forecast: picks,
          year: state.year,
          week: state.week,
        });
        rebuild(state.universe, null, "events");
      },
    });
  if (page === "editbox") wireGame(d, arg, viewing || d, rebuild, scope);
  if (!viewing)
    deskClick = connect(d, page, arg, scope, {
      busy: () => busy,
      batch: (edits, destination, done) => {
        afterBatch = done;
        run({ edits, destination });
      },
      run,
      render,
      store,
      rebuild,
      sync,
      error: (e) => message(e.message),
    });
  scrollTo(0, 0);
  if (page === "master") $("#sentence")?.focus();
}
let viewing = null,
  raw;
const load = async (source) => {
  const paths = ["season", "league", "prospects"];
  const hashes = [];
  const [season, league, prospects] = await Promise.all(
    paths.map(async (path, i) => {
      const get = async (url) => {
        const r = await fetch(url, { cache: "no-store" });
        if (!r.ok)
          throw Error(
            "Could not load " + path + ". Your timeline is unchanged.",
          );
        const b = await r.arrayBuffer();
        hashes[i] = await digest(b);
        return b;
      };
      let b = await get(path + ".json");
      if (source && hashes[i] !== source[i]) {
        if (!/^[0-9a-f]{64}$/.test(source[i]))
          throw Error("Invalid source version.");
        b = await get("snapshots/" + source[i] + ".json");
        if (hashes[i] !== source[i])
          throw Error("Unable to verify the original data.");
      }
      return JSON.parse(new TextDecoder().decode(b));
    }),
  );
  raw = { ...league, prospects };
  initialize(season, raw);
  season.source = hashes;
  return season;
};
async function rebuild(u, until, destination) {
  busy = true;
  try {
    const state = u.legacy
      ? await legacyBase(u.legacy)
      : fresh && String(fresh.source) === String(u.source)
        ? structuredClone(fresh)
        : await load(u.source);
    if (!state) throw Error("Original data unavailable.");
    state.seed = u.seed;
    state.current ??= state.week;
    message("Replaying " + u.name + "…");
    worker.postMessage({ state, restore: u, until, destination });
  } catch (e) {
    failed(e);
  }
}
async function store(next, open = false) {
  if (!next) throw Error("That universe was deleted.");
  await checkpoint(next);
  d = next;
  if (open) location.hash = "home";
  render();
  save();
}
function syncStatus(text) {
  $("#syncStatus").textContent = text;
}
async function sync() {
  if (syncing || !token) return;
  clearTimeout(syncTimer);
  syncing = true;
  const target = viewing || d;
  syncStatus("Saving to cloud…");
  try {
    const cloud = await push(target.universe);
    const current = viewing || d;
    if (current.universe.uid === target.universe.uid) {
      current.universe.cloud = cloud;
      await checkpoint(current);
      if (current !== target) syncTimer = setTimeout(sync, 800);
    }
    syncStatus("Saved to your account");
    if (location.hash === "#universes") render();
  } catch (e) {
    syncStatus("Local copy only · " + e.message);
  } finally {
    syncing = false;
  }
}
window.addEventListener("storage", (e) => {
  if (e.key === "pp-token") location.reload();
});
const worker = new Worker("./worker.mjs?v=16", { type: "module" });
function message(text) {
  $("#progress").hidden = false;
  $("#progress").textContent = text;
}
let afterBatch = null;
function failed(e) {
  afterBatch = null;
  busy = false;
  message("Change stopped. " + e.message);
  $("#progress").scrollIntoView({ block: "nearest" });
}
worker.onerror = failed;
worker.onmessage = ({ data }) => {
  if (data.error) return failed({ message: data.error });
  if (data.week != null) {
    message(
      "Simulating " + data.year + " · " + (data.stage || period(data.week)),
    );
    $("#progress").innerHTML +=
      `<progress max="${rules.end * (data.years || 1)}" value="${(data.i || 0) * 22 + data.week}"></progress>`;
    return;
  }
  afterBatch?.();
  afterBatch = null;
  d = data.state;
  viewing = null;
  if (data.route) location.hash = data.route;
  busy = false;
  $("#progress").hidden = true;
  render();
  save();
};
function save() {
  const target = d;
  clearTimeout(syncTimer);
  checkpoint(target)
    .then(() => {
      if (target !== d) return;
      syncStatus("Saved on this device");
      if (token && d.universe.cloud) syncTimer = setTimeout(sync, 1000);
    })
    .catch(() => message("Could not save on this device. Keep this tab open."));
}
function simulate(to) {
  busy = true;
  message("Preparing " + d.year + "…");
  worker.postMessage({ state: d, to });
}
function reset(seed) {
  d = structuredClone(fresh);
  d.seed = seed;
  createUniverse(d, form.elements.title.value.trim() || "NFL " + seed);
  d.current = d.week;
  $("#progress").hidden = true;
  if (d.week >= 16) simulate(d.week);
  location.hash = "home";
  render();
  save();
}
main.onclick = async (e) => {
  const b = e.target.closest("button");
  if (!b || busy) return;
  if (b.hasAttribute("data-export")) {
    try {
      sendSeason(d);
    } catch {
      message("Enable browser storage to open this season in the Predictor.");
    }
    return;
  }
  if (b.hasAttribute("data-return")) {
    d = viewing;
    viewing = null;
    location.hash = "home";
    render();
    return;
  }
  if (b.dataset.view) {
    await openSeason(
      +b.dataset.view,
      b.dataset.game ? "box/" + b.dataset.game : "home",
    );
    return;
  }
  if (viewing) return;
  if (b.dataset.desk) return deskClick(e);
  if (b.hasAttribute("data-hub")) {
    if (!d.off) run({ action: "step" });
    else location.hash = "offseason";
    return;
  }
  if (b.hasAttribute("data-years")) {
    run({ years: +$("#years").value });
    return;
  }
  if (b.dataset.step) {
    if (b.dataset.pick) clearFind();
    run({
      action: b.dataset.step,
      player: b.dataset.pick,
      ...(b.dataset.count ? { count: +b.dataset.count } : {}),
    });
    return;
  }
  if (b.dataset.mock) {
    mockClick(b);
    return;
  }
  if (b.hasAttribute("data-realboard")) {
    busy = true;
    try {
      const response = await fetch("prospects.json");
      if (!response.ok) throw Error();
      const known = new Set(d.league.prospects.map((p) => p[0]));
      const board = (await response.json())
        .filter((p) => p[8] && known.has(p[0]) && !d.players["cfb-" + p[0]])
        .sort((a, b) => a[8] - b[8])
        .map((p) => "cfb-" + p[0]);
      run({ board, ranked: true });
    } catch {
      busy = false;
      message("Could not load the rankings. Your timeline is unchanged.");
    }
    return;
  }
  if (b.hasAttribute("data-import")) {
    const eligible = d.league.prospects
      .filter((p) => {
        const [i, , , , level] = p;
        return (
          !d.players["cfb-" + i] && (p[8] || level + d.off.year - 2027 >= 3)
        );
      })
      .map(([i, name, college]) => ({ id: "cfb-" + i, name, college }));
    const result = importBoard($("#boardText").value, eligible);
    if (result.order.length) {
      run({ board: result.order });
    }
    $("#notice").textContent =
      result.order.length +
      " matched. " +
      result.unmatched.length +
      " unmatched or ambiguous. " +
      result.unmatched.slice(0, 10).join(", ");
    return;
  }
  if (b.dataset.to) {
    simulate(Number(b.dataset.to === "jump" ? $("#jump").value : b.dataset.to));
    return;
  }
  if (b.hasAttribute("data-update") || b.hasAttribute("data-new")) {
    if (!fresh || b.hasAttribute("data-update")) {
      try {
        busy = true;
        fresh = await load();
      } catch {
        message("Could not refresh. Your season is unchanged.");
        return;
      } finally {
        busy = false;
      }
    }
    $("#dialogText").textContent =
      "Latest published snapshot · Week " +
      fresh.week +
      " through " +
      fresh.asOf +
      ". New seasons use the play-by-play engine. Your saved timelines keep their original simulation rules.";
    form.elements.title.value = "";
    form.elements.seed.value = String(
      crypto.getRandomValues(new Uint32Array(1))[0],
    );
    dialog.showModal();
  }
};
main.onchange = async (e) => {
  if (e.target.id === "draftTeam" && e.target.value && !busy)
    run({ action: "pick", count: +e.target.value });
  if (e.target.id === "boardFile" && e.target.files[0])
    $("#boardText").value = await e.target.files[0].text();
  if (e.target.id === "activityTeam")
    location.hash = "offseason/log/" + e.target.value;

  if (["archive", "filter"].includes(e.target.id))
    location.hash = "news/" + $("#archive").value + "/" + $("#filter").value;
  if (e.target.id === "leaders")
    location.hash =
      "leaders/" +
      e.target.value +
      "/" +
      (location.hash.endsWith("post")
        ? "post"
        : location.hash.endsWith("career")
          ? "career"
          : "reg");
  if (e.target.id === "week") location.hash = "scores/" + e.target.value;
};
form.onsubmit = (e) => {
  e.preventDefault();
  if (busy) return;
  dialog.close();
  reset(form.elements.seed.value);
};
$("#cancel").onclick = () => dialog.close();
window.onhashchange = () => {
  if (d) render();
};
try {
  const old = await checkpoint().catch(() => null);
  fresh = await load().catch((e) => {
    if (old) return null;
    throw e;
  });
  if (old) {
    d = old;
    if (!d.league) initialize(d, raw);
    if (!d.universe) {
      const legacy = crypto.randomUUID();
      await legacyBase(legacy, d);
      createUniverse(d, "Previous season");
      delete d.universe.model;
      d.universe.legacy = legacy;
      d.universe.week = d.current;
      save();
    }
    if (!fresh) message("Offline. Playing your saved season.");
    else if (fresh.asOf !== old.asOf)
      message(
        "A newer snapshot is available for new seasons. Your saved season is unchanged.",
      );
  } else {
    d = structuredClone(fresh);
    d.current = d.week;
    d.seed = "2026";
    createUniverse(d, "Original timeline");
    save();
    if (d.week >= 16) simulate(d.week);
  }
  render();
} catch (e) {
  main.textContent = "Could not load the league. " + e.message;
}

function bracket() {
  const s = st.seeds;
  let html = head(
    "Road to Super Bowl",
    "Playoffs",
    link("home", "Season controls"),
  );
  if (d.current === 22) html += hero(games(22)[0]) + "<br>";
  if (d.current < 18)
    html +=
      '<p class="panel pad">Projected seeds through ' +
      period(d.current) +
      ". The bracket locks after Week 18.</p><br>";
  html +=
    '<div class="grid">' +
    ["AFC", "NFC"]
      .map((c) =>
        panel(
          c + " seeds",
          table(
            ["Team", "Seed", "Record", "Wild Card"],
            s[c].map((t, i) => [
              team(t),
              i + 1,
              record(t),
              i === 0 ? "Bye" : (i <= 3 ? "vs " : "at ") + s[c][7 - i],
            ]),
          ),
        ),
      )
      .join("") +
    "</div>";
  for (const c of ["AFC", "NFC"]) {
    html += head(c, "Conference bracket") + '<div class="grid three">';
    for (const w of [19, 20, 21]) {
      const actual = games(w).filter((g) => T[g.home].conf === c);
      let pairs = actual.length
        ? actual
        : w === 19
          ? [1, 2, 3].map((i) => ({ away: s[c][7 - i], home: s[c][i] }))
          : [];
      if (!actual.length && w > 19 && d.current === w - 1) {
        const prior = games(w - 1).map(winner),
          alive = s[c].filter((t, i) => prior.includes(t) || (!i && w === 20));
        while (alive.length)
          pairs.push({ away: alive.pop(), home: alive.shift() });
      }
      html += panel(
        period(w),
        pairs
          .map((g) =>
            g.id
              ? fixture(g)
              : `<div class="pad">${team(g.away)} at ${team(g.home)}</div>`,
          )
          .join("") ||
          '<p class="pad muted">Awaiting ' + period(w - 1) + " results.</p>",
      );
    }
    html += "</div>";
  }
  if (d.current < 22)
    html += panel(
      "Super Bowl · Neutral site",
      d.current === 21
        ? '<div class="pad">' +
            games(21)
              .map((g) => team(winner(g)))
              .join(" vs ") +
            "</div>"
        : '<p class="pad">AFC champion vs NFC champion</p>',
    );
  return html;
}
function leaderPage(key = "pass", scope = "reg") {
  const fields = {
    ...categories,
    ptd: "Passing TD",
    rtd: "Rushing TD",
    td: "Receiving TD",
    rec: "Receptions",
    fg: "Field goals",
    ky: "Kick returns",
    py: "Punt returns",
    ff: "Forced fumbles",
    puntY: "Punting yards",
  };
  if (!["reg", "post", "career"].includes(scope)) scope = "reg";
  if (!Object.hasOwn(fields, key)) key = "pass";
  const data =
    scope === "post" ? totals(d.games.filter((g) => g.week > 18)) : stats;
  const rows = Object.values(data)
    .filter((r) => r[key] > 0)
    .sort((a, b) => b[key] - a[key]);
  return (
    head(
      d.year + " statistics",
      "League leaders",
      `<select id="leaders" aria-label="Stat">${Object.entries(fields)
        .map(
          ([k, l]) =>
            `<option value="${k}" ${k === key ? "selected" : ""}>${l}</option>`,
        )
        .join("")}</select>`,
    ) +
    sub(
      {
        ["leaders/" + key + "/reg"]: "Regular season",
        ["leaders/" + key + "/post"]: "Postseason",
        ["leaders/" + key + "/career"]: "Career",
      },
      "leaders/" + key + "/" + scope,
    ) +
    (scope === "career"
      ? shelf
      : panel(
          fields[key],
          rows.length
            ? table(
                ["Player", "Team", "Pos", "GP", fields[key], "Per game"],
                rows.map((r, i) => [
                  i + 1 + ". " + player(r.id),
                  team(r.t),
                  d.players[r.id].role,
                  r.gp,
                  count(r[key]),
                  (r[key] / r.gp).toFixed(1),
                ]),
              )
            : '<p class="pad">No stats yet for this category.</p>',
        ))
  );
}
function awards(mode = "honors") {
  let html =
    head(
      d.year + " season",
      "Awards & honors",
      viewing ? "" : link("events/award", "Lock winner"),
    ) +
    sub(
      {
        "awards/honors": "NFL Honors",
        "awards/AFC": "AFC Pro Bowl",
        "awards/NFC": "NFC Pro Bowl",
        "awards/ap": "All-Pro",
      },
      "awards/" + mode,
    );
  const pending = (text) =>
    `<div class="panel pad">${text} ${link("home", "Season controls")}</div>`;
  if (mode === "ap") {
    if (!d.ap)
      return html + pending("All-Pro voting takes place after Week 18.");
    return (
      html +
      '<p class="panel pad">50 ballots per position. First-team votes earn three points and second-team votes earn one. Third team is a Multiverse distinction.</p><br>' +
      [0, 1, 2]
        .map(
          (i) =>
            panel(
              ["First", "Second", "Third"][i] + " Team All-Pro",
              table(
                [
                  "Player",
                  "Team",
                  "Position",
                  "1st votes",
                  "2nd votes",
                  "Points",
                ],
                d.ap.flatMap((r) =>
                  r.picks
                    .slice(i * r.n, (i + 1) * r.n)
                    .map((p) => [
                      player(p.id),
                      team(d.players[p.id].t),
                      r.role,
                      p.first === 50 ? "50 · Unanimous" : p.first,
                      p.points - 3 * p.first,
                      p.points,
                    ]),
                ),
              ),
            ) + "<br>",
        )
        .join("")
    );
  }
  if (mode === "AFC" || mode === "NFC") {
    if (!d.pro)
      return (
        html +
        pending(
          "Pro Bowl selections are announced after Week 16. Replacements follow the conference finals.",
        )
      );
    const row = (r, p, i) => [
      player(p.id),
      team(d.players[p.id].t),
      r.role,
      (i < r.n
        ? "Original"
        : p.replaces
          ? "Replacing " + player(p.replaces)
          : "Alternate " + (i - r.n + 1)) + (p.out ? " · " + p.out : ""),
      ...p.votes,
      p.points,
    ];
    const cols = [
      "Player",
      "Team",
      "Pos",
      "Selection",
      "Fans",
      "Players",
      "Coaches",
      "Points",
    ];
    return (
      html +
      '<p class="panel pad">Each voting group contributes one third of the ranking points. Original selections and replacements both receive credit.</p><br>' +
      panel(
        mode + " Pro Bowl roster",
        table(
          cols,
          d.pro[mode].flatMap((r) =>
            r.picks
              .map((p, i) => (i < r.n || p.replaces ? row(r, p, i) : null))
              .filter(Boolean),
          ),
        ),
      ) +
      "<br>" +
      panel(
        "Ranked alternates",
        d.pro[mode]
          .map(
            (r) =>
              `<details><summary>${r.role} · ${r.picks.length - r.n} alternates</summary>${table(
                cols,
                r.picks.slice(r.n).map((p, i) => row(r, p, i + r.n)),
              )}</details>`,
          )
          .join(""),
      )
    );
  }
  if (!d.awards)
    return (
      html +
      pending(
        "Regular-season awards are announced after the conference finals. Super Bowl MVP follows the title game.",
      )
    );
  return (
    html +
    '<p class="panel pad">Simulated voting. Regular-season ballots award 10, 5, 3, 2 and 1 points in rank order. Community nominations are fictional. Super Bowl MVP uses a separate 20-vote panel.</p><br><div class="grid">' +
    Object.entries(d.awards)
      .map(([k, rows]) =>
        panel(
          k,
          `<div class="list">${club(rows[0].t)} <b>${rows[0].id ? player(rows[0].id) : esc(rows[0].name)}</b></div>` +
            table(
              ["Finalist", "Club", "1st", "Points"],
              rows.map((r) => [
                r.id ? player(r.id) : esc(r.name),
                r.t,
                r.first,
                r.points,
              ]),
            ),
        ),
      )
      .join("") +
    "</div>"
  );
}
function honorsList(id) {
  const badges = [];
  for (const [title, ballot] of Object.entries(d.awards || {}))
    if (ballot[0].id === id) badges.push(link("awards", title));
  for (const [c, rows] of Object.entries(d.pro || {}))
    for (const r of rows) {
      const i = r.picks.findIndex((x) => x.id === id);
      if (i >= 0 && (i < r.n || r.picks[i].replaces))
        badges.push(
          link(
            "awards/" + c,
            c + " Pro Bowl · " + r.role + (i >= r.n ? " (replacement)" : ""),
          ),
        );
    }
  for (const r of d.ap || []) {
    const i = r.picks.findIndex((x) => x.id === id);
    if (i >= 0)
      badges.push(
        link(
          "awards/ap",
          ["First", "Second", "Third"][Math.floor(i / r.n)] +
            " Team All-Pro · " +
            r.role,
        ),
      );
  }
  return badges.length
    ? panel(
        d.year + " honors",
        '<div class="pad">' + badges.join("<br>") + "</div>",
      ) + "<br>"
    : "";
}
function star(g, t) {
  const plays = [];
  for (const [id, r] of Object.entries(g.box[t].lines)) {
    const add = (v, text) => plays.push({ id, v, text });
    if (r.pass)
      add(
        r.pass / 65 + (r.ptd || 0) * 1.5 - (r.int || 0),
        count(r.pass) + " passing yards and " + (r.ptd || 0) + " TD",
      );
    if (r.ry)
      add(
        r.ry / 24 + 2 * (r.rtd || 0),
        count(r.ry) + " rushing yards and " + (r.rtd || 0) + " TD",
      );
    if (r.yards)
      add(
        r.yards / 24 + 2 * (r.td || 0),
        r.rec +
          " catches for " +
          count(r.yards) +
          " yards and " +
          (r.td || 0) +
          " TD",
      );
    if (r.sack) add(2.5 * r.sack, r.sack + " sack" + (r.sack === 1 ? "" : "s"));
    if (r.pick)
      add(3.6 * r.pick, r.pick + " interception" + (r.pick === 1 ? "" : "s"));
    if (r.fg) add(1.2 * r.fg, r.fg + " field goals");
  }
  return plays.sort((a, b) => b.v - a.v)[0];
}
function context(g, t, x) {
  const previous = d.games
    .filter((a) => a.box && a.week < g.week)
    .sort((a, b) => b.week - a.week);
  const run = [];
  for (const a of [g, ...previous]) {
    if (![a.home, a.away].includes(t)) continue;
    if (winner(a) !== t) break;
    run.push(a);
  }
  const notes = [];
  if (run.length >= 3)
    notes.push(
      T[t].name +
        " have won " +
        run.length +
        " straight, dating back to " +
        period(run.at(-1).week) +
        ".",
    );
  if (x) {
    const now = g.box[t].lines[x.id];
    const earlier = previous.flatMap((a) =>
      Object.values(a.box)
        .map((b) => b.lines[x.id])
        .filter(Boolean),
    );
    if (earlier.length >= 3)
      for (const [k, title, min] of [
        ["pass", "passing yards", 275],
        ["yards", "receiving yards", 90],
        ["ry", "rushing yards", 90],
        ["sack", "sacks", 2],
      ]) {
        if (
          now[k] >= min &&
          now[k] > Math.max(...earlier.map((l) => l[k] || 0))
        ) {
          notes.push(
            player(x.id) +
              " set a season high with " +
              count(now[k]) +
              " " +
              title +
              ". " +
              link("player/" + x.id + "/log/" + d.year, "Game log"),
          );
          break;
        }
      }
  }
  if (g.week < 18) {
    const next = d.games
      .filter(
        (a) => a.week > g.week && a.week <= 18 && [a.home, a.away].includes(t),
      )
      .sort((a, b) => a.week - b.week)[0];
    if (next)
      notes.push(
        "Next for the " +
          T[t].name +
          " · " +
          link(
            "box/" + next.id,
            period(next.week) +
              (next.home === t ? " vs. " : " at ") +
              T[next.home === t ? next.away : next.home].name,
          ),
      );
  }
  return notes.map((n) => "<p>" + n + "</p>").join("");
}
function story(g, full = false) {
  const win = winner(g),
    t = win || g.home,
    other = t === g.home ? g.away : g.home;
  const x = star(g, t),
    y = star(g, other);
  const margin = Math.abs(g.hs - g.as);
  const verb = !win
    ? "tie"
    : margin >= 20
      ? "roll past"
      : margin <= 3
        ? "edge"
        : "beat";
  const title =
    T[t].name +
    " " +
    verb +
    " " +
    T[other].name +
    " " +
    score(g, t) +
    "–" +
    score(g, other) +
    (g.ot ? " in overtime" : "") +
    (g.week === 22 ? " to win Super Bowl" : "");
  if (!full)
    return `<a class="list" href="#story/${g.id}"><span class="player">${logo(t)}<span><small>${period(g.week)} · ${g.real ? "Real" : "Simulation"}</small><br>${title}</span></span><span>→</span></a>`;
  const a = g.box[t].total,
    b = g.box[other].total;
  const yards = (s) => (s.pass || 0) + (s.ry || 0) + (s.lost || 0);
  const turns = (s) => (s.int || 0) + (s.fum || 0);
  return (
    head(
      period(g.week) + " / " + (g.real ? "Real result" : "Simulation"),
      title,
    ) +
    `<div class="grid wide"><div>${hero(g)}<article class="panel pad"><p>${x ? player(x.id) + " led the way for the " + team(t) + " with " + x.text + "." : ""} ${y ? player(y.id) + " finished with " + y.text + " for the " + team(other) + "." : ""}</p>${context(g, t, x)}<p>${T[t].city} totaled ${count(yards(a))} yards of offense, including ${count(a.ry || 0)} on the ground. ${T[other].city} finished with ${count(yards(b))} total yards. ${turns(a) === turns(b) ? "The turnover battle was even." : T[turns(a) < turns(b) ? t : other].name + " won the turnover battle " + Math.max(turns(a), turns(b)) + "–" + Math.min(turns(a), turns(b)) + "."}</p>${link("box/" + g.id, "Full box score")}</article></div>${panel(
      "More from " + period(g.week),
      games(g.week)
        .filter((x) => x !== g)
        .slice(0, 5)
        .map((x) => story(x))
        .join("") ||
        '<p class="pad">' + link("awards", "Award winners") + "</p>",
    )}</div>`
  );
}
function headlines(w) {
  const features = [];
  if (w === 16) features.push(link("awards/AFC", "Pro Bowl rosters announced"));
  if (w === 18)
    features.push(
      link("awards/ap", "All-Pro teams announced"),
      link("playoffs", "Playoff field set"),
    );
  if (w === 21)
    features.push(link("awards/NFC", "Pro Bowl replacements named"));
  for (const [k, rows] of Object.entries(d.awards || {})) {
    if (w !== (k === "Super Bowl MVP" ? 22 : 21)) continue;
    const p = rows[0];
    features.push(
      p.id && d.players[p.id]
        ? player(p.id) + " wins " + link("awards", k)
        : link("awards", esc(p.name) + " wins " + k),
    );
  }
  return features.map((f) => '<div class="list">' + f + "</div>").join("");
}
function moveText(x) {
  const p = d.players[x.id];
  if (!p?.name) return esc(x.text);
  const at = x.text.indexOf(p.name);
  if (at < 0) return esc(x.text) + " · " + player(x.id);
  return (
    esc(x.text.slice(0, at)) +
    player(x.id) +
    esc(x.text.slice(at + p.name.length))
  );
}
function offseasonReport(t) {
  const year = d.off?.year || d.year;
  const moves = d.log.filter(
    (x) =>
      x.year === year &&
      !x.stage?.startsWith("Week ") &&
      (t === "all" || x.t === t),
  );
  if (!moves.length) return "";
  const sections = [
    ["Coaching carousel", ["Coaching"]],
    ["Retirements", ["Retirement", "Retire"]],
    [
      "Market moves",
      [
        "Signing",
        "Trade",
        "Release",
        "Extension",
        "Tag",
        "Restructure",
        "Re-sign",
      ],
    ],
    ["Draft room", ["Draft", "Draft trade", "UDFA"]],
    ["Biggest rating changes", ["Development"]],
  ];
  const reports = sections
    .map(([title, types]) => {
      const items = moves.filter((x) => types.includes(x.type)).reverse();
      if (!items.length) return "";
      if (types.includes("Development"))
        items.sort((a, b) => change(b) - change(a));
      function change(x) {
        const m = x.text.match(/(\d+) → (\d+)/);
        return m ? Math.abs(+m[1] - m[2]) : 0;
      }
      return `<details><summary>${title} · ${count(items.length)}</summary>${items
        .slice(0, 10)
        .map(
          (x) =>
            `<div class="list">${x.t ? club(x.t, true) : ""}<div><small>${esc(x.type)}</small><p>${moveText(x)}</p></div></div>`,
        )
        .join("")}</details>`;
    })
    .join("");
  return reports
    ? panel(
        year + " offseason report",
        reports,
        link("offseason/log/" + t, "All moves"),
      ) + "<br>"
    : "";
}
function news(w, t = "all") {
  if (!(w >= 1 && w <= d.current)) w = d.current;
  const list = games(w)
    .filter((g) => t === "all" || [g.home, g.away].includes(t))
    .sort((a, b) => b.as + b.hs - a.as - a.hs);
  const prior = d.games.filter((g) => g.week <= w);
  const ranks = standings(prior).S;
  const power = (s) => s.pct * 30 + (s.pf - s.pa) / (s.rec.n || 1) + s.sos * 8;
  const ranked = ABBRS.slice().sort(
    (a, b) => power(ranks[b]) - power(ranks[a]),
  );
  const best = games(w)
    .flatMap((g) => [g.home, g.away].map((t) => ({ ...star(g, t), t })))
    .filter((x) => x.id)
    .sort((a, b) => b.v - a.v);
  const menu = `<div class="actions"><select id="archive" aria-label="News week">${Array.from({ length: d.current }, (_, i) => `<option value="${i + 1}" ${i + 1 === w ? "selected" : ""}>${period(i + 1)}</option>`).join("")}</select><select id="filter" aria-label="News team"><option value="all">All teams</option>${ABBRS.map((a) => `<option ${a === t ? "selected" : ""} value="${a}">${T[a].name}</option>`).join("")}</select></div>`;
  return (
    head("League news", "Week in review", menu) +
    shelf +
    (viewing
      ? ""
      : (w === d.current ? offseasonReport(t) : "") + newsMoves(w, t)) +
    `<div class="grid wide"><div>${list.length ? hero(list[0]).replace("#box/", "#story/").replace("Box score", "Read story") : '<p class="panel pad">No games for this club.</p>'}${panel("Headlines", headlines(w) + list.map((g) => story(g)).join(""))}${milestones(w, t)}${reports(w, t)}${weekNotes(w)}</div><div>${panel(
      "Players of the week",
      best
        .slice(0, 4)
        .map(
          (x) =>
            `<div class="list">${logo(x.t)}<div><b>${player(x.id)}</b><br>${x.text}</div></div>`,
        )
        .join(""),
    )}<br>${panel(
      "Power rankings",
      table(
        ["Club", "Record", "Diff"],
        ranked.map((a, i) => [
          i + 1 + ". " + team(a),
          recStr(ranks[a].rec),
          ranks[a].pf - ranks[a].pa,
        ]),
      ),
    )}</div></div>`
  );
}
function milestones(w, filter = "all") {
  if (w > 18) return "";
  const before = totals(d.games.filter((g) => g.week < w));
  const current = totals(games(w));
  const thresholds = {
    pass: [4000, 5000],
    ry: [1000, 1500, 2000],
    yards: [1000, 1500, 2000],
    sack: [15, 20],
  };
  const events = [];
  for (const r of Object.values(current)) {
    if (filter !== "all" && r.t !== filter) continue;
    for (const [k, levels] of Object.entries(thresholds)) {
      const prev = before[r.id]?.[k] || 0;
      for (const level of levels)
        if (prev < level && prev + r[k] >= level)
          events.push(
            `<div class="list">${logo(r.t)}<span>${player(r.id)} reaches ${level.toLocaleString("en-US")} ${categories[k].toLowerCase()} this season.</span></div>`,
          );
    }
  }
  return events.length ? panel("Milestones", events.join("")) : "";
}
function reports(w, t) {
  const entries = (d.reports?.[w] || []).filter(
    ([id, a]) => d.players[id] && (t === "all" || t === a),
  );
  return entries.length
    ? panel(
        "Injury report · " + period(w),
        table(
          ["Player", "Club", "Injury", "Status"],
          entries.map(([id, a, k, v]) => [player(id), team(a), esc(k), esc(v)]),
        ),
      )
    : "";
}
function weekNotes(w) {
  const latest = standings(d.games.filter((g) => g.week <= w));
  const streaks = [];
  for (const [t, s] of Object.entries(latest.S)) {
    const last = s.games.at(-1)?.r;
    if (last === 0.5) continue;
    let n = 0;
    for (const x of s.games.slice().reverse()) {
      if (x.r !== last) break;
      n++;
    }
    if (n >= 4) streaks.push([t, n, last ? "wins" : "losses"]);
  }
  return (
    panel(
      "Playoff picture",
      ["AFC", "NFC"]
        .map(
          (c) =>
            `<div class="pad"><h3>${c}</h3>${latest.seeds[c].map((a, i) => `<a href="#team/${a}" class="seed">${i + 1}. ${club(a, true)}</a>`).join("")}</div>`,
        )
        .join(""),
    ) +
    (w <= 18 && streaks.length
      ? panel(
          "Active streaks",
          streaks
            .sort((a, b) => b[1] - a[1])
            .map(
              ([t, n, k]) =>
                `<div class="list">${team(t)}<b>${n} straight ${k}</b></div>`,
            )
            .join(""),
        )
      : "")
  );
}
function run(options) {
  busy = true;
  message("Preparing " + yearOf(d) + "…");
  worker.postMessage({ state: d, ...options });
}
function capTable(t) {
  const y = yearOf(d),
    { limit, payroll, dead, space } = finances(d, t);
  return (
    panel(
      y + " salary cap",
      tiles({
        "Adjusted cap": money(limit),
        [d.off ? "Top 51" : "Payroll"]: money(payroll),
        "Dead money": money(dead),
        "Projected room": money(space),
      }) +
        "<details><summary>Contracts and future charges</summary>" +
        table(
          ["Player", ...Array.from({ length: 5 }, (_, i) => y + i), "Source"],
          teamPlayers(d, t)
            .sort((a, b) => hit(b, y) - hit(a, y))
            .map((p) => [
              player(p.id),
              ...Array.from({ length: 5 }, (_, i) =>
                p.deal?.rows[y + i] ? money(hit(p, y + i)) : "—",
              ),
              esc(p.deal?.source),
            ]),
        ) +
        '</details><p class="pad muted">Projected ledger. Original dead money, adjustments and conditional bonuses may be incomplete. Negative room requires moves.</p>',
    ) + "<br>"
  );
}
function playerDeal(p) {
  const a = p.deal;
  if (!a) return "";
  return (
    panel(
      "Contract · " + esc(a.source),
      tiles({
        "Annual value": money(a.apy),
        Guarantees: money(a.guaranteed),
        Through: a.end,
      }) +
        table(
          ["Season", "Cap", "Base", "Bonus share", "Guaranteed salary", "Cash"],
          Object.entries(a.rows).map(([y, v]) => [
            y + (+y > a.end ? " · Void" : ""),
            ...v.map(money),
          ]),
        ),
    ) + "<br>"
  );
}
async function openSeason(year, route = "home") {
  busy = true;
  try {
    const base = viewing || d;
    const data = base.archive.find((a) => a.year === year);
    const stream = new Blob([data.bytes])
      .stream()
      .pipeThrough(new DecompressionStream("gzip"));
    const snapshot = await new Response(stream).json();
    viewing = base;
    d = {
      ...base,
      ...snapshot,
      off: null,
      current: 22,
      week: year === 2026 ? base.baseWeek : 0,
      staffDate: String(year),
    };
    location.hash = route;
    render();
  } catch (e) {
    message("Cannot open this archive. " + e.message);
  } finally {
    busy = false;
  }
}
function seasonList() {
  return (
    head(
      "Universe history",
      "Seasons",
      "<button data-export>Open " + d.year + " in Playoff Predictor ↗</button>",
    ) +
    '<div class="commandbar">' +
    link("records", "Record book") +
    link("hall", "Hall of Fame") +
    link("leaders/pass/career", "Career leaders") +
    "</div>" +
    shelf
  );
}
function activity(filter = "all", limit = 160) {
  const events = d.log
    .filter((x) => filter === "all" || x.t === filter)
    .slice(-limit)
    .reverse();
  return panel(
    "League transactions",
    events
      .map(
        (x) =>
          `<div class="list"><div><small>${x.year} · ${esc(x.stage)} · ${esc(x.type)}</small><p>${moveText(x)}</p></div>${x.t ? team(x.t) : ""}</div>`,
      )
      .join("") || '<p class="pad">No moves recorded yet.</p>',
    `<select id="activityTeam" aria-label="Filter moves"><option value="all">All teams</option>${ABBRS.map((t) => `<option ${t === filter ? "selected" : ""}>${t}</option>`).join("")}</select>`,
  );
}
function watch() {
  const list = Object.values(d.players)
    .filter((p) => p.t && p.status !== "Former" && p.age >= 28)
    .map((p) => [p, retirementOdds(d, p)])
    .sort((a, b) => b[1] - a[1])
    .slice(0, 60);
  return panel(
    "Retirement watch",
    table(
      ["Player", "Team", "Age", "Pos", "OVR", "Odds"],
      list.map(([p, odds]) => [
        player(p.id),
        team(p.t),
        p.age,
        p.role,
        p.ovr,
        Math.round(100 * odds) + "%",
      ]),
    ),
  );
}
function mockClick(b) {
  mockError = "";
  try {
    if (b.dataset.mock === "start") {
      clearFind();
      mock = startMock(d, {
        team: $("#mockTeam").value,
        rounds: +$("#mockRounds").value,
        seed: crypto.getRandomValues(new Uint32Array(1))[0],
      });
    } else if (b.dataset.mock === "new") mock = null;
    else if (b.dataset.mock === "finish") finishMock(mock);
    else {
      clearFind();
      pickMock(mock, b.dataset.id);
    }
  } catch (e) {
    mockError = e.message;
  }
  render();
  scrollTo(0, 0);
}
function boardView() {
  const year = d.year + 1;
  const o = d.off,
    order = o?.order || draftOrder(d, year);
  const board = o?.board || buildBoard(d, d.league, year);
  const drafted = new Set(order.filter((p) => p.id).map((p) => p.id));
  const active = o?.phase === "Draft";
  const current = order.find((x) => !x.id);
  const selected = order.filter((x) => x.id);
  const remaining = board.filter((x) => !drafted.has(x.id));
  const real = scouted(d.league),
    first = year === 2027;
  // Timelines saved before the real rankings can still switch to them.
  const upgrade =
    first && !real && !d.boards?.[2027] && !selected.length
      ? `<section class="panel pad"><h2>Use the real 2027 class</h2><p>This universe was saved before real scouting rankings were added. Switch its draft board to them. New universes have them already.</p><button class="primary" data-realboard>Use real rankings</button></section>`
      : "";
  const importPanel =
    o && !selected.length && year <= 2030
      ? `<details class="panel"><summary>Import a ranked board</summary><div class="pad"><p>Paste one name per line or upload a CSV with name and college. Matching eligible underclassmen enter this class. Unmatched names are skipped. Add a college to distinguish duplicate names.</p><input type="file" accept=".csv,.txt" id="boardFile" aria-label="Board CSV"><textarea id="boardText" rows="4" placeholder="Name,College"></textarea><button data-import>Match prospects</button><p id="notice" aria-live="polite"></p></div></details>`
      : "";
  const list = panel(
    "Prospect board",
    prospectTable(remaining, {
      esc,
      table,
      status: prospectStatus,
      action: active
        ? (p) =>
            `<button data-step="pick" data-pick="${p.id}">Draft #${current.pick}</button>`
        : null,
    }),
  );
  // Every club still to pick, with how many picks come before its turn.
  const open = order.filter((x) => !x.id);
  const turns = active
    ? ABBRS.map((t) => [t, open.findIndex((x) => x.t === t)]).filter(
        ([, n]) => n > 0,
      )
    : [];
  const jump = turns.length
    ? `<label class="jumpTeam">Sim until this team picks<select id="draftTeam"><option value="">Choose a team</option>${turns.map(([t, n]) => `<option value="${n}">${esc(T[t].name)} · #${open[n].pick}</option>`).join("")}</select></label>`
    : "";
  const about =
    first && (real || d.boards?.[2027])
      ? 'Real 2027 prospects, ranked from <a class="link" href="https://www.drafttek.com/2027-NFL-Draft-Big-Board/Top-NFL-Draft-Prospects-2027-Page-1.asp" target="_blank" rel="noopener">Drafttek’s big board</a>. “Undecided” players haven’t announced yet.'
      : year <= 2030
        ? "Real college players from the 2026 FBS roster. Nobody has published rankings this far out, so the order is a projection."
        : "Fictional class generated from the college sample.";
  return `<p class="panel pad">${about} Traded picks are current through ${esc(d.league.tradeDate)}. Compensatory picks aren’t included.</p>${upgrade}${importPanel}
 ${active ? `<div class="panel pad"><div class="label">On the clock · Round ${current.round}</div><h2>#${current.pick} ${club(current.t)} ${current.via !== current.t ? "via " + current.via : ""}</h2><div class="actions"><button class="primary" data-step="pick">Sim next pick →</button><button data-step="step">Finish draft</button></div>${jump}</div>` : ""}
 <div class="grid wide"><div>${list}</div>${panel(
   "Draft order",
   table(
     ["Pick", "Club", "Selection"],
     order.map((s) => [
       "R" + s.round + " · " + s.pick,
       club(s.t, true) +
         (s.via !== s.t ? " via " + s.via : s.comp ? " · Comp" : ""),
       s.id ? player(s.id) : "—",
     ]),
   ),
 )}</div>`;
}
function hiringReport() {
  const moves = d.coaching?.moves || [];
  if (!moves.length)
    return panel(
      "Coaching hires",
      '<div class="pad">After the Super Bowl, enter the offseason to see who changed jobs and why.</div>',
    );
  const year = moves.at(-1).year;
  const rows = moves.filter((x) => x.year === year);
  const hiringList = (items) =>
    items
      .map(
        (x) =>
          `<div class="list"><div><small>${esc(x.t)} · ${esc(x.k)}</small><br><b>${esc(x.n)}</b>${d.coaching.generated?.includes(x.n) ? " · Fictional" : ""}<br><small>From ${esc(x.source)}${x.prior ? " · " + esc(x.prior) : ""}</small><br>${esc(x.why)}</div>${team(x.t)}</div>`,
      )
      .join("");
  const heads = rows.filter((x) => x.k === "HC"),
    coords = rows.filter((x) => x.k !== "HC");
  return (
    panel(
      year + " head coaching hires · " + heads.length,
      hiringList(heads) || '<p class="pad">All head coaches returned.</p>',
    ) +
    `<details class="panel"><summary>Coordinator hires · ${coords.length}</summary>${hiringList(coords)}</details>`
  );
}
function offseasonPage(section = "overview", filter = "all") {
  const o = d.off,
    yr = d.year + 1;
  const menu = sub(
    {
      "offseason/overview": "Overview",
      "offseason/draft": "Draft room",
      "offseason/mock": "Mock draft",
      "offseason/watch": "Retirement watch",
      "offseason/staff": "Coaches",
      "offseason/cap": "Cap tracker",
      "offseason/log": "Moves",
    },
    "offseason/" + section,
  );
  const top = head(yr + " league year", "Offseason center") + menu;
  let control = "";
  if (o)
    control = `<section class="panel pad offseason"><div class="label">${o.year} · Next event</div><h2>${o.phase}</h2><div class="actions">${o.phase === "Draft" ? `<a class="link" href="#offseason/draft">Make a pick →</a>` : ""}<button data-step="step" class="primary">${o.phase === "Draft" ? "Sim remaining draft" : "Run " + o.phase} →</button><button data-step="finish">Finish offseason</button></div></section>`;
  else if (d.current === 22)
    control =
      '<div class="panel pad"><button class="primary" data-hub>Enter offseason →</button></div>';
  else if (section !== "mock")
    control =
      '<div class="panel pad">Season in progress. ' +
      link("home", "Return to season controls") +
      "</div>";
  let content = "";
  if (section === "draft") content = boardView();
  else if (section === "mock")
    content = mockPage(d, mock, {
      esc,
      panel,
      table,
      club,
      status: prospectStatus,
      error: mockError,
    });
  else if (section === "watch")
    content =
      o && stages.indexOf(o.phase) >= 2
        ? panel(
            "Retirement announcements",
            d.log
              .filter((x) => x.year === yr && x.type === "Retirement")
              .map(
                (x) =>
                  `<div class="list">${player(x.id)}<span>${esc(x.text)}</span></div>`,
              )
              .join(""),
          )
        : watch();
  else if (section === "log") content = activity(filter, 1000);
  else if (section === "cap")
    content = panel(
      yearOf(d) + " projected cap",
      table(
        ["Team", "Limit", "Payroll", "Dead", "Space"],
        ABBRS.map((t) => {
          const f = finances(d, t);
          return [
            team(t),
            money(f.limit),
            money(f.payroll),
            money(f.dead),
            money(f.space),
          ];
        }),
      ),
    );
  else if (section === "staff")
    content =
      hiringReport() +
      panel(
        "Coaching tree",
        table(
          ["Coach", "Mentor", "From", "To", "Year"],
          d.tree
            .slice()
            .reverse()
            .map((x) => [esc(x.coach), esc(x.mentor), x.from, x.to, x.year]),
        ),
      ) +
      panel(
        "Former coaches · " + count(d.bank.length),
        table(
          ["Coach", "Last role", "Position"],
          d.bank
            .slice()
            .reverse()
            .map((c) => c.map(esc)),
        ),
      );
  else
    content = `<div class="grid wide"><div>${activity("all", 24)}</div><div>${panel("League calendar", stages.map((s, i) => `<div class="list"><b>${s}</b><small>${!o ? "Upcoming" : o.phase === s ? "Next" : i < stages.indexOf(o.phase) ? "Complete" : "Upcoming"}</small></div>`).join(""))}${controls()}</div></div>`;
  if (section === "overview" && d.off?.phase === "Retirements")
    control += panel(
      "Coaching changes",
      '<div class="pad">' +
        link("offseason/staff", "See new hires and why they were chosen") +
        "</div>",
    );
  return top + control + content;
}

function newsMoves(w, t) {
  const events = d.log.filter(
    (x) =>
      x.year === d.year &&
      x.stage === "Week " + w &&
      (t === "all" || t === x.t) &&
      ["Trade", "Injury", "Holdout", "Request"].includes(x.type),
  );
  if (!events.length) return "";
  return (
    panel(
      "Around the league",
      events
        .slice(0, 4)
        .map(
          (x) =>
            `<div class="list">${club(x.t, true)}<span>${moveText(x)}</span></div>`,
        )
        .join(""),
      link("offseason/log", "All moves"),
    ) + "<br>"
  );
}
