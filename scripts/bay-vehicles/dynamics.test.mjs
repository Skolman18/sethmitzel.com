import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {springs,suspension,wheelAngle,wheelbase,instruments} from './dynamics.mjs';

const kinds=JSON.parse(readFileSync(new URL('../billionaire-places/bay2/look/kinds.json',import.meta.url)));
test('inner and outer wheels trace concentric circles',()=>{
  for(const k of Object.values(kinds)){
    const a=wheelAngle(k,.55,-1),b=wheelAngle(k,.55,1);
    assert.ok(a>.55 && b<.55 && b>0);
    assert.equal(wheelAngle(k,-.55,1),-a);
    assert.ok(Math.abs(wheelbase(k)*(1/Math.tan(b)-1/Math.tan(a))-2*k.x)<1e-9);
  }
});
test('automatic transmission shifts without hunting and handles reverse',()=>{
  const s={gear:0,rpm:780};
  const tick=v=>instruments(s,v,.34,.1);
  tick(0);assert.equal(s.rpm,780);
  tick(11);assert.equal(s.gear,2);
  tick(10);assert.equal(s.gear,2);
  tick(45);assert.equal(s.gear,5);
  tick(46);assert.equal(s.gear,6);
  tick(0);assert.equal(s.gear,0);
  tick(-5);assert.equal(s.gear,-1);
  assert.ok(s.rpm>780 && s.rpm<=6800);
});
for(const fps of [30,60,120])test('body pitch, roll and recovery at '+fps+' fps',()=>{
  const s=springs(),k=kinds.compact;
  for(let i=0;i<fps;i++)suspension(s,k,8,7,1/fps);
  assert.ok(s.pitch>0 && s.roll<0);
  for(let i=0;i<fps;i++)suspension(s,k,-50,-30,1/fps);
  assert.ok(s.pitch<0 && s.pitch>=-.032 && s.roll>0 && s.roll<=.052);
  for(let i=0;i<fps;i++)suspension(s,k,0,0,1/fps);
  assert.ok(Math.hypot(s.pitch,s.roll)<.0001);
});
