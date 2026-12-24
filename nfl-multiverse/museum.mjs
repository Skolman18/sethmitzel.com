import { categories, numbers, hallRules } from "./history-rules.mjs";
import { ABBRS, T, recStr } from "./standings.mjs";
import { money } from "./finance.mjs";
import { careerTables, honors as chips } from "./profile.mjs";

let worker,
  last,
  serial = 0;
import { count as fmt } from "./format.mjs";
const modes = {
  game: "Single game",
  season: "Single season",
  career: "Career",
};
const names = {
  WC: "Wild Card",
  DIV: "Divisional",
  CON: "Conference",
  SB: "Super Bowl",
};
export const shelf =
  '<div id="museum" class="museum" aria-live="polite"></div>';
export function museum(d, page, arg, scope, ui) {
  const node = document.querySelector("#museum");
  if (!node) return;
  if (!["news", "home"].includes(page))
    node.innerHTML = '<p class="muted">Loading history…</p>';
  const { panel, head, table, tiles, sub, club, link, player, esc } = ui;
  const id = ++serial;
  if (page === "records") {
    if (!Object.hasOwn(modes, arg)) arg = "season";
    if (!ABBRS.includes(scope)) scope = "NFL";
  }
  if (page === "news") {
    if (!(arg >= 1 && arg <= d.current)) arg = d.current;
    arg = +arg;
    scope ||= "all";
  }
  if (page === "player") scope = d.players[arg].name;
  const stats = {
    ...categories,
    tkl: "Tackles",
    ky: "Kick returns",
    py: "Punt returns",
    ff: "Forced fumbles",
    puntY: "Punting yards",
  };
  if (page === "leaders" && !Object.hasOwn(stats, arg)) arg = "pass";
  worker ??= new Worker("./history-worker.mjs", { type: "module" });
  const state =
    last === d
      ? undefined
      : {
          year: d.year,
          week: d.week,
          current: d.current,
          players: d.players,
          staff: d.staff,
          reports: d.reports,
          archive: d.archive,
          games: d.games,
          seed: d.seed,
          pro: d.pro,
          ap: d.ap,
          awards: d.awards,
        };
  last = d;
  worker.postMessage({ id, page, arg, scope, d: state });
  const show = (pid, name) =>
    Object.hasOwn(d.players, pid) ? player(pid) : esc(name);
  const tag = (s) =>
    '<span class="tag ' +
    (s === "Real" ? "" : "sim") +
    '">' +
    esc(s) +
    "</span>";
  const recordTable = (fields, mode) =>
    '<div class="marksGrid">' +
    table(
      ["Category", "Record", "Holder", "Season"],
      Object.entries(categories).map(([key, label]) => {
        const [n, pid, name, y, w, t, g] = fields[key];
        return [
          label,
          "<strong>" + fmt(n) + "</strong>",
          show(pid, name) + (t ? " · " + esc(t) : ""),
          y
            ? g && y === d.year
              ? link("box/" + g, y + (mode === "game" ? " · W" + w : ""))
              : y + (mode === "game" ? " · W" + w : "")
            : "Through 2025",
        ];
      }),
    ) +
    "</div>";
  function breaks(alerts) {
    return alerts
      .map(
        ({ scope, mode, k, old, next: [n, pid, name, y, w, t, g] }) =>
          '<div class="list recordAlert">' +
          club(t, true) +
          "<div><small>" +
          esc(scope) +
          " · " +
          y +
          " W" +
          w +
          " · " +
          modes[mode] +
          "</small><p>" +
          show(pid, name) +
          " sets the " +
          esc(scope) +
          " " +
          categories[k].toLowerCase() +
          " record with <b>" +
          fmt(n) +
          "</b>, passing " +
          esc(old[2]) +
          " (" +
          fmt(old[0]) +
          ").</p></div>" +
          (y === d.year
            ? link("box/" + g, "Box score")
            : link("history", "Seasons")) +
          "</div>",
      )
      .join("");
  }
  const board = (r) => {
    const select =
      '<select id="recordTeam" aria-label="Record book team"><option value="NFL">NFL · All time</option>' +
      ABBRS.map(
        (t) =>
          '<option value="' +
          t +
          '" ' +
          (t === scope ? "selected" : "") +
          ">" +
          T[t].city +
          " " +
          T[t].name +
          "</option>",
      ).join("") +
      "</select>";
    return (
      head("Regular season · Through " + d.year, "Record book", select) +
      sub(
        Object.fromEntries(
          Object.entries(modes).map(([k, v]) => [
            "records/" + k + "/" + scope,
            v,
          ]),
        ),
        "records/" + arg + "/" + scope,
      ) +
      panel(
        (scope === "NFL" ? "NFL · All time" : T[scope].name + " · Since 1999") +
          " / " +
          modes[arg],
        recordTable(r.fields, arg),
      ) +
      panel(
        "Record alerts",
        breaks(r.alerts) ||
          '<p class="pad">No new marks in this timeline for this category.</p>',
      ) +
      '<p class="muted">Records show the first or a representative holder of a tie. Franchise statistics start in 1999 and include relocations.</p>'
    );
  };
  function hall(classes) {
    const year = classes.find((c) => c.year === +arg) || classes[0];
    const rules =
      '<p class="pad muted">One player pool · ' +
      hallRules.players +
      " player finalists, one coach and one contributor. Players need five seasons played, a recognized honor and five full seasons out. Coaches wait one season. Contributors have no waiting period. Election requires " +
      hallRules.approval +
      '% approval. Votes are simulated from career achievements and time on the ballot. <a href="https://www.profootballhof.com/hall-of-famers/selection-process/">Selection rules ↗</a></p>';
    if (!year)
      return (
        head("Canton, Ohio", "Hall of Fame") +
        panel(
          "Class of " + (d.year + 1),
          '<p class="pad">Advance through the conference championships for this universe’s first class.</p>' +
            rules,
        )
      );
    const elected = year.slate.filter((x) => x.in);
    return (
      head(
        "Hall of Fame • Simulated ballot",
        "Class of " + year.year,
        link("history", "League history"),
      ) +
      sub(
        Object.fromEntries(classes.map((c) => ["hall/" + c.year, c.year])),
        "hall/" + year.year,
      ) +
      '<div class="induction">' +
      elected
        .map(
          (c) =>
            "<div><small>" +
            c.role +
            " · " +
            esc(c.pos || c.votes + "%") +
            "</small><h2>" +
            show(c.id, c.name) +
            "</h2><span>" +
            (c.role === "Contributor"
              ? "Elected"
              : c.first === year.year
                ? "First ballot"
                : "Eligible since " + c.first) +
            "</span></div>",
        )
        .join("") +
      "</div>" +
      panel(
        "Final ballot",
        table(
          ["Finalist", "Category", "Résumé", "Approval", "Result"],
          year.slate.map((c) => [
            show(c.id, c.name),
            c.role,
            c.score,
            c.votes + "%",
            c.in ? "Elected" : "Finalist",
          ]),
        ) + rules,
      )
    );
  }
  function career(c) {
    const p = d.players[arg];
    const badges = document.querySelector(".bio .honors");
    if (badges) badges.innerHTML = chips(c, esc);
    if (!["overview", "stats"].includes(ui.tab)) return "";
    const books = (post, mode, only) =>
      careerTables(p, c.rows, post, {
        table,
        mode,
        only,
        label: (r) =>
          `<a class="link" href="#player/${arg}/log/${r.y}">${r.y} · ${esc(r.t)}</a> ` +
          (r.source === "Real" ? "" : tag(r.source)),
      });
    const note =
      '<p class="pad muted">GP counts games with a snap since 2013. Earlier seasons count games with a recorded statistic, so those can run low, and a + marks seasons with no count.</p>';
    if (ui.tab === "stats") {
      const mode = ui.mode === "game" ? "game" : "total",
        root = "player/" + arg + "/stats";
      const regular = books(false, mode),
        playoffs = books(true, mode);
      return (
        sub(
          { [root]: "Totals", [root + "/game"]: "Per game" },
          root + (mode === "game" ? "/game" : ""),
        ) +
        `<section class="panel tables"><h2>Regular season</h2>${regular || '<p class="pad">No recorded statistics.</p>'}</section>` +
        (playoffs
          ? `<section class="panel tables"><h2>Playoffs</h2>${playoffs}</section>`
          : "") +
        note
      );
    }
    const retired = ["Former", "Retired"].includes(p.status);
    const honors = Object.entries(c.awards)
      .reverse()
      .map(([y, v]) => [y, v.map(esc).join(" · ")]);
    const pay = Object.entries(c.pay).reverse();
    const log = d.log
      .filter((x) => x.id === arg && x.year <= (d.off?.year || d.year))
      .reverse();
    const held = c.held
      .map(([t, m, k, n]) =>
        link(
          "records/" + m + "/" + t,
          t + " · " + modes[m] + " " + categories[k] + " · " + fmt(n),
        ),
      )
      .join("<br>");
    const rows = c.rows.slice().sort((a, b) => b.y - a.y);
    const summary = books(false, "total", true);
    return (
      head("Player history", "Career", link("hall", "Hall of Fame")) +
      tiles({
        Seasons: c.years,
        "Pro Bowls": c.pb,
        "First-team All-Pro": c.ap,
        MVP: c.mvp,
        Rings: c.rings.join(", ") || 0,
        "Cash on file": pay.length
          ? money(pay.reduce((n, [, v]) => n + v, 0))
          : "—",
      }) +
      `<section class="panel tables"><h2>Career statistics${link("player/" + arg + "/stats", "All stats")}</h2>${summary || '<p class="pad">No recorded statistics.</p>'}</section>` +
      panel(
        "Hall of Fame",
        '<p class="pad">' +
          (c.inducted
            ? "Inducted · Class of " + c.inducted
            : (retired
                ? "First eligible class " + c.eligible
                : "Active · " + c.eligible + " if this is the final season") +
              " · Résumé " +
              c.score +
              " · " +
              (c.qualified
                ? "Estimated chance " + c.odds + "%"
                : "Needs five seasons and a recognized honor")) +
          "</p>",
      ) +
      (held ? panel("Records held", '<p class="pad">' + held + "</p>") : "") +
      "<details open><summary>Season by season</summary>" +
      table(
        ["Season", "Teams", "Cash on file", "Honors"],
        [
          ...new Set([
            ...rows.map((r) => r.y),
            ...pay.map(([y]) => +y),
            ...Object.keys(c.awards).map(Number),
          ]),
        ]
          .sort((a, b) => b - a)
          .map((y) => [
            y,
            [
              ...new Set(rows.filter((r) => r.y === y).map((r) => esc(r.t))),
            ].join(" / "),
            c.pay[y] ? money(c.pay[y]) : "—",
            [
              honors.find(([yr]) => +yr === y)?.[1],
              c.rings.includes(y) ? "Champion" : "",
            ]
              .filter(Boolean)
              .join(" · "),
          ]),
      ) +
      '<p class="pad muted">Through 2025, draft records report ' +
      c.prior[0] +
      " first-team All-Pro and " +
      c.prior[1] +
      " Pro Bowl selections. Coverage varies for undrafted players. Cash uses available contract rows and simulated annual amounts. Rings use team rosters. Mixed seasons contain real and simulated or edited results.</p></details>" +
      "<details><summary>Injuries & transactions</summary>" +
      table(
        ["Season", "Reported injuries since 2018"],
        c.injuries.reverse().map(([yr, x]) => [yr, esc(x)]),
      ) +
      log
        .map(
          (x) =>
            '<div class="entry"><small>' +
            x.year +
            " · " +
            esc(x.stage) +
            "</small><p>" +
            esc(x.text) +
            "</p></div>",
        )
        .join("") +
      "</details>"
    );
  }
  function franchise(r) {
    const titles = r.teams.filter(([, c]) => c.title).map(([y]) => y);
    const drafts = Object.entries({
      ...d.drafts,
      ...(d.off?.order ? { [d.off.year]: d.off.order } : {}),
    })
      .filter(([y]) => +y <= (d.off?.year || d.year))
      .reverse()
      .flatMap(([y, picks]) =>
        picks
          .filter((p) => p.t === arg && p.id)
          .map((p) => [y, p.pick, p.round, p.t, p.id, p.name, p.via]),
      );
    return (
      "<details><summary>Franchise history · Since 1999</summary>" +
      tiles({
        "Super Bowl wins": titles.join(", ") || 0,
        "Playoff trips": r.teams.filter(([, c]) => c.post).length,
        "Retired numbers": numbers[arg]?.join(", ") || "None listed",
      }) +
      table(
        ["Year", "Record", "Playoffs", "Head coach"],
        r.teams.map(([y, c]) => [
          y,
          recStr(c),
          c.title ? "Champion" : names[c.post],
          esc(c.coach.join(" / ")),
        ]),
      ) +
      "</details>" +
      "<details><summary>Franchise leaders</summary>" +
      recordTable(r.records, "career") +
      link("records/season/" + arg, "All marks since 1999") +
      "</details>" +
      "<details><summary>Draft history</summary>" +
      table(
        ["Season", "Pick", "Round", "Player", "Via"],
        [...drafts, ...r.drafts].map(([y, n, rd, t, pid, name, via]) => [
          y,
          n,
          rd,
          show(pid, name),
          via && via !== arg ? via : "—",
        ]),
      ) +
      "</details>"
    );
  }
  function league(rows) {
    const selected = rows.find((row) => row.y === Number(arg));
    if (selected) {
      const rank = (c) => (c.w + c.t / 2) / (c.w + c.l + c.t || 1);
      const clubs = Object.entries(selected.clubs).sort(
        ([, a], [, b]) => rank(b) - rank(a),
      );
      const archive = d.archive.find((a) => a.year === selected.y);
      return (
        head(
          selected.y < 2026 ? "Real season" : "Universe season",
          selected.y + " standings",
          link("history", "All seasons"),
        ) +
        (archive
          ? '<div class="commandbar"><button data-view="' +
            selected.y +
            '">Open ' +
            selected.y +
            " →</button><span>Salary cap · " +
            money(archive.cap) +
            "</span></div>"
          : "") +
        tiles({
          Champion: selected.champion ? club(selected.champion) : "In progress",
          MVP: esc(selected.mvp || "—"),
          "First pick": firstPick(selected),
        }) +
        '<div class="grid"><div>' +
        panel(
          "Standings",
          table(
            ["Team", "Record", "Playoffs"],
            clubs.map(([t, c]) => [
              '<a href="#team/' + t + '">' + club(t) + "</a>",
              recStr(c),
              c.title ? "Champion" : names[c.post],
            ]),
          ),
        ) +
        "</div><div>" +
        (selected.awards?.length
          ? panel(
              "Award winners",
              table(
                ["Award", "Winner"],
                selected.awards.map(([a, b]) => [esc(a), esc(b)]),
              ),
            )
          : "") +
        panel(
          "First round",
          table(
            ["Pick", "Team", "Player"],
            (selected.y <= 2026
              ? selected.picks
              : (d.drafts?.[selected.y] || []).map((p) => [
                  p.pick,
                  p.round,
                  p.t,
                  p.id,
                  p.name,
                ])
            )
              .filter((p) => p[1] === 1)
              .map(([pick, , t, pid, name]) => [
                pick,
                T[t] ? club(t, true) : esc(t),
                show(pid, name),
              ]),
          ),
        ) +
        "</div></div>"
      );
    }
    function firstPick(r) {
      return esc(r.pick || d.players[d.drafts?.[r.y]?.[0]?.id]?.name || "—");
    }
    return panel(
      "League history · Since 1999",
      '<p class="pad muted">Select a year for standings and draft results. Open a completed universe season for its games, news, awards and box scores.</p>' +
        table(
          ["Year", "Champion", "MVP", "First pick", "Season"],
          rows.map((r) => [
            link("history/" + r.y, r.y),
            r.champion ? club(r.champion) : "In progress",
            esc(r.mvp || "—"),
            firstPick(r),
            d.archive.some((a) => a.year === r.y)
              ? '<button data-view="' + r.y + '">Open ' + r.y + " →</button>"
              : tag(r.y < 2026 ? "Real" : "Timeline"),
          ]),
        ),
    );
  }
  function bulletin(r) {
    const list = page === "home" ? r.alerts.slice(0, 2) : r.alerts;
    return (
      (r.hall && (page === "home" || arg === 21)
        ? panel(
            "Canton · Class of " + r.hall.year,
            '<p class="pad">' +
              r.hall.slate
                .filter((c) => c.in)
                .map((c) => show(c.id, c.name))
                .join(" · ") +
              "</p>",
            link("hall", "Vote totals"),
          )
        : "") +
      (list.length
        ? panel(
            "Breaking records",
            breaks(list),
            link("records", "Record book"),
          )
        : "")
    );
  }
  worker.onmessage = ({ data }) => {
    if (data.id !== id || !node.isConnected) return;
    if (data.error) {
      last = null;
      node.textContent = data.error;
      return;
    }
    const pages = {
      records: board,
      hall,
      player: career,
      history: league,
      team: franchise,
      leaders: (r) =>
        panel(
          "Career · " + stats[arg],
          table(
            ["Rank", "Player", "Last team", stats[arg]],
            r
              .filter(([pid]) => d.players[pid])
              .map(([pid, n, t], i) => [
                fmt(i + 1),
                player(pid),
                esc(t),
                fmt(n),
              ]),
          ),
        ),
      news: bulletin,
      home: bulletin,
    };
    node.innerHTML = pages[page](data.result);
    if (page === "records")
      node.querySelector("select").onchange = (e) =>
        (location.hash = "records/" + arg + "/" + e.target.value);
  };
  worker.onerror = () => {
    last = null;
    worker.terminate();
    worker = null;
    node.textContent = "Could not load history. Try reopening the page.";
  };
}
