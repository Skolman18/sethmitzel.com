import {test} from 'node:test';
import assert from 'node:assert/strict';
import {hulls,attitude,thrust,ease,bearing} from './handling.mjs';

test('course is clockwise from north and wraps around zero',()=>{
 assert.deepEqual([0,-.5,1,.5,4].map(a=>bearing(a*Math.PI)),[0,90,180,270,0]);
});
test('pontoon banks less than wake boat and ski',()=>{
 const bank=h=>attitude(h,15,1).roll;
 assert.ok(bank(hulls.pontoon)<bank(hulls.wake)&&bank(hulls.wake)<bank(hulls.ski));
});
for(const [kind,h] of Object.entries(hulls)){
 test(kind+' accelerates, coasts, brakes through zero and reverses',()=>{
  const results=[];
  for(const fps of [30,60,120]){
   let v=0,roll=0;
   for(let i=0;i<fps*4;i++){
    v=thrust(h,v,1,47,1/fps);
    roll+=(attitude(h,v,1).roll-roll)*ease(h.response,1/fps);
   }
   results.push(v);
   assert.ok(v>0 && v<=47 && roll>0 && roll<=h.bank);
   assert.ok(thrust(h,v,0,47,1/fps)<v);
   let neutral=false;
   for(let i=0;i<fps*15;i++){
    v=thrust(h,v,-1,47,1/fps);
    if(v===0)neutral=true;
   }
   assert.ok(neutral && v<0 && v>=-6);
   assert.equal(attitude(h,v,0).lift,0);
   assert.ok(attitude(h,6,0).pitch>attitude(h,30,0).pitch);
   for(let i=0;i<fps*20;i++)v=thrust(h,v,0,47,1/fps);
   assert.ok(v===0);
  }
  assert.ok(Math.max(...results)-Math.min(...results)<.08);
 });
}
