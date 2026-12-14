import { checkpoint } from "./local.mjs";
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
  news: "News",
  leaders: "Leaders",
  playoffs: "Playoffs",
  awards: "Awards",
};
let d,
  st,
  stats,
  fresh,
  busy = false;
const logo = (t) =>
  `<img class="logo" alt="" src="marks/${{ LA: "lar", WAS: "wsh" }[t] || t.toLowerCase()}.png">`;
const club = (t, short = false) =>
  `<span class="team">${logo(t)}${short ? t : T[t].name}</span>`;
const team = (t) => `<a href="#team/${t}">${club(t)}</a>`;
const player = (id) => `<a href="#player/${id}">${esc(d.players[id].name)}</a>`;
const panel = (title, body, link = "") =>
  `<section class="panel"><h2>${title}${link}</h2>${body}</section>`;
const link = (url, label) => `<a class="link" href="#${url}">${label} →</a>`;
const table = (cols, rows) =>
  `<div class="scroll"><table><thead><tr>${cols.map((c) => "<th>" + c + "</th>").join("")}</tr></thead><tbody>${rows.map((r) => "<tr>" + r.map((v) => "<td>" + (v ?? "—") + "</td>").join("") + "</tr>").join("")}</tbody></table></div>`;
const tiles = (items) =>
  `<div class="tile">${Object.entries(items)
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
  g.real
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
  return `<a class="hero" href="#box/${g.id}" style="--a:${T[a].bg};--b:${T[b].bg}"><div class="row"><span class="label">${period(g.week)} &nbsp; / &nbsp; ${g.date || "Postseason"}</span>${mark(g)}</div>
 <div class="match"><div class="club">${logo(a)}${T[a].name}</div><div><small>${tag(g)}</small><div class="number">${g.hs == null ? "VS" : g.as + " – " + g.hs}</div></div><div class="club">${logo(b)}${T[b].name}</div></div>
 <div class="row"><b>${g.hs == null ? "Matchup" : g.hs === g.as ? "Overtime draw" : g.week === 22 ? T[winner(g)].name + " win Super Bowl LXI" : T[g.as > g.hs ? a : b].name + " win by " + Math.abs(g.hs - g.as)}</b><small>${g.hs == null ? "Preview" : "Box score"} →</small></div></a>`;
}
function controls() {
  const done = d.current >= rules.end;
  return `<section class="panel pad controls"><div class="row"><span class="label">Season controls</span><small>2026</small></div><h1>${done ? "Season complete" : period(d.current + 1)}</h1>
 <p class="muted">${done ? "Review the season or start a new one." : (d.current >= 18 ? [6, 4, 2, 1][d.current - 18] : games(d.current + 1).length) + (d.current === 21 ? " game ahead" : " games ahead")} · Seed ${esc(d.seed)}</p>
 <div class="track">${Array.from({ length: rules.end }, (_, i) => `<i class="${i < d.week ? "done" : i < d.current ? "future" : ""}"></i>`).join("")}</div>
 ${done ? "" : `<button class="primary full" data-to="${d.current + 1}">Simulate ${period(d.current + 1)} →</button><div class="actions"><select aria-label="Jump destination" id="jump">${Array.from({ length: rules.end - d.current }, (_, i) => `<option value="${rules.end - i}">${period(rules.end - i)}</option>`).join("")}</select><button data-to="jump">Jump to</button></div>`}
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
  return panel(
    "League leaders",
    Object.entries(categories)
      .map(([key, title]) => {
        let r = Object.values(stats).sort(
          (a, b) => (b[key] || 0) - (a[key] || 0),
        )[0];
        return `<a href="#player/${r.id}" class="list"><span class="player">${logo(r.t)}<span><small>${title}</small><br>${esc(d.players[r.id].name)}</span></span><b>${r[key]}</b></a>`;
      })
      .join(""),
  );
}
function home() {
  const g = games(d.current).sort(
    (a, b) =>
      b.as +
      b.hs -
      2 * Math.abs(b.hs - b.as) -
      (a.as + a.hs - 2 * Math.abs(a.hs - a.as)),
  )[0];
  return (
    head(
      "2026 season  /  " + period(d.current) + " complete",
      "League dashboard",
      `<small>Real data through ${d.asOf} · Week ${d.week}</small>`,
    ) +
    `<div class="grid wide">${hero(g)}${controls()}</div><div class="grid three">${["AFC", "NFC"].map((c) => panel(c + " playoff picture", standingsTable(st.order[c].slice(0, 7), true), link("standings/conf", "Full standings"))).join("")}${leaders()}</div>${panel(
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
const groups = {
  Passing: {
    cmp: "Cmp",
    att: "Att",
    pass: "Yds",
    ptd: "TD",
    int: "INT",
    taken: "Sacked",
    lost: "Yds lost",
  },
  Rushing: { rush: "Car", ry: "Yds", rtd: "TD" },
  Receiving: { rec: "Rec", tgt: "Tgt", yards: "Yds", td: "TD" },
  Defense: {
    tkl: "Tkl",
    solo: "Solo",
    ast: "Ast",
    tfl: "TFL",
    sack: "Sacks",
    hit: "Hits",
    pick: "INT",
    pd: "PD",
    ff: "FF",
    fr: "FR",
    dtd: "TD",
  },
  Kicking: { fg: "FG", fga: "Att", xp: "XP", xpa: "Att" },
  Punting: { punt: "Punts", puntY: "Yds", inside: "In 20" },
  Returns: { kr: "KR", ky: "KR yds", pr: "PR", py: "PR yds", sttd: "TD" },
  Discipline: { fum: "Lost fumbles", pen: "Pen", penalty: "Yds" },
};
function lines(entries, first = "Player") {
  return Object.entries(groups)
    .map(([name, cols]) => {
      const keys = Object.keys(cols);
      const rows = entries
        .filter(([, l]) => keys.some((k) => l[k]))
        .sort((a, b) => (b[1][keys[0]] || 0) - (a[1][keys[0]] || 0));
      return !rows.length
        ? ""
        : panel(
            name,
            table(
              [first, ...Object.values(cols)],
              rows.map(([label, l]) => [label, ...keys.map((k) => l[k] || 0)]),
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
  if (!g.box) return html + standingsTable(pair);
  const sides = pair.map((t) => g.box[t]);
  const data = sides.map(({ total: x, time }) => [
    x.pass + x.ry + (x.lost || 0),
    x.pass + (x.lost || 0),
    x.ry,
    (x.int || 0) + (x.fum || 0),
    x.sack || 0,
    (x.pen || 0) + " / " + (x.penalty || 0),
    Math.floor(time / 60) + ":" + String(time % 60).padStart(2, "0"),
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
        ].map((k, i) => [k, ...data.map((s) => s[i])]),
      ),
    ) +
    `<div class="grid">${pair.map((t) => `<div>${head(period(g.week), team(t))}${lines(Object.entries(g.box[t].lines).map(([i, l]) => [player(i), l]))}</div>`).join("")}</div>`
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
    )}<br>${panel(
      "Staff · " + esc(d.staffDate),
      table(
        ["Coach", "Title"],
        d.staff[t].map(([n, r]) => [esc(n), esc(r)]),
      ),
    )}</div></div>`
  );
}
function playerPage(id) {
  const p = d.players[id];
  if (!Object.hasOwn(d.players, id)) return teamPage();
  let entries = [];
  for (const g of d.games)
    for (const [t, b] of Object.entries(g.box || {}))
      if (b.lines[id])
        entries.push([
          `<a href="#box/${g.id}">${period(g.week)} · ${t} vs ${t === g.home ? g.away : g.home}</a> ${mark(g)}`,
          b.lines[id],
        ]);
  return (
    head(p.role + " / " + (p.designation || p.status), esc(p.name), team(p.t)) +
    tiles({
      Overall: p.ovr,
      Age: p.age,
      College: esc(p.college) || "—",
      Draft: p.pick ? p.year + " • #" + p.pick : "—",
      Height: p.height ? p.height + " in" : "—",
      Weight: p.weight ? p.weight + " lb" : "—",
      Birth: esc(p.birth) || "—",
      "Draft round": esc(p.round) || "—",
      "Real snaps": p.snaps,
      Injury: esc(p.injury) || "—",
    }) +
    "<br>" +
    honorsList(id) +
    panel(
      "Estimated ratings",
      tiles(p.attributes) +
        '<p class="pad muted">Production and playing time through ' +
        d.asOf +
        " inform these estimates. Blocking and specialist grades rely heavily on workload and depth.</p>",
    ) +
    head("2026", "Game log") +
    lines(
      [
        ["Regular season", stats[id] || {}],
        ["Postseason", totals(d.games.filter((g) => g.week > 18))[id] || {}],
        ...entries,
      ],
      "Game",
    )
  );
}
function render() {
  let [page = "home", arg, scope] = location.hash.slice(1).split("/");
  if (!page) page = "home";
  if (page === "standings" && !["div", "conf", "all"].includes(arg))
    arg = "div";
  if (page === "awards" && !["honors", "AFC", "NFC", "ap"].includes(arg))
    arg = "honors";
  st = standings(d.games);
  stats = totals(d.games.filter((g) => g.week <= 18));
  $("#nav").innerHTML = Object.entries(tabs)
    .map(
      ([p, l]) =>
        `<a href="#${p}" class="${(page === "story" ? "news" : page === "box" ? "scores" : page === "player" ? "team" : page) === p ? "on" : ""}">${l}</a>`,
    )
    .join("");
  $("#ticker").innerHTML = games(d.current).map(ticker).join("");
  const w = Number(arg) || d.current;
  const pages = {
    home,
    news: () => news(+arg, scope),
    story: () =>
      story(
        d.games.find((g) => g.id === arg && g.box) || games(d.current)[0],
        true,
      ),
    leaders: () => leaderPage(arg, scope),
    awards: () => awards(arg),
    playoffs: bracket,
    standings: () => standingsPage(arg),
    team: () => teamPage(arg),
    player: () => playerPage(arg),
    box: () => box(arg),
    scores: () =>
      head(
        "2026 season",
        "Scores & schedule",
        `<select id="week" aria-label="Week">${Array.from({ length: Math.max(18, d.current) }, (_, i) => `<option value="${i + 1}" ${w === i + 1 ? "selected" : ""}>${period(i + 1)}</option>`).join("")}</select>`,
      ) + `<div class="grid three">${games(w).map(fixture).join("")}</div>`,
  };
  main.innerHTML = (Object.hasOwn(pages, page) ? pages[page] : home)();
  scrollTo(0, 0);
}
const load = async () => {
  let r = await fetch("season.json", { cache: "no-store" });
  if (!r.ok) throw Error("Snapshot unavailable");
  return r.json();
};
const worker = new Worker("./worker.mjs", { type: "module" });
function message(text) {
  $("#progress").hidden = false;
  $("#progress").textContent = text;
}
function failed(e) {
  busy = false;
  message("Simulation stopped. " + e.message);
  render();
}
worker.onerror = failed;
worker.onmessage = ({ data }) => {
  if (data.error) return failed({ message: data.error });
  if (data.week) {
    message("Simulating 2026 · " + period(data.week));
    $("#progress").innerHTML +=
      `<progress max="${rules.end}" value="${data.week}"></progress>`;
    return;
  }
  d = data.state;
  busy = false;
  $("#progress").hidden = true;
  render();
  save();
};
function save() {
  checkpoint(d).catch(() =>
    message("Could not save on this device. Keep this tab open."),
  );
}
function simulate(to) {
  busy = true;
  message("Preparing 2026…");
  worker.postMessage({ state: d, to });
}
function reset(seed) {
  d = structuredClone(fresh);
  d.seed = seed;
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
      ". The feed refreshes twice a day.";
    form.elements.seed.value = String(
      crypto.getRandomValues(new Uint32Array(1))[0],
    );
    dialog.showModal();
  }
};
main.onchange = (e) => {
  if (["archive", "filter"].includes(e.target.id))
    location.hash = "news/" + $("#archive").value + "/" + $("#filter").value;
  if (e.target.id === "leaders")
    location.hash =
      "leaders/" +
      e.target.value +
      "/" +
      (location.hash.endsWith("post") ? "post" : "reg");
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
    if (!fresh) message("Offline. Playing your saved season.");
    else if (fresh.asOf !== old.asOf)
      message(
        "A newer snapshot is available for new seasons. Your saved season is unchanged.",
      );
  } else {
    d = structuredClone(fresh);
    d.current = d.week;
    d.seed = "2026";
    if (d.week >= 16) simulate(d.week);
  }
  render();
} catch (e) {
  main.textContent = "Could not load the league. " + e.message;
}

function bracket() {
  const s = st.seeds;
  let html = head(
    "Road to Super Bowl LXI",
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
      "Super Bowl LXI · Neutral site",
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
  if (!["reg", "post"].includes(scope)) scope = "reg";
  if (!Object.hasOwn(fields, key)) key = "pass";
  const data =
    scope === "post" ? totals(d.games.filter((g) => g.week > 18)) : stats;
  const rows = Object.values(data)
    .filter((r) => r[key] > 0)
    .sort((a, b) => b[key] - a[key]);
  return (
    head(
      "2026 statistics",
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
      },
      "leaders/" + key + "/" + scope,
    ) +
    panel(
      fields[key],
      rows.length
        ? table(
            ["Player", "Team", "Pos", "GP", fields[key], "Per game"],
            rows.map((r, i) => [
              i + 1 + ". " + player(r.id),
              team(r.t),
              d.players[r.id].role,
              r.gp,
              r[key],
              (r[key] / r.gp).toFixed(1),
            ]),
          )
        : '<p class="pad">No stats yet for this category.</p>',
    )
  );
}
function awards(mode = "honors") {
  let html =
    head("2026 season", "Awards & honors") +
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
        "2026 honors",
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
        r.pass + " passing yards and " + (r.ptd || 0) + " TD",
      );
    if (r.ry)
      add(
        r.ry / 24 + 2 * (r.rtd || 0),
        r.ry + " rushing yards and " + (r.rtd || 0) + " TD",
      );
    if (r.yards)
      add(
        r.yards / 24 + 2 * (r.td || 0),
        r.rec + " catches for " + r.yards + " yards and " + (r.td || 0) + " TD",
      );
    if (r.sack) add(2.5 * r.sack, r.sack + " sack" + (r.sack === 1 ? "" : "s"));
    if (r.pick)
      add(3.6 * r.pick, r.pick + " interception" + (r.pick === 1 ? "" : "s"));
    if (r.fg) add(1.2 * r.fg, r.fg + " field goals");
  }
  return plays.sort((a, b) => b.v - a.v)[0];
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
    (g.week === 22 ? " to win Super Bowl LXI" : "");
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
    `<div class="grid wide"><div>${hero(g)}<article class="panel pad"><p>${player(x.id)} led the way for the ${team(t)} with ${x.text}. ${player(y.id)} finished with ${y.text} for the ${team(other)}.</p><p>${T[t].city} totaled ${yards(a)} yards of offense, including ${a.ry || 0} on the ground. ${T[other].city} finished with ${yards(b)} total yards. ${turns(a) === turns(b) ? "The turnover battle was even." : T[turns(a) < turns(b) ? t : other].name + " won the turnover battle " + Math.max(turns(a), turns(b)) + "–" + Math.min(turns(a), turns(b)) + "."}</p>${link("box/" + g.id, "Full box score")}</article></div>${panel(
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
      link("awards", esc(p.name || d.players[p.id].name) + " wins " + k),
    );
  }
  return features.map((f) => '<div class="list">' + f + "</div>").join("");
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
    .sort((a, b) => b.v - a.v);
  const menu = `<div class="actions"><select id="archive" aria-label="News week">${Array.from({ length: d.current }, (_, i) => `<option value="${i + 1}" ${i + 1 === w ? "selected" : ""}>${period(i + 1)}</option>`).join("")}</select><select id="filter" aria-label="News team"><option value="all">All teams</option>${ABBRS.map((a) => `<option ${a === t ? "selected" : ""} value="${a}">${T[a].name}</option>`).join("")}</select></div>`;
  return (
    head("League news", "Week in review", menu) +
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
