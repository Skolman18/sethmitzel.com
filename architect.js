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
const state=read(key)||{teams:{},evaluations:{}};
state.moves??=[];
const params=new URLSearchParams(location.search);
let team=[params.get('team')?.toUpperCase(),state.team,read('csb:team'),'MIN'].find(x=>TEAMS.some(t=>t[0]===x));
let data,hist,people,year,edges,events,roles,roleList,book,plan,lastSave=true,timer,undo;
let page='Board',unit='all',focus='',trail=[],relation='All',compare=[],peer=0,target='HC',limit=24;
let filters={q:'',src:'',unit:'',experience:'',tag:'',stage:'',sort:'Name'};
let firm={source:'',experience:'',side:'',connections:true,scheme:true,cycle:true,years:5,showCurrent:false,caller:false};
let staffTeam='',profileId='',rootId='',networkTerm='',networkLimit=12,sortNet='Shared seasons';
const stages=['Watching','Contact','Interview','Finalist','Offer','Passed'];
const pages=['Start','Board','Staffs','Directory','Network','Search firm','Shortlist','Hiring','Philosophy','Scenarios','Report'];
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
  const p={name,cycle:year,staff:[],short:[],assign:{},off:[],def:[],memo:'',created:new Date().toLocaleDateString(),asof:data.asof};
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
function save(){
  state.team=team;
  try{localStorage.setItem(key,JSON.stringify(state));lastSave=true}
  catch{lastSave=false}
  const s=$('#saved');if(s){s.textContent=saveText();s.parentElement.classList.toggle('unsaved',!lastSave)}
}
const saveText=()=>lastSave?'Saved locally':'Storage unavailable · edits unsaved';
function checkpoint(){undo=copy(book)}
function setTeam(t,view='Start'){
  team=t;book=state.teams[t]||{active:0,plans:[]};
  if(view!=='Start'&&!book.plans.length){
    book.plans.push(newPlan('Current staff'));state.teams[t]=book;
  }
  // Only reconcile imported titles. Explicit user assignments have no original title.
  for(const p of book.plans)for(const row of p.staff){
    const coach=people.get(row.id);
    if(row.original&&coach?.game&&row.original===coach.t)row.jobs=duties(coach);
  }
  plan=book.plans[book.active]; peer=book.active===0?1:0;
  undo=null;focus='';compare=[];unit='all';trail=[];rootId='';
  $('#quick').href='coaching-staff-builder.html?team='+team;
  $('#mobileQuick').href=$('#quick').href;
  staffTeam='';rosterQuery='';rosterSort='role';
  if(view!=='Start')save();
  history.replaceState({team,view},'',viewURL(view));go(view,false);
}
function viewURL(view){return '?team='+team+(view==='Start'?'':'&view='+encodeURIComponent(view))}
function go(next,push=true){
  if(push&&next!==page)history.pushState({team,view:next},'',viewURL(next));
  if(page!==next)$('#notice').textContent='';
  drawer.close();page=next;limit=24;render();window.scrollTo(0,0);
}
window.addEventListener('popstate',e=>{
  const entry=e.state;
  if(!entry||!pages.includes(entry.view)||!book)return;
  if(entry.team!==team)return setTeam(entry.team,entry.view);
  go(entry.view,false);
});
function notice(msg){
  const el=$('#notice');el.textContent=msg;clearTimeout(timer);timer=setTimeout(()=>el.textContent='',3500);
}
function modal(name,body){
  drawer.innerHTML=`<div class="row modalhead">${returnToPicker?btn('backPicker','← Results','','link'):''}<h2 id="dialogtitle">${esc(name)}</h2>${btn('close','Close ×')}</div>${body}`;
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
const sectionNames={Board:'Staff Board',Directory:'Coaches',Shortlist:'Shortlist','Search firm':'Search Firm',Scenarios:'Scenarios',Staffs:'Team Staffs',Network:'Coaching Network',Hiring:'Hiring & Availability',Philosophy:'Scheme & Philosophy',Report:'Staff Report'};
const secondary={Staffs:'team',Network:'network',Hiring:'adjust',Philosophy:'plays',Report:'clipboard'};
const expanded={};
function disclosure(id,label,count=''){
  return `<button class="disclosure" data-act="expand" data-id="${id}" aria-controls="${id}" aria-expanded="${!!expanded[id]}">${icon(id==='overview'?'plays':'adjust',16)}${label}${count?`<span class="counter">${count}</span>`:''}${icon('down',16)}</button>`;
}
let adding=false;
let rosterQuery='',rosterSort='role',chooserRole='',chooserQuery='',returnToPicker=false;
const iconButton=(act,id,mark,label)=>`<button class="iconbtn" data-act="${act}" data-id="${esc(id)}" title="${esc(label)}" aria-label="${esc(label)}">${icon(mark)}</button>`;
function clubPicker(start=false){
  const [,city,mascot]=TEAMS.find(t=>t[0]===team);
  const code=({LA:'lar',WAS:'wsh'})[team]||team.toLowerCase();
  const div=Object.entries(division).find(([,v])=>v.split(' ').includes(team))[0];
  return `<div class="club"><div class="logo">${team}<img alt="" src="https://a.espncdn.com/i/teamlogos/nfl/500/${code}.png"></div>
    <label class="switcher"><span>${start?'Choose team':div}</span><b>${city} ${mascot} ${icon('down',20)}</b>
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
  const saved=book.plans.map((p,i)=>({p,i})).sort((a,b)=>Number(b.i===book.active)-Number(a.i===book.active));
  const quick=read('csb:staff:'+team);
  return `<h1>Build your coaching staff</h1>
    <div class="team-choice">${clubPicker(true)}</div>
    <div class="starting-options">
      ${option('current',previews||icon('team',68),'Start with current staff',`Keep or replace any of the ${count} coaches on the current roster.`)}
      ${option('blank',org,'Start with empty staff','Hire your head coach and build the staff one position at a time.')}
    </div>
    ${saved.length?`<section class="saved-staffs"><h2>Continue a saved staff</h2>
      ${saved.map(({p,i})=>`<button data-act="resume" data-id="${i}">${icon('clipboard',19)}<span><b>${esc(p.name)}</b><small>${p.staff.length} ${p.staff.length===1?'coach':'coaches'}${pick(p,'HC')?' · HC '+esc(named(pick(p,'HC').id)):''}</small></span>Continue ${icon('right',16)}</button>`).join('')}
    </section>`:''}
    <div class="start-note">${icon('saved',17)}${lastSave?'Staffs save automatically in this browser.':'Storage unavailable. Changes are temporary.'}</div>
    ${quick?btn('importQuick','Import from Quick Build '+icon('right',16),'','link'):''}`;
}
function openStaff(index){
  undo=null;target='HC';
  state.teams[team]=book;
  switchPlan(index,true);
}
function startStaff(kind){
  const base=kind==='current'?'Current staff':kind==='quick'?'Quick Build':'Custom staff';
  let fresh;
  try{fresh=newPlan(base,kind)}catch(err){notice(err.message);return}
  // Reopen an untouched starting roster without making duplicate scenarios.
  const same=p=>JSON.stringify({...p,created:null,name:null});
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
      ${['Board','Directory','Shortlist'].map(p=>link(p)).join('')}
      ${link('Search firm','broad')+link('Scenarios','broad')}
      <details class="pop more"><summary class="${secondary[page]?'active':''}">More ${icon('down',15)}</summary>
        <div class="menu">${link('Search firm','narrow')+link('Scenarios','narrow')+Object.keys(secondary).map(p=>link(p)).join('')}</div>
      </details>
      ${btn('go',icon('adjust',16)+modeOf(plan)+' hiring','Hiring','modebadge')}
    </nav></div>`;
}
const screen={Start:startScreen,Board:board,Staffs:staffsPage,Directory:directoryPage,Network:network,'Search firm':firmPage,Shortlist:shortlist,Hiring:hiring,Philosophy:philosophy,Scenarios:scenarios,Report:report};
function render(){
  const shell=workspace();
  if(!app.querySelector('main')){
    app.innerHTML=`<div id="workspace"></div><main class="wrap"></main><div id="tray"></div><footer class="wrap">Roster updated ${esc(data.asof)} · ${people.size.toLocaleString()} coaches · ${hist.built?'Career index '+esc(hist.built):'History unavailable'}<br>Scenarios and notes are saved in this browser. Hiring decisions are hypothetical.</footer>`;
  }
  $('#lookup').disabled=$('#lookup').hidden=page==='Start';
  if($('#workspace').source!==shell){
    $('#workspace').innerHTML=shell;$('#workspace').source=shell;
  }
  const main=$('main');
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
function missing(p){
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
    const role=roles[0],listed=plan.short.filter(x=>roles.includes(x.role)&&x.stage!=='Passed'&&!staffRow(x.id));
    if(listed.length)return {label,tip:'Check availability, record interviews and choose who gets an offer.',action:'openList',text:'Review shortlist'};
    return {label,tip,action:'search',id:role,text:'Rank candidates'};
  };
  return [
    hc?{label:'Head coach',tip:named(hc.id),action:'profile',id:hc.id,text:'Profile',done:true}
      :search(['HC'],'Hire a head coach','Rank candidates, then shortlist your favorites for interviews.'),
    {label:'Set the offensive and defensive schemes',tip:'Use your priorities to rank coaches by fit.',action:'scheme',text:'Set schemes',done:!!(plan.off.length&&plan.def.length)},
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
  const next=hiringSteps().find(s=>!s.done);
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
    <div class="actions">${undo?btn('undo',icon('undo')+' Undo','','link'):''}
    ${btn('go',icon('compare',16)+' Compare<span> scenarios</span>','Scenarios','compare-plans')}
    ${btn('add',icon('plus',18)+' Add Coach','','primary')}</div></div>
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
        <div class="summary">${[[rows.length,'Coaches'],[returning,'Retained'],[gaps.length,'Open roles']].map(([n,l])=>`<div><strong>${n}</strong><small>${l}</small></div>`).join('')}</div>
        <div class="row coverage"><b>Core positions</b><span>${core.length-gaps.length} of ${core.length} filled</span></div>
        <div class="meter" aria-hidden="true">${core.map((r,i)=>`<i class="${i>=core.length-gaps.length?'gap':''}"></i>`).join('')}</div>
        <div class="open-list">${gaps.map(r=>btn('fill',icon('plus',16)+' '+esc(title(r)),r,'link')).join('')}</div>
      </article>
      <article class="duties"><div class="row"><h2>Play Calling &amp; Duties</h2>${Object.keys(callerDefaults()).length?btn('defaults','Auto-fill','','link'):''}</div>
        <div id="responsibilities">${responsibilityFields()}</div>
        ${btn('go','Scheme & philosophy '+icon('right',15),'Philosophy','side-link')}
      </article>
      <article class="board-tools"><h2>Staff Tools</h2>
        ${[['Search firm','search','Find candidates by role'],['Network','network','Coaching network'],['Hiring','adjust','Hiring & availability'],['Report','clipboard','Staff report']].map(([p,i,n])=>btn('go',icon(i)+n+icon('right',15),p,'side-link')).join('')}
      </article>
      ${queued.length?`<article><div class="row"><h2>Next in Line</h2>${btn('go','Shortlist','Shortlist','link')}</div>${queued.slice(0,4).map(x=>identity(person(x.id)||x.snapshot,title(x.role))).join('')}</article>`:''}
    </aside></div>`;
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
function schemeForm(){
  modal('Coaching philosophy',`<form id="schemeForm"><p>Choose a starting point or combine individual concepts. Each side of the ball has its own priorities. Caller preferences guide hiring without replacing assignments.</p>
  ${['off','def'].map(k=>`<section class="philosophy"><h2>${units[k]}</h2>
  <div class="reviewGrid">${field('Starting point',select('preset-'+k,[['','Custom'],...allOptions(Object.keys(templates[k])),['clear','Clear priorities']],''))}
  ${field('Preferred play caller',select('caller-'+k,[['','Open'],['HC','Head coach'],[playJobs[k],title(playJobs[k])]],plan.callPlan?.[k]||''))}</div>
  ${philosophyFields(k,plan[k],k)}</section>`).join('')}
  ${field('Staff philosophy & teaching priorities',`<textarea id="principles" rows="3" maxlength="2000" placeholder="How should this staff teach, develop players and adapt to the roster?">${esc(plan.principles)}</textarea>`)}
  <button class="primary">Save philosophy</button></form>`);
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

function edit(id='',r=''){
  const c=person(id),x=staffRow(id);
  if(!c)return notice('This candidate is no longer in the directory.');
  const jobs=r?[r]:x?.jobs||duties(c);
  modal(x?'Edit assignment':'Propose hire',`<form id="jobForm" data-id="${esc(id)}"><div class="bio">${avatar(c)}<div><h2>${esc(c.n)}</h2><p>${esc(teamName(c.team)+' · '+c.t)}</p></div></div>
  ${field('Primary position',roleSelect('job',jobs[0]))}
  <div class="title-grid">${field('Second title',roleSelect('also',jobs[1]||'',true))}
  ${field('Additional responsibility',roleSelect('third',jobs[2]||'',true))}</div>
  ${c.game?'<small>'+esc(CoachHistory.describe(c))+'</small>':''}<div id="consequence"></div>
  ${!x?'<p class="process-tip">Save a review to track permission and interviews before committing. Confirm hire adds this coach to your staff.</p>':''}
  <small>${modeOf(plan)} · ${plan.day||today()} · ${modes[modeOf(plan)]}</small>
  <div id="checks"></div>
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
  $('#consequence').innerHTML='<p>'+esc(approach(coach,jobs[0]).label)+'</p>'+replaced.map(x=>`<p class="alert">Replaces ${esc(named(x.id))} and clears their assignments.</p>`).join('')+
   (prev?.jobs.some(r=>!jobs.includes(r))?'<p>Leaving '+prev.jobs.filter(r=>!jobs.includes(r)).map(title).join(', ')+'. Review duties after changing roles.</p>':'');
}
function selectedJobs(){return [...new Set(['#job','#also','#third'].map(k=>$(k).value).filter(Boolean))]}
function remove(id){
  plan.staff=plan.staff.filter(x=>x.id!==id);
  for(const [k,v] of Object.entries(plan.assign))if(v===id)delete plan.assign[k];
}
function finish(msg){drawer.close();save();render();notice(lastSave?msg:'Storage unavailable. Changes are temporary.')}


// Research, scouting and candidate pipeline
const short=id=>plan.short.find(x=>x.id===id);
const match=(c,p=plan)=>tags(c).filter(t=>p.off.includes(t)||p.def.includes(t));
const fit=c=>approach(c).label;
// Availability belongs to one role, current employer, season and scenario.
function statusBadge(a){
  return pill(statuses[a.status],a.status);
}
function roleFor(c){
  if(drawer.open&&returnToPicker)return chooserRole||staffRow(c.id)?.jobs[0]||c.r;
  return page==='Search firm'?target:short(c.id)?.role||staffRow(c.id)?.jobs[0]||c.r;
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
  return heading('Hiring / '+plan.name,'Availability & calendar',btn('go','Find candidates','Search firm','primary'))+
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
    <div class="reviewGrid">
    ${pick('Contract / release','contract',{'':'Unknown',clear:'Clear or released',buyout:'Buyout unresolved',blocked:'Contract blocks move'})}
    ${pick('Permission','permission',{'':'Unknown',pending:'Requested',granted:'Granted',exempt:'Not required',denied:'Denied'})}
    ${pick('Interest','interest',{'':'Unknown',interested:'Interested',unlikely:'Unlikely',declined:'Declined'})}
    ${pick('Required interviews','interviews',{'':'Not checked',pending:'Outstanding',complete:'Completed',exempt:'Not applicable'})}
    ${date('Earliest hire','start')}${date('Last day to hire','end')}${date('Interview','interview')}
    ${field('Policy source or memo',`<input maxlength="250" id="review-${i}-source" value="${esc(v.source)}">`)}</div>
    <div class="checks">${check('No date restrictions apply','noWindow')}${check('Reviewed season policy, postseason timing and applicable interview requirements','rules')}</div>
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
    <p>${esc(a.reasons.slice(0,2).join(' · ')||a.reason)}</p>
    ${a.reasons.length>2?`<details class="pending"><summary>${a.reasons.length-2} more items to verify</summary><ul>${a.reasons.slice(2).map(t=>`<li>${esc(t)}</li>`).join('')}</ul></details>`:''}`;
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
  const listed=short(c.id),on=staffRow(c.id);
  return `<div class="actions">${btn('star',listed?'★ Listed':'☆ Shortlist',c.id,listed?'gold':'')}${btn('compare',compare.includes(c.id)?'✓ Selected':'Compare',c.id,compare.includes(c.id)?'chosen':'')}${btn(r&&!on?'offer':'edit',on?'Edit':r?'Hire as '+r:'Hire',c.id,'primary')}</div>`;
}
const allOptions=arr=>arr.map(x=>[x,x]);
// ---------- Staffs: any NFL or college team's whole current staff ----------
function staffTeams(){
  const nfl=TEAMS.map(([a,c,n])=>['NFL:'+a,c+' '+n,'NFL']);
  const cfb=data.cfb.map(t=>[t.t,t.t,t.c]);
  return [...nfl,...cfb];
}
function staffsPage(){
  if(!staffTeam)staffTeam='NFL:'+team;
  const all=staffTeams(),cur=all.find(t=>t[0]===staffTeam)||all[0];
  const confs=[...new Set(all.map(t=>t[2]))];
  const picker=`<select id="staffTeam">${confs.map(cf=>`<optgroup label="${esc(cf==='NFL'?'NFL':cf)}">${all.filter(t=>t[2]===cf).map(([v,l])=>opt(v,l,staffTeam)).join('')}</optgroup>`).join('')}</select>`;
  const finder=`<input type="search" id="staffFind" list="staffList" placeholder="Type a team: Wake Forest, Packers, Montana…" autocomplete="off"><datalist id="staffList">${all.map(t=>`<option value="${esc(t[1])}">`).join('')}</datalist>`;
  const rows=[...people.values()].filter(c=>c.team===staffTeam&&c.src!=='Former');
  const order=Object.fromEntries(roleList.map(([k],i)=>[k,i]));
  const rank=c=>c.r==='HC'?-3:c.r==='OC'?-2:c.r==='DC'?-2:c.r==='STC'?-2:(order[c.r]??999);
  const sections=[['top','Head coach'],['off','Offense'],['def','Defense'],['st','Special teams'],['staff','Support staff']];
  const body=sections.map(([g,label])=>{
    const list=rows.filter(c=>(unitOf(c.r)==='top'?'top':unitOf(c.r))===g).sort((a,b)=>rank(a)-rank(b)||a.n.localeCompare(b.n));
    return list.length?`<h3 class="staffs-unit">${label} <small>${list.length}</small></h3>`+list.map(c=>`<div class="line">${identity(c,c.t)}${pill(c.years?c.years+' NFL yrs':'—')}${tools(c)}</div>`).join(''):'';
  }).join('');
  const isNfl=staffTeam.startsWith('NFL:');
  return heading('Research / Current staffs',cur[1],isNfl&&staffTeam!=='NFL:'+team?btn('staffMine','Back to '+team):'')+
  `<article><div class="filters">${field('Find a team',finder)}${field('Or pick from the list',picker)}</div></article>
  <div class="panel"><div class="row"><h2>${rows.length} coaches</h2><small>${esc(cur[2]==='NFL'?'NFL':cur[2])} · roster ${esc(data.asof)}</small></div>${body||empty('No staff listed for this team yet.')}</div>`;
}
function setStaffTeam(v){staffTeam=v;limit=24;render();window.scrollTo(0,0)}

function directoryPage(){
  const count=[filters.src,filters.unit,filters.experience,filters.tag,filters.sort!=='Name'].filter(Boolean).length;
  return heading('Coach search','Coach Directory',btn('compareNow','Compare ('+compare.length+')'))+
  `<article><div class="filters">${field('Name, title, organization or career stop',`<input type="search" id="query" value="${esc(filters.q)}" placeholder="Search coaches…">`)}
  ${disclosure('directoryFilters','Filters',count)}<div class="extra-fields" id="directoryFilters">
  ${field('Source',select('filter-src',[['','All sources'],...allOptions(['NFL','College','Former'])],filters.src))}
  ${field('Unit',select('filter-unit',Object.entries({'':'All units',top:'Head coach',...units}),filters.unit))}
  ${field('NFL seasons',select('filter-experience',[['','Any'],['1','1+'],['5','5+'],['10','10+']],filters.experience))}
  ${field('Scheme tag',select('filter-tag',[['','Any tag'],...allOptions([...schemes.off,...schemes.def])],filters.tag))}
  ${field('Sort by',select('filter-sort',allOptions(['Name','NFL seasons','Scheme matches']),filters.sort))}
  ${btn('clearFilters','Reset')}</div></div></article><div class="panel" id="results">${results()}</div>`;
}
function results(){
  const words=norm(filters.q.trim()).split(/\s+/);
  const rows=[...people.values()].filter(c=>words.every(w=>c.search.includes(w))&&(!filters.src||c.src===filters.src)&&(!filters.unit||duties(c).some(r=>unitOf(r)===filters.unit))&&(!filters.experience||c.years>=Number(filters.experience))&&(!filters.tag||tags(c).includes(filters.tag)));
  rows.sort((a,b)=>(filters.sort==='NFL seasons'?b.years-a.years:filters.sort==='Scheme matches'?match(b).length-match(a).length:0)||a.n.localeCompare(b.n));
  return `<div class="row"><h2>${rows.length.toLocaleString()} coaches</h2><small>Recorded NFL seasons</small></div>`+
  rows.slice(0,limit).map(c=>`<div class="line">${identity(c)}${statusBadge(assess(c,roleFor(c),team,plan))}${pill(c.years?c.years+' yrs':'—')}${tools(c)}</div>`).join('')+
  (rows.length>limit?btn('more','Show 24 more','','wide'):'')+(!rows.length?empty('No matches. Try a broader search.'):'');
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
  ${tools(c,!returnToPicker&&page==='Search firm'?target:null)}${accessLine(c,roleFor(c))}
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
  ${field('Target role',roleSelect('position',x?.role||r||c.r))}
  ${field('Stage',select('stage',allOptions(stages),x?.stage||stages[0]))}
  ${field('Priority',select('priority',allOptions(['First choice','Alternative','Watch list']),x?.priority||'Watch list'))}
  ${interviewCard(x)}
  ${field('Next step',`<textarea name="next">${esc(x?.next)}</textarea>`)}
  <div class="actions"><button class="primary">Save candidate</button><button value="review">Save & review hire</button>${x?`<button type="button" data-act="unlist" data-id="${esc(id)}">Remove</button>`:''}</div></form>`);
}
function shortlist(){
  const order=['First choice','Alternative','Watch list'];
  return heading('Hiring pipeline / '+plan.name,'Shortlist',btn('go','Find coaches','Directory')+btn('compareNow','Compare ('+compare.length+')','','primary'))+
  `<div class="panel"><p class="process-tip">Move candidates from contact to interview and offer. Use Review &amp; hire to record permission, interview dates and a hiring decision.</p>${field('Stage',select('filter-stage',[['','All stages'],...allOptions(stages)],filters.stage))}
  ${plan.short.slice().filter(x=>!filters.stage||x.stage===filters.stage).sort((a,b)=>a.role.localeCompare(b.role)||order.indexOf(a.priority)-order.indexOf(b.priority)).map(x=>{
    const c=person(x.id)||x.snapshot;
    const hired=staffRow(x.id)?.jobs.includes(x.role),review=reviewOf(c,x.role,plan);
    return `<div class="candidate"><div class="line">${identity(c)}${pill(title(x.role))}${pill(x.priority,'green')}
    <div class="actions">${btn('star','Interview notes',x.id)}${btn('compare',compare.includes(x.id)?'✓ Selected':'Compare',x.id,compare.includes(x.id)?'chosen':'')}
    <button class="primary" data-act="review" data-id="${esc(x.id)}" data-role="${esc(x.role)}">${hired?'Review assignment':'Review &amp; hire'}</button></div></div>
    <div class="actions stages">${hired?pill('Hired','green'):`<select aria-label="Hiring stage for ${esc(c.n)}" data-stage="${esc(x.id)}">${choices(allOptions(stages),x.stage)}</select>`}
    ${statusBadge(assess(c,x.role,team,plan))}${review.interview?pill('Interview · '+review.interview):''}</div>
    ${x.next?`<p>${esc(x.next)}</p>`:''}</div>`;
  }).join('')||empty('No candidates here. Open the directory or search firm to shortlist a coach.')}</div>`;
}
function comparePeople(){
  if(compare.length<2)return notice('Select two to four candidates using Compare.');
  const list=compare.map(person);
  modal('Candidate comparison',`<div class="scroll"><table><thead><tr><th>Candidate</th>${list.map(c=>`<th>${btn('profile',esc(c.n),c.id,'link')}</th>`).join('')}</tr></thead><tbody>
  ${[['Current job',c=>teamName(c.team)+' · '+c.t],['NFL seasons',c=>c.years||'Unknown'],['Staff links',c=>{const links=edges(c.id);return plan.staff.filter(x=>links.has(x.id)).length}],['Scheme tags',c=>tags(c).join(', ')],['Fit',fit],['Calling',c=>known(c).caller],['Access',c=>feasibility(c,roleFor(c))],...interviewTopics.map(([topic],i)=>[topic,c=>short(c.id)?.grades?.[i]?short(c.id).grades[i]+' / 5':'Unrated']),['Interview notes',c=>short(c.id)?.interviewNotes],['Strengths',c=>known(c).notes?.[0]],['Concerns',c=>known(c).notes?.[1]]].map(([label,fn])=>`<tr><th>${label}</th>${list.map(c=>`<td>${esc(fn(c)??'Unknown')||'Unknown'}</td>`).join('')}</tr>`).join('')}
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
    const prior=c.history.map(s=>job(s[3],c.record.evidence.filter(x=>x[2]<=s[2])));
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
    const status=assess(c,target,team,plan);
    if(firm.availability==='propose'&&status.stop||firm.availability==='ready'&&status.status!=='ready')continue;
    if(status.mode!=='Sandbox'&&status.stop)add(-32,'Hiring hold');
    if(status.mode!=='Sandbox'&&status.status==='ready')add(8,'Cleared');
    if(score>0||status.stop)results.push({c,score,why});
  }
  results.sort((a,b)=>b.score-a.score||a.c.n.localeCompare(b.c.n));
  return {results,cycle,anchors};
}
function outcomeList(){
  return state.moves.map((e,i)=>`<p>${e.y} · ${esc(named(e.id))} · ${e.prior} → ${esc(teamName(e.to))} ${e.r} · <a href="${esc(e.url)}" target="_blank" rel="noopener">Source</a> ${btn('forget','Remove',i,'link')}</p>`).join('');
}
function firmPage(){
  const {results,cycle,anchors}=recommendations();
  const count=[firm.side,firm.experience,firm.source,firm.availability,firm.years!==5,!firm.scheme,!firm.connections,!firm.cycle,firm.showCurrent,firm.caller].filter(Boolean).length;
  const check=(k,label)=>`<label><input type="checkbox" id="firm-${k}" ${firm[k]?'checked':''}>${label}</label>`;
  return heading('Search firm / '+plan.name,title(target)+' search',btn('outcome','Log actual hire')+btn('scheme','Team philosophy')+btn('compareNow','Compare ('+compare.length+')'))+
  `<article><div class="row process-tip"><span>Check each profile, compare candidates and shortlist your picks for interviews.</span>${btn('openList','Shortlist ('+plan.short.length+') '+icon('right',14),'','link')}</div>
  <div class="filters">${field('Position',roleSelect('target',target))}
  ${disclosure('firmFilters','Search options',count)}<div class="extra-fields" id="firmFilters">
  ${field('Background',select('firm-side',Object.entries({'':'Any background',off:'Offense',def:'Defense',st:'Special teams'}),firm.side))}
  ${field('Experience',select('firm-experience',[['','All experience'],['prior','Held this role'],['first','No recorded prior role']],firm.experience))}
  ${field('Source',select('firm-source',[['','All levels'],...allOptions(['NFL','College','Former'])],firm.source))}
  ${field('Availability',select('firm-availability',[['','All candidates'],['propose','Can propose'],['ready','Cleared only']],firm.availability||''))}
  ${field('Hiring cycles',select('firm-years',[['3','3 seasons'],['5','5 seasons'],['10','10 seasons']],String(firm.years)))}</div></div>
  <div class="checks">${check('connections','Staff links')}${check('scheme','Scheme fit')}${check('cycle','Hiring patterns')}${check('showCurrent','Include staff')}${check('caller','Scouted play callers only')}</div>
  ${firm.scheme?`<small>Team priorities · ${esc([...plan.off,...plan.def].join(' · ')||'Choose a team philosophy to rank scheme fit')}</small>`:''}
  ${firm.connections?`<p>Connections · ${esc(anchors.map(named).join(', ')||'Assign a head coach or coordinator first.')} ${focus?btn('resetFocus','Use staff instead','','link'):''}</p>`:''}
  <details><summary>Ranking method & hiring evidence · ${cycle.sample.length} transitions</summary>
  <p>Each search recalculates from the career index and team rosters. We count consecutive-season NFL destinations with a change in job or team, excluding gaps, interim titles and ambiguous records. Coverage is incomplete. Moves inferred from rosters are supplemented by the sourced hires you enter below. Your hypothetical staff decisions never train this model.</p><h3>Recorded hires on this device · ${state.moves.length}</h3>${outcomeList()}
  <p>Up to 32 points for role fit, 12 for NFL tenure, 24 for overlap, 18 for role-specific scheme matches, 6 for scouted play calling in your preferred role and 16 for paths seen in recent cycles. Outside Sandbox, hiring holds subtract 32 points and cleared reviews add 8. The hiring adjustment uses 16 × matching prior titles / (most frequent count + 4), rounded. Rank points are not probabilities.</p>
  <div class="actions">${[...cycle.count].sort((a,b)=>b[1]-a[1]).map(([r,n])=>pill(r+' → '+target+' · '+n)).join('')||'Insufficient evidence. No hiring adjustment.'}</div>
  <div class="evidence">${cycle.sample.map(e=>`<p>${e.y} · ${esc(named(e.id))} · ${esc(teamName(e.from))} ${e.prior} → ${esc(teamName(e.to))} ${target}</p>`).join('')}</div></details></article>
  <div class="panel"><div class="row"><h2>Ranked candidates</h2>${pill(results.length+' matches')}</div>
  ${results.slice(0,limit).map(({c,score,why},i)=>`<div class="candidate"><div class="line"><b class="rank">${i+1}</b>${identity(c)}${pill(score+' pts','green')}${tools(c,target)}</div>
  <div class="actions">${why.map(([n,s])=>pill((n>0?'+':'')+n+' '+s)).join('')}</div>
  ${accessLine(c,target)}<small>${esc(fit(c))}</small></div>`).join('')||empty('No candidates match this brief. Relax a filter or update scouting reports.')}
  ${results.length>limit?btn('more','More candidates','','wide'):''}</div>`;
}

// Scenarios and printable review
function duplicateForm(){
  modal('Duplicate staff',`<form id="planForm">${field('Scenario name','<input id="planName" required maxlength="70" placeholder="e.g. Internal promotions">')}
  <p>Make a separate copy of ${esc(plan.name)}, including your shortlist and hiring reviews.</p>
  <button class="primary">Duplicate staff</button></form>`);
  $('#planName').focus();
}
function scenarios(){
  const other=book.plans[peer];
  const list=book.plans.map((p,i)=>[String(i),p.name]).filter(([i])=>+i!==book.active);
  const start=heading('Scenario planning','Compare staffs',btn('rename','Rename')+(list.length?btn('newCopy','Duplicate','','primary'):'')+(list.length?btn('delete','Delete active','','danger'):''));
  if(!other)return start+`<article class="plan-start"><h2>${esc(plan.name)}</h2><p>${plan.staff.length} coaches · ${missing(plan).length} open core roles</p><p>Duplicate this staff to test a change, or start with a blank staff. Your original stays intact.</p><div class="actions">${btn('newCopy','Duplicate staff','','primary')}${btn('blank','Start empty')}</div></article>`;
  const ids=(p,r)=>lineup(p).filter(x=>x.jobs.includes(r)).map(x=>x.c.n).sort().join(', ');
  const rows=[['Philosophy',p=>p.principles||''],['Preferred offensive caller',p=>playLabel(p,'off')],['Preferred defensive caller',p=>playLabel(p,'def')],['Hiring mode',modeOf],['Planning date',p=>p.day||today()],['Headcount',p=>p.staff.length],['Core roles open',p=>missing(p).join(', ')||'None'],...['off','def'].map(k=>[units[k]+' scheme',p=>p[k].join(', ')]),
  ...Object.entries(responsibilities).map(([k,l])=>[l,p=>p.assign[k]?named(p.assign[k]):'']),
  ...roleList.map(([r,name])=>[name,p=>ids(p,r)])].map(([name,fn])=>[name,fn(plan),fn(other)]).filter(([,a,b])=>a!==''||b!=='');
  return start+`<article><div class="row"><div><small>Active plan</small><h2>${esc(plan.name)}</h2></div>
  ${field('Compare with',select('peer',list,String(peer)))}${btn('activate','Switch to comparison')}</div>
  <div class="checks"><label><input type="checkbox" id="diff"> Only changed rows (${rows.filter(([,a,b])=>a!==b).length})</label></div>
  <div class="scroll"><table><thead><tr><th>Responsibility</th><th>${esc(plan.name)}</th><th>${esc(other.name)}</th></tr></thead><tbody>
  ${rows.map(([name,a,b])=>`<tr class="${a===b?'same':'changed'}"><th>${esc(name)}</th><td>${esc(a||a===0?a:'—')}</td><td>${esc(b||b===0?b:'—')}</td></tr>`).join('')}</tbody></table></div></article>`;
}
function report(){
  const rows=lineup(plan);
  const dutiesOf=id=>Object.entries(responsibilities).filter(([k])=>plan.assign[k]===id).map(([,l])=>l);
  return heading(teamName('NFL:'+team)+' / '+plan.name,'Staff report',btn('print','Print / PDF','','primary'))+
  `<article><p>Roster baseline · ${esc(plan.asof)} · ${rows.length} coaches</p>
  ${schemeSummary(plan)}<p>${esc(plan.principles)}</p><p>Open positions · ${esc(missing(plan).map(title).join(', ')||'None')}</p>
  <p>Unassigned duties · ${Object.entries(responsibilities).filter(([k])=>!plan.assign[k]).map(([,l])=>l).join(', ')||'None'}</p>
  ${field('Decision notes',`<textarea id="memo" rows="4" placeholder="Priorities, open questions and next steps">${esc(plan.memo)}</textarea>`)}<div id="printmemo">${esc(plan.memo)}</div>
  ${Object.entries({top:'Head coach',...units}).map(([k,n])=>`<h3>${n}</h3>${rows.filter(x=>unitOf(x.jobs[0])===k).map(x=>`<div class="line"><b>${esc(x.c.n)}</b><span>${esc(jobText(x))}</span><small>${esc(dutiesOf(x.id).join(', '))} ${esc(match(x.c).join(', '))}</small></div>`).join('')||'Open'}`).join('')}
  ${reviewReport()}${plan.short.some(x=>x.interviewNotes||x.grades?.some(Boolean))?`<h3>Interview assessments</h3>${plan.short.filter(x=>x.interviewNotes||x.grades?.some(Boolean)).map(x=>`<p><b>${esc(named(x.id))}</b> · ${esc(title(x.role))} · ${esc(staffRow(x.id)?.jobs.includes(x.role)?'Hired':x.stage)}<small>${interviewTopics.map(([t],i)=>x.grades?.[i]?t+' '+esc(x.grades[i])+'/5':'').filter(Boolean).join(' · ')}</small>${esc(x.interviewNotes)}</p>`).join('')}`:''}<h3>Alternatives</h3>${plan.short.filter(x=>!staffRow(x.id)&&x.stage!=='Passed').map(x=>`<p>${esc(title(x.role))} · ${esc(x.snapshot.n)} · ${esc(x.priority)} · ${esc(x.stage)}</p>`).join('')||'None listed'}</article>`;
}

function startSearch(role,anchor=''){
  target=role;focus=anchor;
  Object.assign(firm,{side:'',caller:false,experience:'',source:'',availability:'',connections:true});
  go('Search firm');
}
function switchPlan(i,openBoard=false){
  unit='all';rosterQuery='';
  book.active=i;plan=book.plans[i];peer=i===0?1:0;focus='';compare=[];rootId='';trail=[];save();
  if(openBoard)go('Board');else render();
}
// Search in place, including while working on an assignment or a scenario.
function chooser(role='',q='',add=false){
  adding=add;
  chooserRole=role;chooserQuery=q;returnToPicker=false;
  modal(role?'Hire · '+title(role):add?'Add Coach':'Find coaches & teams',`<div class="picker">
    <div class="findbox">${icon('search',20)}<input id="instant" type="search" autocomplete="off" aria-label="Search for coaches or teams" placeholder="Coach, team or position" value="${esc(q)}"></div>
    <div class="row picker-options">${field('Assign as',select('pickRole',[['','Current role'],...roleList.filter(([r])=>!['UPGC','URGC'].includes(r))],role))}
    ${btn('browse','All filters '+icon('right',14),'','link')}</div>
    <div id="suggestions"></div></div>`);
  suggest();$('#instant').focus();
}
function suggest(){
  const q=norm(chooserQuery.trim()),words=q.split(/\s+/),r=chooserRole;
  const teams=q&&!r?staffTeams().filter(([,name])=>norm(name).includes(q)).slice(0,3):[];
  const candidates=[],gaps=missing(plan);
  const forOpenings=!q&&!r&&adding;
  for(const c of people.values()){
    if(q&&!words.every(w=>c.search.includes(w)))continue;
    if(!q&&r&&(!duties(c).includes(r)||staffRow(c.id)?.jobs.includes(r)))continue;
    if(forOpenings){
      if(staffRow(c.id)||short(c.id)?.stage==='Passed')continue;
      if(gaps.length&&!gaps.includes(c.r)&&!short(c.id))continue;
    }else if(!q&&!r&&!staffRow(c.id)&&!short(c.id))continue;
    const name=norm(c.n);
    const rank=(q?(name===q?100:name.startsWith(q)?80:name.includes(q)?60:0):0)
      +(r&&duties(c).includes(r)?30:0)+(short(c.id)?10:0)+(atHome(c)?6:0)+(c.src==='NFL'?3:0)+(leads.includes(c.r)?1:0);
    candidates.push({c,rank});
  }
  candidates.sort((a,b)=>b.rank-a.rank||a.c.n.localeCompare(b.c.n));
  $('#suggestions').innerHTML=`${r?btn('search','Rank candidates for '+esc(title(r))+' '+icon('right',15),r,'wide'):''}
  ${teams.map(([key,name])=>btn('staffOf',icon('team')+esc(name)+' '+icon('right',15),key,'side-link')).join('')}
  <h3>${forOpenings?(gaps.length?'Shortlist & open roles':'Suggested coaches'):!q&&!r?'Your staff & shortlist':candidates.length.toLocaleString()+' coaches'}</h3>
  ${candidates.length?candidates.slice(0,q||r?14:8).map(({c})=>`<div class="line">${identity(c)}${btn('choose',staffRow(c.id)&&!r?'Edit':'Assign',c.id)}</div>`).join(''):empty(q?'No matches. Try another name.':'Type a name or search by position.') }`;
}
function closeMenus(except){
  for(const menu of document.querySelectorAll('details.pop[open]'))if(menu!==except)menu.open=false;
}
document.addEventListener('keydown',e=>{
  if(e.key==='Escape')closeMenus();
  if(e.key==='/'&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!drawer.open&&page!=='Start'&&!e.target.matches('input,select,textarea,[contenteditable]')&&plan){
    e.preventDefault();chooser();
  }
  if(e.target.id==='instant'&&['Enter','ArrowDown'].includes(e.key)){
    e.preventDefault();
    const hit=$('#suggestions button.identity')||$('#suggestions button');
    if(hit)e.key==='Enter'?hit.click():hit.focus();
  }
});
document.addEventListener('focusin',e=>closeMenus(e.target.closest('details.pop')));
drawer.addEventListener('click',e=>{
  if(e.target!==drawer||drawer.querySelector('form'))return;
  const {left,right,top,bottom}=drawer.getBoundingClientRect();
  if(e.clientX<left||e.clientX>right||e.clientY<top||e.clientY>bottom)drawer.close();
});
drawer.addEventListener('close',()=>{if(!drawer.open){returnToPicker=false;drawer.replaceChildren()}});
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
    case 'lookup':chooser();break;
    case 'add':chooser('','',true);break;
    case 'fill':chooser(id);break;
    case 'choose':returnToPicker=true;edit(id,chooserRole);break;
    case 'backPicker':chooser(chooserRole,chooserQuery,adding);break;
    case 'browse':
      expanded.directoryFilters=true;
      Object.assign(filters,{q:chooserQuery,src:'',unit:'',experience:'',tag:'',sort:'Name'});
      go('Directory');$('#query').focus({preventScroll:true});break;
    case 'sortStaff':rosterSort=id;refreshList();break;
    case 'resetRoster':rosterQuery='';$('#rosterQuery').value='';refreshList();break;
    case 'go':if(id==='Search firm')focus='';go(id);break;
    case 'staffMine':setStaffTeam('NFL:'+team);break;
    case 'staffOf':staffTeam=id;go('Staffs');break;
    case 'unit':unit=id;refreshList();document.querySelector('#units .active').focus({preventScroll:true});break;
    case 'guide':showGuide();break;
    case 'duties':showDuties();break;
    case 'openList':filters.stage='';go('Shortlist');break;
    case 'new':go('Start');break;
    case 'resume':openStaff(+id);break;
    case 'startStaff':startStaff(id);break;
    case 'importQuick':startStaff('quick');break;
    case 'newCopy':duplicateForm();break;
    case 'blank':startStaff('blank');break;
    case 'undo':if(undo){book=state.teams[team]=undo;undo=null;switchPlan(book.active);notice('Restored previous plan state')}break;

    case 'review':{
      const c=person(id);if(!c)return notice('Coach no longer in directory.');
      const r=role||roleFor(c);
      edit(id,staffRow(id)?.jobs.includes(r)?'':r);
      drawer.querySelectorAll('.review > details').forEach(el=>el.open=true);break;
    }
    case 'edit':edit(id,returnToPicker?chooserRole:'');break;
    case 'search':startSearch(id);break;
    case 'offer':edit(id,page==='Shortlist'?short(id)?.role:target);break;
    case 'release':checkpoint();remove(id);finish('Removed from staff');break;
    case 'scheme':schemeForm();break;
    case 'useCaller':{
      const choice=pick(plan,plan.callPlan[id]);
      if(choice){checkpoint();plan.assign[playKeys[id]]=choice.id;finish('Updated play caller')}
      break;
    }
    case 'defaults':checkpoint();Object.assign(plan.assign,callerDefaults());finish('Suggested duties filled. Review or undo.');break;
    case 'profile':returnToPicker=drawer.open&&!!$('#instant');profile(id);break;
    case 'star':pipeline(id,returnToPicker?chooserRole:page==='Search firm'?target:null);break;
    case 'unlist':checkpoint();plan.short=plan.short.filter(x=>x.id!==id);finish('Candidate removed');break;
    case 'more':limit+=24;if(page==='Directory')$('#results').innerHTML=results();else render();break;
    case 'clearFilters':for(const k in filters)filters[k]=k==='sort'?'Name':'';limit=24;render();break;
    case 'compare':
      if(compare.includes(id))compare=compare.filter(v=>v!==id);
      else if(compare.length<4)compare.push(id);else return notice('Compare up to four coaches.');
      compareSelection();break;
    case 'compareNow':comparePeople();break;
    case 'resetCompare':compare=[];drawer.close();compareSelection();break;
    case 'network':openNetwork(id);break;
    case 'backNet':rootId='';openNetwork(trail.pop());break;
    case 'relation':relation=id;networkLimit=12;render();break;
    case 'moreNet':networkLimit+=12;$('#branches').innerHTML=branchList();break;
    case 'around':edit(id,'HC');break;
    case 'recommend':startSearch('OC',id);break;
    case 'outcome':profileId='';outcomeForm();break;
    case 'forget':state.moves.splice(Number(id),1);save();render();$('main .evidence').closest('details').open=true;break;
    case 'resetFocus':focus='';render();break;
    case 'activate':{const prev=book.active;switchPlan(peer);peer=prev;render();break}
    case 'rename':modal('Rename scenario',`<form id="renameForm">${field('Name',`<input id="planName" maxlength="70" value="${esc(plan.name)}" required>`)}<button class="primary">Rename</button></form>`);break;
    case 'delete':
      if(book.plans.length>1&&confirm('Delete '+plan.name+' from this device?')){
        checkpoint();book.plans.splice(book.active,1);switchPlan(0)
      }break;
    case 'print':window.print();break;
  }
}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-act]');
  closeMenus(b?null:e.target.closest('details.pop'));
  if(b)handle(b.dataset.act,b.dataset.id,b.dataset.role);
});
document.addEventListener('error',e=>{if(e.target instanceof HTMLImageElement)e.target.remove()},true);
document.addEventListener('input',e=>{
  const {id,value}=e.target;
  if(id.startsWith('review-'))return checkOffer();
  if(id==='instant'){chooserQuery=value;suggest();return}
  if(id==='rosterQuery'){rosterQuery=value;$('#staffRows').innerHTML=supportRows();return}
  if(id==='query'){filters.q=value;limit=24;$('#results').innerHTML=results()}
  if(id==='staffFind'){const hit=staffTeams().find(t=>t[1].toLowerCase()===value.trim().toLowerCase());if(hit)setStaffTeam(hit[0])}
  if(id==='netq'){networkTerm=value;networkLimit=12;$('#branches').innerHTML=branchList()}
  if(id==='memo'){plan.memo=value;$('#printmemo').textContent=value;save()}
});
document.addEventListener('change',e=>{
  const {id,value,checked,type}=e.target;
  if(id.startsWith('review-'))return checkOffer();
  if(id==='stage'&&value==='Interview'){$('.scorecard').open=true;return}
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
  if(id.startsWith('preset-')&&value){
    const k=id.slice(7);
    for(const input of drawer.querySelectorAll('input[name="'+k+'"]'))input.checked=(templates[k][value]||[]).includes(input.value);
    return;
  }
  if(e.target.name==='off'||e.target.name==='def')$('#preset-'+e.target.name).value='';
  if(id==='pickRole'){chooserRole=value;$('#dialogtitle').textContent=value?'Hire · '+title(value):adding?'Add Coach':'Find coaches & teams';suggest();return}
  if(id==='team')return setTeam(value,page!=='Start'&&state.teams[value]?.plans.length?'Board':'Start');
  if(id==='staffTeam')return setStaffTeam(value);
  if(id==='staffFind'){const hit=staffTeams().find(t=>t[1].toLowerCase()===value.trim().toLowerCase());if(hit)return setStaffTeam(hit[0]);return}
  if(id==='plan')return switchPlan(+value);
  if(id==='peer'){peer=+value;render();return}
  if(id==='diff'){$('table').classList.toggle('diff',checked);return}
  if(['job','also','third'].includes(id))return previewJob();
  if(id.startsWith('call-')){checkpoint();plan.assign[id.slice(5)]=value;save();render();return}
  if(id.startsWith('filter-'))filters[id.slice(7)]=value;
  else if(id.startsWith('firm-'))firm[id.slice(5)]=type==='checkbox'?checked:id==='firm-years'?+value:value;
  else if(id==='target')target=value;
  else if(id==='netSort')sortNet=value;
  else return;
  limit=24;render();document.getElementById(id)?.focus({preventScroll:true});
});
drawer.addEventListener('submit',e=>{
  e.preventDefault();
  const form=e.target,fd=new FormData(form),id=form.dataset.id;
  switch(form.id){
    case 'schemeForm':
      checkpoint();plan.off=fd.getAll('off');plan.def=fd.getAll('def');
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
      checkpoint();plan.cycle=cycleOf(plan);storeReviews(c,drafts);
      if(reviewOnly){finish('Saved to Hiring · staff unchanged');break}
      for(const r of jobs.filter(r=>leads.includes(r))){
        const old=pick(plan,r);if(old&&old.id!==id)remove(old.id);
      }
      let x=staffRow(id);const wasOnStaff=!!x;
      if(!x){x={id,snapshot:snap(c)};plan.staff.push(x)}
      if(jobs.join()!==x.jobs?.join())delete x.original;
      x.jobs=jobs;
      finish(c.n+' · '+jobs.map(title).join(' / '));
      if(jobs.includes('HC')){focus=id;target='OC'}
      if(page!=='Board'&&(!wasOnStaff||jobs.includes('HC')))go('Board');
      break;
    }
    case 'renameForm':
    case 'planForm':{
      const name=$('#planName').value.trim();
      if(!name||book.plans.some(p=>p.name.toLowerCase()===name.toLowerCase()&&(form.id==='planForm'||p!==plan))){
        $('#planName').setCustomValidity('Enter a unique name.');$('#planName').reportValidity();
        $('#planName').oninput=()=>$('#planName').setCustomValidity('');return;
      }
      checkpoint();
      if(form.id==='renameForm'){plan.name=name;finish('Renamed scenario');break}
      const p={...copy(plan),name};
      const prev=book.active;
      book.plans.push(p);switchPlan(book.plans.length-1);peer=prev;go('Board');notice('Created '+name);break;
    }
  }
});
async function get(path){
  const res=await fetch(path,{cache:'no-cache'});if(!res.ok)throw Error(path);return res.json();
}
async function init(){
  const [roster,historyData,sources]=await Promise.all([get('coaching-staffs.json'),get('coaching-history.json').catch(()=>({careers:{}})),get('coach-sources.json').catch(()=>({}))]);
  data=roster;hist=historyData;
  CoachPortraits.configure(data);
  data.roles=CoachHistory.roles(data.roles);
  roles=Object.fromEntries(data.roles.map(r=>[r.k,r]));
  roleList=data.roles.map(r=>[r.k,r.n]);
  ({people,year,edges}=directory(data,hist,sources));
  events=transitions(people,year);
  const view=params.get('view');
  setTeam(team,pages.includes(view)?view:'Start');

}
init().catch(err=>{console.error(err);app.innerHTML='<p>Unable to open the coaching workspace. <a href="">Try again</a></p>'});

