import {advanceBody,runOffset,stride} from '../../../bay-motion/gait.mjs';
import {HELLO,waveWeight} from '../../../bay-moves/moves.mjs';
import {makePlant} from '../../../bay-motion/plant.mjs';
import * as T from 'three';
import {onPeople,material,foot} from './people.js';
import {chamfer} from './goods.js';
import {light} from './roomlight.js';
// The sole of a shoe belongs to the foot alone. A share of the shin in it would drag the heel over the ground as the leg tips
const solid=(g,ix,J)=>{const y=g.attributes.position,I=g.attributes.bi,V=g.attributes.bw;if(g.userData.sole)return;g.userData.sole=1;for(let i=0;i<y.count;i++)if(y.getY(i)<.045)for(let k=0;k<4;k++)for(const s of['Left','Right'])if(I.array[i*4+k]===ix[s+'Leg'])I.array[i*4+k]=ix[s+'Foot'];
 // and what lies under the ball and the toes stays down while the heel comes up
 const t=J[ix.LeftToeBase].z-.02;for(let i=0;i<y.count;i++)if(y.getY(i)<.022&&y.getZ(i)>t)for(let k=0;k<4;k++)for(const s of['Left','Right'])if(I.array[i*4+k]===ix[s+'Foot'])I.array[i*4+k]=ix[s+'ToeBase'];I.needsUpdate=true};
// the point under the heel that meets the floor first, seen from the ankle
const heelOf=(g,f)=>{const p=g.attributes.position;let b=[-f.y,-.055],m=1e9;for(let i=0;i<p.count;i++){const y=p.getY(i),z=p.getZ(i)-f.z;if(y>.045||z>0||p.getX(i)*f.x<0)continue;const l=y+.12*z;if(l<m){m=l;b=[y-f.y,z]}}return b};
// The person you play. His body is worked out here every frame, so walking, running, reaching and carrying can be mixed.
// Inside, x is his left, y is up from the floor, z is ahead of him; the group itself faces -z like every other person.
const Y=new T.Vector3(0,1,0),HALF=new T.Quaternion(0,1,0,0);
export function makeActor(n='p0',shirt='#33465e'){
 const o=new T.Group();o.rotation.order='YXZ';o.visible=false;o.userData.move=1;const hand=new T.Group(),back=new T.Group();o.add(hand,back);
 // reach: where a hand should be (in his own space) and how firmly. pack, rod: what he carries
 const lefty=n==='p1';/* his right hand holds the coffee */
 const S={o,hand,back,ready:false,hello:-1,ph:0,t:0,v:0,inertia:0,reach:{R:{p:new T.Vector3(),w:0,to:0},L:{p:new T.Vector3(),w:0,to:0}},lean:0,sit:0,nod:0,hip:new T.Vector3()};let B,N,J,Q,P,raw,hipRaw,clips,tex,out,ix,k0,feet;
 const a=new T.Quaternion(),b=new T.Quaternion(),c=new T.Vector3(),d=new T.Vector3(),e=new T.Vector3(),u=new T.Vector3(),M=new T.Matrix4(),TURN=new T.Matrix4().makeRotationY(Math.PI);
 const add=(cl,time,w,first)=>{const f=((time*cl[3])%cl[2]+cl[2])%cl[2],i=Math.floor(f),j=(i+1)%cl[2],t=f-i,r0=(cl[1]+i)*N*4,r1=(cl[1]+j)*N*4;for(let q=0;q<N;q++){a.set(raw[r0+q*4+1],raw[r0+q*4+2],raw[r0+q*4+3],raw[r0+q*4]).normalize();b.set(raw[r1+q*4+1],raw[r1+q*4+2],raw[r1+q*4+3],raw[r1+q*4]).normalize();if(a.dot(b)<0)b.set(-b.x,-b.y,-b.z,-b.w);const s=first?w:Q[q].x*a.x+Q[q].y*a.y+Q[q].z*a.z+Q[q].w*a.w<0?-w:w;Q[q].set(Q[q].x+(a.x*(1-t)+b.x*t)*s,Q[q].y+(a.y*(1-t)+b.y*t)*s,Q[q].z+(a.z*(1-t)+b.z*t)*s,Q[q].w+(a.w*(1-t)+b.w*t)*s)}
  const h0=(cl[1]+i)*3,h1=(cl[1]+j)*3;S.hip.x+=w*(hipRaw[h0]*(1-t)+hipRaw[h1]*t)/1e4*k0;S.hip.y+=w*(hipRaw[h0+1]*(1-t)+hipRaw[h1+1]*t)/1e4*k0;S.hip.z+=w*(hipRaw[h0+2]*(1-t)+hipRaw[h1+2]*t)/1e4*k0};
 const fk=()=>{P[0].copy(S.hip);for(let q=1;q<N;q++){const p=B[q][1];P[q].copy(J[q]).sub(J[p]).applyQuaternion(Q[p]).add(P[p]);if(S.push&&q===ix.LeftArm)P[q].z+=.12*S.push;if(S.bare&&(q===ix.LeftArm||q===ix.RightArm)){P[q].y-=S.push>.5?.20:.40;P[q].x*=1.12;const r=S.reach[q===ix.LeftArm?'L':'R'],L=c.copy(r.p).sub(P[q]).length();if(r.w>.5&&L>.49)P[q].addScaledVector(c,1-.49/L)}}};
 const arm=(s,r)=>{if(!r||r.w<.01)return;const A=ix[s+'Arm'],F=ix[s+'ForeArm'],H=ix[s+'Hand'],G=ix[s+'FingerBase'],x=s==='Left'?1:-1;c.copy(r.p).sub(P[A]);const l1=J[F].distanceTo(J[A]),l2=J[H].distanceTo(J[F]),D=Math.min(Math.max(c.length(),.12),(l1+l2)*.985);u.copy(c).normalize();r.pole?d.copy(r.pole):d.set(x*.45,-1,-.3);d.addScaledVector(u,-d.dot(u)).normalize();const co=Math.max(-1,Math.min(1,(l1*l1+D*D-l2*l2)/(2*l1*D)));e.copy(u).multiplyScalar(l1*co).addScaledVector(d,l1*Math.sqrt(1-co*co));
  const set=(q,v0,v1)=>{a.setFromUnitVectors(v0.normalize(),v1.normalize());if(a.dot(Q[q])<0)a.set(-a.x,-a.y,-a.z,-a.w);Q[q].slerp(a,r.w)};set(A,J[F].clone().sub(J[A]),e.clone());set(F,J[H].clone().sub(J[F]),u.clone().multiplyScalar(D).sub(e));if(r.rot){for(const q of[H,G]){a.copy(r.rot);if(a.dot(Q[q])<0)a.set(-a.x,-a.y,-a.z,-a.w);Q[q].slerp(a,r.w)}return}const pt=r.dir||u;const h=J[G].clone().sub(J[H]);set(H,h.clone(),new T.Vector3(pt.x-x*.15,pt.y,pt.z));set(G,h,new T.Vector3(pt.x-x*.15,pt.y,pt.z))};
 // People strolling past at an easy pace. The captured walk decides where a foot swings. Once it lands the plant holds it still, and the knee and hip give to reach it
 const X=new T.Vector3(1,0,0),planted=(dt,v)=>{const at={x:o.position.x,z:o.position.z,yaw:o.rotation.y},going=v>.04,moving=!S.limp&&S.sit<.01,L0=feet.L,R0=feet.R;let drop=0;
  // moved somewhere else in one frame, or back on his feet: both feet are simply under him
  const was=S.was,jump=was&&Math.hypot(at.x-was.x,at.z-was.z)>Math.max(.4,v*dt*2.5+.15);
  let spin=was&&dt?Math.atan2(Math.sin(at.yaw-was.yaw),Math.cos(at.yaw-was.yaw))/dt:0;if(Math.abs(spin)>14)spin=0;S.spin=(S.spin||0)+(spin-(S.spin||0))*Math.min(1,dt*12);S.was=at;
  if(moving&&(jump||!S.stood||!was)){S.ph=.57;for(const F of[L0,R0])F.put(at)}S.stood=moving;
  // at rest the feet keep their ground. Once they are too far from where they belong, because he stopped in mid stride or turned, he takes
  // small steps until they are under him again
  const both=L0.down&&R0.down,ok=both&&L0.good(at)&&R0.good(at);
  if(going||!moving)S.held=false;else if(S.held?!ok:ok)S.held=!S.held;
  const hold=moving&&!going&&S.held;if(moving&&!going&&!hold)S.ph=(S.ph+dt*Math.min(2.1,1.45+.22*Math.abs(S.spin)))%1;
  S.soft=(S.soft??1)+((going?Math.min(1,.35+v/.9):.22)-(S.soft??1))*Math.min(1,dt*8);const lead=going?0:Math.max(-.45,Math.min(.45,S.spin*.17));
  for(const F of[L0,R0]){F.hold=hold;F.soft=S.soft;F.lead=lead}
  const full=S.walkLength+(S.runLength-S.walkLength)*S.running,len=going?full:.05;
  for(const[k,s]of[['L','Left'],['R','Right']]){const F=feet[k],A=P[ix[s+'Foot']],H=P[ix[s+'UpLeg']],l=J[ix[s+'Leg']].distanceTo(J[ix[s+'UpLeg']])+J[ix[s+'Foot']].distanceTo(J[ix[s+'Leg']]);F.step(S.ph,[A.x,A.y,A.z],at,len,S.walkLength*.6,moving,dt);if(!F.k)continue;const t=F.go=F.go||new T.Vector3();t.set(...F.target);if(F.k<1)t.lerpVectors(A,t,F.k>.995?1:F.k);const R=l*.997,flat=Math.hypot(t.x-H.x,t.z-H.z);if(flat<R)drop=Math.max(drop,H.y-t.y-Math.sqrt(R*R-flat*flat))}
  S.drop=drop=Math.max(drop,(S.drop||0)*Math.exp(-dt*(4+4*v)));if(drop>.0005){S.hip.y-=Math.min(.12,drop);fk()}legs()};
 // On the move he is the captured person and nothing else: that is what makes it read as a human walk. The feet are only held while he
 // stands, so they do not swim under him as he breathes, looks around or reaches. Holding on fades out in the first step and back in after the last
 const footing=(dt,v)=>{const at={x:o.position.x,z:o.position.z,yaw:o.rotation.y},still=v<=.04&&S.v<.35&&!S.limp&&S.sit<.01,L0=feet.L,R0=feet.R,was=S.was;let drop=0;
  const jump=!was||Math.hypot(at.x-was.x,at.z-was.z)>Math.max(.4,v*dt*2.5+.15);S.was=at;S.fix=S.fix||0;if(jump)S.fix=0;
  // turned too far on the spot: let go, let the legs come around, and hold again
  if(S.fix<.03&&still)for(const F of[L0,R0])F.put(at);const on=still&&L0.good(at)&&R0.good(at);
  S.fix+=((on?1:0)-S.fix)*Math.min(1,dt*(still?8:26));if(S.fix<.004&&!on)S.fix=0;S.held=on;
  for(const[k,s]of[['L','Left'],['R','Right']]){const F=feet[k],A=P[ix[s+'Foot']],H=P[ix[s+'UpLeg']],l=J[ix[s+'Leg']].distanceTo(J[ix[s+'UpLeg']])+J[ix[s+'Foot']].distanceTo(J[ix[s+'Leg']]);F.k=S.fix;if(!S.fix)continue;F.hold=true;F.soft=.22;F.lead=0;F.step(.57,[A.x,A.y,A.z],at,.05,S.walkLength*.6,true,0);F.k=S.fix;
   const t=F.go=F.go||new T.Vector3();t.set(...F.target);if(F.k<1)t.lerpVectors(A,t,F.k>.995?1:F.k);const R=l*.997,flat=Math.hypot(t.x-H.x,t.z-H.z);if(flat<R)drop=Math.max(drop,H.y-t.y-Math.sqrt(R*R-flat*flat))}
  S.drop=drop=Math.max(drop,(S.drop||0)*Math.exp(-dt*9));if(drop>.0005){S.hip.y-=Math.min(.12,drop);fk()}legs()};
 // bend the knees so that each held foot is where it should be
 const legs=()=>{
  for(const[k,s]of[['L','Left'],['R','Right']]){const F=feet[k];if(!F.k)continue;const U=ix[s+'UpLeg'],K=ix[s+'Leg'],A=ix[s+'Foot'],G=ix[s+'ToeBase'],l1=J[K].distanceTo(J[U]),l2=J[A].distanceTo(J[K]);c.copy(F.go).sub(P[U]);const D=Math.min(c.length(),(l1+l2)*.9995);u.copy(c).normalize();d.copy(P[K]).sub(P[U]);S.knee?d.add(S.knee):d.z+=.04;d.addScaledVector(u,-d.dot(u)).normalize();const co=Math.max(-1,Math.min(1,(l1*l1+D*D-l2*l2)/(2*l1*D)));e.copy(u).multiplyScalar(l1*co).addScaledVector(d,l1*Math.sqrt(1-co*co));
   const aim=(q,v0,v1)=>Q[q].premultiply(a.setFromUnitVectors(v0.normalize(),v1.normalize()));aim(U,P[K].clone().sub(P[U]),e.clone());aim(K,J[A].clone().sub(J[K]).applyQuaternion(Q[K]),u.clone().multiplyScalar(D).sub(e));
   for(const[q,r]of[[A,F.pitch],[G,F.toe]]){a.setFromAxisAngle(Y,F.yaw).multiply(b.setFromAxisAngle(X,r));if(a.dot(Q[q])<0)a.set(-a.x,-a.y,-a.z,-a.w);if(F.k>.995)Q[q].copy(a);else Q[q].slerp(a,F.k)}}};
 // In deep water: lay the whole body over (swim.mjs says how far), then take hands and feet to where the stroke has them
 const RQ=new T.Quaternion(),tw=new T.Quaternion(),one=new T.Quaternion();
 const loose=()=>S.swim?.w>.01?S.swim:S.leap?.w>.01?S.leap:null; // in the water, or in the air
 const swimming=()=>{const w=loose(),o=w&&w.pose;if(!o)return;RQ.setFromAxisAngle(X,o.lean).multiply(tw.setFromAxisAngle(Y,o.roll));a.copy(one).slerp(RQ,w.w);const lay=a.clone();
  for(let q=0;q<N;q++){Q[q].premultiply(lay)}
  // the head stays up and looks ahead, and turns less than the chest
  b.setFromAxisAngle(X,o.head*w.w).multiply(tw.setFromAxisAngle(Y,o.turn*w.w));c.set(1,0,0).applyQuaternion(lay);tw.setFromAxisAngle(c,o.head*w.w);d.set(0,1,0).applyQuaternion(lay);b.setFromAxisAngle(d,o.turn*w.w);
  for(const[n,k]of[['Neck1',.45],['Head',1]])if(ix[n]!==undefined)Q[ix[n]].premultiply(e4.copy(one).slerp(b,k)).premultiply(e4.copy(one).slerp(tw,k));
  S.hip.y+=(o.hipY-S.hip.y)*w.w;S.hip.z+=(o.hipZ-S.hip.z)*w.w;S.fix=0;S.was=null},e4=new T.Quaternion();
 const afloat=()=>{const w=loose(),o=w.pose;if(!o)return;const k=w.w;RQ.setFromAxisAngle(X,o.lean).multiply(tw.setFromAxisAngle(Y,o.roll));
  for(const[s,n]of[['L','Left'],['R','Right']]){const r=w['arm'+s]=w['arm'+s]||{p:new T.Vector3(),pole:new T.Vector3()},x=s==='L'?1:-1;r.w=k*(1-S.reach[s].w);r.p.set(...o.hands[s]).applyQuaternion(RQ).add(P[ix[n+'Arm']]);r.pole.set(x*.9,-.55+.75*w.prone,-.5-.35*w.prone).applyQuaternion(RQ);
   const F=feet[s],A=P[ix[n+'Foot']];F.k=k;F.down=false;F.go=F.go||new T.Vector3();c.set(...o.feet[s].at).applyQuaternion(RQ).add(P[ix[n+'UpLeg']]);F.go.lerpVectors(A,c,k);F.pitch=F.toe=o.lean*k+o.feet[s].pitch;F.yaw=x*.12}
  S.knee=(S.knee||new T.Vector3()).set(0,0,.35).applyQuaternion(RQ);legs()};
 onPeople(D=>{const w=D.W[n]||D.W.p0,H=D.H;B=H.bones;N=B.length;raw=D.q;hipRaw=D.hip;clips=D.C;J=w.J.map(q=>new T.Vector3(...q));k0=J[0].y/H.who[0].J[0][1];S.walkLength=stride(clips.walk)*k0;S.runLength=stride(clips.run)*k0;Q=B.map(()=>new T.Quaternion());P=B.map(()=>new T.Vector3());ix=Object.fromEntries(B.map((q,i)=>[q[0],i]));solid(w.g[0],ix,J);feet=S.feet=Object.fromEntries([['L','Left'],['R','Right']].map(([k,s])=>{const f=J[ix[s+'Foot']],t=J[ix[s+'ToeBase']];return[k,makePlant({ankle:f.y,toe:[t.x-f.x,t.y-f.y,t.z-f.z],heel:heelOf(w.g[0],f)},k)]}));out=new Float32Array(N*12);tex=new T.DataTexture(out,N*3,1,T.RGBAFormat,T.FloatType);
  const m=light(material({...w,bones:tex},{actor:1,blink:1,wet:S.wet={a:{value:new T.Vector4()},v:{value:new T.Vector3()},c:{value:1e9}}})),i=new T.InstancedMesh(w.g[0],m,1);i.setMatrixAt(0,new T.Matrix4());i.setColorAt(0,new T.Color(shirt));i.receiveShadow=true;i.frustumCulled=false;i.userData.keep=i.userData.move=1;S.mesh=i;
  // his shadow: the same body laid flat along the sun
  const sm=material({...w,bones:tex},{actor:1,shade:S.sun={value:new T.Vector3(.4,.6,.3)},rs:S.rs={value:new T.Vector2(1,1)}}),sh=new T.InstancedMesh(w.g[1],sm,1);sh.setMatrixAt(0,new T.Matrix4());sh.frustumCulled=false;sh.renderOrder=2;sh.userData.keep=sh.userData.move=1;S.shade=sh;sh.onBeforeRender=r=>{const t=r.getRenderTarget();t?S.rs.value.set(t.width,t.height):r.getDrawingBufferSize(S.rs.value)};
  const[g,f]=foot(),p=new T.Mesh(g,f);p.position.y=.014;p.renderOrder=1;S.pool=p;o.add(i,sh,p);S.ready=true;S.step&&S.step(0,0)});
 // v: how fast he is going in metres a second
 S.step=(dt,v)=>{if(!S.ready)return;S.t+=dt;
  // setting off: begin where the legs pass each other, as they stand, and step out from there
  if(!S.plant&&v>.04&&S.v<.08)S.ph=.8;
  advanceBody(S,dt,v,S.walkLength,S.runLength);
  const rn=S.running,mv=S.moving;S.hip.set(0,0,0);for(const q of Q)q.set(0,0,0,0);
  const si=S.sit;let first=1;const go=(nm,t,w)=>{if(w>.001){add(clips[nm],t,w,first);first=0}};go('idle0',S.t,(1-mv)*(1-si));go('walk',S.ph*clips.walk[2]/clips.walk[3],mv*(1-rn)*(1-si));go('run',(S.ph+runOffset)*clips.run[2]/clips.run[3],mv*rn*(1-si));go('idle3',S.t,si);for(const q of Q)q.normalize();
  // a hello: an arm does the wave while the rest of him carries on, and his head comes around to whoever it is for
  const hi=clips.wave;if(S.hello>=0&&hi){const T0=(hi[2]-1)/hi[3];S.hello+=dt;const k=waveWeight(S.hello,T0);if(S.hello>=T0)S.hello=-1;else if(k>0&&!S.reach[lefty?'L':'R'].to){const f=Math.min(hi[2]-1.001,S.hello*hi[3]),i=Math.floor(f),r0=(hi[1]+i)*N*4,r1=r0+N*4;
   for(const n of HELLO){const q=ix[n],to=lefty?ix[n.replace('Right','Left')]:q,g=r=>[raw[r+q*4+1],raw[r+q*4+2],raw[r+q*4+3],raw[r+q*4]];a.set(...g(r0)).normalize().slerp(b.set(...g(r1)).normalize(),f-i);if(lefty)a.set(a.x,-a.y,-a.z,a.w);if(a.dot(Q[to])<0)a.set(-a.x,-a.y,-a.z,-a.w);Q[to].slerp(a,k)}}}
  {const to=S.hello>=0?Math.max(-1.1,Math.min(1.1,S.face||0)):0;S.look=(S.look||0)+(to-(S.look||0))*Math.min(1,dt*5);if(Math.abs(S.look)>.004){Q[ix.Neck1].premultiply(a.setFromAxisAngle(Y,S.look*.4));Q[ix.Head].premultiply(a.setFromAxisAngle(Y,S.look))}}
  // Subtle start/brake weight shift. Scripted reaches and seated poses take priority.
  const free=!S.bare&&!S.twist&&!S.limp&&!S.reach.R.to&&!S.reach.L.to&&!S.lean;
  const tilt=free?S.inertia*(1-si):0;
  if(S.lean||tilt){a.setFromAxisAngle(d.set(1,0,0),S.lean+tilt);for(let q=0;q<N;q++)if(!/Leg|Foot|Toe|Hips/.test(B[q][0]))Q[q].premultiply(a)}if(S.nod||tilt){a.setFromAxisAngle(d.set(1,0,0),S.nod-tilt*.7);Q[ix.Head].premultiply(a)}
  // twist: the chest turned to the side, as when aiming a long gun
  if(S.twist)for(let q=0;q<N;q++){const n=B[q][0],k=/Hips|Leg|Foot|Toe|Head/.test(n)?0:n==='LowerBack'?.35:/^(Spine|Neck1)$/.test(n)?.7:1;if(k)Q[q].premultiply(a.setFromAxisAngle(Y,S.twist*k))}
  // going down: knees and hips give way, arms fly up, the head drops
  if(S.limp){const f=S.limp;for(let q=0;q<N;q++){const n=B[q][0],s=/^Left/.test(n)?1:-1,g=/UpLeg/.test(n)?-.55:/Leg|Foot|Toe/.test(n)?.75:0;if(g)Q[q].premultiply(a.setFromAxisAngle(d.set(1,0,0),g*f*(s>0?1:.7)));else if(/Arm|Hand|Finger/.test(n))Q[q].premultiply(a.setFromAxisAngle(d.set(0,0,1),s*f*(/ForeArm|Hand|Finger/.test(n)?1.25:.9)));else if(n==='Head')Q[q].premultiply(a.setFromAxisAngle(d.set(1,0,0),.35*f))}}
  for(const q of['R','L']){const r=S.reach[q];r.w+=(r.to-r.w)*Math.min(1,dt*(r.k||9))}const lo=loose();swimming();fk();if(lo)afloat();else{S.knee=null;if(dt>0&&!S.ride)(S.plant?planted:footing)(dt,v)}fk();arm('Right',S.reach.R);arm('Left',S.reach.L);if(lo){arm('Right',lo.armR);arm('Left',lo.armL)}fk();
  for(let q=0;q<N;q++){M.makeRotationFromQuaternion(Q[q]);c.copy(J[q]).applyMatrix4(M);M.setPosition(P[q].x-c.x,P[q].y-c.y,P[q].z-c.z).premultiply(TURN);const m=M.elements,z=q*12;for(let r=0;r<3;r++)for(let w=0;w<4;w++)out[z+r*4+w]=m[w*4+r]}
  // bare: seen through his own eyes, so there is no head in the way
  if(S.bare)for(const n of['Head','Neck1']){const z=ix[n]*12,o=ix.Spine1;out.fill(0,z,z+12);out[z+3]=-P[o].x;out[z+7]=P[o].y-.1;out[z+11]=-P[o].z}tex.needsUpdate=true;
  // what is in his right hand sits in the palm; the pack rides on his upper back
  const h=ix.RightHand,g=ix.RightFingerBase;c.copy(P[h]).lerp(P[g],.95);hand.position.set(-c.x,c.y,-c.z);hand.quaternion.copy(HALF);const q=ix.Spine1;M.makeRotationFromQuaternion(Q[q]);c.copy(J[q]).applyMatrix4(M);M.setPosition(P[q].x-c.x,P[q].y-c.y,P[q].z-c.z).premultiply(TURN);M.decompose(back.position,back.quaternion,back.scale)};
 S.bones=()=>({P,Q,ix,J,out});
 // a point of the world in his own space
 S.local=v=>{o.updateMatrixWorld();const q=o.worldToLocal(v.clone());return q.set(-q.x,q.y,-q.z)};
 S.grab=(s,p,k,dir,rot)=>{const r=S.reach[s];if(p){r.p.copy(p);r.to=1;r.dir=dir;r.rot=rot}else r.to=0;r.k=k||9};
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
