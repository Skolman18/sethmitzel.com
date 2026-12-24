import { buildBoard, draft, draftOrder, starters } from "./draft.mjs";
import { ABBRS, T } from "./standings.mjs";
import { teamPlayers } from "./finance.mjs";

// A mock draft runs on a copy, so nothing here reaches the saved universe.
export const canMock = (d) => !d.off?.order?.some((s) => s.id);
export function startMock(d, { team, rounds, seed }) {
  const year = d.year + 1,
    order = d.off?.order || draftOrder(d, year);
  const m = {
    ...d,
    seed: d.seed + "/mock/" + seed,
    players: { ...d.players },
    picks: { ...d.picks },
    log: [],
    locks: [],
    off: {
      year,
      phase: "Draft",
      board: d.off?.board || buildBoard(d, d.league, year),
      order: order
        .filter((s) => s.round <= rounds)
        .map((s) => ({ ...s, id: undefined })),
      you: team,
    },
  };
  m.mock = { team, rounds };
  toYou(m);
  return m;
}
export const onClock = (m) => m.off.order.find((s) => !s.id);
function toYou(m) {
  const left = m.off.order.filter((s) => !s.id);
  const mine = left.findIndex((s) => s.t === m.mock.team);
  const n = mine < 0 ? left.length : mine;
  if (n) draft(m, n);
}
// Your pick, or the club's own choice when no player is given.
export function pickMock(m, id) {
  if (!onClock(m)) throw Error("This mock draft is finished.");
  if (id && !available(m).some((x) => x.id === id))
    throw Error("That player is gone.");
  draft(m, 1, id);
  toYou(m);
}
export function finishMock(m) {
  draft(m, Infinity);
}
export function available(m) {
  const gone = new Set(m.off.order.map((s) => s.id));
  return m.off.board.filter((x) => !gone.has(x.id));
}
export function needs(d, t) {
  const list = teamPlayers(d, t);
  return Object.entries(starters)
    .filter(([pos]) => !["K", "P", "LS"].includes(pos))
    .map(([pos, n]) => {
      const depth = list
        .filter((p) => p.pos === pos)
        .sort((a, b) => b.ovr - a.ovr)
        .slice(0, n);
      const level =
        depth.reduce((s, p) => s + p.ovr, 0) + 50 * (n - depth.length);
      return [pos, level / n + (pos === "QB" ? 2 : 0)];
    })
    .sort((a, b) => a[1] - b[1])
    .slice(0, 3)
    .map(([pos]) => pos);
}
const value = (s, x) =>
  Math.max(-1, Math.min(1, Math.log((s.pick + 6) / (x.rank + 6))));
export function verdict(s, x) {
  const v = value(s, x);
  return v > 0.3
    ? "Steal"
    : v > 0.1
      ? "Good value"
      : v > -0.2
        ? "Fair"
        : "Reach";
}
export function report(m) {
  const by = Object.fromEntries(m.off.board.map((x) => [x.id, x]));
  const mine = m.off.order
    .filter((s) => s.id && s.t === m.mock.team)
    .map((s) => ({ s, x: by[s.id] }));
  const average =
    mine.reduce((n, { s, x }) => n + value(s, x), 0) / (mine.length || 1);
  const grade =
    [
      [0.22, "A"],
      [0.1, "A−"],
      [0, "B+"],
      [-0.1, "B"],
      [-0.25, "C+"],
      [-0.45, "C"],
    ].find(([n]) => average >= n)?.[1] || "D";
  return { by, mine, grade };
}

export function mockPage(
  d,
  m,
  { esc, panel, table: plainTable, club, status, error },
) {
  const table = draftTable(plainTable);
  if (!m) {
    if (!canMock(d))
      return `<p class="panel pad">The ${d.year + 1} draft has started, so mocks are closed. They open again next season.</p>`;
    return `<section class="panel pad mockSetup"><h2>${d.year + 1} mock draft</h2><p>Pick for one team while the other clubs draft by grade and need. Nothing here changes your universe, so run as many as you like.</p><div class="mockForm"><label>Your team<select id="mockTeam"><option value="">Watch all 32 teams</option>${ABBRS.slice()
      .sort((a, b) => T[a].name.localeCompare(T[b].name))
      .map((t) => `<option value="${t}">${esc(T[t].name)}</option>`)
      .join(
        "",
      )}</select></label><label>Rounds<select id="mockRounds"><option>1</option><option>3</option><option selected>7</option></select></label></div><button class="primary" data-mock="start">Start mock draft</button></section>`;
  }
  const { by, mine, grade } = report(m),
    slot = onClock(m),
    { team } = m.mock;
  const made = m.off.order.filter((s) => s.id);
  const board = (list) =>
    table(
      ["Pick", "Team", "Player", "Pos", "College", "Rank"],
      list.map((s) => [
        s.round + "." + s.pick,
        club(s.t, true),
        (s.t === team ? "<b>" : "") +
          esc(by[s.id].name) +
          (s.t === team ? "</b>" : ""),
        by[s.id].role,
        esc(by[s.id].college),
        by[s.id].rank,
      ]),
    );
  const yours = mine.length
    ? panel(
        "Your picks",
        table(
          ["Pick", "Player", "Pos", "College", "Rank", "Value"],
          mine.map(({ s, x }) => [
            s.round + "." + s.pick,
            esc(x.name),
            x.role,
            esc(x.college),
            x.rank,
            verdict(s, x),
          ]),
        ),
      )
    : "";
  if (!slot)
    return `<section class="panel pad mockSetup"><h2>${team ? T[team].name + (mine.length ? " draft grade: " + grade : "") : "Mock draft complete"}</h2><p>${team ? (mine.length ? "The grade compares where you picked each player with his ranking." : "This team had no picks in the rounds you chose.") : made.length + " picks made."}</p><button class="primary" data-mock="new">New mock draft</button></section>${yours}${panel("Full results", board(made))}`;
  return `<section class="panel pad mockSetup"><div class="label">You’re on the clock · Round ${slot.round}</div><h2>#${slot.pick} ${club(slot.t)}${slot.via !== slot.t ? " via " + slot.via : ""}</h2><p>Biggest needs: ${needs(m, team).join(", ")}</p><div class="actions"><button data-mock="auto">Pick for me</button><button data-mock="finish">Finish it for me</button><button data-mock="new">Start over</button></div><p class="notice" role="alert">${esc(error || "")}</p></section>${panel(
    "Best available",
    prospectTable(available(m), {
      esc,
      table: plainTable,
      status,
      action: (x) =>
        `<button data-mock="pick" data-id="${x.id}">Draft</button>`,
    }),
  )}${yours}${made.length ? panel("Picks so far", board(made.slice().reverse())) : ""}`;
}

// Names read better from the left; the shared table right-aligns every column.
const words = [
  "Player",
  "Prospect",
  "Team",
  "Pos",
  "College",
  "Status",
  "Value",
];
const draftTable = (table) => (cols, rows) => {
  const box = document.createElement("div");
  box.innerHTML = table(cols, rows);
  box.firstElementChild.classList.add("draftTable");
  for (const row of box.querySelectorAll("tr"))
    [...row.children].forEach((cell, i) => {
      if (words.includes(cols[i])) cell.className = "words";
    });
  return box.innerHTML;
};

// One searchable board for mocks and the real draft room.
const view = { find: "", pos: "" };
const plain = (s) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[^a-z0-9]/g, "");
export function prospectTable(list, o) {
  const positions = ["QB", "RB", "WR", "TE", "OL", "DL", "LB", "DB", "K", "P"];
  current = { list, o };
  return `<div class="pad boardTools"><input type="search" id="boardFind" value="${o.esc(view.find)}" placeholder="Find a player or college" aria-label="Find a player or college"><select id="boardPos" aria-label="Position"><option value="">All positions</option>${positions.map((p) => `<option ${p === view.pos ? "selected" : ""}>${p}</option>`).join("")}</select></div><div id="boardRows">${rows()}</div>`;
}
let current;
function rows() {
  const { list, o } = current,
    q = plain(view.find);
  const hits = list.filter(
    (p) =>
      (!view.pos || p.pos === view.pos) &&
      (!q || plain(p.name + " " + p.college).includes(q)),
  );
  if (!hits.length) return '<p class="pad">No matches.</p>';
  const extra = hits.some((p) => p.status);
  return (
    draftTable(o.table)(
      [
        "Rank",
        "Prospect",
        ...(o.action ? [""] : []),
        "Pos",
        "College",
        "Grade",
        ...(extra ? ["Status"] : []),
      ],
      hits
        .slice(0, 150)
        .map((p) => [
          p.rank,
          o.esc(p.name),
          ...(o.action ? [o.action(p)] : []),
          p.role,
          o.esc(p.college),
          p.grade > 200 ? "—" : p.grade,
          ...(extra ? [o.status(p)] : []),
        ]),
    ) +
    (hits.length > 150
      ? `<p class="pad muted">Showing the top 150 of ${hits.length.toLocaleString("en-US")}. Search to find anyone else.</p>`
      : "")
  );
}
export function bindBoard() {
  const find = document.querySelector("#boardFind"),
    pos = document.querySelector("#boardPos");
  if (!find) return;
  const show = () => {
    view.find = find.value;
    view.pos = pos.value;
    document.querySelector("#boardRows").innerHTML = rows();
  };
  find.oninput = show;
  pos.onchange = show;
}
export function clearFind() {
  view.find = "";
}
