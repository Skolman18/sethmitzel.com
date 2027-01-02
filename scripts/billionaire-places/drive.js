import {springs,suspension,wheelbase} from '../bay-vehicles/dynamics.mjs';
import * as T from 'three';
import {onModels,carM,LOT,lift} from './bay2/look/models.js';
import {makeCrash,meet,KINDS} from './crash.js';
import {makeTraffic} from './traffic.js';
// Driving for walk mode. Any car on the map can be taken, it goes anywhere there is ground, and it stays where you leave it. The camera (in walk.js) rides above and behind. Damage and the look of a car are in crash.js.
//   W.roads = {lines:[[points,half width]], discs:[[x,z,r]], rects:[[ox,oz,cos,sin,u0,u1,v0,v1]]}
//   W.nocar(x,z,y) -> true where a car may not go (docks, water, inside a store)
const EDGE=.3,TOP=47,ROUGH=26,BACK=7,CORNER=8.5,G9=9.8; // TOP: 105 mph on the street (the quick kinds go faster). ROUGH: top speed off the pavement. CORNER: holding a turn eases the car down to this
export function makeDrive(W,root,look){
 const N=W.roads,p=new T.Vector3(),clamp=(x,a,b)=>Math.max(a,Math.min(b,x));let yaw=0,v=0,st=0,gy=0,has=false,held=0,gone=0,X9=null,moved=0; // X9: the crash system, once the models are in
 let sx=0,sz=0,sw=0; // sideways push and spin left over from a hit
 // your own red truck, for when no car is close by
 const fresh=()=>({own:1,n:'truck',k:KINDS.truck,col:'#7d1218',x:1e6,y:0,z:1e6,yaw:0});let own=fresh(),me=own,D=KINDS.truck,TF=null; // TF: the cars that drive themselves
 // every car on the map by 16 m square. Places are worked out the first time they are needed
 const BIN=new Map(),key=(x,z)=>Math.floor(x/16)+','+Math.floor(z/16),bin=e=>{e.b=key(e.x,e.z);BIN.has(e.b)||BIN.set(e.b,[]);BIN.get(e.b).push(e)},unbin=e=>{const b=BIN.get(e.b);if(b&&b.includes(e))b.splice(b.indexOf(e),1)};let done=0,ox=0,oz=0,grace=true; // ox, oz: where you got in
 const all=()=>{if(done<LOT.length){root.updateMatrixWorld(true);const I=root.matrixWorld.clone().invert(),m=new T.Matrix4(),q=new T.Vector3(),d=new T.Vector3();for(;done<LOT.length;done++){const e=LOT[done],a=e.a;m.multiplyMatrices(I,e.par.matrixWorld);q.set(a[0],a[1],a[2]).applyMatrix4(m);d.set(-Math.sin(a[3]||0),0,-Math.cos(a[3]||0)).transformDirection(m);Object.assign(e,{x:q.x,y:q.y,z:q.z,yaw:Math.atan2(-d.x,-d.z),k:KINDS[e.n]});bin(e)}}return BIN};
 const around=(x,z,r,f)=>{const B=all();for(let i=Math.floor((x-r)/16);i<=Math.floor((x+r)/16);i++)for(let j=Math.floor((z-r)/16);j<=Math.floor((z+r)/16);j++)for(const e of B.get(i+','+j)||[])if(f(e))return e;return null};
 const inCar=(x,z,w=.98)=>around(x,z,3.2,e=>{if(e===me&&has)return false;const X=x-e.x,Z=z-e.z,c=Math.cos(e.yaw),s=Math.sin(e.yaw);return Math.abs(X*c-Z*s)<w&&Math.abs(X*s+Z*c)<KINDS[e.n].l+.25});
 // how far inside a car a person at x,z would be, 0 when clear of them all. From the roof up there is nothing in the way
 const deep=(x,z,y)=>{let m=0;around(x,z,5,e=>{if(e===me&&has||!e.k||y>e.y+e.k.roof-.35||y<e.y-1.7)return false;const X=x-e.x,Z=z-e.z,c=Math.cos(e.yaw),s=Math.sin(e.yaw);m=Math.max(m,Math.min(e.k.w+.24-Math.abs(X*c-Z*s),e.k.l+.2-Math.abs(X*s+Z*c)));return false});return m};
 // the car within r, and of several the one you are facing
 const near=(x,z,r,a)=>{let b=null,m=1e9;around(x,z,r,e=>{const X=e.x-x,Z=e.z-z,d=Math.hypot(X,Z),q=a==null?d:d*(1.6+(X*Math.sin(a)+Z*Math.cos(a))/(d||1));if(d<r&&q<m){m=q;b=e}return false});return b};
 // the car a line of sight meets first: o, d in map space
 const pick=(o,d,far)=>{let b=null,m=far;for(const L of all().values())for(const e of L){if(e===me&&has)continue;const X=e.x-o.x,Y=e.y+.85-o.y,Z=e.z-o.z,t=X*d.x+Y*d.y+Z*d.z;if(t<0||t-4>m||X*X+Y*Y+Z*Z-t*t>12)continue;const c=Math.cos(e.yaw),s=Math.sin(e.yaw),O=[-(X*c-Z*s),-Y,-(X*s+Z*c)],R=[d.x*c-d.z*s,d.y,d.x*s+d.z*c],H=[1.12,1.0,KINDS[e.n].l+.25];let a=0,q=m;for(let i=0;i<3;i++){const u=(-H[i]-O[i])/R[i],w=(H[i]-O[i])/R[i];a=Math.max(a,Math.min(u,w));q=Math.min(q,Math.max(u,w))}if(a<=q&&a<m){m=a;b=e}}
  if(b)for(let t=1;t<m-3;t+=.4)if(o.y+d.y*t<b.y+5&&W.solid(o.x+d.x*t,o.z+d.z*t))return null;return b};
 const seg=(P,x,z)=>{let m=1e18,b=null;for(let i=1;i<P.length;i++){const a=P[i-1],c=P[i],dx=c[0]-a[0],dz=c[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1))),X=a[0]+dx*t,Z=a[1]+dz*t,d=(X-x)**2+(Z-z)**2;if(d<m){m=d;b=[X,Z,dx,dz]}}b[4]=Math.sqrt(m);return b};
 // the pavement under a point: null when there is none, else which way the street runs (or true on a lot or a turnaround)
 const street=(x,z)=>{let o=1e9,r=null;for(const[P,w]of N.lines){const q=seg(P,x,z),e=q[4]-w-EDGE;if(e<=0&&e<o){o=e;r=q}}if(r)return r;for(const[a,b,k]of N.discs)if(Math.hypot(x-a,z-b)<=k)return true;for(const[a,b,c,s,u0,u1,v0,v1]of N.rects){const X=x-a,Z=z-b,u=c*X+s*Z,w=c*Z-s*X;if(u>=u0&&u<=u1&&w>=v0&&w<=v1)return true}return null};
 // points around the car that are against something solid (in car space). A car that starts out touching a wall may leave, but not push further in
 const RIM=k=>k.rim||(k.rim=[-1,-.5,0,.5,1].flatMap(l=>(Math.abs(l)===1?[-.72,0,.72]:[-.88,.88]).map(w=>[w,l*(k.l-.12)])));
 const touch=(x,z,a,cars,list,K=D)=>{const s=Math.sin(a),c=Math.cos(a);let n=0;for(const[w,l]of RIM(K)){const X=x+c*w+s*l,Z=z-s*w+c*l;if(W.solid(X,Z)||cars&&inCar(X,Z)){n++;list&&list.push([w,l])}}return n};
 const G=(x,z,y)=>{const h=W.at(x,z,y);return h===undefined?look(x,z,y):h},high=(x,z,y)=>G(x,z,y)??y;
 // a car gets its own body the first time it is driven or hit
 const wake=e=>{if(e.v)return e.v;all();if(!e.own){e.stow?e.stow():lift(root,e.x,e.z)}e.v=X9.make(e.n,e.col);Object.assign(e,{vx:0,vz:0,w:0,tilt:0,bank:0});root.add(e.v.g);X9.pose(e.v,e);return e.v};
 const go=(x,y,z,a)=>{p.set(x,y,z);gy=y;yaw=a;v=st=held=sx=sz=sw=0;me.tilt=me.bank=me.lean=0;me.spring=springs();street0=true;has=true;gone=0;ox=x;oz=z;grace=true;me.v.g.visible=true};
 const leave=()=>{if(!has)return;Object.assign(me,{x:p.x,y:p.y+.07,z:p.z,yaw,vx:sx-Math.sin(yaw)*v,vz:sz-Math.cos(yaw)*v,w:sw});if(Math.hypot(me.vx,me.vz)>.3)roll.add(me);bin(me);has=false;v=0;me.v.U.brake.value=0;me.v.U.drv.value=0;window.SHADE&&SHADE()};
 const take=e=>{if(!X9)return false;leave();all();TF&&TF.free(e);e.halt=0;if(e.b)unbin(e);roll.delete(e);wake(e);me=e;D=e.k;const h=W.at(e.x,e.z,e.y);go(e.x,h??e.y-.07,e.z,e.yaw);me.tilt=e.tilt||0;draw(0);window.SHADE&&SHADE();return true};
 // put the car in the right-hand lane of the nearest street, facing the way you were looking
 // after a really big crash: some cars are done for, but most still limp for a while. Rolled once per crash, and again when a limping car is hit hard
 const wrecked=F=>{const o=F.W.filter(w=>w.off).length,f=F.W.filter(w=>w.flat&&!w.off).length;if(F.dmg<1&&o<2&&o+f<3)return false;if(o>2)return true;const R=Math.random;if(F.life===undefined)F.life=R()<.26+.14*clamp(F.dmg-1,0,1.4)?0:250+R()*1500;else if(F.life>0&&(F.dmg>F.at+.35||o>F.lost))F.life=R()<.38?0:F.life*(.3+R()*.5);else return F.life<=0;F.at=F.dmg;F.lost=o;return F.life<=0};
 const place=(x,z,a)=>{if(!X9)return false;if(!has){if(own.v&&(own.v.dmg>.3||own.v.flats))own=fresh();take(own)} /* a beat-up one stays where it is and you get another */let b=null;for(const[P]of N.lines){const q=seg(P,x,z);if(!b||q[4]<b[4])b=q}let t=Math.atan2(-b[2],-b[3]);if(Math.cos(t-a)<0)t+=Math.PI;const l=Math.hypot(b[2],b[3])||1;let X=b[0],Z=b[1];gy=W.flat;
  for(const s of[0,8,-8,16,-16,24,-24,32]){const u=b[0]-Math.sin(t)*s+Math.cos(t)*1.9,w=b[1]-Math.cos(t)*s-Math.sin(t)*1.9;if(street(u,w)&&!touch(u,w,t,1)){X=u;Z=w;break}}go(X,high(X,Z,W.flat),Z,t);draw(0)};
 const draw=mv=>{me.v.U.drv.value=has?1:0;const q=street0?0:Math.min(1,Math.abs(v)/12)*.012,f=me.v.flats?Math.min(1,Math.abs(v)/6)*.012:0;gone+=Math.abs(mv);X9.pose(me.v,{x:p.x,y:p.y+.07,z:p.z,yaw,st,mv,tilt:me.tilt+Math.sin(gone*1.9)*q+Math.sin(gone*2.6)*f,bank:me.bank+Math.sin(gone*1.3+1)*q,pitch:me.spring?.pitch,lean:me.lean,sp:Math.abs(v),yr:v*Math.tan(st)/wheelbase(D)+sw})};let side=1,back=0,jam=0,street0=true,tk=0;const lev=[0,0,0,0];
 const free=(x,z,a,n)=>{const w=W.at(x,z,gy),h=w===undefined?look(x,z,gy):w;if(h===null){if(!grace||G(p.x,p.z,gy)!==null)return false}else if(h-gy>(w===undefined||W.at(p.x,p.z,gy)===undefined?1.3:.6)||gy-h>1.7)return false;const s=Math.sin(a)*D.l,c=Math.cos(a)*D.l;if(W.nocar&&(W.nocar(x,z,h??gy)||W.nocar(x-s,z-c,h??gy)||W.nocar(x+s,z+c,h??gy))&&!(grace&&W.nocar(p.x,p.z,gy)))return false;return touch(x,z,a)<=n};
 // --- cars hitting cars. Each one is a rigid box with its real weight; the hit is worked out where they touch
 const roll=new Set(),pairs=new Map(),I=k=>k.m*(k.l*k.l+k.w*k.w)/2.6,loc=(o,x,z)=>{const c=Math.cos(o.yaw),s=Math.sin(o.yaw),X=x-o.x,Z=z-o.z;return[X*c-Z*s,X*s+Z*c]},dir=(o,x,z)=>{const c=Math.cos(o.yaw),s=Math.sin(o.yaw);return[x*c-z*s,0,x*s+z*c]};
 const face=(k,q)=>{const a=k.w-Math.abs(q[0]),b=k.l-Math.abs(q[1]);return b<a?(q[1]<0?'F':'B'):q[0]<0?'L':'R'},skin=(k,f,q,y)=>f==='F'?[q[0],y,-k.l]:f==='B'?[q[0],y,k.l]:[f==='L'?-k.w:k.w,y,q[1]];
 // rub two surfaces: carry the scrape on from where it was a moment ago
 const rub=(o,q,sp,col,y)=>{const f=face(o.k,q),a=skin(o.k,f,q,y),L=o.v.last[f];if(L&&moved-L.t<.25){const d=Math.hypot(a[0]-L.p[0],a[2]-L.p[2]);if(d>.03){if(d<1.6)X9.scrape(o.v,f,L.p,a,.34,clamp(sp/9,.1,1),col);o.v.last[f]={p:a,t:moved,y}}else L.t=moved}else o.v.last[f]={p:a,t:moved}};
 const bang=(a,b)=>{const m=meet(a,b);if(!m)return false;const[nx,nz]=m.n,ra=[m.x-a.x,m.z-a.z],rb=[m.x-b.x,m.z-b.z],ux=a.vx+a.w*ra[1]-b.vx-b.w*rb[1],uz=a.vz-a.w*ra[0]-b.vz+b.w*rb[0],vn=ux*nx+uz*nz,tx=-nz,tz=nx,vt=ux*tx+uz*tz,Ia=I(a.k),Ib=I(b.k),ca=ra[1]*nx-ra[0]*nz,cb=rb[1]*nx-rb[0]*nz;
  if(vn<0){const e=vn<-2?.12:0,j=-(1+e)*vn/(1/a.k.m+1/b.k.m+ca*ca/Ia+cb*cb/Ib),jt=clamp(-vt/(1/a.k.m+1/b.k.m)*.6,-.42*j,.42*j),jx=nx*j+tx*jt,jz=nz*j+tz*jt;a.vx+=jx/a.k.m;a.vz+=jz/a.k.m;a.w+=(ra[1]*jx-ra[0]*jz)/Ia;b.vx-=jx/b.k.m;b.vz-=jz/b.k.m;b.w-=(rb[1]*jx-rb[0]*jz)/Ib;if(b.tr?j/b.k.m>1.2:j/b.k.m>.12){TF.free(b);roll.add(b)}if(a.tr&&j/a.k.m>1.2){TF.free(a);roll.add(a)}
   // the hit each car feels, as if it had run into a wall: the heavier the other one, the worse
   if(vn<-.9){wake(a);wake(b);const wide=clamp((m.c-1)/7,.1,1),y=.62+Math.random()*.12,V=(o,s)=>new T.Vector3(o.vx,.4,o.vz),s=-vn;for(const[o,q,sg]of[[a,b,1],[b,a,-1]]){const c=loc(o,m.x,m.z),d=dir(o,nx*sg,nz*sg);X9.strike(o.v,[c[0],y,c[1]],d,s*2*q.k.m/(a.k.m+b.k.m)*.62,V(o),wide,q.col)}}}
  if(Math.abs(vt)>.7){wake(a);wake(b);const k=(a.n+b.n).length,y=.6+(k%3)*.08,s=Math.abs(vt);rub(a,loc(a,m.x,m.z),s,b.col,y);rub(b,loc(b,m.x,m.z),s,a.col,y)}
  // mirrors stick out past the sides and catch first
  for(const[o,q]of[[a,b],[b,a]])for(const s of[-1,1]){const M=o.k.mir,c=Math.cos(o.yaw),i=Math.sin(o.yaw),x=o.x+c*s*M[0]+i*M[2],z=o.z-i*s*M[0]+c*M[2],l=loc(q,x,z);if(Math.abs(l[0])<q.k.w+.06&&Math.abs(l[1])<q.k.l&&Math.hypot(ux,uz)>2){wake(o);X9.mirror(o.v,s<0?1:2,new T.Vector3(ux*.4,0,uz*.4))}}
  // ease them apart
  const wa=b.k.m/(a.k.m+b.k.m),d=Math.min(.25,m.d);if(vn<.3||m.d>.03){a.px=nx*d*wa;a.pz=nz*d*wa;b.x-=nx*d*(1-wa);b.z-=nz*d*(1-wa)}if(b!==me){if(b.b){unbin(b);bin(b)}if(b.v&&!b.tr)roll.add(b)}return true};
 const crowd=(o,f)=>{const L=[];around(o.x,o.z,6.4,e=>{if(e!==o&&!(e===me&&has))L.push(e);return false});for(const e of L)f(e)};
 // the car you drive, as a box with a speed
 const mine={get k(){return D},get col(){return me.col},get v(){return me.v},get n(){return me.n}};
 const clash=()=>{const f=[-Math.sin(yaw),-Math.cos(yaw)];Object.assign(mine,{x:p.x,y:p.y,z:p.z,yaw,vx:f[0]*v+sx,vz:f[1]*v+sz,w:sw+v*Math.tan(st)/wheelbase(D)*.5,px:0,pz:0});const w0=mine.w;let any=false;crowd(mine,e=>{if(e.v===undefined){e.vx=e.vz=e.w=0}if(Math.abs(e.y-p.y)<2&&bang(mine,e))any=true});if(!any)return;
  v=mine.vx*f[0]+mine.vz*f[1];sx=mine.vx-f[0]*v;sz=mine.vz-f[1]*v;sw+=clamp(mine.w-w0,-4,4);if((mine.px||mine.pz)&&touch(p.x+mine.px,p.z+mine.pz,yaw)<=touch(p.x,p.z,yaw)){p.x+=mine.px;p.z+=mine.pz}};
 // cars that were knocked away: they slide, spin and stop the way tires grip, and hit whatever is in the way
 const coast=(o,dt)=>{const s=Math.sin(o.yaw),c=Math.cos(o.yaw);let f=-(o.vx*s+o.vz*c),l=o.vx*c-o.vz*s;const sp=Math.hypot(f,l),dr=(.5*Math.abs(f)+.72*Math.abs(l))/(sp||1)*G9*dt,k=sp>dr?1-dr/sp:0;o.vx*=k;o.vz*=k;const dw=4.2*dt;o.w=Math.abs(o.w)>dw?o.w-Math.sign(o.w)*dw:0;const x=o.x+o.vx*dt,z=o.z+o.vz*dt,a=o.yaw+o.w*dt,y=G(x,z,o.y),H=[];
  const n0=touch(o.x,o.z,o.yaw,0,null,o.k),n1=touch(x,z,a,0,H,o.k);if(y===null||W.nocar&&W.nocar(x,z,y)||n1>n0){const q=Math.hypot(o.vx,o.vz);if(n1>n0&&q>1.2)wall(o,H,q);o.vx*=-.14;o.vz*=-.14;o.w*=-.3}else{if(o.b)unbin(o);o.x=x;o.z=z;o.yaw=a;bin(o);if(Math.abs(y-o.y)<1.5)o.y+=(y+.07-o.y)*Math.min(1,dt*10)}
  crowd(o,e=>{if(e.v===undefined){e.vx=e.vz=e.w=0}bang(o,e);if(o.px){o.x+=o.px;o.z+=o.pz;o.px=o.pz=0}});X9.pose(o.v,{...o,st:0,mv:f*dt*.25,sp:Math.hypot(o.vx,o.vz),yr:o.w});return Math.hypot(o.vx,o.vz)>.03||Math.abs(o.w)>.03};
 // a car against a wall, a post or a tree: H is the list of its points that are touching
 const wall=(o,H,sp,glance)=>{if(!H.length)return;let x=0,z=0;for(const q of H){x+=q[0];z+=q[1]}x/=H.length;z/=H.length;const end=Math.abs(z)>o.k.l*.74,d=end?[-Math.sign(x)*(Math.abs(x)>.5?.3:0),0,-Math.sign(z)]:[-Math.sign(x)||1,0,0],l=Math.hypot(...d);X9.strike(o.v,[x,.66,z],d.map(q=>q/l),sp,new T.Vector3(o.vx||0,.5,o.vz||0),clamp((H.length-1)/2,.12,1),'#8d867a')};
 onModels(m=>{X9=makeCrash({root,GG:Object.assign(m,{mat:carM}),at:(x,z,y)=>G(x,z,y),solid:W.solid});ready.splice(0).forEach(f=>f());(window.requestIdleCallback||setTimeout)(()=>X9.warm())});const ready=[];
 return{wrecked,p,near,deep,pick,take,body:e=>{if(X9){all();if(!e.own||e.v)wake(e)}return e.v},side:(e,x,z)=>{const c=Math.cos(e.yaw),s=Math.sin(e.yaw);return[e.x+c*x+s*z,e.z-s*x+c*z]},clear:(x,z,w=.5)=>!W.solid(x,z)&&!inCar(x,z,w),when:f=>X9?f():ready.push(f),get ok(){return!!X9},get steer(){return st},get yaw(){return yaw},get v(){return v},set v(q){v=q},setYaw(a){yaw=a;gy=p.y},get has(){return has},get car(){return me},get list(){all();return LOT},get rolling(){return roll.size},get traffic(){return TF},state(){const F=me.v;if(!has||!F)return'';const o=F.W.filter(w=>w.off).length,f=F.W.filter(w=>w.flat&&!w.off).length;return wrecked(F)?'Wrecked. Get out and find another car':F.life>0?'Limping along':F.dmg>.65||o?'Barely driving':f?'Flat tire':F.dmg>.3?'Running rough':''},get crash(){return X9},say:e=>e.k.say,place,hide(){leave()},park(){st=0;draw(0);leave()},
  // where you stand after getting out: the driver's side, or whichever spot is clear
  exit(){for(const r of[1.9,2.6,3.8,5.5,8])for(const[a,b]of[[-1,0],[1,0],[-.8,.8],[.8,.8],[0,1],[0,-1],[-.8,-.8],[.8,-.8]]){const A=a*r,B=b*Math.max(r,D.l+1),x=p.x+Math.cos(yaw)*A+Math.sin(yaw)*B,z=p.z-Math.sin(yaw)*A+Math.cos(yaw)*B,h=G(x,z,p.y);if(h!=null&&!W.solid(x,z)&&!inCar(x,z,1.2)&&!(W.nocar&&W.nocar(x,z,h)))return[x,z,h]}return[p.x,p.z]},
  // everything that moves on its own: runs whether you are driving or on foot. True while something is still moving
  tick(dt,eye,foot){if(!X9)return false;dt=Math.min(dt,.05);moved+=dt;all();TF||(TF=makeTraffic({N,root,at:(x,z,y)=>G(x,z,y),wake,X9,bin,unbin,blocked:(x,z,w,e)=>{if(has&&e!==me){const X=x-p.x,Z=z-p.z,c=Math.cos(yaw),s=Math.sin(yaw);if(Math.abs(X*c-Z*s)<w+.5&&Math.abs(X*s+Z*c)<D.l+w)return me}return around(x,z,w+3.4,q=>{if(q===e||q===me&&has)return false;const X=x-q.x,Z=z-q.z,c=Math.cos(q.yaw),s=Math.sin(q.yaw);return Math.abs(X*c-Z*s)<w+.6&&Math.abs(X*s+Z*c)<KINDS[q.n].l+w})}}));TF.step(dt,eye,foot);for(const o of[...roll])if(!(o===me&&has)){if(!o.v)wake(o);if(!coast(o,dt)){o.vx=o.vz=o.w=0;roll.delete(o)}}return X9.tick(dt,eye)||roll.size>0},
  step(dt,gas,turn){
   // blocked while you hold a turn: the car does its own three-point turn, backing up a little with the wheel the other way, then going on
   if(!gas||!turn||wrecked(me.v))back=jam=0;else if(back>0){back-=dt;gas=-gas;turn=back>.75?0:-turn}else if((jam=Math.abs(v)<.5?jam+dt:0)>.2){back=1.6;jam=0}
   const prevSpeed=v,F=me.v,x0=p.x,z0=p.z,rev=gas<0&&v<.3,brk=gas*v<0&&Math.abs(v)>.3,on=street(p.x,p.z),off=F.W.filter(w=>w.off).length,flat=F.W.filter(w=>w.flat&&!w.off).length,dead=wrecked(F),hurt=clamp(F.dmg,0,1),top=Math.min((on?Math.max(TOP,D.top||0):ROUGH)*(1-.62*hurt),off>1?5:off?8:flat>1?11:flat?19:99);if(F.life>0)F.life-=Math.abs(v)*dt;if(dead)gas=0;else if(hurt>.6&&Math.sin(moved*2.9)+Math.sin(moved*6.7)>1.25)gas=Math.min(0,gas); // a badly hurt engine cuts out, then quits
   street0=!!on;
   held=turn?held+dt:0;const slow=held>.2&&v>CORNER; // holding a turn slows you for the corner by itself
   if(brk)v-=Math.sign(v)*Math.min(Math.abs(v),20*dt);else if(slow)v-=Math.min(v-CORNER,(9+v*.35)*dt);else if(gas&&v<top)v+=gas*(rev?back>0?8:5:11*(D.acc||1)*(1-.7*hurt)*(1-Math.max(0,v)/(top*1.06)))*dt;else v-=Math.sign(v)*Math.min(Math.abs(v),(1.6+Math.abs(v)*.16)*dt);if(v>top)v-=Math.min(v-top,9*dt);v=clamp(v,-BACK,Math.max(TOP,D.top||0));if(dead)v-=Math.sign(v)*Math.min(Math.abs(v),(3+off*3)*dt);F.U.brake.value=brk||slow&&v>CORNER+3?1.4:0;
   const lim=Math.min(.74,Math.atan(14*wheelbase(D)/Math.max(1,v*v)));st+=(turn*lim*(1-.42*hurt)-st)*-Math.expm1(-dt*(turn?9:12)*(1-.55*hurt));
   // bent steering drifts to one side and shakes; the worse the damage, the more you fight it
   if(hurt>.08&&Math.abs(v)>1)yaw+=(F.pull*.22*Math.min(1,Math.abs(v)/14)+Math.sin(gone*.9)*hurt*hurt*.10)*Math.sign(v)*dt;
   // with your hands off the wheel the car follows a bend in the street, and straightens up after a corner
   if(!turn&&on&&on!==true&&v>2&&hurt<.5){const q=street(p.x-Math.sin(yaw)*v*.45,p.z-Math.cos(yaw)*v*.45),r=q&&q!==true?q:on;let w=Math.atan2(-r[2],-r[3]);if(Math.cos(w-yaw)<0)w+=Math.PI;w=Math.atan2(Math.sin(w-yaw),Math.cos(w-yaw));if(Math.abs(w)<.5)yaw+=w*Math.min(1,dt*3)}
   if(F.flats)for(const w of F.W)if(w.flat&&w.front)yaw-=w.s*Math.min(16,v)*.022*dt; // a flat front tire pulls that way
   const n=Math.max(1,Math.ceil(Math.abs(v)*dt/.35)),h=dt/n,v0=Math.abs(v);let hit=touch(p.x,p.z,yaw),scr=0;for(let i=0;i<n&&v;i++){const a=yaw+v*Math.tan(st)/wheelbase(D)*h,l=v*h;let ok=false;
     // up against something: slide along it at the smallest angle that is clear. At speed only a glancing hit slides; the rest is a crash
     for(const o of v0>5?[0,.07,.15,.28]:[0,.07,.15,.28,.45,.7,1]){for(const g of o?turn?[o*Math.sign(turn*v)]:[o*side,-o*side]:[0]){const t=a+g,x=p.x-Math.sin(t)*l,z=p.z-Math.cos(t)*l;if(!free(x,z,t,hit))continue;const y=G(x,z,gy);p.x=x;p.z=z;yaw=t;if(y!==null)gy=y;hit=Math.min(hit,touch(x,z,t));if(g){scr=Math.max(scr,Math.abs(g));side=Math.sign(g)}ok=true;break}if(ok)break}
     if(!ok||scr){const H=[],s=v0*(ok?Math.sin(scr)*.8:1);touch(p.x-Math.sin(a)*Math.sign(l)*(Math.abs(l)+.12),p.z-Math.cos(a)*Math.sign(l)*(Math.abs(l)+.12),a,0,H);if(H.length){Object.assign(me,{vx:-Math.sin(yaw)*v*.3,vz:-Math.cos(yaw)*v*.3});if(s>1.6&&!(F.wt>moved-.3)){F.wt=moved;wall(me,H,s)}else if(ok&&v0>1.5){const q=H[0];rub(me,[q[0],q[1]],v0,null,.66)}if(ok&&v0>3)for(const q of H)if(Math.abs(q[0])>.8&&Math.abs(q[1]-D.mir[2])<1)X9.mirror(F,q[0]<0?1:2,new T.Vector3(me.vx,0,me.vz))}}
     if(!ok){v=v0>3?-.12*v:0;break}p.y+=(gy-p.y)*Math.min(1,.12+Math.abs(l)*.9)}
   grace=grace&&Math.hypot(p.x-ox,p.z-oz)<9;if(scr)v*=1-Math.min(.5,scr*dt*9);
   // knocked sideways: slide it off as the tires bite
   if(sx||sz||sw){const x=p.x+sx*dt,z=p.z+sz*dt,a=yaw+sw*dt;if(free(x,z,a,hit)){p.x=x;p.z=z;yaw=a}else sx=sz=sw=0;const q=Math.hypot(sx,sz),d=7.5*dt,k=q>d?1-d/q:0;sx*=k;sz*=k;sw=Math.abs(sw)>5*dt?sw-Math.sign(sw)*5*dt:0}
   clash();
   // nose against a wall: turning swings the car around, easing off the wall as it needs to, so there is no need to back up
   if(Math.abs(v)<.6&&gas&&turn){const g=Math.sign(gas),a=yaw+turn*g*1.5*dt;for(const b of[0,.03,.08,.16]){const x=p.x+Math.sin(a)*b*g,z=p.z+Math.cos(a)*b*g;if(!free(x,z,a,Math.max(0,hit-(b?1:0))))continue;p.x=x;p.z=z;yaw=a;const y=G(x,z,gy);if(y!==null)gy=y;break}}
   tk++;const s=Math.sin(yaw),c=Math.cos(yaw),[f,b,L,R]=[[s*D.f,c*D.f],[s*D.b,c*D.b],[-c*D.x,s*D.x],[c*D.x,-s*D.x]].map(([X,Z],i)=>{const g=W.at(p.x+X,p.z+Z,gy);if(g!==undefined)return(lev[i]=(g??gy)-gy)+gy;if(tk%4===i)lev[i]=(look(p.x+X,p.z+Z,gy)??gy)-gy;return gy+lev[i]}),k=x=>clamp(x,-.5,.5);me.tilt+=(k(Math.atan2(f-b,wheelbase(D)))-me.tilt)*Math.min(1,dt*7);me.bank+=(k(Math.atan2(R-L,2*D.x))-me.bank)*Math.min(1,dt*7);const sprung=me.spring??=springs();
   suspension(sprung,D,(v-prevSpeed)/Math.max(dt,.001),v*v*Math.tan(st)/wheelbase(D),dt);
   me.lean=sprung.roll;
   const mv=Math.hypot(p.x-x0,p.z-z0)*Math.sign(v||1);draw(mv);return Math.abs(mv)}}}
