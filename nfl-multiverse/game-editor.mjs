import { count } from "./format.mjs";
import { groups, reviseGame } from "./box-edit.mjs";
const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const clock = (n) => Math.floor(n / 60) + ":" + String(n % 60).padStart(2, "0");
export function gameEditor(d, id) {
  const g = d.games.find((g) => g.id === id);
  if (!g?.box) return '<a href="#scores">Return to scores</a>';
  const score = (t, k) =>
    "<label>" +
    t +
    ' final score<input name="' +
    k +
    '" type="number" inputmode="numeric" required min="0" max="150" value="' +
    g[k] +
    '"></label>';
  return (
    '<div class="head"><div><div class="label">' +
    d.year +
    " / Week " +
    g.week +
    '</div><h1>Edit score & box score</h1></div><a class="link" href="#box/' +
    id +
    '">Cancel</a></div>' +
    '<form id="changeGame" class="panel pad editor"><div class="gameFields">' +
    score(g.away, "as") +
    score(g.home, "hs") +
    "<label>" +
    g.away +
    ' possession<input type="text" name="possession" required value="' +
    clock(g.box[g.away].time) +
    '" pattern="[0-9]{1,3}:[0-5][0-9]"></label><label><input name="ot" type="checkbox" ' +
    (g.ot ? "checked" : "") +
    "> Overtime</label></div>" +
    '<p>Change the final alone to rebalance scoring plays. Change player stats to recalculate team totals and the score. Review the adjustments before saving.</p><div class="gameFields"><label>Team<select name="club"><option>' +
    g.away +
    "</option><option>" +
    g.home +
    '</option></select></label><label>Stats<select name="group">' +
    Object.keys(groups)
      .map((name) => "<option>" + name + "</option>")
      .join("") +
    '</select></label></div><div id="lineEditor"></div><div class="actions"><button type="button" data-clear>Reset changes</button><button class="primary">Review changes →</button></div><div id="gameReview" role="status"></div></form>'
  );
}
export function wireGame(d, id, live, rebuild, scope) {
  const form = document.querySelector("#changeGame");
  if (!form) return;
  const g = d.games.find((g) => g.id === id),
    f = form.elements,
    target = document.querySelector("#lineEditor"),
    review = document.querySelector("#gameReview"),
    edits = new Map(),
    added = new Set();
  let pending;
  function render() {
    const team = f.club.value,
      cols = groups[f.group.value],
      list = g.box[team].lines;
    const ids = [
      ...new Set([
        ...Object.keys(list),
        ...Object.keys(d.players).filter(
          (id) =>
            d.players[id].t === team &&
            !g.box[team === g.home ? g.away : g.home].lines[id],
        ),
      ]),
    ].filter((id) => d.players[id]);
    const prefix = team + "/" + f.group.value + "/";
    const visible = ids.filter(
      (id) =>
        added.has(prefix + id) ||
        Object.keys(cols).some(
          (k) => list[id]?.[k] || edits.has(team + "/" + id + "/" + k),
        ),
    );
    visible.sort(
      (a, b) =>
        (list[b]?.[Object.keys(cols)[0]] || 0) -
        (list[a]?.[Object.keys(cols)[0]] || 0),
    );
    target.innerHTML =
      '<div class="scroll"><table><thead><tr><th>Player</th>' +
      Object.values(cols)
        .map((c) => "<th>" + c + "</th>")
        .join("") +
      "</tr></thead><tbody>" +
      visible
        .map((id) => {
          const p = d.players[id];
          return (
            "<tr><td>" +
            esc(p.name) +
            "</td>" +
            Object.keys(cols)
              .map((k) => {
                const name = team + "/" + id + "/" + k;
                return (
                  '<td><input data-cell="' +
                  name +
                  '" aria-label="' +
                  esc(p.name + " " + cols[k]) +
                  '" value="' +
                  (edits.get(name)?.[3] ?? list[id]?.[k] ?? 0) +
                  '" required type="number" step="' +
                  (k === "sack" ? "0.5" : "1") +
                  '"></td>'
                );
              })
              .join("") +
            "</tr>"
          );
        })
        .join("") +
      '</tbody></table></div><label>Add a stat line<select name="add"><option value="">Choose player</option>' +
      ids
        .filter((id) => !visible.includes(id))
        .sort((a, b) => d.players[a].name.localeCompare(d.players[b].name))
        .map(
          (id) =>
            '<option value="' +
            esc(id) +
            '">' +
            esc(d.players[id].name + " · " + d.players[id].role) +
            "</option>",
        )
        .join("") +
      "</select></label>";
    f.add.onchange = () => {
      if (f.add.value) {
        added.add(prefix + f.add.value);
        render();
      }
    };
  }
  f.club.onchange = f.group.onchange = render;
  form.querySelector("[data-clear]").onclick = () => {
    form.reset();
    edits.clear();
    added.clear();
    review.textContent = "";
    pending = null;
    render();
  };
  form.oninput = (ev) => {
    pending = null;
    review.textContent = "";
    const key = ev.target.dataset.cell;
    if (!key) return;
    const [t, id, k] = key.split("/"),
      n = ev.target.valueAsNumber;
    if (n === (g.box[t].lines[id]?.[k] || 0)) edits.delete(key);
    else edits.set(key, [t, id, k, n]);
  };
  form.onsubmit = (ev) => {
    ev.preventDefault();
    try {
      const patch = {
        year: d.year,
        week: g.week,
        id: g.id,
        stats: [...edits.values()],
        ot: f.ot.checked,
      };
      for (const key of ["as", "hs"])
        if (+f[key].value !== g[key]) patch[key] = +f[key].value;
      const [minutes, seconds] = f.possession.value.split(":").map(Number);
      if (minutes * 60 + seconds !== g.box[g.away].time)
        patch.time = minutes * 60 + seconds;
      const result = reviseGame(d, g, patch);
      const differences = [];
      for (const t of [g.away, g.home]) {
        const before = g.box[t],
          after = result.box[t];
        if (before.time !== after.time)
          differences.push(
            t +
              " possession · " +
              clock(before.time) +
              " → " +
              clock(after.time),
          );
        for (const [player, l] of Object.entries(after.lines))
          for (const [name, cols] of Object.entries(groups)) {
            const delta = Object.keys(cols)
              .filter((k) => (l[k] || 0) !== (before.lines[player]?.[k] || 0))
              .map(
                (k) =>
                  cols[k] +
                  " " +
                  count(before.lines[player]?.[k] || 0) +
                  " → " +
                  count(l[k] || 0),
              );
            if (delta.length)
              differences.push(
                d.players[player].name +
                  " · " +
                  name +
                  " · " +
                  delta.join(", "),
              );
          }
      }
      if (
        !differences.length &&
        g.hs === result.hs &&
        g.as === result.as &&
        !!result.ot === !!g.ot
      )
        throw Error("Change a score or stat first.");
      pending = patch;
      review.innerHTML =
        '<div class="review"><small>Edited final</small><h2>' +
        g.away +
        " " +
        result.as +
        " – " +
        g.home +
        " " +
        result.hs +
        (result.ot ? " OT" : "") +
        "</h2>" +
        differences.map((x) => "<p>" + esc(x) + "</p>").join("") +
        '<p>This will replay the rest of this timeline, including playoff matchups and awards. Use Undo in Events to restore the previous version.</p><button class="primary" type="button" data-apply-game>Save score & stats</button></div>';
      review.querySelector("button").onclick = async () => {
        if (!pending) return;
        const u = structuredClone(live.universe);
        u.redo = [];
        u.commands.push({ box: pending, year: patch.year, week: patch.week });
        await rebuild(
          u,
          null,
          live.year === d.year ? "box/" + g.id : "history",
        );
      };
    } catch (err) {
      review.textContent = err.message;
    }
    review.scrollIntoView({ block: "nearest" });
  };
  render();
  if (/^\d{1,3}-\d{1,3}$/.test(scope)) {
    [f.as.value, f.hs.value] = scope.split("-");
    form.requestSubmit();
  }
}
