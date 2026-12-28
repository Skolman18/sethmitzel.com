import * as T from 'three';
import {someone,crowd} from './people.js';
import {tx} from '../trail.js';
// People out for a walk: along the harbor, past the boats, and on the Washington Street path. They go to the end and come back.
const P0=[['n',900,1100,-681.4],['n',905,1095,-682.6],['n',880,1080,-680.6],['n',930,1104,-683.4],['e',-640,-345,1121],['e',-600,-350,1119.4],['t',-1700,-820,.55],['t',-1500,-1050,-.5],['t',-2380,-1900,.5],['t',-2300,-1700,-.5]],SHIRT=['#5a7fa8','#b8b2a4','#7d3a3a','#3f5a45','#d8d3c6','#2f3a4a','#8a6d9c','#c98b4a','#44617a','#9aa39b'];
export const OUT=[];
export const strollers=(root,W)=>{const L=P0.map(([k,a,b,c],i)=>{const s=someone('p'+(i*5+1)%6,SHIRT[i],'idle'+i%3,'walk');s.o.visible=false;root.add(s.o);const q={kind:'p'+(i*5+1)%6,shirt:SHIRT[i],k,a,b,c,s,t:a+(b-a)*((i*.37+.2)%1),d:i%2?1:-1,v:1.32+.09*(i%4),off:0,go:1,y:null,near:[],n:i*.13};OUT.push(q);return q});
 return dt=>{const w=window.WLK,C=window.CAM;if(!C||!dt)return;const q=w&&w.on?w.pos:C.position,D=crowd();for(const p of L){if(p.out>0){p.out-=dt;p.s.o.visible=false;p.y=null;continue}const X=p.k==='n'?p.t:p.k==='e'?p.c:tx(p.t)+p.c,Z=p.k==='n'?p.c:p.t;const far=Math.hypot(X-q.x,Z-q.z);if(far>75){p.s.o.visible=false;p.t+=p.d*p.v*dt;p.y=null}else{
   // go around whoever stands in the way, and stop short of you
   if((p.n-=dt)<0){p.n=1;p.near=D.all.filter(a=>!a.inside&&Math.abs(a.x-X)<4&&Math.abs(a.z-Z)<4)}let o=0;const ax=p.k==='n';for(const a of p.near){const f=((ax?a.x:a.z)-(ax?X:Z))*p.d,s=(ax?a.z-p.c:a.x-(p.k==='e'?p.c:tx(a.z)+p.c));if(f>-.5&&f<2.4&&Math.abs(s)<.85)o=(s>0?-1:1)*(.9-Math.abs(s))}
   p.off+=(o-p.off)*Math.min(1,dt*2);const fx=q.x-X-(ax?0:p.off),fz=q.z-Z-(ax?p.off:0),fw=(ax?fx:fz)*p.d,sd=ax?fz:fx,stop=w&&w.on&&fw>-.2&&fw<1.5&&Math.abs(sd)<.7;p.go+=((stop?0:1)-p.go)*Math.min(1,dt*6);p.t+=p.d*p.v*p.go*dt;
   const x=X+(ax?0:p.off),z=Z+(ax?p.off:0),h=W.at(x,z,p.y??5.3);if(h!=null)p.y=p.y==null?h:p.y+(h-p.y)*Math.min(1,dt*8);const u=p.s;u.o.visible=p.y!=null;u.o.position.set(x,p.y??0,z);const n=ax?(p.d>0?-Math.PI/2:Math.PI/2):(p.d>0?Math.PI:0);u.o.rotation.y=n-p.off*0;u.U.am.value=.55*p.go;u.U.ph.value+=dt*p.v/1.56/1.07*6.2832*p.go}
  if(p.t>p.b){p.t=p.b;p.d=-1}else if(p.t<p.a){p.t=p.a;p.d=1}}}};
