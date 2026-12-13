import {uid,normalize,reconcile,StaleEdit,uniqueName,budget,cycleIn,reportsTo,roomEvidence} from './staff-planning.js?v=1';
import {groups,schemes,templates,philosophyMatch} from './architect-philosophy.js';
import {modes,statuses,assess,reviewOf,reviewKey,modeOf,cycleOf,today} from './architect-hiring.js';
import {TEAMS,NON_CALLERS,leads,units,group,tendencies,duties,job,norm,directory,transitions,model} from './architect-data.js?v=4';
const $=s=>document.querySelector(s), app=$('#app'), drawer=$('#drawer');
const esc=x=>String(x??'').replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]));
const opt=(v,l,current)=>`<option value="${esc(v)}" ${v===current?'selected':''}>${esc(l)}</option>`;
const choices=(entries,current)=>entries.map(([v,l])=>opt(v,l,current)).join('');
const btn=(a,label,id='',cls='')=>`<button class="${cls}" data-act="${a}" data-id="${esc(id)}">${label}</button>`;
const field=(title,html)=>`<label>${title}${html}</label>`;
const select=(id,items,v)=>`<select id="${id}">${choices(items,v)}</select>`;
const pill=(s,cls='')=>`<span class="pill ${cls}">${esc(s)}</span>`;
const empty=s=>`<p class="empty">${s}</p>`;
const teamName=t=>TEAMS.find(row=>'NFL:'+row[0]===t)?.slice(1,3).join(' ')||t;
const key='star-architect-v1';   // storage name kept so saved scenarios survive the rename to Staff Architect
const read=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}};
const copy=o=>JSON.parse(JSON.stringify(o));
const state=normalize(read(key));
const params=new URLSearchParams(location.search);
let team=[params.get('team')?.toUpperCase(),state.team,read('csb:team'),'MIN'].find(x=>TEAMS.some(t=>t[0]===x));
let data,hist,people,year,edges,events,roles,roleList,book,plan,lastSave=true,timer,undo;
let page='Board',unit='all',focus='',trail=[],relation='All',compare=[],peer=0,target='',limit=24;
let filters={q:'',src:'',unit:'',experience:'',tag:'',stage:'',sort:'Default'};
let firm={source:'',experience:'',side:'',connections:true,scheme:true,cycle:true,years:5,showCurrent:false,caller:false};
let staffTeam='',profileId='',rootId='',networkTerm='',networkLimit=12,sortNet='Shared seasons';
const stages=['Watching','Contact','Interview','Finalist','Offer','Passed'];
const pages=['Organization','Start','Board','Staffs','Directory','Network','Search firm','Shortlist','Hiring','Philosophy','Scenarios','Report'];
const core=['HC','OC','DC','STC','QB','RB','WR','TE','OL','DL','LB','DB'];
const responsibilities={attack:'Offensive plays',stop:'Defensive plays',special:'Special teams',game:'Game management',develop:'QB development'};
const lineup=p=>p.staff.map(row=>({...row,c:people.get(row.id)||row.snapshot}));
const title=r=>roles[r]?.n||r;
const unitOf=r=>group(r,roles);
const known=c=>state.evaluations[c.id]||{};
const tags=c=>known(c).tags??(c.unknown?[]:tendencies[c.n]||[]);
const atHome=c=>c.team==='NFL:'+team;
const staffRow=id=>plan.staff.find(x=>x.id===id);
const pick=(p,r)=>p.staff.find(x=>x.jobs.includes(r));
const person=id=>people.get(id)||plan.staff.find(x=>x.id===id)?.snapshot||plan.short.find(x=>x.id===id)?.snapshot||Object.values(plan.reviews||{}).find(x=>x.id===id)?.snapshot;
function callerDefaults(){
  const defaults={};
  for(const [key,r] of [['attack','OC'],['stop','DC']]){
    const preferred=plan.callPlan?.[key==='attack'?'off':'def'];
    if(preferred){
      const x=pick(plan,preferred);if(x)defaults[key]=x.id;
      continue;
    }
    const coordinator=pick(plan,r);
    if(year!==2026||!coordinator)continue;
    const c=person(coordinator.id),hc=person(pick(plan,'HC')?.id);
    if(!c||!atHome(c)||c.r!==r)continue;
    if(!NON_CALLERS.has(c.n))defaults[key]=c.id;
    else if(hc&&atHome(hc)&&hc.r==='HC')defaults[key]=hc.id;
  }
  for(const [key,r] of [['special','STC'],['game','GM'],['develop','QB']]){
    const owner=pick(plan,r);if(owner)defaults[key]=owner.id;
  }
  return Object.fromEntries(Object.entries(defaults).filter(([key])=>!plan.assign[key]));
}
const named=id=>person(id)?.n||id||'Unassigned';
const roleSelect=(id,r,any=false)=>{
  const items=roleList.filter(([k])=>!['UPGC','URGC'].includes(k)||k===r);
  return select(id,any?[['','None'],...items]:items,r);
};
const snap=c=>({id:c.id,n:c.n,t:c.t,r:c.r,src:c.src,team:c.team,history:[],years:0});
function newPlan(name,kind='current'){
  const p={uid:uid(),name,cycle:year,staff:[],short:[],assign:{},off:[],def:[],memo:'',created:new Date().toLocaleDateString(),asof:data.asof};
  if(kind==='blank')p.mode='Sandbox';
  if(kind==='current')for(const c of people.values()){
    if(atHome(c))p.staff.push({id:c.id,jobs:duties(c),original:c.t,snapshot:snap(c)});
  }
  if(kind==='quick'){
    const s=read('csb:staff:'+team);
    for(const x of [...leads.map(r=>s?.[r]&&{...s[r],role:r}),...s?.slots||[]].filter(Boolean)){
      const c=[...people.values()].find(c=>c.n===x.c?.n&&(c.team==='NFL:'+x.c.team||c.team===x.c.team))||people.get(x.c?.n);
      if(!c)throw Error('Cannot match '+(x.c?.n||x.id)+'. Review Quick Build before importing.');
      p.staff.push({id:c.id,jobs:[x.role,x.also].filter(Boolean),snapshot:snap(c)});
    }
  }
  return p;
}
let synced=copy(state),pending=0,conflict=false;
const undoHistory=new Map();
const saveText=()=>!lastSave?'Unsaved edits':pending?'Saving…':'Saved locally';
function status(){
  const el=$('#saved');
  if(el){el.textContent=saveText();el.parentElement.classList.toggle('unsaved',!lastSave)}
  $('#sync').hidden=lastSave;
  if(!lastSave)$('#sync').innerHTML=`<div class="wrap row"><b>${conflict?'Another tab changed this staff or your research. This tab has unsaved edits.':'Unable to save locally. Download a backup before leaving.'}</b><div class="actions">${btn('backup','Download backup')}${conflict?btn('recover','Keep both & reload')+btn('reload','Load saved version'):btn('retry','Retry')}</div></div>`;
}
function save(recover=false){
  state.team=team;
  if(plan&&!book?.plans.includes(plan))return;
  if(plan){
    const old=synced.teams[team]?.plans.find(x=>x.uid===plan.uid);
    if(JSON.stringify(old)!==JSON.stringify(plan)){
      plan.updated=Date.now();
      if(old?.approved&&plan.approved===old.approved)delete plan.approved;
    }
  }
  pending++;status();
  function commit(){
    let reload=false;
    try{
      if(conflict&&!recover)return;
      const disk=normalize(JSON.parse(localStorage.getItem(key)));
      const next=reconcile(synced,state,disk,recover);
      localStorage.setItem(key,JSON.stringify(next));
      synced=copy(state);lastSave=true;conflict=false;reload=recover;
    }catch(e){lastSave=false;conflict=e instanceof StaleEdit}
    finally{pending--;status()}
    if(reload)location.reload();
  }
  if(navigator.locks)navigator.locks.request(key,commit).catch(()=>{pending--;lastSave=false;status()});
  else commit();
}
function checkpoint(label='last change'){
  undo={label,before:copy(plan)};
  const stack=undoHistory.get(plan.uid)||[];
  stack.push(undo);undoHistory.set(plan.uid,stack.slice(-15));
}
function restoreChange(){
  const stack=undoHistory.get(plan.uid),change=stack?.pop();
  if(!change)return;
  const memo=plan.memo;
  plan=book.plans[book.active]={...change.before,memo};
  undo=stack.at(-1);compare=[];rootId='';save();render();notice('Undid '+change.label+' in '+plan.name);
}
function backup(){
  const file=new Blob([JSON.stringify({format:'staff-architect-1',data:state},null,2)],{type:'application/json'});
  const a=document.createElement('a');a.href=URL.createObjectURL(file);
  a.download='staff-architect-'+today()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
async function restoreFile(file){
  if(!file)return;
  try{
    if(file.size>8000000)throw Error();
    const parsed=JSON.parse(await file.text(),(k,v)=>{
      if(['__proto__','prototype','constructor'].includes(k))throw Error();
      return v;
    });
    if(parsed.format!=='staff-architect-1')throw Error();
    const sources=[];
    for(const [t,b] of Object.entries(parsed.data.teams)){
      if(!TEAMS.some(([code])=>code===t))throw Error();
      for(const p of b.plans){
        if(typeof p.name!=='string'||!Array.isArray(p.staff)||!Array.isArray(p.short)||!Array.isArray(p.off)||!Array.isArray(p.def)||!p.assign||typeof p.assign!=='object')throw Error();
        for(const x of [...p.staff,...p.short]){
          if(!x.id||typeof x.id!=='string'||x.snapshot?.id!==x.id||['n','t','team','src','r'].some(k=>typeof x.snapshot[k]!=='string'))throw Error();
          if(x.grades&&!Array.isArray(x.grades)||x.original&&typeof x.original!=='string'||x.cost!=null&&!Number.isFinite(x.cost))throw Error();
          x.snapshot=snap(x.snapshot);
        }
        if([p.assign,p.cover,p.backups,p.callPlan].some(v=>v!=null&&(typeof v!=='object'||Array.isArray(v)||Object.values(v).some(x=>typeof x!=='string'))))throw Error();
        if(p.budget!=null&&!Number.isFinite(p.budget)||[...p.off,...p.def].some(v=>typeof v!=='string')||new Set(p.staff.map(x=>x.id)).size!==p.staff.length)throw Error();
        if(p.staff.some(x=>!Array.isArray(x.jobs)||!x.jobs.length||x.jobs.some(j=>!Object.hasOwn(roles,j)))||p.short.some(x=>!Object.hasOwn(roles,x.role)))throw Error();
        if(p.cycle&&!/^\d{4}$/.test(p.cycle)||p.day&&!/^\d{4}-\d\d-\d\d$/.test(p.day))throw Error();
        for(const v of Object.values(p.reviews||{})){
          if(!Object.hasOwn(roles,v.role)||!v.snapshot?.n||v.id!==v.snapshot.id||['n','t','team','src','r'].some(k=>typeof v.snapshot[k]!=='string')||[v.interview,v.start,v.end].some(d=>d&&!/^\d{4}-\d\d-\d\d$/.test(d)))throw Error();
          v.snapshot=snap(v.snapshot);
        }
        sources.push({t,p});
      }
    }
    if(!sources.length)throw Error();
    modal('Restore a staff',`<p>Choose a staff to import as a separate scenario. Existing staffs and scouting reports stay intact.</p>${sources.map(({t,p},i)=>btn('restorePlan',esc(t+' · '+p.name)+' '+icon('right'),i,'side-link')).join('')}`);
    drawer.querySelectorAll('[data-act=restorePlan]').forEach((b,i)=>b.onclick=()=>{
      const {t,p}=sources[i];
      if(t!==team)setTeam(t);
      for(const x of [...p.staff,...p.short]){
        const ev=parsed.data.evaluations?.[x.id];
        if(ev&&people.has(x.id)&&!state.evaluations[x.id]&&Array.isArray(ev.tags)&&Array.isArray(ev.notes))state.evaluations[x.id]={tags:ev.tags.map(String),notes:ev.notes.map(String),caller:String(ev.caller)};
      }
      const restored={...p,uid:uid(),name:uniqueName(book.plans,p.name+' (imported)')};
      delete restored.approved;book.plans.push(restored);openStaff(book.plans.length-1);notice('Restored a separate scenario');
    });
  }catch{notice('Unable to import. Choose a valid Staff Architect backup.')}
}
window.addEventListener('beforeunload',e=>{
  if(!lastSave||pending||drawer.open&&drawer.dataset.dirty){e.preventDefault();e.returnValue=''}
});
function allowClose(){
  return !drawer.open||!drawer.dataset.dirty||confirm('Discard unsaved changes? Choose Cancel to keep editing.');
}
drawer.addEventListener('input',e=>{if(e.target.closest('form'))drawer.dataset.dirty='yes'});
drawer.addEventListener('cancel',e=>{if(!allowClose())e.preventDefault()});

function resetSearch(){
  filters.q=filters.unit=filters.tag=filters.stage='';
  filters.sort='Default';
  Object.assign(firm,{side:'',experience:'',source:'',availability:'',caller:false,showCurrent:false});
  expanded.hub=false;
}
function setTeam(t,view='Start'){
  resetSearch();target='';searchView='all';shortRole='';team=t;book=state.teams[t]||{active:0,plans:[]};
  if(view!=='Start'&&!book.plans.length){
    book.plans.push(newPlan('Current staff'));state.teams[t]=book;
  }
  // Only reconcile imported titles. Explicit user assignments have no original title.
  for(const p of book.plans)for(const row of p.staff){
    const coach=people.get(row.id);
    if(row.original&&coach?.game&&row.original===coach.t)row.jobs=duties(coach);
  }
  plan=book.plans[book.active]; peer=book.active===0?1:0;
  undo=undoHistory.get(plan?.uid)?.at(-1);focus='';compare=[];unit='all';trail=[];rootId='';
  $('#quick').href='coaching-staff-builder.html?team='+team;
  $('#mobileQuick').href=$('#quick').href;
  staffTeam='';teamRole='';teamQuery='';rosterQuery='';rosterSort='role';
  if(view!=='Start')save();
  if(view==='Staffs'){
    const q=new URLSearchParams(location.search);
    staffTeam=q.get('roster')||'';
    teamRole=Object.hasOwn(roles,q.get('as'))?q.get('as'):'';
  }
  history.replaceState({team,view,roster:staffTeam,teamRole},'',viewURL(view));go(view,false);
}
function viewURL(view){return '?team='+team+(view==='Start'?'':'&view='+encodeURIComponent(view))+(view==='Staffs'&&staffTeam?'&roster='+encodeURIComponent(staffTeam):'')+(view==='Staffs'&&teamRole?'&as='+encodeURIComponent(teamRole):'')}
function updateRosterURL(){
  history.replaceState({team,view:'Staffs',roster:staffTeam,teamRole},'',viewURL('Staffs'));
}
function go(next,push=true){
  if(push&&(next!==page||next==='Staffs'&&(history.state?.roster!==staffTeam||history.state?.teamRole!==teamRole)))
    history.pushState({team,view:next,roster:staffTeam,teamRole},'',viewURL(next));
  if(page!==next)$('#notice').textContent='';
  drawer.close();page=next==='Search firm'?'Directory':next;limit=24;render();window.scrollTo(0,0);const h=$('main h1');if(h){h.tabIndex=-1;h.focus({preventScroll:true})}
}
window.addEventListener('popstate',e=>{
  const entry=e.state;
  if(!entry||!pages.includes(entry.view)||!book)return;
  if(!allowClose()){history.pushState({team,view:page,roster:staffTeam,teamRole},'',viewURL(page));return}
  if(!people)return;
  if(entry.team!==team)return setTeam(entry.team,entry.view);
  if(entry.view==='Staffs'){staffTeam=entry.roster||'';teamRole=entry.teamRole||'';teamUnit='all'}
  go(entry.view,false);
});
function notice(msg){
  const el=$('#notice');el.textContent=msg;clearTimeout(timer);timer=setTimeout(()=>el.textContent='',3500);
}
function modal(name,body){
  delete drawer.dataset.dirty;
  drawer.innerHTML=`<div class="row modalhead">${compareReturn?btn('compareNow','← Compare','','link'):''}<h2 id="dialogtitle">${esc(name)}</h2>${btn('close','Close ×')}</div>${body}`;
  if(!drawer.open)drawer.showModal();
  drawer.scrollTop=0;
  drawer.querySelector('[data-act=close]').focus({preventScroll:true});
}
function avatar(c){
  return `<span class="avatar"><span>${esc(c.n.split(' ').map(w=>w[0]).slice(0,2).join(''))}</span><coach-portrait data-coach="${esc(CoachPortraits.key(c))}"></coach-portrait></span>`;
}
function identity(c,sub,action='profile'){
  return btn(action,`${avatar(c)}<span><b>${esc(c.n)}</b><small>${esc(sub??(teamName(c.team)+' · '+c.t+(c.game?' · '+(unitOf(c.game.code)==='def'?'Defense':unitOf(c.game.code)==='off'?'Offense':'Confirm unit'):'')))}</small></span>`,c.id,'identity');
}
const marks={
  down:'M6 9l6 6 6-6',right:'M9 6l6 6-6 6',plus:'M12 5v14M5 12h14',close:'M6 6l12 12M6 18 18 6',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6',
  edit:'m4 16 12-12a2.83 2.83 0 0 1 4 4L8 20l-5 1zM14 6l4 4',
  adjust:'M3 7h5m4 0h9M3 17h9m4 0h5M8 4v6h4V4zM12 14v6h4v-6z',
  compare:'M4 5h16l-4-4M20 19H4l4 4M6 9v6m6-6v6m6-6v6',
  saved:'M6 18a5 5 0 0 1 0-10 6 6 0 0 1 12 1 4.5 4.5 0 0 1 0 9M8 15l3 3 5-6',
  undo:'M8 4 3 9l5 5M3 9h11a7 7 0 0 1 7 7v3',
  star:'m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z',
  chart:'M4 20V10h4v10M10 20V4h4v16M16 20v-7h4v7M2 20h20',
  plays:'M3 4l5 5M8 4 3 9M14 15l6 6M20 15l-6 6M8 18a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM7 16l7-10h6m-3-3 3 3-3 3',
  clipboard:'M8 5H4v16h16V5h-4M8 3h8v5H8zM8 12h8m-8 4h5',
  network:'M9 3h6v5H9zM3 16h6v5H3zM15 16h6v5h-6zM12 8v4m-6 4v-4h12v4',
  team:'M11 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM2 20v-2a6 5 0 0 1 12 0v2M16 5a3 3 0 0 1 0 6m1 3a5 5 0 0 1 5 5v1'
};
function icon(key,size=17){
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${marks[key]}"/></svg>`;
}
const division={
 'AFC East':'BUF MIA NE NYJ','AFC West':'DEN KC LV LAC','AFC North':'BAL CIN CLE PIT','AFC South':'HOU IND JAX TEN',
 'NFC East':'DAL NYG PHI WAS','NFC West':'ARI LA SF SEA','NFC North':'CHI DET GB MIN','NFC South':'ATL CAR NO TB'
};
const sectionNames={Board:'Board',Directory:'<span class="long-name">Find Coaches</span><span class="short-name">Search</span>',Shortlist:'Shortlist',Scenarios:'Plans',Organization:'Staff Structure',Staffs:'Teams',Network:'Coaching Network',Hiring:'Hiring & Availability',Philosophy:'Scheme & Philosophy',Report:'Staff Report'};
const secondary={Organization:'network',Network:'network',Hiring:'adjust',Philosophy:'plays',Report:'clipboard'};
const expanded={};
function disclosure(id,label,count=''){
  return `<button class="disclosure" data-act="expand" data-id="${id}" aria-controls="${id}" aria-expanded="${!!expanded[id]}">${icon(id==='overview'?'plays':'adjust',16)}${label}${count?`<span class="counter">${count}</span>`:''}${icon('down',16)}</button>`;
}
let rosterQuery='',rosterSort='role';
const iconButton=(act,id,mark,label)=>`<button class="iconbtn" data-act="${act}" data-id="${esc(id)}" title="${esc(label)}" aria-label="${esc(label)}">${icon(mark)}</button>`;
function clubPicker(start=false){
  const [,city,mascot]=TEAMS.find(t=>t[0]===team);
  const code=({LA:'lar',WAS:'wsh'})[team]||team.toLowerCase();
  const div=Object.entries(division).find(([,v])=>v.split(' ').includes(team))[0];
  return `<div class="club"><div class="logo">${team}<img alt="" src="https://a.espncdn.com/i/teamlogos/nfl/500/${code}.png"></div>
    <label class="switcher"><span>${start?'Choose team':page==='Staffs'?'My staff':div}</span><b>${city} ${mascot} ${icon('down',20)}</b>
      <select id="team" aria-label="Choose NFL team">${choices(TEAMS.map(([a,c,n])=>[a,c+' '+n]),team)}</select>
    </label></div>`;
}
// A visit to the start screen never creates a roster or replaces saved work.
function startScreen(){
  const roster=newPlan('Current staff');
  const head=people.get(pick(roster,'HC')?.id);
  const pair=['OC','DC'].map(r=>people.get(pick(roster,r)?.id));
  const leaders=head&&pair.every(Boolean)?[pair[0],head,pair[1]]:[head||pair.find(Boolean)].filter(Boolean);
  const previews=leaders.map(c=>avatar(c)).join('');
  const count=roster.staff.length;
  const org=`<svg viewBox="0 0 234 112" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
    <path d="M117 43v31M37 74V61q0-6 6-6h148q6 0 6 6v13" opacity=".6"/>
    <circle cx="117" cy="24" r="19" fill="white" stroke="white"/><path stroke="#252933" stroke-width="3" d="M117 15v18m-9-9h18"/>
    ${[37,117,197].map(x=>`<g transform="translate(${x} 90)"><circle r="16" stroke-dasharray="4 3"/><path d="M-7 0H7M0-7V7"/></g>`).join('')}
  </svg>`;
  const option=(kind,art,title,description)=>`<button class="start-card ${kind}" data-act="startStaff" data-id="${kind}">
    <span class="start-art" aria-hidden="true">${art}</span>
    <span class="start-text"><strong>${title}</strong><small>${description}</small></span>${icon('right',22)}
  </button>`;
  const saved=book.plans.map((p,i)=>({p,i})).filter(x=>x.i!==book.active).sort((a,b)=>(b.p.updated||0)-(a.p.updated||0));
  const quick=read('csb:staff:'+team);
  return `<h1>Build your coaching staff</h1>
    <div class="team-choice">${clubPicker(true)}</div>
    ${plan?`<section class="saved-staffs recent"><button data-act="resume" data-id="${book.active}">${icon('clipboard',20)}<span><b>${esc(plan.name)}</b><small>${plan.updated?'Edited '+new Date(plan.updated).toLocaleDateString()+' · ':''}${esc(plan.approved?'Approved staff':hiringSteps().find(x=>!x.done).label)}</small></span>Resume ${icon('right',18)}</button></section>`:''}
    <div class="starting-options">
      ${option('current',previews||icon('team',68),'Start with current staff',`Keep or replace any of the ${count} coaches on the current roster.`)}
      ${option('blank',org,'Start with empty staff','Add anyone in Sandbox. Turn on hiring rules whenever you’re ready.')}
    </div>
    ${saved.length?`<section class="saved-staffs"><h2>Other saved staffs</h2>
      ${saved.map(({p,i})=>`<button data-act="resume" data-id="${i}">${icon('clipboard',19)}<span><b>${esc(p.name)}</b><small>${p.staff.length} ${p.staff.length===1?'coach':'coaches'}${p.updated?' · '+new Date(p.updated).toLocaleDateString():''}${pick(p,'HC')?' · HC '+esc(named(pick(p,'HC').id)):''}</small></span>Continue ${icon('right',16)}</button>`).join('')}
    </section>`:''}
    ${Object.keys(state.teams).length?`<details class="saved-teams"><summary>Saved teams &amp; backups</summary>
      <div class="actions">${Object.keys(state.teams).map(k=>btn('savedTeam',esc(teamName('NFL:'+k))+' ('+state.teams[k].plans.length+')',k)).join('')}</div>
      ${btn('backup','Download backup')} ${btn('restore','Restore staff')}</details>`:btn('restore','Restore saved staff','','link')}
    <div class="start-note">${icon('saved',17)}${lastSave?'Staffs save automatically in this browser.':'Storage unavailable. Changes are temporary.'}</div>
    ${quick?btn('importQuick','Import from Quick Build '+icon('right',16),'','link'):''}`;
}
function openStaff(index){
  undo=null;target='';
  state.teams[team]=book;
  switchPlan(index,true);
}
function startStaff(kind){
  const base=kind==='current'?'Current staff':kind==='quick'?'Quick Build':'Custom staff';
  let fresh;
  try{fresh=newPlan(base,kind)}catch(err){notice(err.message);return}
  // Reopen an untouched starting roster without making duplicate scenarios.
  const same=p=>JSON.stringify({...p,created:null,name:null,uid:null,updated:null});
  const template=same(fresh);
  const previous=book.plans.findIndex(p=>(p.name===base||p.name.startsWith(base+' '))&&same(p)===template);
  if(previous!==-1)return openStaff(previous);
  const taken=new Set(book.plans.map(p=>p.name.toLowerCase()));
  for(let n=2;taken.has(fresh.name.toLowerCase());n++)fresh.name=base+' '+n;
  book.plans.push(fresh);
  openStaff(book.plans.length-1);
}

function workspace(){
  document.body.style.setProperty('--team',TEAMS.find(t=>t[0]===team)[3]);
  document.body.style.setProperty('--team2',staffColors[team]);
  if(page==='Start')return '';
  const link=(p,cls='')=>`<button data-act="go" data-id="${p}" class="${cls} ${p===page?'active':''}" ${p===page?'aria-current="page"':''}>${secondary[p]?icon(secondary[p]):''}${sectionNames[p]}${p==='Shortlist'&&plan.short.length?`<span class="counter">${plan.short.length}</span>`:''}</button>`;
  return `<div class="club-strip"><div class="wrap workspace">
    ${clubPicker()}
    <div class="plan-switch">
      <div id="save-mark" class="${lastSave?'':'unsaved'}">${icon('saved',18)}<small id="saved">${saveText()}</small></div>
      <label class="switcher scenario"><span>Scenario</span><b><em>${esc(plan.name)}</em>${icon('down',16)}</b>
        <select id="plan" aria-label="Active scenario">${choices(book.plans.map((p,i)=>[String(i),p.name]),String(book.active))}</select>
      </label>
      <button class="new-scenario" data-act="new" title="Start a new staff" aria-label="New Staff">${icon('plus',16)}<span>New Staff</span></button>
    </div></div></div>
    <div class="nav-shell"><nav class="wrap" aria-label="Staff planning">
      ${['Board','Staffs','Directory','Shortlist','Scenarios'].map(p=>link(p)).join('')}
      <details class="pop more"><summary class="${secondary[page]?'active':''}">More ${icon('down',15)}</summary>
        <div class="menu">${Object.keys(secondary).map(p=>link(p)).join('')}</div>
      </details>
      ${btn('go',icon('adjust',16)+modeOf(plan)+' hiring','Hiring','modebadge')}
    </nav></div>`;
}
const screen={Start:startScreen,Board:board,Staffs:staffsPage,Directory:directoryPage,Network:network,Organization:organization,Shortlist:shortlist,Hiring:hiring,Philosophy:philosophy,Scenarios:scenarios,Report:report};
function render(){
  const shell=workspace();
  if(!app.querySelector('#workspace')){
    app.innerHTML=`<div id="workspace"></div><main class="wrap"></main><div id="tray"></div><footer class="wrap">Roster updated ${esc(data.asof)} · ${people.size.toLocaleString()} coaches · ${hist.built?'Career index '+esc(hist.built):'History unavailable'}<br>Scenarios and notes are saved in this browser. Hiring decisions are hypothetical.</footer>`;
  }
  $('#lookup').disabled=$('#lookup').hidden=page==='Start';
  if($('#workspace').source!==shell){
    $('#workspace').innerHTML=shell;$('#workspace').source=shell;
  }
  const main=$('main');
  main.classList.remove('include-private');
  main.dataset.page=page;
  main.innerHTML=screen[page]();
  updateComparison();
}
function updateComparison(){
  const show=page!=='Start'&&compare.length>0;
  $('#tray').innerHTML=show?`<div class="comparebar"><span>${compare.length} selected</span>
    ${compare.length>1?btn('compareNow','Compare coaches','','primary'):'<span>Choose one more</span>'}${btn('resetCompare','Clear')}</div>`:'';
  document.querySelectorAll('main .heading [data-act=compareNow]').forEach(b=>{b.hidden=compare.length<2;b.textContent='Compare ('+compare.length+')'});
}

function heading(kicker,name,actions=''){
  return `<div class="row heading"><div><div class="kicker">${esc(kicker)}</div><h1>${esc(name)}</h1></div><div class="actions">${actions}</div></div>`;
}
function missing(p){return currentGaps(p)}
function rawGaps(p){
  return core.filter(r=>!pick(p,r)&&!(r==='LB'&&pick(p,'ILB'))&&!(r==='DB'&&pick(p,'CB')&&pick(p,'S')));
}
function responsibilityFields(){
  const names=lineup(plan).map(x=>[x.id,x.c.n]).sort((a,b)=>a[1].localeCompare(b[1]));
  return Object.entries(responsibilities).map(([k,l])=>field(l,select('call-'+k,[['','Unassigned'],...names],plan.assign[k]))).join('');
}
function jobText(x){
  if(!x.original)return x.jobs.map(title).join(' / ');
  if(!x.c?.game)return x.original;
  const resolved=title(x.c.game.code);
  return x.original.replace(/(?:(?:offensive|defensive|def\.|off\.)\s+)?(?:pass(?:ing)?|run(?:ning)?)[ -]game[ -]coordinator/i,resolved);
}
function coachCard(r,rows){
  const x=rows.find(x=>x.jobs.includes(r));
  const role={HC:'Head Coach',OC:'Offensive Coordinator',DC:'Defensive Coordinator',STC:'Special Teams Coordinator'}[r];
  if(!x&&!missing(plan).includes(r))return `<article class="vacant"><button data-act="coverage"><span class="art">${icon('team',30)}</span><strong>${role}</strong><small>${esc(coverLabel(r))}</small></button></article>`;
  if(!x)return `<article class="vacant"><button data-act="fill" data-id="${r}"><span class="art">${icon('plus',32)}</span><strong>${role}</strong><small>Find a coach</small></button></article>`;
  return `<article>
    <button data-act="profile" data-id="${esc(x.id)}" class="lead-face">
      <span class="art"><i aria-hidden="true">${r==='STC'?'ST':r}</i>${avatar(x.c)}</span>
      <strong>${esc(x.c.n)}</strong><small>${role}</small>
    </button>
    ${iconButton('edit',x.id,'edit','Edit '+x.c.n)}
  </article>`;
}
function supportRows(){
  const list=lineup(plan).filter(x=>!x.jobs.some(r=>leads.includes(r)));
  const words=norm(rosterQuery.trim()).split(/\s+/);
  const visible=list.filter(x=>(unit==='all'||x.jobs.some(r=>unitOf(r)===unit))&&words.every(w=>norm(x.c.n+' '+jobText(x)+' '+x.jobs.join(' ')).includes(w)));
  const rank=r=>roleList.findIndex(([k])=>k===r);
  visible.sort((a,b)=>(rosterSort==='name'?0:rosterSort==='years'?(b.c.years||0)-(a.c.years||0):rank(a.jobs[0])-rank(b.jobs[0]))||a.c.n.localeCompare(b.c.n));
  const sort=(id,name)=>`<button class="${rosterSort===id?'sorted':''}" data-act="sortStaff" data-id="${id}">${name}${rosterSort===id?icon('down',13):''}</button>`;
  return `<div class="staff-cols column-head">${sort('name','Coach')}${sort('role','Position')}<span>Unit</span>${sort('years','NFL yrs')}<span></span></div>`+
    (visible.map(x=>{
      const u=unitOf(x.jobs[0]);
      return `<div class="staff-cols roster-line">
        <button class="identity" data-act="profile" data-id="${esc(x.id)}">${avatar(x.c)}<span><b>${esc(x.c.n)}</b><small>${esc(jobText(x))}</small></span></button>
        <span class="staff-role">${esc(jobText(x))}</span><span class="unit-label ${u}">${units[u]||'Staff'}</span>
        <span class="seasons">${x.c.years||'—'}</span>${iconButton('edit',x.id,'edit','Edit '+x.c.n)}
      </div>`;
    }).join('')||`<div class="no-staff">${rosterQuery?'No matching coaches. '+btn('resetRoster','Clear search','','link'):'No coaches assigned here. '+btn('add','Add a coach','','link')}</div>`);
}
function rosterTabs(){
  return Object.entries({all:'All',...units}).map(([k,v])=>`<button data-act="unit" data-id="${k}" aria-pressed="${k===unit}" class="${unit===k?'active':''}">${v}</button>`).join('');
}
// Compute the guide from this scenario so a change or undo updates the next step.
function hiringSteps(){
  const gaps=missing(plan),hc=pick(plan,'HC'),coords=gaps.filter(r=>leads.includes(r)&&r!=='HC');
  const positions=gaps.filter(r=>!leads.includes(r));
  const duties=Object.keys(responsibilities).filter(k=>!plan.assign[k]);
  const reviews=hireWarnings();
  const search=(roles,label,tip)=>{
    const role=roles[0],listed=plan.short.filter(x=>roles.includes(x.role)&&x.stage!=='Passed'&&!staffRow(x.id)?.jobs.includes(x.role));
    if(listed.length)return {label,id:listed[0].role,tip:'Check availability, record interviews and choose who gets an offer.',action:'openList',text:'Review shortlist'};
    return {label,tip,action:'search',id:role,text:'Rank candidates'};
  };
  return [
    ...(flaggedAssignments().length?[{label:'Resolve hiring holds',tip:'Review outstanding clearance before proceeding. You can continue planning.',action:'go',id:'Hiring',text:'Review holds'}]:[]),
    hc||!gaps.includes('HC')?{label:'Head coach',tip:hc?named(hc.id):coverLabel('HC'),action:hc?'profile':'coverage',id:hc?.id,text:'Profile',done:true}
      :search(['HC'],'Hire a head coach','Rank candidates, then shortlist your favorites for interviews.'),
    {label:'Set the offensive and defensive schemes',tip:'Use your priorities to rank coaches by fit.',action:'scheme',text:'Set schemes',done:!!(plan.deferScheme||plan.off.length&&plan.def.length)},
    coords.length?search(coords,'Hire your coordinators','Search for a '+title(coords[0]).toLowerCase()+' with staff connections and scheme fit.')
      :{label:'Coordinators',tip:'Offense, defense and special teams are covered.',action:'go',id:'Network',text:'See connections',done:true},
    positions.length?search(positions,'Fill position roles',positions.length+' open · Start with '+title(positions[0])+'.')
      :{label:'Position coaches',tip:'All core positions are covered. Add assistants or support roles as needed.',action:'add',text:'Add coach',done:true},
    {label:'Assign play calling and duties',tip:duties.length?duties.map(k=>responsibilities[k]).join(' · '):'All five duties have an owner.',action:'duties',text:'View duties',done:!duties.length},
    {label:'Review hiring requirements',tip:reviews.length?reviews.length+' assignments to review. Check permission, dates and interview requirements.':'Check your hiring calendar and policy notes.',action:'go',id:'Hiring',text:'Review hires',done:!reviews.length&&!!plan.staff.length},
    {label:'Review your staff report',tip:'Check your final choices, record decisions and print the report.',action:'go',id:'Report',text:'Open report'}
  ];
}
function guide(){
  if(modeOf(plan)==='Sandbox'&&!plan.staff.length&&!plan.short.length)return `<div class="guide">
    ${btn('guide',icon('adjust',17)+' Sandbox '+icon('right',15),'','plan-link')}
    <div><b>Choose your first coach</b><small>Use Add by team to browse a roster, or pick a position below.</small></div>
    ${btn('add','Find by name','','next-link')}
  </div>`;
  const next=plan.approved?{label:'Staff approved',tip:plan.approved,action:'go',id:'Report',text:'Open report'}:hiringSteps().find(s=>!s.done);
  return `<div class="guide">
    ${btn('guide',icon('clipboard',17)+' Hiring plan '+icon('right',15),'','plan-link')}
    <div><b>${esc(next.label)}</b><small>${esc(next.tip)}</small></div>
    ${btn(next.action,esc(next.text),next.id,'next-link')}
  </div>`;
}
function showGuide(){
  const steps=hiringSteps();
  modal('Hiring plan',`<p>Choose any step. The board suggests what to do next based on your staff.</p>
    <div class="mode-choice">${field('Hiring rules for this staff',select('guideMode',allOptions(Object.keys(modes)),modeOf(plan)))}
    <small>${modes[modeOf(plan)]} Use Front Office for full hiring reviews or Sandbox for unrestricted hires.</small></div>
    <div class="actions guide-tools">${btn('brief','Staffing brief')+btn('go','Structure & budget','Organization')+btn('coverage','Coverage & backups')+btn('go','Hiring calendar','Hiring')}</div>
    <div class="guide-steps">${steps.map((s,i)=>btn(s.action,`<span class="step-no">${s.done?'✓':i+1}</span><span><b>${esc(s.label)}</b><small>${esc(s.tip)}</small></span>${icon('right',18)}`,s.id,s.done?'done':'')).join('')}</div>`);
}
function showDuties(){
  expanded.overview=true;
  go('Board');
  $('.duties').scrollIntoView({block:'center'});
  $('#call-attack').focus({preventScroll:true});
}


function board(){
  const rows=lineup(plan),gaps=missing(plan),holds=flaggedAssignments(),returning=rows.filter(x=>atHome(x.c)).length;
  const support=rows.filter(x=>!x.jobs.some(r=>leads.includes(r)));
  const queued=plan.short.filter(x=>!staffRow(x.id)&&x.stage!=='Passed').sort((a,b)=>['First choice','Alternative','Watch list'].indexOf(a.priority)-['First choice','Alternative','Watch list'].indexOf(b.priority));
  return `<div class="row heading board-title"><h1>Coaching Staff</h1>
    <div class="actions">${undo?btn('undo',icon('undo')+' Undo '+esc(undo.label),'','link'):''}
    ${btn('go',icon('compare',16)+' Compare<span> scenarios</span>','Scenarios','compare-plans')}
    ${btn('browseTeams',icon('plus',18)+' Add by team','','primary')}</div></div>
  ${guide()}
  ${holds.length?`<div class="alert"><b>${holds.length} on hold</b> · ${esc(holds.map(x=>x.c.n).join(', '))} ${btn('go','Review hiring','Hiring','link')}</div>`:''}
  <div class="split board-grid"><div class="roster-side">
    <div class="leaders">${leads.map(r=>coachCard(r,rows)).join('')}</div>
    <section class="panel roster"><div class="row roster-title"><h2>Position &amp; Support Staff <span class="counter">${support.length}</span></h2>
      <div class="find-staff">${icon('search',15)}<input id="rosterQuery" type="search" placeholder="Filter staff" aria-label="Filter this staff by name or role" value="${esc(rosterQuery)}"></div></div>
      <div class="tabs" id="units">${rosterTabs()}</div><div id="staffRows">${supportRows()}</div>
    </section></div>
    ${disclosure('overview','Staff overview & duties',gaps.length?gaps.length+' open':'')}
    <aside id="overview" class="stack side">
      <article><h2>Staff Overview</h2>
        <div class="summary">${[[rows.length,'Coaches'],[returning,'Retained'],[gaps.length,'To cover']].map(([n,l])=>`<div><strong>${n}</strong><small>${l}</small></div>`).join('')}</div>
        <div class="row coverage"><b>Core positions</b><span>${core.length-gaps.length} of ${core.length} addressed</span></div>
        <div class="meter" aria-hidden="true">${core.map((r,i)=>`<i class="${i>=core.length-gaps.length?'gap':''}"></i>`).join('')}</div>
        <div class="open-list">${gaps.map(r=>btn('fill',icon('plus',16)+' '+esc(title(r)),r,'link')).join('')}</div>
        ${btn('coverage','Review coverage & backups '+icon('right',15),'','side-link')}
      </article>
      <article class="duties"><div class="row"><h2>Play Calling &amp; Duties</h2>${Object.keys(callerDefaults()).length?btn('defaults','Auto-fill','','link'):''}</div>
        <div id="responsibilities">${responsibilityFields()}</div>
        ${btn('go','Scheme & philosophy '+icon('right',15),'Philosophy','side-link')}
      </article>
      <article class="board-tools"><h2>Staff Tools</h2>
        ${[['Organization','team','Staff structure & budget'],['Directory','search','Find coaches'],['Network','network','Coaching network'],['Hiring','adjust','Hiring & availability'],['Report','clipboard','Staff report']].map(([p,i,n])=>btn('go',icon(i)+n+icon('right',15),p,'side-link')).join('')}
      </article>
      ${queued.length?`<article><div class="row"><h2>Next in Line</h2>${btn('go','Shortlist','Shortlist','link')}</div>${queued.slice(0,4).map(x=>identity(person(x.id)||x.snapshot,title(x.role))).join('')}</article>`:''}
    </aside></div>`;
}

const money=n=>Number(n).toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0});
const optionalMoney=(id,label,v)=>field(label,`<input id="${id}" type="number" min="0" max="1000000000" step="1" value="${esc(v)}" placeholder="Unknown">`);
function brief(){
  modal('Staffing brief',`<form id="brief">
    <p>Set priorities for ${esc(plan.name)}. These estimates and decisions apply only to this staff.</p>
    ${field('Organizational priorities',`<textarea rows="3" id="mission" placeholder="Develop the young QB, keep defensive continuity…">${esc(plan.mission)}</textarea>`)}
    ${field('Must-have coaching traits',`<textarea rows="2" id="must" placeholder="Teaching, player development, adaptable play calling…">${esc(plan.must)}</textarea>`)}
    ${field('Decision owner',`<input id="owner" value="${esc(plan.owner)}" placeholder="GM or hiring committee">`)}
    ${optionalMoney('budget','Annual coaching budget · USD (optional)',plan.budget)}
    <button class="primary">Save brief</button></form>`);
}
function ownerFor(x,p=plan){return reportsTo(p,x,unitOf)}
function leadOptions(id){
  return [['','Front office'],...lineup(plan).filter(x=>x.id!==id).map(x=>[x.id,x.c.n+' · '+x.jobs[0]])];
}
function manage(id){
  const row=staffRow(id);if(!row)return;
  modal('Staff decision',`<form id="manager" data-id="${esc(id)}"><h3>${esc(named(id))}</h3><p>${esc(jobText({...row,c:person(id)}))}</p>
    ${field('Decision',select('decision',allOptions(['Undecided','Retain','Promote','Reassign','Transition out']),row.decision||'Undecided'))}
    ${field('Reports to',select('managerId',[['auto','Automatic · '+(named(ownerFor({...row,manager:undefined}))==='Unassigned'?'Front office':named(ownerFor({...row,manager:undefined})))],...leadOptions(id)],row.manager??'auto'))}
    ${optionalMoney('cost','Estimated annual cost · USD',row.cost)}
    ${field('Rationale',`<textarea id="why" rows="2">${esc(row.why)}</textarea>`)}
    <small>Promote or reassign opens the role editor. Transition out records intent until you confirm removal.</small>
    <div class="actions"><button class="primary">Save decision</button><button value="edit">Save &amp; edit roles</button></div>
  </form>`);
}
function backupOptions(r){
  return [['','No backup selected'],...plan.short.filter(x=>x.stage!=='Passed'&&x.role===r&&!staffRow(x.id)?.jobs.includes(r)).map(x=>[x.id,named(x.id)])];
}
function coverageForm(){
  modal('Position coverage',`<form id="coverage"><p>Decide how to handle each role without a dedicated coach. Use Shortlist to add backup candidates for each job.</p>
    ${core.map(r=>`<div class="coverage-row"><b>${esc(title(r))}</b>
      ${rawGaps(plan).includes(r)?field('Staffing',select('cover-'+r,[['','Fill position'],['open','Leave open intentionally'],...lineup(plan).map(x=>[x.id,'Shared · '+x.c.n])],plan.cover?.[r])):`<small>Covered · ${esc(pick(plan,r)?named(pick(plan,r).id):'Split position group')}</small>`}
      ${field('Backup',select('backup-'+r,backupOptions(r),plan.backups?.[r]))}</div>`).join('')}
    <button class="primary">Save coverage</button></form>`);
}
function saveCoverage(){
  checkpoint('coverage changes');plan.cover={};plan.backups={};
  for(const r of core){
    const c=$('#cover-'+r)?.value,b=$('#backup-'+r).value;
    if(c)plan.cover[r]=c;
    if(b)plan.backups[r]=b;
  }
  finish('Coverage saved');
}
function currentGaps(p){
  return rawGaps(p).filter(r=>p.cover?.[r]!=='open'&&!p.staff.some(x=>x.id===p.cover?.[r]));
}
function coverLabel(r){
  const value=plan.cover?.[r];
  return value==='open'?'Intentionally open':staffRow(value)?'Shared · '+named(value):'Find a coach';
}
function backupFor(r){
  const id=plan.backups?.[r];
  return backupOptions(r).some(([k])=>k===id)?id:'';
}
function costs(p){
  const b=budget(p);
  return `<b>${money(b.total)} estimated${p.budget!=null?' of '+money(p.budget):''}</b><small>${b.missing?b.missing+' estimates missing · partial total':'All staff estimates entered'}${b.balance==null?'':b.balance<0?' · '+money(-b.balance)+' over budget':' · '+money(b.balance)+' unallocated'}</small>`;
}
function orgTree(){
  const rows=lineup(plan),seen=new Set();
  function branch(x){
    if(seen.has(x.id))return '';
    seen.add(x.id);
    const reports=rows.filter(y=>ownerFor(y)===x.id&&!seen.has(y.id));
    return `<li><div class="org-person"><div>${identity(x.c,jobText(x))}<small>${esc(x.decision||'Undecided')} · ${x.cost==null?'Cost unknown':money(x.cost)}</small></div>
      <div class="actions">${btn('manage','Decision',x.id)}${btn('edit','Roles',x.id)}</div></div>
      ${reports.length?`<ul>${reports.map(branch).join('')}</ul>`:''}</li>`;
  }
  return `<ul class="tree">${rows.filter(x=>!ownerFor(x)||!staffRow(ownerFor(x))).map(branch).join('')}${rows.filter(x=>!seen.has(x.id)).map(branch).join('')}</ul>`;
}
function organization(){
  return heading('Organization','Staff structure',btn('brief','Edit brief')+btn('coverage','Coverage & backups')+btn('go','Staff report','Report','primary'))+
    `<div class="split"><section class="panel"><div class="row"><h2>Reporting lines</h2>${btn('add','Add coach')}</div>
    <p>Reporting lines are proposed from roles. Choose Decision to change a supervisor, record a retention decision or enter a cost.</p>
    ${plan.staff.length?orgTree():empty('Hire a coach to start your structure.')}</section>
    <aside class="stack"><article><h2>Staffing brief</h2><p>${esc(plan.mission||'Add the team’s objectives and hiring priorities.')}</p><b>Must-have traits</b><p>${esc(plan.must||'No traits selected')}</p>${btn('brief','Edit brief','','link')}</article>
    <article><h2>Annual budget</h2><p>${costs(plan)}</p><small>Optional planning estimates in USD.</small></article>
    <article><h2>Succession plan</h2>${core.map(r=>`<div class="row line"><b>${esc(title(r))}</b>${backupFor(r)?btn('profile',esc(named(backupFor(r))),backupFor(r),'link'):btn('search','Find backup',r,'link')}</div>`).join('')}${btn('coverage','Choose backups','','wide')}</article>
    </aside></div>`;
}
function evaluateStaff(){
  const gaps=missing(plan),issues=[],rows=lineup(plan),b=budget(plan),duties=Object.keys(responsibilities).filter(k=>!staffRow(plan.assign[k]));
  const flag=(body,action,id='')=>issues.push({body,action,id});
  if(!rows.length)flag('No staff assigned','go','Board');
  if(gaps.length)flag('Confirm coverage · '+gaps.map(title).join(', '),'coverage');
  if(duties.length)flag('Assign · '+duties.map(k=>responsibilities[k]).join(', '),'duties');
  if(flaggedAssignments().length)flag('Resolve active hiring holds','go','Hiring');
  const conflicts=Object.entries({off:'attack',def:'stop'}).filter(([k,a])=>plan.callPlan?.[k]&&plan.assign[a]&&pick(plan,plan.callPlan[k])?.id!==plan.assign[a]);
  if(conflicts.length)flag('Preferred and assigned play callers differ','go','Philosophy');
  const overlap=core.filter(r=>rows.filter(x=>x.jobs.includes(r)).length>1);
  if(overlap.length)flag('Shared titles to review · '+overlap.map(title).join(', '),'go','Organization');
  if(b.balance<0)flag('Over budget by '+money(-b.balance),'go','Organization');
  if(rows.some(x=>x.decision==='Transition out'))flag('Staff transitions pending','go','Organization');
  if(cycleIn(rows.map(x=>({id:x.id,manager:ownerFor(x)}))))flag('Check circular reporting lines','go','Organization');
  return issues;
}
function approval(){
  const issues=evaluateStaff(),blocked=!plan.staff.length||flaggedAssignments().length>0;
  return `<article class="signoff"><div class="row"><h2>Final review</h2>${pill(plan.approved?'Approved · '+plan.approved:'Draft',plan.approved?'green':'')}</div>
    ${issues.map(x=>btn(x.action,esc(x.body)+icon('right'),x.id,'side-link')).join('')||'<p>Core coverage and duties are complete. Check staff fit and backups below.</p>'}
    <p>${hireWarnings().length} assignments with unverified details · ${leads.filter(r=>!backupFor(r)).length} lead roles without a backup</p>
    <div class="actions">${btn('go','Staff structure','Organization')+btn('brief','Brief & budget')+btn('go','Review access','Hiring')}
    ${plan.approved?btn('reopen','Reopen draft'):blocked?'':btn('approve','Approve plan','','primary')}</div>
    <small>${blocked?'Add a staff and clear active holds to approve.':'Approval records your scenario decision. Edits reopen the draft.'}</small>
    </article>`;
}
function reportExtras(){
  return `<h3>Staffing brief</h3><p>${esc(plan.mission||'No objectives recorded')}<br>${esc(plan.must||'No required traits recorded')}</p>
  ${costs(plan)}
  <h3>Coverage and succession</h3>${core.map(r=>`<div class="row report-row"><b>${esc(title(r))}</b><span>${esc(rawGaps(plan).includes(r)?coverLabel(r):pick(plan,r)?named(pick(plan,r).id):'Split group')}</span><small>Backup · ${esc(backupFor(r)?named(backupFor(r)):'None')}</small></div>`).join('')}
  <h3>Reporting lines and decisions</h3>${lineup(plan).map(x=>`<p class="report-row"><b>${esc(x.c.n)}</b> · ${esc(x.decision||'Undecided')} · Reports to ${esc(ownerFor(x)?named(ownerFor(x)):'Front office')} · ${x.cost==null?'Unpriced':money(x.cost)}<span class="private"><br>${esc(x.why)}</span></p>`).join('')}`;
}

function schemeSummary(p){
  return ['off','def'].map(k=>`<p><b>${units[k]}</b><br>${esc(p[k].join(' · ')||'Open philosophy')}<small>Preferred caller · ${esc(playLabel(p,k))}</small></p>`).join('');
}
const checks=(list,selected,name)=>`<div class="checks">${list.map(t=>`<label><input type="checkbox" name="${name}" value="${esc(t)}" ${selected.includes(t)?'checked':''}>${esc(t)}</label>`).join('')}</div>`;
const playJobs={off:'OC',def:'DC'};
const playKeys={off:'attack',def:'stop'};
const playLabel=(p,k)=>p.callPlan?.[k]?title(p.callPlan[k]):'Open';
function approach(c,r=roleFor(c)){
  return philosophyMatch(plan,tags(c),unitOf(r),r,known(c).caller);
}
function philosophyFields(k,selected,name){
  return Object.entries(groups[k]).map(([label,list])=>
    `<div class="traitGroup"><b>${label}</b>${checks(list,selected,name)}</div>`).join('');
}
function presetName(k){
  return Object.keys(templates[k]).find(n=>templates[k][n].length===plan[k].length&&templates[k][n].every(t=>plan[k].includes(t)))||'';
}
function schemeForm(){
  modal('Coaching philosophy',`<form id="schemeForm"><p>Choose a starting point or combine individual concepts. Each side of the ball has its own priorities. Caller preferences guide hiring without replacing assignments.</p>
  ${['off','def'].map(k=>`<section class="philosophy"><h2>${units[k]}</h2>
  <div class="presets">${Object.keys(templates[k]).map(name=>`<button type="button" data-act="preset" data-id="${k}" data-role="${esc(name)}" aria-pressed="${presetName(k)===name}">${esc(name)}</button>`).join('')}</div>
  <div class="reviewGrid">${field('Starting point',select('preset-'+k,[['','Custom'],...allOptions(Object.keys(templates[k])),['clear','Clear priorities']],presetName(k)))}
  ${field('Preferred play caller',select('caller-'+k,[['','Open'],['HC','Head coach'],[playJobs[k],title(playJobs[k])]],plan.callPlan?.[k]||''))}</div>
  <details><summary>Customize concepts</summary>${philosophyFields(k,plan[k],k)}</details></section>`).join('')}
  ${field('Staff philosophy & teaching priorities',`<textarea id="principles" rows="3" maxlength="2000" placeholder="How should this staff teach, develop players and adapt to the roster?">${esc(plan.principles)}</textarea>`)}
  <button type="button" data-act="later">Decide later</button><button class="primary">Save philosophy</button></form>`);
}
function unitReview(k){
  const people=lineup(plan).filter(x=>x.jobs.some(r=>r==='HC'||unitOf(r)===k));
  const preferred=plan.callPlan?.[k],actual=plan.assign[playKeys[k]];
  const key=playJobs[k],expected=preferred&&pick(plan,preferred)?.id;
  const evidence=people.filter(x=>tags(x.c).some(t=>schemes[k].includes(t)));
  const matched=t=>evidence.filter(x=>tags(x.c).includes(t));
  const covered=plan[k].filter(t=>matched(t).length);
  return `<article><div class="row"><h2>${units[k]}</h2>${btn('search','Find '+key,key,'link')}</div>
    <div class="playbox"><small>Preferred caller · ${esc(playLabel(plan,k))}</small>
    <b>${esc(named(actual))}</b>${preferred&&(!expected||expected!==actual)?pill('Review assignment','amber'):''}
    ${preferred&&expected&&expected!==actual?btn('useCaller','Assign '+esc(named(expected)),k,'link'):''}</div>
    <h3>Scheme coverage</h3>
    ${plan[k].length?`<p>${covered.length} of ${plan[k].length} priorities have matching tags across the head coach and unit staff.</p>
      ${plan[k].map(t=>`<div class="line"><b>${esc(t)}</b>${matched(t).map(x=>btn('profile',esc(x.c.n),x.id,'link')).join('')||pill('Research needed','amber')}</div>`).join('')}`:empty('Choose a scheme to see where this staff has experience.')}
    <h3>Staff research</h3>
    <p>${people.length-evidence.length} of ${people.length} coaches have no tags for this unit.</p>
    ${people.map(x=>`<div class="candidate">${identity(x.c,jobText(x))}<div class="actions">${tags(x.c).filter(t=>schemes[k].includes(t)).map(t=>pill(t,plan[k].includes(t)?'green':'')).join('')||pill('Unknown')}${tags(x.c).length?'<small>'+(known(x.c).tags?'Scouting report':'Suggested')+'</small>':''}</div></div>`).join('')}
    </article>`;
}
function philosophy(){
  return heading('Football strategy / '+plan.name,'Schemes & philosophies',btn('scheme','Edit philosophy','','primary'))+
    `<article><div class="row"><h2>Coaching priorities</h2>${btn('go','Review play calling','Board','link')}</div>
    <p>${esc(plan.principles||'Choose your offensive and defensive approach, then review candidates against those priorities.')}</p>
    <small>Suggested tendencies are starting hypotheses. Update each coach’s profile as you research them. Unknown traits are neutral, and shared employers never count as proof of scheme fit.</small>
    </article><div class="schemeUnits">${unitReview('off')}${unitReview('def')}</div>`;
}

function edit(id='',r='',presetJobs){
  const c=person(id),x=staffRow(id);
  if(!c)return notice('This candidate is no longer in the directory.');
  const jobs=presetJobs||(r?[r]:x?.jobs||duties(c));
  modal(x?'Edit assignment':'Propose hire',`<form id="jobForm" data-id="${esc(id)}"><div class="bio">${avatar(c)}<div><h2>${esc(c.n)}</h2><p>${esc(teamName(c.team)+' · '+c.t)}</p></div></div>
  ${field('Primary position',roleSelect('job',jobs[0]))}
  <details class="extra-titles" ${jobs.length>1?'open':''}><summary>Additional titles</summary><div class="title-grid">${field('Second title',roleSelect('also',jobs[1]||'',true))}
  ${field('Additional responsibility',roleSelect('third',jobs[2]||'',true))}</div></details>
  ${c.game?'<small>'+esc(CoachHistory.describe(c))+'</small>':''}<div id="consequence"></div>
  ${!x?'<p class="process-tip">Save a review to track permission and interviews before committing. Confirm hire adds this coach to your staff.</p>':''}
  <small>${modeOf(plan)} · ${plan.day||today()} · ${modes[modeOf(plan)]}</small>
  <div id="checks"></div>
  ${x?`<button type="button" class="link" data-act="manage" data-id="${esc(id)}">Retention, reporting line &amp; budget →</button>`:''}
  <div class="actions"><button id="assign" class="primary">${x?'Save changes':'Confirm hire'}</button><button type="submit" value="review">Save review only</button>${x?'<button type="button" class="danger" data-act="release" data-id="'+esc(id)+'">Remove from plan</button>':''}</div></form>`);
  previewJob();
}
function previewJob(){
  const jobs=selectedJobs(),id=$('#jobForm').dataset.id;
  const prev=staffRow(id);
  const coach=person(id);
  const drafts=reviewDrafts(coach);
  $('#checks').innerHTML=jobs.map((r,i)=>reviewFields(coach,r,i)).join('');
  jobs.forEach((r,i)=>{
    const draft=drafts.find(v=>v.role===r);if(!draft)return;
    for(const k of Object.keys(draft)){
      const input=$('#review-'+i+'-'+k);if(!input)continue;
      if(input.type==='checkbox')input.checked=draft[k];else input.value=draft[k];
    }
  });
  checkOffer();
  const replaced=plan.staff.filter(x=>x.id!==id&&x.jobs.some(r=>leads.includes(r)&&jobs.includes(r)));
  const owned=Object.entries(responsibilities).filter(([k])=>plan.assign[k]===id);
  const changed=prev&&prev.jobs.join()!==jobs.join();
  $('#consequence').innerHTML='<p>'+esc(approach(coach,jobs[0]).label)+'</p>'+replaced.map(x=>`<p class="alert">Replaces ${esc(named(x.id))} and clears their assignments.</p>`).join('')+
   (prev?.jobs.some(r=>!jobs.includes(r))?'<p>Leaving '+prev.jobs.filter(r=>!jobs.includes(r)).map(title).join(', ')+'. Review duties after changing roles.</p>':'')+
    (changed&&owned.length?field('Duties · '+owned.map(([,l])=>l).join(', '),select('keepDuties',[['clear','Clear and reassign'],['keep','Keep these duties']],'')):'');
}
function selectedJobs(){return [...new Set(['#job','#also','#third'].map(k=>$(k).value).filter(Boolean))]}
// All routes share replacement, responsibilities, coverage and scenario updates.
function assignCoach(c,jobs,clearDuties=false){
  const id=c.id;
  for(const r of jobs.filter(r=>leads.includes(r))){
    const old=pick(plan,r);if(old&&old.id!==id)remove(old.id);
  }
  let x=staffRow(id);const wasOnStaff=!!x;
  if(!x){x={id,snapshot:snap(c)};plan.staff.push(x)}
  if(jobs.join()!==x.jobs?.join())delete x.original;
  if(clearDuties)for(const k in plan.assign)if(plan.assign[k]===id)delete plan.assign[k];
  x.jobs=jobs;
  if(!wasOnStaff&&atHome(c)&&jobs.join()===duties(c).join())x.original=c.t;
  if(cycleIn(plan.staff.map(row=>({id:row.id,manager:ownerFor(row)}))))x.manager='';
  for(const r of jobs){
    if(plan.backups?.[r]===id)delete plan.backups[r];
    if(plan.cover)delete plan.cover[r];
  }
  if(jobs.includes('HC')&&/^Custom staff( [0-9]+)?$/.test(plan.name)&&!plan.renamed){
    plan.name=uniqueName(book.plans,team+' · '+c.n);
  }
  const message=c.n+' · '+jobs.map(title).join(' / ');
  if(jobs.includes('HC'))focus='';
  const browsing=page==='Staffs';
  if(browsing&&jobs.includes(teamRole)){teamRole='';updateRosterURL()}
  const rosterButton=()=>[...document.querySelectorAll('.team-action button')].find(b=>b.dataset.id===id);
  const top=browsing?rosterButton()?.getBoundingClientRect().top:null;
  finish(message);
  if(browsing){
    const button=rosterButton();
    if(button&&top!=null)window.scrollBy(0,button.getBoundingClientRect().top-top);
    button?.focus({preventScroll:true});
  }else if(page!=='Board'&&(!wasOnStaff||jobs.includes('HC')))go('Board');
  notice(browsing&&!wasOnStaff?'Added to '+team+' · '+message:message);
}
function remove(id){
  plan.staff=plan.staff.filter(x=>x.id!==id);
  for(const x of plan.staff)if(x.manager===id)delete x.manager;
  for(const [r,who] of Object.entries(plan.cover||{}))if(who===id)delete plan.cover[r];
  for(const [k,v] of Object.entries(plan.assign))if(v===id)delete plan.assign[k];
}
function finish(msg){drawer.close();save();render();notice(lastSave?msg:'Storage unavailable. Changes are temporary.')}


// Research, scouting and candidate pipeline
const short=id=>plan.short.find(x=>x.id===id);
const match=(c,p=plan)=>tags(c).filter(t=>p.off.includes(t)||p.def.includes(t));
const fit=c=>approach(c).label;
// Availability belongs to one role, current employer, season and scenario.
function statusBadge(a){
  return pill(a.status==='ready'?'Cleared in plan':statuses[a.status],a.status);
}
function roleFor(c){
  return (compareReturn&&compare.includes(c.id)&&comparedRoles.get(c.id))||(page==='Staffs'&&(staffRow(c.id)?.jobs[0]||rosterJobs(c)[0]))||(['Directory','Network'].includes(page)&&target)||short(c.id)?.role||staffRow(c.id)?.jobs[0]||c.r;
}
function accessLine(c,r){
  const a=assess(c,r,team,plan);
  return `<div class="actions access">${statusBadge(a)}<small>${esc(r+' · '+a.reason)}</small>${btn('review','Review',c.id,'link')}</div>`;
}
function feasibility(c,r){
  const a=assess(c,r,team,plan);
  return statuses[a.status]+' · '+a.reason;
}
function hiring(){
  const cycle=cycleOf(plan),day=plan.day||today();
  const reviews=Object.values(plan.reviews||{}).filter(x=>x.cycle===cycle);
  const candidates=new Map();
  function include(c,r){
    if(c)candidates.set(reviewKey(c,r,plan),{c,r,a:assess(c,r,team,plan)});
  }
  for(const x of plan.short)include(person(x.id),x.role);
  for(const x of lineup(plan))for(const r of x.jobs)if(!atHome(x.c)||!duties(x.c).includes(r))include(x.c,r);
  for(const x of reviews)include(person(x.id)||x.snapshot,x.role);
  const entries=[...candidates.values()];
  const calendar=reviews.flatMap(x=>[['start','Window opens'],['interview','Interview'],['end','Window closes']].filter(([k])=>x[k]).map(([k,label])=>({day:x[k],label,x}))).sort((a,b)=>a.day.localeCompare(b.day));
  const count=entries.filter(x=>x.a.stop).length;
  return heading('Hiring / '+plan.name,'Availability & calendar',btn('go','Find candidates','Directory','primary'))+
    `<article><div class="filters">
    ${field('Hiring mode',select('mode',allOptions(Object.keys(modes)),modeOf(plan)))}
    ${field('Policy season',select('cycle',Array.from({length:9},(_,i)=>[String(year-2+i),String(year-2+i)]),String(cycle)))}
    ${field('Planning date',`<input id="day" type="date" value="${esc(day)}">`)}</div>
    <p>${modes[modeOf(plan)]}</p><small>These controls apply only to this scenario. Existing assignments are retained and flagged for review. Changing seasons starts a separate set of reviews. Dates and clearance decisions are entered by you.</small></article>
    <div class="split hiring"><div class="panel"><div class="row"><h2>Hiring reviews</h2>${pill(count+' on hold',count?'amber':'green')}</div>
    ${entries.map(({c,r,a})=>{
      const review=reviewOf(c,r,plan);
      const backup=plan.short.find(x=>x.role===r&&x.id!==c.id&&x.stage!=='Passed'&&!staffRow(x.id)&&!assess(person(x.id),r,team,plan).stop);
      return `<div class="candidate">${identity(c,title(r)+' · '+teamName(c.team))}<div class="actions">${statusBadge(a)}${pill(a.stop?'On hold':staffRow(c.id)?.jobs.includes(r)?'Assigned':'Can propose')}${reviewButton(c.id,r)}</div>
      <p>${esc(a.reason)}</p>${review.notes?`<small>${esc(review.notes)}</small>`:''}
      ${a.status!=='ready'?(backup?'Alternative · '+btn('profile',esc(named(backup.id)),backup.id,'link'):btn('search','Find alternatives',r,'link')):''}</div>`;
    }).join('')||empty('Shortlist a coach or review a proposed hire to begin.')}</div>
    <div class="stack"><article><h2>Hiring calendar</h2><p>As of ${day}</p>
    ${calendar.map(({day:d,label,x})=>`<div class="candidate"><small>${d} · ${d<day?'Past':d===day?'Today':'Upcoming'}</small><b>${esc(x.snapshot.n)} · ${esc(x.role)}</b><p>${label}</p>${reviewButton(x.id,x.role)}</div>`).join('')||empty('Add interview dates and hiring windows in a review.')}</article>
    <article><h2>Policy checklist</h2><p>Check the current season’s league memo, the club’s postseason status and the role’s actual duties. Verify permission, interview format, timing and any applicable Rooney Rule requirements.</p>
    <a href="https://operations.nfl.com/" target="_blank" rel="noopener">NFL Football Operations</a>
    <p>No live contract or policy feed. A green status reflects the checks entered for this simulation.</p></article></div></div>`;
}
function reviewButton(id,r){
  return `<button class="link" data-act="review" data-id="${esc(id)}" data-role="${esc(r)}">Review ${esc(r)}</button>`;
}
function reviewFields(c,r,i){
  const v=reviewOf(c,r,plan);
  const pick=(label,key,options)=>field(label,select('review-'+i+'-'+key,Object.entries(options),v[key]||''));
  const date=(label,key)=>field(label,`<input type="date" id="review-${i}-${key}" value="${esc(v[key])}">`);
  const check=(label,key)=>`<label><input type="checkbox" id="review-${i}-${key}" ${v[key]?'checked':''}>${label}</label>`;
  return `<section class="review" data-role="${esc(r)}"><div id="decision-${i}" aria-live="polite"></div>
    <details ${modeOf(plan)==='Front Office'||assess(c,r,team,plan).stop?'open':''}><summary>Review ${esc(title(r))} · ${cycleOf(plan)} season</summary>
    <h3>1 · Interview access</h3><div class="reviewGrid">
    ${pick('Contract / release','contract',{'':'Unknown',clear:'Clear or released',buyout:'Buyout unresolved',blocked:'Contract blocks move'})}
    ${pick('Permission','permission',{'':'Unknown',pending:'Requested',granted:'Granted',exempt:'Not required',denied:'Denied'})}
    ${pick('Interest','interest',{'':'Unknown',interested:'Interested',unlikely:'Unlikely',declined:'Declined'})}
    </div><h3>2 · Interview &amp; timing</h3><div class="reviewGrid">
    ${pick('Required interviews','interviews',{'':'Not checked',pending:'Outstanding',complete:'Completed',exempt:'Not applicable'})}
    ${date('Earliest hire','start')}${date('Last day to hire','end')}${date('Interview','interview')}
    </div><h3>3 · Final approval</h3><div class="reviewGrid">
    ${field('Policy source or memo',`<input maxlength="250" id="review-${i}-source" value="${esc(v.source)}">`)}
    </div><div class="checks">${check('No date restrictions apply','noWindow')}${check('Reviewed season policy, postseason timing and applicable interview requirements','rules')}</div>
    ${field('Evidence & contingency plan',`<textarea rows="2" maxlength="1200" id="review-${i}-notes">${esc(v.notes)}</textarea>`)}
    </details></section>`;
}
function reviewDrafts(c){
  return [...drawer.querySelectorAll('.review')].map((el,i)=>{
    const role=el.dataset.role;
    const v={role,id:c.id,cycle:cycleOf(plan),snapshot:snap(c)};
    for(const k of ['contract','permission','interest','interviews','start','end','interview','source','notes','noWindow','rules']){
      const input=$('#review-'+i+'-'+k);
      v[k]=input.type==='checkbox'?input.checked:input.value;
    }
    return v;
  });
}
function checkOffer(){
  const c=person($('#jobForm').dataset.id);
  const drafts=reviewDrafts(c);
  let blocked=false;
  drafts.forEach((v,i)=>{
    const a=assess(c,v.role,team,plan,v);
    const unresolved=['UPGC','URGC'].includes(v.role);
    if(unresolved)a.reasons.unshift('Choose an offensive or defensive coordinator title.');
    blocked ||= a.stop||unresolved;
    $('#decision-'+i).innerHTML=`<div class="actions">${pill(v.role)}${statusBadge(a)}<b>${a.stop?'On hold':a.mode==='Sandbox'?'Sandbox override':a.status==='ready'?'Ready':'Review advised'}</b></div>
    ${a.reasons.length?`<div class="review-jumps">${a.reasons.map(t=>{
      const k=/permission|access/i.test(t)?'permission':/interest|declined/i.test(t)?'interest':/interview scheduled/i.test(t)?'interview':/interviews/i.test(t)?'interviews':/source/i.test(t)?'source':/polic/i.test(t)?'rules':/window|date range/i.test(t)?'start':/title/i.test(t)?'job':'contract';
      return `<button type="button" data-act="reviewField" data-id="${k==='job'?k:'review-'+i+'-'+k}">${esc(t)}</button>`;
    }).join('')}</div>`:'<small>Cleared in this scenario</small>'}`;
  });
  $('#assign').disabled=blocked;
  return {blocked,drafts};
}
function storeReviews(c,drafts){
  plan.reviews??={};
  for(const v of drafts)plan.reviews[reviewKey(c,v.role,plan)]=v;
}
function flaggedAssignments(){
  return lineup(plan).filter(x=>x.jobs.some(r=>(
    (!atHome(x.c)||!duties(x.c).includes(r)||plan.reviews?.[reviewKey(x.c,r,plan)])&&
    assess(x.c,r,team,plan).stop
  )));
}
function hireWarnings(){
  return lineup(plan).flatMap(x=>x.jobs.map(r=>({x,r,a:assess(x.c,r,team,plan)})))
    .filter(({x,r,a})=>a.status!=='ready'&&(!atHome(x.c)||!duties(x.c).includes(r)||plan.reviews?.[reviewKey(x.c,r,plan)]));
}
function reviewReport(){
  const warnings=hireWarnings();
  return `<h3>Availability · ${modeOf(plan)} · ${plan.day||today()}</h3>${warnings.map(({x,r,a})=>`<p>${esc(x.c.n)} · ${esc(r)} · ${a.stop?'On hold · ':''}${esc(a.reason)}</p>`).join('')||'No new assignments flagged.'}`;
}

function tools(c,r){
  r=r||roleFor(c);
  if(page==='Staffs'&&!compareReturn&&c.team===staffTeam&&!staffRow(c.id)){
    const a=rosterAction(c);
    return `<div class="actions">${btn(a.act,a.act==='rosterAdd'?'Add to '+esc(team)+' staff':a.label,c.id,'primary')}${btn('rosterEdit','Change role',c.id)}${btn('star',short(c.id)?'★ Listed':'☆ Shortlist',c.id)}${btn('compare',compare.includes(c.id)?'✓ Selected':'Compare',c.id)}</div>`;
  }
  const listed=short(c.id),on=staffRow(c.id)?.jobs.includes(r),status=assess(c,r,team,plan);
  return `<div class="actions">${btn('star',listed?'★ Listed':'☆ Shortlist',c.id,listed?'gold':'')}${btn('compare',compare.includes(c.id)?'✓ Selected':'Compare',c.id,compare.includes(c.id)?'chosen':'')}<button class="primary" data-act="${on?'edit':status.stop?'review':'offer'}" data-role="${esc(r)}" data-id="${esc(c.id)}">${on?'Edit':status.stop?'Review access':'Propose '+esc(r)}</button></div>`;
}
const allOptions=arr=>arr.map(x=>[x,x]);
// ---------- Staffs: any NFL or college team's whole current staff ----------
function staffTeams(){
  const nfl=TEAMS.map(([a,c,n])=>['NFL:'+a,c+' '+n,'NFL']);
  const cfb=data.cfb.map(t=>[t.t,t.t,t.c]);
  return [...nfl,...cfb];
}
// Viewing a roster never changes the club or scenario being built.
let teamQuery='',teamLevel='NFL',teamUnit='all',teamRole='';
function teamLogo(code){
  const slug=({LA:'lar',WAS:'wsh'})[code]||code.toLowerCase();
  return `<img alt="" width="40" height="40" src="https://a.espncdn.com/i/teamlogos/nfl/500/${slug}.png">`;
}
function browseTeams(role=''){
  teamRole=role;staffTeam='';teamUnit='all';teamQuery='';teamLevel='NFL';
  go('Staffs');
}
function rosterNav(){
  return `<div class="roster-nav">
    ${staffTeam?btn('browseBack','← All teams','','link'):btn('go',icon('search',16)+' Find by name','Directory','link')}
    <div class="actions">${undo?btn('undo',icon('undo',15)+' Undo','','link'):''}
    ${btn('go',esc(team)+' staff ('+plan.staff.length+') '+icon('right',14),'Board')}</div>
  </div>`;
}
function teamChoices(){
  const words=norm(teamQuery.trim()).split(/\s+/),searching=!!teamQuery.trim();
  const matches=staffTeams().filter(([key,name,conf])=>{
    if(!searching)return teamLevel==='NFL'?key.startsWith('NFL:'):!key.startsWith('NFL:');
    const text=norm([name,key.startsWith('NFL:')?key.slice(4):'',conf,key==='NFL:LA'?'LAR':key==='NFL:WAS'?'WSH':''].join(' '));
    return words.every(word=>text.includes(word));
  });
  if(!matches.length)return `<p class="empty">No matching teams. Try a city, school or nickname.</p>${btn('clearTeam','Clear search')}`;
  const tiles=matches.map(([key,name,conf])=>{
    const nfl=key.startsWith('NFL:'),code=key.slice(4);
    const club=nfl&&TEAMS.find(([id])=>id===code);
    const label=club?`<small>${esc(club[1])}</small><b>${esc(club[2])}</b>`:`<b>${esc(name)}</b><small>${esc(conf)}</small>`;
    return btn('staffOf',(club?teamLogo(code):'')+'<span>'+label+'</span>',key,'team-tile');
  });
  return `${searching?'<small class="team-count" role="status">'+matches.length+' matching '+(matches.length===1?'team':'teams')+' across NFL and college</small>':''}<div class="team-tiles">${tiles.join('')}</div>`;
}
function teamIndex(){
  return rosterNav()+`<div class="pick-title"><h1>Browse by team</h1>
    <p>Choose a current staff to add coaches to ${esc(teamName('NFL:'+team))}.${teamRole?' Hiring for <b>'+esc(title(teamRole))+'</b>.':''}</p></div>
    <section class="panel team-picker"><div class="team-tools"><div class="tabs">${['NFL','College'].map(k=>`<button data-act="teamLevel" data-id="${k}" aria-pressed="${k===teamLevel}" class="${k===teamLevel?'active':''}">${k}</button>`).join('')}</div>
    <input id="staffFind" type="search" aria-label="Search all NFL and college teams" placeholder="Search NFL and college teams" value="${esc(teamQuery)}"></div>
    <div id="teamChoices">${teamChoices()}</div></section>`;
}
function rosterJobs(c){
  if(teamRole)return [teamRole];
  const listed=short(c.id);
  if(listed&&listed.stage!=='Passed'&&listed.role!==c.r)return [listed.role];
  return duties(c);
}
function rosterAction(c){
  const assigned=staffRow(c.id),jobs=rosterJobs(c);
  if(assigned)return {act:'edit',label:'✓ Added',detail:assigned.jobs.join()===duties(c).join()?'':assigned.jobs.map(title).join(' / '),cls:'on-staff'};
  const detail=jobs[0]!==c.r?'As '+title(jobs[0]):'';
  if(!teamRole&&detail)return {act:'rosterEdit',label:'Pick role',detail:'Listed · '+title(jobs[0])};
  if(jobs.some(r=>['UPGC','URGC'].includes(r)))return {act:'rosterEdit',label:'Pick side',detail};
  if(jobs.some(r=>assess(c,r,team,plan).stop))return {act:'rosterEdit',label:'Review',detail};
  if(jobs.some(r=>leads.includes(r)&&pick(plan,r)))return {act:'rosterEdit',label:'Replace…',detail};
  return {act:'rosterAdd',label:'+ Add',detail,cls:'primary'};
}
function rosterCandidate(c){
  const a=rosterAction(c);
  return `<div class="team-coach">
    ${identity(c,jobText({original:c.t,c,jobs:duties(c)}))}
    <div class="team-action">${a.detail?`<small>${esc(a.detail)}</small>`:''}
      <button class="${a.cls||''}" data-id="${esc(c.id)}" data-act="${a.act}" aria-label="${esc(a.label+' · '+c.n+' · '+(a.detail||c.t))}">${a.label}</button>
    </div></div>`;
}
function staffsPage(){
  const cur=staffTeams().find(t=>t[0]===staffTeam);
  if(!cur)return teamIndex();
  const rows=[...people.values()].filter(c=>c.team===staffTeam&&c.src!=='Former');
  const order=new Map(roleList.map(([k],i)=>[k,i]));
  const sections=Object.entries({top:'Head coach',...units}).map(([g,label])=>{
    const list=rows.filter(c=>unitOf(c.r)===g).sort((a,b)=>(order.get(a.r)??999)-(order.get(b.r)??999)||a.n.localeCompare(b.n));
    return {g,label,list};
  }).filter(s=>s.list.length);
  const groups=[['all','All'],...sections.filter(s=>s.g!=='top').map(s=>[s.g,s.label])];
  if(!groups.some(([k])=>k===teamUnit))teamUnit='all';
  const mode=modeOf(plan);
  return rosterNav()+`<section class="panel visiting-staff">
    <div class="team-head">${staffTeam.startsWith('NFL:')?teamLogo(staffTeam.slice(4)):''}
      <div><h1>${esc(cur[1])}</h1><small>${rows.length} coaches · Roster updated ${esc(data.asof)}</small></div>
    </div>
    <div class="roster-options">
    ${field('Add to '+esc(team)+' as',select('teamRole',[['','Current role'],...roleList.filter(([k])=>!['UPGC','URGC'].includes(k))],teamRole))}
    ${field('Hiring rules',select('rosterMode',allOptions(['Sandbox','Realistic','Front Office']),mode))}
    </div>
    <p class="roster-help">${mode==='Sandbox'?'Add any coach. Select a name to see their profile.':(mode==='Front Office'?'Every hire needs clearance.':'Some hires need permission.')+' '+btn('freeBuild','Use Sandbox to add freely','','link')}</p>
    <div class="tabs roster-groups">${groups.map(([k,n])=>`<button data-act="teamUnit" data-id="${k}" class="${teamUnit===k?'active':''}" aria-pressed="${teamUnit===k}">${n}</button>`).join('')}</div>
    ${sections.filter(s=>teamUnit==='all'||teamUnit===s.g).map(({label,list})=>`<h2>${label} <small>${list.length}</small></h2>${list.map(rosterCandidate).join('')}`).join('')||empty('No staff listed for this team yet.')}
    </section>`;
}
function setStaffTeam(v){
  if(!staffTeams().some(([k])=>k===v))return;
  if(page!=='Staffs')teamRole=['Directory','Network'].includes(page)?target:'';
  staffTeam=v;teamUnit='all';go('Staffs');
}
function setRosterMode(value){
  if(value===modeOf(plan)||!Object.hasOwn(modes,value))return;
  checkpoint('hiring rules');plan.mode=value;save();render();
  notice(value+' hiring for '+plan.name);
}
function teamAdd(id){
  const c=people.get(id);
  if(!c||c.team!==staffTeam||staffRow(id))return;
  const jobs=rosterJobs(c);
  if(rosterAction(c).act!=='rosterAdd')return edit(id,'',jobs);
  checkpoint('addition');plan.cycle=cycleOf(plan);
  assignCoach(c,jobs);
}


let searchView='all',ranked=[],cycleEvidence,shortRole='',compareReturn=false,comparePair=1,comparisonScroll;
const comparedRoles=new Map();
const titleMatches=(c,r)=>duties(c).includes(r);
function startSearch(role='',anchor='',view=role?'rank':'all'){
  target=role;focus=anchor;searchView=view;shortRole='';
  Object.assign(filters,{q:'',unit:'',tag:'',sort:'Default'});
  Object.assign(firm,{side:'',experience:'',source:'',availability:'',connections:true,caller:false,showCurrent:false});
  go('Directory');if(!role)$('#query').focus({preventScroll:true});
}
function directoryPage(){
  const check=(k,label)=>`<label><input type="checkbox" id="firm-${k}" ${firm[k]?'checked':''}>${label}</label>`;
  const rank=searchView==='rank'&&!!target;
  if(rank){
    const result=recommendations();ranked=result.results;cycleEvidence=result.cycle;
  }
  const count=[firm.side,firm.experience,firm.source,firm.availability,firm.caller,filters.tag,filters.unit,firm.showCurrent].filter(Boolean).length;
  return heading('Scouting','Find coaches',btn('browseRole','By team')+btn('openList','Shortlist ('+plan.short.length+')',''))+
  `<article class="find-hub">
    <div class="search-primary">
      ${field('Hiring for',select('target',[['','Any position'],...roleList.filter(([r])=>!['UPGC','URGC'].includes(r))],target))}
      ${field('Coach, organization or career stop',`<input id="query" type="search" value="${esc(filters.q)}" placeholder="Search by name, title or team">`)}
      <button data-act="filterHub" aria-expanded="${!!expanded.hub}" aria-controls="searchOptions">${icon('adjust')} Filters${count?' ('+count+')':''}</button>
    </div>
    ${focus?`<div class="row"><b>Connections to ${esc(named(focus))}</b>${btn('resetFocus','Clear connection','','link')}</div>`:''}
    <div class="tabs pool">${[['rank','Ranked'],['title','Current title'],['all','All coaches']].map(([k,l])=>`<button data-act="pool" data-id="${k}" class="${searchView===k?'active':''}" aria-pressed="${searchView===k}">${l}</button>`).join('')}</div>
    <div id="searchOptions" ${expanded.hub?'':'hidden'}>
    <div class="criteria">
    ${field('Source',select('firm-source',[['','All levels'],...allOptions(['NFL','College','Former'])],firm.source))}
    ${field('Background',select('firm-side',Object.entries({'':'All units',top:'Head coach',...units}),firm.side))}
    ${field('Experience',select('firm-experience',[['','Any experience'],['prior','Held this position'],['first','First recorded opportunity'],['5','5+ NFL seasons'],['10','10+ NFL seasons']],firm.experience))}
    ${field('Hiring status',select('firm-availability',[['','All candidates'],['propose','Can propose'],['ready','Cleared only']],firm.availability||''))}
    ${field('Scheme evidence',select('filter-tag',[['','Any concept'],...allOptions([...schemes.off,...schemes.def])],filters.tag))}
    ${field('Sort by',select('filter-sort',allOptions(['Default','Name','NFL seasons','Scheme matches','Availability']),filters.sort))}
    </div>
    <div class="checks">${check('caller','Scouted play callers only')}${check('showCurrent','Include my staff in rankings')}${btn('clearFilters','Reset filters','','link')}</div>
    ${rank?`<div class="checks">${check('connections','Staff connections')}${check('scheme','Scheme fit')}${check('cycle','Hiring patterns')}${field('Hiring cycles',select('firm-years',[['3','3 seasons'],['5','5 seasons'],['10','10 seasons']],String(firm.years)))}</div>`:''}
    </div>
    ${!target&&searchView!=='all'?'<p class="prompt">Choose a position above to see candidates for that job.</p>':''}
  </article>
  <div class="panel" id="results">${results()}</div>
  ${rank&&target?evidencePanel(cycleEvidence):''}`;
}
function results(){
  const rank=searchView==='rank',hasTarget=!!target;
  if(!hasTarget&&searchView!=='all')return `<h2>Where do you need a coach?</h2><div class="actions suggestions">${[...new Set([...missing(plan),...leads])].map(r=>btn('pickTarget',esc(title(r)),r)).join('')}</div>`;
  const words=norm(filters.q.trim()).split(/\s+/);
  const eligible=c=>{
    if(!words.every(w=>c.search.includes(w)))return false;
    if(searchView==='title'&&!titleMatches(c,target))return false;
    if(firm.source&&c.src!==firm.source||filters.tag&&!tags(c).includes(filters.tag))return false;
    if(firm.side&&![...duties(c),...c.prior].some(r=>unitOf(r)===firm.side))return false;
    if(focus&&!edgesForFocus?.has(c.id))return false;
    const held=titleMatches(c,target)||c.prior.includes(target);
    if(firm.experience==='prior'&&(!target||!held)||firm.experience==='first'&&(!target||held)||c.years<Number(firm.experience))return false;
    const call=known(c).caller;
    if(firm.caller&&!(call==='Both'||call==='Offense'&&unitOf(target)!=='def'||call==='Defense'&&unitOf(target)!=='off'))return false;
    if(firm.availability){
      const a=assess(c,roleFor(c),team,plan);
      if(firm.availability==='propose'?a.stop:a.status!=='ready')return false;
    }
    return true;
  };
  const edgesForFocus=focus?edges(focus):null;
  let rows=(rank?ranked:[...people.values()].map(c=>({c}))).filter(x=>eligible(x.c));
  if(filters.sort==='Availability')for(const x of rows){const a=assess(x.c,roleFor(x.c),team,plan);x.access=a.stop?0:a.status==='ready'?2:1}
  rows.sort((a,b)=>(filters.sort==='Availability'?b.access-a.access:filters.sort==='NFL seasons'?b.c.years-a.c.years:filters.sort==='Scheme matches'?match(b.c).length-match(a.c).length:rank&&filters.sort==='Default'?b.score-a.score:0)||a.c.n.localeCompare(b.c.n));
  const teams=filters.q.trim()?staffTeams().filter(([,n])=>norm(n).includes(norm(filters.q.trim()))).slice(0,3):[];
  const note=rank?'Football fit uses recorded experience, staff links and scouting. Availability is separate.':searchView==='title'?'Coaches currently listed in this role, including secondary titles.':'Includes coaches at other positions and your current staff.';
  return `${teams.map(([id,n])=>btn('staffOf',icon('team')+esc(n)+' '+icon('right'),id,'side-link')).join('')}
    <div class="row result-head"><h2 aria-live="polite">${rows.length.toLocaleString()} ${rows.length===1?'coach':'coaches'}</h2>${target?pill('For '+title(target)) : ''}</div>
    <small>${note}</small>
    ${rows.slice(0,limit).map(({c,score,why},i)=>{
      const r=roleFor(c),a=assess(c,r,team,plan);
      return `<section class="prospect">
        <div class="row">${identity(c)}${rank?`<strong class="fit-points">${score} fit pts</strong>`:pill(c.years?c.years+' NFL yrs':'NFL tenure unknown')}</div>
        <div class="actions">${staffRow(c.id)?pill('On staff','green'):''}${a.stop?pill('On hold','blocked'):statusBadge(a)}<small>${esc(a.reason)}</small></div>
        ${rank?`<details><summary>Why this score · ${esc(fit(c))}</summary><div class="actions">${why.map(([n,t])=>pill('+'+n+' '+t)).join('')}</div>${signalNote(c)}</details>`:''}
        ${tools(c,r)}</section>`;
    }).join('')||empty(firm.caller?'No scouted play callers match. Record play calling in a coach’s scouting report or clear the filter.':!target&&['prior','first'].includes(firm.experience)?'Choose a position to filter by role experience.':'No matches. Try All coaches or reset filters.')}
    ${!rows.length?btn('clearFilters','Reset filters','','link'):''}
    ${rows.length>limit?btn('more','Show more coaches','','wide'):''}`;
}
function signalNote(c){
  const source=known(c).tags?'Your scouting report':tags(c).length?'Suggested tendencies · confirm in scouting':'Scheme unknown · no penalty';
  return `<small>${esc(source)} · ${esc(known(c).caller||'Play calling unscouted')}</small>
    ${c.rooms?.length?`<small>Position experience · ${esc(c.rooms.map(x=>x.source).join(' / '))}. Titles alone do not confirm scheme.</small>`:''}`;
}
function evidencePanel(cycle){
  return `<article class="method"><details><summary>How rankings work · ${cycle.sample.length} transitions in ${firm.years} seasons</summary>
  <p>Up to 32 points for the job, 12 for NFL experience, 24 for shared seasons, 18 for scheme matches and 6 for preferred play calling. The hiring sample adds up to 16 points for prior roles seen in moves to this job. Unverified traits earn no points. Access and permission checks never change football fit.</p>
  <p>Roster histories through ${year} and sourced hires on this device inform the rankings. Coverage is incomplete. Points do not predict success. Your simulated choices stay separate.</p>
  ${btn('outcome','Log actual hire')}${outcomeList()}
  <div class="evidence">${cycle.sample.map(e=>`<p>${e.y} · ${esc(named(e.id))} · ${esc(teamName(e.from))} ${esc(e.prior)} → ${esc(teamName(e.to))} ${esc(target)}</p>`).join('')||'No recorded transitions in this period.'}</div></details></article>`;
}

function career(c){
  const record=c.record;
  if(!record)return empty('Saved roster snapshot. No matching live record.');
  const upcoming=record.incoming.map(([t,a,,r])=>`<p class="inset">Listed for ${a} · ${esc(teamName(t))} · ${esc(r||'Role not listed')}</p>`).join('');
  return upcoming+`<small>${record.count} season${record.count===1?'':'s'} listed · Roster ${esc(data.asof)} · ${esc(record.note)}</small>`+
    c.history.map(([t,a,b,job])=>`<div class="stop"><time>${a===b?a:a+'–'+b}</time><div><b>${esc(CoachHistory.teamLabel(t,a,b,teamName(t)))}</b><small>${esc(job||'Title unrecorded')}</small></div></div>`).join('');
}
function sourceLinks(c){
  return '<div class="actions">'+(c.record?.links||[]).map(([label,url])=>`<a target="_blank" rel="noopener" href="${esc(url)}">${label} →</a>`).join('')+'</div>';
}
function schemeExposure(c,links){
  const coaches=[...links.values()].filter(e=>e.boss&&tags(e.c).length);
  if(!coaches.length)return '';
  return `<h3>Scheme exposure</h3><p>Overlapping seasons under tagged head coaches. These indicate exposure only and do not change the candidate's scheme tags or score.</p>
    ${coaches.map(e=>{
      const stops=[];
      for(const [t,years] of e.stops){
        const shared=years.filter(y=>job(e.c.seasons.get(t+'|'+y))==='HC');
        if(shared.length)stops.push(teamName(t)+' '+yearsText(shared));
      }
      return `<div class="candidate">${btn('profile',esc(e.c.n),e.c.id,'link')}<small>${esc(stops.join(' · '))}</small>
        ${tags(e.c).map(t=>pill(t,plan.off.includes(t)||plan.def.includes(t)?'green':'')).join(' ')}</div>`;
    }).join('')}`;
}
function profile(id){
  const c=person(id);if(!c)return notice('Record missing from current directory');
  const ev=known(c),links=edges(id),on=staffRow(id);
  const shared=lineup(plan).filter(x=>links.has(x.id)).sort((a,b)=>links.get(b.id).years-links.get(a.id).years);
  const reason=data.hot?.top?.list?.find(x=>x.n===c.n)?.why;
  profileId=id;
  modal(c.n,`<div class="bio">${avatar(c)}<div><b>${esc(c.t)}</b><p>${c.src==='Former'?'Former coach':esc(teamName(c.team))+' · '+esc(c.src)+' '+btn('staffOf','See full staff →',c.team,'link')}</p>
  ${pill(c.years?c.years+' NFL season'+(c.years===1?'':'s')+' indexed':'NFL tenure unknown')}${on?pill('On staff · '+jobText(on),'green'):''}</div></div>
  ${c.game?'<p class="inset">'+esc(CoachHistory.describe(c))+'</p>':''}
  <div class="jump-links">${btn('jump','Career history','career','link')}${btn('jump','Scouting report','evaluation','link')}${btn('network','Network',id,'link')}</div>
  <p>Considering for <b>${esc(title(roleFor(c)))}</b></p>${tools(c,roleFor(c))}${accessLine(c,roleFor(c))}${signalNote(c)}
  ${reason&&!c.unknown?`<p class="inset">Candidate watch · ${esc(reason)}</p>`:''}
  <h3>${shared.length} links to your staff</h3>
  ${shared.slice(0,4).map(x=>`<p>${esc(x.c.n)} · ${esc(evidence(links.get(x.id)))}</p>`).join('')}
  <div class="actions">${btn('around','Build around as HC',id)}${btn('recommend','Find staff connections',id)}</div>
  <h3 tabindex="-1" id="career">Career timeline</h3>${career(c)}${sourceLinks(c)}${schemeExposure(c,links)}
  <form id="evaluation" tabindex="-1"><h3>Scouting report</h3><p>${esc(fit(c))} · ${ev.tags?'Your assessment':tags(c).length?'Suggested tendencies, verify before relying on them':'Add your research below'}</p>
  ${['off','def'].map(k=>'<h3>'+units[k]+'</h3>'+philosophyFields(k,tags(c),'traits')).join('')}
  ${field('Play calling experience',select('caller',allOptions(['Unknown','Offense','Defense','Both','No documented experience']),ev.caller||'Unknown'))}
  ${['Strengths','Concerns','Interview questions','Sources and dates'].map((s,i)=>field(s,`<textarea name="note${i}" rows="2">${esc(ev.notes?.[i])}</textarea>`)).join('')}
  <small>Scouting reports apply across your scenarios on this device.</small><button class="primary">Save scouting report</button></form>`);
}
const interviewTopics=[
  ['Scheme fit','How would you adapt the scheme to the roster?'],
  ['Player development','How would you teach a struggling player and track improvement?'],
  ['Leadership','How would you handle disagreement in the staff room?'],
  ['Game management','Who makes the call in a critical game situation?']
];
function interviewCard(x){
  const ratings=[['','Unrated'],['1','1 · Poor'],['2','2 · Fair'],['3','3 · Solid'],['4','4 · Strong'],['5','5 · Excellent']];
  return `<details class="scorecard" ${x?.stage==='Interview'?'open':''}><summary>Interview scorecard</summary>
    <p>Record your assessment for this staff. Ratings are optional.</p>
    ${interviewTopics.map(([topic,question],i)=>`<div class="question">${field(topic,select('grade'+i,ratings,x?.grades?.[i]))}<small>${question}</small></div>`).join('')}
    ${field('Interview notes',`<textarea name="interviewNotes" rows="3" maxlength="2000" placeholder="Evidence, concerns and follow-up questions">${esc(x?.interviewNotes)}</textarea>`)}
    </details>`;
}
function pipeline(id,r){
  const x=short(id),c=person(id)||x?.snapshot;
  modal('Candidate shortlist',`<form id="candidate" data-id="${esc(id)}"><h3>${esc(c.n)}</h3>
  ${field('Target role',roleSelect('position',r||x?.role||c.r))}
  ${field('Stage',select('stage',allOptions(stages),x?.stage||stages[0]))}
  ${field('Priority',select('priority',allOptions(['First choice','Alternative','Watch list']),x?.priority||'Watch list'))}
  ${interviewCard(x)}
  ${field('Next step',`<textarea name="next">${esc(x?.next)}</textarea>`)}
  <div class="actions"><button class="primary">Save candidate</button><button value="review">Save & review hire</button>${x?`<button type="button" data-act="unlist" data-id="${esc(id)}">Remove</button>`:''}</div></form>`);
}
function shortlist(){
  const order=['First choice','Alternative','Watch list'];
  const positions=[...new Set(plan.short.map(x=>x.role))];
  if(!positions.includes(shortRole))shortRole='';
  return heading('Hiring pipeline / '+plan.name,'Shortlist',btn('go','Find coaches','Directory')+btn('compareNow','Compare ('+compare.length+')','','primary'))+
  `<div class="panel"><div class="filters">${field('Position',select('shortRole',[['','All positions'],...positions.map(r=>[r,title(r)])],shortRole))}
  ${field('Stage',select('filter-stage',[['','Active candidates'],['all','All stages'],...allOptions(stages)],filters.stage))}
  ${btn('go','Hiring calendar','Hiring')}</div><p class="process-tip">Stage tracks your conversations. Review records permission, dates and eligibility separately.</p>
  ${plan.short.slice().filter(x=>(!shortRole||x.role===shortRole)&&(filters.stage==='all'||(filters.stage?x.stage===filters.stage:x.stage!=='Passed'))).sort((a,b)=>a.role.localeCompare(b.role)||order.indexOf(a.priority)-order.indexOf(b.priority)).map(x=>{
    const c=person(x.id)||x.snapshot;
    const hired=staffRow(x.id)?.jobs.includes(x.role),review=reviewOf(c,x.role,plan),access=assess(c,x.role,team,plan);
    return `<div class="candidate"><div class="line">${identity(c)}${pill(title(x.role))}${pill(x.priority,'green')}
    <div class="actions">${btn('star','Interview notes',x.id)}${btn('compare',compare.includes(x.id)?'✓ Selected':'Compare',x.id,compare.includes(x.id)?'chosen':'')}
    <button class="primary" data-act="review" data-id="${esc(x.id)}" data-role="${esc(x.role)}">${hired?'Review assignment':access.stop?'Review access':'Review &amp; hire'}</button></div></div>
    <div class="actions stages">${hired?pill('Hired','green'):`<select aria-label="Hiring stage for ${esc(c.n)}" data-stage="${esc(x.id)}">${choices(allOptions(stages),x.stage)}</select>`}
    ${statusBadge(access)}<small>${esc(access.reason)}</small>${review.interview?pill('Interview · '+review.interview):''}</div>
    ${x.next?`<p>${esc(x.next)}</p>`:''}</div>`;
  }).join('')||empty('No candidates here. Open Find Coaches to shortlist a candidate.')}</div>`;
}
function comparePeople(){
  if(compare.length<2)return notice('Select two to four candidates using Compare.');
  if(comparePair>=compare.length)comparePair=1;
  const paired=matchMedia('(max-width:660px)').matches&&compare.length>2;
  const list=(paired?[compare[0],compare[comparePair]]:compare).map(person);
  const forJob=c=>comparedRoles.get(c.id)||roleFor(c);
  modal('Candidate comparison',`${paired?field('Compare '+esc(list[0].n)+' with',select('comparePair',compare.slice(1).map((id,i)=>[String(i+1),named(id)]),String(comparePair))):''}<div class="scroll compare-table"><table><thead><tr><th>Candidate</th>${list.map(c=>`<th>${btn('profile',esc(c.n),c.id,'link')}</th>`).join('')}</tr></thead><tbody>
  ${[['Proposed job',c=>title(forJob(c))],['Current job',c=>teamName(c.team)+' · '+c.t],['NFL seasons',c=>c.years||'Unknown'],['Staff links',c=>{const links=edges(c.id);return plan.staff.filter(x=>links.has(x.id)).length}],['Scheme tags',c=>tags(c).join(', ')],['Fit',c=>approach(c,forJob(c)).label],['Calling',c=>known(c).caller],['Access',c=>feasibility(c,forJob(c))],...interviewTopics.map(([topic],i)=>[topic,c=>short(c.id)?.grades?.[i]?short(c.id).grades[i]+' / 5':'Unrated']),['Interview notes',c=>short(c.id)?.interviewNotes],['Strengths',c=>known(c).notes?.[0]],['Concerns',c=>known(c).notes?.[1]]].map(([label,fn])=>`<tr><th>${label}</th>${list.map(c=>`<td>${esc(fn(c)??'Unknown')||'Unknown'}</td>`).join('')}</tr>`).join('')}
  </tbody></table></div>${list.slice(1).map(c=>paths(list[0].id,c.id)).join('')}${btn('resetCompare','Clear comparison')}`);
}

// Coaching tree with navigable, season-level evidence
function yearsText(arr){
  const spans=[];
  for(const y of arr.slice().sort((a,b)=>a-b)){
    const last=spans.at(-1);if(last&&last[1]===y-1)last[1]=y;else spans.push([y,y]);
  }
  return spans.map(([a,b])=>a===b?a:a+'–'+b).join(', ');
}
const evidence=e=>[...e.stops].map(([t,ys])=>teamName(t)+' '+yearsText(ys)).join(' · ');
function openNetwork(id){
  if(rootId&&rootId!==id)trail.push(rootId);
  rootId=id;relation='All';networkTerm='';networkLimit=12;go('Network');
}
function network(){
  rootId ||= pick(plan,'HC')?.id||[...people.values()].find(atHome).id;
  const c=person(rootId)||[...people.values()].find(atHome);rootId=c.id;
  return heading('Career research','Coaching network',(trail.length?btn('backNet','← Previous coach'):'')+btn('go','Browse directory','Directory'))+
  `<article class="root"><div class="row">${identity(c)}${btn('recommend','Find connected hires',c.id,'primary')}</div>
  ${!pick(plan,'HC')?'<p class="inset">Exploring a reference coach. Your staff has no head coach yet.</p>':''}
  ${trail.length?`<p>Path · ${esc(trail.map(named).join(' → '))} → ${esc(c.n)}</p>`:''}
  <p>Select a connection to follow their branch. Head coach links use overlapping staff titles, not confirmed reporting relationships.</p>
  <div class="filters">${field('Search this network',`<input type="search" id="netq" value="${esc(networkTerm)}" placeholder="Coach, team or season">`)}${field('Sort by',select('netSort',allOptions(['Shared seasons','Organizations','Most recent']),sortNet))}</div>
  <div class="tabs">${['All','Head coaches','On their staff','Current colleagues','Multiple teams'].map(r=>btn('relation',r,r,r===relation?'active':'')).join('')}</div></article>
  <div id="branches">${branchList()}</div>`;
}
function paths(a,b){
  const left=edges(a),right=edges(b);
  const both=[...left.values()].filter(e=>right.has(e.c.id)).sort((x,y)=>y.years+right.get(y.c.id).years-x.years-right.get(x.c.id).years);
  return `<h3>${esc(named(a))} &amp; ${esc(named(b))}</h3>
   <p>${left.has(b)?'Direct overlap · '+esc(evidence(left.get(b))):'No direct overlap recorded.'}</p>
   <details><summary>${both.length} shared connections</summary>
   ${both.map(e=>`<div class="stop">${btn('network',esc(e.c.n),e.c.id,'link')}<div><small>With ${esc(named(a))} · ${esc(evidence(e))}</small><small>With ${esc(named(b))} · ${esc(evidence(right.get(e.c.id)))}</small></div></div>`).join('')}</details>`;
}
function branchList(){
  const list=[...edges(rootId).values()].filter(e=>({'All':true,'Head coaches':e.boss,'On their staff':e.staff,'Current colleagues':e.now,'Multiple teams':e.stops.size>1})[relation]&&norm(e.c.n+' '+evidence(e)).includes(norm(networkTerm)));
  const score=e=>sortNet==='Shared seasons'?e.years:sortNet==='Organizations'?e.stops.size:Math.max(...[...e.stops.values()].flat());
  list.sort((a,b)=>score(b)-score(a)||a.c.n.localeCompare(b.c.n));
  return `<div class="trunk">${esc(named(rootId))} · ${list.length} connections</div><div class="branches">${list.slice(0,networkLimit).map(e=>`<article>${identity(e.c,e.c.t,'network')}<p>${esc(evidence(e))}</p>
  <div class="row">${pill(e.years+' shared team-season'+(e.years===1?'':'s'),'green')}${btn('profile','Profile',e.c.id,'link')}${btn('network','Branch →',e.c.id,'link')}</div></article>`).join('')}</div>
  ${list.length>networkLimit?btn('moreNet','More connections','','wide'):''}${list.length?'':empty('No documented connections for this filter.')}`;
}

// Deterministic recommendations. Suppress unverified traits rather than imputing them.
// Locally confirmed moves override the same coach/season inferred from public rosters.
function trainingSet(){
  const confirmed=new Set(state.moves.map(e=>e.id+'|'+e.y));
  return [...state.moves,...events.filter(e=>!confirmed.has(e.id+'|'+e.y))];
}
function outcomeForm(){
  const prior=person(profileId);
  modal('Record an actual hire',`<form id="outcomeForm">
    <p>Updates hiring patterns for all your searches on this device. Enter documented moves only. A record replaces the inferred move for that coach and season.</p>
    ${field('Coach',`<input id="movePerson" list="movePeople" autocomplete="off" required value="${esc(prior?.id||'')}"><datalist id="movePeople">${[...people.values()].map(c=>opt(c.id,c.n,'')).join('')}</datalist>`)}
    ${field('Season',`<input id="moveYear" type="number" min="${year-9}" max="${year+1}" required value="${year}">`)}
    ${field('Previous organization','<input required maxlength="100" id="moveFrom">')}
    ${field('Previous title',roleSelect('prior',prior?.r||'OC'))}
    ${field('Hiring team',select('moveTeam',TEAMS.map(([a,c,n])=>['NFL:'+a,c+' '+n]),'NFL:'+team))}
    ${field('New position',roleSelect('moveRole',target))}
    ${field('Announcement URL','<input id="moveURL" type="url" pattern="https://.+" required placeholder="https://…">')}
    <button class="primary">Update hiring patterns</button></form>`);
}
function recommendations(){
  const moves=trainingSet();
  const cycle=model(moves,target,Math.max(year,...moves.map(x=>x.y))-firm.years+1);
  const anchors=focus?[focus]:[...new Set(leads.map(r=>pick(plan,r)?.id).filter(Boolean))];
  const connections=anchors.map(id=>[named(id),edges(id)]);
  const results=[];
  for(const c of people.values()){
    if(staffRow(c.id)&&!firm.showCurrent||firm.source&&c.src!==firm.source||c.id===focus)continue;
    const prior=c.prior;
    const gameSide=c.game&&unitOf(c.game.code);
    if(gameSide&&['off','def'].includes(unitOf(target))&&gameSide!==unitOf(target)&&!prior.includes(target))continue;
    const previous=prior.includes(target)||duties(c).includes(target);
    const side=firm.side||(['off','def','st'].includes(unitOf(target))?unitOf(target):'');
    const sameUnit=side&&(gameSide?gameSide===side:unitOf(c.r)===side||prior.some(r=>unitOf(r)===side));
    if(firm.experience==='prior'&&!previous||firm.experience==='first'&&previous)continue;
    if(firm.side&&!sameUnit)continue;
    const same=duties(c).includes(target);
    const ready=target==='HC'&&leads.includes(c.r);
    if(target==='HC'&&!previous&&!ready&&!['AHC','ASSOC','PGC','DPGC','RGC','DRGC'].includes(c.r)&&!data.hot?.list?.[c.n])continue;
    if(!previous&&!same&&!sameUnit&&!ready&&target!=='HC'&&unitOf(target)!==unitOf(c.r))continue;
    const call=known(c).caller;
    if(firm.caller&&!(call==='Both'||call==='Offense'&&side!=='def'||call==='Defense'&&side!=='off'))continue;
    const why=[];
    let score=0;
    function add(n,t){if(n){score+=n;why.push([n,t])}}
    add(same?32:previous?26:ready?20:sameUnit?11:0,same?'Current role match':previous?'Previous role':ready?'Senior leadership':'Unit experience');
    add(Math.min(c.years,12),'NFL tenure');
    if(firm.connections){
      const overlaps=connections.map(([name,map])=>[name,map.get(c.id)]).filter(x=>x[1]).sort((a,b)=>b[1].years-a[1].years);
      if(overlaps.length){
        const [name,e]=overlaps[0];
        add(Math.min(24,6+e.years*2+3*(overlaps.length-1)),name+' · '+evidence(e));
      }else if(focus)continue;
    }
    if(firm.scheme){
      const compatible=approach(c,target);
      add(compatible.points,compatible.matches.join(', '));
      add(compatible.callPoints,'Preferred play caller experience');
    }
    if(firm.cycle)add(cycle.points(c),(cycle.count.get(c.r)||0)+' of '+cycle.sample.length+' transitions from '+c.r);

    results.push({c,score,why});
  }

  return {results,cycle,anchors};
}
function outcomeList(){
  return state.moves.map((e,i)=>`<p>${e.y} · ${esc(named(e.id))} · ${e.prior} → ${esc(teamName(e.to))} ${e.r} · <a href="${esc(e.url)}" target="_blank" rel="noopener">Source</a> ${btn('forget','Remove',i,'link')}</p>`).join('');
}
// Scenarios and printable review
function duplicateForm(){
  modal('Duplicate staff',`<form id="planForm">${field('Scenario name','<input id="planName" required maxlength="70" placeholder="e.g. Internal promotions">')}
  <p>Make a separate copy of ${esc(plan.name)}, including your shortlist and hiring reviews.</p>
  <button class="primary">Duplicate staff</button></form>`);
  $('#planName').focus();
}
function scenarios(){
  const original=peer===-1;
  const other=original?newPlan('Team roster · '+data.asof):book.plans[peer];
  const list=book.plans.map((p,i)=>[String(i),p.name]).filter(([i])=>+i!==book.active);
  const start=heading('Scenario planning','Plans',btn('rename','Rename')+(list.length?btn('newCopy','Duplicate','','primary'):'')+(list.length?btn('delete','Delete active','','danger'):''));
  const research=state.recovered?.length?`<article><details><summary>Recovered research (${state.recovered.length})</summary>
    <p>Another tab also edited these records. The versions below are saved for reference. The original records are still in use.</p>
    ${state.recovered.map(({id,evaluation:v,moves})=>v?`<h3>${esc(named(id))}</h3><p>${esc(v.tags.join(' · '))} · ${esc(v.caller)}</p>${v.notes.map((n,i)=>n?`<p><b>${['Strengths','Concerns','Interview questions','Sources'][i]}</b> · ${esc(n)}</p>`:'').join('')}${people.has(id)?btn('profile','Open current report',id):''}`:
      moves.map(x=>`<p>${esc([x.y,named(x.id),x.prior,x.to,x.r,x.url].join(' · '))}</p>`).join('')).join('')}
    </details></article>`:'';
  const actions=research+`<article class="plan-links"><b>${esc(plan.name)}</b><div class="actions">${!original?btn('baseline','Compare with team roster'):''}${btn('go','Final review','Report','primary')+btn('go','Staff structure','Organization')+btn('backup','Download backup')+btn('restore','Restore staff')}</div></article>`;
  if(!other)return start+actions+`<article class="plan-start"><h2>${esc(plan.name)}</h2><p>${plan.staff.length} coaches · ${missing(plan).length} open core roles</p><p>Duplicate this staff to test a change, or start with a blank staff. Your original stays intact.</p><div class="actions">${btn('newCopy','Duplicate staff','','primary')}${btn('blank','Start empty')}</div></article>`;
  const ids=(p,r)=>lineup(p).filter(x=>x.jobs.includes(r)).map(x=>x.c.n).sort().join(', ');
  const rows=[['Approval',p=>p.approved||'Draft'],['Owner',p=>p.owner],['Priorities',p=>p.mission],['Staff budget',p=>p.budget==null?'Unset':money(p.budget)],['Estimated cost',p=>money(budget(p).total)+' · '+budget(p).missing+' unpriced'],['Backups',p=>Object.entries(p.backups||{}).map(([r,id])=>r+' · '+named(id)).join(', ')],['Philosophy',p=>p.principles||''],['Preferred offensive caller',p=>playLabel(p,'off')],['Preferred defensive caller',p=>playLabel(p,'def')],['Hiring mode',modeOf],['Planning date',p=>p.day||today()],['Headcount',p=>p.staff.length],['Core roles open',p=>missing(p).join(', ')||'None'],...['off','def'].map(k=>[units[k]+' scheme',p=>p[k].join(', ')]),
  ...Object.entries(responsibilities).map(([k,l])=>[l,p=>p.assign[k]?named(p.assign[k]):'']),
  ...roleList.map(([r,name])=>[name,p=>ids(p,r)])].map(([name,fn])=>[name,fn(plan),fn(other)]).filter(([,a,b])=>a!==''||b!=='');
  return start+actions+`<article><div class="row"><div><small>Active plan</small><h2>${esc(plan.name)}</h2></div>
  ${field('Compare with',select('peer',[...list,['-1','Team roster · '+data.asof]],String(peer)))}${original?'':btn('activate','Switch to comparison')}</div>
  <div class="checks"><label><input type="checkbox" id="diff"> Only changed rows (${rows.filter(([,a,b])=>a!==b).length})</label></div>
  <div class="scroll"><table><thead><tr><th>Responsibility</th><th>${esc(plan.name)}</th><th>${esc(other.name)}</th></tr></thead><tbody>
  ${rows.map(([name,a,b])=>`<tr class="${a===b?'same':'changed'}"><th>${esc(name)}</th><td>${esc(a||a===0?a:'—')}</td><td>${esc(b||b===0?b:'—')}</td></tr>`).join('')}</tbody></table></div></article>`;
}
function report(){
  const rows=lineup(plan);
  const dutiesOf=id=>Object.entries(responsibilities).filter(([k])=>plan.assign[k]===id).map(([,l])=>l);
  return heading(teamName('NFL:'+team)+' / '+plan.name,'Staff report',btn('print','Print / PDF','','primary'))+
  approval()+`<article><h2>${esc(teamName('NFL:'+team))} · ${esc(plan.name)}</h2>
  <p>Planning date · ${esc(plan.day||today())} · Owner · ${esc(plan.owner||'Unassigned')} · <span id="approvalStatus">${plan.approved?'Approved '+esc(plan.approved):'Draft'}</span></p>
  <div class="checks"><label><input id="privatePrint" type="checkbox"> Include decision notes, rationale and interview assessments when printing</label></div>
  <p>Roster baseline · ${esc(plan.asof)} · ${rows.length} coaches</p>
  ${schemeSummary(plan)}<p>${esc(plan.principles)}</p><p>Open positions · ${esc(missing(plan).map(title).join(', ')||'None')}</p>
  <p>Unassigned duties · ${Object.entries(responsibilities).filter(([k])=>!plan.assign[k]).map(([,l])=>l).join(', ')||'None'}</p>
  ${field('Decision notes',`<textarea id="memo" rows="4" placeholder="Priorities, open questions and next steps">${esc(plan.memo)}</textarea>`)}<div id="printmemo" class="private">${esc(plan.memo)}</div>
  ${Object.entries({top:'Head coach',...units}).map(([k,n])=>`<h3>${n}</h3>${rows.filter(x=>unitOf(x.jobs[0])===k).map(x=>`<div class="line"><b>${esc(x.c.n)}</b><span>${esc(jobText(x))}</span><small>${esc(dutiesOf(x.id).join(', '))} ${esc(match(x.c).join(', '))}</small></div>`).join('')||'Open'}`).join('')}
  ${reviewReport()}${reportExtras()}<div class="private">${plan.short.some(x=>x.interviewNotes||x.grades?.some(Boolean))?`<h3>Interview assessments</h3>${plan.short.filter(x=>x.interviewNotes||x.grades?.some(Boolean)).map(x=>`<p><b>${esc(named(x.id))}</b> · ${esc(title(x.role))} · ${esc(staffRow(x.id)?.jobs.includes(x.role)?'Hired':x.stage)}<small>${interviewTopics.map(([t],i)=>x.grades?.[i]?t+' '+esc(x.grades[i])+'/5':'').filter(Boolean).join(' · ')}</small>${esc(x.interviewNotes)}</p>`).join('')}`:''}</div><h3>Alternatives</h3>${plan.short.filter(x=>!staffRow(x.id)&&x.stage!=='Passed').map(x=>`<p>${esc(title(x.role))} · ${esc(x.snapshot.n)} · ${esc(x.priority)} · ${esc(x.stage)}</p>`).join('')||'None listed'}</article>`;
}

function switchPlan(i,openBoard=false){
  resetSearch();unit='all';rosterQuery='';teamRole='';if(page==='Staffs')updateRosterURL();
  book.active=i;plan=book.plans[i];undo=undoHistory.get(plan.uid)?.at(-1);target='';shortRole='';searchView='all';peer=i===0?1:0;focus='';compare=[];rootId='';trail=[];save();
  if(openBoard)go('Board');else render();
}
function closeMenus(except){
  for(const menu of document.querySelectorAll('details.pop[open]'))if(menu!==except)menu.open=false;
}
document.addEventListener('keydown',e=>{
  if(e.key==='Escape')closeMenus();
  if(e.key==='/'&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!drawer.open&&page!=='Start'&&!e.target.matches('input,select,textarea,[contenteditable]')&&plan){
    e.preventDefault();handle('lookup');
  }
});
document.addEventListener('focusin',e=>closeMenus(e.target.closest('details.pop')));
drawer.addEventListener('click',e=>{
  if(e.target!==drawer||drawer.querySelector('form'))return;
  const {left,right,top,bottom}=drawer.getBoundingClientRect();
  if(e.clientX<left||e.clientX>right||e.clientY<top||e.clientY>bottom)drawer.close();
});
drawer.addEventListener('close',()=>{if(!drawer.open){compareReturn=false;delete drawer.dataset.dirty;drawer.replaceChildren()}});
function refreshList(){
  $('#units').innerHTML=rosterTabs();$('#staffRows').innerHTML=supportRows();
}
function compareSelection(){
  for(const b of document.querySelectorAll('button[data-act=compare]')){
    const on=compare.includes(b.dataset.id);b.textContent=on?'✓ Selected':'Compare';b.classList.toggle('chosen',on);
    b.setAttribute('aria-pressed',String(on));
  }
  updateComparison();
}

function handle(a,id,role){
  switch(a){
    case 'close':drawer.close();break;
    case 'expand':{
      const b=document.querySelector('[aria-controls="'+id+'"]');
      expanded[id]=!expanded[id];b.setAttribute('aria-expanded',String(expanded[id]));break;
    }
    case 'jump':{
      const panel=document.getElementById(id);
      panel.focus({preventScroll:true});
      drawer.scrollTop+=panel.getBoundingClientRect().top-drawer.querySelector('.modalhead').getBoundingClientRect().bottom-12;break;
    }
    case 'lookup':go('Directory');$('#query').focus();break;
    case 'add':startSearch();break;
    case 'fill':startSearch(id);break;
    case 'filterHub':expanded.hub=!expanded.hub;$('#searchOptions').hidden=!expanded.hub;$('[data-act=filterHub]').setAttribute('aria-expanded',String(expanded.hub));break;
    case 'pool':searchView=id;limit=24;render();break;
    case 'pickTarget':target=id;render();break;
    case 'savedTeam':setTeam(id);break;
    case 'recover':save(true);break;
    case 'reload':if(confirm('Discard unsaved changes in this tab and load the saved version?')){lastSave=true;location.reload()}break;
    case 'retry':save();break;
    case 'backup':backup();break;
    case 'restore':$('#restore').click();break;
    case 'brief':brief();break;
    case 'coverage':coverageForm();break;
    case 'manage':manage(id);break;
    case 'approve':
      if(!plan.staff.length||flaggedAssignments().length)break;
      if(confirm('Approve '+plan.name+' with '+evaluateStaff().length+' review items? This records a simulation decision.')){checkpoint('approval');plan.approved=today();finish('Plan approved')}
      break;
    case 'reopen':checkpoint('reopening');delete plan.approved;finish('Draft reopened');break;
    case 'preset':{
      const el=$('#preset-'+id);el.value=role;el.dispatchEvent(new Event('change',{bubbles:true}));drawer.dataset.dirty='true';break;
    }
    case 'later':checkpoint('scheme deferral');plan.deferScheme=true;finish('You can set schemes later');break;
    case 'reviewField':{
      const input=document.getElementById(id);if(!input)break;
      for(let el=input.parentElement;el;el=el.parentElement)if(el.tagName==='DETAILS')el.open=true;
      input.scrollIntoView({block:'center'});input.focus({preventScroll:true});break;
    }
    case 'sortStaff':rosterSort=id;refreshList();break;
    case 'resetRoster':rosterQuery='';$('#rosterQuery').value='';refreshList();break;
    case 'go':if(id==='Staffs'){browseTeams();break}if(id==='Shortlist'){shortRole='';filters.stage=''}go(id);break;
    case 'browseTeams':browseTeams();break;
    case 'browseRole':browseTeams(target);break;
    case 'browseBack':teamLevel=staffTeam.startsWith('NFL:')?'NFL':'College';teamQuery='';staffTeam='';go('Staffs');break;
    case 'teamLevel':teamLevel=id;teamQuery='';render();break;
    case 'clearTeam':teamQuery='';render();$('#staffFind').focus();break;
    case 'teamUnit':teamUnit=id;render();$('.roster-groups .active').scrollIntoView({block:'nearest'});break;
    case 'staffOf':setStaffTeam(id);break;
    case 'freeBuild':setRosterMode('Sandbox');break;
    case 'rosterAdd':teamAdd(id);break;
    case 'rosterEdit':edit(id,'',rosterJobs(person(id)));break;
    case 'unit':unit=id;refreshList();document.querySelector('#units .active').focus({preventScroll:true});break;
    case 'guide':showGuide();break;
    case 'duties':showDuties();break;
    case 'openList':shortRole=id||'';filters.stage='';go('Shortlist');break;
    case 'new':go('Start');break;
    case 'resume':openStaff(+id);break;
    case 'startStaff':startStaff(id);break;
    case 'importQuick':startStaff('quick');break;
    case 'newCopy':duplicateForm();break;
    case 'blank':startStaff('blank');break;
    case 'undo':restoreChange();break;

    case 'review':{
      const c=person(id);if(!c)return notice('Coach no longer in directory.');
      const r=role||roleFor(c);
      edit(id,staffRow(id)?.jobs.includes(r)?'':r);
      drawer.querySelectorAll('.review > details').forEach(el=>el.open=true);break;
    }
    case 'edit':edit(id);break;
    case 'search':startSearch(id);break;
    case 'offer':edit(id,role||roleFor(person(id)));break;
    case 'release':if(!confirm('Remove '+named(id)+' and their duties from this plan?'))break;checkpoint('removal');remove(id);finish('Removed from staff');break;
    case 'scheme':schemeForm();break;
    case 'useCaller':{
      const choice=pick(plan,plan.callPlan[id]);
      if(choice){checkpoint();plan.assign[playKeys[id]]=choice.id;finish('Updated play caller')}
      break;
    }
    case 'defaults':checkpoint();Object.assign(plan.assign,callerDefaults());finish('Suggested duties filled. Review or undo.');break;
    case 'profile':{
      const table=drawer.querySelector('.compare-table');
      if(table){
        comparisonScroll=[drawer.scrollTop,table.scrollTop,table.scrollLeft];
        compareReturn=true;
      }
      profile(id);break;
    }
    case 'star':pipeline(id,roleFor(person(id)));break;
    case 'unlist':if(!confirm('Remove this candidate and interview notes from the shortlist?'))break;checkpoint('shortlist removal');for(const r in plan.backups)if(plan.backups[r]===id)delete plan.backups[r];plan.short=plan.short.filter(x=>x.id!==id);finish('Candidate removed');break;
    case 'more':limit+=24;if(page==='Directory')$('#results').innerHTML=results();else render();break;
    case 'clearFilters':startSearch(target,'',searchView);break;
    case 'compare':
      if(compare.includes(id))compare=compare.filter(v=>v!==id);
      else if(compare.length<4){comparedRoles.set(id,roleFor(person(id)));compare.push(id)}else return notice('Compare up to four coaches.');
      compareSelection();break;
    case 'compareNow':{
      const restore=compareReturn&&comparisonScroll;
      compareReturn=false;comparePeople();
      const table=drawer.querySelector('.compare-table');
      if(restore&&table)[drawer.scrollTop,table.scrollTop,table.scrollLeft]=restore;
      break;
    }
    case 'resetCompare':compare=[];drawer.close();compareSelection();break;
    case 'network':openNetwork(id);break;
    case 'backNet':rootId='';openNetwork(trail.pop());break;
    case 'relation':relation=id;networkLimit=12;render();break;
    case 'moreNet':networkLimit+=12;$('#branches').innerHTML=branchList();break;
    case 'around':edit(id,'HC');break;
    case 'recommend':startSearch(target||missing(plan)[0]||'OC',id);break;
    case 'outcome':profileId='';outcomeForm();break;
    case 'forget':state.moves.splice(Number(id),1);save();render();$('main .evidence').closest('details').open=true;break;
    case 'resetFocus':focus='';render();break;
    case 'baseline':peer=-1;render();$('#diff').click();$('#peer').focus();break;
    case 'activate':{const prev=book.active;switchPlan(peer);peer=prev;render();break}
    case 'rename':modal('Rename scenario',`<form id="renameForm">${field('Name',`<input id="planName" maxlength="70" value="${esc(plan.name)}" required>`)}<button class="primary">Rename</button></form>`);break;
    case 'delete':
      if(book.plans.length>1&&confirm('Delete '+plan.name+' from this device?')){
        undoHistory.delete(plan.uid);book.plans.splice(book.active,1);switchPlan(0)
      }break;
    case 'print':window.print();break;
  }
}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-act]');
  closeMenus(b?null:e.target.closest('details.pop'));
  if(!b)return;
  if(drawer.contains(b)&&!['jump','compare','preset','reviewField'].includes(b.dataset.act)&&!allowClose())return;
  handle(b.dataset.act,b.dataset.id,b.dataset.role);
});
document.addEventListener('error',e=>{if(e.target instanceof HTMLImageElement)e.target.remove()},true);
document.addEventListener('input',e=>{
  const {id,value}=e.target;
  if(id.startsWith('review-'))return checkOffer();
  if(id==='rosterQuery'){rosterQuery=value;$('#staffRows').innerHTML=supportRows();return}
  if(id==='query'){filters.q=value;limit=24;$('#results').innerHTML=results()}
  if(id==='staffFind'){teamQuery=value;$('#teamChoices').innerHTML=teamChoices()}
  if(id==='netq'){networkTerm=value;networkLimit=12;$('#branches').innerHTML=branchList()}
  if(id==='memo'){plan.memo=value;$('#printmemo').textContent=value;const approved=!!plan.approved;save();if(approved){$('.signoff').outerHTML=approval();$('#approvalStatus').textContent='Draft'}}
});
document.addEventListener('change',e=>{
  const {id,value,checked,type}=e.target;
  if(id.startsWith('review-'))return checkOffer();
  if(id==='stage'&&value==='Interview'){$('.scorecard').open=true;return}
  if(id==='restore'){restoreFile(e.target.files[0]);e.target.value='';return}
  if(id==='shortRole'){shortRole=value;render();$('#shortRole').focus();return}
  if(id==='comparePair'){comparePair=Number(value);comparePeople();return}
  if(id==='privatePrint'){$('main').classList.toggle('include-private',checked);return}
  if(id==='guideMode'){
    checkpoint();plan.mode=value;save();render();showGuide();$('#guideMode').focus();return;
  }
  if(e.target.matches('[data-stage]')){
    const x=short(e.target.dataset.stage);
    if(x){checkpoint();x.stage=value;save();render();notice(named(x.id)+' · '+value)}
    return;
  }
  if(['day','mode','cycle'].includes(id)){
    if(!value)return render();
    checkpoint();plan.cycle=cycleOf(plan);plan[id]=id==='cycle'?+value:value;
    save();render();return;
  }
  if(id.startsWith('preset-')){
    if(!value)return;
    for(const b of drawer.querySelectorAll('.presets button'))if(b.dataset.id===id.slice(7))b.setAttribute('aria-pressed',String(b.dataset.role===value));
    const k=id.slice(7);
    for(const input of drawer.querySelectorAll('input[name="'+k+'"]'))input.checked=(templates[k][value]||[]).includes(input.value);
    return;
  }
  if(e.target.name==='off'||e.target.name==='def'){
    $('#preset-'+e.target.name).value='';
    for(const b of drawer.querySelectorAll('.presets button'))if(b.dataset.id===e.target.name)b.setAttribute('aria-pressed','false');
  }
  if(id==='team'&&!people){team=value;$('.team-choice').innerHTML=clubPicker(true);$('#team').focus();return}
  if(id==='team')return setTeam(value,page!=='Start'&&state.teams[value]?.plans.length?'Board':'Start');
  if(id==='teamRole'){teamRole=value;updateRosterURL();render();$('#teamRole').focus({preventScroll:true});return}
  if(id==='rosterMode'){setRosterMode(value);$('#rosterMode').focus({preventScroll:true});return}
  if(id==='plan')return switchPlan(+value);
  if(id==='peer'){peer=+value;render();return}
  if(id==='diff'){$('table').classList.toggle('diff',checked);return}
  if(['job','also','third'].includes(id))return previewJob();
  if(id.startsWith('call-')){checkpoint();plan.assign[id.slice(5)]=value;save();render();return}
  if(id.startsWith('filter-'))filters[id.slice(7)]=value;
  else if(id.startsWith('firm-'))firm[id.slice(5)]=type==='checkbox'?checked:id==='firm-years'?+value:value;
  else if(id==='target'){target=value;searchView=value?'rank':'all';if(!value)firm.experience=''}
  else if(id==='netSort')sortNet=value;
  else return;
  limit=24;render();document.getElementById(id)?.focus({preventScroll:true});
});
drawer.addEventListener('submit',e=>{
  e.preventDefault();
  const form=e.target,fd=new FormData(form),id=form.dataset.id;
  switch(form.id){
    case 'brief':
      checkpoint('staffing brief');
      for(const k of ['mission','must','owner'])plan[k]=$('#'+k).value.trim();
      plan.budget=$('#budget').value===''?null:+$('#budget').value;
      finish('Staffing brief saved');break;
    case 'coverage':saveCoverage();break;
    case 'manager':{
      const x=staffRow(id),manager=$('#managerId').value;
      const updated={...x,manager:manager==='auto'?undefined:manager,decision:$('#decision').value,cost:$('#cost').value===''?null:+$('#cost').value,why:$('#why').value.trim()};
      if(cycleIn(plan.staff.map(row=>({id:row.id,manager:ownerFor(row===x?updated:row)})))){
        const field=$('#managerId');field.setCustomValidity('Choose another supervisor to avoid a reporting loop.');field.reportValidity();field.oninput=()=>field.setCustomValidity('');return;
      }
      checkpoint('staff decision');Object.assign(x,updated);finish('Staff decision saved');
      if(e.submitter?.value==='edit'||['Promote','Reassign'].includes(x.decision))edit(id);
      break;
    }
    case 'schemeForm':
      checkpoint('scheme changes');plan.deferScheme=false;plan.off=fd.getAll('off');plan.def=fd.getAll('def');
      plan.principles=$('#principles').value;
      plan.callPlan={off:$('#caller-off').value,def:$('#caller-def').value};finish('Updated team philosophy');break;
    case 'outcomeForm':{
      const id=$('#movePerson').value,y=+$('#moveYear').value;
      if(!people.has(id)){
        $('#movePerson').setCustomValidity('Choose a coach from the directory.');
        $('#movePerson').reportValidity();$('#movePerson').oninput=()=>$('#movePerson').setCustomValidity('');return;
      }
      const move={id,y,prior:$('#prior').value,r:$('#moveRole').value,from:$('#moveFrom').value.trim(),to:$('#moveTeam').value,url:$('#moveURL').value};
      state.moves=[move,...state.moves.filter(x=>x.id!==id||x.y!==y)];
      target=move.r;firm.cycle=true;finish('Recalculated hiring patterns');break;
    }
    case 'evaluation':
      state.evaluations[profileId]={tags:fd.getAll('traits'),caller:$('#caller').value,notes:[0,1,2,3].map(i=>fd.get('note'+i))};
      finish('Scouting report saved');break;
    case 'candidate':{
      checkpoint();
      const entry=short(id)||{id,snapshot:snap(person(id))};
      if(!short(id))plan.short.push(entry);
      Object.assign(entry,{grades:interviewTopics.map((_,i)=>$('#grade'+i).value),interviewNotes:fd.get('interviewNotes'),role:$('#position').value,stage:$('#stage').value,priority:$('#priority').value,next:fd.get('next')});
      if(e.submitter?.value==='review'){
        save();render();handle('review',id,entry.role);
      }else finish('Shortlist updated');
      break;
    }
    case 'jobForm':{
      const jobs=selectedJobs(),c=person(id);
      const {blocked,drafts}=checkOffer();
      const reviewOnly=e.submitter?.value==='review';
      if(blocked&&!reviewOnly)return;
      checkpoint(reviewOnly?'review':'assignment');plan.cycle=cycleOf(plan);storeReviews(c,drafts);
      if(reviewOnly){
        if(!staffRow(id)&&!short(id))plan.short.push({id,snapshot:snap(c),role:jobs[0],stage:'Watching',priority:'Watch list',next:''});
        finish('Review saved');
        if(page==='Staffs'){notice('Review saved · staff unchanged');break}
        if(!staffRow(id)&&short(id)?.role===jobs[0]){shortRole=jobs[0];filters.stage='';go('Shortlist')}
        else go('Hiring');
        notice('Review saved · staff unchanged');break;
      }
      assignCoach(c,jobs,$('#keepDuties')?.value==='clear');
      break;
    }
    case 'renameForm':
    case 'planForm':{
      const name=$('#planName').value.trim();
      if(!name||book.plans.some(p=>p.name.toLowerCase()===name.toLowerCase()&&(form.id==='planForm'||p!==plan))){
        $('#planName').setCustomValidity('Enter a unique name.');$('#planName').reportValidity();
        $('#planName').oninput=()=>$('#planName').setCustomValidity('');return;
      }
      if(form.id==='renameForm'){checkpoint('rename');plan.renamed=true;plan.name=name;finish('Renamed scenario');break}
      const p={...copy(plan),name,renamed:true,uid:uid()};delete p.approved;
      const prev=book.active;
      book.plans.push(p);switchPlan(book.plans.length-1);peer=prev;go('Board');notice('Created '+name);break;
    }
  }
});
async function get(path){
  const res=await fetch(path,{cache:'no-cache'});if(!res.ok)throw Error(path);return res.json();
}
async function init(){
  if(!params.has('view')){
    app.innerHTML=`<main class="wrap" data-page="Start"><h1>Build your coaching staff</h1><div class="team-choice">${clubPicker(true)}</div><p role="status">Loading coaching staffs…</p></main>`;
  }
  const [roster,historyData,sources]=await Promise.all([get('coaching-staffs.json'),get('coaching-history.json').catch(()=>({careers:{}})),get('coach-sources.json').catch(()=>({}))]);
  data=roster;hist=historyData;
  CoachPortraits.configure(data);
  data.roles=CoachHistory.roles(data.roles);
  roles=Object.fromEntries(data.roles.map(r=>[r.k,r]));
  roleList=data.roles.map(r=>[r.k,r.n]);
  ({people,year,edges}=directory(data,hist,sources));
  for(const c of people.values()){
    c.prior=c.history.map(s=>job(s[3],c.record.evidence.filter(x=>x[2]<=s[2])));
    c.rooms=roomEvidence(c);
    c.search+=' '+norm(c.history.map(([t])=>teamName(t)).join(' '));
  }
  events=transitions(people,year);
  const view=params.get('view');
  setTeam(team,pages.includes(view)?view:'Start');

}
init().catch(err=>{console.error(err);app.innerHTML='<p>Unable to open the coaching workspace. <a href="">Try again</a></p>'});

