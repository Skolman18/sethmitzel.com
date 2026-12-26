"use strict";
const KEY="recruiting-commits-v1";
let DATA=null, edits={};
try{edits=JSON.parse(localStorage.getItem(KEY)||"{}")}catch(e){edits={}}
const $=id=>document.getElementById(id);
const committed=p=>Object.prototype.hasOwnProperty.call(edits,p.rk)?edits[p.rk]:p.committed;
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function teamRows(){
  const m=new Map(DATA.schools.map(s=>[s,{team:s,commits:0,points:0,rankSum:0}]));
  for(const p of DATA.players){const s=committed(p);if(!s)continue;if(!m.has(s))m.set(s,{team:s,commits:0,points:0,rankSum:0});
    const t=m.get(s);t.commits++;t.points+=401-p.rk;t.rankSum+=p.rk;}
  return [...m.values()].sort((a,b)=>b.points-a.points||a.team.localeCompare(b.team));
}

let schools, picking, schoolFilter = "";
const arrow = '<svg aria-hidden="true"><use href="#down"/></svg>';
function logo(team) {
  if (!team || team === "__none") return "";
  const file = team.toLowerCase().replaceAll(" ", "-").replaceAll("&", "");
  return `<img src="logos/${esc(file)}.png" width="30" height="30" alt="">`;
}

function render() {
  const q = $("search").value.trim().toLowerCase(), pos = $("posFilter").value;
  const rows = DATA.players.filter(p =>
    (!q || p.name.toLowerCase().includes(q) || p.from.toLowerCase().includes(q)) &&
    (!pos || p.pos === pos) &&
    (!schoolFilter || committed(p) === (schoolFilter === "__none" ? "" : schoolFilter)));
  const total = DATA.players.length;
  const signed = DATA.players.filter(committed).length;
  $("meta").innerHTML = `<span><b>${total}</b> Recruits</span><span><b>${schools.length}</b> Schools</span>
    <span><b>${signed}</b> Committed</span><span><b>${total-signed}</b> Uncommitted</span>`;
  $("count").textContent = (rows.length === total ? total : rows.length + " of " + total) + " recruits";
  $("schoolFilter").innerHTML = logo(schoolFilter) + `<span>${schoolFilter === "__none" ? "Uncommitted" : esc(schoolFilter || "All schools")}</span>` + arrow;
  $("empty").hidden = !!rows.length;
  $("board").tBodies[0].innerHTML = rows.map(p => {
    const cur = committed(p);
    return `<tr><td>${p.rk}</td><td><strong>${esc(p.name)}</strong><small>${esc(p.from)}</small>
      ${p.considering ? `<small>Considering ${esc(p.considering)}</small>` : ""}</td>
      <td><span class="pos">${esc(p.pos)}</span><small>${esc(p.posRk)}</small></td>
      <td class="posRank">${esc(p.posRk)}</td>
      <td><button class="commit" data-rk="${p.rk}" aria-haspopup="dialog"
        aria-label="Commitment for ${esc(p.name)}, ${esc(cur || "Uncommitted")}">
        ${logo(cur)}<span>${esc(cur || "Uncommitted")}</span>${arrow}</button></td></tr>`;
  }).join("");
  $("teams").tBodies[0].innerHTML = teamRows().map((t,i) =>
    `<tr><td>${i+1}</td><td><button data-team="${esc(t.team)}">${logo(t.team)}${esc(t.team)}</button></td>
      <td>${t.commits}</td><td>${t.commits ? Math.round(t.rankSum/t.commits) : "—"}</td>
      <td>${t.points.toLocaleString("en-US")}</td></tr>`).join("");
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(edits));
    $("saveText").textContent = "Saved in this browser only";
  } catch {
    $("saveText").textContent = "Unable to save. Export your picks.";
  }
  render();
}

function showChoices() {
  const q = $("lookup").value.trim().toLowerCase();
  const current = picking ? committed(picking) : schoolFilter;
  const items = picking ? ["", ...schools] : ["", "__none", ...schools];
  $("choices").innerHTML = items.map(s => {
    const name = picking ? s || "Uncommitted" : s === "__none" ? "Uncommitted" : s || "All schools";
    if (!name.toLowerCase().includes(q)) return "";
    return `<button data-value="${esc(s)}" aria-pressed="${s === current}">${logo(s)}${esc(name)}</button>`;
  }).join("") || "<p>No schools found.</p>";
  $("choices").scrollTop = 0;
}

function openPicker(player) {
  picking = player;
  $("title").textContent = player ? "Commitment for " + player.name : "Filter by school";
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
  const button = e.target.closest("[data-rk]");
  if (button) openPicker(DATA.players.find(p => p.rk === Number(button.dataset.rk)));
};
$("choices").onclick = e => {
  const button = e.target.closest("[data-value]");
  if (!button) return;
  const value = button.dataset.value;
  $("picker").close();
  if (picking) {
    if (value === picking.committed) delete edits[picking.rk];
    else edits[picking.rk] = value;
    save();
    const next = document.querySelector(`[data-rk="${picking.rk}"]`) || $("schoolFilter");
    next.focus({preventScroll:true});
  } else {
    schoolFilter = value;
    render();
  }
};
$("teams").onclick = e => {
  const button = e.target.closest("[data-team]");
  if (!button) return;
  filterTeam(button.dataset.team);
  $("schoolFilter").focus({preventScroll:true});
  document.querySelector("main").scrollIntoView();
};
document.addEventListener("click", e => {
  if (!e.target.closest("summary")) $("export").open = false;
});
document.addEventListener("keydown", e => {
  if (e.key === "Escape") $("export").open = false;
});

function download(name,text,type){const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.click();URL.revokeObjectURL(a.href)}
function currentPlayers(){return DATA.players.map(p=>({...p,committed:committed(p)}))}
fetch("data.json").then(r=>{if(!r.ok)throw new Error(r.status);return r.json()}).then(d=>{
  DATA=d;
  schools = d.schools.slice().sort();
  for (const id of ["exportCsv","exportJson","reset","schoolFilter"]) $(id).disabled = false;
  [...new Set(d.players.map(p=>p.pos))].sort().forEach(p=>$("posFilter").insertAdjacentHTML("beforeend",`<option>${esc(p)}</option>`));
  ["search","posFilter"].forEach(id=>$(id).addEventListener("input",render));
  $("reset").onclick = () => {
    if (confirm("Reset all commitments to the Google Sheet data from " + d.generatedAt + "? Your saved picks will be cleared.")) {
      edits = {};
      save();
    }
  };
  $("exportJson").addEventListener("click",()=>download("recruiting-board.json",JSON.stringify({...DATA,players:currentPlayers()},null,2),"application/json"));
  $("exportCsv").addEventListener("click",()=>{
    const cell=v=>'"'+String(v??"").replace(/"/g,'""')+'"';
    download("recruiting-board.csv","RK,Name,POS,POS RK,Committed,From,Considering\n"+currentPlayers().map(p=>[p.rk,p.name,p.pos,p.posRk,p.committed,p.from,p.considering].map(cell).join(",")).join("\n"),"text/csv");
  });
  render();
}).catch(e=>{$("meta").textContent="Could not load data.json ("+e.message+")"});
