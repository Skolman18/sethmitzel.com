import { inflate } from "./history.mjs";
import { T } from "./standings.mjs";
import { count } from "./format.mjs";
import { groups } from "./box-edit.mjs";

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
 <div class="credit"></div>
 <nav aria-label="Player sections">${Object.entries({
   career: "Career stats",
   log: "Game log",
   ratings: "Ratings",
   deal: "Contract",
 })
   .map(
     ([key, text]) =>
       `<a href="${base}${key === "career" ? "" : "/" + key}" ${key === tab ? 'aria-current="page"' : ""}>${text}</a>`,
   )
   .join("")}</nav>
 </section>`;
}
const postseason = {
  WC: "Wild Card",
  DIV: "Divisional",
  CON: "Conference",
  SB: "Super Bowl",
};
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
function highlights(l) {
  const numbers = [];
  if (l.att)
    numbers.push(
      l.cmp || 0,
      "/",
      l.att,
      " · ",
      count(l.pass || 0),
      " pass yds · ",
      l.ptd || 0,
      " TD · ",
      l.int || 0,
      " INT",
    );
  if (l.rush)
    numbers.push(
      numbers.length ? " · " : "",
      l.rush,
      " car · ",
      count(l.ry || 0),
      " rush yds · ",
      l.rtd || 0,
      " TD",
    );
  if (l.tgt || l.rec)
    numbers.push(
      numbers.length ? " · " : "",
      l.rec || 0,
      " rec · ",
      count(l.yards || 0),
      " rec yds · ",
      l.td || 0,
      " TD",
    );
  if (numbers.length) return numbers.join("");
  return (
    Object.values(groups)
      .flatMap((cols) =>
        Object.entries(cols)
          .filter(([k]) => l[k])
          .map(([k, title]) => count(l[k]) + " " + title),
      )
      .join(" · ") || "No recorded stats"
  );
}
export async function wireCard(d, p, { esc, logo, mark, lines, period }) {
  const host = document.querySelector(".portrait");
  if (!host) return;
  portrait(host, p, esc);
  const menu = document.querySelector("#logYear");
  if (!menu) return;
  const year = +menu.value;
  menu.onchange = () =>
    (location.hash = "player/" + p.id + "/log/" + menu.value);
  const games = document.querySelector("#performances");
  try {
    const rows = await gameRows(d, p.id, year);
    if (!games.isConnected) return;
    games.innerHTML =
      rows
        .sort((a, b) => a.g.week - b.g.week)
        .map(({ g, t, line }) => {
          const home = g.home === t,
            other = home ? g.away : g.home,
            a = home ? g.hs : g.as,
            b = home ? g.as : g.hs;
          const time =
            postseason[g.stage] ||
            (g.stage === "REG" ? "Week " + g.week : period(g.week));
          return `<details><summary><span>${time}<small>${esc(g.date || year)}</small></span>
 <span class="team">${esc(t)} ${home ? "vs" : "@"} ${logo(other)} ${esc(other)}</span>
 <span><b class="${a > b ? "won" : a < b ? "lost" : ""}">${a > b ? "W" : a < b ? "L" : "T"} ${a}–${b}</b> ${mark(g)}</span>
 <span>${highlights(line)}</span></summary>
 <div class="pad">${g.id ? (year === d.year ? `<a class="link" href="#box/${g.id}">Open box score →</a>` : `<button data-view="${year}" data-game="${g.id}">Open archived box score →</button>`) : ""}
 ${lines([[esc(t), line]], "Team", true) || "No individual stats recorded."}</div></details>`;
        })
        .join("") ||
      `<p class="pad">No individual game lines on file for ${year}.</p>`;
  } catch {
    if (games.isConnected)
      games.innerHTML =
        '<p class="pad">Game log unavailable. <button>Try again</button></p>';
    games
      .querySelector("button")
      ?.addEventListener("click", () =>
        wireCard(d, p, { esc, logo, mark, lines, period }),
      );
  }
}
export function directory(d, { player, logo, esc }) {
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
            `<div class="list"><span class="team">${T[p.t] ? logo(p.t) : ""}${player(p.id)}</span><small>${esc(p.t || p.status)} · ${esc(p.pos || p.role)} · ${p.ovr} OVR</small></div>`,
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
