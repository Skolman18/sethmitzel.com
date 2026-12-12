import {TEAMS,NON_CALLERS,leads,units,group,schemes,tendencies,duties,job,norm,directory,transitions,model} from './architect-data.js';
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
const key='star-architect-v1';
const read=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}};
const copy=o=>JSON.parse(JSON.stringify(o));
const state=read(key)||{teams:{},evaluations:{}};
state.moves??=[];
const params=new URLSearchParams(location.search);
let team=[params.get('team')?.toUpperCase(),state.team,read('csb:team'),'MIN'].find(x=>TEAMS.some(t=>t[0]===x));
let data,hist,people,year,edges,events,roles,roleList,photos={},book,plan,lastSave=true,timer,undo;
let page='Board',unit='all',focus='',trail=[],relation='All',compare=[],peer=0,target='HC',limit=24;
let filters={q:'',src:'',unit:'',experience:'',tag:'',stage:'',sort:'Name'};
let firm={source:'',experience:'',side:'',connections:true,scheme:true,cycle:true,years:5,showCurrent:false,caller:false};
let profileId='',rootId='',networkTerm='',networkLimit=12,sortNet='Shared seasons';
const stages=['Watching','Contact','Interview','Finalist','Offer','Passed'];
const pages=['Board','Directory','Network','Search firm','Shortlist','Scenarios','Report'];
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
const person=id=>people.get(id)||plan.staff.find(x=>x.id===id)?.snapshot||plan.short.find(x=>x.id===id)?.snapshot;
function callerDefaults(){
  const defaults={};
  for(const [key,r] of [['attack','OC'],['stop','DC']]){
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
const roleSelect=(id,r,any=false)=>select(id,any?[['','None'],...roleList]:roleList,r);
const snap=c=>({id:c.id,n:c.n,t:c.t,r:c.r,src:c.src,team:c.team,history:[],years:0});
function newPlan(name,kind='current'){
  const p={name,staff:[],short:[],assign:{},off:[],def:[],memo:'',created:new Date().toLocaleDateString(),asof:data.asof};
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
  const s=$('#saved');if(s)s.textContent=saveText();
}
const saveText=()=>lastSave?'Saved on this device':'Storage unavailable · edits unsaved';
function checkpoint(){undo=copy(book)}
function setTeam(t){
  team=t; book=state.teams[t]??={active:0,plans:[newPlan('Current staff')]};
  plan=book.plans[book.active]; peer=book.active===0?1:0;
  undo=null;focus='';compare=[];unit='all';trail=[];rootId='';
  $('#quick').href='coaching-staff-builder.html?team='+team;
  history.replaceState(null,'','?team='+team);
  save(); go('Board');
}
function go(next){
  drawer.close();page=next;limit=24;render();window.scrollTo(0,0);
}
function notice(msg){
  const el=$('#notice');el.textContent=msg;clearTimeout(timer);timer=setTimeout(()=>el.textContent='',3500);
}
function modal(name,body){
  drawer.innerHTML=`<div class="row modalhead"><h2 id="dialogtitle">${esc(name)}</h2>${btn('close','Close ×')}</div>${body}`;
  if(!drawer.open)drawer.showModal();
  drawer.scrollTop=0;
}
function avatar(c){
  const url=photos[c.n];
  return `<span class="avatar">${esc(c.n.split(' ').map(w=>w[0]).slice(0,2).join(''))}${url?.startsWith('photos/')&&!c.unknown?`<img alt="" loading="lazy" src="${esc(url)}">`:''}</span>`;
}
function identity(c,sub,action='profile'){
  return btn(action,`${avatar(c)}<span><b>${esc(c.n)}</b><small>${esc(sub??(teamName(c.team)+' · '+c.t))}</small></span>`,c.id,'identity');
}
function render(){
  const club=TEAMS.find(t=>t[0]===team);
  const code=({LA:'lar',WAS:'wsh'})[team]||team.toLowerCase();
  app.style.setProperty('--team',club[3]);
  app.innerHTML=`<div class="workspace"><div class="team"><div class="logo">${team}<img alt="" src="https://a.espncdn.com/i/teamlogos/nfl/500/${code}.png"></div>
  ${field('Franchise',select('team',TEAMS.map(([a,c,n])=>[a,c+' '+n]),team))}</div>
  ${field('Active scenario',select('plan',book.plans.map((p,i)=>[String(i),p.name]),String(book.active)))}
  <div class="actions">${btn('new','+ Scenario','','primary')}${undo?btn('undo','Undo'):''}</div>
  <small id="saved">${saveText()}</small></div>
  <nav aria-label="Workspace">${pages.map(p=>btn('go',p+(p==='Shortlist'?' · '+plan.short.length:''),p,page===p?'active':'')).join('')}</nav>
  <main></main><footer>Roster snapshot · ${esc(data.asof)} &nbsp; / &nbsp; ${people.size.toLocaleString()} records · ${hist.built?'Career index '+esc(hist.built):'History unavailable'}<br>Scenarios and scouting notes stay in this browser. Hiring decisions are hypothetical. Verify availability and permissions separately.</footer>`;
  $('main').innerHTML=({Board:board,Directory:directoryPage,Network:network,'Search firm':firmPage,Shortlist:shortlist,Scenarios:scenarios,Report:report})[page]();
  const nav=$('nav'),active=$('nav .active');
  if(active)nav.scrollLeft=Math.max(0,active.offsetLeft-nav.offsetLeft-nav.clientWidth/2+active.offsetWidth/2);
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
const jobText=x=>x.original||x.jobs.map(title).join(' / ');
function board(){
  const rows=lineup(plan),gaps=missing(plan),calls=Object.keys(responsibilities).filter(k=>!plan.assign[k]);
  const visible=rows.filter(x=>!leads.includes(x.jobs[0])&&(unit==='all'||x.jobs.some(r=>unitOf(r)===unit)));
  const returning=rows.filter(x=>atHome(x.c)).length;
  return heading('Staff board / '+plan.name,'Coaching staff',btn('add','+ Add coach','','primary')+btn('go','Compare plans','Scenarios'))+
  `<div class="summary">${[[rows.length,'Coaches'],[returning,'From this team'],[gaps.length,'Core roles open'],[calls.length,'Duties open']].map(([n,l])=>`<div><strong>${n}</strong>${l}</div>`).join('')}</div>
  <div class="leaders">${leads.map(r=>{
    const x=rows.find(x=>x.jobs.includes(r));
    return `<article><div class="row"><span class="kicker">${r==='HC'?'Head coach':units[unitOf(r)]+' · '+r}</span>${btn('search','Find',r,'link')}</div>
    ${x?identity(x.c,x.original||jobText(x))+btn('edit','Edit assignment',x.id,'link'):btn('search','+ Fill vacancy',r,'vacancy')}</article>`;
  }).join('')}</div>
  <div class="split"><div class="panel"><div class="row"><h2>Position & support staff</h2>${pill(visible.length+' coaches')}</div>
  <div class="tabs">${Object.entries({all:'All',...units}).map(([k,v])=>btn('unit',v,k,k===unit?'active':'')).join('')}</div>
  ${visible.sort((a,b)=>roleList.findIndex(z=>z[0]===a.jobs[0])-roleList.findIndex(z=>z[0]===b.jobs[0])).map(x=>`<div class="line">${identity(x.c,jobText(x))}${pill(roles[x.jobs[0]]?.k||x.jobs[0])}${btn('edit','Edit',x.id)}</div>`).join('')||empty('No coaches in this group.')}
  </div><div class="stack">
  <article><div class="row"><h2>Coverage review</h2>${pill(gaps.length?'Review':'Covered',gaps.length?'amber':'green')}</div>
  <p>${gaps.length?'Search for a coach to cover an open role.':'All 12 core roles have coverage.'}</p>
  <div class="actions">${gaps.map(r=>btn('search','+ '+title(r),r)).join('')}</div>
  <small>Coverage uses titles, including secondary duties. A dedicated role may be optional for your structure.</small></article>
  <article><h2>Play calling & duties</h2><p>Assign decision makers for this plan.</p>
  ${Object.keys(callerDefaults()).length?'<small>Suggested from staff titles and Quick Build’s Dec 6, 2026 play-caller assumptions. Review before use.</small>'+btn('defaults','Fill unassigned duties','','link'):''}<div class="stack">${responsibilityFields()}</div></article>
  <article><div class="row"><h2>Scheme</h2>${btn('scheme','Edit')}</div>${schemeSummary(plan)}</article>
  <article><h2>Next in line</h2>${plan.short.slice().sort((a,b)=>['First choice','Alternative','Watch list'].indexOf(a.priority)-['First choice','Alternative','Watch list'].indexOf(b.priority)).filter(x=>!staffRow(x.id)&&x.stage!=='Passed').slice(0,4).map(x=>identity(person(x.id)||x.snapshot,title(x.role))).join('')||empty('Shortlist candidates to track your alternatives.')}${btn('go','Open shortlist','Shortlist','link')}</article>
  </div></div>`;
}
function schemeSummary(p){
  return ['off','def'].map(k=>`<p><b>${units[k]}</b><br>${esc(p[k].join(' · ')||'Open philosophy')}</p>`).join('');
}
const checks=(list,selected,name)=>`<div class="checks">${list.map(t=>`<label><input type="checkbox" name="${name}" value="${esc(t)}" ${selected.includes(t)?'checked':''}>${esc(t)}</label>`).join('')}</div>`;
function schemeForm(){
  modal('Team philosophy',`<form id="schemeForm"><p>Select priorities to compare against candidate scouting tags. Unknown traits stay neutral.</p>
  ${Object.entries(schemes).map(([k,list])=>`<h3>${units[k]}</h3>${checks(list,plan[k],k)}`).join('')}
  <button class="primary">Save philosophy</button></form>`);
}
function edit(id='',r=''){
  const c=person(id),x=staffRow(id);
  if(!c)return notice('This candidate is no longer in the directory.');
  const jobs=r?[r]:x?.jobs||duties(c);
  modal(x?'Edit assignment':'Propose hire',`<form id="jobForm" data-id="${esc(id)}"><h3>${esc(c.n)}</h3><p>${esc(teamName(c.team)+' · '+c.t)}</p>
  ${field('Primary position',roleSelect('job',jobs[0]))}
  ${field('Second title',roleSelect('also',jobs[1]||'',true))}
  ${field('Additional responsibility',roleSelect('third',jobs[2]||'',true))}
  <div id="consequence"></div><p>${esc(feasibility(c,jobs[0]))}</p>
  <div class="actions"><button class="primary">Confirm assignment</button>${x?'<button type="button" class="danger" data-act="release" data-id="'+esc(id)+'">Remove from plan</button>':''}</div></form>`);
  previewJob();
}
function previewJob(){
  const jobs=selectedJobs(),id=$('#jobForm').dataset.id;
  const prev=staffRow(id);
  const replaced=plan.staff.filter(x=>x.id!==id&&x.jobs.some(r=>leads.includes(r)&&jobs.includes(r)));
  $('#consequence').innerHTML=replaced.map(x=>`<p class="alert">Replaces ${esc(named(x.id))} and clears their assignments.</p>`).join('')+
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
const fit=c=>!tags(c).length?'Scheme unknown':!plan.off.length&&!plan.def.length?'No scheme selected':match(c).length?match(c).join(', '):'No recorded match';
function feasibility(c,r){
  if(atHome(c))return 'Internal option · verify interest';
  if(c.src==='NFL')return c.r==='HC'?'Sitting NFL head coach · check contract':c.r===r?'Same title · check permission':'NFL staff · check interview permissions';
  return c.src==='Former'?'Employment status unconfirmed':'College staff · check contract and interest';
}
function tools(c,r){
  const listed=short(c.id),on=staffRow(c.id);
  return `<div class="actions">${btn('star',listed?'★ Listed':'☆ Shortlist',c.id,listed?'gold':'')}${btn('compare',compare.includes(c.id)?'✓ Compare':'Compare',c.id,compare.includes(c.id)?'chosen':'')}${btn(r?'offer':'edit',on?'Edit':r?'Hire as '+r:'Hire',c.id,'primary')}</div>`;
}
const allOptions=arr=>arr.map(x=>[x,x]);
function directoryPage(){
  return heading('Research / All levels','Candidate directory',btn('compareNow','Compare ('+compare.length+')'))+
  `<article><div class="filters">${field('Name, title, organization or career stop',`<input type="search" id="query" value="${esc(filters.q)}" placeholder="Search coaches…">`)}
  ${field('Source',select('filter-src',[['','All sources'],...allOptions(['NFL','College','Former'])],filters.src))}
  ${field('Unit',select('filter-unit',Object.entries({'':'All units',top:'Head coach',...units}),filters.unit))}
  ${field('NFL seasons',select('filter-experience',[['','Any'],['1','1+'],['5','5+'],['10','10+']],filters.experience))}
  ${field('Scheme tag',select('filter-tag',[['','Any tag'],...allOptions([...schemes.off,...schemes.def])],filters.tag))}
  ${field('Sort by',select('filter-sort',allOptions(['Name','NFL seasons','Scheme matches']),filters.sort))}
  ${btn('clearFilters','Reset')}</div></article><div class="panel" id="results">${results()}</div>`;
}
function results(){
  const words=norm(filters.q.trim()).split(/\s+/);
  const rows=[...people.values()].filter(c=>words.every(w=>c.search.includes(w))&&(!filters.src||c.src===filters.src)&&(!filters.unit||unitOf(c.r)===filters.unit)&&(!filters.experience||c.years>=Number(filters.experience))&&(!filters.tag||tags(c).includes(filters.tag)));
  rows.sort((a,b)=>(filters.sort==='NFL seasons'?b.years-a.years:filters.sort==='Scheme matches'?match(b).length-match(a).length:0)||a.n.localeCompare(b.n));
  return `<div class="row"><h2>${rows.length.toLocaleString()} coaches</h2><small>Recorded NFL seasons</small></div>`+
  rows.slice(0,limit).map(c=>`<div class="line">${identity(c)}${pill(c.years?c.years+' yrs':'—')}${tools(c)}</div>`).join('')+
  (rows.length>limit?btn('more','Show 24 more','','wide'):'')+(!rows.length?empty('No matches. Try a broader search.'):'');
}
function career(c){
  return c.history.slice().sort((a,b)=>b[2]-a[2]||b[1]-a[1]).map(([t,a,b,job])=>`<div class="stop"><time>${a===b?a:a+'–'+b}</time><div><b>${esc(teamName(t))}</b><small>${esc(job||'Title unrecorded')}</small></div></div>`).join('')||empty('Career history is incomplete. Current staff links are still available.');
}
function sourceLinks(c){
  if(c.unknown)return '';
  const bio=hist.bios?.[c.n],wiki=hist.pages?.[c.n];
  return `<div class="actions">${/^https:\/\//.test(bio)?`<a target="_blank" rel="noopener" href="${esc(bio)}">Staff biography ↗</a>`:''}${wiki?`<a target="_blank" rel="noopener" href="https://en.wikipedia.org/wiki/${encodeURIComponent(wiki)}">Career source ↗</a>`:''}</div>`;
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
  modal(c.n,`<div class="bio">${avatar(c)}<div><b>${esc(c.t)}</b><p>${esc(teamName(c.team))} · ${esc(c.src)}</p>
  ${pill(c.years?c.years+' NFL seasons indexed':'NFL tenure unknown')}${on?pill('On staff · '+jobText(on),'green'):''}</div></div>
  ${tools(c,page==='Search firm'?target:null)}<p>${esc(feasibility(c,short(id)?.role||c.r))}</p>
  ${reason&&!c.unknown?`<p class="inset">Candidate watch · ${esc(reason)}</p>`:''}
  <div class="row"><h3>${shared.length} links to your staff</h3>${btn('network','Explore network →',id,'link')}</div>
  ${shared.slice(0,4).map(x=>`<p>${esc(x.c.n)} · ${esc(evidence(links.get(x.id)))}</p>`).join('')}
  <div class="actions">${btn('around','Build around as HC',id)}${btn('recommend','Find staff connections',id)}</div>
  <h3>Career timeline</h3>${career(c)}${sourceLinks(c)}${schemeExposure(c,links)}
  <form id="evaluation"><h3>Scouting report</h3><p>${esc(fit(c))} · ${ev.tags?'Your assessment':tags(c).length?'Suggested tendencies, verify before relying on them':'Add your research below'}</p>
  ${checks([...schemes.off,...schemes.def],tags(c),'traits')}
  ${field('Play calling experience',select('caller',allOptions(['Unknown','Offense','Defense','Both','No documented experience']),ev.caller||'Unknown'))}
  ${['Strengths','Concerns','Interview questions','Sources and dates'].map((s,i)=>field(s,`<textarea name="note${i}" rows="2">${esc(ev.notes?.[i])}</textarea>`)).join('')}
  <small>Scouting reports apply across your scenarios on this device.</small><button class="primary">Save scouting report</button></form>`);
}
function pipeline(id,r){
  const x=short(id),c=person(id)||x?.snapshot;
  modal('Candidate shortlist',`<form id="candidate" data-id="${esc(id)}"><h3>${esc(c.n)}</h3>
  ${field('Target role',roleSelect('position',x?.role||r||c.r))}
  ${field('Stage',select('stage',allOptions(stages),x?.stage||stages[0]))}
  ${field('Priority',select('priority',allOptions(['First choice','Alternative','Watch list']),x?.priority||'Watch list'))}
  ${field('Next step',`<textarea name="next">${esc(x?.next)}</textarea>`)}
  <div class="actions"><button class="primary">Save candidate</button>${x?`<button type="button" data-act="unlist" data-id="${esc(id)}">Remove</button>`:''}</div></form>`);
}
function shortlist(){
  const order=['First choice','Alternative','Watch list'];
  return heading('Hiring pipeline / '+plan.name,'Shortlist',btn('go','Find coaches','Directory')+btn('compareNow','Compare ('+compare.length+')','','primary'))+
  `<div class="panel">${field('Stage',select('filter-stage',[['','All stages'],...allOptions(stages)],filters.stage))}
  ${plan.short.slice().filter(x=>!filters.stage||x.stage===filters.stage).sort((a,b)=>a.role.localeCompare(b.role)||order.indexOf(a.priority)-order.indexOf(b.priority)).map(x=>{
    const c=person(x.id)||x.snapshot;
    return `<div class="candidate"><div class="line">${identity(c)}${tools(c)}</div><div class="actions">${pill(title(x.role))}${pill(x.priority,'green')}${pill(staffRow(x.id)?'On staff':x.stage)}${btn('star','Update',x.id,'link')}${btn('offer','Assign '+x.role,x.id,'link')}</div><p>${esc(x.next)}</p></div>`;
  }).join('')||empty('No candidates here. Open the directory or search firm to shortlist a coach.')}</div>`;
}
function comparePeople(){
  if(compare.length<2)return notice('Select two to four candidates using Compare.');
  const list=compare.map(person);
  modal('Candidate comparison',`<div class="scroll"><table><thead><tr><th>Candidate</th>${list.map(c=>`<th>${btn('profile',esc(c.n),c.id,'link')}</th>`).join('')}</tr></thead><tbody>
  ${[['Current job',c=>teamName(c.team)+' · '+c.t],['NFL seasons',c=>c.years||'Unknown'],['Staff links',c=>{const links=edges(c.id);return plan.staff.filter(x=>links.has(x.id)).length}],['Scheme tags',c=>tags(c).join(', ')],['Fit',fit],['Calling',c=>known(c).caller],['Access',c=>feasibility(c,short(c.id)?.role||target)],['Strengths',c=>known(c).notes?.[0]],['Concerns',c=>known(c).notes?.[1]]].map(([label,fn])=>`<tr><th>${label}</th>${list.map(c=>`<td>${esc(fn(c)??'Unknown')||'Unknown'}</td>`).join('')}</tr>`).join('')}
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
    const prior=c.history.map(s=>job(s[3]));
    const previous=prior.includes(target)||c.r===target;
    const side=firm.side||(['off','def','st'].includes(unitOf(target))?unitOf(target):'');
    const sameUnit=side&&(unitOf(c.r)===side||prior.some(r=>unitOf(r)===side));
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
      const compatible=match(c).filter(t=>!['off','def'].includes(side)||schemes[side].includes(t));
      add(Math.min(18,compatible.length*6),compatible.join(', '));
    }
    if(firm.cycle)add(cycle.points(c),(cycle.count.get(c.r)||0)+' of '+cycle.sample.length+' transitions from '+c.r);
    if(c.src==='NFL'&&!atHome(c)&&c.r==='HC')add(-32,'Sitting head coach');
    if(score>0)results.push({c,score,why});
  }
  results.sort((a,b)=>b.score-a.score||a.c.n.localeCompare(b.c.n));
  return {results,cycle,anchors};
}
function outcomeList(){
  return state.moves.map((e,i)=>`<p>${e.y} · ${esc(named(e.id))} · ${e.prior} → ${esc(teamName(e.to))} ${e.r} · <a href="${esc(e.url)}" target="_blank" rel="noopener">Source</a> ${btn('forget','Remove',i,'link')}</p>`).join('');
}
function firmPage(){
  const {results,cycle,anchors}=recommendations();
  const check=(k,label)=>`<label><input type="checkbox" id="firm-${k}" ${firm[k]?'checked':''}>${label}</label>`;
  return heading('Search firm / '+plan.name,title(target)+' search',btn('outcome','Log actual hire')+btn('scheme','Team philosophy')+btn('compareNow','Compare ('+compare.length+')'))+
  `<article><div class="filters">${field('Position',roleSelect('target',target))}
  ${field('Background',select('firm-side',Object.entries({'':'Any background',off:'Offense',def:'Defense',st:'Special teams'}),firm.side))}
  ${field('Experience',select('firm-experience',[['','All experience'],['prior','Held this role'],['first','No recorded prior role']],firm.experience))}
  ${field('Source',select('firm-source',[['','All levels'],...allOptions(['NFL','College','Former'])],firm.source))}
  ${field('Hiring cycles',select('firm-years',[['3','3 seasons'],['5','5 seasons'],['10','10 seasons']],String(firm.years)))}</div>
  <div class="checks">${check('connections','Staff links')}${check('scheme','Scheme fit')}${check('cycle','Hiring patterns')}${check('showCurrent','Include staff')}${check('caller','Scouted play callers only')}</div>
  ${firm.connections?`<p>Connections · ${esc(anchors.map(named).join(', ')||'Assign a head coach or coordinator first.')} ${focus?btn('resetFocus','Use staff instead','','link'):''}</p>`:''}
  <details><summary>Ranking method & hiring evidence · ${cycle.sample.length} transitions</summary>
  <p>Each search recalculates from the career index and team rosters. We count consecutive-season NFL destinations with a change in job or team, excluding gaps, interim titles and ambiguous records. Coverage is incomplete. Moves inferred from rosters are supplemented by the sourced hires you enter below. Your hypothetical staff decisions never train this model.</p><h3>Recorded hires on this device · ${state.moves.length}</h3>${outcomeList()}
  <p>Up to 32 points for role fit, 12 for NFL tenure, 24 for overlap, 18 for tagged scheme matches and 16 for paths seen in recent cycles. Current external head coaches lose 32 points. The hiring adjustment uses 16 × matching prior titles / (most frequent count + 4), rounded. Rank points are not probabilities.</p>
  <div class="actions">${[...cycle.count].sort((a,b)=>b[1]-a[1]).map(([r,n])=>pill(r+' → '+target+' · '+n)).join('')||'Insufficient evidence. No hiring adjustment.'}</div>
  <div class="evidence">${cycle.sample.map(e=>`<p>${e.y} · ${esc(named(e.id))} · ${esc(teamName(e.from))} ${e.prior} → ${esc(teamName(e.to))} ${target}</p>`).join('')}</div></details></article>
  <div class="panel"><div class="row"><h2>Ranked candidates</h2>${pill(results.length+' matches')}</div>
  ${results.slice(0,limit).map(({c,score,why},i)=>`<div class="candidate"><div class="line"><b class="rank">${i+1}</b>${identity(c)}${pill(score+' pts','green')}${tools(c,target)}</div>
  <div class="actions">${why.map(([n,s])=>pill((n>0?'+':'')+n+' '+s)).join('')}</div>
  <small>${esc(feasibility(c,target))} · ${esc(fit(c))}</small></div>`).join('')||empty('No candidates match this brief. Relax a filter or update scouting reports.')}
  ${results.length>limit?btn('more','More candidates','','wide'):''}</div>`;
}

// Scenarios and printable review
function planForm(kind='current'){
  const quick=read('csb:staff:'+team);
  modal('New scenario',`<form id="planForm">${field('Scenario name','<input id="planName" required maxlength="70" placeholder="e.g. Internal promotions">')}
  ${field('Starting point',select('start',[['copy','Duplicate active plan'],['current','Latest team roster'],['blank','Empty staff'],...(quick?[['quick','Copy Quick Build staff']]:[])],kind))}
  <p>Changes stay separate. Existing scenarios and Quick Build will be preserved.</p><button class="primary">Create scenario</button></form>`);
}
function scenarios(){
  const other=book.plans[peer];
  const list=book.plans.map((p,i)=>[String(i),p.name]).filter(([i])=>+i!==book.active);
  const start=heading('Scenario planning','Compare staffs',btn('rename','Rename')+btn('newCopy','Duplicate','','primary')+(list.length?btn('delete','Delete active','','danger'):''));
  if(!other)return start+empty('Duplicate the active plan or add a new scenario to compare assignments side by side.');
  const ids=(p,r)=>lineup(p).filter(x=>x.jobs.includes(r)).map(x=>x.c.n).sort().join(', ');
  const rows=[['Headcount',p=>p.staff.length],['Core roles open',p=>missing(p).join(', ')||'None'],...['off','def'].map(k=>[units[k]+' scheme',p=>p[k].join(', ')]),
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
  ${schemeSummary(plan)}<p>Open positions · ${esc(missing(plan).map(title).join(', ')||'None')}</p>
  <p>Unassigned duties · ${Object.entries(responsibilities).filter(([k])=>!plan.assign[k]).map(([,l])=>l).join(', ')||'None'}</p>
  ${field('Decision notes',`<textarea id="memo" rows="4" placeholder="Priorities, open questions and next steps">${esc(plan.memo)}</textarea>`)}<div id="printmemo">${esc(plan.memo)}</div>
  ${Object.entries({top:'Head coach',...units}).map(([k,n])=>`<h3>${n}</h3>${rows.filter(x=>unitOf(x.jobs[0])===k).map(x=>`<div class="line"><b>${esc(x.c.n)}</b><span>${esc(jobText(x))}</span><small>${esc(dutiesOf(x.id).join(', '))} ${esc(match(x.c).join(', '))}</small></div>`).join('')||'Open'}`).join('')}
  <h3>Alternatives</h3>${plan.short.filter(x=>!staffRow(x.id)&&x.stage!=='Passed').map(x=>`<p>${esc(title(x.role))} · ${esc(x.snapshot.n)} · ${esc(x.priority)} · ${esc(x.stage)}</p>`).join('')||'None listed'}</article>`;
}

function startSearch(role,anchor=''){
  target=role;focus=anchor;
  Object.assign(firm,{side:'',caller:false,experience:'',source:'',connections:true});
  go('Search firm');
}
function switchPlan(i){
  book.active=i;plan=book.plans[i];peer=i===0?1:0;focus='';compare=[];rootId='';trail=[];save();render();
}
function handle(a,id){
  switch(a){
    case 'close':drawer.close();break;
    case 'go':if(id==='Search firm')focus='';go(id);break;
    case 'unit':unit=id;render();break;
    case 'new':planForm();break;
    case 'newCopy':planForm('copy');break;
    case 'undo':if(undo){book=state.teams[team]=undo;undo=null;switchPlan(book.active);notice('Restored previous plan state')}break;
    case 'add':filters.q='';go('Directory');break;
    case 'edit':edit(id);break;
    case 'search':startSearch(id);break;
    case 'offer':edit(id,page==='Shortlist'?short(id)?.role:target);break;
    case 'release':checkpoint();remove(id);finish('Removed from staff');break;
    case 'scheme':schemeForm();break;
    case 'defaults':checkpoint();Object.assign(plan.assign,callerDefaults());finish('Review suggested duties');break;
    case 'profile':profile(id);break;
    case 'star':pipeline(id,page==='Search firm'?target:null);break;
    case 'unlist':checkpoint();plan.short=plan.short.filter(x=>x.id!==id);finish('Candidate removed');break;
    case 'more':limit+=24;render();break;
    case 'clearFilters':for(const k in filters)filters[k]=k==='sort'?'Name':'';limit=24;render();break;
    case 'compare':
      if(compare.includes(id))compare=compare.filter(v=>v!==id);
      else if(compare.length<4)compare.push(id);else return notice('Compare up to four coaches.');
      render();if(drawer.open){
        const choice=drawer.querySelector('[data-act="compare"]');
        if(choice){choice.textContent=compare.includes(id)?'✓ Compare':'Compare';choice.classList.toggle('chosen',compare.includes(id))}
      }break;
    case 'compareNow':comparePeople();break;
    case 'resetCompare':compare=[];drawer.close();render();break;
    case 'network':openNetwork(id);break;
    case 'backNet':rootId='';openNetwork(trail.pop());break;
    case 'relation':relation=id;networkLimit=12;render();break;
    case 'moreNet':networkLimit+=12;$('#branches').innerHTML=branchList();break;
    case 'around':edit(id,'HC');break;
    case 'recommend':startSearch('OC',id);break;
    case 'outcome':profileId='';outcomeForm();break;
    case 'forget':state.moves.splice(Number(id),1);save();render();$('details').open=true;break;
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
  const b=e.target.closest('[data-act]');if(b)handle(b.dataset.act,b.dataset.id);
});
document.addEventListener('error',e=>{if(e.target instanceof HTMLImageElement)e.target.remove()},true);
document.addEventListener('input',e=>{
  const {id,value}=e.target;
  if(id==='query'){filters.q=value;limit=24;$('#results').innerHTML=results()}
  if(id==='netq'){networkTerm=value;networkLimit=12;$('#branches').innerHTML=branchList()}
  if(id==='memo'){plan.memo=value;$('#printmemo').textContent=value;save()}
});
document.addEventListener('change',e=>{
  const {id,value,checked,type}=e.target;
  if(id==='team')return setTeam(value);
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
      checkpoint();plan.off=fd.getAll('off');plan.def=fd.getAll('def');finish('Updated team philosophy');break;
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
      Object.assign(entry,{role:$('#position').value,stage:$('#stage').value,priority:$('#priority').value,next:fd.get('next')});
      finish('Shortlist updated');break;
    }
    case 'jobForm':{
      const jobs=selectedJobs(),c=person(id);
      checkpoint();
      for(const r of jobs.filter(r=>leads.includes(r))){
        const old=pick(plan,r);if(old&&old.id!==id)remove(old.id);
      }
      let x=staffRow(id);
      if(!x){x={id,snapshot:snap(c)};plan.staff.push(x)}
      if(jobs.join()!==x.jobs?.join())delete x.original;
      x.jobs=jobs;
      finish(c.n+' · '+jobs.map(title).join(' / '));
      if(jobs.includes('HC')){focus=id;target='OC';if(page!=='Board')go('Board')}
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
      const kind=$('#start').value;
      let p;try{p=kind==='copy'?{...copy(plan),name}:newPlan(name,kind)}catch(err){
        form.insertAdjacentHTML('beforeend','<p class="alert">'+esc(err.message)+'</p>');return
      }
      const prev=book.active;
      book.plans.push(p);switchPlan(book.plans.length-1);peer=prev;go('Board');notice('Created '+name);break;
    }
  }
});
async function get(path){
  const res=await fetch(path,{cache:'no-cache'});if(!res.ok)throw Error(path);return res.json();
}
async function init(){
  [data,hist]=await Promise.all([get('coaching-staffs.json'),get('coaching-history.json').catch(()=>({careers:{}}))]);
  roles=Object.fromEntries(data.roles.map(r=>[r.k,r]));
  roleList=data.roles.map(r=>[r.k,r.n]);
  ({people,year,edges}=directory(data,hist));
  events=transitions(people,year);
  setTeam(team);
  get('photos/manifest.json').then(m=>{photos=m.files||{};if(page==='Board'&&!drawer.open&&document.activeElement===document.body)render()}).catch(()=>{});
}
init().catch(err=>{console.error(err);app.innerHTML='<p>Unable to open the coaching workspace. <a href="">Try again</a></p>'});

