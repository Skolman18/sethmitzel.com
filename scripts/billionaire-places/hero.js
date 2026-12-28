import * as T from 'three';
import {makeActor,backpack,subRoll} from './bay2/look/actor.js';
import {hands} from './hands.js';
import {stash} from './stash.js';
// You, seen from behind or through your own eyes. Short scenes (taking a drink out of the cooler, paying, picking up a sub)
// are lists of steps that run one after another while the camera watches from the side.
const EYE=1.68,ez=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)},turn=(a,b,k)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*k;
export function makeHero({W,root,cam,p,sun}){
 const A=makeActor('p0','#33465e');root.add(A.o);const eye={position:new T.Vector3(),quaternion:new T.Quaternion()},E=new T.Euler(0,0,0,'YXZ'),q=new T.Vector3(),f=new T.Vector3();
 let swing=0,behind=true,face=0,dist=3.3,pack=null,rod=null,scene=null,held=null,lookP=new T.Vector3(),camP=new T.Vector3(),fresh=true;
 const room=(x,z)=>{for(const r of W.rooms||[]){const a=x-r.x,b=z-r.z,c=Math.cos(r.ry),s=Math.sin(r.ry),u=a*c-b*s,v=a*s+b*c;if(Math.abs(u)<r.W/2&&Math.abs(v)<9)return{r,u,v}}return null},world=(r,u,v)=>{const c=Math.cos(r.ry),s=Math.sin(r.ry);return[r.x+u*c+v*s,r.z-u*s+v*c]};
 // can the camera be at x,z when he is in room h (or outside)
 const open=(x,z,h)=>{const g=room(x,z);if(g){if(!h||h.r!==g.r)return Math.abs(g.u)<1&&Math.abs(g.v)>7.6;return Math.abs(g.u)<g.r.W/2-.5&&(Math.abs(g.v)<8.45||Math.abs(g.u)<1)}return!W.solid(x,z)};
 const packOn=()=>{if(!pack){pack=backpack();A.back.add(pack)}};
 const sunny=()=>{if(!A.shade)return;const inside=room(p.x,p.z);A.shade.visible=!inside;const a=-A.o.rotation.y,s=sun,c=Math.cos(a),n=Math.sin(a);A.sun.value.set(s.x*c+s.z*n,s.y,-s.x*n+s.z*c)};
 const body=(dt,v)=>{A.o.position.set(p.x,p.y,p.z);A.o.rotation.set(0,face,0);A.step(dt,v);sunny()};
 // --- scenes
 const start=(list,view)=>{scene={list,i:0,t:0,view,cam0:null};hands.busy=true;const s=list[0];s.on&&s.on()},end=()=>{scene=null;hands.busy=false;A.grab('R',null);A.grab('L',null);A.lean=0;A.nod=0};
 const goTo=(x,z,a,sp=2.4)=>{let D=0;return{on(){D=Math.hypot(x-p.x,z-p.z)},run(t,dt){const dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,dz);if(d<.03||t>3.5){p.x=x;p.z=z;const q=turn(face,a,Math.min(1,dt*12));const ok=Math.abs(Math.atan2(Math.sin(a-face),Math.cos(a-face)))<.06;face=ok?a:q;return ok||t>4.2?[0,1]:[0,0]}const st=Math.min(d,Math.max(sp,D*.9)*dt);p.x+=dx/d*st;p.z+=dz/d*st;face=turn(face,Math.atan2(-dx,-dz),Math.min(1,dt*10));return[st/Math.max(dt,.001),0]}}},wait=(n,o={})=>({...o,run(t,dt){o.go&&o.go(Math.min(1,t/n),dt);return[0,t>=n]}});
 const at=(v,h=0)=>A.local(q.copy(v).setY(v.y+root.position.y+h));
 const play=dt=>{const S=scene;S.t+=dt;const s=S.list[S.i],[v,done]=s.run(S.t,dt);if(done){s.off&&s.off();S.i++;S.t=0;if(S.i>=S.list.length){end()}else S.list[S.i].on&&S.list[S.i].on()}body(dt,v);A.o.visible=true;
  if(S.view){const[c,l]=S.view(),up=root.position.y;if(!S.cam0){S.cam0=1;camP.copy(cam.position);camP.y-=up;f.set(0,0,-2).applyQuaternion(cam.quaternion).add(camP);lookP.copy(f)}const k=Math.min(1,dt*4.5);camP.lerp(c,k);lookP.lerp(l,Math.min(1,dt*6));cam.position.copy(camP);cam.position.y+=up;cam.up.set(0,1,0);cam.lookAt(lookP.x,lookP.y+up,lookP.z);cam.updateMatrixWorld()}fresh=true;return!scene};
 const carry=m=>{if(held)A.hand.remove(held);held=m;if(m){m.position.set(0,-.05,0);m.rotation.set(0,Math.PI,0);A.hand.add(m)}};
 // take something off a shelf, or out of the cooler: walk up, pull the door, reach in, bring it out, let the door close
 hands.grab=({G,door,unit,h,mesh,take,done})=>{if(scene||!A.ready){take();done();return}const L=(x,y,z)=>G.localToWorld(new T.Vector3(x,y,z)).setY(G.localToWorld(new T.Vector3(x,y,z)).y-root.position.y),dir=(x,z)=>{const a=L(0,0,0),b=L(x,0,z);return Math.atan2(-(b.x-a.x),-(b.z-a.z))},T0=L(unit.x,unit.y+h*.45,unit.z);let stand,a,list;
  if(door){const sx=door.x+(Math.abs(door.x+1)<.7?.62:.22);stand=L(sx,0,-6.45);const near=L(sx-.1,0,-6.92);a=dir(0,-1);const knob=()=>{const w=door.hinge.localToWorld(new T.Vector3(.874,1.24,.12));w.y-=root.position.y;return w};
   list=[goTo(stand.x,stand.z,a),wait(.3,{on(){A.grab('R',at(knob()),10)},go(){A.reach.R.p.copy(at(knob()))}}),wait(.62,{on(){door.open=true},go(){const k=knob(),l=at(k);if(l.length()<3)A.reach.R.p.copy(l);A.reach.R.p.z=Math.max(.18,A.reach.R.p.z)}}),{on(){A.grab('R',null)},...goTo(near.x,near.z,a,1.4)},wait(.46,{on(){A.grab('R',at(T0),8);A.lean=0},go(k){A.reach.R.p.copy(at(T0));A.lean=Math.max(0,1.05-unit.y)*.5*ez(k)}}),wait(.16,{off(){take();carry(mesh)}}),wait(.42,{on(){A.grab('R',new T.Vector3(-.17,1.18,.36),7)},go(k){A.lean*=1-k}}),goTo(stand.x,stand.z,a,1.2),wait(.75,{on(){door.open=false;A.nod=.22},off(){carry(null);done()}})];
   const c=()=>{const v=L(Math.min(6.6,door.x+1.75),1.95,-5.05),l=L(door.x+.1,1.22,-7.35);return[v,l]};start(list,c)}
  else{const side=Math.abs(p.x-T0.x)+Math.abs(p.z-T0.z),b=Math.atan2(-(T0.x-p.x),-(T0.z-p.z)),d=Math.hypot(T0.x-p.x,T0.z-p.z),r=Math.min(d,.72),x=T0.x+Math.sin(b)*r,z=T0.z+Math.cos(b)*r;const X=W.solid(x,z)?p.x:x,Z=W.solid(x,z)?p.z:z;
   list=[goTo(X,Z,b),wait(.42,{on(){A.grab('R',at(T0),9)},go(k){A.reach.R.p.copy(at(T0));A.lean=Math.max(0,1.15-unit.y)*.62*ez(k)}}),wait(.14,{off(){take();carry(mesh)}}),wait(.75,{on(){A.grab('R',new T.Vector3(-.15,1.18,.36),7);A.nod=.2},go(k){A.lean*=1-ez(k)},off(){carry(null);done()}})];
   const c=()=>{const s=Math.sin(b),o=Math.cos(b);const P=[[1.5,1.2],[-1.5,1.2],[1,2],[-1,2],[0,2.2]].map(([u,w])=>[X+o*u+s*w,Z-s*u+o*w]).find(q=>open(q[0],q[1],room(p.x,p.z))&&!W.solid(q[0],q[1]))||[X+s*2,Z+o*2];return[new T.Vector3(P[0],p.y+1.72,P[1]),new T.Vector3(T0.x,p.y+Math.max(.8,unit.y*.6+.45),T0.z)]};start(list,c)}};
 // pay at the counter: hand it over, then everything goes in the backpack
 hands.pay=done=>{if(scene||!A.ready){packOn();done&&done();return}const h=room(p.x,p.z),r=h.r,[x,z]=world(r,8.35,Math.max(-2,Math.min(4.4,h.v))),a=Math.atan2(-(world(r,1,0)[0]-r.x),-(world(r,1,0)[1]-r.z)),v=Math.max(-2,Math.min(4.4,h.v));start([goTo(x,z,a),wait(.5,{on(){A.grab('R',new T.Vector3(-.12,1.12,.52),8);A.grab('L',new T.Vector3(.16,1.08,.42),8)}}),wait(.45),wait(.5,{on(){A.grab('L',new T.Vector3(.1,1.3,.2),7);A.grab('R',new T.Vector3(-.12,1.34,.16),7);packOn()}}),wait(.35,{on(){A.grab('L',null);A.grab('R',null)},off(){done&&done()}})],()=>{const[X,Z]=world(r,6.35,v+1.55);return[new T.Vector3(X,p.y+1.95,Z),new T.Vector3(...(([a,b])=>[a,p.y+1.2,b])(world(r,8.9,v-.2)))]})};
 return{A,eye,get behind(){return behind},set behind(v){behind=v;fresh=true},get scene(){return!!scene},get pack(){return!!pack},get face(){return face},set face(v){face=v},packOn,play,start,wait,goTo,at,room,world,carry,subRoll,
  // jumped away in the middle of a scene: finish it at once, so nothing is left half done
  skip(){const S=scene;if(!S)return;const s=S.list[S.i];s.off&&s.off();for(const q of S.list.slice(S.i+1)){q.on&&q.on();q.off&&q.off()}end();fresh=true},
  hide(){A.o.visible=false},reset(){fresh=true},
  // d: how far he moved this frame, w: which way he went (null: standing), F: the fishing game
  step(dt,yaw,pitch,d,w,F,drag){const v=d/Math.max(dt,.001),fish=F&&F.pole,busy=F&&F.active;if(busy||fish&&v<.2&&!drag)face=turn(face,yaw,Math.min(1,dt*7));else if(w!=null&&v>.15)face=turn(face,w,Math.min(1,dt*11));
   // the pole: both hands on the grip, tip up and ahead. Put away, it rides on the pack
   if(fish){A.grab('R',new T.Vector3(-.235,1.31,.40),9,new T.Vector3(.1,.15,1));A.grab('L',F.state==='held'?new T.Vector3(.08,1.37,.50):new T.Vector3(-.13,1.27,.53),8)}else if(A.reach.R.to&&!scene){A.grab('R',null);A.grab('L',null)}
   if(F){if(F.packed&&!rod){packOn();rod=F.clone();rod.visible=true;rod.position.set(-.15,1.0,-.27);rod.rotation.set(1.47,0,.05);A.back.add(rod)}else if(!F.packed&&rod){A.back.remove(rod);rod=null}}
   body(dt,v);E.set(Math.max(-.5,Math.min(.5,pitch)),face,0);eye.quaternion.setFromEuler(E);eye.position.set(p.x,p.y+EYE-.02+root.position.y,p.z);
   if(!behind){A.o.visible=false;return false}
   const h=room(p.x,p.z),pt=Math.max(-1.15,Math.min(.55,pitch-.13)),want=(cam.aspect<1?3.9:h?2.75:3.4)+Math.min(1.6,v*.12),up=root.position.y,cy=yaw+(swing+=((F&&F.state==='held'?2.65:0)-swing)*Math.min(1,dt*3.2)),near=Math.abs(swing)/2.65;E.set(pt*(1-near*.7),cy,0);cam.quaternion.setFromEuler(E);f.set(0,0,-1).applyQuaternion(cam.quaternion);const sx=Math.cos(cy)*.38,sz=-Math.sin(cy)*.38;let fx=p.x+sx,fz=p.z+sz;if(!open(fx,fz,h)){fx=p.x;fz=p.z}const fy=p.y+1.52;let r=.25;while(r<want-near*1.1){const n=r+.12,x=fx-f.x*n,y=fy-f.y*n,z=fz-f.z*n;if(!open(x,z,h)||y<p.y+.22||h&&room(x,z)&&y>p.y+h.r.H-.95)break;r=n}
   dist+=(r-dist)*Math.min(1,fresh?1:dt*(r<dist?14:3.2));dist=Math.min(dist,r+.02);fresh=false;cam.position.set(fx-f.x*dist,fy-f.y*dist+up,fz-f.z*dist);if(cam.near!==.12){cam.near=.12;cam.updateProjectionMatrix()}cam.updateMatrixWorld();A.o.visible=dist>.75;return true}}}
