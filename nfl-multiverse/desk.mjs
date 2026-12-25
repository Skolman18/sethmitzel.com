import { statKeys } from "./stat-goals.mjs";
import { masterBox, bindMaster, takeEdit, saveDraftEdit } from "./master.mjs";
import { T, ABBRS } from "./standings.mjs";
import {
  describe,
  estimate,
  kinds,
  teamOnly,
  awards,
  records,
  validate,
} from "./control.mjs";
import { yearOf, finances, money } from "./finance.mjs";
import { isEdit, modify, fork } from "./timeline.mjs";
import { slots } from "./draft.mjs";
import { prospects } from "./names.mjs";
import {
  account,
  user,
  token,
  listCloud,
  pull,
  removeCloud,
  listSaves,
  getSave,
  removeSave,
} from "./local.mjs";
const $ = (s) => document.querySelector(s);
const esc = (v) =>
  String(v ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const opt = (key, name, value) =>
  '<option value="' +
  esc(key) +
  '" ' +
  (value === key ? "selected" : "") +
  ">" +
  esc(name) +
  "</option>";
const select = (label, name, items, value) =>
  "<label>" +
  label +
  '<select name="' +
  name +
  '">' +
  Object.entries(items)
    .map(([k, v]) => opt(k, v, String(value)))
    .join("") +
  "</select></label>";
const numeric = (label, key, value, min = 0, max = 99) =>
  "<label>" +
  esc(label) +
  '<input required type="number" name="' +
  esc(key) +
  '" min="' +
  min +
  '" max="' +
  max +
  '" value="' +
  esc(value) +
  '"></label>';
const field = (label, key, value = "", more = "") =>
  "<label>" +
  label +
  '<input name="' +
  key +
  '" maxlength="90" value="' +
  esc(value) +
  '" ' +
  more +
  "></label>";
const button = (key, label, v = "", primary = false) =>
  '<button type="button" data-desk="' +
  key +
  '" value="' +
  esc(v) +
  '" class="' +
  (primary ? "primary" : "") +
  '">' +
  label +
  "</button>";
const teams = Object.fromEntries(
  [...ABBRS].sort().map((t) => [t, t + " · " + T[t].name]),
);
const entries = (list) => Object.fromEntries(list.map((x) => [x, x]));
const label = (p) => p.name + " · " + (p.t || p.status) + " " + p.role;
const editLink = (kind, id, title) =>
  '<a class="link" href="#events/' +
  kind +
  "/" +
  (id || "") +
  '">' +
  title +
  " →</a>";

export function shortcuts(d) {
  return (
    '<div class="commandbar"><a href="#universes"><small>Universe</small> <b>' +
    esc(d.universe.name) +
    "</b></a><div>" +
    editLink("trade", "", "Trade") +
    editLink("starter", "", "Edit league") +
    '<a class="link" href="#universes">Rewind / branch →</a></div></div>' +
    masterBox(d)
  );
}
let changing = null;
export function eventsPage(d, kind, id) {
  changing = null;
  const actions = d.universe.commands;
  return (
    '<div class="head"><div><div class="label">' +
    esc(d.universe.name) +
    " / " +
    yearOf(d) +
    '</div><h1>Events & locks</h1></div><div class="actions">' +
    (actions.some((c) => isEdit(c) && !c.skip) ? button("undo", "Undo") : "") +
    (d.universe.redo.length ? button("redo", "Redo") : "") +
    "</div></div>" +
    '<div class="grid wide"><section class="panel"><h2>Direct the league</h2><form id="director" class="pad editor">' +
    select(
      "What happens",
      "kind",
      kinds,
      Object.hasOwn(kinds, kind) ? kind : "starter",
    ) +
    '<div id="who"></div><div id="parameters"></div><div id="when"></div><div id="review"></div><button class="primary full">Review event →</button></form></section>' +
    '<div><section class="panel"><h2>Events & locks <small>' +
    (d.locks || []).length +
    "</small></h2>" +
    (actions.some((c) => c.edit && !c.skip)
      ? actions
          .map((c, i) =>
            c.edit && !c.skip
              ? '<div class="entry"><small>' +
                esc(c.edit.year) +
                " · " +
                (c.edit.now
                  ? "Immediate"
                  : c.edit.week
                    ? "Week " + c.edit.week
                    : "Offseason") +
                "</small><h3>" +
                esc(describe(d, c.edit)) +
                (c.edit.sentence
                  ? '<small class="sourceText">“' +
                    esc(c.edit.sentence) +
                    "”</small>"
                  : "") +
                '</h3><div class="actions">' +
                button("change", "Edit", i) +
                button("remove", "Remove", i) +
                "</div></div>"
              : "",
          )
          .join("")
      : '<p class="pad">Choose an event and review it before adding it to this timeline.</p>') +
    "</section>" +
    (d.forecast?.length
      ? '<details class="panel"><summary>Predictor picks · ' +
        d.forecast.length +
        "</summary>" +
        d.forecast
          .map(
            (p) =>
              '<div class="list">' +
              esc(
                p.year +
                  " · " +
                  p.away +
                  " vs " +
                  p.home +
                  (p.week ? " W" + p.week : ""),
              ) +
              "<b>" +
              esc(p.win + (p.as != null ? " · " + p.as + "–" + p.hs : "")) +
              "</b></div>",
          )
          .join("") +
        "</details>"
      : "") +
    '<section class="panel"><h2>Edit log</h2>' +
    actions
      .filter(isEdit)
      .reverse()
      .map(
        (c) =>
          '<div class="entry"><small>' +
          esc(c.year) +
          " · " +
          esc(c.phase || "Week " + c.week) +
          (c.skip ? " · Undone" : "") +
          "</small><p>" +
          esc(
            c.staffImport
              ? "Imported " +
                  c.staffImport.rows.length +
                  " coaches for " +
                  c.staffImport.t
              : c.forecast
                ? "Imported " + c.forecast.length + " Predictor picks"
                : c.box
                  ? "Edited score and box score · " + c.box.id
                  : c.edit
                    ? describe(d, c.edit)
                    : c.player
                      ? "Drafted " + (d.players[c.player]?.name || c.player)
                      : "Imported a prospect board",
          ) +
          "</p></div>",
      )
      .join("") +
    "</section></div></div>"
  );
}
function editor(d, id, existing, card = false) {
  const f = $("#director"),
    el = (k) => f.elements.namedItem(k);
  const virtual =
    existing?.ref && existing.id === existing.ref
      ? {
          id: existing.id,
          name: existing.name || existing.ref + " rookie",
          t: existing.t,
          role: existing.ref.split("/").at(-1),
          ovr: 75,
          age: 22,
        }
      : null;
  const players = [...Object.values(d.players), ...(virtual ? [virtual] : [])],
    year = yearOf(d);
  const selected = () => {
    const v = el("person")?.value?.toLowerCase();
    if (!v) return;
    const matches = players.filter(
      (p) => label(p).toLowerCase() === v || p.name.toLowerCase() === v,
    );
    return matches.length === 1 ? matches[0] : null;
  };
  const kind = () => el("kind").value;
  let initial = existing || {};
  const initialTeam = ABBRS.includes(id) ? id : initial.t || "MIN";
  function form() {
    const k = kind(),
      p = d.players[initial.id || id] || virtual;
    $("#who").innerHTML =
      (k === "award"
        ? select("Award", "prize", entries(awards), initial.prize)
        : "") + '<div id="subject"></div>';
    if (el("prize")) el("prize").onchange = who;
    who();
  }
  function who() {
    const k = kind(),
      only = teamOnly({ kind: k, prize: el("prize")?.value }),
      p = d.players[initial.id || id] || virtual;
    $("#subject").innerHTML = only
      ? k === "score"
        ? ""
        : select("Team", "t", teams, initialTeam)
      : field(
          "Player",
          "person",
          p?.id ? label(p) : "",
          'list="names" autocomplete="off" placeholder="Search by name or team" required',
        ) + '<datalist id="names"></datalist>';
    if (el("person")) {
      el("person").oninput = () => {
        const q = el("person").value.toLowerCase();
        $("#names").innerHTML = players
          .filter((p) => label(p).toLowerCase().includes(q))
          .slice(0, 45)
          .map((p) => opt(label(p), label(p)))
          .join("");
        if (selected()) params();
      };
      el("person").onchange = params;
    }
    if (el("t")) el("t").onchange = params;
    params();
  }
  function params() {
    const p = selected(),
      k = kind(),
      y = yearOf(d);
    const to = initial.to || (p?.t === "MIN" ? "CIN" : "MIN"),
      dest = select("Destination", "to", teams, to);
    let html = "";
    if (k === "draft")
      html =
        '<label>Player<input name="prospect" list="prospectNames" autocomplete="off" placeholder="Any player at the position below" value="' +
        esc(initial.prospect ? initial.name : "") +
        '"></label><datalist id="prospectNames">' +
        prospects(d)
          .slice(0, 400)
          .map(
            (x) =>
              '<option value="' +
              esc(x.name) +
              '">' +
              esc(x.label) +
              "</option>",
          )
          .join("") +
        "</datalist>" +
        select(
          "Position, if no player is named",
          "pos",
          entries(Object.keys(slots)),
          initial.pos || "QB",
        ) +
        select(
          "Round",
          "round",
          {
            "": "Best fit for the player",
            ...Object.fromEntries(
              [1, 2, 3, 4, 5, 6, 7].map((r) => [r, "Round " + r]),
            ),
          },
          initial.round || (initial.prospect ? "" : 1),
        );
    if (k === "score") {
      const games = d.games.filter((g) => g.hs == null);
      html = games.length
        ? select(
            "Game",
            "game",
            Object.fromEntries(
              games.map((g) => [
                g.id,
                "W" + g.week + " · " + g.away + " at " + g.home,
              ]),
            ),
            initial.game || id,
          ) +
          numeric("Away score", "as", initial.as ?? 20, 0, 100) +
          numeric("Home score", "hs", initial.hs ?? 23, 0, 100)
        : "<p>There are no upcoming games. Branch to an earlier week to change a result.</p>";
    }
    if (["coach", "fire"].includes(k))
      html =
        select(
          "Staff role",
          "role",
          {
            HC: "Head coach",
            OC: "Offensive coordinator",
            DC: "Defensive coordinator",
            STC: "Special teams coordinator",
          },
          initial.role,
        ) +
        (k === "coach"
          ? field(
              "New hire",
              "coach",
              initial.coach,
              'list="coachbank" required',
            ) +
            '<datalist id="coachbank">' +
            [...d.bank, ...d.league.collegeStaff.flatMap(([, s]) => s)]
              .map((a) => opt(a[0], a[1]))
              .join("") +
            "</datalist>"
          : "<p>A replacement will take over immediately. The departing coach stays in Former coaches.</p>");
    if (k === "rating" && p) {
      const fields = {
        ovr: p.ovr,
        age: p.age,
        rank: p.rank,
        risk: p.risk,
        potential: p.potential,
        durability: p.durability,
        ...p.attributes,
        ...initial.fields,
      };
      html =
        select(
          "Team",
          "to",
          { "": "Keep current team", ...teams },
          initial.to || "",
        ) +
        select(
          "Position",
          "pos",
          entries(Object.keys(slots)),
          fields.pos || p.pos,
        ) +
        '<div class="fields">' +
        Object.entries(fields)
          .filter(([key]) => key !== "pos")
          .map(([key, v]) =>
            numeric(
              {
                ovr: "Overall",
                age: "Age",
                rank: "Depth",
                risk: "Injury risk",
                potential: "Ceiling",
                durability: "Durability",
              }[key] || key,
              "attr-" + key,
              v ?? 50,
              key === "age" ? 18 : key === "rank" ? 1 : 0,
            ),
          )
          .join("") +
        "</div>";
    }
    if (k === "stats" && p) {
      html =
        '<p class="muted">Fill in only the totals you care about.</p><div class="fields">' +
        Object.entries(statKeys)
          .filter(([, x]) => x[1].includes(p.pos))
          .map(
            ([key, x]) =>
              "<label>" +
              x[0][0].toUpperCase() +
              x[0].slice(1) +
              '<input type="number" min="0" name="goal-' +
              key +
              '" value="' +
              (initial.goals?.find((g) => g.k === key)?.n ?? "") +
              '"></label>',
          )
          .join("") +
        "</div>" +
        numeric("Seasons", "duration", initial.duration || 1, 1, 50);
    }
    if (k === "wins") html = numeric("Wins", "n", initial.n ?? 12, 0, 17);
    if (k === "trade" || k === "pick") html = dest + '<div id="offer"></div>';
    if (k === "injury")
      html = select(
        "Injury",
        "injury",
        entries([
          "ACL tear",
          "Achilles tear",
          "High ankle sprain",
          "Hamstring",
          "Concussion",
          "Shoulder",
          "Knee",
          "Back",
          "Undisclosed",
        ]),
        initial.injury,
      );
    if (["injury", "suspend"].includes(k))
      html += numeric(
        "Weeks out",
        "weeks",
        initial.weeks || (k === "injury" ? 40 : 4),
        1,
        104,
      );
    if (["starter", "elite", "stay"].includes(k))
      html += numeric("Seasons", "duration", initial.duration || 1, 1, 50);
    if (k === "starter" || (["award", "pro", "ap", "record"].includes(k) && p))
      html += select(
        "Team for this lock",
        "t",
        teams,
        initial.t ||
          d.locks?.findLast((e) => e.kind === "trade" && e.id === p?.id)?.to ||
          p?.t ||
          initialTeam,
      );
    if (k === "record")
      html += select(
        "Single-season record",
        "stat",
        Object.fromEntries(
          Object.entries(records).map(([s, r]) => [s, r[1] + " · " + r[0]]),
        ),
        initial.stat,
      );
    if (k === "sign")
      html =
        dest +
        numeric("Contract years", "length", initial.length || 2, 1, 10) +
        numeric("Average per year ($)", "pay", initial.pay || 3000000, 1, 1e9) +
        numeric(
          "Total guarantee ($)",
          "guarantee",
          initial.guarantee || 0,
          0,
          1e9,
        );
    if (k === "return")
      html = select(
        "Destination",
        "to",
        { "": "Free agency", ...teams },
        initial.to,
      );
    if (k === "cut")
      html =
        '<label><input type="checkbox" name="june" ' +
        (initial.june ? "checked" : "") +
        "> Post-June 1 designation</label>";
    if (k === "contract" && p)
      html =
        numeric(
          "Contract year",
          "contractYear",
          initial.contractYear || y,
          y,
          y + 10,
        ) + '<div id="annual" class="fields"></div>';
    $("#parameters").innerHTML = html;
    if ($("#annual")) {
      const row = () => {
        $("#annual").innerHTML = [
          "Cap charge",
          "Base salary",
          "Prorated bonus",
          "Guaranteed salary",
          "Cash",
        ]
          .map((key, i) =>
            numeric(
              key + " ($)",
              "row" + i,
              (initial.row || p.deal?.rows[el("contractYear").value])?.[i] || 0,
              0,
              1e9,
            ),
          )
          .join("");
      };
      el("contractYear").onchange = row;
      row();
    }
    if ($("#offer")) {
      const offer = () => {
        const t = k === "trade" ? el("to").value : el("t").value;
        let picks = "";
        for (let y = d.year + 1; y <= yearOf(d) + 6; y++)
          for (let n = 1; n <= 7; n++)
            for (const a of ABBRS) {
              const key = [y, n, a].join("-");
              if ((d.picks[key] || a) === t)
                picks +=
                  '<option value="' +
                  key +
                  '" ' +
                  (initial.picks?.includes(key) ? "selected" : "") +
                  ">" +
                  y +
                  " · Round " +
                  n +
                  " via " +
                  a +
                  "</option>";
            }
        $("#offer").innerHTML =
          (k === "trade"
            ? select(
                "Return player",
                "other",
                {
                  "": "Picks only",
                  ...Object.fromEntries(
                    players
                      .filter((x) => x.t === t)
                      .map((x) => [x.id, label(x)]),
                  ),
                },
                initial.other,
              )
            : "") +
          "<label>" +
          t +
          ' draft assets · select one or more<select multiple name="picks" size="5">' +
          picks +
          "</select></label>" +
          (k === "trade"
            ? '<label><input type="checkbox" name="force" ' +
              (initial.force ? "checked" : "") +
              '> Force trade regardless of value or cap</label><p id="capReview"></p>'
            : "");
        if (k === "trade" && p && !virtual) {
          const preview = () => {
            const q = estimate(d, {
              id: p.id,
              to: t,
              other: el("other").value,
              picks: new FormData(f).getAll("picks"),
            });
            $("#capReview").textContent =
              t +
              " cap space " +
              money(finances(d, t).space) +
              " → " +
              money(q.room) +
              " before adjustments · " +
              (q.fair ? "Within value range" : "Outside value range");
          };
          el("other").onchange = el("picks").onchange = preview;
          preview();
        }
      };
      el("to").onchange = offer;
      offer();
    }
    const future = [
      "draft",
      "pro",
      "ap",
      "award",
      "champ",
      "record",
      "stats",
      "wins",
    ].includes(k);
    const targetYear = year + (future && !d.off && d.current >= 16 ? 1 : 0);
    $("#when").innerHTML =
      k === "score"
        ? ""
        : select(
            "When",
            "timing",
            {
              ...(k === "draft" ? {} : { now: "Now" }),
              ...(k === "contract" ? {} : { scheduled: "Schedule a lock" }),
            },
            initial.year
              ? initial.now
                ? "now"
                : "scheduled"
              : future && targetYear > year
                ? "scheduled"
                : "now",
          ) + '<div id="date"></div>';
    if (el("timing")) {
      const date = () => {
        $("#date").innerHTML =
          el("timing").value === "scheduled"
            ? numeric(
                "Season",
                "year",
                initial.year || Math.max(targetYear, year + 1),
                year,
                year + 50,
              ) +
              select(
                "Start",
                "week",
                Object.fromEntries(
                  Array.from(
                    { length: k === "draft" ? 1 : future ? 2 : 23 },
                    (_, i) => [i, i ? "Week " + i : "Offseason before Week 1"],
                  ),
                ),
                initial.week ?? (future ? 1 : 0),
              )
            : "";
      };
      el("timing").onchange = date;
      date();
    }
  }
  let pending;
  el("kind").onchange = () => {
    initial = {};
    form();
  };
  f.oninput = () => {
    pending = null;
    $("#review").innerHTML = "";
  };
  f.onsubmit = (event) => {
    event.preventDefault();
    try {
      const data = new FormData(f),
        p = selected(),
        k = kind(),
        e = {
          kind: k,
          now: data.get("timing") === "now",
          year: +data.get("year"),
          week: +data.get("week"),
        };
      for (const name of [
        "t",
        "to",
        "prize",
        "role",
        "coach",
        "other",
        "stat",
        "injury",
        "game",
      ])
        if (data.get(name)) e[name] = data.get(name);
      for (const name of [
        "duration",
        "as",
        "hs",
        "weeks",
        "pay",
        "guarantee",
        "length",
        "contractYear",
      ])
        if (data.has(name)) e[name] = +data.get(name);
      if (!teamOnly(e)) {
        e.id = p?.id;
        e.t ??= p?.t;
      }
      if (k === "score") {
        const g = d.games.find((x) => x.id === e.game);
        if (!g) throw Error("Choose an upcoming game.");
        Object.assign(e, {
          year: d.year,
          t: g.home,
          away: g.away,
          week: g.week,
        });
      }
      if (k === "rating") {
        e.fields = { pos: data.get("pos") };
        for (const [key, v] of data)
          if (key.startsWith("attr-")) e.fields[key.slice(5)] = +v;
      }
      if (k === "wins") e.n = +data.get("n");
      if (k === "stats")
        e.goals = [...data]
          .filter(([key, v]) => key.startsWith("goal-") && v !== "")
          .map(([key, v]) => {
            const g = { k: key.slice(5), n: +v };
            const old = initial.goals?.find((x) => x.k === g.k);
            return old?.min && old.n === g.n ? { ...g, min: true } : g;
          });
      if (k === "contract")
        e.row = Array.from({ length: 5 }, (_, i) => +data.get("row" + i));
      if (data.has("force")) e.force = true;
      if (data.has("june")) e.june = true;
      if (el("picks")) e.picks = data.getAll("picks");
      if (e.now) {
        e.year = yearOf(d);
        e.week = d.off ? 0 : d.current;
      }
      if (k === "draft") {
        const typed = data.get("prospect").trim().toLowerCase();
        const x =
          typed && prospects(d).find((x) => x.name.toLowerCase() === typed);
        if (typed && !x)
          throw Error("Choose a player from the list, or clear the name.");
        const round = +data.get("round");
        if (x) {
          Object.assign(e, {
            year: x.year,
            prospect: x.value,
            name: x.name,
            pos: x.position,
            ref: x.value,
          });
          if (round) e.round = round;
          else if (initial.prospect === x.value && initial.overall)
            e.overall = initial.overall;
        } else {
          e.round = round || 1;
          e.pos = data.get("pos");
          e.ref = [e.year, e.t, e.round, e.pos].join("/");
        }
      }
      if (e.id === virtual?.id && virtual) {
        e.ref = virtual.id;
        if (existing.name) e.name = existing.name;
      }
      if (initial.sentence) e.sentence = initial.sentence;
      if (k === "fire" && initial.coach) e.coach = initial.coach;
      if (changing == null && !card) validate(d, e);
      pending = e;
      $("#review").innerHTML =
        '<div class="review"><small>Confirm · ' +
        (e.now
          ? "Now"
          : e.year + " / " + (e.week ? "Week " + e.week : "Offseason")) +
        "</small><h3>" +
        esc(describe(d, e)) +
        "</h3>" +
        button("confirm", card ? "Update preview" : "Confirm event", "", true) +
        "</div>";
      $("#review").scrollIntoView({ block: "nearest" });
    } catch (err) {
      $("#review").textContent = err.message;
    }
  };
  form();
  return () => pending;
}
export function hub(d) {
  const u = d.universe;
  return (
    '<div class="head"><div><div class="label">Timeline manager</div><h1>My universes</h1></div><div class="actions"><a class="link" href="#connect/predictor">Start from Predictor →</a><a class="link" href="#connect/staff">Import a staff →</a><button class="primary" data-new>New universe</button></div></div><div class="grid wide"><div><section class="panel"><h2>Timeline tree</h2><div id="tree" class="pad">Loading…</div></section><section class="panel"><h2>Rewind & branch</h2><form id="branch" class="pad editor"><p>Create a separate timeline at the end of a simulated week. Your original stays here.</p>' +
    field("New timeline name", "name", u.name + " · branch", "required") +
    '<div class="fields">' +
    numeric("Season", "year", d.year, u.start, d.year) +
    numeric("Through week", "week", d.current, 0, 22) +
    "</div><p>Week 0 is opening day. Weeks 19–22 are the playoffs. Earliest point is " +
    u.start +
    " week " +
    u.week +
    '.</p><button class="primary">Create branch →</button></form></section></div><div><section class="panel"><h2>Current universe</h2><form id="rename" class="pad editor">' +
    field("Name", "name", u.name, "required") +
    field("Description", "description", u.description) +
    "<p>Real data through " +
    esc(u.asOf) +
    " · Seed " +
    esc(u.seed) +
    '</p><div class="actions"><button>Save details</button>' +
    button("duplicate", "Duplicate") +
    "</div></form></section>" +
    '<section class="panel"><h2>Cloud saves</h2><div class="pad editor">' +
    (token
      ? "<p>Signed in as <b>" +
        esc(user) +
        '</b>. Saving connects this timeline to your account and enables automatic updates.</p><div class="actions">' +
        button("sync", "Save to cloud", "", true) +
        button("logout", "Sign out") +
        '</div><div id="remote">Loading…</div>'
      : '<form id="login" class="editor"><p>Use your Playoff Predictor account. Guest timelines stay on this device. Sign in before creating a synced universe.</p>' +
        field(
          "Username",
          "u",
          "",
          "required autocomplete=username minlength=3 autocapitalize=none",
        ) +
        '<label>Password<input name="p" type="password" autocomplete="current-password" minlength="8" required></label><div class="actions"><button name="mode" value="login" class="primary">Sign in</button><button name="mode" value="signup">Create account</button></div></form>') +
    "</div></section></div></div>"
  );
}
let preview;
export function connect(d, page, arg, id, api) {
  const u = d.universe;
  const safely = (fn) => async (ev) => {
    ev?.preventDefault();
    if (api.busy()) return;
    try {
      await fn(ev);
    } catch (e) {
      api.error(e);
    }
  };
  bindMaster(d, api);
  let pendingCard;
  if (page === "events") {
    pendingCard = takeEdit(d);
    preview = editor(d, id, pendingCard?.existing, pendingCard != null);
  }
  if (page === "universes") {
    const tree = $("#tree"),
      remote = $("#remote");
    listSaves()
      .then((list) => {
        const seen = new Set(),
          rows = (parent, level = 0) =>
            list
              .filter(
                (x) =>
                  !seen.has(x.uid) &&
                  (parent
                    ? x.parent === parent
                    : !list.some((p) => p.uid === x.parent)),
              )
              .map((x) => {
                seen.add(x.uid);
                return (
                  '<div class="entry branch" style="margin-left:' +
                  Math.min(level * 14, 56) +
                  'px"><small>' +
                  (level ? "↳ Branch · " : "") +
                  x.year +
                  " · " +
                  esc(x.phase || "Week " + x.current) +
                  (x.uid === u.uid ? " · Current" : "") +
                  "</small><h3>" +
                  esc(x.name) +
                  "</h3><p>" +
                  esc(x.description) +
                  '</p><p class="muted">From ' +
                  esc(x.asOf) +
                  " · Edited " +
                  new Date(x.updated).toLocaleString() +
                  '</p><div class="actions">' +
                  (x.uid === u.uid
                    ? '<a class="link" href="#home">Dashboard →</a>'
                    : button("open", "Open", x.uid) +
                      button("delete", "Delete local copy", x.uid)) +
                  "</div></div>" +
                  rows(x.uid, level + 1)
                );
              })
              .join("");
        tree.innerHTML = rows(null) || "Your first save will appear here.";
      })
      .catch((e) => (tree.textContent = e.message));
    if (remote)
      listCloud()
        .then(
          (list) =>
            (remote.innerHTML =
              list
                .map(
                  (s) =>
                    '<div class="entry"><b>' +
                    esc(s.name.slice(9)) +
                    "</b><p>" +
                    new Date(s.updated).toLocaleString() +
                    '</p><div class="actions">' +
                    button("pull", "Load", s.id) +
                    button("drop", "Delete cloud copy", s.id) +
                    "</div></div>",
                )
                .join("") || "No cloud saves yet."),
        )
        .catch((e) => (remote.textContent = e.message));
    if ($("#login"))
      $("#login").onsubmit = safely((e) =>
        account(e.submitter.value, Object.fromEntries(new FormData(e.target))),
      );
    $("#rename").onsubmit = safely((e) => {
      const fields = Object.fromEntries(new FormData(e.target));
      Object.assign(u, fields);
      return api.store(d);
    });
    $("#branch").onsubmit = safely((e) => {
      const a = Object.fromEntries(new FormData(e.target));
      return api.rebuild(
        fork(d, a.name, "From " + u.name + " · " + a.year + " W" + a.week),
        { year: +a.year, week: +a.week },
      );
    });
  }
  return safely(async (event) => {
    const b = event.target.closest("[data-desk]"),
      act = b.dataset.desk,
      v = b.value;
    if (act === "confirm" && preview()) {
      if (pendingCard) saveDraftEdit(d, pendingCard.index, preview());
      else if (changing == null) api.run({ edit: preview() });
      else await api.rebuild(modify(u, "change", changing, preview()));
    }
    if (act === "change") {
      pendingCard = null;
      changing = +v;
      const existing = u.commands[+v].edit;
      $("#director").elements.namedItem("kind").value = existing.kind;
      preview = editor(d, existing.id, existing);
      $("#director").scrollIntoView({ block: "start" });
    }
    if (
      act === "undo" ||
      act === "redo" ||
      (act === "remove" &&
        confirm("Remove this event and replay the timeline?"))
    )
      await api.rebuild(modify(u, act, +v));
    if (act === "duplicate")
      await api.store({
        ...d,
        universe: fork(d, u.name + " · copy", u.description),
      });
    if (act === "open") await api.store(await getSave(v), true);
    if (
      act === "delete" &&
      v !== u.uid &&
      confirm(
        "Permanently delete this local timeline? Its branches stay available.",
      )
    ) {
      await removeSave(v);
      api.render();
    }
    if (act === "logout") await account("logout");
    if (act === "sync") await api.sync();
    if (act === "pull") {
      const saved = await pull(v);
      if (
        (await getSave(saved.uid)) &&
        !confirm(
          "Replace the local copy with this cloud version? Duplicate it first to keep both.",
        )
      )
        return;
      await api.rebuild(saved);
    }
    if (act === "drop" && confirm("Permanently delete this cloud save?")) {
      await removeCloud(v);
      if (String(u.cloud?.id) === v) {
        u.cloud = null;
        await api.store(d);
      } else api.render();
    }
  });
}
