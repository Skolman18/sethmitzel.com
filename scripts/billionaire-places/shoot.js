import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {bodyEntry,withinMap} from './gun/hit.mjs';
import * as T from 'three';
import {crowd,gone} from './bay2/look/people.js';
import {OUT} from './bay2/look/strollers.js';
import {makeActor} from './bay2/look/actor.js';
import {ZOOM,LITE} from './lite.js';
import {loadGuns} from './gun/models.js';
import {makeHold,MUZZLE,PORT} from './gun/hold.js';
import {makeFx} from './gun/fx.js';
import {makeSound} from './gun/sound.js';
import {cast,prepare,ready as boxed} from './gun/ray.js';
import {makePanic} from './gun/panic.js';
import {makeMatch} from '../bay-match/game.js';
// The free roam shootout, the first of the mini games. Two made-up guns wait on a stand in the gas station. Arcade rules: people
// drop with a little blood, never wounds, and are back a minute later, nobody small is ever a target, and ammo never runs out.

const $=i=>document.getElementById(i),R=Math.random,rr=(a,b)=>a+R()*(b-a),V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);

const GUNS=[null,{name:'Handgun',gap:.17,pow:1,kick:.021,far:260,at:-.55,y:1.02},{name:'Sniper rifle',gap:.95,pow:2.2,kick:.058,far:1500,at:.35,y:1.02},{name:'AAC Honey Badger',gap:.135,pow:1.2,kick:.014,far:420}],SCOPE=[5,10,20,40];
export function makeShoot({W,root,cam,dom,p,CAR,HERO,FISH,sun,get,look}){
 const inWorld=(x,z)=>on&&!heist&&withinMap(W.bounds,x,z);
 let mp=false,resume=0,heist=false,on=false,arm=0,cool=0,zoom=0,kick=0,lock=false,view0=null,drag=null,base=62,left=0;const own=[1,0,0,0],rc=new T.Raycaster(),room=(W.rooms||[]).find(r=>r.id==='gas');rc.layers.enableAll();
 const say=(t,s=4)=>{const b=$('gsay');b.textContent=t;b.hidden=!t;left=s};
 // --- guns: on the stand, in his hands, and in front of your own eyes
 const show=[null,new T.Group(),new T.Group(),new T.Group()],stand=new T.Group(),hold=makeHold({HERO,cam,root}),snd=makeSound(),fx=makeFx({root,W,cam,sound:snd}),run=makePanic({W,root,p,ok:inWorld,sound:snd});stand.userData.move=1;stand.visible=false;root.add(stand);let asked=0;
 let BADGER=null;const wantB=[];let modelReady=false,fetching=false,picked=false;
 const model=()=>{
  if(modelReady||fetching)return;
  fetching=true;
  new GLTFLoader().load('real/badger.glb?v=1',({scene})=>{BADGER=scene;for(const f of wantB.splice(0))f(scene);
   scene.traverse(o=>{o.userData.keep=1;o.frustumCulled=false});
   show[3].add(scene.clone());hold.badger(scene.clone());modelReady=true;
   if(mp){own[3]=1;if(arm===3)hold.arm(3);hud()}
   if(on&&!heist&&picked&&hold.ok){own[3]=1;hud()}
  },undefined,e=>{fetching=false;console.warn('Badger',e)});
 };
 const load=()=>{if(asked)return;asked=1;loadGuns('real/').then(L=>{hold.ready(L);if(on&&!heist&&picked&&modelReady){own[3]=1;hud()}fx.brass=L.brass;for(const[i,n]of[[1,'pistol'],[2,'rifle']])show[i].add(L.make(n));if(arm)hold.arm(arm)}).catch(e=>{console.warn('guns',e);asked=0})};
 {const m=(c,r=.6)=>new T.MeshStandardMaterial({color:c,roughness:r}),b=(x,y,z,w,h,l,c)=>{const o=new T.Mesh(new T.BoxGeometry(w,h,l),m(c));o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;stand.add(o)};b(0,.47,0,1.9,.94,.6,'#14264f');b(0,.96,0,2,.045,.7,'#ece8de');b(0,.03,0,1.94,.06,.64,'#c8342c');
  const c=document.createElement('canvas');c.width=512;c.height=128;const k=c.getContext('2d');k.fillStyle='#ffce18';k.fillRect(0,0,512,128);k.fillStyle='#14264f';k.font='700 66px system-ui,sans-serif';k.textAlign='center';k.textBaseline='middle';k.fillText('PICK UP HERE',256,68);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;for(const s of[1,-1]){const o=new T.Mesh(new T.PlaneGeometry(1.3,.32),new T.MeshStandardMaterial({map:t,roughness:.7}));o.position.set(0,.55,s*.305);if(s<0)o.rotation.y=Math.PI;stand.add(o)}
  show[1].position.set(-.6,1.02,0);show[1].rotation.set(0,Math.PI/2,Math.PI/2);show[2].position.set(.05,1.03,.02);show[2].rotation.set(0,Math.PI/2,0);show[2].position.y=1.092;show[3].position.set(-.29,1.115,-.19);show[3].rotation.y=Math.PI/2;for(const i of[1,2,3])stand.add(show[i])}
 const U=.9,Q=5;if(room){const[x,z]=HERO.world(room,U,Q);stand.position.set(x,5.2,z);stand.rotation.y=room.ry}
 const tinkle=d=>snd.hit('glass',d);
 // --- marks that stay: broken panes (dark behind, or open) and bullet holes
 const pic=(n,f)=>{const c=document.createElement('canvas');c.width=c.height=n;f(c.getContext('2d'),n);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t};
 // eight ways for a pane to break, on one sheet. Each break picks one by where it is, and may be mirrored: hole in the middle or to one
 // side, a few long teeth or many small ones, a big piece left standing in a corner, or almost everything gone
 const EIGHT=[[34,.5,.5,.86,.97,.5,.84],[17,.5,.52,.80,.98,.30,.62],[46,.5,.5,.93,.99,.80,.93],[24,.42,.40,.82,.97,.46,.80,[1,1]],[21,.58,.36,.74,.97,.34,.70,[0,1]],[28,.5,.44,.90,.985,.66,.90,[.5,1.06]],[13,.46,.5,.70,.96,.22,.50],[38,.54,.56,.90,.985,.60,.90,[0,0]]];
 const jag=()=>{const c=document.createElement('canvas');c.width=1024;c.height=512;const k=c.getContext('2d'),n=256;EIGHT.forEach(([N,cx,cy,a0,a1,b0,b1,keep],q)=>{k.save();k.translate(q%4*n,(q>>2)*n);k.beginPath();k.rect(0,0,n,n);k.clip();const X=cx*n,Y=cy*n,edge=a=>{const x=Math.cos(a),y=Math.sin(a);return Math.min(x>0?(n-X)/x:x<0?-X/x:1e9,y>0?(n-Y)/y:y<0?-Y/y:1e9)};
   const P=[...Array(N)].map((_,i)=>{const a=(i+rr(-.32,.32))/N*6.283,e=edge(a);let f=i%2?rr(a0,a1):rr(b0,b1);if(keep){const x=X+Math.cos(a)*e,y=Y+Math.sin(a)*e,d=Math.hypot(x-keep[0]*n,y-keep[1]*n)/n;if(d<.62)f*=rr(.28,.55)+d*.5}return[X+Math.cos(a)*e*f,Y+Math.sin(a)*e*f,a]}),path=()=>{k.beginPath();P.forEach((p,i)=>i?k.lineTo(p[0],p[1]):k.moveTo(p[0],p[1]));k.closePath()};
   k.fillStyle='rgba(206,226,230,.50)';k.fillRect(0,0,n,n);const g=k.createLinearGradient(0,0,n,n*.8);g.addColorStop(0,'rgba(255,255,255,.20)');g.addColorStop(.4,'rgba(255,255,255,0)');g.addColorStop(.6,'rgba(255,255,255,.14)');g.addColorStop(1,'rgba(255,255,255,0)');k.fillStyle=g;k.fillRect(0,0,n,n);
   for(const p of P){k.strokeStyle='rgba(250,255,255,'+rr(.45,1)+')';k.lineWidth=rr(.8,2.1);k.beginPath();k.moveTo(p[0],p[1]);let x=p[0],y=p[1],a=p[2];for(let t=0;t<6;t++){a+=rr(-.16,.16);x+=Math.cos(a)*n*.1;y+=Math.sin(a)*n*.1;k.lineTo(x,y)}k.stroke()}
   k.globalCompositeOperation='destination-out';k.fillStyle='#000';path();k.fill();k.globalCompositeOperation='source-over';k.strokeStyle='rgba(40,62,66,.55)';k.lineWidth=4;path();k.stroke();k.strokeStyle='rgba(252,255,255,1)';k.lineWidth=2;path();k.stroke();k.restore()});const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t};
 // a bullet straight through: a small clean hole, a crushed white ring, and cracks that never repeat. Four of them on one sheet
 const thru=()=>{const c=document.createElement('canvas');c.width=1024;c.height=512;const k=c.getContext('2d'),n=256;for(let q=0;q<8;q++){k.save();k.translate(q%4*n+n/2,(q>>2)*n+n/2);const N=6+R()*13|0,rays=[...Array(N)].map((_,i)=>{const L=n*.47*(R()<.3?rr(.75,1):rr(.22,.7));let a=(i+rr(-.42,.42))/N*6.283,x=0,y=0;const p=[[0,0]];for(let d=0;d<L;d+=8){a+=rr(-.13,.13);x+=Math.cos(a)*8;y+=Math.sin(a)*8;p.push([x,y])}return p});
   for(const p of rays){k.strokeStyle='rgba(240,248,250,'+rr(.5,.95)+')';k.lineWidth=rr(.6,1.5);k.beginPath();p.forEach((v,i)=>i?k.lineTo(...v):k.moveTo(...v));k.stroke();if(R()<.5&&p.length>5){const v=p[3+R()*(p.length-4)|0],a=Math.atan2(v[1],v[0])+rr(-.9,.9),l=rr(10,34);k.lineWidth=.7;k.beginPath();k.moveTo(...v);k.lineTo(v[0]+Math.cos(a)*l,v[1]+Math.sin(a)*l);k.stroke()}}
   for(let r=2;r<3+q%4*2;r++)for(let i=0;i<N;i++){const a=rays[i][r],b=rays[(i+1)%N][r];if(a&&b&&R()<.6){k.strokeStyle='rgba(235,245,248,'+rr(.3,.75)+')';k.lineWidth=rr(.5,1.1);k.beginPath();k.moveTo(...a);k.lineTo(...b);k.stroke()}}
   const g=k.createRadialGradient(0,0,3,0,0,15+q%3*3);g.addColorStop(0,'rgba(236,244,246,.95)');g.addColorStop(.55,'rgba(226,236,240,.55)');g.addColorStop(1,'rgba(226,236,240,0)');k.fillStyle=g;k.beginPath();k.arc(0,0,24,0,7);k.fill();k.fillStyle='rgba(8,9,11,.96)';k.beginPath();for(let i=0;i<9;i++){const a=i/9*6.283,r=rr(3.2,5);k.lineTo(Math.cos(a)*r,Math.sin(a)*r)}k.fill();k.restore()}const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t};
 const PICK='vec2(mod(PK,4.),floor(PK/4.))',HASH='float PK=floor(fract(sin(dot(floor(instanceMatrix[3].xyz*9.),vec3(12.9898,78.233,37.719)))*43758.5453)*7.999);',eight={emissive:'#aebfc3',emissiveIntensity:.32,onBeforeCompile:s=>{s.vertexShader=s.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\n '+HASH+'vMapUv=(clamp(uv,.006,.994)+'+PICK+')*vec2(.25,.5);')}};
 const hole=pic(64,(k,n)=>{const g=k.createRadialGradient(32,32,3,32,32,30);g.addColorStop(0,'#050505');g.addColorStop(.28,'#0b0b0b');g.addColorStop(.36,'rgba(120,116,108,.85)');g.addColorStop(.6,'rgba(70,66,60,.4)');g.addColorStop(1,'rgba(70,66,60,0)');k.fillStyle=g;k.fillRect(0,0,n,n)});
 const marks=(map,N,o={})=>{let m=null,i=0;const M=new T.Matrix4();return(at,x,y,n,w,h)=>{if(!m){m=new T.InstancedMesh(new T.PlaneGeometry(1,1),o.isMaterial?o:new T.MeshStandardMaterial({map,transparent:true,side:2,roughness:.5,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3,...o}),N);m.count=0;m.frustumCulled=false;m.renderOrder=3;m.userData.keep=m.userData.move=1;root.add(m)}M.makeBasis(x.clone().multiplyScalar(o.isMaterial?w:w*(R()<.5?-1:1)),y.clone().multiplyScalar(o.isMaterial?h:h*(R()<.5?-1:1)),n).setPosition(at);m.setMatrixAt(i%N,M);i++;m.count=Math.min(N,i);m.instanceMatrix.needsUpdate=true}};
 // a pane with nothing modelled behind it: the hole shows a furnished room, worked out per dot from where you look in
 const JG=jag(),roomM=new T.ShaderMaterial({transparent:true,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3,uniforms:{j:{value:JG}},vertexShader:'varying vec2 u;varying vec3 q,e;varying vec4 s;\nvoid main(){vec3 X=instanceMatrix[0].xyz,Y=instanceMatrix[1].xyz,N=instanceMatrix[2].xyz;float w=length(X),h=length(Y);'+HASH+'vec2 f=vec2(fract(PK*.618+instanceMatrix[3].x)<.5?uv.x:1.-uv.x,uv.y);u=(clamp(f,.006,.994)+'+PICK+')*vec2(.25,.5);q=vec3(position.x*w,position.y*h,0.);mat3 R=mat3(modelMatrix)*mat3(X/w,Y/h,N);vec4 c=modelMatrix*vec4(instanceMatrix[3].xyz,1.);e=transpose(R)*(cameraPosition-c.xyz);vec2 g=floor(instanceMatrix[3].xz*3.);s=vec4(w,h,fract(sin(dot(g,vec2(12.99,78.23)))*43758.5),fract(sin(dot(g,vec2(39.3,11.1)))*24634.6));gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.);}',
  fragmentShader:`uniform sampler2D j;varying vec2 u;varying vec3 q,e;varying vec4 s;
float bx(vec2 p,vec2 c,vec2 h){vec2 d=abs(p-c)-h;return step(max(d.x,d.y),0.);}
void main(){vec4 g=texture2D(j,u);vec3 d=normalize(q-e);d.z=min(d.z,-.02);float W=max(s.x+1.4,3.4)*.5,T=s.y*.5+.35,B=-s.y*.5-max(.12,.95-s.y*.35),D=4.2;
 vec3 a=vec3((sign(d.x)*W-q.x)/d.x,((d.y>0.?T:B)-q.y)/d.y,-D/d.z);float t=min(a.x,min(a.y,a.z));vec3 p=q+d*t,wall=mix(mix(vec3(.62,.56,.46),vec3(.44,.52,.55),step(.4,s.z)),vec3(.60,.60,.57),step(.72,s.z)),c;
 if(t==a.y)c=d.y>0.?vec3(.66)+.9*smoothstep(.5,.0,length(vec2(p.x,p.z+2.1))):mix(vec3(.26,.16,.09),vec3(.33,.21,.12),step(.5,fract(p.x*3.3+floor(p.z*.8)*.37)))*(.8+.3*step(.04,fract(p.x*3.3)))+vec3(.12,.10,.10)*bx(vec2(p.x,p.z),vec2(0.,-2.2),vec2(W*.55,1.));
 else{c=wall;vec2 k=t==a.z?p.xy:vec2(p.z+D*.5,p.y);float f=B;c=mix(c,vec3(.75),step(k.y,f+.11));
  if(t==a.z){float m=s.w>.5?1.:-1.;c=mix(c,vec3(.13,.09,.07),bx(k,vec2(m*W*.62,f+1.02),vec2(.47,1.04)));c=mix(c,vec3(.36,.24,.15),bx(k,vec2(m*W*.62,f+1.),vec2(.41,.98)));c=mix(c,vec3(.08),bx(k,vec2(-m*W*.3,f+1.62),vec2(.52,.36)));c=mix(c,mix(vec3(.20,.34,.42),vec3(.62,.44,.24),s.z)*(.8+.4*sin(k.x*5.+k.y*7.)),bx(k,vec2(-m*W*.3,f+1.62),vec2(.46,.30)));
   vec3 so=mix(vec3(.16,.22,.30),vec3(.34,.20,.16),s.w);c=mix(c,so,bx(k,vec2(-m*W*.3,f+.45),vec2(.95,.38)));c=mix(c,so*1.35,bx(k,vec2(-m*W*.3-.44,f+.56),vec2(.42,.18)));c=mix(c,so*1.35,bx(k,vec2(-m*W*.3+.44,f+.56),vec2(.42,.18)));c=mix(c,vec3(1.5,1.2,.8),bx(k,vec2(m*W*.12,f+1.32),vec2(.13,.13)));c=mix(c,vec3(.1),bx(k,vec2(m*W*.12,f+.6),vec2(.015,.6)));c+=vec3(.30,.22,.12)*exp(-3.*length(k-vec2(m*W*.12,f+1.32)));}
  else c*=.82;c*=.7+.3*smoothstep(0.,.5,min(k.y-B,T-k.y));}
 c*=.30+.55*exp(p.z*.42);if(g.a>.04)c=mix(c,g.rgb*.75,g.a);gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`}),dark=marks(null,260,roomM),open=marks(JG,200,eight),cracks=marks(thru(),300,eight),dots=marks(hole,400);
 // --- finding what was hit
 const shown=o=>{for(;o&&o!==root;o=o.parent)if(!(o.userData.on??o.visible))return false;return true},Z0=new T.Matrix4().makeScale(0,0,0),broken=[],cracked=[],flat=(o,m)=>o.isMesh&&!o.isSkinnedMesh&&!o.userData.pool&&!o.userData.water&&!(o.userData.keep&&o.userData.move)&&!/^(leaf|person|folk|water|deep)$/.test(m.name||'');
 let near=null,nearT=0,warm=[];const nearP=V(),world=(o,d,far)=>{const now=performance.now(),again=near&&now-nearT<2500&&nearP.distanceTo(o)<9&&near.k===ZOOM.k,L=again?near:[];const walk=q=>{if(q===stand||q===HERO.A.o||q.userData.move&&q.userData.dup||!(q.userData.on??q.visible)&&q.layers.mask!==32)return;if(q.isMesh){const m=Array.isArray(q.material)?q.material[0]:q.material;if(m.visible!==false&&flat(q,m))L.push(q)}for(const c of q.children)walk(c)};if(!again){walk(root);near=L;warm=L.map(q=>q.geometry).filter(g=>g&&g.attributes.position&&!boxed(g));near.k=ZOOM.k;nearT=now;nearP.copy(o)}return cast(L,o,d,far,P=>!broken.some(w=>Math.abs(w.n.dot(P)-w.n.dot(w.c))<.14&&Math.abs(w.x.dot(P)-w.x.dot(w.c))<w.w/2&&Math.abs(w.y.dot(P)-w.y.dot(w.c))<w.h/2))};
 // the pane a triangle belongs to: everything joined to it (whole), or only what lies in the same plane
 const maps=new WeakMap(),piece=(g,f,whole)=>{let K=maps.get(g);const P=g.attributes.position,I=g.index,n=(I?I.count:P.count)/3;if(n>120000)return[f];const vi=i=>I?I.getX(i):i,key=i=>Math.round(P.getX(i)*500)+','+Math.round(P.getY(i)*500)+','+Math.round(P.getZ(i)*500);if(!K){K=new Map();for(let t=0;t<n;t++)for(let j=0;j<3;j++){const k=key(vi(t*3+j));if(!K.has(k))K.set(k,[]);K.get(k).push(t)}maps.set(g,K)}
  const a=V(),b=V(),c=V(),N=t=>{a.fromBufferAttribute(P,vi(t*3));b.fromBufferAttribute(P,vi(t*3+1)).sub(a);c.fromBufferAttribute(P,vi(t*3+2)).sub(a);return b.cross(c).normalize().clone()},n0=N(f),seen=new Set([f]),q=[f];while(q.length&&seen.size<400){const t=q.pop();for(let j=0;j<3;j++)for(const u of K.get(key(vi(t*3+j))))if(!seen.has(u)&&(whole||N(u).dot(n0)>.98)){seen.add(u);q.push(u)}}return[...seen]};
 const glassy=m=>/^(glass|glassL|lit|gl|glz)$/.test(m.name||'')||m.transparent&&m.opacity<.75&&!m.map||m.transmission>0;
 // a storefront's glass is one long strip. The first hit cuts it into the panes between its frames, so each can break by itself
 const cut=(o,g,m,f,x,y,n,a,b,c,e,z)=>{const all=piece(g,f,true),P=g.attributes.position,L=b-a,H=e-c,N=Math.max(1,Math.round(L/2.2)),i=new T.InstancedMesh(new T.BoxGeometry(1,1,1),m,N*2),M=new T.Matrix4();if(all.length>200)return null;if(g.index){for(const t of all)for(let j=0;j<3;j++)g.index.setX(t*3+j,0);g.index.needsUpdate=true}else{for(const t of all)for(let j=0;j<3;j++)P.setXYZ(t*3+j,0,-99,0);P.needsUpdate=true}
  const R0=[];for(let k=0;k<N;k++)for(const[u,v]of[[0,.7],[.7,1]]){const r=[a+L/N*k+.05,a+L/N*(k+1)-.05,c+H*u+.05,c+H*v-.05];M.makeBasis(x.clone().multiplyScalar(r[1]-r[0]),y.clone().multiplyScalar(r[3]-r[2]),n.clone().multiplyScalar(.02)).setPosition(x.clone().multiplyScalar((r[0]+r[1])/2).addScaledVector(y,(r[2]+r[3])/2).addScaledVector(n,z-.02));i.setMatrixAt(R0.length,M);R0.push(r)}i.userData.keep=1;i.frustumCulled=false;i.renderOrder=o.renderOrder;root.add(i);i.updateMatrixWorld(true);near=null;return{i,R0}};
 const smash=(h,d)=>{let o=h.object,id=h.instanceId;const g=o.geometry,m=Array.isArray(o.material)?o.material[h.face.materialIndex]||o.material[0]:o.material,M=o.matrixWorld.clone();if(o.isInstancedMesh){const q=new T.Matrix4();o.getMatrixAt(h.instanceId,q);M.multiply(q)}
  const n=h.face.normal.clone().transformDirection(M);if(n.dot(d)>0)n.negate();const x=Math.abs(n.y)>.9?V(1,0,0):V(0,1,0).cross(n).normalize(),y=n.clone().cross(x).normalize(),P=g.attributes.position,vi=i=>g.index?g.index.getX(i):i,v=V(),F=piece(g,h.faceIndex,false);let a=1e9,b=-1e9,c=1e9,e=-1e9;for(const t of F)for(let j=0;j<3;j++){v.fromBufferAttribute(P,vi(t*3+j)).applyMatrix4(M);const s=x.dot(v),u=y.dot(v);a=Math.min(a,s);b=Math.max(b,s);c=Math.min(c,u);e=Math.max(e,u)}
    const hx=x.dot(h.point),hy=y.dot(h.point);let big=b-a>5||e-c>4;let done=0;if(/^pn/.test(m.name||'')&&!o.isInstancedMesh&&Math.abs(n.y)<.1){const q=cut(o,g,m,h.faceIndex,x,y,n,a,b,c,e,n.dot(h.point));if(q){let j=0,bd=1e9;q.R0.forEach((r,i)=>{const u=Math.max(r[0]-hx,hx-r[1],0)+Math.max(r[2]-hy,hy-r[3],0);if(u<bd){bd=u;j=i}});[a,b,c,e]=q.R0[j];o=q.i;id=j;done=1;big=false}}if(b-a>5){a=Math.max(a,hx-1.3);b=Math.min(b,hx+1.3)}if(e-c>4){c=Math.max(c,hy-1.3);e=Math.min(e,hy+1.3)}const w=b-a,q=e-c;if(w<.05||q<.05)return false;const at=x.clone().multiplyScalar((a+b)/2).addScaledVector(y,(c+e)/2).addScaledVector(n,n.dot(h.point)),mine=(W.rooms||[]).some(r=>r.far===m),see=mine||m.transparent&&m.opacity<.97||m.transmission>0;
  // the first bullet often goes straight through. Every hole makes the pane weaker
  let k=cracked.find(r=>r.n.dot(n)>.98&&r.c.distanceTo(at)<.25);if(R()>(k?.45+.25*k.k:arm===2?.62:.5)){if(!k)cracked.push(k={c:at.clone(),n,k:0});k.k++;const z=Math.min(1.5,Math.max(w,q)*1.1,rr(.42,1.15)*(arm===2?1.25:1)),r0=rr(0,6.283),cx=x.clone().multiplyScalar(Math.cos(r0)).addScaledVector(y,Math.sin(r0));cracks(h.point.clone().addScaledVector(n,.014),cx,n.clone().cross(cx),n,z,z);if(CAR&&CAR.crash)CAR.crash.spray(h.point.clone().addScaledVector(n,.05),n.clone().multiplyScalar(1.4),14,'#e6f1f2',.008);tinkle(h.distance*2);return see}
  broken.push({c:at.clone(),n,x,y,w,h:q});if(broken.length>420)broken.shift();
  if(see){if(!big&&!mine){if(o.isInstancedMesh){o.setMatrixAt(id,Z0);o.instanceMatrix.needsUpdate=true}else{const all=piece(g,h.faceIndex,true);if(all.length<60){if(g.index){for(const t of all)for(let j=0;j<3;j++)g.index.setX(t*3+j,0);g.index.needsUpdate=true}else{for(const t of all)for(let j=0;j<3;j++)P.setXYZ(t*3+j,0,-99,0);P.needsUpdate=true}}}}open(at.clone().addScaledVector(n,.01),x,y,n,w,q)}else dark(at.clone().addScaledVector(n,.010+R()*.012),x,y,n,w,q);
  const X=CAR&&CAR.crash;if(X){const n0=Math.min(9,2+w*q*3|0);for(let i=0;i<n0;i++)X.spray(at.clone().addScaledVector(x,rr(-.45,.45)*w).addScaledVector(y,rr(-.45,.45)*q).addScaledVector(n,.08),n.clone().multiplyScalar(rr(.4,1.6)),13,['#d9ece8','#eef7f5','#b4cfcb'][i%3],i%3?.013:.024)}tinkle(h.distance);tell('w');return see};
 // --- people
 const actors=[],fallen=[],M4=new T.Matrix4(),small=a=>{const e=a.l.elements;return Math.hypot(e[4],e[5],e[6])<.9},person=(o,d,far)=>{let b=null,m=far;if(!on||heist)return null;if(mp)return MP.aim(o,d,far);
  const test=(x,y,z,k,moving,f)=>{
   const t=bodyEntry(o,d,m,x,y+root.position.y,z,k,moving);
   if(t!=null){m=t;b=f}
  };
  for(const a of crowd().all){
   if(a.off||!a.m||small(a)||!inWorld(a.x,a.z)||!shown(a.par))continue;
   const e=a.m.elements,k=Math.hypot(e[4],e[5],e[6]),y=a.y-root.position.y;
   test(a.x,y,a.z,k,false,()=>{gone(a,true);drop(a.n,a.c,a.x,y,a.z,Math.atan2(e[8],e[10]),d,a,k)});
  }
  for(const s of OUT){
   const q=s.A?.o.visible?s.A.o:s.s.o,{x,y,z}=q.position;
   if(!q.visible||s.out>0||!inWorld(x,z))continue;
   test(x,y,z,1,true,()=>{s.out=70;q.visible=s.s.o.visible=false;drop(s.kind,new T.Color(s.shirt),x,y,z,q.rotation.y,d,null,1)});
  }
  for(const q of run.L)if(q.a&&q.k>=.9)test(q.x,q.y,q.z,q.k,true,()=>{
   const a=run.hit(q);drop(a.n,a.c,q.x,q.y,q.z,q.face,d,a,q.k)
  });
  return b&&{d:m,go:k=>{pw=k;b()}}
 };let pw=1;
 const drop=(n,col,x,y,z,yaw,d,a,scale)=>{let f=actors.find(q=>q.n===n&&!q.busy);if(!f&&actors.length<12){f={n,A:makeActor(n,'#'+col.getHexString())};actors.push(f);root.add(f.A.o)}if(!f){f=fallen.map(q=>q.f).find(q=>q.n===n)||actors[0];const i=fallen.findIndex(q=>q.f===f);if(i>=0){back.push(fallen[i]);fallen.splice(i,1)}}
  f.busy=1;const A=f.A;if(A.mesh){A.mesh.setColorAt(0,col);A.mesh.instanceColor.needsUpdate=true;A.shade.visible=A.pool.visible=false}A.o.scale.setScalar(scale);A.o.position.set(x,y,z);
  const side=d.x*Math.cos(yaw)-d.z*Math.sin(yaw),angle=Math.atan2(d.x,d.z);
  A.o.rotation.set(0,yaw,0,'YXZ');A.o.visible=true;const st=stain(f);st.visible=false;st.rotation.y=R()*6;fallen.push({f,a,t:0,y,yaw,side,angle,scale,s:(d.x*-Math.sin(yaw)+d.z*-Math.cos(yaw))<0?1:-1,tw:rr(-.5,.5),x,z,vx:d.x*.62*pw,vz:d.z*.62*pw,sp:.95+.14*pw});tell('p')},back=[];
 // blood: a short red spray where he was hit, and a stain that spreads under him while he lies there
 const stainT=pic(128,(k,n)=>{k.translate(n/2,n/2);for(let i=0;i<26;i++){const a=R()*6.283,q=R()**.6*n*.27,r=rr(.06,.17)*n;const g=k.createRadialGradient(Math.cos(a)*q,Math.sin(a)*q,r*.55,Math.cos(a)*q,Math.sin(a)*q,r);g.addColorStop(0,'rgba(92,6,9,.95)');g.addColorStop(1,'rgba(92,6,9,0)');k.fillStyle=g;k.fillRect(-n/2,-n/2,n,n)}}),stain=f=>{if(f.st)return f.st;const o=f.st=new T.Mesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),new T.MeshStandardMaterial({map:stainT,transparent:true,depthWrite:false,roughness:.22,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-4}));o.renderOrder=2;o.userData.keep=o.userData.move=1;root.add(o);return o};
 const people=dt=>{for(let i=fallen.length;i--;){const q=fallen[i],A=q.f.A,t0=q.t;q.t+=dt*(q.t<1.3?q.sp:1);if(q.vx||q.vz){const x=q.x+q.vx*dt,z=q.z+q.vz*dt;if(!W.solid(x,z)&&W.at(x,z,q.y)!=null&&Math.abs(W.at(x,z,q.y)-q.y)<.3){q.x=x;q.z=z;A.o.position.x=x;A.o.position.z=z}const k=Math.exp(-dt*4.2);q.vx*=k;q.vz*=k;if(Math.hypot(q.vx,q.vz)<.05)q.vx=q.vz=0}if(t0<1.3){const t=Math.min(1,q.t/.79),e=t*t*(2.45-1.45*t),flinch=Math.sin(Math.min(1,q.t/.23)*Math.PI),settle=Math.sin(Math.min(1,Math.max(0,q.t-.79)/.25)*Math.PI);
    A.limp=.25*flinch+.94*Math.sin(t*2.04);
    A.twist=q.side*(.43*flinch+.21*e)+q.tw*Math.sin(t*Math.PI);
    A.nod=.24*flinch-.12*e;
    const turn=q.angle-q.yaw-(q.s<0?Math.PI:0);
    A.o.rotation.y=q.yaw+Math.atan2(Math.sin(turn),Math.cos(turn))*e;
    A.o.rotation.x=q.s*(1.54*e+.11*flinch-.047*settle);
    A.o.rotation.z=q.side*.16*flinch+q.tw*.16*e;
    A.o.position.y=q.y+q.scale*(.15*e-.16*Math.sin(t*Math.PI)+.018*settle);
    A.step(Math.min(.03,dt),0)}{const o=q.f.st;if(q.t>.7){const u=Math.min(1,(q.t-.7)/9),w=.13+.63*Math.sqrt(u),a=q.f.A.o.rotation.y;o.visible=true;o.position.set(q.x+Math.sin(a)*q.s*.96*q.scale,q.y+.016,q.z+Math.cos(a)*q.s*.96*q.scale);o.scale.set(w,1,w);o.material.opacity=Math.max(0,Math.min(.89,(28-q.t)/2.5))}}if(q.t>28){A.o.visible=false;q.f.st.visible=false;q.f.busy=0;back.push(q);fallen.splice(i,1)}}
  for(let i=back.length;i--;){const q=back[i];q.t+=dt;if(!q.a)back.splice(i,1);else if(q.t>70&&Math.hypot(q.x-p.x,q.z-p.z)>22){gone(q.a,false);back.splice(i,1)}}};
 // --- one shot
 const count={p:0,w:0,c:0,t:0,shots:0},tell=k=>{count[k]++},dir=V(),org=V();
 const mz=V(),pt=V(),vel=V(),was=V(),col=new T.Color(),low=v=>{const q=v.clone();q.y-=root.position.y;return q};let aim=false,wide=false,recY=0,recX=0,backY=0,backX=0,shell=0,wisp=0,mark=0;
 const hitMark=(()=>{const e=document.createElement('div');e.className='gw';e.setAttribute('aria-hidden','true');e.style.cssText='position:fixed;left:50%;top:50%;width:34px;height:34px;margin:-17px 0 0 -17px;pointer-events:none;opacity:0;z-index:4';e.innerHTML='<svg viewBox="0 0 34 34" width="34" height="34" stroke="#fff" stroke-width="2.4" stroke-linecap="round"><path d="M5 5l7 7M29 5l-7 7M5 29l7-7M29 29l-7-7"/></svg>';$('gx').after(e);return k=>{mark=.22;e.firstChild.setAttribute('stroke',k?'#ff4a36':'#fff');return e}})(),markE=hitMark(0);mark=0;
 const fire=()=>{const K=GUNS[arm];if(!on||!get.on()||!arm||cool>0||HERO.scene||get.busy()||mp&&!MP.can(arm))return;cool=K.gap;count.shots++;kick=1;const eye=!HERO.behind,hid=zoom>0;
  cam.updateMatrixWorld();org.setFromMatrixPosition(cam.matrixWorld);cam.getWorldDirection(dir);
  snd.shot(arm,!!HERO.room(p.x,p.z));if(arm===2)setTimeout(()=>on&&arm===2&&snd.bolt(),190);
  if(hold.ok&&!hid){hold.at(MUZZLE[arm],mz)}else mz.copy(low(org)).addScaledVector(dir,.8).add(V(0,-.12,0));if(!hid)fx.muzzle(mz,dir,arm,vel,eye);hold.fire(K.pow);shell=arm===2?.50:.02;wisp=arm===2?.75:.4;
  // the view climbs with the shot, then most of it comes back by itself
  {const m=zoom?.35:aim?.6:1;recY+=K.kick*m;recX+=rr(-.45,.45)*K.kick*m}

  const skip=HERO.behind?org.distanceTo(V(p.x,p.y+1.5+root.position.y,p.z))+.2:0;org.addScaledVector(dir,skip);pt.copy(org).addScaledVector(dir,K.far);trace(org.clone(),K.far,K,0);if(mp)MP.fired(arm,low(pt));if(!heist&&!mp)run.scare(arm===2?60:44);if(!hid||arm===2)fx.tracer(mz,low(pt),arm);hud()},
 what=(h,mt,n)=>{if(mt.metalness>.45||/metal|steel|chrome|alu|rail|pipe/i.test(mt.name||''))return'metal';if(n.y>.8){const y=W.at(h.point.x,h.point.z,low(h.point).y+.2);if(y!=null&&Math.abs(y-low(h.point).y)<.3)return'ground'}return/wood|dock|plank|trunk|bark|deck/i.test(mt.name||'')?'wood':'wall'},
 trace=(org,far,K,deep)=>{const range=far,h=world(org,dir,far);if(h)far=h.distance;const m=person(org,dir,far);if(m)far=m.d;
  if(CAR&&CAR.crash){const lo=org.clone();lo.y-=root.position.y;const e=CAR.pick(lo,dir,far+1.5);if(e&&inWorld(e.x,e.z)){const v=CAR.body(e);if(v&&!v.far!==undefined){v.g.updateMatrixWorld(true);rc.set(org,dir);rc.near=0;rc.far=far+1.2;const c=rc.intersectObject(v.g,true).find(q=>q.object.visible!==false||v.far);if(c&&(!m||c.distance<m.d)){const r=CAR.crash.shot(v,e,c,dir,K.pow);pt.copy(c.point);const n=c.face?c.face.normal.clone().transformDirection(c.object.matrixWorld):dir.clone().negate();if(n.dot(dir)>0)n.negate();if(r!=='glass')fx.impact(low(c.point),n,dir,r==='tire'?'wall':'metal',col.set(r==='tire'?'#222':'#888'),arm);snd.hit(r==='tire'?'tire':r==='glass'?'glass':'metal',c.distance);hitMark(0);tell(r==='tire'?'t':'c');return hud()}}}}
  if(m){pt.copy(org).addScaledVector(dir,m.d);fx.impact(low(pt),dir.clone().negate(),dir,'body',col,arm);snd.hit('body',m.d);hitMark(1);m.go(K.pow);return hud()}
  // open water: the surface is not a thing to hit, so it is worked out here
  if(dir.y<0&&(!h||low(h.point).y<.06)){const t=(.08+root.position.y-org.y)/dir.y;if(t>0&&t<far){pt.copy(org).addScaledVector(dir,t);if(inWorld(pt.x,pt.z)){fx.impact(low(pt),V(0,1,0),dir,'water',col,arm);snd.hit('water',t)}return}}
  if(!h)return;pt.copy(h.point);const o=h.object,mt=Array.isArray(o.material)?o.material[h.face.materialIndex]||o.material[0]:o.material;if(!inWorld(h.point.x,h.point.z))return;if(glassy(mt)){if(smash(h,dir)&&deep<4)trace(h.point.clone().addScaledVector(dir,.09),range-h.distance-.09,K,deep+1);return}
  const n=h.face.normal.clone();if(o.isInstancedMesh){const q=new T.Matrix4();o.getMatrixAt(h.instanceId,q);n.transformDirection(q)}n.transformDirection(o.matrixWorld);if(n.dot(dir)>0)n.negate();const x=Math.abs(n.y)>.9?V(1,0,0):V(0,1,0).cross(n).normalize(),y=n.clone().cross(x),w=what(h,mt,n),z=.05*K.pow**.5+.03;dots(h.point.clone().addScaledVector(n,.008),x,y,n,z,z);col.copy(mt.color||col.set('#8d867a'));if(mt.map||mt.vertexColors)col.lerp(new T.Color(w==='ground'?'#8a7f6a':'#a39b8d'),.7);fx.impact(low(h.point),n,dir,w,col,arm);snd.hit(w,h.distance);if(CAR&&CAR.crash&&w!=='ground')CAR.crash.spray(h.point.clone().addScaledVector(n,.05),n.clone().multiplyScalar(1.8),5*K.pow|0,'#'+col.clone().lerp(new T.Color('#8d867a'),.4).getHexString(),.009)};
 // --- which gun, the scope, the buttons
 const hud=()=>{$('gx').classList.toggle('reflex',arm===3&&aim&&!HERO.behind);$('ggun').textContent=arm?GUNS[arm].name:'Hands free';$('gammo').hidden=!arm;for(const i of[1,2,3]){const b=$('gb'+i);b.hidden=!own[i];b.setAttribute('aria-pressed',arm===i)}$('gb0').hidden=!own[1]&&!own[2];$('gb0').setAttribute('aria-pressed',!arm);$('gfire').hidden=!arm;$('gzoom').hidden=!arm;$('gzoom').textContent=arm!==2?(aim?'Lower':'Aim'):zoom?SCOPE[zoom-1]+'x scope':'Scope';$('gx').hidden=!arm||zoom>0;$('gsc').hidden=!zoom;if(zoom)glass_();document.body.classList.toggle('armed',!!arm);document.body.classList.toggle('scoped',zoom>0)};
 // the view through the rifle's scope: a black tube, a lens with a soft dark edge and a coated rim, and a fine mil-dot sight
 let size0='',steady=0;const glass_=()=>{const c=$('gscc'),w=innerWidth,h=innerHeight,dp=Math.min(2,devicePixelRatio||1);$('gmag').textContent=SCOPE[zoom-1]+'x';if(size0===w+','+h)return;size0=w+','+h;c.width=w*dp;c.height=h*dp;const k=c.getContext('2d'),X=w/2,Y=h/2,r=Math.min(w,h)*.445;k.scale(dp,dp);k.fillStyle='#040405';k.fillRect(0,0,w,h);
  const ring=(a,b,st)=>{const g=k.createLinearGradient(X-r,Y-r*1.2,X+r,Y+r*1.2);st.forEach(([t,q])=>g.addColorStop(t,q));k.fillStyle=g;k.beginPath();k.arc(X,Y,a,0,7);k.arc(X,Y,b,0,7,true);k.fill()};
  // turrets out of focus behind the eyepiece, then the eyepiece itself with its grip
  k.filter='blur(7px)';k.fillStyle='#15161a';k.fillRect(X-r*.2,Y-r*1.62,r*.4,r*.62);k.fillRect(X+r*1.02,Y-r*.2,r*.6,r*.4);k.fillStyle='#24262b';k.fillRect(X-r*.17,Y-r*1.62,r*.07,r*.6);k.fillRect(X+r*1.02,Y-r*.17,r*.58,r*.06);k.filter='none';
  ring(r*1.23,r*1.005,[[0,'#3a3d43'],[.22,'#17181b'],[.55,'#0b0b0d'],[.8,'#1b1c20'],[1,'#2c2e33']]);for(let i=0;i<120;i++){const a=i/120*6.2832,l=.5-.5*Math.sin(a+.8);k.strokeStyle='rgba('+(150*l|0)+','+(154*l|0)+','+(162*l|0)+',.32)';k.lineWidth=r*.011;k.beginPath();k.moveTo(X+Math.cos(a)*r*1.13,Y+Math.sin(a)*r*1.13);k.lineTo(X+Math.cos(a)*r*1.215,Y+Math.sin(a)*r*1.215);k.stroke()}ring(r*1.115,r*1.1,[[0,'#6b6f77'],[.4,'#1a1b1e'],[1,'#3a3c42']]);ring(r*1.06,r*1.0,[[0,'#050506'],[.7,'#131417'],[1,'#4a4d54']]);
  k.globalCompositeOperation='destination-out';k.beginPath();k.arc(X,Y,r,0,7);k.fill();k.globalCompositeOperation='source-over';
  let g=k.createRadialGradient(X,Y,r*.62,X,Y,r*1.004);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(.45,'rgba(0,0,0,.10)');g.addColorStop(.78,'rgba(0,0,0,.52)');g.addColorStop(.93,'rgba(0,0,0,.92)');g.addColorStop(1,'#000');k.fillStyle=g;k.beginPath();k.arc(X,Y,r*1.004,0,7);k.fill();
  k.save();k.beginPath();k.arc(X,Y,r,0,7);k.clip();g=k.createLinearGradient(X-r,Y-r,X+r*.2,Y+r*.3);g.addColorStop(0,'rgba(120,190,255,.10)');g.addColorStop(.35,'rgba(150,120,255,.035)');g.addColorStop(.6,'rgba(0,0,0,0)');k.fillStyle=g;k.fillRect(X-r,Y-r,r*2,r*2);k.lineWidth=r*.012;k.strokeStyle='rgba(120,175,255,.16)';k.beginPath();k.arc(X,Y,r*.935,3.5,4.5);k.stroke();k.strokeStyle='rgba(90,230,170,.09)';k.beginPath();k.arc(X,Y,r*.91,.35,1.15);k.stroke();
  // the sight: thin lines at the middle, heavy posts further out, marks every tenth, longer at every fifth
  const L=(a,b,c,d,w,q='rgba(4,5,6,.94)')=>{k.strokeStyle=q;k.lineWidth=w;k.beginPath();k.moveTo(X+a*r,Y+b*r);k.lineTo(X+c*r,Y+d*r);k.stroke()},f=Math.max(1,r/330),gap=.018;for(const s of[-1,1]){L(s*gap,0,s*.62,0,f);L(s*.62,0,s,0,f*5);L(0,s*gap,0,s*.62,f);if(s>0)L(0,.62,0,1,f*5)}L(0,-.62,0,-1,f*1);
  for(let i=1;i<=12;i++){const t=i*.05,l=i%5===0?.026:i%2?.009:.016;for(const s of[-1,1]){L(s*t,-l,s*t,l,f);L(-l,s*t,l,s*t,f)}}k.fillStyle='rgba(4,5,6,.9)';k.font='600 '+Math.max(9,r*.030)+'px ui-monospace,Menlo,Consolas,monospace';k.textBaseline='middle';k.textAlign='left';for(const i of[5,10])k.fillText(String(i),X+r*.036,Y+i*.05*r);
  // wind and drop dots under the middle
  for(let y=2;y<=10;y+=2)for(let x=1;x<=y/2+1;x++)for(const s of[-1,1]){k.beginPath();k.arc(X+s*x*.05*r,Y+y*.05*r,f*1.05,0,7);k.fill()}k.fillStyle='#ff2a1c';k.shadowColor='#ff2a1c';k.shadowBlur=f*5;k.beginPath();k.arc(X,Y,f*1.5,0,7);k.fill();k.restore();const q=$('gread');q.style.top=Y+r*.60+'px';q.style.left=X+r*.16+'px'};
 // breathing moves the sight a little (Shift holds it still), and once you hold still the distance shows
 let bt=0,sx0=0,sy0=0;const through=dt=>{steady+=((get.steady()?.12:1)-steady)*Math.min(1,dt*4);bt+=dt;const A=.0011/Math.sqrt(SCOPE[zoom-1])*steady,a=Math.sin(bt*1.25)*A+Math.sin(bt*.47)*A*.8,b=Math.sin(bt*2.1+1)*A*.7+Math.sin(bt*.73)*A;look(a-sx0,b-sy0);sx0=a;sy0=b;
  $('gscc').style.transform=kick>.02?`translate(${(rr(-1,1)*kick*3).toFixed(1)}px,${(-kick*16).toFixed(1)}px) scale(${(1+kick*.05).toFixed(3)})`:'';
  if((rt-=dt)<0&&!moving()){rt=LITE.on?2.4:.7;org.setFromMatrixPosition(cam.matrixWorld);cam.getWorldDirection(dir);const h=world(org,dir,1500);const m=person(org,dir,h?h.distance:1500),d=m?m.d:h?h.distance:0;$('gdist').textContent=d?Math.round(d*1.0936)+' yd':'--- yd'}};let rt=0,turned=0;const moving=()=>performance.now()-turned<350;
 const sights=v=>{if(v&&!aim&&!wide)base=cam.fov;aim=v;hold.state.wantAds=v?1:0;hud()},scope=z=>{if(arm!==2)return sights(!!z);z=arm===2?Math.max(0,Math.min(SCOPE.length,z)):0;if(z&&!zoom){view0=HERO.behind;HERO.behind=false;base=cam.fov}if(!z&&zoom&&view0!=null){HERO.behind=view0;view0=null}zoom=z;ZOOM.k=z?SCOPE[z-1]:1;cam.fov=z?2*Math.atan(Math.tan(base*Math.PI/360)/SCOPE[z-1])*180/Math.PI:base;cam.updateProjectionMatrix();W.nearby&&W.nearby(p,0);hud()};
 let held=null;
 const take=i=>{held=null;if(i&&(!on||!own[i]&&!mp||heist&&i!==1))return;if(mp)MP.take(i);if(zoom)scope(0);if(aim||wide){aim=wide=false;hold.state.wantAds=hold.state.ads=0;cam.fov=base;cam.updateProjectionMatrix()}if(i&&FISH&&FISH.pole)FISH.act('pole');if(i&&W.bag&&W.bag.holding)W.bag.stow();if(i&&i!==arm)snd.draw(i);arm=i;HERO.gun=i?pose:null;hold.arm(i);shell=wisp=0;if(i)nearT=0;if(!i&&!mp&&document.pointerLockElement===dom)document.exitPointerLock();hud()};
 const pose=(A,pitch)=>hold.pose(A,pitch);
 const aimAt=dt=>{for(const i of[1,2,3])show[i].visible=!own[i];if(!arm)return;if(!HERO.behind&&!zoom)hold.eyes();else hold.feet();
  if(arm!==2&&(aim||wide)){wide=aim||hold.state.ads>0;cam.fov=base*(1-.30*hold.state.ads);cam.updateProjectionMatrix()}
  // a wall right in front: the gun comes up and back instead of going through it
  {const y=get.yaw(),L=arm===2?1.05:.72,sx=-Math.sin(y),sz=-Math.cos(y),b=W.solid(p.x+sx*L,p.z+sz*L)&&!HERO.room(p.x,p.z);hold.state.wall+=((b||mp&&MP.loading?1:0)-hold.state.wall)*Math.min(1,dt*9)}
  const g=hold.ok&&hold.gun;if(g){if(shell>0&&(shell-=dt)<=0){const m=g.matrixWorld;hold.at(PORT[arm],mz);const o=V(-1,0,0).transformDirection(m),u=V(0,1,0).transformDirection(m),f=V(0,0,1).transformDirection(m);if(!zoom)fx.shell(mz,o.multiplyScalar(rr(1.5,2.5)).addScaledVector(u,rr(1.2,2)).addScaledVector(f,rr(-.6,.1)).add(vel),arm)}
   if(wisp>0&&!zoom){wisp-=dt;if(R()<dt*(arm===2?17:11))fx.wisp(hold.at(MUZZLE[arm],mz),vel)}}};
 const start=()=>{if(on)end();on=true;picked=false;model();load();snd.wake();near=null;was.copy(p);own[1]=own[2]=own[3]=0;arm=0;count.shots=count.p=count.w=count.c=count.t=0;document.body.classList.add('shooting');stand.visible=true;const[x,z]=HERO.world(room,-.2,7.1),[a,b]=HERO.world(room,U,Q);get.start(x,z,a,b,5.2);HERO.behind=true;say('Three guns are on the blue stand. Walk up to it to pick them up.',9);hud()};
 const startHeist=(x,z)=>{if(on)end();load();on=heist=true;stand.visible=false;own[1]=1;own[2]=own[3]=0;document.body.classList.add('shooting','heist');get.start(x,z,x,z-17,5.15);HERO.behind=false;take(1);was.copy(p)};
 // the team match: the same guns, on the barge (bay-match/)
 let from=null;const MP=makeMatch({W,root,cam,p,HERO,badger:f=>BADGER?f(BADGER):wantB.push(f),G:{fx,snd,get arm(){return arm},get aim(){return aim||zoom>0},take,yaw:get.yaw,pitch:get.pitch,vel:()=>vel.length(),
  open(){if(on)end();from=get.on()&&!get.busy()?[p.x,p.z,p.x-Math.sin(get.yaw()),p.z-Math.cos(get.yaw()),p.y]:null;on=mp=true;model();load();snd.wake();near=null;was.copy(p);own[1]=own[2]=1;own[3]=1;arm=0;stand.visible=false;document.body.classList.add('shooting')},begin(x,z,tx,tz,y){if(zoom)scope(0);get.start(x,z,tx,tz,y);was.copy(p)},close(){if(on)end();get.start(...(from||[905,-675,1010,-664,5.15]))},
  drop(n,c,x,y,z,yaw,d){pw=1;drop(n,c,x,y,z,yaw,d,null,1)},still(){held=drag=null;get.still()},focus(){dom.focus?.({preventScroll:true})}}});
 const end=()=>{if(!on)return;if(mp){mp=false;MP.leave()}heist=false;resume=0;drag=null;picked=false;
  for(const q of [...fallen,...back])if(q.a)gone(q.a,false);
  for(const f of actors){f.A.o.visible=false;f.busy=0;if(f.st)f.st.visible=false}
  fallen.length=back.length=0;run.reset();fx.reset();
  mark=cool=recY=recX=backY=backX=kick=0;own[1]=own[2]=own[3]=0;document.body.classList.remove('heist');if(zoom)scope(0);take(0);on=false;stand.visible=false;markE.style.opacity=0;document.body.classList.remove('shooting','armed','scoped');$('gsay').hidden=true};
 // --- mouse, touch and keys. They come before everything else while a gun is out
 const ready=()=>on&&arm&&get.on()&&!get.busy(),coarse=matchMedia('(pointer:coarse)').matches,cap=(n,f)=>addEventListener(n,f,true),sens=()=>zoom?1.6/SCOPE[zoom-1]:aim?.65:1;
 cap('pointerdown',e=>{if(!ready()||e.target!==dom)return;e.stopImmediatePropagation();e.preventDefault();dom.focus&&dom.focus({preventScroll:true});if(e.button===2)return scope(zoom||aim?0:1);if(e.button===0&&!coarse&&!heist&&e.pointerType==='mouse'){
   if(arm===3)held=e.pointerId;
   fire();
   if(!lock){const q=dom.requestPointerLock?.();q?.catch?.(()=>{})}
   if(!lock)drag={x:e.clientX,y:e.clientY,m:0,t:performance.now(),fired:true};
   return
  }
  if(lock)return e.button?0:fire();drag={x:e.clientX,y:e.clientY,m:0,t:performance.now()};});
 cap('pointermove',e=>{if(!ready())return;if(Math.abs(e.movementX)+Math.abs(e.movementY)>0)turned=performance.now();if(lock){hold.turn(-e.movementX*.0021,-e.movementY*.0021);look(-e.movementX*.0021*sens(),-e.movementY*.0021*sens());return}if(!drag)return;e.stopImmediatePropagation();const x=e.clientX-drag.x,y=e.clientY-drag.y;drag.m+=Math.abs(x)+Math.abs(y);drag.x=e.clientX;drag.y=e.clientY;hold.turn(x*.003,y*.003);look(x*.0042*sens(),y*.0036*sens())});
 const release=e=>{if(held===e.pointerId)held=null};
 cap('pointercancel',release);cap('blur',()=>{held=drag=null});
 cap('pointerup',e=>{release(e);if(!drag)return;const q=drag;drag=null;e.stopImmediatePropagation();if(!q.fired&&q.m<9&&performance.now()-q.t<400&&!coarse)fire()});dom.addEventListener('contextmenu',e=>{if(on)e.preventDefault()});document.addEventListener('pointerlockchange',()=>{lock=document.pointerLockElement===dom;if(lock)drag=null;else held=null});
 cap('wheel',e=>{if(!ready()||arm!==2||!zoom)return;e.stopImmediatePropagation();scope(Math.max(1,zoom+(e.deltaY<0?1:-1)))});
 cap('keydown',e=>{if(!on||!get.on()||get.busy()||e.metaKey||e.ctrlKey||e.altKey||document.querySelector('dialog[open]'))return;const q=e.key.length===1?e.key.toLowerCase():e.key;let u=1;if(mp){if(q==='Tab'){MP.tab(1)}else if(q==='Escape'&&!zoom)MP.menu();else if(q==='r')MP.reload();else if(q===' '||/^(Arrow|Shift)/.test(q)||/^[wasdv]$/.test(q)&&!(q==='v'&&zoom))return;else if(/^[124]$/.test(q)){if(!MP.hold||MP.state.ph==='ready')take(q==='4'?3:+q)}else if(q==='f'){if(!e.repeat)fire()}else if(q==='z')arm!==2?sights(!aim):scope(zoom>=SCOPE.length?0:zoom+1);else if(zoom&&q==='Escape')scope(0);else if(q.length>1)return;e.preventDefault();e.stopImmediatePropagation();return}if(heist&&/^[1234]$/.test(q))return;else if(/^[1234]$/.test(q))q==='3'?take(0):q==='4'?(own[3]?take(3):say(picked?'Loading Honey Badger…':'Pick it up at the gas station first.')):own[+q]?take(+q):say('Pick it up at the gas station first.');else if(arm&&(q===' '||q==='f')&&(q==='f'||e.target.tagName!=='BUTTON')){if(!e.repeat)fire()}else if(arm&&q==='z')arm!==2?sights(!aim):scope(zoom>=SCOPE.length?0:zoom+1);else if(zoom&&q==='Escape')scope(0);else if(zoom&&q==='v');else if(/^[pon ft]$/.test(q));else u=0;if(u){e.preventDefault();e.stopImmediatePropagation()}});
 cap('keyup',e=>{if(mp&&e.key==='Tab')MP.tab(0)});
 $('gfire').onpointerdown=e=>{e.preventDefault();if(arm===3)held=e.pointerId;fire()};$('gzoom').onclick=()=>arm!==2?sights(!aim):scope(zoom>=SCOPE.length?0:zoom+1);for(const i of[0,1,2,3])$('gb'+i).onclick=()=>{take(i);dom.focus&&dom.focus({preventScroll:true})};
 return{match:MP,get mp(){return mp},start,startHeist,end,fire,take,scope,count,look,get on(){return on},get arm(){return arm},set own(v){own[1]=own[2]=v},hold,fx,run,snd,load,get lying(){return fallen.length},broken,
  step(dt){cool-=dt;
   if(held!=null){
    if(!ready()||arm!==3||document.hidden||document.querySelector('dialog[open]'))held=null;
    else if(cool<=0)fire()
   }
   kick*=Math.max(0,1-dt*9);if(on||fx.live)fx.tick(dt);run.tick(dt);
   if(dt>0){vel.copy(p).sub(was).divideScalar(dt);if(vel.length()>14)vel.set(0,0,0);was.copy(p)}
   if(mark>0||markE.style.opacity>0){mark-=dt;markE.style.opacity=Math.max(0,Math.min(1,mark*9)).toFixed(2);markE.style.transform='scale('+(1+Math.max(0,mark)*1.6).toFixed(3)+')'}
   if(arm){const u=recY*Math.min(1,dt*34),v=recX*Math.min(1,dt*34);recY-=u;recX-=v;backY+=u*.72;backX+=v*.72;const c=Math.min(1,dt*5.5)*(recY<.002?1:.15),y=backY*c,x=backX*c;backY-=y;backX-=x;if(u||v||y||x)look(v-x,u-y);$('gx').style.transform='scale('+(1+kick*1.1+Math.min(.8,vel.length()*.13)-(aim?.35:0)).toFixed(3)+')';hold.state.run=vel.length();hold.tick(dt);
    if(warm.length&&cool<-.05){const t0=performance.now();while(warm.length&&performance.now()-t0<2)prepare(warm.pop())}}
   if(fallen.length||back.length)people(dt);if(!on)return;if(left>0&&(left-=dt)<=0)$('gsay').hidden=true;if(!get.on())return;if(!mp&&arm&&get.busy()){resume=arm;take(0)}else if(resume&&!get.busy()){take(resume);resume=0}
   if(!heist&&!mp&&!picked&&Math.hypot(p.x-stand.position.x,p.z-stand.position.z)<1.75&&Math.abs(p.y-stand.position.y)<1){picked=true;own[1]=own[2]=1;own[3]=+(modelReady&&hold.ok);take(own[3]?3:2);say(coarse?'Drag to aim. Hold Fire with the Badger.':'Hold to fire the Badger. Right-click to aim. 1 handgun, 2 rifle, 3 put away, 4 Honey Badger.',12)}
   if(!mp){const a=p.x-stand.position.x,b=p.z-stand.position.z,d=Math.hypot(a,b);if(d<1.12&&d>.01&&Math.abs(p.y-stand.position.y)<1){p.x+=a/d*(1.12-d);p.z+=b/d*(1.12-d)}}
   if(zoom)through(dt);aimAt(dt);if(mp)MP.step(dt)}}}
