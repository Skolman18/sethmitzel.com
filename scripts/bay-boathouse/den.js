import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {chamfer} from '../billionaire-places/bay2/look/goods.js';
import {DEN,DOOR,VIEW,TABLE,CABINETS,LOUNGE} from './layout.mjs';
import {denLight,U} from './denlight.js';
import {table} from './cards.js';
// The gambling room's own shell and furniture: black ribbed walls, a dark polished floor, a lit strip along the ceiling, brass, and a long
// window toward the bay. a runs along the waterfront, c toward the water, y=0 is the floor.
const paint=(w,h,f,rx=1,ry=1)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(rx,ry);return t};
export function buildDen({G,seat}){
 let n=7;const rnd=()=>(n=n*16807%2147483647)/2147483647;
 const std=o=>denLight(new T.MeshStandardMaterial(o)),B={},W=DEN.W/2-.3,D=DEN.hd-.3,H=DEN.H,V=VIEW;
 const M={wall:std({color:'#1a1b1e',roughness:.8}),rib:std({color:'#26272b',roughness:.68}),ceil:std({color:'#0b0b0d',roughness:.9}),brass:std({color:'#c89a4c',roughness:.28,metalness:.9}),leather:std({color:'#241a17',roughness:.46}),dark:std({color:'#141416',roughness:.35,metalness:.5}),
  floor:std({roughness:.24,map:paint(1024,1024,(x,w,h)=>{for(let r=0;r<8;r++){let u=-rnd()*300;while(u<w){const l=300+rnd()*260,k=22+rnd()*13;x.fillStyle=`rgb(${k*1.35|0},${k|0},${k*.8|0})`;x.fillRect(u,r*128,l,128);for(let i=0;i<40;i++){x.fillStyle=rnd()<.5?'rgba(0,0,0,.16)':'rgba(140,96,64,.06)';x.fillRect(u,r*128+rnd()*128,l,1+rnd()*2)}x.fillStyle='rgba(0,0,0,.7)';x.fillRect(u+l-2,r*128,2,128);u+=l}x.fillStyle='rgba(0,0,0,.75)';x.fillRect(0,r*128+126,w,2)}},6,4)}),
  rug:std({roughness:.96,map:paint(1024,768,(x,w,h)=>{x.fillStyle='#3b1015';x.fillRect(0,0,w,h);x.strokeStyle='#a57f3f';x.lineWidth=7;x.strokeRect(34,34,w-68,h-68);x.lineWidth=2;x.strokeRect(52,52,w-104,h-104);for(let i=0;i<11;i++)for(let j=0;j<8;j++){const u=106+i*81,v=104+j*80;x.strokeStyle='#6d2b2a';x.lineWidth=3;x.beginPath();x.moveTo(u,v-36);x.lineTo(u+36,v);x.lineTo(u,v+36);x.lineTo(u-36,v);x.closePath();x.stroke();x.fillStyle='#8d6a37';x.beginPath();x.arc(u,v,4,0,7);x.fill()}for(let i=0;i<16000;i++){x.fillStyle=rnd()<.5?'rgba(0,0,0,.14)':'rgba(255,220,180,.05)';x.fillRect(rnd()*w,rnd()*h,2,2)}})}),
  glow:new T.MeshBasicMaterial({color:new T.Color('#ffb25a').multiplyScalar(1.5)}),lamp:new T.MeshBasicMaterial({color:new T.Color('#ffe2b0').multiplyScalar(1.7)})};
 const add=(m,g)=>(B[m]??=[]).push(g.index?g.toNonIndexed():g),box=(m,a,y,c,w,h,d,ry=0)=>{const g=new T.BoxGeometry(w,h,d).translate(0,h/2,0);if(ry)g.rotateY(ry);add(m,g.translate(a,y,c))},cyl=(m,a,y,c,r,h,q=20,R=r)=>add(m,new T.CylinderGeometry(r,R,h,q).translate(a,y+h/2,c));
 const soft=(m,w,h,d,a,y,c,b=.05)=>{const g=chamfer(w,h,d,b).translate(a,y+h/2,c);for(const k in g.attributes)if(!/^(position|normal|uv)$/.test(k))g.deleteAttribute(k);if(!g.attributes.uv)g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count*2),2));add(m,g)};
 box('floor',0,-.05,0,DEN.W-.02,.062,DEN.hd*2-.3);box('ceil',0,H,0,DEN.W-.3,.06,DEN.hd*2-.3);
 // walls: [middle, length] pieces with ribs standing off a black board. ax: which way the wall runs
 const wall=(ax,s,p0,p1,y0,y1)=>{const m=(p0+p1)/2,l=p1-p0,at=s*((ax==='a'?D:W)+.02),put=(k,p,y,w,h,t,o)=>ax==='a'?box(k,p,y,at-s*o,w,h,t):box(k,at-s*o,y,p,t,h,w);put('wall',m,y0,l,y1-y0,.05,0);const q=Math.max(1,Math.round(l/.24));for(let i=0;i<q;i++)put('rib',p0+(i+.5)*l/q,y0,.13,y1-y0,.05,.05)};
 wall('a',-1,-W,W,0,H);wall('c',1,-D,D,0,H);
 wall('a',1,-W,V.a0,0,H);wall('a',1,V.a1,W,0,H);wall('a',1,V.a0,V.a1,0,V.y0);wall('a',1,V.a0,V.a1,V.y1,H);
 const d0=DOOR.c-DOOR.half,d1=DOOR.c+DOOR.half;wall('c',-1,-D,d0,0,H);wall('c',-1,d1,D,0,H);wall('c',-1,d0,d1,DOOR.h,H);
 // skirting, and a strip of warm light tucked behind a brass lip below the ceiling
 for(const s of[-1,1]){box('brass',0,.1,s*(D-.06),2*W,.022,.03);box('brass',0,H-.32,s*(D-.15),2*W,.05,.03);box('glow',0,H-.3,s*(D-.08),2*W,.03,.05);box('brass',s*(W-.15),H-.32,0,.03,.05,2*D);box('glow',s*(W-.08),H-.3,0,.05,.03,2*D)}
 box('brass',W-.06,.1,0,.03,.022,2*D);for(const[p,q]of[[-D,d0],[d1,D]])box('brass',-W+.06,.1,(p+q)/2,.03,.022,q-p);
 // the doorway: a black passage through both walls with a brass frame on each face
 for(const x of[-7.42,-W+.06]){for(const s of[-1,1])box('brass',x,0,DOOR.c+s*(DOOR.half+.03),.07,DOOR.h+.06,.06);box('brass',x,DOOR.h,DOOR.c,.07,.06,2*DOOR.half+.12)}
 for(const s of[-1,1])box('wall',-7.06,0,DOOR.c+s*(DOOR.half-.01),.7,DOOR.h,.04);box('wall',-7.06,DOOR.h-.03,DOOR.c,.7,.04,2*DOOR.half);box('floor',-7.1,-.05,DOOR.c,.7,.066,2*DOOR.half);
 // window: black frame, thin bars, a deep ledge
 const vm=(V.a0+V.a1)/2,vw=V.a1-V.a0;for(let i=0;i<=4;i++)box('dark',V.a0+vw*i/4,V.y0,D+.1,.07,V.y1-V.y0,.16);for(const y of[V.y0-.03,V.y1-.03])box('dark',vm,y,D+.1,vw+.1,.06,.2);for(const x of[V.a0+.01,V.a1-.01])box('dark',x,V.y0,D+.13,.05,V.y1-V.y0,.33);box('dark',vm,V.y1-.05,D+.13,vw,.05,.33);box('dark',vm,V.y0-.02,D-.06,vw+.24,.045,.34);
 // the lamp over the blackjack table
 for(const o of[-.8,.8])cyl('brass',TABLE.a+o,2.62,TABLE.c-.1,.012,H-2.62,8);soft('dark',2.1,.16,.42,TABLE.a,2.47,TABLE.c-.1,.04);box('brass',TABLE.a,2.45,TABLE.c-.1,2.12,.03,.44);box('lamp',TABLE.a,2.44,TABLE.c-.1,2,.014,.32);
 {const g=new T.PlaneGeometry(4.6,3.5).rotateX(-Math.PI/2).translate(TABLE.a,.018,TABLE.c);add('rug',g)}
 // downlights, one in front of each machine
 for(const[a,c]of[...CABINETS.map(q=>[q.a,q.c+1.25]),[5.3,2.6],[-5.2,-1.6]]){cyl('dark',a,H-.12,c,.09,.12,20);add('lamp',new T.CircleGeometry(.065,18).rotateX(Math.PI/2).translate(a,H-.122,c))}
 // a brass-edged plinth ties the machines together
 box('dark',1.7,0,-D+.17,8.5,.05,.9);box('glow',1.7,.012,-D+.63,8.4,.012,.012);
 // armchairs and a low table facing the bay
 for(const{a,c}of LOUNGE){soft('leather',.62,.2,.66,a,.24,c,.05);soft('leather',.60,.12,.6,a,.42,c+.02,.05);soft('leather',.86,.62,.17,a,.24,c-.36,.06);for(const s of[-1,1]){soft('leather',.15,.42,.76,a+s*.385,.22,c-.02,.055);for(const t of[-1,1])cyl('brass',a+s*.33,.012,c+t*.28,.016,.24,10)}seat(a,c+.03,a,c+2,.56,'chair')}
 cyl('brass',5.275,.012,3.1,.17,.02,28);cyl('brass',5.275,.02,3.1,.018,.5,12);cyl('dark',5.275,.52,3.1,.24,.03,32);
 // lit lettering on the far wall
 const neon=(t,w,h,a,y,c,ry,col,font)=>{const map=paint(1024,Math.round(1024*h/w),(x,A,b)=>{x.textAlign='center';x.textBaseline='middle';let f=b*.62;x.font=font.replace('#',f);while(x.measureText(t).width>A*.9)x.font=font.replace('#',f*=.95);x.shadowColor=col;x.shadowBlur=b*.16;x.strokeStyle=col;x.lineWidth=b*.045;x.lineJoin='round';for(let i=0;i<3;i++)x.strokeText(t,A/2,b/2);x.shadowBlur=0;x.strokeStyle='#fff3da';x.lineWidth=b*.014;x.strokeText(t,A/2,b/2)});const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,color:new T.Color(1.5,1.5,1.5)}));m.position.set(a,y,c);m.rotation.y=ry;m.renderOrder=3;G.add(m)};
 neon('The Back Room',4.6,1.15,W-.13,2.45,0,-Math.PI/2,'#ff9a35','italic 400 #px Georgia,serif');
 neon('RIVER REELS',3.4,.62,1.7,3.05,-D+.13,0,'#4fd0d8','700 #px Georgia,serif');
 for(const k in B){const L=B[k].map(g=>{for(const q in g.attributes)if(!/^(position|normal|uv)$/.test(q))g.deleteAttribute(q);return g}),o=new T.Mesh(mergeGeometries(L),M[k]);o.receiveShadow=!/glow|lamp/.test(k);G.add(o)}
 table.attach(G);
 return{tick(){U.dInv.value.copy(G.matrixWorld).invert();table.tick()}};
}
