import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makePlant,toWorld,LAND} from './plant.mjs';
const foot={ankle:.085,toe:[.01,-.06,.13],heel:[-.085,-.055]};
// where a point of the sole is in the world, from the foot's own answer
const spot=(F,b,[x,y,z])=>{const a=F.pitch,Y=y*Math.cos(a)-z*Math.sin(a),Z=y*Math.sin(a)+z*Math.cos(a),c=Math.cos(F.yaw),s=Math.sin(F.yaw);return toWorld(b,F.target[0]+x*c+Z*s,F.target[2]-x*s+Z*c)};
for(const fps of[30,60])for(const side of['L','R']){
 test(`planted ${side} heel keeps its ground at ${fps} fps`,()=>{const F=makePlant(foot,side),b={x:0,z:0,yaw:.4},v=1.35,len=1.45,dt=1/fps;let ph=0,at=null,worst=0,n=0;
  for(let i=0;i<fps*6;i++){b.x-=Math.sin(b.yaw)*v*dt;b.z-=Math.cos(b.yaw)*v*dt;ph=(ph+v/len*dt)%1;F.step(ph,[side==='L'?.09:-.09,.09,0],b,len,len*.6,true,dt);
   if(F.u<.5&&F.k>.999){const p=spot(F,b,[0,...foot.heel]);if(at){worst=Math.max(worst,Math.hypot(p[0]-at[0],p[1]-at[1]));n++}else at=p}else at=null}
  assert.ok(n>30&&worst<1e-6,`${worst} m over ${n} frames`)});
 test(`a standing ${side} foot stays while the body turns over it at ${fps} fps`,()=>{const F=makePlant(foot,side),b={x:2,z:1,yaw:0},dt=1/fps;F.put(b);F.hold=true;let at=null,worst=0;
  for(let i=0;i<fps;i++){b.yaw+=.3*dt;F.step(.57,[side==='L'?.09:-.09,.09,0],b,.05,.8,true,dt);const p=spot(F,b,[0,...foot.heel]);if(at)worst=Math.max(worst,Math.hypot(p[0]-at[0],p[1]-at[1]));at=p}
  assert.ok(F.good(b)&&worst<1e-6,`${worst} m`);b.yaw+=.4;assert.ok(!F.good(b))})}
