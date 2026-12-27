import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {homeTypes} from '../paradise/homes.js';
import {height as southHeight,LINES,roadY} from './meadows.js';
import D from './around.json';
// Everything else around Sibley Bay and Paradise Valley. Building outlines come from Microsoft's open building footprints (ODbL), street lines from
// the U.S. Census Bureau and ground heights from the U.S. Geological Survey. House styles and colors are guesses. The ground between is Google's own model.
const ART=new Set(['W Burleigh Ave','E Burleigh Ave','48th Ave S','48th Ave SW','S 12th St','S Washington St']);
const near=(P,x,z)=>{let m=1e18,b;for(let i=1;i<P.length;i++){const a=P[i-1],c=P[i],dx=c[0]-a[0],dz=c[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1))),X=a[0]+dx*t,Z=a[1]+dz*t,d=(X-x)**2+(Z-z)**2;if(d<m){m=d;b=[X,Z,a[2]+(c[2]-a[2])*t]}}b.push(Math.sqrt(m));return b};
// streets, with a point every few metres and heights eased into the streets that were already built
export const ROADS=D.r.map(r=>{const P=[];for(let i=1;i<r.p.length;i++){const a=r.p[i-1],b=r.p[i],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/6));for(let j=0;j<n;j++)P.push([0,1,2].map(k=>(a[k]+(b[k]-a[k])*j/n)*(k===2?.1:1)))}P.push([r.p.at(-1)[0],r.p.at(-1)[1],r.p.at(-1)[2]/10]);
 // smooth out bumps in the survey
 for(let q=0;q<3;q++)for(let i=1;i<P.length-1;i++)P[i][2]=(P[i-1][2]+2*P[i][2]+P[i+1][2])/4;
 for(const p of P){let m=45,h=0;for(const n in LINES){const q=near(LINES[n][1].map(a=>[a[0],a[1],0]),p[0],p[1]);if(q[3]<m){m=q[3];h=roadY(n,q[0])}}if(m<45)p[2]=h+(p[2]-h)*Math.max(0,m-6)/39;if(p[0]>1186&&p[0]<1280&&p[1]>-2440)p[2]=5.17+(p[2]-5.17)*Math.min(1,Math.max(0,(p[0]-1238)/40));const s=southHeight(p[0],p[1]);if(s!=null)p[2]=Math.max(p[2],s+.07)}
 const zs=P.reduce((a,p)=>a+p[1],0)/P.length,xs=P.reduce((a,p)=>a+p[0],0)/P.length,art=ART.has(r.n),town=!art&&(zs<-2480||(zs<-1690&&xs<800));return{n:r.n,P,art,town,w:art?4.6:town?5:3.8}});
// index of everything by 48 m squares
const S=48,C=new Map(),key=(a,b)=>a*4096+b,push=(x0,x1,z0,z1,o)=>{for(let a=Math.floor(x0/S);a<=Math.floor(x1/S);a++)for(let b=Math.floor(z0/S);b<=Math.floor(z1/S);b++){const k=key(a,b);C.has(k)?C.get(k).push(o):C.set(k,[o])}},cell=(x,z)=>C.get(key(Math.floor(x/S),Math.floor(z/S)))||[];
const lane=(a,b,w,k,r)=>{const e=w+7;push(Math.min(a[0],b[0])-e,Math.max(a[0],b[0])+e,Math.min(a[1],b[1])-e,Math.max(a[1],b[1])+e,{k,a,b,w,r})};
for(const r of ROADS)for(let i=1;i<r.P.length;i++)lane(r.P[i-1],r.P[i],r.w,0,r);
const nearestRoad=(x,z)=>{let m=150,o=null;for(const r of ROADS){const q=near(r.P,x,z);if(q[3]<m){m=q[3];o={x:q[0],z:q[1],h:q[2],d:q[3],r}}}for(const n in LINES){const q=near(LINES[n][1].map(a=>[a[0],a[1],0]),x,z);if(q[3]<m){m=q[3];o={x:q[0],z:q[1],h:roadY(n,q[0]),d:q[3],r:{w:LINES[n][0],town:LINES[n][0]>5}}}}return o};
const hash=(x,z)=>{let h=(Math.round(x)*374761393+Math.round(z)*668265263)|0;h=Math.imul(h^h>>>13,1274126177);return((h^h>>>16)>>>0)/4294967296};
// each outline becomes a home, a shed, a shop or a larger building, turned so the front faces its street
const ALL=D.b.map(([x,z,w,d,deg,area,h10])=>{const a=deg*Math.PI/180,q=nearestRoad(x,z),h=h10/10,f=[[Math.cos(a),Math.sin(a),d,w],[-Math.cos(a),-Math.sin(a),d,w],[-Math.sin(a),Math.cos(a),w,d],[Math.sin(a),-Math.cos(a),w,d]];let b=f[2],m=-9;if(q)for(const g of f){const s=g[0]*(q.x-x)+g[1]*(q.z-z)+(area<90||area>430?0:0);if(s>m){m=s;b=g}}
 const k=area<95||Math.min(w,d)<7.5?'shed':area>520||(Math.max(w,d)/Math.min(w,d)>2.5&&area>200)?'big':'home',e=hash(x,z);return{x,z,h,ry:Math.atan2(b[0],b[1]),W:b[2],L:b[3],k,e,q,area,t:[0,2,3,1,0,3][e*6|0]}});
// leave out anything the older outlines put on top of a street
export const B=ALL.filter(b=>!b.q||b.q.d>b.q.r.w+Math.min(b.W,b.L)*.4);
for(const b of B){const c=Math.cos(b.ry),s=Math.sin(b.ry),r=Math.hypot(b.W,b.L)/2+4;push(b.x-r,b.x+r,b.z-r,b.z+r,{k:1,b,c,s});if(b.k==='home'&&b.q&&b.q.d<95&&b.q.d>b.q.r.w+b.L/2){const g=[3.2,3.1,-2.9,2.9][b.t]*b.W/13.6,x=b.x+g*c+(b.L/2-1)*s,z=b.z-g*s+(b.L/2-1)*c,n=near(b.q.r.P||[[b.q.x,b.q.z,b.q.h],[b.q.x+.1,b.q.z,b.q.h]],x,z),l=n[3]||1,o=b.q.r.w;b.dr=[[x,z,b.h+.02],[n[0]+(x-n[0])*o/l,n[1]+(z-n[1])*o/l,n[2]]];lane(b.dr[0],b.dr[1],3,2,b)}}
const along=(o,x,z)=>{const{a,b}=o,dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));return[Math.hypot(a[0]+dx*t-x,a[1]+dz*t-z),a[2]+(b[2]-a[2])*t]};
const inside=(o,x,z,p)=>{const X=x-o.b.x,Z=z-o.b.z;return Math.abs(X*o.c-Z*o.s)<o.b.W/2+p&&Math.abs(X*o.s+Z*o.c)<o.b.L/2+p};
// height of streets and driveways, where they are
export const height=(x,z)=>{let m=1e9,h;for(const o of cell(x,z))if(o.k!==1){const q=along(o,x,z),e=q[0]-(o.k?3:o.w+(o.r.town?4:.8));if(e<=0){const s=q[0]+(o.k?9:0);if(s<m){m=s;h=q[1]+(o.k?.04:.05)}}}return h};
// how low to press Google's ground so it stays under the new streets, driveways and homes
export const field=(x,z)=>{let r=null,m=1e9,p=null,d=null;for(const o of cell(x,z)){if(o.k===1){if(inside(o,x,z,2.4))p=o.b.h-.3}else{const q=along(o,x,z);if(!o.k){if(q[0]<o.w+(o.r.town?4.8:1.8)&&q[0]<m){m=q[0];r=q[1]-.3}}else if(q[0]<4)d=q[1]-.25}}return r??p??d};
export const solid=(x,z)=>{for(const o of cell(x,z))if(o.k===1&&inside(o,x,z,.35))return true;return false};
export const roofAt=(x,z)=>{for(const o of cell(x,z))if(o.k===1&&inside(o,x,z,2))return o.b.h+(o.b.k==='shed'?5:11);return 0};
export const nameAt=(x,z)=>{let m=16,n='';for(const o of cell(x,z))if(!o.k){const q=along(o,x,z)[0];if(q<m){m=q;n=o.r.n}}return n&&n.replace(/ Dr$/,' Drive').replace(/ Ln$/,' Lane').replace(/^48th Ave S$/,'48th Avenue South').replace(/ SW$/,' Southwest').replace(/ Loop$/,' Loop').replace(/ St$/,' Street').replace(/ Ave$/,' Avenue').replace(/ Rd$/,' Road').replace(/ Ci?r$/,' Circle').replace(/ Pl$/,' Place').replace(/^W /,'West ').replace(/^E /,'East ').replace(/^S /,'South ')};
export function buildAround({K,std,mesh,M,R,rr,wood,lm,big,small,sg,txt,inst,G}){
 const asph=std('#fff',{map:M.tan.map,roughness:1,side:2}),conc=std('#cbc7bb',{roughness:1,side:2}),curb=std('#bdb8ab',{roughness:1,side:2}),wht=std('#e2dfd2',{roughness:1,side:2}),yel=std('#c9973a',{roughness:1,side:2});
 const geo=()=>({v:[],u:[],i:[]}),flush=(g,m)=>{if(!g.i.length)return;const q=new T.BufferGeometry();q.setAttribute('position',new T.Float32BufferAttribute(g.v,3));q.setAttribute('uv',new T.Float32BufferAttribute(g.u,2));q.setAttribute('normal',new T.Float32BufferAttribute(g.v.map((_,i)=>i%3===1?1:0),3));q.setIndex(g.i);mesh(q,m)};
 const crossing=r=>p=>{for(const o of cell(p[0],p[1]))if(!o.k&&o.r!==r&&along(o,p[0],p[1])[0]<o.w+r.w*.2+.6)return true;for(const n in LINES)if(Math.abs(LINES[n][1][0][0]-p[0])<700&&near(LINES[n][1].map(a=>[a[0],a[1],0]),p[0],p[1])[3]<LINES[n][0]+1)return true;return false};
 const rib=(g,P,a,b,y,skip)=>{let ok=false;P.forEach((p,i)=>{if(skip&&skip[i]){ok=false;return}const s=P[Math.max(0,i-1)],e=P[Math.min(P.length-1,i+1)],l=Math.hypot(e[0]-s[0],e[1]-s[1])||1,nx=-(e[1]-s[1])/l,nz=(e[0]-s[0])/l,k=g.v.length/3;for(const o of[a,b]){const x=p[0]+nx*o,z=p[1]+nz*o;g.v.push(x,p[2]+y,z);g.u.push(x/5,z/5)}if(ok)g.i.push(k-2,k-1,k,k,k-1,k+1);ok=true})};
 // split by area, so only what is in view gets drawn
 const Z=new Map(),zone=(x,z,n)=>{const k=Math.floor(x/900)+','+Math.floor(z/900);if(!Z.has(k))Z.set(k,{});const q=Z.get(k);return q[n]=q[n]||geo()};
 const signs=new Set();for(const r of ROADS)for(let s=0;s<r.P.length-1;s+=60){const P=r.P.slice(s,s+61),[x,z]=P[0],sk=P.map(crossing(r));rib(zone(x,z,r.town?'asph':'road'),P,-r.w,r.w,.05);
  if(r.town)for(const q of[-1,1]){rib(zone(x,z,'curb'),P,q*r.w,q*(r.w+.5),.12,sk);rib(zone(x,z,'conc'),P,q*(r.w+2.2),q*(r.w+3.7),.07,sk)}else for(const q of[-1,1])rib(zone(x,z,'dry'),P,q*r.w,q*(r.w+.9),.02,sk);
  if(r.art){for(const q of[-1,1])rib(zone(x,z,'wht'),P,q*(r.w-1.05),q*(r.w-.92),.08,sk);for(let i=0;i<P.length-1;i+=2)if(!sk[i]){const a=P[i],b=P[i+1],m=[a[0]+(b[0]-a[0])*.5,a[1]+(b[1]-a[1])*.5,a[2]+(b[2]-a[2])*.5];rib(zone(x,z,'yel'),[a,m],-.07,.07,.08)}}
  if(!s&&!signs.has(r.n)&&r.P.length>5){signs.add(r.n);const p=r.P[3],e=r.P[5],l=Math.hypot(e[0]-p[0],e[1]-p[1])||1,a=Math.atan2(e[0]-p[0],e[1]-p[1]),X=p[0]-(e[1]-p[1])/l*(r.w+1.5),W=p[1]+(e[0]-p[0])/l*(r.w+1.5),n=r.n.toUpperCase();for(const f of[0,Math.PI])sg(X,W+(f?.02:0),a+f,p[2]-5.1+3.05,1.5,.32,txt('#1d6b45','#fff',[n],n.length>10?34:46),320,68)}}
 for(const b of B)if(b.dr){const a=b.dr[0],c=b.dr[1],n=Math.max(1,Math.ceil(Math.hypot(a[0]-c[0],a[1]-c[1])/8)),P=[];for(let i=0;i<=n;i++)P.push([0,1,2].map(k=>a[k]+(c[k]-a[k])*i/n));rib(zone(b.x,b.z,'conc'),P,-2.9,2.9,.05)}
 for(const q of Z.values())for(const n in q)flush(q[n],{asph,road:M.road,curb,conc,dry:M.dry,wht,yel}[n]);
 // homes stretched to their real outlines
 const D3=new T.Object3D(),lay=(g,m,L)=>{if(!L.length)return;const o=new T.InstancedMesh(g,m,L.length);L.forEach((a,i)=>{D3.position.set(a[0],a[1],a[2]);D3.rotation.set(0,a[3],0);D3.scale.set(a[4],a[5],a[6]);D3.updateMatrix();o.setMatrixAt(i,D3.matrix);o.setColorAt(i,new T.Color(a[7]))});o.castShadow=o.receiveShadow=true;o.computeBoundingSphere();G.add(o)},vc=()=>std('#fff',{vertexColors:true,roughness:.92,side:2});
 const SID=['#8c8f91','#b9ab94','#5f6b78','#d5d2c8','#6b6154','#55585c','#a7aeb0','#7a7f6c','#c9bda4','#4c5a6b','#e2dfd6','#8a7b6a'],RF=['#3d4248','#4a4640','#55504a','#43474c','#5c544a','#383c41'];
 const{types}=homeTypes(K),areas=new Map();for(const b of B){const k=Math.floor(b.x/900)+','+Math.floor(b.z/900);(areas.get(k)||areas.set(k,[]).get(k)).push(b)}
 const bx=(x,y,z,w,h,d)=>new T.BoxGeometry(w,h,d).translate(x,y+h/2,z),gab=(o,t,deep)=>new T.ExtrudeGeometry(new T.Shape(o.map(a=>new T.Vector2(...a))),{depth:deep,bevelEnabled:false}).translate(0,t,-deep/2);
 // one-unit shop and larger building, scaled to fit
 const U={wall:bx(0,-.25,0,1,1.25,1),end:gab([[-.5,0],[0,.28],[.5,0]],1,1),roof:gab([[-.54,-.02],[0,.28],[.54,-.02],[.54,.03],[0,.34],[-.54,.03]],1,1.05),door:bx(0,0,.505,.42,.74,.02),win:mergeGeometries([-.36,-.12,.12,.36].flatMap(z=>[-1,1].flatMap(s=>[bx(s*.505,.16,z,.015,.2,.09),bx(s*.505,.6,z,.015,.2,.09)])))};
 for(const L of areas.values()){types.slice(0,4).forEach((g,t)=>{const H=L.filter(b=>b.k==='home'&&b.t===t),row=c=>H.map(b=>{const sx=b.W/13.4,sz=b.L/11.6;return[b.x+Math.sin(b.ry)*.4*sz,b.h,b.z+Math.cos(b.ry)*.4*sz,b.ry,sx,Math.max(1,Math.min(1.3,(sx+sz)/2)),sz,c(b)]});lay(g[0],vc(),row(b=>SID[b.e*97%12|0]));lay(g[1],vc(),row(b=>RF[b.e*53%6|0]));lay(g[2],vc(),row(()=>'#ffffff'))});
  const O=L.filter(b=>b.k!=='home'),row=c=>O.map(b=>{const t=b.W>b.L,w=t?b.L:b.W,l=t?b.W:b.L,h=b.k==='shed'?2.7:b.area>800?6.6:4.6;return[b.x,b.h,b.z,b.ry+(t?Math.PI/2:0),w,h,l,c(b)]}),pl=o=>std('#fff',{roughness:.92,side:2,...o});lay(U.wall,pl(),row(b=>SID[b.e*97%12|0]));lay(U.end,pl(),row(b=>SID[b.e*97%12|0]));lay(U.roof,pl(),row(b=>RF[b.e*53%6|0]));lay(U.door,pl(),row(b=>b.area>800?SID[b.e*97%12|0]:'#eceae4'));const W=O.filter(b=>b.k==='big');lay(U.win,pl({roughness:.3}),W.map(b=>{const t=b.W>b.L,w=t?b.L:b.W,l=t?b.W:b.L;return[b.x,b.h,b.z,b.ry+(t?Math.PI/2:0),w,b.area>800?6.6:4.6,l,'#3a4752']}))}
 // boulevard trees, lamps and parked cars on the town streets
 const T3=[[],[],[]],LP=[],CR=[],TC=['#ffffff','#d8f0c0','#c8e6b0','#fff0c0','#ffe2a0'],PT=['#e9e9e6','#1f2327','#8d9398','#7f1d22','#22406b','#c9c4b6','#4a5a45'];
 for(const r of ROADS)if(r.town){const cr=crossing(r);for(let i=2;i<r.P.length-2;i++){const p=r.P[i],e=r.P[i+1],l=Math.hypot(e[0]-p[0],e[1]-p[1])||1,nx=-(e[1]-p[1])/l,nz=(e[0]-p[0])/l,s=i%2?1:-1,at=o=>[p[0]+nx*o*s,p[1]+nz*o*s];if(cr(p))continue;const q=at(r.w+1.3),dr=cell(...q).some(o=>o.k===2&&along(o,...q)[0]<3.8);if(dr||solid(...q))continue;if(i%11===5)LP.push([q[0],p[2]+.05,q[1]]);else if(R()<(small?.12:.24))T3[R()*3|0].push([q[0],p[2]-.02,q[1],R()*6.3,rr(.38,.55),0,0,TC[R()*5|0]])}}
 for(const b of B)if(b.dr&&b.e>.45){const a=b.dr[0],c=b.dr[1],l=Math.hypot(c[0]-a[0],c[1]-a[1]);if(l<9)continue;const t=5/l;CR.push([a[0]+(c[0]-a[0])*t,a[2]+(c[2]-a[2])*t+.06,a[1]+(c[1]-a[1])*t,Math.atan2(c[0]-a[0],c[1]-a[1])+(b.e>.6?0:Math.PI),1,0,0,PT[b.e*71%7|0]])}
 T3.forEach((L,k)=>{inst(big[k][0],wood,L.map(a=>a.slice(0,7)));inst(big[k][1],lm,L)});
 inst(mergeGeometries([new T.CylinderGeometry(.07,.12,4.2,6).translate(0,2.1,0),new T.CylinderGeometry(.2,.1,.2,6).translate(0,4.25,0)]),std('#2a2d31',{roughness:.7}),LP);inst(mergeGeometries([new T.CylinderGeometry(.24,.17,.5,6).translate(0,4.6,0),new T.ConeGeometry(.24,.3,6).translate(0,5,0)]),std('#e9e6da',{roughness:.5}),LP);
 inst(mergeGeometries(K.carP()),std('#fff',{vertexColors:true,roughness:.3,metalness:.25}),CR);
}
