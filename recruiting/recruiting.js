"use strict";
const KEY="recruiting-commits-v1";
let DATA=null, edits={};
try{edits=JSON.parse(localStorage.getItem(KEY)||"{}")}catch(e){edits={}}
const $=id=>document.getElementById(id);
const committed=p=>Object.prototype.hasOwnProperty.call(edits,p.rk)?edits[p.rk]:p.committed;
function save(){localStorage.setItem(KEY,JSON.stringify(edits))}
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function teamRows(){
  const m=new Map(DATA.schools.map(s=>[s,{team:s,commits:0,points:0,rankSum:0}]));
  for(const p of DATA.players){const s=committed(p);if(!s)continue;if(!m.has(s))m.set(s,{team:s,commits:0,points:0,rankSum:0});
    const t=m.get(s);t.commits++;t.points+=401-p.rk;t.rankSum+=p.rk;}
  return [...m.values()].sort((a,b)=>b.points-a.points||a.team.localeCompare(b.team));
}
function render(){
  const q=$("search").value.trim().toLowerCase(),pos=$("posFilter").value,sch=$("schoolFilter").value;
  const rows=DATA.players.filter(p=>(!q||p.name.toLowerCase().includes(q)||p.from.toLowerCase().includes(q))
    &&(!pos||p.pos===pos)&&(!sch||(sch==="__none"?!committed(p):committed(p)===sch)));
  $("count").textContent=rows.length+" of "+DATA.players.length+" players";
  $("board").querySelector("tbody").innerHTML=rows.map(p=>{
    const cur=committed(p);
    const opts=['<option value="">Uncommitted</option>'].concat(DATA.schools.map(s=>`<option ${s===cur?"selected":""}>${esc(s)}</option>`)).join("");
    return `<tr><td>${p.rk}</td><td>${esc(p.name)}</td><td>${esc(p.pos)}</td><td>${esc(p.posRk)}</td><td><select data-rk="${p.rk}" aria-label="Commitment for ${esc(p.name)}">${opts}</select></td><td>${esc(p.from)}</td><td>${esc(p.considering)}</td></tr>`;
  }).join("");
  document.querySelectorAll("#board select").forEach(sel=>sel.addEventListener("change",()=>{
    const p=DATA.players.find(x=>x.rk==sel.dataset.rk);
    if(sel.value===p.committed)delete edits[p.rk];else edits[p.rk]=sel.value;
    save();render();
  }));
  $("teams").querySelector("tbody").innerHTML=teamRows().map((t,i)=>
    `<tr><td>${i+1}</td><td class="team" data-team="${esc(t.team)}">${esc(t.team)}</td><td>${t.commits}</td><td>${t.points.toLocaleString()}</td><td>${t.commits?Math.round(t.rankSum/t.commits):"—"}</td></tr>`).join("");
  document.querySelectorAll(".team").forEach(td=>td.addEventListener("click",()=>{$("schoolFilter").value=td.dataset.team;render();window.scrollTo({top:0,behavior:"smooth"})}));
}
function download(name,text,type){const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.click();URL.revokeObjectURL(a.href)}
function currentPlayers(){return DATA.players.map(p=>({...p,committed:committed(p)}))}
fetch("data.json").then(r=>{if(!r.ok)throw new Error(r.status);return r.json()}).then(d=>{
  DATA=d;
  $("meta").textContent=`${d.players.length} players · ${d.schools.length} schools · data exported ${d.generatedAt} from the Google Sheet`;
  [...new Set(d.players.map(p=>p.pos))].sort().forEach(p=>$("posFilter").insertAdjacentHTML("beforeend",`<option>${esc(p)}</option>`));
  d.schools.slice().sort().forEach(s=>$("schoolFilter").insertAdjacentHTML("beforeend",`<option>${esc(s)}</option>`));
  ["search","posFilter","schoolFilter"].forEach(id=>$(id).addEventListener("input",render));
  $("reset").addEventListener("click",()=>{edits={};save();render()});
  $("exportJson").addEventListener("click",()=>download("recruiting-board.json",JSON.stringify({...DATA,players:currentPlayers()},null,2),"application/json"));
  $("exportCsv").addEventListener("click",()=>{
    const cell=v=>'"'+String(v??"").replace(/"/g,'""')+'"';
    download("recruiting-board.csv","RK,Name,POS,POS RK,Committed,From,Considering\n"+currentPlayers().map(p=>[p.rk,p.name,p.pos,p.posRk,p.committed,p.from,p.considering].map(cell).join(",")).join("\n"),"text/csv");
  });
  render();
}).catch(e=>{$("meta").textContent="Could not load data.json ("+e.message+")"});
