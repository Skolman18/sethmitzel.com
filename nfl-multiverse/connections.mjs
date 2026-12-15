import { forecast, hires, toPredictor } from "./bridge.mjs";
import { ABBRS, T } from "./standings.mjs";
import { importSources, readScenario, token } from "./local.mjs";

export function sendSeason(d) {
  const id = crypto.randomUUID();
  sessionStorage.setItem("mv-" + id, JSON.stringify(toPredictor(d)));
  location.assign("../playoff-predictor.html#multiverse=" + id);
}
export function connections(d, kind, t, { esc, head, panel, sub }) {
  const staff = kind === "staff";
  return (
    head(
      "Connected tools",
      staff ? "Import a staff" : "Start from the Predictor",
    ) +
    sub(
      {
        "connect/predictor": "Playoff Predictor",
        "connect/staff": "Coaching Staff Builder",
      },
      staff ? "connect/staff" : "connect/predictor",
    ) +
    '<div class="grid">' +
    panel(
      staff ? "Saved staffs" : "Saved scenarios",
      '<form id="sourceForm" class="editor pad"><label>Source<select id="savedSources"><option>Loading…</option></select></label><small id="connectionNote"></small>' +
        (staff
          ? '<label>Hire for<select id="hireTeam">' +
            ABBRS.map(
              (a) =>
                '<option value="' +
                a +
                '" ' +
                (a === t ? "selected" : "") +
                ">" +
                T[a].city +
                " " +
                T[a].name +
                "</option>",
            ).join("") +
            "</select></label>"
          : '<label>Universe name<input id="importName" maxlength="48" value="Predictor timeline" required></label>') +
        '<button class="primary" disabled>Review import</button><a href="../' +
        (staff ? "coaching-staff-builder" : "playoff-predictor") +
        '.html">Open ' +
        (staff ? "Staff Builder" : "Playoff Predictor") +
        " ↗</a></form>",
    ) +
    '<div id="incoming">' +
    panel(
      "How it works",
      '<p class="pad">' +
        (staff
          ? "Hire the selected coaches in " +
            esc(d.universe.name) +
            ". Filled leadership roles replace the incumbent. A board with assistants replaces the assistant group. Departing coaches enter Former coaches. You can undo the import in Events."
          : "Start a separate universe at the latest completed week. Existing real finals stay in place. Playoff and 2027 picks apply when the selected teams meet in the specified round or fixture. Explicit score edits take precedence.") +
        "</p>",
    ) +
    "</div></div>"
  );
}
export async function wireConnections(
  kind,
  { esc, panel, table, busy, run, start, base },
) {
  const staff = kind === "staff",
    form = document.querySelector("#sourceForm"),
    select = form.querySelector("select"),
    note = form.querySelector("small"),
    preview = document.querySelector("#incoming");
  let choices = [];
  try {
    if (staff) {
      for (const key of Object.keys(localStorage).sort()) {
        if (!/^csb:(staff|prev):/.test(key)) continue;
        const data = JSON.parse(localStorage.getItem(key));
        if (
          data &&
          (data.slots?.length || data.HC || data.OC || data.DC || data.STC)
        )
          choices.push({
            name:
              key.split(":")[2] +
              (key.includes("prev") ? " · Previous" : " · This device"),
            data,
          });
      }
    } else {
      const enc = localStorage.getItem("pp-nfl-2026"),
        next = localStorage.getItem("pp-nfl-2026-27");
      if (enc || next)
        choices.push({
          name: "Current picks · This device",
          enc: enc || "",
          next: JSON.parse(next || "null"),
        });
    }
  } catch {
    note.textContent = "Local saves unavailable. ";
  }
  try {
    for (const s of await importSources(staff))
      choices.push({
        ...s,
        name:
          (staff ? (s.team || "Untitled") + " · " : "") +
          (s.auto ? "Autosave" : s.name) +
          " · Cloud",
      });
  } catch {
    note.textContent += "Could not load cloud saves. ";
  }
  if (!token)
    note.textContent += "Sign in under Universes to include cloud saves.";
  select.innerHTML =
    choices
      .map((s, i) => '<option value="' + i + '">' + esc(s.name) + "</option>")
      .join("") || "<option>No saves found</option>";
  form.querySelector("button").disabled = !choices.length;
  let revision = 0;
  form.oninput = () => {
    revision++;
    preview.replaceChildren();
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    const current = ++revision;
    preview.textContent = "Checking this save…";
    try {
      const s = choices[select.value];
      const json = async (path) => {
        const r = await fetch("../" + path + ".json");
        if (!r.ok) throw Error("Cannot load " + path);
        return r.json();
      };
      let confirm;
      if (staff) {
        const rows = hires(s.data, (await json("coaching-staffs")).roles);
        if (!rows.length) throw Error("This staff has no hires yet.");
        if (revision !== current) return;
        const t = form.querySelector("#hireTeam").value;
        preview.innerHTML = panel(
          "Hire for " + T[t].name,
          table(
            ["Coach", "Role"],
            rows.map(([n, title]) => [esc(n), esc(title)]),
          ) +
            '<div class="pad"><button class="primary">Confirm ' +
            rows.length +
            " hires</button></div>",
        );
        confirm = () =>
          run({ staffImport: { t, rows }, destination: "team/" + t });
      } else {
        const [enc, schedule, next, d] = await Promise.all([
          s.enc ?? readScenario(s.id),
          json("nfl-2026"),
          json("nfl-2027"),
          base(),
        ]);
        const { picks, ignored } = forecast(enc, schedule, next, d, s.next);
        if (!picks.length)
          throw Error(
            "No upcoming picks in this save. Make picks in the Predictor and try again.",
          );
        if (current !== revision) return;
        const title = form.querySelector("#importName").value.trim();
        preview.innerHTML = panel(
          "Week " + d.week + " · " + picks.length + " picks",
          '<div class="pad"><p>' +
            ignored.length +
            ' completed matchups skipped. Wins without a supported score will use a simulated score.</p><button class="primary">Create universe with picks</button></div>' +
            table(
              ["Year", "Game", "Pick"],
              picks.map((p) => [
                p.year,
                p.away +
                  (p.week ? " vs " : " at ") +
                  p.home +
                  (p.week ? " · W" + p.week : ""),
                p.win + (p.as != null ? " · " + p.as + "–" + p.hs : ""),
              ]),
            ),
        );
        confirm = () => start(d, title, picks);
      }
      preview.querySelector("button").onclick = () => {
        if (!busy() && current === revision) confirm();
      };
    } catch (error) {
      preview.textContent = error.message;
    }
  };
}
