// Run from the repository root with Node 22 or later.
import test from 'node:test';
import assert from 'node:assert/strict';
import {normalize,clone,reconcile,StaleEdit,cycleIn,reportsTo,budget,roomEvidence} from '../../staff-planning.js';

const fixture=()=>normalize({
  team:'MIN',teams:{MIN:{active:0,plans:[{name:'Current staff',memo:''},{name:'Retool',memo:''}]}},
  evaluations:{}
});
const plans=s=>s.teams.MIN.plans;

test('Existing plans get stable identities before two tabs start editing',()=>{
  const a=fixture(),b=fixture();
  assert.deepEqual(a,b);
  assert.notEqual(plans(a)[0].uid,plans(a)[1].uid);
  const id=plans(a)[1].uid;
  plans(a).shift();
  assert.equal(plans(normalize(a))[0].uid,id);
});
test('Two tabs editing different scenarios preserve both sets of notes',()=>{
  const base=fixture(),disk=clone(base),local=clone(base);
  plans(disk)[0].memo='A';
  plans(local)[1].memo='B';
  local.teams.MIN.active=1;
  const result=reconcile(base,local,disk);
  assert.deepEqual(plans(result).map(x=>x.memo),['A','B']);
  assert.equal(result.teams.MIN.active,1);
});
test('Keep both recovers a stale edit separately and keeps the saved staff active on disk until recovery',()=>{
  const base=fixture(),disk=clone(base),local=clone(base);
  plans(disk)[0].memo='A';
  plans(local)[0].memo='B';
  assert.throws(()=>reconcile(base,local,disk),StaleEdit);
  const recovered=reconcile(base,local,disk,true);
  assert.deepEqual(plans(recovered).map(x=>x.memo),['A','','B']);
  assert.equal(recovered.teams.MIN.active,2);
  assert.equal(new Set(plans(recovered).map(x=>x.uid)).size,3);
  assert.equal(plans(disk).length,2);
});
test('Stale deletion cannot remove a staff edited since the tab opened',()=>{
  const base=fixture(),disk=clone(base),local=clone(base);
  plans(disk)[1].memo='Keep this';
  plans(local).pop();
  assert.throws(()=>reconcile(base,local,disk),StaleEdit);
  assert.equal(plans(reconcile(base,local,disk,true))[1].memo,'Keep this');
});
test('Separate research edits survive scenario saves and simultaneous edits raise a conflict',()=>{
  const base=fixture(),disk=clone(base),local=clone(base);
  disk.evaluations.Coach={notes:['A']};
  local.moves.push({id:'Coach'});
  assert.deepEqual(reconcile(base,local,disk).evaluations,disk.evaluations);
  local.evaluations.Coach={notes:['B']};
  assert.throws(()=>reconcile(base,local,disk),StaleEdit);
  const result=reconcile(base,local,disk,true);
  assert.deepEqual(result.recovered[0].evaluation,local.evaluations.Coach);
  assert.deepEqual(result.evaluations,disk.evaluations);
});
test('Dual roles have one cost. Vacant estimates remain unknown',()=>{
  assert.deepEqual(budget({staff:[{jobs:['HC','OC'],cost:150},{cost:null},{cost:0}],budget:120}),{total:150,balance:-30,missing:1});
});
test('Default reporting follows coordinators. Reject a loop involving a manual supervisor',()=>{
  const staff=[{id:'A',jobs:['HC']},{id:'B',jobs:['DC']},{id:'C',jobs:['DB']}];
  const chart=()=>staff.map(x=>({id:x.id,manager:reportsTo({staff},x,()=> 'def')}));
  assert.deepEqual(chart().map(x=>x.manager),['','A','B']);
  assert.equal(cycleIn(chart()),false);
  staff[0].manager='C';
  assert.equal(cycleIn(chart()),true);
});
test('A secondary coaching title supports position experience only',()=>{
  assert.deepEqual(roomEvidence({t:'Defensive coordinator',history:[['NFL:MIN',2022,2023,'Secondary coach']]}),
    [{tag:'Secondary development',source:'Secondary coach'}]);
  assert.deepEqual(roomEvidence({t:'Passing game coordinator',history:[]}),[]);
});
