import {springs,suspension,wheelbase} from '../bay-vehicles/dynamics.mjs';
import {LOT,liftAll} from './bay2/look/models.js';
import {KINDS} from './crash.js';
// Cars that drive around by themselves. They keep to the right-hand lane, slow for corners, stop for whatever is in front of them, and turn from street to street.
// Only the ones near you are out at a time; the rest wait to be used. Hit one hard and it stops being traffic: it is a wreck like any other.
export function makeTraffic({N,root,at,wake,X9,bin,unbin,blocked}){
 const pool=[],out=new Set(),MAX=innerWidth<760?4:6,FAR=230,R=Math.random,ring=N.ring; // ring: [x, z, r] of the roundabout, kept on the left
 const L=N.lines.filter(([P,w])=>w>=3.4&&P.length>1).map(([P,w])=>{const Q=P.map(p=>[p[0],p[1]]),S=[0];for(let i=1;i<Q.length;i++)S.push(S[i-1]+Math.hypot(Q[i][0]-Q[i-1][0],Q[i][1]-Q[i-1][1]));return{P:Q,S,len:S.at(-1),w,loop:Math.hypot(Q[0][0]-Q.at(-1)[0],Q[0][1]-Q.at(-1)[1])<8&&S.at(-1)<130,J:[]}}).filter(l=>l.len>40&&!l.loop);
 const on=(l,s)=>{s=Math.max(0,Math.min(l.len,s));let a=1,b=l.S.length-1;while(a<b){const m=a+b>>1;l.S[m]<s?a=m+1:b=m}const p=l.P[a-1],q=l.P[a],k=l.S[a]-l.S[a-1]||1,t=(s-l.S[a-1])/k;return[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t,(q[0]-p[0])/k,(q[1]-p[1])/k]};
 const near=(l,x,z)=>{let m=1e9,s=0;for(let i=1;i<l.P.length;i++){const a=l.P[i-1],b=l.P[i],X=b[0]-a[0],Z=b[1]-a[1],q=X*X+Z*Z||1,t=Math.max(0,Math.min(1,((x-a[0])*X+(z-a[1])*Z)/q)),d=Math.hypot(a[0]+X*t-x,a[1]+Z*t-z);if(d<m){m=d;s=l.S[i-1]+t*Math.sqrt(q)}}return[m,s]};
 // where streets meet: the end of one close to any part of another
 for(const a of L)for(const e of[0,a.len]){const p=on(a,e);for(const b of L){if(a===b)continue;const[d,s]=near(b,p[0],p[1]);if(d<b.w+7){a.J.push({s:e,to:b,at:s});b.J.push({s,to:a,at:e})}}}
 for(const l of L)l.J.sort((a,b)=>a.s-b.s);
 const lane=l=>l.w>6?(R()<.5?1.75:5.1):Math.min(1.95,l.w*.42);
 // a point in the lane: o metres right of the middle for this direction, and around the outside of the roundabout
 const pt=(l,s,d,o)=>{const q=on(l,s);let x=q[0]-q[3]*d*o,z=q[1]+q[2]*d*o;return[x,z,q[2]*d,q[3]*d]};
 const push=(c,x,z)=>{const q=c.P.at(-1),k=q?Math.hypot(x-q[0],z-q[1]):0;if(q&&k<.4)return;c.P.push([x,z]);c.S.push((c.S.at(-1)??-k)+k)};
 const bend=(c,a,b,h)=>{const k=h??Math.max(3,Math.hypot(b[0]-a[0],b[1]-a[1])*.42),n=14;for(let i=1;i<=n;i++){const t=i/n,u=1-t,A=u*u*u,B=3*u*u*t,C=3*u*t*t,D=t*t*t;push(c,A*a[0]+B*(a[0]+a[2]*k)+C*(b[0]-b[2]*k)+D*b[0],A*a[1]+B*(a[1]+a[3]*k)+C*(b[1]-b[3]*k)+D*b[1])}};
 // add the next stretch: along this street to a corner, then around it
 const more=c=>{const l=c.l,d=c.d,end=d>0?l.len:0,A=l.J.filter(j=>(j.s-c.s)*d>16||Math.abs(j.s-end)<14&&(j.s-c.s)*d>-2).sort((a,b)=>(a.s-b.s)*d);let j=null;for(const q of A){const last=Math.abs(q.s-end)<14;if(last||R()<.3){j=last?A.filter(k=>Math.abs(k.s-end)<14)[R()*A.filter(k=>Math.abs(k.s-end)<14).length|0]:q;break}}
  const gap=l.w+3.5,stop=j?j.s-d*Math.min(gap+(j.to.w>6?3:0),Math.max(0,(j.s-c.s)*d)):end-d*Math.min(9,Math.abs(end-c.s)*.5);for(let s=c.s;(stop-s)*d>0;s+=d*3){const q=pt(l,s,d,c.o);push(c,q[0],q[1])}const a=pt(l,stop,d,c.o);push(c,a[0],a[1]);
  if(!j){const o=lane(l),b=pt(l,stop,-d,o);bend(c,a,b,9.5);c.d=-d;c.o=o;c.s=stop-d*.5;return} // a dead end: around and back
  const t=j.to;let e=j.at<14?1:j.at>t.len-14?-1:R()<.5?1:-1;if(t.len<34)e=j.at<t.len/2?1:-1;const o=lane(t),go=j.at+e*(l.w+5),b=pt(t,go,e,o);bend(c,a,b);c.l=t;c.d=e;c.o=o;c.s=go};
 const where=(c,s)=>{const S=c.S;s=Math.max(S[0],Math.min(S.at(-1),s));let i=c.i||1;while(i<S.length-1&&S[i]<s)i++;while(i>1&&S[i-1]>s)i--;const a=c.P[i-1],b=c.P[i],t=(s-S[i-1])/((S[i]-S[i-1])||1);let x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t;if(ring){const X=x-ring[0],Z=z-ring[1],r=Math.hypot(X,Z);if(r<ring[2]){const k=ring[2]/(r||1);x=ring[0]+X*k;z=ring[1]+Z*k}}return[x,z]};
 // the frozen cars that were painted into the lanes are the ones that drive. They leave their old spots all at once
 let ready=false;const gather=()=>{ready=true;const T=[];for(const e of LOT){if(e.v)continue;for(const l of L){const[d,s]=near(l,e.x,e.z);if(d>(l.w>6?5.9:2.7))continue;const q=on(l,s);if(Math.abs(-Math.sin(e.yaw)*q[2]-Math.cos(e.yaw)*q[3])>.93){T.push(e);break}}}liftAll(root,T);for(const e of T){unbin(e);e.out=1;e.idle=1;pool.push(e)}};
 let hood=[],hx=1e9,hz=0; // stretches of street near you, 12 m apiece
 const put=(e,eye,first)=>{if(Math.hypot(eye.x-hx,eye.z-hz)>40){hx=eye.x;hz=eye.z;hood=[];for(const l of L)for(let s=6;s<l.len;s+=12){const q=on(l,s),d=Math.hypot(q[0]-hx,q[1]-hz);if(d<FAR-20){hood.push([l,s]);if(l.w>6)hood.push([l,s])}}}if(!hood.length)return false;for(let k=0;k<24;k++){const[l,s0]=hood[R()*hood.length|0],s=Math.min(l.len,s0+R()*10),d=R()<.5?1:-1,o=lane(l),q=pt(l,s,d,o),r=Math.hypot(q[0]-eye.x,q[1]-eye.z);if(r>FAR-20||r<(first?22:110)||blocked(q[0],q[1],9)||[...out].some(o=>Math.hypot(o.x-q[0],o.z-q[1])<48))continue;const y=at(q[0],q[1],5.15)??at(q[0],q[1],3);if(y==null)continue;
   const c={l,s,d,o,P:[],S:[],u:0,v:7,i:1,wait:0,shy:0,want:(l.w>6?rnd(15,19):rnd(9.5,13.5))};more(c);c.u=c.S[0]+1.5;Object.assign(e,{x:q[0],z:q[1],y:y+.07,yaw:Math.atan2(-q[2],-q[3]),idle:0,tr:c,tilt:0});wake(e);e.v.g.visible=true;e.v.mesh.castShadow=false;bin(e);out.add(e);return true}return false},rnd=(a,b)=>a+R()*(b-a);
 const rest=e=>{out.delete(e);if(e.tr){unbin(e);e.v.g.visible=false;e.tr=null;e.idle=1;pool.push(e)}};
 // it has been hit, taken or left: no longer traffic
 const free=e=>{if(!e.tr)return;e.tr=null;out.delete(e);e.v.mesh.castShadow=true;X9.lite(e.v,false)};
 let fr=0,seen=false,ex=1e9,ez=0;const step=(dt,eye,you)=>{if(!ready)gather();fr++;if(Math.hypot(eye.x-ex,eye.z-ez)>90)seen=false;ex=eye.x;ez=eye.z;if(fr%12===1||!seen){for(const e of out)if(Math.hypot(e.x-eye.x,e.z-eye.z)>FAR)rest(e);if(!seen){seen=true;for(let i=0;i<60&&out.size<MAX&&pool.length;i++){const e=pool.pop();if(!put(e,eye,true))pool.unshift(e)}}else if(out.size<MAX&&pool.length&&R()<.12){const e=pool.splice(R()*pool.length|0,1)[0];if(!put(e,eye))pool.push(e)}}
  for(const e of out){const c=e.tr,k=KINDS[e.n];while(c.S.at(-1)-c.u<45&&c.P.length<400)more(c);if(c.i>60){const n=c.i-20;c.P.splice(0,n);c.S.splice(0,n);c.i-=n}
   // how sharp the road ahead is, and what is standing in it
   const A=where(c,c.u),B=where(c,c.u+5+c.v*.55),C=where(c,c.u+10+c.v*1.1),h1=Math.atan2(B[0]-A[0],B[1]-A[1]),h2=Math.atan2(C[0]-B[0],C[1]-B[1]),turn=Math.abs(Math.atan2(Math.sin(h2-h1),Math.cos(h2-h1)));let want=Math.min(c.want,turn>.12?Math.max(4.2,3.4/turn**.75):99);
   if((fr+e.x|0)%3===0||c.stop===undefined){c.stop=99;const n=Math.ceil((4+c.v*1.25)/2);for(let i=0;i<n;i++){const D=k.l+.7+i*2,q=where(c,c.u+D),h=blocked(q[0],q[1],1.25,e);if(h||you&&Math.hypot(q[0]-you.x,q[1]-you.z)<1.9){c.stop=D-k.l;c.who=h;break}}}
   if(c.shy>0)c.shy-=dt;else if(c.stop<99)want=Math.min(want,Math.max(0,(c.stop-2.2)*.9));if(e.halt)want=0;
   // The two 48th Avenue entrances stop before the path or edge line.
   const j=N.stop48;
   if(j){
    const dx=e.x-j.x,dz=e.z-j.z;
    if(Math.abs(dx)>49||Math.abs(dz)>12)c.cleared48=false;
    const east=dx>0,dir=east?1:-1;
    const remaining=(e.x-(east?j.east:j.west))*dir-k.l-.5;
    if(!c.cleared48&&Math.abs(dz)<4.7&&remaining> -2&&remaining<31&&dir*Math.sin(e.yaw)>.75){
     want=Math.min(want,Math.sqrt(8*Math.max(0,remaining-.12)));
     if(remaining<.55&&c.v<.35){
      c.wait48=(c.wait48||0)+dt;
      const conflict=o=>Math.abs(o.x-j.x)<8.5&&Math.abs(o.z-j.z)<27;
      if(c.wait48>.8&&![...out].some(o=>o!==e&&conflict(o))&&!(you&&conflict(you))){
       c.cleared48=true;c.wait48=0;
      }
     }
    }
   }
   const prevSpeed=c.v;c.v+=Math.max(-9*dt,Math.min(2.6*dt,want-c.v));if(c.v<.05)c.v=0;c.wait=c.v<.3&&!e.halt?c.wait+dt:0;if(c.wait>5&&c.who&&c.who.tr){c.shy=1.6;c.wait=0} // two that met nose to nose sort it out
   if(c.wait>14&&Math.hypot(e.x-eye.x,e.z-eye.z)>70){rest(e);continue}
   c.u+=c.v*dt;while(c.i<c.S.length-1&&c.S[c.i]<c.u)c.i++;const f=where(c,c.u+1.5),b=where(c,c.u-1.4),x=(f[0]+b[0])/2,z=(f[1]+b[1])/2,yaw=Math.atan2(-(f[0]-b[0]),-(f[1]-b[1]));let w=Math.atan2(Math.sin(yaw-e.yaw),Math.cos(yaw-e.yaw));e.w=dt?w/dt:0;if(Math.abs(e.w)>3)e.w=0;unbin(e);e.x=x;e.z=z;e.yaw=yaw;bin(e);e.vx=-Math.sin(yaw)*c.v;e.vz=-Math.cos(yaw)*c.v;
   const y=at(x,z,e.y);if(y!=null)e.y+=(y+.07-e.y)*Math.min(1,dt*9);if(fr%4===0){const F=at(f[0],f[1],e.y),G=at(b[0],b[1],e.y);if(F!=null&&G!=null)c.tilt=Math.atan2(F-G,2.9)}e.tilt+=((c.tilt||0)-e.tilt)*Math.min(1,dt*5);
   const sprung=c.spring??=springs();
   suspension(sprung,k,(c.v-prevSpeed)/Math.max(dt,.001),c.v*e.w,dt);
   const r=Math.hypot(x-eye.x,z-eye.z);X9.lite(e.v,r>75);e.v.U.brake.value=want<c.v-.6?1.4:0;e.v.U.drv.value=1;X9.pose(e.v,{x:e.x,y:e.y,z:e.z,yaw,st:Math.max(-.5,Math.min(.5,c.v>.5?Math.atan(e.w*wheelbase(k)/c.v):0)),mv:c.v*dt,tilt:e.tilt,pitch:sprung.pitch,lean:sprung.roll,sp:c.v})}};
 return{step,free,out,pool,L}}
