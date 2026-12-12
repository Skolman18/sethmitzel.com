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
  const index=directory(d,h), roles=new Set(d.roles.map(x=>x.k));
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
