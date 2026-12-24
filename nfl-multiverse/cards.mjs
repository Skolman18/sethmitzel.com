import { inflate } from "./history.mjs";
import { T } from "./standings.mjs";
import { count } from "./format.mjs";
import { gameTable } from "./profile.mjs";

// Only fetch the index and the pack containing the requested PNG. The object
// URL belongs to this image alone, so changing players never pins a season's photos.
async function read(path) {
  const response = await fetch(path);
  if (!response.ok) throw Error(path);
  return response.arrayBuffer();
}
let portraits;
async function portrait(host, p, esc) {
  try {
    const index = await (portraits ??= read("portraits/index.json")
      .then(inflate)
      .catch((e) => {
        portraits = null;
        throw e;
      }));
    if (!Object.hasOwn(index, p.id) || !host.isConnected) return;
    const [part, start, size, credit, file, license, url] = index[p.id];
    const bytes = await read("portraits/" + part + ".bin");
    if (!host.isConnected) return;
    const img = new Image();
    img.alt = p.name;
    img.className = "cutout";
    img.src = URL.createObjectURL(
      new Blob([bytes.slice(start, start + size)], { type: "image/png" }),
    );
    try {
      await img.decode();
      if (!host.isConnected) return;
      host.replaceChildren(img);
      const source =
        "https://commons.wikimedia.org/wiki/File:" + encodeURIComponent(file);
      host.closest(".bio").querySelector(".credit").innerHTML =
        `<a href="${source}" target="_blank" rel="noopener">Photo by ${esc(credit)}</a> · <a href="${esc(url)}" target="_blank" rel="noopener">${esc(license)}</a> · Cropped and background removed`;
    } finally {
      URL.revokeObjectURL(img.src);
    }
  } catch {
    /* The team logo remains visible offline or when a source is unavailable. */
  }
}
export function bio(p, tab, year, { esc, team, logo }) {
  const inches = Number(p.height),
    status =
      p.designation ||
      { ACT: "Active", RES: "Reserve", DEV: "Practice squad" }[p.status] ||
      p.status;
  const facts = {
    Age: p.age ?? "—",
    Born: p.birth,
    Height: inches
      ? Math.floor(inches / 12) + "′ " + (inches % 12) + "″"
      : null,
    Weight: p.weight ? p.weight + " lb" : null,
    College: p.college,
    Draft: p.pick
      ? [p.year, p.round && "Rd " + p.round, "Pick " + p.pick]
          .filter(Boolean)
          .join(" · ")
      : "Undrafted / unknown",
    Experience:
      p.experience == null
        ? null
        : p.experience === 0
          ? "Rookie"
          : p.experience + (+p.experience === 1 ? " year" : " years"),
    Status: [status, p.injury].filter(Boolean).join(" · "),
  };
  const base = "#player/" + p.id;
  return `<section class="bio panel" style="--club:${T[p.t]?.bg || "#394556"}">
 <div class="identity head"><div class="portrait">${T[p.t] ? logo(p.t) : "<b>" + esc(p.role) + "</b>"}</div>
 <div class="bioTitle"><div class="label">${esc(p.pos || p.role)}${p.number != null && p.number !== "" ? " · #" + esc(p.number) : ""} &nbsp; / &nbsp; ${year}</div>
 <h1>${esc(p.name)}</h1>${p.t ? team(p.t) : esc(p.status)}</div>
 <div class="grade"><small>OVR</small><strong>${esc(p.ovr)}</strong></div></div>
 <dl>${Object.entries(facts)
   .map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v || "—")}</dd></div>`)
   .join("")}</dl>
 <ul class="honors" aria-label="Career honors"></ul>
 <div class="credit"></div>
 <nav aria-label="Player sections">${Object.entries({
   overview: "Overview",
   stats: "Stats",
   log: "Game log",
   ratings: "Ratings",
   deal: "Contract",
 })
   .map(
     ([key, text]) =>
       `<a href="${base}${key === "overview" ? "" : "/" + key}" ${key === tab ? 'aria-current="page"' : ""}>${text}</a>`,
   )
   .join("")}</nav>
 </section>`;
}
export async function gameRows(d, id, year) {
  if (year < 2026) {
    const { games, players } = await inflate(
      await read("logs/" + year + ".gz"),
    );
    return (players[id] || []).map(([key, t, line]) => {
      const [stage, week, date, away, home, as, hs] = games[key];
      return {
        g: { stage, week, date, away, home, as, hs, real: true },
        t,
        line,
      };
    });
  }
  const games =
    year === d.year
      ? d.games
      : (await inflate(d.archive.find((a) => a.year === year).bytes)).games;
  return games.flatMap((g) =>
    Object.entries(g.box || {})
      .filter(([, b]) => b.lines[id])
      .map(([t, b]) => ({ g, t, line: b.lines[id] })),
  );
}
export function gameLog(d, p, requested) {
  const first = Math.max(
    2005,
    Math.min(
      d.year,
      +p.year || d.year - (+p.experience || 0),
      Number.isInteger(+requested) && +requested >= 2005 ? +requested : d.year,
    ),
  );
  const options = Array.from(
    { length: d.year - first + 1 },
    (_, i) => d.year - i,
  ).filter(
    (y) => y === d.year || y < 2026 || d.archive?.some((a) => a.year === y),
  );
  const year = options.includes(+requested) ? +requested : d.year;
  return `<section class="panel"><h2>Game log<select id="logYear" aria-label="Game log season">${options.map((y) => `<option ${y === year ? "selected" : ""}>${y}</option>`).join("")}</select></h2><div id="performances" aria-live="polite" class="gameLogs"><p class="pad">Loading ${year} games…</p></div></section>`;
}
export async function wireCard(d, p, { esc, logo, mark, period, table }) {
  const host = document.querySelector(".portrait");
  if (!host) return;
  portrait(host, p, esc);
  const menu = document.querySelector("#logYear"),
    games = document.querySelector("#performances"),
    recent = !menu;
  if (!games) return;
  let year = menu ? +menu.value : d.year;
  if (menu)
    menu.onchange = () =>
      (location.hash = "player/" + p.id + "/log/" + menu.value);
  try {
    let rows = await gameRows(d, p.id, year);
    // Before Week 1, show how last season ended.
    if (recent && !rows.length && (year === 2026 || d.archive?.length))
      rows = await gameRows(d, p.id, --year);
    if (!games.isConnected) return;
    const open = (g, text) =>
      year === d.year
        ? `<a class="link" href="#box/${g.id}">${text}</a>`
        : `<button data-view="${year}" data-game="${g.id}">${text}</button>`;
    if (recent && rows.length)
      games.previousElementSibling.querySelector("span").textContent =
        "Recent games · " + year;
    games.innerHTML = rows.length
      ? gameTable(p, rows, {
          table,
          logo,
          mark,
          period,
          esc,
          open,
          recent,
        })
      : `<p class="pad">No games on file for ${year}.</p>`;
  } catch {
    if (!games.isConnected) return;
    games.innerHTML =
      '<p class="pad">Games unavailable. <button>Try again</button></p>';
    games
      .querySelector("button")
      .addEventListener("click", () =>
        wireCard(d, p, { esc, logo, mark, period, table }),
      );
  }
}
export function directory(d, { logo, esc }) {
  const search = document.querySelector("#findPlayer");
  const normalize = (s) =>
    s
      .toLowerCase()
      .normalize("NFD")
      .replace(/[^a-z0-9]/g, "");
  const all = Object.values(d.players)
    .sort((a, b) => b.ovr - a.ovr || a.name.localeCompare(b.name))
    .map((p) => [
      p,
      normalize([p.name, p.t, T[p.t]?.name, p.pos, p.status].join(" ")),
    ]);
  let limit = 60;
  function show() {
    const q = normalize(search.value);
    const hits = all.filter(([, text]) => text.includes(q));
    document.querySelector("#playerList").innerHTML =
      `<p class="muted pad">${count(hits.length)} players · Highest overall first</p>` +
      hits
        .slice(0, limit)
        .map(
          ([p]) =>
            `<a class="list" href="#player/${p.id}"><span class="team">${T[p.t] ? logo(p.t) : ""}<b>${esc(p.name)}</b></span><small>${esc(p.t || p.status)} · ${esc(p.pos || p.role)} · ${p.ovr} OVR</small></a>`,
        )
        .join("") +
      (hits.length > limit
        ? '<button class="full" id="morePlayers">Show more</button>'
        : "");
    document.querySelector("#morePlayers")?.addEventListener("click", () => {
      limit += 60;
      show();
    });
  }
  search.oninput = () => {
    limit = 60;
    show();
  };
  show();
}
