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
