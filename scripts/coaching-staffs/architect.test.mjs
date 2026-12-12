// Run with Node 22+ from the repository root.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {directory,transitions,model,duties,TEAMS} from '../../architect-data.js';

const roster = {
  asof:'Dec 12, 2026',
  nfl:{MIN:[['Ada','Head Coach','HC'],['Bo','Passing Game Coordinator/Quarterbacks','PGC']],
    DET:[['Cal','Pass Game Coordinator/Secondary','PGC']]},
  cfb:[],former:[]
};
const history = {careers:{
  Ada:[['NFL:LA',2022,2025,'Offensive coordinator']],
  Bo:[['NFL:LA',2023,2024,'Quarterbacks coach']],
  Cal:[['NFL:DET',2025,2025,'Interim head coach']]
}};
const {people,edges,year}=directory(roster,history);
test('Secondary roles survive imports, including defensive game coordinators',()=>{
  assert.deepEqual(duties(people.get('Bo')),['PGC','QB']);
  assert.deepEqual(duties(people.get('Cal')),['DPGC','DB']);
});
test('Relationships count shared seasons and distinguish the head coach',()=>{
  assert.equal(edges('Bo').get('Ada').boss,true);
  assert.equal(edges('Ada').get('Bo').staff,true);
  assert.equal(edges('Ada').get('Bo').years,3);
  assert.equal(edges('Ada').get('Bo').stops.size,2);
  assert.equal(edges('Ada').has('Cal'),false);
});
test('Learning excludes interim jobs, gaps and unchanged employment',()=>{
  const events=transitions(people,year);
  assert.equal(events.length,1);
  const fit=model(events,'HC',2025);
  assert.equal(fit.sample[0].prior,'OC');
  assert.ok(fit.points({r:'OC'})>fit.points({r:'QB'}));
  assert.equal(model(events,'HC',2027).points({r:'OC'}),0);
});
test('Production rosters and duties cover every NFL team and use known titles',()=>{
  const load=file=>JSON.parse(readFileSync(file,'utf8'));
  const d=load('coaching-staffs.json'), h=load('coaching-history.json');
  const index=directory(d,h), roles=new Set(CoachHistory.roles(d.roles).map(x=>x.k));
  for(const [t] of TEAMS){
    const coaches=[...index.people.values()].filter(c=>c.team==='NFL:'+t);
    assert.equal(coaches.length,d.nfl[t].length,t);
    for(const c of coaches)for(const code of duties(c))assert.ok(roles.has(code),code);
  }
  assert.ok(transitions(index.people,index.year).length>0);
});

import {assess,reviewKey} from '../../architect-hiring.js';
import {philosophyMatch,templates,schemes} from '../../architect-philosophy.js';

const assistant={id:'demo',src:'NFL',team:'NFL:DET',r:'OC'};
const policy={day:'2026-12-12',cycle:2026};
const cleared={contract:'clear',permission:'granted',interest:'interested',interviews:'complete',
  rules:true,source:'Example policy',start:'2026-12-12',end:'2027-01-15'};
test('Realistic checks distinguish lateral moves, possible promotions and internal roles',()=>{
  const evaluate=(c,role,v)=>assess(c,role,'MIN',policy,v);
  assert.equal(evaluate(assistant,'OC').stop,true);
  assert.equal(evaluate(assistant,'HC').stop,false);
  assert.equal(evaluate({...assistant,team:'NFL:MIN'},'OC').stop,false);
  assert.equal(evaluate({...assistant,r:'HC'},'HC').status,'obstacle');
  assert.equal(evaluate({...assistant,src:'Former'},'OC').status,'unknown');
  assert.equal(evaluate({...assistant,src:'College'},'OC',{contract:'buyout'}).stop,true);
  assert.equal(evaluate(assistant,'HC',{permission:'denied'}).status,'blocked');
  assert.equal(assess(assistant,'OC','MIN',{...policy,mode:'Sandbox'},{permission:'denied'}).stop,false);
});
test('Front Office requires a complete review for each role, employer and policy season',()=>{
  const p={...policy,mode:'Front Office'};
  p.reviews={[reviewKey(assistant,'OC',p)]:cleared};
  assert.equal(assess(assistant,'OC','MIN',p).status,'ready');
  assert.equal(assess(assistant,'HC','MIN',p).stop,true);
  assert.equal(assess(assistant,'OC','MIN',{...p,cycle:2027}).stop,true);
  assert.equal(assess({...assistant,team:'NFL:GB'},'OC','MIN',p).stop,true);
  for(const k of Object.keys(cleared).filter(k=>!['start','end'].includes(k))){
    assert.equal(assess(assistant,'OC','MIN',p,{...cleared,[k]:''}).stop,true,k);
  }
  for(const changes of [{permission:'denied'},{interview:'2026-12-15'},{interviews:'pending'},
                        {interest:'declined'},{start:'2027-01-01'},{end:'2026-12-11'}]){
    assert.equal(assess(assistant,'OC','MIN',p,{...cleared,...changes}).status,'blocked');
  }
});
test('Role-specific scheme and play calling signals are neutral when evidence is absent',()=>{
  const scheme={off:['Motion','Play action'],def:['Pressure'],callPlan:{off:'OC'}};
  const match=(tags,unit,role,caller)=>philosophyMatch(scheme,tags,unit,role,caller);
  assert.equal(match(['Pressure'],'off','OC').points,0);
  assert.equal(match(['Motion'],'off','OC','Offense').callPoints,6);
  assert.equal(match(['Motion'],'off','QB','Offense').callPoints,0);
  assert.equal(match([],'def','DC').points,0);
  assert.equal(match(['Pressure','Motion'],'top','HC').points,12);
  for(const [unit,presets] of Object.entries(templates))for(const tags of Object.values(presets)){
    assert.ok(tags.every(t=>schemes[unit].includes(t)));
  }
});

test('Both builders get consistent, dated, non-duplicated career rows for every roster record',t=>{
  const load=f=>JSON.parse(readFileSync(f,'utf8'));
  const d=load('coaching-staffs.json'), h=load('coaching-history.json'), src=load('coach-sources.json');
  const {people,year}=directory(d,h,src);
  const count={};
  for(const c of people.values()){
    const totals=count[c.src]??={listed:0,prior:0,links:0};
    totals.listed++;
    if(c.history.some(row=>row[1]<year))totals.prior++;
    if(c.record.links.length)totals.links++;
    const seen=new Set();
    for(const [k,a,b,role] of c.history){
      assert.ok(k&&a<=b&&b<=year&&a>=1900,c.id);
      const key=JSON.stringify([k,a,b,role]);
      assert(!seen.has(key),c.id);seen.add(key);
    }
    if(c.src!=='Former'&&!c.record.next){
      const top=c.history[0];
      assert.equal(top[0],c.team,c.id);
      assert.equal(top[2],year,c.id);
      assert.equal(top[3],c.t,c.id);
    }
    assert(c.record.links.every(([,url])=>/^https?:/.test(url)));
  }
  t.diagnostic(JSON.stringify(count));
});
test('Gaps, shared names, overlapping jobs, future starts and former coaches',()=>{
  const fixture={asof:'Dec 2026',nfl:{MIN:[['Allen','OC'],['Pat','QB']],CAR:[['Pat','RB']]},cfb:[],former:[['Casey','Retired']]};
  const resolve=CoachHistory.index(fixture,{careers:{
    Allen:[['NFL:LA',2014,2015,'QB'],['NFL:LA',2015,2015,'OC'],['NFL:MIN',2027,2026,'OC']],
    Pat:[['NFL:MIN',2025,2026,'QB']],Casey:[['NFL:CAR',2001,2002,'RB']]
  }});
  const a=resolve('Allen','NFL:MIN','OC');
  assert.equal(a.count,2);
  assert.equal(a.next[1],2027);
  assert.equal(resolve('Pat','NFL:CAR','RB').rows.length,1);
  assert.equal(resolve('Pat','NFL:MIN','QB').count,2);
  assert.equal(resolve('Casey','Former','Retired').rows[0][2],2002);
  assert.equal(CoachHistory.teamLabel('NFL:LA',2014,2015,'Los Angeles Rams'),'St. Louis Rams');
});


test('Game coordinator unit uses duties then recent history and never defaults to offense',()=>{
  const resolve=CoachHistory.resolve;
  assert.equal(resolve('PGC','Pass Game Coordinator',[['NFL:CLE',2025,2025,'Safeties coach']]).code,'DPGC');
  assert.equal(resolve('RGC','Run Game Coordinator',[['NFL:CLE',2025,2025,'Linebackers coach']]).code,'DRGC');
  assert.equal(resolve('RGC','Run Game Coordinator / Offensive line',[['NFL:CLE',2025,2025,'Linebackers']]).code,'RGC');
  assert.equal(resolve('PGC','Passing game coordinator').code,'UPGC');
  assert.equal(resolve('RGC','Run game coordinator / EDGEs').code,'DRGC');
  assert.equal(resolve('PGC','Pass game coordinator',[['A',2025,2025,'Receivers'],['B',2025,2025,'Safeties']]).code,'UPGC');
  assert.equal(CoachHistory.roleNames.DB,'Defensive Backs Coach');
  assert.ok(duties({t:'Pass Game Coordinator / Defensive Backs',r:'DPGC'}).includes('DB'));
});
