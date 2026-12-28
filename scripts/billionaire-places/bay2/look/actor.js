import * as T from 'three';
import {onPeople,material,foot} from './people.js';
import {chamfer} from './goods.js';
import {light} from './roomlight.js';
// The person you play. His body is worked out here every frame, so walking, running, reaching and carrying can be mixed.
// Inside, x is his left, y is up from the floor, z is ahead of him; the group itself faces -z like every other person.
const Y=new T.Vector3(0,1,0),HALF=new T.Quaternion(0,1,0,0);
export function makeActor(n='p0',shirt='#33465e'){
 const o=new T.Group();o.rotation.order='YXZ';o.visible=false;o.userData.move=1;const hand=new T.Group(),back=new T.Group();o.add(hand,back);
 // reach: where a hand should be (in his own space) and how firmly. pack, rod: what he carries
 const S={o,hand,back,ready:false,ph:0,t:0,v:0,reach:{R:{p:new T.Vector3(),w:0,to:0},L:{p:new T.Vector3(),w:0,to:0}},lean:0,sit:0,nod:0,hip:new T.Vector3()};let B,N,J,Q,P,raw,hipRaw,clips,tex,out,ix,k0;
 const a=new T.Quaternion(),b=new T.Quaternion(),c=new T.Vector3(),d=new T.Vector3(),e=new T.Vector3(),u=new T.Vector3(),M=new T.Matrix4(),TURN=new T.Matrix4().makeRotationY(Math.PI);
 const add=(cl,time,w,first)=>{const f=((time*cl[3])%cl[2]+cl[2])%cl[2],i=Math.floor(f),j=(i+1)%cl[2],t=f-i,r0=(cl[1]+i)*N*4,r1=(cl[1]+j)*N*4;for(let q=0;q<N;q++){a.set(raw[r0+q*4+1],raw[r0+q*4+2],raw[r0+q*4+3],raw[r0+q*4]).normalize();b.set(raw[r1+q*4+1],raw[r1+q*4+2],raw[r1+q*4+3],raw[r1+q*4]).normalize();if(a.dot(b)<0)b.set(-b.x,-b.y,-b.z,-b.w);const s=first?w:Q[q].x*a.x+Q[q].y*a.y+Q[q].z*a.z+Q[q].w*a.w<0?-w:w;Q[q].set(Q[q].x+(a.x*(1-t)+b.x*t)*s,Q[q].y+(a.y*(1-t)+b.y*t)*s,Q[q].z+(a.z*(1-t)+b.z*t)*s,Q[q].w+(a.w*(1-t)+b.w*t)*s)}
  const h0=(cl[1]+i)*3,h1=(cl[1]+j)*3;S.hip.x+=w*(hipRaw[h0]*(1-t)+hipRaw[h1]*t)/1e4*k0;S.hip.y+=w*(hipRaw[h0+1]*(1-t)+hipRaw[h1+1]*t)/1e4*k0;S.hip.z+=w*(hipRaw[h0+2]*(1-t)+hipRaw[h1+2]*t)/1e4*k0};
 const fk=()=>{P[0].copy(S.hip);for(let q=1;q<N;q++){const p=B[q][1];P[q].copy(J[q]).sub(J[p]).applyQuaternion(Q[p]).add(P[p])}};
 const arm=(s,r)=>{if(r.w<.01)return;const A=ix[s+'Arm'],F=ix[s+'ForeArm'],H=ix[s+'Hand'],G=ix[s+'FingerBase'],x=s==='Left'?1:-1;c.copy(r.p).sub(P[A]);const l1=J[F].distanceTo(J[A]),l2=J[H].distanceTo(J[F]),D=Math.min(Math.max(c.length(),.12),(l1+l2)*.985);u.copy(c).normalize();d.set(x*.45,-1,-.3);d.addScaledVector(u,-d.dot(u)).normalize();const co=Math.max(-1,Math.min(1,(l1*l1+D*D-l2*l2)/(2*l1*D)));e.copy(u).multiplyScalar(l1*co).addScaledVector(d,l1*Math.sqrt(1-co*co));
  const set=(q,v0,v1)=>{a.setFromUnitVectors(v0.normalize(),v1.normalize());if(a.dot(Q[q])<0)a.set(-a.x,-a.y,-a.z,-a.w);Q[q].slerp(a,r.w)};set(A,J[F].clone().sub(J[A]),e.clone());set(F,J[H].clone().sub(J[F]),u.clone().multiplyScalar(D).sub(e));const pt=r.dir||u;const h=J[G].clone().sub(J[H]);set(H,h.clone(),new T.Vector3(pt.x-x*.15,pt.y,pt.z));set(G,h,new T.Vector3(pt.x-x*.15,pt.y,pt.z))};
 onPeople(D=>{const w=D.W[n]||D.W.p0,H=D.H;B=H.bones;N=B.length;raw=D.q;hipRaw=D.hip;clips=D.C;J=w.J.map(q=>new T.Vector3(...q));k0=J[0].y/H.who[0].J[0][1];Q=B.map(()=>new T.Quaternion());P=B.map(()=>new T.Vector3());ix=Object.fromEntries(B.map((q,i)=>[q[0],i]));out=new Float32Array(N*12);tex=new T.DataTexture(out,N*3,1,T.RGBAFormat,T.FloatType);
  const m=light(material({...w,bones:tex},{actor:1,blink:1})),i=new T.InstancedMesh(w.g[0],m,1);i.setMatrixAt(0,new T.Matrix4());i.setColorAt(0,new T.Color(shirt));i.receiveShadow=true;i.frustumCulled=false;i.userData.keep=i.userData.move=1;S.mesh=i;
  // his shadow: the same body laid flat along the sun
  const sm=material({...w,bones:tex},{actor:1,shade:S.sun={value:new T.Vector3(.4,.6,.3)},rs:S.rs={value:new T.Vector2(1,1)}}),sh=new T.InstancedMesh(w.g[1],sm,1);sh.setMatrixAt(0,new T.Matrix4());sh.frustumCulled=false;sh.renderOrder=2;sh.userData.keep=sh.userData.move=1;S.shade=sh;sh.onBeforeRender=r=>{const t=r.getRenderTarget();t?S.rs.value.set(t.width,t.height):r.getDrawingBufferSize(S.rs.value)};
  const[g,f]=foot(),p=new T.Mesh(g,f);p.position.y=.014;p.renderOrder=1;S.pool=p;o.add(i,sh,p);S.ready=true;S.step(0,0)});
 // v: how fast he is going in metres a second
 S.step=(dt,v)=>{if(!S.ready)return;S.t+=dt;S.v+=(v-S.v)*Math.min(1,dt*9||1);const s=S.v,rn=Math.max(0,Math.min(1,(s-2.7)/1.3)),mv=Math.max(0,Math.min(1,s/.7)),L=1.67+(2.74-1.67)*rn;S.ph+=Math.min(s/L,rn>.5?1.75:1.7)*dt;S.hip.set(0,0,0);for(const q of Q)q.set(0,0,0,0);
  const si=S.sit;let first=1;const go=(nm,t,w)=>{if(w>.001){add(clips[nm],t,w,first);first=0}};go('idle0',S.t,(1-mv)*(1-si));go('walk',S.ph*clips.walk[2]/clips.walk[3],mv*(1-rn)*(1-si));go('run',S.ph*clips.run[2]/clips.run[3],mv*rn*(1-si));go('idle3',S.t,si);for(const q of Q)q.normalize();
  if(S.lean){a.setFromAxisAngle(d.set(1,0,0),S.lean);for(let q=0;q<N;q++)if(!/Leg|Foot|Toe|Hips/.test(B[q][0]))Q[q].premultiply(a)}if(S.nod){a.setFromAxisAngle(d.set(1,0,0),S.nod);Q[ix.Head].premultiply(a)}
  for(const q of['R','L']){const r=S.reach[q];r.w+=(r.to-r.w)*Math.min(1,dt*(r.k||9))}fk();arm('Right',S.reach.R);arm('Left',S.reach.L);fk();
  for(let q=0;q<N;q++){M.makeRotationFromQuaternion(Q[q]);c.copy(J[q]).applyMatrix4(M);M.setPosition(P[q].x-c.x,P[q].y-c.y,P[q].z-c.z).premultiply(TURN);const m=M.elements,z=q*12;for(let r=0;r<3;r++)for(let w=0;w<4;w++)out[z+r*4+w]=m[w*4+r]}tex.needsUpdate=true;
  // what is in his right hand sits in the palm; the pack rides on his upper back
  const h=ix.RightHand,g=ix.RightFingerBase;c.copy(P[h]).lerp(P[g],.95);hand.position.set(-c.x,c.y,-c.z);hand.quaternion.copy(HALF);const q=ix.Spine1;M.makeRotationFromQuaternion(Q[q]);c.copy(J[q]).applyMatrix4(M);M.setPosition(P[q].x-c.x,P[q].y-c.y,P[q].z-c.z).premultiply(TURN);M.decompose(back.position,back.quaternion,back.scale)};
 // a point of the world in his own space
 S.local=v=>{o.updateMatrixWorld();const q=o.worldToLocal(v.clone());return q.set(-q.x,q.y,-q.z)};
 S.grab=(s,p,k,dir)=>{const r=S.reach[s];if(p){r.p.copy(p);r.to=1;r.dir=dir}else r.to=0;r.k=k||9};
 return S}
// a school-size backpack: soft body, front pocket, zippers, top loop, and two straps over the shoulders. In his resting shape, metres
export function backpack(){const g=new T.Group(),M=(c,r=.85,m=0)=>light(new T.MeshStandardMaterial({color:c,roughness:r,metalness:m})),A=M('#4a6484'),B=M('#2a323e'),C=M('#b9bfc4',.35,.8),D=M('#c07a2c',.7),put=(q,m,x=0,y=0,z=0,rx=0)=>{const o=new T.Mesh(q,m);o.position.set(x,y,z);o.rotation.x=rx;o.castShadow=false;o.userData.keep=1;g.add(o);return o};
 const soft=(w,h,d,k)=>{const q=new T.SphereGeometry(1,28,20),p=q.attributes.position;for(let i=0;i<p.count;i++){const f=v=>Math.sign(v)*Math.abs(v)**k;let x=f(p.getX(i)),y=f(p.getY(i)),z=f(p.getZ(i));const wr=1+.018*Math.sin(y*9+x*3)*(1-Math.abs(y));p.setXYZ(i,x*w/2*(1-.10*Math.max(0,y))*wr,y*h/2,z*d/2*(1-.16*y)*wr)}q.computeVertexNormals();return q};
 put(soft(.30,.44,.17,.55),A,0,1.23,-.225);put(soft(.24,.19,.08,.5),A,0,1.11,-.325);put(chamfer(.2,.006,.012,.002),B,0,1.20,-.338);put(chamfer(.205,.012,.004,.001),D,0,1.075,-.366);
 const tube=(P,r,m,s=26)=>put(new T.TubeGeometry(new T.CatmullRomCurve3(P.map(q=>new T.Vector3(...q))),s,r,7),m);tube([[-.13,1.12,-.235],[-.135,1.36,-.235],[-.06,1.435,-.24],[.06,1.435,-.24],[.135,1.36,-.235],[.13,1.12,-.235]],.0045,B,40);tube([[-.035,1.44,-.17],[-.03,1.49,-.17],[.03,1.49,-.17],[.035,1.44,-.17]],.007,B);
 for(const s of[-1,1]){const c=new T.CatmullRomCurve3([[.085,1.40,-.15],[.140,1.535,-.12],[.168,1.592,-.03],[.168,1.578,.055],[.160,1.47,.128],[.150,1.34,.139],[.156,1.2,.140],[.185,1.10,.105],[.212,1.06,.01],[.185,1.055,-.085],[.12,1.06,-.16]].map(q=>new T.Vector3(q[0]*s,q[1],q[2]))),q=new T.TubeGeometry(c,44,.021,8),p=q.attributes.position,F=c.computeFrenetFrames(44);
   // flatten the strap: wide across, thin away from the body
   for(let i=0;i<=44;i++){const o=c.getPointAt(i/44),t=F.tangents[i],out=new T.Vector3(o.x*.4,0,o.z+.01).normalize();if(o.y>1.46)out.set(0,1,0);out.addScaledVector(t,-out.dot(t)).normalize();for(let j=0;j<=8;j++){const n=i*9+j,v=new T.Vector3().fromBufferAttribute(p,n).sub(o);v.addScaledVector(out,-v.dot(out)*.72);p.setXYZ(n,o.x+v.x,o.y+v.y,o.z+v.z)}}q.computeVertexNormals();put(q,B).userData.strap=0;put(chamfer(.036,.022,.012,.003),C,.160*s,1.17,.149).userData.strap=.118}
 g.rotation.y=0;return g}
// a sub rolled in white deli paper
export const subRoll=()=>{const g=new T.Group(),m=light(new T.MeshStandardMaterial({color:'#f4f1e8',roughness:.75})),q=new T.CapsuleGeometry(.036,.2,8,18),p=q.attributes.position;for(let i=0;i<p.count;i++){const y=p.getY(i),k=1+.05*Math.sin(y*60+Math.atan2(p.getZ(i),p.getX(i))*2);p.setX(i,p.getX(i)*k);p.setZ(i,p.getZ(i)*k*.86)}q.computeVertexNormals();const o=new T.Mesh(q,m);o.rotation.z=Math.PI/2;g.add(o);for(const x of[-.05,.05]){const t=new T.Mesh(new T.CylinderGeometry(.0385,.0385,.014,18,1,true).scale(1,1,.88),light(new T.MeshStandardMaterial({color:x<0?'#b21930':'#003a76',roughness:.6,side:2})));t.rotation.z=Math.PI/2;t.position.x=x;g.add(t)}return g};
