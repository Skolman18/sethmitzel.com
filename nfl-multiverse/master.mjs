import { parseCommands, Clarify } from "./commands.mjs";
import { suggest, names, normalize } from "./names.mjs";
import { examples } from "./templates.mjs";
import { candidates, requestHelper, endpoint } from "./helper.mjs";
import { yearOf } from "./finance.mjs";
import { describe, kinds, validate } from "./control.mjs";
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
export function masterBox(d) {
  return (
    '<section class="master"><div class="masterTitle"><label for="sentence">Master AI Box</label><a href="#events">Events & locks →</a></div><form id="quick"><textarea rows="2" id="sentence" maxlength="700" required autocomplete="off" aria-label="Describe an NFL scenario" aria-controls="matches" placeholder="Joe Burrow wins MVP in 2028 and JJ McCarthy wins MVP in 2029">' +
    esc(draft(d).text) +
    '</textarea><button class="primary">Review →</button></form><div id="matches" aria-label="Suggestions"></div><div class="masterTools">' +
    button("guide", "Build it step by step") +
    button("templates", "Examples") +
    '<small>Local parser</small></div><div id="assist" aria-live="polite"></div><div id="review" aria-live="polite"></div></section>'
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
    const ref = [e.year, e.t, e.round, e.pos].join("/");
    for (const next of v.list)
      if (next.ref && next.ref === old.ref && next !== old) {
        next.year += e.year - old.year;
        next.t = e.t;
        next.id = next.ref = ref;
        if (next.picks)
          next.picks = next.picks.map((k) =>
            k.replace(/^\d+/, (n) => +n + e.year - old.year),
          );
      }
    e.ref = ref;
  }
  v.list[index] = e;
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
    helper,
    person;
  function edit(index) {
    const e = v.list[index];
    v.edit = index;
    location.hash =
      "events/" + e.kind + "/" + (e.ref ? "rookie" : e.id || e.t || "");
  }
  function cards() {
    const issues = reviewIssues(d, v.list);
    review.innerHTML = !v.list.length
      ? ""
      : '<div class="previewTitle"><strong>Review ' +
        v.list.length +
        (v.list.length === 1 ? " event" : " events") +
        "</strong><small>Pending confirmation</small></div>" +
        v.list
          .map(
            (e, i) =>
              '<article class="scenario"><div class="scenarioCopy"><small>' +
              (i + 1) +
              " / " +
              (e.now
                ? "Now"
                : esc(e.year) +
                  (e.week ? " · Week " + esc(e.week) : " · Offseason")) +
              "</small><h3>" +
              esc(describe(d, e)) +
              "</h3>" +
              (e.t && e.id ? "<p>Team · " + esc(e.t) + "</p>" : "") +
              (issues[i] ? '<p class="warn">' + esc(issues[i]) + "</p>" : "") +
              '</div><div class="actions">' +
              button("edit", "Edit", i) +
              button("remove", "Remove", i) +
              (issues[i]
                ? ""
                : '<button type="button" class="primary" data-desk="confirm" data-master="commit" value="' +
                  i +
                  '">Confirm</button>') +
              "</div></article>",
          )
          .join("") +
        (v.list.length > 1 && !issues.some(Boolean)
          ? button("all", "Confirm all " + v.list.length + " events", "", true)
          : "");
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
  function update() {
    v.answers = {};
    v.text = input.value;
    v.list = [];
    help.textContent = "";
    review.textContent = "";
    selected = -1;
    choices = suggest(d, input.value.slice(0, input.selectionStart));
    matches.innerHTML = choices
      .map((x, i) => button("complete", x.label, i))
      .join("");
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
    } else if (ev.key === "Enter" && (ev.ctrlKey || ev.metaKey)) {
      ev.preventDefault();
      quick.requestSubmit();
    }
  };
  function parse() {
    clear();
    help.textContent = "";
    review.textContent = "";
    v.list = [];
    try {
      v.list = parseCommands(d, input.value, v.answers);
      const complete = v.list.find(
        (e) =>
          e.kind === "score" && d.games.some((g) => g.id === e.game && g.box),
      );
      if (complete) {
        if (v.list.length > 1)
          throw Error("Review a completed game separately from other locks.");
        v.list = [];
        location.hash =
          "editbox/" + complete.game + "/" + complete.as + "-" + complete.hs;
        return;
      }
      cards();
    } catch (e) {
      if (e instanceof Clarify) {
        help.innerHTML =
          "<label>" +
          esc(e.message) +
          '<select id="resolve"><option value="">Choose…</option>' +
          options(e.options) +
          "</select></label>";
        $("#resolve").onchange = (ev) => {
          if (ev.target.value) {
            v.answers[e.key] = ev.target.value;
            parse();
          }
        };
      } else {
        helper = candidates(d, input.value);
        help.textContent = e.message + " ";
        if (endpoint && helper.safe)
          help.insertAdjacentHTML(
            "beforeend",
            "<p>The free AI helper will receive this sentence, the simulation date and matching football names. The provider may use requests to improve its products.</p>" +
              button("ask", "Try free AI helper"),
          );
        else
          help.insertAdjacentHTML(
            "beforeend",
            button("guide", "Build it step by step"),
          );
      }
    }
    (v.list.length ? review : help).scrollIntoView({ block: "nearest" });
  }
  quick.onsubmit = (ev) => {
    ev.preventDefault();
    if (!api.busy()) parse();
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
            ? ["champ", "draft", "pick"]
            : [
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
      parse();
    }
    if (act === "ask") {
      const text = input.value;
      b.disabled = true;
      try {
        const events = await requestHelper(d, helper);
        if (input.isConnected && input.value === text) {
          v.list = events;
          help.textContent =
            "AI suggestion · Verify the names and dates before confirming.";
          cards();
        }
      } catch (err) {
        if (input.value === text) help.textContent = err.message;
      }
    }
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
      cards();
    }
    if (act === "commit" || act === "all") {
      const edits = act === "commit" ? [v.list[i]] : v.list.slice();
      const issue = reviewIssues(d, edits).find(Boolean);
      if (issue) {
        help.textContent = issue;
        return;
      }
      const remaining =
        act === "commit" ? v.list.filter((x, n) => n !== i) : [];
      api.batch(edits, remaining.length ? "master" : "events", () => {
        v.list = remaining;
        v.answers = {};
        if (!remaining.length) v.text = "";
      });
    }
  };
  cards();
}
