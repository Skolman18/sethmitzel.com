import * as T from 'three';
import {crowd,gone,someone} from '../bay2/look/people.js';
import {OUT} from '../bay2/look/strollers.js';
import {LITE} from '../lite.js';
// People near a gunshot run from it. Whoever stood there steps out of the still crowd, runs around walls, and comes back later when nobody is looking.
const R=Math.random,rr=(a,b)=>a+R()*(b-a);
export function makePanic({W,root,p,ok,sound}){const N=LITE.on||innerWidth<760?6:16,L=[],size=a=>{const e=a.l.elements;return Math.hypot(e[4],e[5],e[6])};let calm=0;
 const free=(x,z,y)=>{if(W.solid(x,z)||!ok(x,z))return null;const h=W.at(x,z,y);return h==null||Math.abs(h-y)>.55||h<.3?null:h};
 return{L,reset(){
  calm=0;
  for(const q of L){if(q.a)gone(q.a,false);q.a=null;q.s.o.visible=false}
  for(const o of OUT){if(o.hurry>0)o.v=o.v0;o.hurry=0;o.out=0}
 },scare(near=48){if(calm>0)return;calm=.7;let said=0;const C=crowd().all.filter(a=>!a.off&&a.m&&!a.inside&&ok(a.x,a.z)&&Math.hypot(a.x-p.x,a.z-p.z)<near&&Math.abs(a.y-p.y)<4).sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z));
   for(const a of C){let q=L.find(q=>!q.a&&q.n===a.n);if(!q){if(L.length>=N){const i=L.findIndex(q=>!q.a);if(i<0)break;const o=L[i];root.remove(o.s.o);L.splice(i,1)}q={n:a.n,s:someone(a.n,'#fff','idle0','run')};L.push(q);root.add(q.s.o)}
    const h=a.y;if(free(a.x,a.z,h)==null)continue;const m=q.s.o.children[0];if(m&&m.setColorAt){m.setColorAt(0,a.c);m.instanceColor.needsUpdate=true}Object.assign(q,{a,x:a.x,y:h,z:a.z,go:0,v:rr(3.1,4.3),w:rr(.08,.5),t:0,dir:Math.atan2(a.x-p.x,a.z-p.z)+rr(-.5,.5),face:Math.atan2(a.m.elements[8],a.m.elements[10])+Math.PI,out:0,k:size(a)});q.s.o.scale.setScalar(q.k);q.s.U.ph.value=R()*6;gone(a,true);if(said++<2)sound.shout(Math.hypot(a.x-p.x,a.z-p.z))}
   for(const o of OUT)if((o.s.o.visible||o.A?.o.visible)&&!(o.out>0)){const x=o.s.o.position.x-p.x,z=o.s.o.position.z-p.z;if(Math.hypot(x,z)<near){o.v0??=o.v;o.v=2.6;o.hurry=9;o.d=(o.k==='n'?x:z)>0?1:-1}}},
  // a: knocked down here, by a bullet
  hit(q){const a=q.a;q.a=null;q.s.o.visible=false;return a},
  tick(dt){calm-=dt;for(const o of OUT)if(o.hurry>0&&(o.hurry-=dt)<=0)o.v=o.v0;for(const q of L){if(!q.a){q.s.o.visible=false;continue}q.t+=dt;const o=q.s.o,far=Math.hypot(q.x-p.x,q.z-p.z);if(q.t>q.w&&!q.out){q.go+=(1-q.go)*Math.min(1,dt*5);const st=q.v*q.go*q.k*dt;let done=0;
     // look a step ahead, and turn toward whatever is open
     for(const t of[0,.45,-.45,.95,-.95,1.6,-1.6,2.6]){const a=q.dir+t,lx=q.x+Math.sin(a)*.9,lz=q.z+Math.cos(a)*.9;if(free(lx,lz,q.y)==null)continue;const x=q.x+Math.sin(a)*st,z=q.z+Math.cos(a)*st,h=free(x,z,q.y);if(h==null)continue;q.x=x;q.z=z;q.y+=(h-q.y)*Math.min(1,dt*12);if(t)q.dir+=t*Math.min(1,dt*7);done=1;break}if(!done){q.dir+=2.2*dt*5;q.go*=.8}
     const f=q.dir+Math.PI;q.face+=Math.atan2(Math.sin(f-q.face),Math.cos(f-q.face))*Math.min(1,dt*9);if(q.t>16||far>95)q.out=1}
    if(q.out)q.go*=Math.exp(-dt*3);o.visible=true;o.position.set(q.x,q.y,q.z);o.rotation.y=q.face;q.s.U.am.value=.55*q.go;q.s.U.ph.value+=dt*q.v/2.75*6.2832*q.go;
    // back to where they stood once you are well away from both places
    if(q.out&&far>45&&Math.hypot(q.a.x-p.x,q.a.z-p.z)>40||q.t>150){gone(q.a,false);q.a=null;o.visible=false}}}}}
