import * as T from 'three';
import {glow} from './models.js';
// How the gun sits in the hands: where it is held, how it jumps and settles, the slide, the bolt, and both hands following it.
// Places are metres in the player's own space: x to his left, y up from the floor, z ahead.
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),ez=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)},EYE=V(0,1.63,.10),X=V(1,0,0),Yy=V(0,1,0),Z=V(0,0,1);
export const MUZZLE=[null,V(0,.0375,.145),V(0,.056,.735),V(0,.051,.53)],PORT=[null,V(-.013,.05,.05),V(-.018,.062,.05),V(-.022,.054,.06)];
const HIP=[null,V(-.105,-.118,.50),V(-.105,-.172,.40),V(-.115,-.183,.42)],ADS=V(0,-.0597,.49),BAD=V(0,-.116,.415),CYC=.64;
export function makeHold({HERO,cam,root}){const A=HERO.A,rig=new T.Group(),G=[null,null,null],S={ads:0,wantAds:0,wall:0,run:0};rig.rotation.y=Math.PI;A.o.add(rig);let fit=null,arm=0,fist=null,open=null,t=0,draw=0,shot=9,sprint=0;
 // springs: back, up (turn), side turn, roll, and the lag behind the mouse
 const K={z:[0,0,520,26],x:[0,0,430,21],y:[0,0,300,20],r:[0,0,340,17],lx:[0,0,170,20],ly:[0,0,170,20]},spring=dt=>{const n=Math.max(1,Math.ceil(dt/.006)),h=dt/n;for(const k in K){const s=K[k];for(let i=0;i<n;i++){s[1]+=(-s[2]*s[0]-s[3]*s[1])*h;s[0]+=s[1]*h}}};
 const g=V(),q=new T.Quaternion(),q2=new T.Quaternion(),e=new T.Euler(0,0,0,'YXZ'),hp=[V(),V()],hq=[new T.Quaternion(),new T.Quaternion()],b=V(),yaw0=[0,0];
 const cyc=()=>{const u=(shot-.17)/CYC;return u<0||u>1?null:u};
 const place=(pitch,eye)=>{const k=arm,dr=ez(draw),low=1-dr;e.set(0,0,0);if(eye){b.copy(HIP[k]);if(cam.aspect<1)b.x*=.42;if(k!==2)b.lerp(k===3?BAD:ADS,ez(S.ads));const bob=(1-.8*S.ads)*Math.min(1,S.run/3),w=(1-.85*S.ads);g.copy(EYE).add(b);g.x+=Math.sin(t*7.6)*.010*bob+Math.sin(t*1.1)*.0022*w+K.lx[0]*.05*w;g.y+=-Math.abs(Math.sin(t*7.6))*.013*bob+Math.sin(t*1.7)*.0024*w-low*.34+K.ly[0]*.04*w;g.z+=-K.z[0]-low*.08-S.wall*.13;g.y-=S.wall*.05;e.x=K.x[0]*(1-.35*S.ads)-low*.9+S.wall*.75;e.y=K.y[0]+K.lx[0]*.30*w+(k===1?-.02:-.012)*w;e.z=(k===3?-.36*low+.022*bob*Math.sin(t*3.8):0)+K.r[0]+K.lx[0]*.22*w-(k===1?.045:.03)*w;q.setFromEuler(new T.Euler(-e.x,e.y,e.z,'YXZ'))}
  else{const c=Math.cos(pitch),s=Math.sin(pitch),pv=k===1?V(-.20,1.470,.02):V(-.185,1.425,-.02),f=(k===1?.475:.335)-K.z[0]*1.2-low*.16;g.copy(pv).add(V(0,s*f+c*.0,c*f));if(k!==1)g.y-=.035;g.y-=low*.30;g.x+=K.lx[0]*.02;q.setFromEuler(new T.Euler(-(pitch+K.x[0]*1.1-low*.8+S.wall*.7),K.y[0],K.r[0],'YXZ'))}
  // the bolt: a hand leaves the grip, lifts, pulls, pushes and turns it down again
  const u=k===2?cyc():null;hp[0].copy(fit[k===1?'pistolR':'rifleR'].p);hq[0].copy(fit[k===1?'pistolR':'rifleR'].q);if(u!=null){const m=Math.sin(Math.min(1,u*5)*1.5708)*Math.min(1,(1-u)*5),lift=u<.2?ez(u/.2):u>.8?1-ez((u-.8)/.2):1,back=u<.2||u>.8?0:u<.45?ez((u-.2)/.25):1-ez((u-.5)/.3),a=lift*.95;b.set(-.068*Math.cos(a)-.006,.056-.036+.062*Math.sin(a),-.069-back*.082);hp[0].lerp(b.add(V(-.020,-.030,-.105)),m);hq[0].premultiply(q2.setFromAxisAngle(Z,-.55*m));const B=G[2].userData.P.bolt;if(B){B.rotation.z=0;const r=-a;B.rotation.z=r;B.position.set(Math.sin(r)*.056,.056-Math.cos(r)*.056,-back*.082)}if(k===2){q.multiply(q2.setFromAxisAngle(Z,.10*m*Math.sin(u*3.14)));q.multiply(q2.setFromAxisAngle(X,.03*back))}}
  else if(G[2]){const B=G[2].userData.P.bolt;if(B&&B.rotation.z){B.rotation.z=0;B.position.set(0,0,0)}}
  const l=fit[k===1?'pistolL':'rifleL'];hp[1].copy(l.p);hq[1].copy(l.q);
  rig.children.forEach(o=>o.visible=o===G[k]);G[k].position.copy(g);G[k].quaternion.copy(q);
  for(const[i,s]of[[0,'R'],[1,'L']]){hp[i].applyQuaternion(q).add(g);hq[i].premultiply(q);A.grab(s,hp[i],draw<.3?12:40,null,hq[i])}};
 const S2={state:S,get rig(){return rig},EYE,
  badger(model){G[3]=model;model.visible=false;rig.add(model)},ready(L){fit=L.fit;for(const[i,n]of[[1,'pistol'],[2,'rifle']]){G[i]=L.make(n);G[i].visible=false;rig.add(G[i])}S2.close=L.close},get ok(){return!!fit},
  arm(i){if(i===arm&&(!fit||!i||fist))return;arm=i;draw=0;shot=9;S.ads=S.wantAds=0;for(const k in K)K[k][0]=K[k][1]=0;const M=A.mesh;if(M&&fit){if(!open&&M.geometry.attributes.position.count===34182){open=M.geometry;fist=S2.close(open)}if(fist)M.geometry=i?fist:open}A.twist=i>1?-.62:i===1?-.42:0;if(!i){A.grab('R',null);A.grab('L',null);A.reach.R.rot=A.reach.L.rot=null;A.nod=0;A.bare=false;A.push=0;A.o.scale.setScalar(1);rig.visible=false;if(A.pool)A.pool.visible=true}else rig.visible=true},
  // called by the walk before the body is worked out
  pose(_,pitch){if(!arm||!fit)return;const eye=!HERO.behind;A.bare=eye;A.push=eye?(arm>1?1:.2):.45;A.nod=eye?0:-pitch*.55;A.twist=arm>1?-.62:eye?0:-.42;place(pitch,eye)},
  fire(pow){shot=0;const s=()=>Math.random()*2-1,a=1-.35*S.ads;if(arm===3){K.z[1]+=1.08*a;K.x[1]+=1.54*a;K.y[1]+=s()*.38*a;K.r[1]+=(.46+s()*.65)*a}else if(arm===1){K.z[1]+=1.55*a;K.x[1]+=3.6*a;K.y[1]+=s()*.7*a;K.r[1]+=s()*1.5*a}else{K.z[1]+=2.3;K.x[1]+=4.3;K.y[1]+=s()*.8;K.r[1]+=(.8+s()*.7)*1.6}},
  turn(x,y){const f=v=>Math.max(-.06,Math.min(.06,v));K.lx[1]+=f(x)*28;K.ly[1]+=f(-y)*24},
  tick(dt){t+=dt*(.6+Math.min(1.1,S.run*.12));shot+=dt;spring(dt);draw=Math.min(1,draw+dt/(arm===2?.5:.34));S.ads+=(S.wantAds-S.ads)*Math.min(1,dt*13);if(!S.wantAds&&S.ads<.004)S.ads=0;glow.value=shot<.05?2.2*(1-shot/.05):0;const P=G[1]&&G[1].userData.P;if(P&&P.slide){const u=shot;P.slide.position.z=u<.018?-.036*u/.018:u<.05?-.036:u<.095?-.036*(1-(u-.05)/.045):0;P.trigger.position.z=u<.12?-.004:0}},
  // seen through your own eyes: the same body and arms, hung from the camera
  eyes(){if(!arm||!fit)return;const o=A.o;o.visible=true;o.quaternion.copy(cam.quaternion);o.position.set(-EYE.x,EYE.y,-EYE.z).applyQuaternion(cam.quaternion).negate().add(cam.position);o.position.y-=root.position.y;if(A.shade)A.shade.visible=false;if(A.pool)A.pool.visible=false},feet(){if(A.pool)A.pool.visible=true},
  at(P,out){G[arm].updateWorldMatrix(true,false);out.copy(P).applyMatrix4(G[arm].matrixWorld);out.y-=root.position.y;return out},get gun(){return G[arm]},get back(){const u=cyc();return u!=null&&u>.42}};return S2}
