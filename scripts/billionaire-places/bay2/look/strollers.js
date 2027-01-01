import {PIVOT,advancePath,damp,heading,smooth,stride,tau} from '../../../bay-motion/gait.mjs';
import * as T from 'three';
import {someone,crowd} from './people.js';
import {tx} from '../trail.js';
import {makeActor} from './actor.js';
import {greets} from '../../../bay-moves/moves.mjs';
import {GFX} from '../../lite.js';
// People out for a walk: along the harbor, past the boats, and on the Washington Street path. They go to the end and come back.
const P0=[['n',900,1100,-681.4],['n',905,1095,-682.6],['n',880,1080,-680.6],['n',930,1104,-683.4],['e',-640,-345,1121],['e',-600,-350,1119.4],['t',-1700,-820,.55],['t',-1500,-1050,-.5],['t',-2380,-1900,.5],['t',-2300,-1700,-.5]],SHIRT=['#5a7fa8','#b8b2a4','#7d3a3a','#3f5a45','#d8d3c6','#2f3a4a','#8a6d9c','#c98b4a','#44617a','#9aa39b'];
export const OUT=[];
let NEAR=0;
// out of sight: his close-up body is free for somebody else
const away=p=>{if(p.A)p.A.o.visible=false;if(p.up){p.up=false;NEAR--}};
// someone you meet on the path waves once as you come up to him, and not again for a while
const at0=new T.Vector3(),greet=(p,A,q,dt,w)=>{p.met=(p.met??0)-dt;if(!w?.on)return;const v=A.local(at0.set(q.x,q.y??0,q.z)),face=Math.atan2(v.x,v.z),d=Math.hypot(v.x,v.z);A.face=face;if(greets({d,face,wait:p.met,turning:p.turn>0})){p.met=50;A.hello=0}};
export const strollers=(root,W)=>{const L=P0.map(([k,a,b,c],i)=>{const s=someone('p'+(i*5+1)%6,SHIRT[i],'idle'+i%3,'walk');s.o.visible=false;root.add(s.o);const q={kind:'p'+(i*5+1)%6,shirt:SHIRT[i],k,a,b,c,s,t:a+(b-a)*((i*.37+.2)%1),d:i%2?1:-1,v:1.32+.09*(i%4),off:0,turn:0,go:1,y:null,near:[],n:i*.13};s.U.ph.value=tau*((i*.618034)%1);OUT.push(q);return q});
 return dt=>{const w=window.WLK,C=window.CAM;if(!C||!dt)return;const q=w&&w.on?w.pos:C.position,D=crowd();for(const p of L){if(p.out>0){p.out-=dt;p.s.o.visible=false;away(p);p.y=null;continue}const X=p.k==='n'?p.t:p.k==='e'?p.c:tx(p.t)+p.c,Z=p.k==='n'?p.c:p.t;const far=Math.hypot(X-q.x,Z-q.z);if(far>75){p.s.o.visible=false;away(p);advancePath(p,dt,false);p.y=null}else{
   // go around whoever stands in the way, and stop short of you
   if((p.n-=dt)<0){p.n=1;p.near=D.all.filter(a=>!a.inside&&Math.abs(a.x-X)<4&&Math.abs(a.z-Z)<4)}let o=0;const ax=p.k==='n';for(const a of p.near){const f=((ax?a.x:a.z)-(ax?X:Z))*p.d,s=(ax?a.z-p.c:a.x-(p.k==='e'?p.c:tx(a.z)+p.c));if(f>-.5&&f<2.4&&Math.abs(s)<.85)o=(s>0?-1:1)*(.9-Math.abs(s))}
   const oldOff=p.off;p.off+=(o-p.off)*damp(2,dt);const fx=q.x-X-(ax?0:p.off),fz=q.z-Z-(ax?p.off:0),fw=(ax?fx:fz)*p.d,sd=ax?fz:fx,stop=w&&w.on&&fw>-.2&&fw<1.5&&Math.abs(sd)<.7;
   const before=p.t, turning=p.turn>0;
   advancePath(p,dt,stop);
   const x=ax?p.t:(p.k==='e'?p.c:tx(p.t)+p.c)+p.off;
   const z=ax?p.c+p.off:p.t;
   const h=W.at(x,z,p.y??5.3),fresh=p.y==null;
   if(h!=null)p.y=fresh?h:p.y+(h-p.y)*damp(10,dt);
   const u=p.s,body=u.o;
   body.visible=p.y!=null;
   body.position.set(x,p.y??0,z);
   const forward=ax?-p.d*Math.PI/2:(p.d>0?Math.PI:0);
   const delta=p.t-before, drift=p.off-oldOff;
   let facing=forward;
   if(p.turn>0)facing+=Math.PI*smooth(1-p.turn/PIVOT);
   else if(!turning && Math.abs(delta)>.0001){
     const lateral=drift+(p.k==='t'?tx(p.t)-tx(before):0);
     const angle=Math.atan2(ax?-delta:-lateral,ax?-lateral:-delta);
     facing+=Math.max(-.55,Math.min(.55,Math.atan2(Math.sin(angle-forward),Math.cos(angle-forward))));
   }
   body.rotation.y=fresh?facing:heading(body.rotation.y,facing,dt);
   // Drive the clip from distance, including lateral steps around obstacles.
   const travel=Math.hypot(x-X-(ax?0:oldOff),z-Z-(ax?oldOff:0));
   const data=D.data;
   const length=data?stride(data.C.walk)*data.W[p.kind].J[0][1]/data.H.who[0].J[0][1]:1.67;
   const pivot=p.turn>0?Math.sin(Math.PI*p.turn/PIVOT):0;
   u.U.ph.value=(u.U.ph.value+tau*(travel/length+pivot*dt*1.55))%tau;
   const weight=.55*Math.max(smooth(travel/dt/.82),pivot*.43);
   u.U.am.value+=(weight-u.U.am.value)*damp(15,dt);
   // Close by, he gets a body worked out joint by joint, like the one you play, so each foot stays where it was put down.
   // It takes over in the same place, turn and point of the stride, a little nearer than it lets go
   const near=GFX.level!=='low'&&body.visible&&!w?.driving&&far<(p.up?26:22)&&(p.up||NEAR<4);
   if(near&&!p.A){p.A=makeActor(p.kind,p.shirt);p.A.plant=true;root.add(p.A.o)}
   const A=p.A,use=near&&A.ready;
   if(use!==!!p.up){p.up=use;NEAR+=use?1:-1;if(use){A.v=travel/dt;if(A.v>.3){A.ph=(u.U.ph.value/tau)%1;A.was={x:body.position.x,z:body.position.z,yaw:body.rotation.y};A.stood=true;for(const k in A.feet)A.feet[k].lift()}else A.was=null}}
   if(A){A.o.visible=use;if(use){body.visible=false;if(A.shade)A.shade.visible=false;A.o.position.copy(body.position);A.o.rotation.y=body.rotation.y;greet(p,A,q,dt,w);const ph=u.U.ph.value/tau;A.step(dt,travel/dt);if(travel/dt>.3)u.U.ph.value=tau*A.ph;else u.U.ph.value=tau*ph}}
  }
 }}};
