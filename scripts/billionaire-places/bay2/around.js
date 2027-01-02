import {tieEast,surveyed} from '../../bay-junction/crossing.js';
import {cars} from './look/models.js';
import {plant} from './look/plants.js';
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {homeTypes} from '../paradise/homes.js';
import {height as southHeight,LINES,MEADOW,flatAt,roadY,lane as westLane,HOMES as MEADOW_HOMES,solid as southSolid} from './meadows.js';
import {buildLife} from '../../bay-life/scatter.js';
import D from './around.json';
import * as EA from '../../bay-glenwood/ground.js';
import * as NW from '../../bay-northwest/ground.js';
import * as SB from '../../bay-southbay/ground.js';
import * as NB from '../../bay-north/ground.js';
import NR from '../../bay-north/roads.json';
import {pause} from '../../bay-start/quick.js';
import {kept,buildGlenwood,buildNorthwest,buildSouthbay,buildNorth} from '../../bay-glenwood/build.js';
import {strewn} from '../../bay-wild/leaves.js';
import {RB,roadX,roadW,roadY as washY} from './road.js';
// Everything else around Sibley Bay and Paradise Valley. Building outlines come from Microsoft's open building footprints (ODbL), street lines from
// the U.S. Census Bureau and ground heights from the U.S. Geological Survey. House styles and colors are guesses. The ground between is Google's own model.
// the surveyed areas: east of Washington, west of it, the lake neighborhood beyond, and Washington north of the roundabout
const REAL=[...EA.HOMES,...NW.HOMES,...SB.HOMES,...NB.HOMES],side=(x,z)=>NB.inside(x,z)?NB:x>=1204?EA:NW.inside(x,z)||!SB.inside(x,z)?NW:SB,tri=(x,z)=>side(x,z).tri(x,z),heightAt=(x,z)=>side(x,z).heightAt(x,z),surveyedLot=(x,z)=>side(x,z).inside(x,z);
// a country street the Census lines left out
D.r.push({n:'',p:[[-139,-1262,35],[-139,-1156,35],[-140,-1000,35],[-140,-866,37]]});
// and the pieces missing from one loop
for(const p of[[[460,-1952,66],[482,-1975,66],[505,-1999,66],[526,-2021,66]],[[504,-2058,61],[514,-2058,62]],[[421,-1964,62],[422,-1969,62]]])D.r.push({n:'Poseidon Loop',p});
for(const[n,p]of NR)D.r.push({n,p});D.r.find(r=>r.n==='S Washington St').p.unshift([1219.5,-3484,49],[1218.6,-3400,49],[1218,-3277,50],[1218,-3225,49]);
const ART=new Set(['W Burleigh Ave','E Burleigh Ave','48th Ave S','48th Ave SW','S 12th St','S Washington St']);
const near=(P,x,z)=>{let m=1e18,b;for(let i=1;i<P.length;i++){const a=P[i-1],c=P[i],dx=c[0]-a[0],dz=c[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1))),X=a[0]+dx*t,Z=a[1]+dz*t,d=(X-x)**2+(Z-z)**2;if(d<m){m=d;b=[X,Z,a[2]+(c[2]-a[2])*t]}}b.push(Math.sqrt(m));return b};
// streets, with a point every few metres and heights eased into the streets that were already built
export const ROADS=D.r.map(r=>{if(r.n==='S Washington St')r.p=r.p.filter(p=>p[1]<-2440);const P=[];for(let i=1;i<r.p.length;i++){const a=r.p[i-1],b=r.p[i],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/6));for(let j=0;j<n;j++)P.push([0,1,2].map(k=>(a[k]+(b[k]-a[k])*j/n)*(k===2?.1:1)))}P.push([r.p.at(-1)[0],r.p.at(-1)[1],r.p.at(-1)[2]/10]);
 // smooth out bumps in the survey
 for(let q=0;q<3;q++)for(let i=1;i<P.length-1;i++)P[i][2]=(P[i-1][2]+2*P[i][2]+P[i+1][2])/4;
 // where the ground is surveyed the street lies on it
 const main=r.n==='S Washington St';if(main||!ART.has(r.n)){for(const p of P)if(NB.base(p[0],p[1])!==undefined)p[2]=NB.level(p[0],p[1])+.05;else if(!main&&SB.base(p[0],p[1])!==undefined&&!NW.inside(p[0],p[1]))p[2]=SB.level(p[0],p[1])+.05;for(let q=0;q<2;q++)for(let i=1;i<P.length-1;i++)P[i][2]=(P[i-1][2]+2*P[i][2]+P[i+1][2])/4}
 for(const p of P){let m=45,h=0;for(const n in LINES){const q=near(LINES[n][1].map(a=>[a[0],a[1],0]),p[0],p[1]);if(q[3]<m){m=q[3];h=roadY(n,q[0],q[1])}}if(m<45)p[2]=h+(p[2]-h)*Math.max(0,m-6)/39;if(p[0]>1186&&p[0]<1280&&p[1]>-2440)p[2]=5.17+(p[2]-5.17)*Math.min(1,Math.max(0,(p[0]-1238)/40));const s=southHeight(p[0],p[1]);if(s!=null)p[2]=Math.max(p[2],s+.07)}
 if(r.n==='48th Ave S')tieEast(P);
 const zs=P.reduce((a,p)=>a+p[1],0)/P.length,xs=P.reduce((a,p)=>a+p[0],0)/P.length,art=ART.has(r.n),town=!art&&(zs<-2480||(zs<-1690&&xs<800));return{n:r.n,P,art,town,city:main,w:art?4.6:town?5:3.8}});
// Streets that share a survey node must meet at the same elevation, including
// the shoulders. Ease the approach over the last few metres of each leg.
const links=new Map()
for(const r of ROADS)for(const [x,z,y] of r.P){
 const key=x+','+z,link=links.get(key)
 if(link){link.sum+=y;link.n++}else links.set(key,{sum:y,n:1})
}
for(const r of ROADS){
 const P=r.P,original=P.map(p=>p[2])
 for(let i=0;i<P.length;i++){
  const [x,z]=P[i];let best=17
  for(let j=Math.max(0,i-6);j<=Math.min(P.length-1,i+6);j++){
   const [u,v]=P[j],link=links.get(u+','+v)
   if(link.n<2)continue
   const d=Math.hypot(x-u,z-v)
   if(d>=best)continue
   best=d;const f=Math.max(0,(d-6)/11)
   P[i][2]=link.sum/link.n*(1-f)+original[i]*f
  }
 }
}
// index of everything by 48 m squares
// (C0 keeps the outlines the survey replaced, only so that the dice further on fall as they always have)
const S=48,C=new Map(),C0=new Map(),key=(a,b)=>a*4096+b;let book=C;const push=(x0,x1,z0,z1,o)=>{for(let a=Math.floor(x0/S);a<=Math.floor(x1/S);a++)for(let b=Math.floor(z0/S);b<=Math.floor(z1/S);b++){const k=key(a,b);book.has(k)?book.get(k).push(o):book.set(k,[o])}},cell=(x,z)=>C.get(key(Math.floor(x/S),Math.floor(z/S)))||[];
const YARD=r=>r.town?46:r.art?22:52,lane=(a,b,w,k,r)=>{const e=k===0?YARD(r)+2:w+8;push(Math.min(a[0],b[0])-e,Math.max(a[0],b[0])+e,Math.min(a[1],b[1])-e,Math.max(a[1],b[1])+e,{k,a,b,w,r})};
for(const r of ROADS)for(let i=1;i<r.P.length;i++)lane(r.P[i-1],r.P[i],r.city?NB.half((r.P[i-1][1]+r.P[i][1])/2):r.w,0,r);
const nearestRoad=(x,z)=>{let m=150,o=null;for(const r of ROADS){const q=near(r.P,x,z);if(q[3]<m){m=q[3];o={x:q[0],z:q[1],h:q[2],d:q[3],r}}}for(const n in LINES){const q=near(LINES[n][1].map(a=>[a[0],a[1],0]),x,z);if(q[3]<m){m=q[3];o={x:q[0],z:q[1],h:roadY(n,q[0],q[1]),d:q[3],r:{w:LINES[n][0],town:LINES[n][0]>5}}}}return o};
const along=(o,x,z)=>{const{a,b}=o,dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));return[Math.hypot(a[0]+dx*t-x,a[1]+dz*t-z),a[2]+(b[2]-a[2])*t]};
const built=(x,z)=>southHeight(x,z)!=null||(x>1186&&x<1240&&z>-2440)||(x>1226&&x<2412&&z>-2463&&z<-1240);
// front yards along the town streets, level with the street and eased together at corners
// the closest street: metres to its middle, height there, half its width, and the spot
const street=(x,z)=>{let m=1e9,b=null;let n=null,T=0;for(const o of cell(x,z))if(o.k===0){const a=o.a,e=o.b,dx=e[0]-a[0],dz=e[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1))),q=Math.hypot(a[0]+dx*t-x,a[1]+dz*t-z);if(q<m){m=q;n=o;T=t}}if(n){const{a,b:e}=n;b=[m,a[2]+(e[2]-a[2])*T,n.w,a[0]+(e[0]-a[0])*T,a[1]+(e[1]-a[1])*T,n.r.city]}return b};
const yard=(x,z)=>surveyedLot(x,z)?tri(x,z):yard0(x,z);
const yard0=(x,z)=>{let s=0,h=0;for(const o of cell(x,z))if(o.k===0){const q=along(o,x,z);if(q[0]<YARD(o.r)){const w=1/(q[0]*q[0]+3)**2;s+=w;h+=w*q[1]}}if(!s||built(x,z))return;
 if(x>1240&&x<1266&&z>-861.4)return Math.min(h/s,Math.max(2.8,5.14-.039*(z+861.4)));
 // east of that driveway the bank runs down to the field instead of ending in the air
 if(x>1255&&x<1316&&z>-861.4&&z<-840){const t=(v,a,b)=>{v=Math.min(1,Math.max(0,(v-a)/(b-a)));return v*v*(3-2*v)};return h/s+(3.09-h/s)*t(z,-860,-849.5)*t(x,1255,1264)}
 return h/s};
EA.shape(street,yard0);
const west=(x,z)=>{const a=street(x,z),b=westLane(x,z);return a&&a[0]-a[2]<b[0]-b[2]?a:b};NW.shape(west,(x,z)=>SB.base(x,z)??yard0(x,z));SB.shape(west,NW.tri,flatAt,MEADOW);NB.shape(street,yard0);
const hash=(x,z)=>{let h=(Math.round(x)*374761393+Math.round(z)*668265263)|0;h=Math.imul(h^h>>>13,1274126177);return((h^h>>>16)>>>0)/4294967296};
// each outline becomes a home, a shed, a shop or a larger building, turned so the front faces its street
const ALL=D.b.map(([x,z,w,d,deg,area,h10])=>{const a=deg*Math.PI/180,q=nearestRoad(x,z),h=yard(x,z)??h10/10,f=[[Math.cos(a),Math.sin(a),d,w],[-Math.cos(a),-Math.sin(a),d,w],[-Math.sin(a),Math.cos(a),w,d],[Math.sin(a),-Math.cos(a),w,d]];let b=f[2],m=-9;if(q)for(const g of f){const s=g[0]*(q.x-x)+g[1]*(q.z-z)+(area<90||area>430?0:0);if(s>m){m=s;b=g}}
 const k=area<95||Math.min(w,d)<7.5?'shed':area>520||(Math.max(w,d)/Math.min(w,d)>2.5&&area>200)?'big':'home',e=hash(x,z);return{x,z,h,ry:Math.atan2(b[0],b[1]),W:b[2],L:b[3],k,e,q,area,t:[0,2,3,1,0,3][e*6|0]}});
// leave out anything the older outlines put on top of a street
const OLD=ALL.filter(b=>{
 if(!b.q)return true
 // Project the oriented footprint toward the street, including the eaves.
 const {x,z,d,r}=b.q,c=Math.cos(b.ry),s=Math.sin(b.ry)
 const dx=x-b.x,dz=z-b.z
 return d*d>(r.w+.55)*d+(Math.abs(dx*c-dz*s)*b.W+Math.abs(dx*s+dz*c)*b.L)/2
});
// east of here there was no laser survey: the ground is measured, homes and trees stay as they were
const LASER=2296;
for(const b of OLD)b.gone=surveyedLot(b.x,b.z)&&b.x<LASER&&!(b.x===1251&&b.z===-792);
export const B=[...OLD.filter(b=>!b.gone),...REAL.flatMap(h=>h.p.map(q=>({x:q[0],z:q[1],h:h.y,ry:-q[4]*Math.PI/180,W:q[2]-.7,L:q[3]-.7,k:'real',e:.5,area:q[2]*q[3],t:0})))];
for(const b of[...OLD,...B.filter(b=>b.k==='real')]){book=b.gone?C0:C;const c=Math.cos(b.ry),s=Math.sin(b.ry),r=Math.hypot(b.W,b.L)/2+4;push(b.x-r,b.x+r,b.z-r,b.z+r,{k:1,b,c,s});if(b.k==='home'&&b.q&&b.q.d<95&&b.q.d>b.q.r.w+b.L/2){const g=[3.2,3.1,-2.9,2.9][b.t]*b.W/13.6,x=b.x+g*c+(b.L/2-1)*s,z=b.z-g*s+(b.L/2-1)*c,n=near(b.q.r.P||[[b.q.x,b.q.z,b.q.h],[b.q.x+.1,b.q.z,b.q.h]],x,z),l=n[3]||1,o=b.q.r.w;b.dr=[[x,z,b.h+.02],[n[0]+(x-n[0])*o/l,n[1]+(z-n[1])*o/l,n[2]]];
 // Keep the driveway between the two crowns on the southeast lawn.
 if(b.x===1251&&b.z===-792){
  const t=(-846.5-z)/(-861.4-z);
  b.dr[1]=[x+(1248.35-x)/t,-861.4,5.175];
 }
 lane(b.dr[0],b.dr[1],3,2,b)}}
book=C;
const inside=(o,x,z,p)=>{const X=x-o.b.x,Z=z-o.b.z;return Math.abs(X*o.c-Z*o.s)<o.b.W/2+p&&Math.abs(X*o.s+Z*o.c)<o.b.L/2+p};
// height of streets and driveways, where they are
export const height=(x,z)=>{const k=SB.deck(x,z);if(k)return k;const q=Math.hypot(x-RB[0],z-RB[1]);if(q<RB[2])return RB[4]+(q<RB[3]?.2:.03);if(z<-2340&&z>-2456&&Math.abs(x-roadX(z))<roadW(z)+.4)return washY(z);let m=1e9,h;for(const o of cell(x,z))if(o.k!==1){const q=along(o,x,z),e=q[0]-(o.k?3:o.w+(o.r.town?4:.8));if(e<=0){const s=q[0]+(o.k?9:0);if(s<m){m=s;h=q[1]+(o.k?.04:.05)}}}return h??(surveyedLot(x,z)?heightAt(x,z):yard(x,z))??NB.corner(x,z)};
const NEAR=[[5,0],[-5,0],[0,5],[0,-5],[0,9],[0,-9]];
// how low to press Google's ground so it stays under the new streets, driveways and homes
export const field=(x,z)=>{if(NB.drawn(x,z)&&NB.drawn(x-14,z)&&NB.drawn(x+14,z)&&NB.drawn(x,z-14)&&NB.drawn(x,z+14))return -5;if(NB.inside(x,z))return NB.tri(x,z)-.6;if(NW.drawn(x,z)){let y=NW.tri(x,z);for(const[a,b]of NEAR)y=Math.min(y,NW.tri(x+a,z+b));return y-(z>-884?1.1:.5)} // under the lowest ground close by, so the photo never bridges a ditch
 if(SB.drawn(x,z)){if(SB.drawn(x-14,z)&&SB.drawn(x+14,z)&&SB.drawn(x,z-14)&&SB.drawn(x,z+14))return -5;let y=SB.tri(x,z);for(const[a,b]of NEAR)y=Math.min(y,SB.tri(x+a*1.4,z+b*1.4));return y-.6}
 if(Math.hypot(x-RB[0],z-RB[1])<RB[2]+3)return RB[4]-.4;if(z<-2340&&z>-2456&&Math.abs(x-roadX(z))<roadW(z)+1.6)return washY(z)-.35;let r=null,m=1e9,p=null,d=null;for(const o of cell(x,z)){if(o.k===1){if(inside(o,x,z,2.4))p=o.b.h-.3}else{const q=along(o,x,z);if(!o.k){if(q[0]<o.w+(o.r.town?4.8:1.8)&&q[0]<m){m=q[0];r=q[1]-.3}}else if(q[0]<4)d=q[1]-.25}}return r??p??d??(y=>y==null?null:y-.4)(yard(x,z)??NB.corner(x,z))};
export const solid=(x,z)=>{if(NB.solid(x,z))return true;for(const o of cell(x,z))if(o.k===1&&inside(o,x,z,.35))return true;return false};
export const roofAt=(x,z)=>{const t=NB.roofAt(x,z);if(t)return t;for(const o of cell(x,z))if(o.k===1&&inside(o,x,z,2))return o.b.h+(o.b.k==='shed'?5:11);return 0};
export const nameAt=(x,z)=>{let m=16,n='';for(const o of cell(x,z))if(!o.k){const q=along(o,x,z)[0];if(q<m){m=q;n=o.r.n}}return n&&n.replace(/ Dr$/,' Drive').replace(/ Ln$/,' Lane').replace(/^48th Ave S$/,'48th Avenue South').replace(/ SW$/,' Southwest').replace(/ Loop$/,' Loop').replace(/ St$/,' Street').replace(/ Ave$/,' Avenue').replace(/ Rd$/,' Road').replace(/ Ci?r$/,' Circle').replace(/ Pl$/,' Place').replace(/^W /,'West ').replace(/^E /,'East ').replace(/^S /,'South ')};
export const LATER=[];
export async function buildAround({K,std,mesh,M,R,rr,wood,lm,big,small,sg,txt,inst,G}){
 const asph=std('#fff',{map:M.tan.map,roughness:1,side:2,name:'asph'}),conc=std('#cbc7bb',{roughness:1,side:2,name:'walk'}),curb=std('#bdb8ab',{roughness:1,side:2,name:'curbside'}),wht=std('#e2dfd2',{roughness:1,side:2,name:'paint'}),yel=std('#c9973a',{roughness:1,side:2,name:'paint'});
 const geo=()=>({v:[],u:[],i:[]}),flush=(g,m,par)=>{if(!g.i.length)return;const q=new T.BufferGeometry();q.setAttribute('position',new T.Float32BufferAttribute(g.v,3));q.setAttribute('uv',new T.Float32BufferAttribute(g.u,2));q.setAttribute('normal',new T.Float32BufferAttribute(g.v.map((_,i)=>i%3===1?1:0),3));q.setIndex(g.i);mesh(q,m,par)};
 const crossing=r=>p=>{for(const o of cell(p[0],p[1]))if(!o.k&&o.r!==r&&along(o,p[0],p[1])[0]<o.w+r.w*.2+.6)return true;for(const n in LINES)if(Math.abs(LINES[n][1][0][0]-p[0])<700&&near(LINES[n][1].map(a=>[a[0],a[1],0]),p[0],p[1])[3]<LINES[n][0]+1)return true;return false};
 const rib=(g,P,a,b,y,skip,yb=y,full=P,start=0)=>{let ok=false,D0=0;P.forEach((p,i)=>{if(i)D0+=Math.hypot(p[0]-P[i-1][0],p[1]-P[i-1][1]);if(skip&&skip[i]){ok=false;return}const s=full[Math.max(0,start+i-1)],e=full[Math.min(full.length-1,start+i+1)],l=Math.hypot(e[0]-s[0],e[1]-s[1])||1,nx=-(e[1]-s[1])/l,nz=(e[0]-s[0])/l,k=g.v.length/3;for(const[o,h]of[[a,y],[b,yb]]){const x=p[0]+nx*o,z=p[1]+nz*o;g.v.push(x,p[2]+h,z);g.u.push(o,D0)}if(ok)g.i.push(k-2,k-1,k,k,k-1,k+1);ok=true})};
 // split into blocks. On foot only the blocks around you are drawn, and only the closest cast shadows
 const A=420,GR=new Map(),block=(x,z)=>{const a=Math.floor(x/A),b=Math.floor(z/A),k=a+','+b;let g=GR.get(k);if(!g){g=new T.Group();g.userData={x:(a+.5)*A,z:(b+.5)*A,near:new T.Group(),mid:new T.Group()};g.add(g.userData.near,g.userData.mid);G.add(g);GR.set(k,g)}return g},Z=new Map(),zone=(x,z,n)=>{const g=block(x,z);if(!Z.has(g))Z.set(g,{});const q=Z.get(g);return q[n]=q[n]||geo()};
 await pause(.5);for(const r of ROADS)if(!r.city)for(let s=0;s<r.P.length-1;s+=40){const P=r.P.slice(s,s+41),[x,z]=P[0],sk=P.map(crossing(r)),strip=(g,p,a,b,y,skip,yb)=>rib(g,p,a,b,y,skip,yb,r.P,s);strip(zone(x,z,r.town?'asph':'road'),P,-r.w,r.w,.05);
  if(r.town)for(const q of[-1,1]){for(const[a,b,u,v]of[[r.w-.42,r.w,.056,.052],[r.w,r.w+.05,.052,.18],[r.w+.05,r.w+.19,.18,.185],[r.w+.19,r.w+.6,.185,.06]])strip(zone(x,z,'curb'),P,q*a,q*b,u,sk,v);strip(zone(x,z,'conc'),P,q*(r.w+2.2),q*(r.w+3.7),.07,sk)}else for(const q of[-1,1])strip(zone(x,z,'dry'),P,q*r.w,q*(r.w+.9),.02,sk);
  if(r.art){for(const q of[-1,1])strip(zone(x,z,'wht'),P,q*(r.w-1.05),q*(r.w-.92),.08,sk);for(let i=0;i<P.length-1;i+=2)if(!sk[i]&&!sk[i+1]){const a=P[i],b=P[i+1],m=[a[0]+(b[0]-a[0])*.5,a[1]+(b[1]-a[1])*.5,a[2]+(b[2]-a[2])*.5];rib(zone(x,z,'yel'),[a,m],-.07,.07,.08)}}}
 await pause(.5);for(const b of B)if(b.dr){const a=b.dr[0],c=b.dr[1],n=Math.max(1,Math.ceil(Math.hypot(a[0]-c[0],a[1]-c[1])/8)),P=[];for(let i=0;i<=n;i++)P.push([0,1,2].map(k=>a[k]+(c[k]-a[k])*i/n));rib(zone(b.x,b.z,'conc'),P,-2.9,2.9,.05)}
  // lawns on a 5 m grid
 await pause(.5);{const lawn=std('#fbf7e6',{map:M.green.map,roughness:1,side:2,name:'grass'}),q=5,H=new Map(),at=(i,j)=>{const k=i*8192+j;if(!H.has(k)){const y=yard(i*q,j*q);H.set(k,y===undefined?null:y-.09)}return H.get(k)},seen=new Set();for(const r of ROADS)for(const p of r.P){const I=Math.round(p[0]/q),J=Math.round(p[1]/q),K=Math.ceil(YARD(r)/q);for(let i=I-K;i<=I+K;i++)for(let j=J-K;j<=J+K;j++){const k=i*8192+j;if(seen.has(k))continue;seen.add(k);if(surveyedLot((i+.5)*q,(j+.5)*q))continue;const y=[at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1)];if(y.some(a=>a==null))continue;const g=zone(i*q,j*q,'lawn'),n=g.v.length/3;[[0,0],[1,0],[1,1],[0,1]].forEach(([a,b],c)=>{g.v.push((i+a)*q,y[c],(j+b)*q);g.u.push(i+a,j+b)});g.i.push(n,n+2,n+1,n,n+3,n+2)}}
 await pause(.5);for(const[g,q]of Z)for(const n in q)flush(q[n],{asph,road:M.road,curb,conc,dry:M.dry,wht,yel,lawn}[n],g)}
 // trees in the yards and along the country streets, where the real ones are only lumps in the photo model
 await pause(.5);{const n=small?.35:1,TR=new Map(),at=(x,z,k,s)=>{const g=block(x,z);if(!TR.has(g))TR.set(g,{ash:[],cotton:[],spruce:[],shrub:[]});const a=R()*6.3;if(!surveyed(x,z)&&(!surveyedLot(x,z)||x>LASER))TR.get(g)[k].push([x,yard(x,z)-.12,z,a,s])},seen=new Set();for(const r of ROADS)for(let i=0;i<r.P.length;i+=2){const p=r.P[i],w=YARD(r);for(let t=0;t<(r.art?2:r.town?3:5)*n;t++){const x=p[0]+rr(-w,w),z=p[1]+rr(-w,w),key=Math.round(x/6)*9999+Math.round(z/6);if(seen.has(key)||yard0(x,z)===undefined)continue;let d=99;const k48=(Math.floor(x/S))*4096+Math.floor(z/S);for(const o of[...cell(x,z),...C0.get(k48)||[]])if(o.k===1&&o.b.k==='real')continue;else if(o.k!==1)d=Math.min(d,along(o,x,z)[0]-o.w);else if(inside(o,x,z,3))d=0;if(d<(r.town?9:5.5))continue;seen.add(key);const q=R();r.town?at(x,z,q<.62?'ash':q<.8?'spruce':'shrub',q<.62?rr(.75,1.25):rr(.6,1.1)):at(x,z,q<.5?'cotton':q<.68?'ash':q<.85?'spruce':'shrub',q<.5?rr(1.5,2.6):rr(.8,1.4))}}for(const[g,T3]of TR)for(const k in T3)plant(k,T3[k],g.userData.near)}
 await pause(.5);for(const b of OLD)if(b.k==='home'){const o=[-1,-1,1,-1][b.t],L=[];for(const u of[6.1,5.2,4.4,3.5])if(R()<.8){const U=o*u*b.W/13.4,V=[2.95,3.05,3.3,3.9][b.t]*b.L/11.6,s=Math.sin(b.ry),c=Math.cos(b.ry);L.push([b.x+U*c+V*s,b.h,b.z-U*s+V*c,R()*6,rr(.34,.62)])}if(b.gone)continue;const n=block(b.x,b.z).userData;(n.sh=n.sh||[]).push(...L)}for(const g of GR.values())if(g.userData.sh)plant('shrub',g.userData.sh,g.userData.near);
 // homes stretched to their real outlines
 const D3=new T.Object3D(),lay=(g,m,L,par)=>{if(!L.length)return;const o=new T.InstancedMesh(g,m,L.length);L.forEach((a,i)=>{D3.position.set(a[0],a[1],a[2]);D3.rotation.set(0,a[3],0);D3.scale.set(a[4],a[5],a[6]);D3.updateMatrix();o.setMatrixAt(i,D3.matrix);o.setColorAt(i,new T.Color(a[7]))});o.castShadow=o.receiveShadow=true;o.computeBoundingSphere();(m.name==='detail'?par.userData.mid:par).add(o)},vc=n=>std('#fff',{vertexColors:true,roughness:.92,name:n});
 const SID=['#8c8f91','#b9ab94','#5f6b78','#d5d2c8','#6b6154','#55585c','#a7aeb0','#7a7f6c','#c9bda4','#4c5a6b','#e2dfd6','#8a7b6a'],RF=['#565b60','#625d55','#6a645c','#5a5e63','#70675b','#4e5257'];
 await pause(.5);const{types,house}=homeTypes(K),areas=new Map();for(const b of B){const k=block(b.x,b.z);(areas.get(k)||areas.set(k,[]).get(k)).push(b)}
 const bx=(x,y,z,w,h,d)=>new T.BoxGeometry(w,h,d).translate(x,y+h/2,z),gab=(o,t,deep)=>new T.ExtrudeGeometry(new T.Shape(o.map(a=>new T.Vector2(...a))),{depth:deep,bevelEnabled:false}).translate(0,t,-deep/2);
 // one-unit shop and larger building, scaled to fit
 const U={wall:bx(0,-.25,0,1,1.25,1),end:gab([[-.5,0],[0,.28],[.5,0]],1,1),roof:gab([[-.54,-.02],[0,.28],[.54,-.02],[.54,.03],[0,.34],[-.54,.03]],1,1.05),door:bx(0,0,.505,.42,.74,.02),win:mergeGeometries([-.36,-.12,.12,.36].flatMap(z=>[-1,1].flatMap(s=>[bx(s*.505,.16,z,.015,.2,.09),bx(s*.505,.6,z,.015,.2,.09)])))};
 await pause(.5);for(const[par,L]of areas){types.slice(0,4).forEach((g,t)=>{const H=L.filter(b=>b.k==='home'&&b.t===t),row=c=>H.map(b=>{const sx=b.W/13.4,sz=b.L/11.6;return[b.x+Math.sin(b.ry)*.4*sz,b.h,b.z+Math.cos(b.ry)*.4*sz,b.ry,sx,Math.max(1,Math.min(1.3,(sx+sz)/2)),sz,c(b)]});lay(g[0],vc('siding'),row(b=>SID[b.e*97%12|0]),par);lay(g[1],vc('shingle'),row(b=>RF[b.e*53%6|0]),par);lay(g[2],vc('detail'),row(()=>'#ffffff'),par)});
  const O=L.filter(b=>b.k!=='home'&&b.k!=='real'),row=c=>O.map(b=>{const t=b.W>b.L,w=t?b.L:b.W,l=t?b.W:b.L,h=b.k==='shed'?2.7:b.area>800?6.6:4.6;return[b.x,b.h,b.z,b.ry+(t?Math.PI/2:0),w,h,l,c(b)]}),pl=o=>std('#fff',{roughness:.92,side:2,...o});lay(U.wall,pl({name:'siding'}),row(b=>SID[b.e*97%12|0]),par);lay(U.end,pl({name:'siding'}),row(b=>SID[b.e*97%12|0]),par);lay(U.roof,pl({name:'shingle'}),row(b=>RF[b.e*53%6|0]),par);lay(U.door,pl(),row(b=>b.area>800?SID[b.e*97%12|0]:'#eceae4'),par);const W=O.filter(b=>b.k==='big');lay(U.win,pl({roughness:.05,metalness:.55,name:'glassy'}),W.map(b=>{const t=b.W>b.L,w=t?b.L:b.W,l=t?b.W:b.L;return[b.x,b.h,b.z,b.ry+(t?Math.PI/2:0),w,b.area>800?6.6:4.6,l,'#3a4752']}),par)}
 // boulevard trees, lamps and parked cars on the town streets
 const BY=new Map(),small3=(x,z)=>{const g=block(x,z);if(!BY.has(g))BY.set(g,{T3:[[],[],[]],LP:[],CR:[]});return BY.get(g)},TC=['#ffffff','#d8f0c0','#c8e6b0','#fff0c0','#ffe2a0'],PT=['#e9e9e6','#1f2327','#8d9398','#7f1d22','#22406b','#c9c4b6','#4a5a45'];
 await pause(.5);for(const r of ROADS)if(r.town){const cr=crossing(r);for(let i=2;i<r.P.length-2;i++){const p=r.P[i],e=r.P[i+1],l=Math.hypot(e[0]-p[0],e[1]-p[1])||1,nx=-(e[1]-p[1])/l,nz=(e[0]-p[0])/l,s=i%2?1:-1,at=o=>[p[0]+nx*o*s,p[1]+nz*o*s];if(cr(p))continue;const q=at(r.w+1.3),dr=cell(...q).some(o=>o.k===2&&along(o,...q)[0]<3.8);if(dr||solid(...q))continue;const{LP,T3}=small3(...q);if(i%11===5)LP.push([q[0],p[2]+.05,q[1]]);else if(R()<(small?.12:.24))T3[R()*3|0].push([q[0],p[2]-.02,q[1],R()*6.3,rr(.38,.55),0,0,TC[R()*5|0]])}}
 await pause(.5);for(const b of B)if(b.dr&&b.e>.45){const a=b.dr[0],c=b.dr[1],l=Math.hypot(c[0]-a[0],c[1]-a[1]);if(l<9)continue;const t=5/l;small3(b.x,b.z).CR.push([a[0]+(c[0]-a[0])*t,a[2]+(c[2]-a[2])*t+.06,a[1]+(c[1]-a[1])*t,Math.atan2(c[0]-a[0],c[1]-a[1])+(b.e>.6?0:Math.PI),1,0,0,PT[b.e*71%7|0]])}
 const post=mergeGeometries([new T.CylinderGeometry(.07,.12,4.2,6).translate(0,2.1,0),new T.CylinderGeometry(.2,.1,.2,6).translate(0,4.25,0)]),lamp=mergeGeometries([new T.CylinderGeometry(.24,.17,.5,6).translate(0,4.6,0),new T.ConeGeometry(.24,.3,6).translate(0,5,0)]),dk=std('#2a2d31',{roughness:.7}),lt=std('#e9e6da',{roughness:.5});
 await pause(.5);for(const[g,{T3,LP,CR}]of BY){const n=g.userData.near;plant('ash',T3.flat().map(a=>[a[0],a[1],a[2],a[3],a[4]*1.8]),n);inst(post,dk,LP,n,0);inst(lamp,lt,LP,n,0);cars(CR,n)}
 // The neighborhoods farther out, and what stands along the streets. None of it is near the bay, so it's made once the first picture is up
 LATER.push(async()=>{
 await pause(.5);K.info.glenwood=await buildGlenwood({std,M,tint:K.tint,house,block,roads:street,small});K.info.northwest=await buildNorthwest({std,M,tint:K.tint,house,block,roads:west,small});K.info.north=await buildNorth({std,cv:K.cv,M,tint:K.tint,house,block,roads:street,small,P:ROADS.find(r=>r.city).P});K.info.southbay=await buildSouthbay({std,M,tint:K.tint,house,block,roads:west,small});
 /* what stands along the streets and by the homes */
 await pause(.5);{const inM=(x,z)=>z<-1690&&z>-2480&&x>800&&x<1184&&flatAt(x,z)>.9,CITY=['nina','west','leighton','stacy','lot'],H=[],seg=(P,x,z)=>{let m=1e9,q;for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1))),X=a[0]+dx*t,Z=a[1]+dz*t,d=Math.hypot(X-x,Z-z);if(d<m){m=d;q=[X,Z]}}return[m,...q]};
  const way=(x,z)=>{let b=[1e9,0,0];const a=street(x,z),w=westLane(x,z);if(a)b=[a[0]-a[2],a[3],a[4]];if(w&&w[0]-w[2]<b[0])b=[w[0]-w[2],w[3],w[4]];for(const n of CITY){const q=seg(LINES[n][1],x,z);if(q[0]-LINES[n][0]<b[0])b=[q[0]-LINES[n][0],q[1],q[2]]}return b};
  const box4=(x,z,w,l,r)=>{const c=Math.cos(r),s=Math.sin(r);return[[-w,-l],[w,-l],[w,l],[-w,l]].map(([a,e])=>[x+a*c+e*s,z-a*s+e*c])};
  const add=(x,z,P,all)=>{const q=way(x,z),l=Math.hypot(q[1]-x,q[2]-z)||1,f=[(q[1]-x)/l,(q[2]-z)/l];if(l>170)return;let front=-99,back=99,lo=99,hi=-99;for(const p of P){const a=p[0]-x,b=p[1]-z,v=a*f[0]+b*f[1],u=a*f[1]-b*f[0];front=Math.max(front,v);back=Math.min(back,v);lo=Math.min(lo,u);hi=Math.max(hi,u)}if(hi-lo>6&&hi-lo<34)H.push({x,z,f,all,front,back,lo,hi})};
  for(const A of[EA,NW,SB,NB])for(const h of A.HOMES){const all=h.p.map(q=>box4(q[0],q[1],q[2]/2,q[3]/2,-q[4]*Math.PI/180)),k=h.p.reduce((a,q,i)=>q[2]*q[3]>h.p[a][2]*h.p[a][3]?i:a,0);add(h.p[k][0],h.p[k][1],all.flat(),all)}
  for(const h of MEADOW_HOMES){const s=h[5]||1.17;add(h[0],h[1],[[-7*s,-6*s],[7*s,-6*s],[7*s,6*s],[-7*s,6*s]].map(([a,b])=>{const q=way(h[0],h[1]),r=Math.atan2(q[1]-h[0],q[2]-h[1]);return[h[0]+a*Math.cos(r)+b*Math.sin(r),h[1]-a*Math.sin(r)+b*Math.cos(r)]}))}
  for(const b of B)if(b.k==='home'){const P=box4(b.x,b.z,b.W/2,b.L/2,b.ry);add(b.x,b.z,P,[P])}
  // a drive in South Meadows runs from the garage door, off the middle of the house, to the street. It is kept clear along the whole front but the far end
  const drive=(x,z)=>MEADOW_HOMES.some(h=>{if(Math.abs(h[0]-x)+Math.abs(h[1]-z)>46)return false;const q=way(h[0],h[1]),l=Math.hypot(q[1]-h[0],q[2]-h[1])||1,fx=(q[1]-h[0])/l,fz=(q[2]-h[1])/l,a=x-h[0],b=z-h[1],u=a*fz-b*fx,v=a*fx+b*fz;return v>4&&v<l&&(h[3]===4||(h[3]===2?u<1.2&&u>-9:u>-1.2&&u<9))});
  const wet=(x,z)=>SB.wet(x,z)||NW.wet(x,z)||SB.drawn(x,z)&&SB.tri(x,z)<.7,free=(x,z,r)=>{const A=NB.inside(x,z)?NB:EA.inside(x,z)?EA:NW.inside(x,z)?NW:SB.inside(x,z)?SB:null;if(A&&(A.offWay(x,z)<r||kept(x,z,r+.3))||wet(x,z)||height(x,z)==null&&!inM(x,z))return false;if(z<-1680&&x>800&&x<1184&&drive(x,z))return false;for(const o of cell(x,z))if(o.k===2&&along(o,x,z)[0]<2.9+r)return false;for(const[a,b]of[[0,0],[r,0],[-r,0],[0,r],[0,-r]])if(solid(x+a*.8,z+b*.8)||southSolid(x+a*.8,z+b*.8))return false;return true};
  const S=ROADS.filter(r=>!r.city&&!r.art).map(r=>[r.P,r.w,!r.town]);for(const n of['nina','west','leighton','stacy'])S.push([LINES[n][1],LINES[n][0]]);
  K.info.life=buildLife({block,std,small,homes:H,streets:S,road:(x,z)=>way(x,z)[0],free,height:(x,z)=>inM(x,z)?5.1:height(x,z)})}
 await pause(.5);if(!small){const pick=A=>A.TREES.filter(t=>!t[3]&&t[2]>4&&A.inside(t[0],t[1])).map(t=>[t[0],t[1]]),L=pick(EA);for(const{T3}of BY.values())for(const a of T3.flat())L.push([a[0],a[2]]);strewn(L,street,block);strewn(pick(NW),(x,z)=>x<1150?west(x,z):null,block);strewn(pick(SB),west,block)}
  for(const g of GR.values())g.userData.cast=undefined;show(SEEN)});
 let SEEN=null;
 const cast=(g,v)=>{if(g.userData.cast===v)return;g.userData.cast=v;g.traverse(o=>{if(o.isMesh){if(o.userData.c===undefined)o.userData.c=o.castShadow;o.castShadow=v&&o.userData.c}})};
 // p: where you are on foot, or null from the air
 const show=p=>{SEEN=p;for(const g of GR.values()){const u=g.userData,d=p?Math.hypot(Math.max(0,Math.abs(u.x-p.x)-A/2),Math.max(0,Math.abs(u.z-p.z)-A/2)):0;g.visible=!p||d<(small?520:900);u.near.visible=p?d<(small?150:330):true;u.mid.visible=!p||d<300;cast(g,!!p&&d<130)}};show(null);return show}
