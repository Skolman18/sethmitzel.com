"use strict";
const KEY="recruiting-commits-v1";
const PROFILE_KEY = "recruiting-players-v1";
let DATA, players, edits, editing;
const $ = id => document.getElementById(id);
// Keep the original Sheet rank as identity, independent of the displayed order.
const committed = p => edits[p.id] ?? p.committed;
const fields = ["name", "from", "pos", "considering"];

function readLocal(key) {
  try { return JSON.parse(localStorage.getItem(key)) || {}; }
  catch { return {}; }
}

function loadPlayers() {
  edits = readLocal(KEY);
  const saved = readLocal(PROFILE_KEY);
  const originals = new Map(DATA.players.map(p => [p.rk, p]));
  const valid = saved.date === DATA.generatedAt && Array.isArray(saved.order) &&
    saved.order.length === originals.size && new Set(saved.order).size === originals.size &&
    saved.order.every(id => originals.has(id));
  const order = valid ? saved.order : [...originals.keys()];
  players = order.map(id => {
    const p = {...originals.get(id), id};
    const patch = valid && saved.changes?.[id];
    for (const key of fields) {
      if (typeof patch?.[key] === "string") p[key] = patch[key];
    }
    return p;
  });
  updateRanks();
}

function updateRanks() {
  const counts = new Map();
  players.forEach((p,i) => {
    p.rk = i + 1;
    const n = (counts.get(p.pos) || 0) + 1;
    counts.set(p.pos, n);
    p.posRk = p.pos + n;
  });
  const positions = [...new Set([...DATA.players, ...players].map(p => p.pos))].sort();
  const filter = $("posFilter");
  const previous = filter.value;
  filter.options.length = 1;
  $("positions").replaceChildren();
  for (const pos of positions) {
    filter.add(new Option(pos, pos));
    $("positions").append(new Option(pos, pos));
  }
  if (positions.includes(previous)) filter.value = previous;
}

function setCommitment(p, value) {
  if (value === p.committed) delete edits[p.id];
  else edits[p.id] = value;
}

function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function teamRows(){
  const m=new Map(DATA.schools.map(s=>[s,{team:s,commits:0,points:0,rankSum:0}]));
  for(const p of players){const s=committed(p);if(!s)continue;if(!m.has(s))m.set(s,{team:s,commits:0,points:0,rankSum:0});
    const t=m.get(s);t.commits++;t.points+=401-p.rk;t.rankSum+=p.rk;}
  return [...m.values()].sort((a,b)=>b.points-a.points||a.team.localeCompare(b.team));
}

let schools, picking, school, schoolFilter = "";
const arrow = '<svg aria-hidden="true"><use href="#down"/></svg>';
const slug = team => team.toLowerCase().replaceAll(" ", "-").replaceAll("&", "");
const schoolUrl = team => "?school=" + slug(team);
function logo(team) {
  if (!team || team === "__none") return "";
  const file = slug(team);
  return `<img src="logos/${esc(file)}.png" width="30" height="30" alt="">`;
}

function setupSchool() {
  const query = new URLSearchParams(location.search).get("school");
  school = schools.find(team => slug(team) === query);
  if (!school) return;
  const [nickname, primary, secondary] = schoolThemes[school] || ["", "#14294a", "#ec541d"];
  document.body.classList.add("school");
  document.body.style.setProperty("--primary", primary);
  document.body.style.setProperty("--secondary", secondary);
  document.title = school + " Recruiting — Seth Mitzel";
  $("back").href = "./";
  $("back").querySelector("span").textContent = "Recruit board";
  document.querySelector(".sport").textContent = "Recruiting class";
  document.querySelector("h1").textContent = school + " " + nickname;
  document.querySelector(".hero .wrap").insertAdjacentHTML("beforeend", logo(school));
  $("boardTitle").textContent = "Class Roster";
  $("showBoard").textContent = "Class roster";
  $("valueTitle").textContent = "Points";
  $("schoolFilter").innerHTML = "Switch school" + arrow;
  $("schoolFilter").disabled = false;
}

function render() {
  const rankings = teamRows();
  const index = rankings.findIndex(t => t.team === school);
  const team = rankings[index];
  const q = $("search").value.trim().toLowerCase(), pos = $("posFilter").value;
  const roster = school ? players.filter(p => committed(p) === school) : players;
  const rows = roster.filter(p =>
    (!q || p.name.toLowerCase().includes(q) || p.from.toLowerCase().includes(q)) &&
    (!pos || p.pos === pos) &&
    (!schoolFilter || committed(p) === (schoolFilter === "__none" ? "" : schoolFilter)));
  const total = roster.length;
  const signed = players.filter(committed).length;
  $("meta").innerHTML = team ?
    `<span><b>${team.commits ? "#" + (index+1) : "—"}</b> Class rank</span>
     <span><b>${total}</b> Commits</span><span><b>${team.points.toLocaleString("en-US")}</b> Points</span>
     <span><b>${total ? Math.round(team.rankSum/total) : "—"}</b> Avg rank</span>` :
    `<span><b>${total}</b> Recruits</span><span><b>${schools.length}</b> Schools</span>
    <span><b>${signed}</b> Committed</span><span><b>${total-signed}</b> Uncommitted</span>`;
  $("count").textContent = (rows.length === total ? total : rows.length + " of " + total) + (total === 1 ? " recruit" : " recruits");
  $("schoolLink").hidden = !schools.includes(schoolFilter);
  if (!$("schoolLink").hidden) {
    $("schoolLink").href = schoolUrl(schoolFilter);
    $("schoolLink").textContent = "View school →";
  }
  if (!school) $("schoolFilter").innerHTML = logo(schoolFilter) + `<span>${schoolFilter === "__none" ? "Uncommitted" : esc(schoolFilter || "All schools")}</span>` + arrow;
  $("empty").hidden = !!rows.length;
  $("empty").querySelector("span").textContent = total ? "No matching recruits." : "No commitments yet.";
  $("clear").hidden = !total;
  $("board").tBodies[0].innerHTML = rows.map(p => {
    const cur = committed(p);
    return `<tr><td>${p.rk}</td><td><strong>${esc(p.name)}</strong><small>${esc(p.from)}</small>
      ${p.considering ? `<small>Considering ${esc(p.considering)}</small>` : ""}</td>
      <td><span class="pos">${esc(p.pos)}</span><small>${esc(p.posRk)}</small></td>
      <td class="posRank">${esc(p.posRk)}</td>
      <td>${school ? `<b>+${401 - p.rk}</b>` : `<button class="commit" data-rk="${p.rk}" aria-haspopup="dialog"
        aria-label="Commitment for ${esc(p.name)}, ${esc(cur || "Uncommitted")}">
        ${logo(cur)}<span>${esc(cur || "Uncommitted")}</span>${arrow}</button>`}</td>
      <td class="editCol"><button data-edit="${p.id}" aria-label="Edit ${esc(p.name)}" title="Edit recruit" aria-haspopup="dialog"><svg><use href="#pencil"/></svg></button></td></tr>`;
  }).join("");
  $("teams").tBodies[0].innerHTML = rankings.map((t,i) =>
    `<tr><td>${i+1}</td><td><a href="${schoolUrl(t.team)}" ${school === t.team ? 'aria-current="page"' : ""} data-team="${esc(t.team)}">${logo(t.team)}${esc(t.team)}</a></td>
      <td>${t.commits}</td><td>${t.commits ? Math.round(t.rankSum/t.commits) : "—"}</td>
      <td>${t.points.toLocaleString("en-US")}</td></tr>`).join("");
}

function save() {
  try {
    const changes = {};
    const originals = new Map(DATA.players.map(p => [p.rk, p]));
    for (const p of players) {
      const changed = fields.filter(k => p[k] !== originals.get(p.id)[k]);
      if (changed.length) changes[p.id] = Object.fromEntries(changed.map(k => [k, p[k]]));
    }
    const order = players.map(p => p.id);
    if (!Object.keys(changes).length && order.every((id,i) => id === DATA.players[i].rk)) {
      localStorage.removeItem(PROFILE_KEY);
    } else {
      localStorage.setItem(PROFILE_KEY, JSON.stringify({date:DATA.generatedAt, order, changes}));
    }
    localStorage.setItem(KEY, JSON.stringify(edits));
    $("saveText").textContent = "Saved in this browser only";
  } catch {
    $("saveText").textContent = "Unable to save. Export your edits.";
  }
  render();
}

function showChoices() {
  const q = $("lookup").value.trim().toLowerCase();
  const current = picking ? committed(picking) : school || schoolFilter;
  const items = school || picking ? ["", ...schools] : ["", "__none", ...schools];
  $("choices").innerHTML = items.map(s => {
    const name = picking ? s || "Uncommitted" : s === "__none" ? "Uncommitted" : s || "All schools";
    if (!name.toLowerCase().includes(q)) return "";
    return `<button data-value="${esc(s)}" aria-pressed="${s === current}">${logo(s)}${esc(name)}</button>`;
  }).join("") || "<p>No schools found.</p>";
  $("choices").scrollTop = 0;
}

function openPicker(player) {
  picking = player;
  $("title").textContent = player ? "Commitment for " + player.name : school ? "Switch school" : "Filter by school";
  $("lookup").value = "";
  showChoices();
  $("picker").showModal();
}

function showTeams(active) {
  document.querySelector("main").classList.toggle("rankings", active);
  $("showTeams").setAttribute("aria-pressed", active);
  $("showBoard").setAttribute("aria-pressed", !active);
}

function filterTeam(team) {
  schoolFilter = team;
  $("search").value = $("posFilter").value = "";
  showTeams(false);
  render();
}

$("showBoard").onclick = () => showTeams(false);
$("showTeams").onclick = () => showTeams(true);
$("clear").onclick = () => filterTeam("");
$("schoolFilter").onclick = () => openPicker(null);
$("lookup").oninput = showChoices;
$("close").onclick = () => $("picker").close();
$("board").onclick = e => {
  const edit = e.target.closest("[data-edit]");
  if (edit) return openEditor(players.find(p => p.id === Number(edit.dataset.edit)));
  const button = e.target.closest("[data-rk]");
  if (button) openPicker(players[Number(button.dataset.rk) - 1]);
};
$("choices").onclick = e => {
  const button = e.target.closest("[data-value]");
  if (!button) return;
  const value = button.dataset.value;
  $("picker").close();
  if (school && !picking) {
    location.href = value ? schoolUrl(value) : "./";
    return;
  }
  if (picking) {
    setCommitment(picking, value);
    save();
    const next = document.querySelector(`[data-rk="${picking.rk}"]`) || $("schoolFilter");
    next.focus({preventScroll:true});
  } else {
    schoolFilter = value;
    render();
  }
};
document.addEventListener("click", e => {
  if (!e.target.closest("summary")) $("export").open = false;
});
document.addEventListener("keydown", e => {
  if (e.key === "Escape") $("export").open = false;
});

function openEditor(p) {
  editing = p;
  $("editWarning").hidden = true;
  $("playerName").value = p.name;
  $("playerName").setCustomValidity("");
  $("hometown").value = p.from;
  $("position").value = p.pos;
  $("commitment").value = committed(p);
  $("considering").value = p.considering;
  $("overall").max = players.length;
  $("overall").value = p.rk;
  syncRanks();
  $("editor").showModal();
}

function positionCode() {
  const code = $("position").value.toUpperCase();
  return code === "IOL" ? "iOL" : code;
}

// Inserting before the requested peer keeps both ranks unique and consistent.
function syncRanks(event) {
  const pos = positionCode();
  const others = players.filter(p => p !== editing);
  const peers = others.map((p,i) => p.pos === pos ? i : -1).filter(i => i >= 0);
  const overall = $("overall"), within = $("within");
  within.max = peers.length + 1;
  if (event?.target === within) {
    if (!within.validity.valid) return;
    const n = within.valueAsNumber;
    if (peers.length && n !== peers.filter(i => i < overall.valueAsNumber - 1).length + 1) {
      overall.value = n <= peers.length ? peers[n-1] + 1 : peers.at(-1) + 2;
    }
  } else if (overall.validity.valid) {
    within.value = peers.filter(i => i < overall.valueAsNumber - 1).length + 1;
  }
}

for (const id of ["overall", "within", "position"]) $(id).oninput = syncRanks;
$("playerName").oninput = e => e.target.setCustomValidity(e.target.value.trim() ? "" : "Enter a player name.");
$("cancel").onclick = $("dismiss").onclick = () => $("editor").close();
$("profile").onsubmit = e => {
  e.preventDefault();
  if (!$("editWarning").hidden && !confirm("Save these values over the latest version of this recruit?")) return;
  Object.assign(editing, {
    name: $("playerName").value.trim(), from: $("hometown").value.trim(),
    pos: positionCode(), considering: $("considering").value.trim()
  });
  setCommitment(editing, $("commitment").value);
  players.splice(players.indexOf(editing), 1);
  players.splice($("overall").valueAsNumber - 1, 0, editing);
  updateRanks();
  $("editor").close();
  save();
  const target = document.querySelector(`[data-edit="${editing.id}"]`) || $("search");
  target.focus({preventScroll:true});
  target.scrollIntoView({block:"nearest"});
};

// A school page and the national board may be open at the same time.
function refreshLocal() {
  if (!DATA) return;
  loadPlayers();
  if ($("editor").open) {
    editing = players.find(p => p.id === editing.id);
    $("editWarning").hidden = false;
  }
  if ($("picker").open) {
    if (picking) picking = players.find(p => p.id === picking.id);
    showChoices();
  }
  render();
}
window.addEventListener("pageshow", event => {
  if (event.persisted) refreshLocal();
});
window.addEventListener("storage", event => {
  if ([KEY, PROFILE_KEY, null].includes(event.key)) refreshLocal();
});

function download(name,text,type){const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.click();URL.revokeObjectURL(a.href)}
function currentPlayers(){return players.map(({id,...p})=>({...p,committed:edits[id] ?? p.committed}))}
fetch("data.json").then(r=>{if(!r.ok)throw new Error(r.status);return r.json()}).then(d=>{
  DATA=d;
  schools = d.schools.slice().sort();
  setupSchool();
  loadPlayers();
  $("commitment").add(new Option("Uncommitted", ""));
  schools.forEach(team => $("commitment").add(new Option(team, team)));
  for (const id of ["exportCsv","exportJson","reset","schoolFilter"]) $(id).disabled = false;
  ["search","posFilter"].forEach(id=>$(id).addEventListener("input",render));
  $("reset").onclick = () => {
    if (confirm("Reset all players, rankings and commitments to the Google Sheet data from " + d.generatedAt + "? All local edits will be cleared.")) {
      edits = {};
      players = DATA.players.map(p => ({...p, id:p.rk}));
      updateRanks();
      save();
    }
  };
  $("exportJson").addEventListener("click",()=>download("recruiting-board.json",JSON.stringify({...DATA,players:currentPlayers()},null,2),"application/json"));
  $("exportCsv").addEventListener("click",()=>{
    // Treat typed values as text when opened in a spreadsheet.
    const cell = value => {
      const text = String(value ?? "");
      const safe = /^[=+@-]/.test(text) ? "'" + text : text;
      return '"' + safe.replaceAll('"', '""') + '"';
    };
    download("recruiting-board.csv","RK,Name,POS,POS RK,Committed,From,Considering\n"+currentPlayers().map(p=>[p.rk,p.name,p.pos,p.posRk,p.committed,p.from,p.considering].map(cell).join(",")).join("\n"),"text/csv");
  });
  render();
}).catch(e=>{$("meta").textContent="Could not load data.json ("+e.message+")"});
