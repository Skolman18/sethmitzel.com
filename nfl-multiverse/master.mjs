import { understand } from "./commands.mjs";

import { suggest, names, normalize } from "./names.mjs";
import { examples } from "./templates.mjs";
import { connected, rephrase } from "./translate.mjs";
import { count } from "./format.mjs";
import { jobNames } from "./moves.mjs";
import { yearOf } from "./finance.mjs";
import { describe, kinds, validate } from "./control.mjs";

import { goalText } from "./stat-goals.mjs";
import { modify } from "./timeline.mjs";
import { T } from "./standings.mjs";
const esc = (x) =>
  String(x ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const button = (action, title, i = "", primary = false) =>
  '<button type="button" data-master="' +
  action +
  '" value="' +
  i +
  '" class="' +
  (primary ? "primary" : "") +
  '">' +
  esc(title) +
  "</button>";
const options = (items) =>
  items
    .map(
      (x) =>
        '<option value="' + esc(x.value) + '">' + esc(x.label) + "</option>",
    )
    .join("");
const $ = (s) => document.querySelector(s);
const drafts = new Map();
function draft(d) {
  const key = d.universe.uid;
  if (!drafts.has(key))
    drafts.set(key, { text: "", answers: {}, list: [], edit: null });
  return drafts.get(key);
}
const money = (n) =>
  "$" + (n >= 1e6 ? +(n / 1e6).toFixed(1) + "M" : count(Math.round(n)));
const nth = ["", "1st", "2nd", "3rd", "4th", "5th", "6th", "7th"];
const series = (a) =>
  a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a.at(-1);
const jobs = {
  HC: "head coach",
  OC: "offensive coordinator",
  DC: "defensive coordinator",
  STC: "special teams coordinator",
};
// The saved event in plain words.
export function sentenceFor(d, e) {
  const p = d.players[e.id],
    name = p?.name || e.name || (e.ref ? "The rookie" : ""),
    club = (t) => (T[t] ? "the " + T[t].name : t),
    team = (t) => (T[t] ? "The " + T[t].name : t),
    round = e.round ? " in round " + e.round : "";
  if (e.kind === "stats") return name + ": " + goalText(e);
  if (e.kind === "wins") return team(e.t) + " finish " + e.n + "–" + (17 - e.n);
  if (e.kind === "champ") return team(e.t) + " win the Super Bowl";
  if (e.kind === "award" && name) return name + " wins " + e.prize;
  if (e.kind === "pro") return name + " makes the Pro Bowl";
  if (e.kind === "ap") return name + " makes first-team All-Pro";
  if (e.kind === "retire") return name + " retires";
  if (e.kind === "draft")
    return (
      team(e.t) +
      " draft " +
      (e.prospect
        ? e.name + ", " + e.pos
        : (e.pos === "OL" ? "an " : "a ") + jobNames[e.pos]) +
      (e.overall ? " at pick " + e.overall : round)
    );
  if (e.kind === "sign")
    return (
      name +
      (p?.t === e.to ? " re-signs with " : " signs with ") +
      club(e.to) +
      " · " +
      e.length +
      (e.length > 1 ? " years, " : " year, ") +
      money(e.pay * e.length) +
      (e.guarantee ? " (" + money(e.guarantee) + " guaranteed)" : "")
    );
  if (e.kind === "trade") {
    const back = (e.picks || []).map((k) => {
      const [year, r] = k.split("-");
      return "a " + year + " " + nth[r];
    });
    if (e.other) back.unshift(d.players[e.other]?.name || "a player");
    return (
      name +
      " is traded to " +
      club(e.to) +
      (back.length ? " for " + series(back) : "")
    );
  }
  if (e.kind === "starter") return name + " starts for " + club(e.t);
  if (e.kind === "elite") return name + " becomes elite";
  if (e.kind === "decline") return name + " declines";
  if (e.kind === "cut")
    return (p?.t ? team(p.t) + " release " : "Release ") + name;
  if (e.kind === "coach" && jobs[e.role])
    return team(e.t) + " hire " + e.coach + " as " + jobs[e.role];
  if (e.kind === "fire" && jobs[e.role])
    return team(e.t) + " fire " + (e.coach || "their " + jobs[e.role]);
  if (e.kind === "injury")
    return (
      name +
      " is out " +
      e.weeks +
      " weeks" +
      (e.injury === "Undisclosed" ? "" : " · " + e.injury)
    );
  return describe(d, e);
}
const moment = (e) =>
  ["stats", "wins", "award", "pro", "ap", "champ", "record"].includes(e.kind)
    ? e.year +
      (e.duration > 1 ? "–" + (e.year + e.duration - 1) : "") +
      " season"
    : e.now
      ? "Right now"
      : e.year + (e.week ? " · Week " + e.week : " · Offseason");
const who = (d, e) => {
  const p = d.players[e.id];
  return p ? p.role + " · " + (T[p.t] ? T[p.t].name : p.status) : "";
};
function doneNote(d, done) {
  if (!done) return "";
  const later = done.list.filter((e) => e.year > d.year);
  const ahead = done.list.some((e) => e.year === d.year) && d.current < 22;
  const year = later.length ? Math.max(...later.map((e) => e.year)) : d.year;
  const over = !later.length && !ahead;
  return (
    '<div class="masterDone"><strong>' +
    (over ? "That’s in the books" : "Done. It’s set") +
    "</strong><ul>" +
    done.list
      .map(
        (e) =>
          "<li>" +
          (d.players[e.id]
            ? '<a href="#player/' + esc(e.id) + '">'
            : "<span>") +
          esc(sentenceFor(d, e)) +
          (d.players[e.id] ? "</a>" : "</span>") +
          " <small>" +
          esc(moment(e)) +
          "</small></li>",
      )
      .join("") +
    '</ul><div class="actions">' +
    (over || year - d.year > 10
      ? ""
      : button("play", "Play through the " + year + " season", year, true)) +
    button("undo", "Undo") +
    "</div></div>"
  );
}
export function masterBox(d) {
  const v = draft(d);
  return (
    '<section class="master"><div class="masterTitle"><label for="sentence">Master AI Box</label><a href="#events">Everything you’ve set →</a></div><form id="quick"><textarea rows="2" id="sentence" maxlength="700" required autocomplete="off" aria-label="Describe what you want to happen" aria-controls="matches" placeholder="Just say it, like “Puka Nacua signs with the Raiders and the Raiders draft Charlie Becker”">' +
    esc(v.text) +
    '</textarea><button class="primary">Make it happen</button></form><div id="matches" aria-label="Suggestions"></div><div id="assist" aria-live="polite"></div><div id="review" aria-live="polite">' +
    doneNote(d, v.done) +
    '</div><div class="masterTools">' +
    button("templates", "Show examples") +
    button("guide", "Pick from a list instead") +
    "</div></section>"
  );
}
export function takeEdit(d) {
  const v = draft(d);
  if (v.edit == null) return null;
  const index = v.edit;
  v.edit = null;
  return { index, existing: v.list[index] };
}
export function saveDraftEdit(d, index, e) {
  const v = draft(d),
    old = v.list[index];
  if (old?.sentence) e.sentence = old.sentence;
  if (e.kind === "draft") {
    const ref = e.prospect || [e.year, e.t, e.round, e.pos].join("/");
    for (const next of v.list)
      if (next.ref && next.ref === old.ref && next !== old) {
        next.year += e.year - old.year;
        next.t = e.t;
        next.id = next.ref = ref;
        if (e.prospect) next.name = e.name;
        else delete next.name;
        if (next.picks)
          next.picks = next.picks.map((k) =>
            k.replace(/^\d+/, (n) => +n + e.year - old.year),
          );
      }
    e.ref = ref;
  }
  v.list[index] = e;
  v.edited = true;
  location.hash = "master";
}
export function reviewIssues(d, list) {
  const base = { ...d, locks: [...(d.locks || [])] };
  return list.map((item) => {
    const e = structuredClone(item);
    try {
      validate(base, e);
      base.locks.push(e);
      return "";
    } catch (err) {
      return err.message;
    }
  });
}
export function bindMaster(d, api) {
  const quick = $("#quick");
  if (!quick) return;
  const v = draft(d),
    input = $("#sentence"),
    help = $("#assist"),
    review = $("#review"),
    matches = $("#matches");
  let choices = [],
    selected = -1,
    person;
  function edit(index) {
    const e = v.list[index];
    v.edit = index;
    location.hash =
      "events/" + e.kind + "/" + (e.ref ? "rookie" : e.id || e.t || "");
  }
  function cards() {
    if (!v.list.length) {
      if (!v.done) review.innerHTML = "";
      return;
    }
    const issues = reviewIssues(d, v.list);
    review.innerHTML =
      '<div class="previewTitle"><strong>' +
      (issues.some(Boolean) ? "One thing to fix" : "Here’s what I’ll do") +
      "</strong></div>" +
      v.list
        .map((e, i) => {
          const c = e.hint?.choice;
          return (
            '<article class="scenario"><div class="scenarioCopy"><h3>' +
            esc(sentenceFor(d, e)) +
            "</h3><p><b>" +
            esc(moment(e)) +
            "</b>" +
            (who(d, e) ? " · " + esc(who(d, e)) : "") +
            "</p>" +
            (e.hint?.moved
              ? '<p class="muted">There isn’t enough of ' +
                esc(d.year) +
                " left, so this is set for next season.</p>"
              : "") +
            (e.hint?.note
              ? '<p class="muted">' + esc(e.hint.note) + "</p>"
              : "") +
            (c
              ? '<label class="muted">Not the right player? <select data-who="' +
                esc(c.key) +
                '">' +
                c.options
                  .map(
                    (o) =>
                      '<option value="' +
                      esc(o.value) +
                      '"' +
                      (o.value === e.id ? " selected" : "") +
                      ">" +
                      esc(o.label) +
                      "</option>",
                  )
                  .join("") +
                "</select></label>"
              : "") +
            (issues[i] ? '<p class="warn">' + esc(issues[i]) + "</p>" : "") +
            '</div><div class="actions">' +
            button("edit", "Change details", i) +
            (v.list.length > 1 ? button("remove", "Remove", i) : "") +
            "</div></article>"
          );
        })
        .join("");
    for (const el of review.querySelectorAll("[data-who]"))
      el.onchange = () => {
        v.answers[el.dataset.who] = el.value;
        read();
      };
  }
  function clear() {
    matches.innerHTML = "";
    choices = [];
    selected = -1;
  }
  function complete(i) {
    const choice = choices[i];
    if (!choice) return;
    const end = input.selectionStart;
    const same =
      choice.type === "player" &&
      names(d).player.filter((p) => p.name === choice.name).length > 1;
    input.setRangeText(
      (same && choice.team ? choice.team + " " : "") + choice.name + " ",
      end - choice.replace,
      end,
      "end",
    );
    input.focus();
    update();
    clear();
  }
  let timer;
  function update() {
    v.answers = {};
    v.text = input.value;
    v.steps = "";
    v.list = [];
    v.done = null;
    v.edited = false;
    help.textContent = "";
    review.textContent = "";
    selected = -1;
    choices = suggest(d, input.value.slice(0, input.selectionStart));
    matches.innerHTML = choices
      .map((x, i) => button("complete", x.label, i))
      .join("");
    // Show the plan while typing. Problems wait until the button is pressed.
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (input.isConnected && input.value.trim()) read(true);
    }, 350);
  }
  input.oninput = update;
  input.onkeydown = (ev) => {
    if (ev.key === "Escape") clear();
    if (choices.length && ["ArrowDown", "ArrowUp"].includes(ev.key)) {
      ev.preventDefault();
      selected =
        (selected + (ev.key === "ArrowUp" ? choices.length - 1 : 1)) %
        choices.length;
      [...matches.children].forEach((el, i) =>
        el.classList.toggle("highlight", i === selected),
      );
      matches.children[selected].scrollIntoView({ block: "nearest" });
    } else if (ev.key === "Enter" && selected >= 0) {
      ev.preventDefault();
      complete(selected);
    } else if (ev.key === "Enter" && !ev.shiftKey && !ev.isComposing) {
      ev.preventDefault();
      quick.requestSubmit();
    }
  };
  // Returns true when the text was understood in full.
  function read(quiet = false, text = v.steps || input.value) {
    clearTimeout(timer);
    help.textContent = "";
    review.textContent = "";
    v.edited = false;
    const { list, misses, ask } = understand(d, text, v.answers);
    v.list = list;
    const complete = list.find(
      (e) =>
        e.kind === "score" && d.games.some((g) => g.id === e.game && g.box),
    );
    if (complete) {
      const alone = list.length === 1 && !misses.length && !ask;
      v.list = [];
      if (quiet) return false;
      if (!alone)
        help.innerHTML =
          '<p class="masterError">Change a finished game by itself, then add the rest.</p>';
      else
        location.hash =
          "editbox/" + complete.game + "/" + complete.as + "-" + complete.hs;
      return false;
    }
    cards();
    if (ask) {
      help.innerHTML =
        "<label>" +
        esc(ask.message) +
        '<select id="resolve"><option value="">Choose…</option>' +
        options(ask.options) +
        "</select></label>";
      $("#resolve").onchange = (ev) => {
        if (ev.target.value) {
          v.answers[ask.key] = ev.target.value;
          read();
        }
      };
    } else if (misses.length && !quiet) {
      help.innerHTML =
        (list.length
          ? "<p><strong>I got part of that.</strong> This is what I’m missing:</p>"
          : "") +
        misses
          .map(
            (m) =>
              '<p class="masterError">' +
              (list.length ? "“" + esc(m.text) + "” · " : "") +
              esc(m.message) +
              "</p>",
          )
          .join("") +
        (list.length ? button("rest", "Do the rest without it") : "");
    }
    return !ask && !misses.length && list.length > 0;
  }
  // The AI turns loose wording into plain steps. The same rules then read the
  // steps, so nothing it says can do more than the box already allows.
  async function interpret() {
    const text = input.value,
      go = quick.querySelector("button");
    const before = help.innerHTML;
    go.disabled = true;
    help.innerHTML = "<p>Reading that more closely…</p>";
    try {
      const steps = await rephrase(d, text);
      if (!input.isConnected || input.value !== text) return;
      v.answers = {};
      v.steps = steps.join("; ");
      const full = read();
      if (v.list.length) {
        v.edited = full;
        help.insertAdjacentHTML(
          "afterbegin",
          "<p>Here’s how I read that. If it’s right, press Make it happen.</p>",
        );
      }
    } catch {
      if (input.isConnected && input.value === text) help.innerHTML = before;
    } finally {
      go.disabled = false;
    }
  }
  function apply() {
    const edits = v.list.slice();
    if (!edits.length || reviewIssues(d, edits).some(Boolean)) {
      review.scrollIntoView({ block: "nearest" });
      return;
    }
    const text = input.value;
    api.batch(edits, location.hash.slice(1) || "home", () => {
      v.done = { list: edits, text };
      v.list = [];
      v.answers = {};
      v.text = "";
      v.steps = "";
      v.edited = false;
    });
  }
  quick.onsubmit = (ev) => {
    ev.preventDefault();
    if (api.busy()) return;
    clear();
    if (v.edited || read()) apply();
    else {
      help.scrollIntoView({ block: "nearest" });
      if (connected && help.querySelector(".masterError")) interpret();
    }
  };
  function guide() {
    clear();
    review.textContent = "";
    help.innerHTML =
      '<div class="guided"><label>1 · Who<select id="category"><option value="player">Player</option><option value="team">Team</option><option value="coach">Coach</option></select></label><label>Find a name<input id="whoFind" type="search" autocomplete="off"></label><label>Choose a match<select id="chosen"></select></label><label>2 · What happens<select id="what"></select></label><label>3 · When<select id="moment"><option value="now">Now</option><option value="next">Next season</option><option value="off">This offseason</option><option value="date">Choose a year and week</option></select></label><div id="customDate"></div>' +
      button("details", "4 · Choose details →", "", true) +
      "</div>";
    const category = $("#category"),
      q = $("#whoFind");
    const search = () => {
      const optionsList = names(d)
        [category.value].filter((p) =>
          normalize(p.label).includes(normalize(q.value)),
        )
        .slice(0, 60);
      $("#chosen").innerHTML = options(optionsList);
      person = () => optionsList.find((p) => p.value === $("#chosen").value);
    };
    category.onchange = () => {
      q.value = "";
      search();
      const choices =
        category.value === "coach"
          ? ["coach", "fire"]
          : category.value === "team"
            ? ["wins", "champ", "draft", "pick"]
            : [
                "stats",
                "award",
                "starter",
                "trade",
                "injury",
                "sign",
                "retire",
                "return",
                "suspend",
                "record",
                "elite",
                "decline",
                "pro",
                "ap",
                "cut",
                "heal",
                "rating",
                "stay",
              ];
      $("#what").innerHTML = options(
        choices.map((k) => ({ value: k, label: kinds[k] })),
      );
    };
    category.onchange();
    q.oninput = search;
    $("#moment").onchange = () => {
      $("#customDate").innerHTML =
        $("#moment").value === "date"
          ? '<label>Season<input type="number" id="exact" min="' +
            yearOf(d) +
            '" value="' +
            (yearOf(d) + 1) +
            '"></label><label>Week (0 for offseason)<input type="number" id="weekNo" min="0" max="22" value="1"></label>'
          : "";
    };
    help.scrollIntoView({ block: "nearest" });
  }
  quick.closest(".master").onclick = async (ev) => {
    const b = ev.target.closest("[data-master]");
    if (!b) return;
    ev.preventDefault();
    ev.stopPropagation();
    if (api.busy()) return;
    const act = b.dataset.master,
      i = +b.value;
    if (act === "complete") complete(i);
    if (act === "guide") guide();
    if (act === "templates") {
      clear();
      help.innerHTML = examples.map((x, j) => button("example", x, j)).join("");
    }
    if (act === "example") {
      input.value = examples[i];
      update();
      clear();
      read();
    }
    if (act === "rest") apply();
    if (act === "details") {
      const p = person();
      if (!p) {
        $("#whoFind").focus();
        return;
      }
      const kind = $("#what").value,
        moment = $("#moment").value;
      const e = {
        kind,
        year: $("#exact")
          ? +$("#exact").value
          : yearOf(d) +
            Number(moment === "next" || (moment === "off" && !d.off)),
        week: $("#weekNo") ? +$("#weekNo").value : moment === "off" ? 0 : 1,
        now: moment === "now" || (moment === "off" && !!d.off),
      };
      if (p.type === "player") {
        e.id = p.value;
        e.t = p.team;
      }
      if (p.type === "team") e.t = p.value;
      if (p.type === "coach") {
        e.t = p.team;
        e.coach = p.name;
        e.role = kind === "fire" ? p.role : "HC";
      }
      if (kind === "draft") {
        e.year = Math.max(d.year + 1, e.year);
        e.now = false;
        e.week = 0;
        e.round = 1;
        e.pos = "QB";
      }
      v.list = [e];
      edit(0);
    }
    if (act === "edit") edit(i);
    if (act === "remove") {
      v.list.splice(i, 1);
      v.edited = true;
      review.textContent = "";
      cards();
    }
    if (act === "undo") {
      let u = d.universe;
      for (const e of v.done.list) u = modify(u, "undo");
      v.text = v.done.text;
      v.done = null;
      api.rebuild(u, null, location.hash.slice(1) || "home");
    }
    if (act === "play")
      api.run(
        i === d.year
          ? { to: 22, destination: location.hash.slice(1) || "home" }
          : {
              years: i - d.year,
              destination: location.hash.slice(1) || "home",
            },
      );
  };
  cards();
}
