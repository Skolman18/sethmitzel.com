import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PIVOT,advanceBody,advancePath,heading,stride,runOffset} from './gait.mjs';

const file=readFileSync(new URL('../../billionaire-list/bay2/real/people/people.bin',import.meta.url));
const {clips}=JSON.parse(file.subarray(4,4+file.readUInt32LE(0)).toString());
const walk=clips.find(c=>c[0]==='walk'),run=clips.find(c=>c[0]==='run');

test('forward foot timing matches shipped clips',()=>{
  assert.equal(12/walk[2]+runOffset,6/run[2]);
  assert.ok(stride(run)>stride(walk) && stride(walk)>1);
});

for(const fps of [30,60,120]){
  const dt=1/fps;
  test('distance and stop at '+fps+' fps',()=>{
    const s={ph:0,v:0,inertia:0};
    const step=v=>advanceBody(s,dt,v,stride(walk),stride(run));
    for(let i=0;i<fps;i++)step(1.5);
    assert.ok(Math.abs(s.ph-1.5/stride(walk))<1e-6);
    for(let i=0;i<fps;i++)step(4);
    assert.equal(s.running,1);
    const phase=s.ph;
    for(let i=0;i<fps;i++)step(0);
    assert.equal(s.ph,phase);
    assert.ok(s.moving<.001 && Math.abs(s.inertia)<.001);
  });
  test('pedestrian turns in bounds and yields at '+fps+' fps',()=>{
    const p={a:0,b:10,t:9,d:1,v:1.5,go:1,turn:0};
    let pivot=0;
    for(let i=0;i<4*fps;i++){
      advancePath(p,dt,false);
      assert.ok(p.t>=0 && p.t<=10);
      if(p.turn){pivot+=dt;assert.equal(p.t,10)}
    }
    assert.ok(pivot>=PIVOT-.01 && pivot<PIVOT+.04 && p.d===-1 && p.t<10);
    for(let i=0;i<fps;i++)advancePath(p,dt,true);
    assert.equal(p.go,0);
    const stop=p.t;
    advancePath(p,dt,true);
    assert.equal(p.t,stop);
    advancePath(p,dt,false);
    assert.ok(p.t<stop);
    assert.ok(heading(3.13,-3.13,dt)>3.13);
  });
}
