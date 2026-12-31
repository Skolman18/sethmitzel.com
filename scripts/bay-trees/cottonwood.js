import * as T from 'three';
import {POSTS} from '../bay-jump/posts.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {thin} from '../billionaire-places/bay2/look/plants.js';
import {GFX} from '../billionaire-places/lite.js';
// Big old plains cottonwoods. Each form is grown: the trunk and its forks are given, then the limbs reach for the leaves until
// every mass of leaves has a twig in it. Sizes are metres for a 22 m tree.
//  - the tree itself is drawn by the page's usual batches, with a light copy for a distance
//  - close to a walker a second layer goes on top: raised bark, every twig, and the ground the wild ones stand on
const V=(x,y,z)=>new T.Vector3(x,y,z),UP=V(0,1,0),TILE=1.6,sm=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)};
const dice=s=>()=>(s=(s*16807)%2147483647)/2147483647;
// low V | tall upright | one leaning stem, high fork | three stems spreading
export const FORMS=[
 {seed:4177,R:.60,fork:1.7,lean:[.05,.03],stems:[[.42,1,.10,7.5],[-.40,1,-.16,6.6]],c:[0,13.2,0],r:[7.9,8,7.0],lumps:21},
 {seed:9043,R:.56,fork:4.6,lean:[-.02,.05],stems:[[.10,1,.05,7.4],[-.46,1,.22,5.2],[.52,1,-.30,4.8]],c:[.2,14.2,0],r:[6.4,8.6,6.2],lumps:21},
 {seed:2711,R:.52,fork:5.8,lean:[.20,.06],stems:[[.26,1,.12,5.6],[-.52,1,-.10,5.6]],c:[2.2,14,.5],r:[6.7,7.8,6.3],lumps:19},
 {seed:6151,R:.64,fork:3.0,lean:[-.06,-.04],stems:[[-.55,1,.18,6.4],[.16,1,-.42,7.2],[.60,1,.34,6]],c:[0,13.4,0],r:[7.8,7.8,7.5],lumps:23}];

const grow=o=>{const R=dice(o.seed),rr=(a,b)=>a+R()*(b-a),P=[],par=[],add=(p,k)=>{P.push(p);par.push(k);return P.length-1};
 let k=add(V(0,0,0),-1);const st=.55,n=Math.max(3,Math.round(o.fork/st));for(let i=1;i<=n;i++){const y=i*o.fork/n;k=add(V(o.lean[0]*y+Math.sin(y*.55+o.seed)*.05*y**.5,y,o.lean[1]*y+Math.cos(y*.5+o.seed)*.05*y**.5),k)}
 const fork=k;for(const[a,b,c,len]of o.stems){let j=fork,p=P[fork].clone(),d=V(a,b,c).normalize(),w=V(rr(-.05,.05),0,rr(-.05,.05));const m=Math.round(len/st);for(let i=0;i<m;i++){
   // out at first, then up, with a slow bend of its own
   d.add(V(0,.035,0)).add(w).normalize();if(i%4===3)w=V(rr(-.09,.09),rr(-.03,.03),rr(-.09,.09));p=p.clone().addScaledVector(d,st);j=add(p,j)}}
 // where the leaves are: uneven masses around the crown, with nothing between them
 const C=V(...o.c),L=[];for(let i=0;i<o.lumps;i++){const t=(i+.5)/o.lumps,ph=Math.acos(1-1.72*t),th=i*2.39996+rr(-.45,.45),q=rr(.60,.98);L.push({p:V(C.x+Math.sin(ph)*Math.cos(th)*o.r[0]*q,C.y+Math.cos(ph)*o.r[1]*q,C.z+Math.sin(ph)*Math.sin(th)*o.r[2]*q),r:rr(1.25,2.55),h:R()})}
 L.push({p:C.clone().add(V(rr(-1.5,1.5),1.5,rr(-1.5,1.5))),r:2.1,h:R()});
 const A=[];for(const l of L)for(let i=0;i<Math.round(11*l.r*l.r);i++){const y=rr(-1,1),a=R()*6.283,q=Math.sqrt(1-y*y),d=l.r*Math.cbrt(R());A.push({p:V(l.p.x+Math.cos(a)*q*d,l.p.y+y*d*.8,l.p.z+Math.sin(a)*q*d),l,k:0,d:1e9})}
 // limbs reach toward the nearest leaves. first: only nodes above the fork can sprout
 let from=0;const live=new Set(A);for(let it=0;it<70&&live.size;it++){
  for(const a of live)for(let i=from;i<P.length;i++){if(i<=fork&&i<n-1)continue;const d=a.p.distanceToSquared(P[i]);if(d<a.d){a.d=d;a.k=i}}
  from=P.length;const pull=new Map();for(const a of live){if(a.d>90)continue;const v=a.p.clone().sub(P[a.k]).normalize();pull.has(a.k)?pull.get(a.k).add(v):pull.set(a.k,v)}
  if(!pull.size)break;for(const[i,v]of pull){const back=par[i]<0?UP:P[i].clone().sub(P[par[i]]).normalize();v.normalize().addScaledVector(back,.55).add(V(rr(-.28,.28),rr(-.12,.24),rr(-.28,.28))).normalize();add(P[i].clone().addScaledVector(v,st*rr(.8,1.1)),i)}
  for(const a of live){let hit=false;for(let i=from;i<P.length;i++)if(a.p.distanceToSquared(P[i])<.62){hit=true;break}if(hit)live.delete(a)}}
 // a few bare ends past the leaves
 const kids=P.map(()=>[]);par.forEach((q,i)=>q>=0&&kids[q].push(i));const ends=P.map((_,i)=>i).filter(i=>!kids[i].length&&i>fork);ends.sort((a,b)=>P[b].distanceTo(C)-P[a].distanceTo(C));const bare=new Set();
 for(let e=0;e<16;e++){let j=ends[Math.floor(e*2.3)];if(j===undefined)break;let d=P[j].clone().sub(P[par[j]]).normalize();for(let i=0;i<3;i++){d.add(V(rr(-.35,.35),rr(0,.35),rr(-.35,.35))).normalize();j=add(P[j].clone().addScaledVector(d,.42),j);bare.add(j);if(i===1){const q=d.clone().add(V(rr(-.8,.8),rr(-.1,.5),rr(-.8,.8))).normalize();bare.add(add(P[j].clone().addScaledVector(q,.4),j))}}}
 // smooth the walk, count what each piece carries, and make it that thick
 const K=P.map(()=>[]);par.forEach((q,i)=>q>=0&&K[q].push(i));for(let t=0;t<2;t++){const O=P.map(p=>p.clone());for(let i=n+1;i<P.length;i++)if(K[i].length){const m=V(0,0,0);for(const c of K[i])m.add(O[c]);m.divideScalar(K[i].length);P[i].copy(O[i]).multiplyScalar(.5).addScaledVector(O[par[i]],.25).addScaledVector(m,.25)}}
 const N=P.map(()=>0);for(let i=P.length-1;i>=0;i--){if(!K[i].length)N[i]=1;if(par[i]>=0)N[par[i]]+=N[i]}const pw=Math.log(o.R/.013)/Math.log(N[0]);const r=N.map(c=>.013*c**pw);
 // wood does not pinch at a fork: each stem leaves the trunk nearly as thick, and thins slowly
 for(let i=1;i<P.length;i++){const q=par[i],main=K[q].every(e=>N[e]<=N[i]);if(i<=fork)r[i]=Math.max(r[i],o.R*(1-.05*P[i].y/1.0*.55));else r[i]=Math.min(r[q]*.985,Math.max(r[i],r[q]*(q===fork?(main?.88:.80):main?(r[q]>.2?.945:.875):.42)))}
 return{P,par,K,N,r,C,L,A,bare,o,R,rr}};

// chains of nodes, each along its thickest child
const chains=t=>{const out=[],go=s=>{for(const[a,b]of s){const c=a>=0?[a,b]:[b];let i=b;const next=[];while(t.K[i].length){const q=[...t.K[i]].sort((x,y)=>t.N[y]-t.N[x]);for(const e of q.slice(1))next.push([i,e]);i=q[0];c.push(i)}out.push(c);go(next)}};go([[-1,0]]);return out};
const seam=(g,m,n)=>{const N=g.attributes.normal;for(let i=0;i<m;i++){const a=i*(n+1),b=a+n,x=N.getX(a)+N.getX(b),y=N.getY(a)+N.getY(b),z=N.getZ(a)+N.getZ(b),l=Math.hypot(x,y,z)||1;N.setXYZ(a,x/l,y/l,z/l);N.setXYZ(b,x/l,y/l,z/l)}return g};
const skinOf=(p,u,ix)=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(u,2));g.setIndex(ix);g.computeVertexNormals();return g};
// a bent tube through points, with the bark kept in proportion on thin wood
const tube=(P,r,n)=>{const p=[],u=[],ix=[],m=P.length;let v=0;const wrap=Math.max(1,Math.round(6.283*r[0]/TILE));let X=V(1,0,0);
 P.forEach((c,i)=>{const d=P[Math.min(m-1,i+1)].clone().sub(P[Math.max(0,i-1)]).normalize();X=X.clone().addScaledVector(d,-X.dot(d));if(X.lengthSq()<1e-4)X=V(0,0,1).addScaledVector(d,-d.z);X.normalize();const Z=d.clone().cross(X);if(i)v+=c.distanceTo(P[i-1])*Math.min(5,wrap*TILE/(6.283*Math.max(r[i],.02)));
  for(let j=0;j<=n;j++){const a=-j/n*6.28319,o=c.clone().addScaledVector(X,Math.cos(a)*r[i]).addScaledVector(Z,Math.sin(a)*r[i]);p.push(o.x,o.y,o.z);u.push(j/n*wrap*TILE,v);if(i&&j){const e=i*(n+1)+j,b=e-n-1;ix.push(b-1,e-1,b,b,e-1,e)}}});return seam(skinOf(p,u,ix),m,n)};

// The foot of the tree. Around each root the trunk swells into a shoulder that runs out along the ground, bends, and sinks
const foot=(t,ch)=>{const R=dice(t.o.seed*3+1),rr=(a,b)=>a+R()*(b-a),K=[];let a=R()*6.283;const n=7+(R()*3|0);for(let i=0;i<n;i++){a+=6.283/n*rr(.62,1.38);K.push({a,A:rr(1.0,2.4)*(i%3===1?.5:1),w:rr(.13,.22),h:rr(.17,.30),b:rr(-.5,.5),hi:rr(.45,.85),s:rr(.34,.62)})}
 // the middle line of the bole, up the first chain
 const L=ch.map(i=>t.P[i]),rad=ch.map(i=>t.r[i]);const line=y=>{let i=1;while(i<L.length-1&&L[i].y<y)i++;const f=(y-L[i-1].y)/(L[i].y-L[i-1].y||1);return[L[i-1].x+(L[i].x-L[i-1].x)*f,L[i-1].z+(L[i].z-L[i-1].z)*f,Math.max(.05,rad[i-1]+(rad[i]-rad[i-1])*Math.min(1,f))]};
 const wrapA=x=>Math.atan2(Math.sin(x),Math.cos(x));
 const at=(th,y)=>{const Y=Math.max(0,y),[cx,cz,r0]=line(Math.max(.001,y));let r=r0*(1+.045*Math.cos(2*th+t.o.seed)+.03*Math.cos(3*th)+.05*Math.exp(-Y/1.6)*Math.cos(5*th+1));
  for(const k of K){const f=Math.exp(-Y/k.h)+(y<0?Math.min(1.1,-y/k.h*.62):0),d=wrapA(th-k.a-k.b*f*.7);r+=Math.min(1.5,k.A)*(.20*Math.exp(-Y/k.hi)*Math.exp(-((d/k.s)**2))+.92*k.A/Math.min(1.5,k.A)*f*Math.exp(-((d/(k.w*(1+.5*Math.max(0,1-f))))**2)))}
  // roots are lumpy, not turned on a lathe
  r*=1+.05*Math.exp(-Y/.5)*Math.sin(th*9+Y*7)+.035*Math.exp(-Y/.5)*Math.sin(th*17-Y*11);
  return[cx+Math.cos(th)*r,y,cz-Math.sin(th)*r]};
 // sides crowd together where the roots are, and so does the bark
 const M=720,cum=[0];let q=at(0,.05);for(let i=1;i<=M;i++){const c=at(i/M*6.28319,.05);cum.push(cum[i-1]+Math.hypot(c[0]-q[0],c[2]-q[2]));q=c}
 const theta=f=>{let lo=0,hi=M;const g=i=>.66*cum[i]/cum[M]+.34*i/M;while(hi-lo>1){const m=(lo+hi)>>1;g(m)<=f?lo=m:hi=m}const a=g(lo),b=g(hi);return(lo+(f-a)/(b-a||1))/M*6.28319};
 return{at,line,theta,K,top:L.at(-1).y}};
const bole=(F,n,rows,push=()=>0)=>{const p=[],u=[],ix=[],m=rows.length,wrap=Math.max(2,Math.round(6.283*F.line(1.5)[2]*1.12/TILE)),TH=Array.from({length:n+1},(_,j)=>j===n?F.theta(0)+6.28319:F.theta(j/n)),len=new Float32Array(n+1);const old=[];
 // from the top down, so the grain runs down the trunk and out along the roots
 for(let i=0;i<m;i++)for(let j=0;j<=n;j++){const y=rows[m-1-i],c=F.at(TH[j],y),[cx,cz]=F.line(Math.max(.001,y)),e=push(y);const dx=c[0]-cx,dz=c[2]-cz,l=Math.hypot(dx,dz)||1;c[0]+=dx/l*e;c[2]+=dz/l*e;if(i)len[j]+=Math.hypot(c[0]-old[j][0],c[1]-old[j][1],c[2]-old[j][2]);old[j]=c;p.push(...c);u.push(j/n*wrap*TILE,-len[j]);if(i&&j){const e=i*(n+1)+j,b=e-n-1;ix.push(b-1,e-1,b,b,e-1,e)}}
 return seam(skinOf(p,u,ix),m,n)};
const ROWS=(top,a,b)=>{const o=[-.5,-.36,-.24,-.13,-.05];for(let y=0;y<.5;y+=a*(.35+y*2.2))o.push(y);for(let y=.5;y<top;y+=b*(1+y*.12))o.push(y);o.push(top);return o};

const leaves=t=>{const{P,K,r,L,C,o,bare,A}=t,R=dice(o.seed*7+5),rr=(a,b)=>a+R()*(b-a),p=[],n=[],u=[],c=[],ix=[];const near=q=>{let b=L[0],d=1e9;for(const l of L){const e=q.distanceTo(l.p)/l.r;if(e<d){d=e;b=l}}return[b,d]};
 const card=(O,f,z)=>{const x=V(0,1,0).cross(f);if(x.lengthSq()<1e-3)x.set(1,0,0);x.normalize();const y=f.clone().cross(x).normalize(),a=R()*6.283,X=x.clone().multiplyScalar(Math.cos(a)).addScaledVector(y,Math.sin(a)),Y=y.clone().multiplyScalar(Math.cos(a)).addScaledVector(x,-Math.sin(a)),[l]=near(O),k=p.length/3,q=O.clone().sub(C);q.set(q.x/o.r[0],q.y/o.r[1],q.z/o.r[2]);
  const deep=Math.min(1.15,q.length()),e=Math.min(1.2,O.distanceTo(l.p)/l.r),hue=l.h,gold=R()<.022;const v=1.5*(.38+.36*deep*deep+.28*e*e)*(1+.2*(O.y-l.p.y)/l.r)*rr(.88,1.1),tint=gold?[1.5,1.06,.5]:[.90+.20*hue,1.0+.03*hue,1.12-.22*hue];
  for(const[i,j]of[[-1,-1],[1,-1],[1,1],[-1,1]]){const w=O.clone().addScaledVector(X,i*z/2).addScaledVector(Y,j*z/2),N=w.clone().sub(l.p).divideScalar(l.r).add(q.clone().multiplyScalar(.8)).add(V(0,.35,0)).normalize();p.push(w.x,w.y,w.z);n.push(N.x,N.y,N.z);u.push(.504+(i+1)/2*.492,.504+(j+1)/2*.492);c.push(v*tint[0],v*tint[1],v*tint[2])}ix.push(k,k+1,k+2,k,k+2,k+3)};
 const tips=[];P.forEach((q,i)=>{if(!bare.has(i)&&r[i]<.032&&q.y>5.2)tips.push(i)});
 for(const i of tips)for(let e=0,m=K[i].length?2:3;e<m;e++){const O=P[i].clone().add(V(rr(-.42,.42),rr(-.5,.25),rr(-.42,.42))),f=O.clone().sub(C).normalize().add(V(rr(-.9,.9),rr(-.4,.8),rr(-.9,.9))).normalize();card(O,f,rr(.84,1.32))}
 for(const a of A)if(R()<.46)card(a.p.clone().add(V(rr(-.3,.3),rr(-.35,.2),rr(-.3,.3))),a.p.clone().sub(a.l.p).normalize().add(V(rr(-.9,.9),rr(-.3,.9),rr(-.9,.9))).normalize(),rr(.78,1.16));
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setAttribute('uv',new T.Float32BufferAttribute(u,2));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setIndex(ix);return g};

let KIT=null;export const kit=()=>KIT||(KIT=FORMS.map(o=>{const t=grow(o),ch=chains(t),F=foot(t,ch[0]),cut=Math.min(F.top,o.fork+2.6),top=Math.min(cut-.4,4.8),W=[bole(F,40,ROWS(cut,.09,.7),y=>-.045*(1-sm((y-top+1.8)/1.8)))],far=[],tw=[];
  ch.forEach((c,k)=>{let P=c.map(i=>t.P[i]),r=c.map((i,j)=>j===0&&k?Math.min(t.r[i],t.r[c[1]]*1.18):t.r[i]);if(!k){const e=P.findIndex(p=>p.y>cut-.6);P=P.slice(e);r=r.slice(e);if(P.length<2)return}
   // the thick part belongs to the tree, the twigs to the close layer
   let m=r.findIndex((q,i)=>i&&q<.026);if(m<0)m=P.length-1;const big=Math.max(...r.slice(0,2));if(big>=.026){const a=P.slice(0,m+1),b=r.slice(0,m+1);if(a.length>1)W.push(tube(a,b,big>.26?12:big>.13?8:big>.06?5:3));if(big>.17&&a.length>5){const e=Math.max(2,Math.ceil(a.length*.8)),s=[a[0],a[e>>1],a[e-1]];far.push(tube(s,s.map(q=>Math.max(.07,b[a.indexOf(q)])),3))}}else m=0;
   if(P.length-m>1)tw.push(tube(P.slice(m),r.slice(m),3))});
  const wood=mergeGeometries(W),leaf=leaves(t);far.push(tube([0,1.2,cut].map(y=>V(F.line(y||.001)[0],y||-.3,F.line(y||.001)[1])),[o.R*1.5,o.R*1.05,F.line(cut)[2]],4));
  wood.userData.lo=mergeGeometries(far);leaf.userData.lo=thin(leaf,14,3.2);
  return{wood,leaf,twigs:mergeGeometries(tw),shell:()=>bole(F,136,ROWS(top,.032,.06),y=>-.012-.12*sm((y-top+1.8)/1.8)),F}}));

// --- the materials take their names from the look: bark, and the shared sheet of leaves
export const cotM=new T.MeshStandardMaterial({name:'bark',color:'#8b7c6b',roughness:1});cotM.userData.skin='cotbark';
const shellM=new T.MeshStandardMaterial({name:'bark',color:'#8b7c6b',roughness:1,displacementScale:.075,displacementBias:-.012});shellM.userData.skin='cotbark';shellM.userData.relief=1;
const TREES=[],D=new T.Object3D(),TINT=['#ffffff','#f1f7e6','#f8f6e0','#e6efd8','#fff8e4'];
// rows: x, y, z, turn, height next to a 22 m tree, stretch. wild: how much bare ground is welcome at a place, 0 to 1 (null: a kept lawn)
export const plantCotton=(L,par,leafM,wild=null)=>{if(!L.length)return;const c=new T.Color(),F=kit();F.forEach((g,k)=>{const l=L.filter((_,i)=>i%4===k);if(!l.length)return;for(const[q,m]of[[g.wood,cotM],[g.leaf,leafM]]){const o=new T.InstancedMesh(q,m,l.length);l.forEach((a,i)=>{D.position.set(a[0],a[1],a[2]);D.rotation.set(0,a[3]||0,0);D.scale.setScalar(a[4]);if(a[5])D.scale.y*=a[5];D.updateMatrix();o.setMatrixAt(i,D.matrix);if(m===leafM)o.setColorAt(i,c.set(TINT[(Math.abs(a[0]*7+a[2]*3)|0)%5]));else{POSTS.push({par,x:a[0],y:a[1],z:a[2],r:g.F.line(1.2)[2]*a[4],h:9*a[4]});TREES.push({m:D.matrix.clone(),k,s:a[4],par,wild,x:null})}});o.castShadow=o.receiveShadow=true;Object.assign(o.userData,{lo:q.userData.lo,cell:110,hi:9,air:9e9,far:560});o.computeBoundingSphere();par.add(o)}})};

// --- close up
const MAX=6,FLOORS=4;let pool=null,W=null;
const bits=(seed)=>{const R=dice(seed),rr=(a,b)=>a+R()*(b-a),p=[],c=[],ix=[],at=[],up=[];const col=new T.Color();const face=(pts,tris,h,X,Z,k=1)=>{const b=p.length/3;col.set(h);for(const q of pts){p.push(...q);c.push(col.r*k,col.g*k,col.b*k);at.push(X,Z)}for(const t of tris)ix.push(...t.map(i=>i+b))};const spot=(a,b)=>{const t=R()*6.283,q=rr(a,b);return[Math.cos(t)*q,Math.sin(t)*q]};
 // sticks: bent, with a side shoot
 for(let i=0;i<22;i++){const[x,z]=spot(1.1,3.4),a=R()*6.283,l=rr(.25,1.25),w=rr(.006,.02);const one=(x,z,a,l,w)=>{let P=[];for(let j=0;j<=3;j++){P.push([x+Math.cos(a)*l*j/3,.02+w+.03*Math.sin(j*1.7+i),z+Math.sin(a)*l*j/3]);a+=rr(-.25,.25)}for(let j=0;j<3;j++){const[A,B]=[P[j],P[j+1]],k=w*(1-j*.22),q=w*(1-(j+1)*.22),nx=-Math.sin(a),nz=Math.cos(a);face([[A[0]+nx*k,A[1]-k,A[2]+nz*k],[A[0],A[1]+k,A[2]],[A[0]-nx*k,A[1]-k,A[2]-nz*k],[B[0]+nx*q,B[1]-q,B[2]+nz*q],[B[0],B[1]+q,B[2]],[B[0]-nx*q,B[1]-q,B[2]-nz*q]],[[0,1,3],[3,1,4],[1,2,4],[4,2,5]],['#6b5e50','#82766a','#978b7c','#574b3f'][i%4],A[0],A[2],.8)}return P[1]};const s=one(x,z,a,l,w);if(l>.6)one(s[0],s[2],a+rr(.5,.9)*(i%2?1:-1),l*.45,w*.7)}
 // fallen leaves, curled a little
 for(let i=0;i<240;i++){const[x,z]=spot(.7,3.7),a=R()*6.283,l=rr(.045,.10),b=l*rr(.3,.5),C=Math.cos(a),S=Math.sin(a),e=rr(.004,.03),t=(u,v,y)=>[x+C*u*l-S*v*b,.012+y,z+S*u*l+C*v*b];face([t(0,0,.004),t(.27,1,e),t(1,0,rr(.002,.03)),t(.27,-1,e*rr(.2,1)),t(.3,0,.003)],[[0,4,1],[1,4,2],[2,4,3],[3,4,0]],['#9d8160','#ad9068','#86705a','#b69c74','#776654','#a3927a','#bfa35c','#8f9158'][R()*8|0],x,z,rr(.7,1.05))}
 // thin tufts of dry and green grass
 for(let i=0;i<13;i++){const[x,z]=spot(1.5,3.9),n=16+(R()*14|0);for(let j=0;j<n;j++){const a=R()*6.283,q=rr(0,.09),h=rr(.08,.21),X=x+Math.cos(a)*q,Z=z+Math.sin(a)*q,bx=Math.cos(a)*h*rr(.2,.7),bz=Math.sin(a)*h*rr(.2,.7),w=.0022;up.push(p.length/3);face([[X-Math.sin(a)*w,0,Z+Math.cos(a)*w],[X+Math.sin(a)*w,0,Z-Math.cos(a)*w],[X+bx*.4+Math.sin(a)*w*.7,h*.65,Z+bz*.4-Math.cos(a)*w*.7],[X+bx,h,Z+bz]],[[0,1,2],[0,2,3]],['#7f8a4a','#96935a','#6d7f3e','#b0a06a'][j%4],x,z,rr(.7,1.05))}}
 return{p:new Float32Array(p),c,ix,up,at:new Float32Array(at)}};
export const closeTrees=world=>{W=world;const g=new T.Group();g.name='cotclose';g.userData.move=1;g.userData.trees=TREES;const P=pool={g,sh:[],tw:[],fl:[],key:'',ready:false,look:null};
 kit().forEach((k,i)=>{const s=new T.InstancedMesh(new T.BufferGeometry(),shellM,MAX);s.geometry.setAttribute('position',new T.Float32BufferAttribute([0,0,0],3));const w=new T.InstancedMesh(k.twigs,cotM,MAX);for(const o of[s,w]){o.count=0;o.userData.keep=1;o.receiveShadow=true;o.frustumCulled=false;g.add(o)}P.sh.push(s);P.tw.push(w)});
 const fm=new T.MeshStandardMaterial({name:'cotfloor',vertexColors:true,transparent:true,depthWrite:false,roughness:1,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3}),bm=new T.MeshStandardMaterial({name:'cotbits',vertexColors:true,roughness:1,side:2});bm.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',T.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0','1.0'))};P.fm=fm;
 fm.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <alphamap_fragment>',`#include <alphamap_fragment>
  // bare ground breaks up into the grass along its edge, leaf by leaf
  #ifdef USE_MAP
  {float e=vColor.a,d=dot(sampledDiffuseColor.rgb,vec3(.34));diffuseColor.a=smoothstep(.16,.52,e*(.62+1.5*d))*min(1.,e*3.);}
  #endif`)};
 const A=40,Q=9;for(let i=0;i<FLOORS;i++){const p=new Float32Array((A+1)*(Q+1)*3),u=new Float32Array((A+1)*(Q+1)*2),n=new Float32Array(p.length),c=new Float32Array((A+1)*(Q+1)*4),ix=[];for(let a=1;a<=A;a++)for(let q=1;q<=Q;q++){const e=q*(A+1)+a,b=e-A-1;ix.push(b-1,b,e-1,b,e,e-1)}for(let j=1;j<n.length;j+=3)n[j]=1;const h=new T.BufferGeometry();h.setAttribute('position',new T.BufferAttribute(p,3));h.setAttribute('uv',new T.BufferAttribute(u,2));h.setAttribute('normal',new T.BufferAttribute(n,3));h.setAttribute('color',new T.BufferAttribute(c,4));h.setIndex(ix);
  const f=new T.Mesh(h,fm),B=bits(311+i*97),e=new T.BufferGeometry();e.setAttribute('position',new T.BufferAttribute(B.p.slice(),3));e.setAttribute('color',new T.Float32BufferAttribute(B.c,3));e.setIndex(B.ix);e.computeVertexNormals();for(const v of B.up)for(let j=0;j<4;j++)e.attributes.normal.setXYZ(v+j,0,1,0);const o=new T.Mesh(e,bm);f.receiveShadow=o.receiveShadow=true;f.renderOrder=1;f.visible=o.visible=false;g.add(f,o);P.fl.push({f,o,B,t:null})}
 world.root.add(g);return P};
// the ground as it is walked, in a small square around the tree
const drape=(S,t)=>{const at=W.walk.at,R0=5*Math.max(.55,Math.min(1.15,t.s)),n=9,H=[];for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){const x=t.x+(i/n*2-1)*R0,z=t.z+(j/n*2-1)*R0;H.push(at(x,z,t.y+.3)??t.y)}const h=(x,z)=>{const u=Math.max(0,Math.min(n-1e-3,((x-t.x)/R0+1)/2*n)),v=Math.max(0,Math.min(n-1e-3,((z-t.z)/R0+1)/2*n)),i=u|0,j=v|0,a=u-i,b=v-j,k=j*(n+1)+i;return(H[k]*(1-a)+H[k+1]*a)*(1-b)+(H[k+n+1]*(1-a)+H[k+n+2]*a)*b};
 const G=S.f.geometry,p=G.attributes.position,u=G.attributes.uv,c=G.attributes.color,A=40,Q=9;let i=0;for(let q=0;q<=Q;q++)for(let a=0;a<=A;a++,i++){const th=(a%A)/A*6.28319,wob=1+.17*Math.sin(th*3+t.x)+.12*Math.sin(th*7+t.z)+.08*Math.sin(th*13),r=R0*(q/Q)*Math.min(1,.86*wob+.02),x=t.x+Math.cos(th)*r,z=t.z+Math.sin(th)*r,y=h(x,z);p.setXYZ(i,x,y+.03,z);u.setXY(i,x/3,z/3);const e=q/Q,k=.5+.5*sm((r-.5*t.s)/(1.9*t.s));c.setXYZW(i,k,k,k,(1-sm((e-.42)/.58))*t.wild(x,z)*(Math.abs(y-t.y)<1.6?1:0))}
 for(const a of[p,u,c])a.needsUpdate=true;G.computeBoundingSphere();
 const o=S.o.geometry.attributes.position,B=S.B,s=R0/5*1.15;let ax=NaN,az=NaN,gy=0;for(let k=0;k<o.count;k++){const a=B.at[k*2],b=B.at[k*2+1];if(a!==ax||b!==az){ax=a;az=b;const X=t.x+a*s,Z=t.z+b*s;gy=t.wild(X,Z)>.5?h(X,Z):-50}o.setXYZ(k,t.x+B.p[k*3]*s,gy+B.p[k*3+1]*Math.max(.7,s),t.z+B.p[k*3+2]*s)}o.needsUpdate=true;S.o.geometry.computeBoundingSphere()};
const M4=new T.Matrix4(),E3=new T.Vector3();let last=null;
// called as the walker moves (split.js). up: height above the ground for the view from the air
// one slow job at a time: the raised bark of one form, or the ground of one tree
const later=P=>{if(!P.key||P.key==='off')return;const s=P.sh.find(o=>!o.userData.full);if(s){s.userData.full=1;s.geometry=kit()[P.sh.indexOf(s)].shell();last=null;return}const j=P.jobs?.shift();if(j&&j[0].t===j[1]){drape(...j);j[0].f.visible=true;j[0].o.visible=P.lv==='high'}};
export const nearTrees=(p,up)=>{const P=pool;if(!P)return;if(P.ready&&!up)later(P);const lv=GFX.level,on=!up&&lv!=='low';if(!on){if(P.key!=='off'){P.key='off';last=null;for(const o of[...P.sh,...P.tw])o.count=0;for(const s of P.fl){s.f.visible=s.o.visible=false;s.t=null}}return}
 if(last&&P.lv===lv&&Math.hypot(p.x-last.x,p.z-last.z)<1.2)return;last={x:p.x,z:p.z};P.lv=lv;P.key='on';
 if(!P.ready){P.ready=true;W.root.updateMatrixWorld(true);const I=W.root.matrixWorld.clone().invert();for(const t of TREES){t.M=M4.multiplyMatrices(I,t.par.matrixWorld).clone().multiply(t.m);E3.setFromMatrixPosition(t.M);t.x=E3.x;t.y=E3.y;t.z=E3.z}}
 const reach=lv==='high'?26:20,N=[];for(const t of TREES){const dx=t.x-p.x,dz=t.z-p.z;if(Math.abs(dx)<reach&&Math.abs(dz)<reach){const d=Math.hypot(dx,dz);if(d<reach)N.push([d,t])}}N.sort((a,b)=>a[0]-b[0]);
 const cs=[0,0,0,0],ct=[0,0,0,0];N.forEach(([d,t],i)=>{if(lv==='high'&&i<3&&d<14){const s=P.sh[t.k];if(s.userData.full)s.setMatrixAt(cs[t.k]++,t.M)}if(i<(lv==='high'?MAX:4))P.tw[t.k].setMatrixAt(ct[t.k]++,t.M)});
 P.sh.forEach((o,k)=>{o.count=cs[k];o.visible=cs[k]>0;o.instanceMatrix.needsUpdate=true});P.tw.forEach((o,k)=>{o.count=ct[k];o.visible=ct[k]>0;o.instanceMatrix.needsUpdate=true});
 // the ground stays with its tree while that tree is among the nearest
 const F=N.filter(([d,t])=>t.wild&&d<21).slice(0,lv==='high'?FLOORS:4).map(q=>q[1]),free=P.fl.filter(s=>!F.includes(s.t));for(const t of F)if(!P.fl.some(s=>s.t===t)){const s=free.pop();s.t=t;s.f.visible=s.o.visible=false;(P.jobs||=[]).push([s,t])}for(const s of P.fl)if(!F.includes(s.t)){s.t=null;s.f.visible=s.o.visible=false}
};
