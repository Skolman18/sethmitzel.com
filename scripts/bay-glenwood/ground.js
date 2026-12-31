// The block northeast of 48th and South Washington, over the farm and the field east of it, and the neighborhood south of 48th to the dry channel: ground, driveways and what is solid, from the survey.
// survey.json is made by extract.py. Same frame as the bay: x east, z south, metres; heights are NAVD88 less 494.52, which is where
// the streets already built here sit.
import S from './survey.json';
import {sink,floorAt} from '../bay-junction/crossing.js';
export const {b:HOMES,d:DRIVES,reg:REG}=S;
const {x0,z0,s,nx,nz}=S,smooth=t=>(t=Math.min(1,Math.max(0,t)),t*t*(3-2*t)),mix=(a,b,t)=>a+(b-a)*t;
// each height is its step from the one before, in centimetres. -128 says that a full number follows
const raw=(()=>{const b=atob(S.g),o=new Int16Array(nx*nz),at=i=>b.charCodeAt(i);for(let i=0,k=0,p=0;i<o.length;i++){const d=at(k++);if(d===128){p=(at(k)|at(k+1)<<8)<<16>>16;k+=2}else p+=d>127?d-256:d;o[i]=p}return o})();
const inP=(x,z)=>{let r=false;for(let i=0,j=REG.length-1;i<REG.length;j=i++){const a=REG[i],b=REG[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])r=!r}return r};
// this ground's own area. The crossing itself keeps the ground it has
// but for the strip along 48th east of it, where a flat lawn ended two metres up in the air
const band=(x,z)=>x>1251&&z>-883&&z<-862&&sink(x,z)!=null;
const S48=-862;
export const inside=(x,z)=>x>=(z>S48?1220:x0)&&x<x0+(nx-1)*s&&z>=z0&&z<z0+(nz-1)*s&&inP(x,z)&&(sink(x,z)==null||band(x,z)||z>-811);
// road(x,z): [metres to the middle of the closest street, its height, half its width], handed in by around.js
let G=null;
// lot(x,z): the height of the lawns along the streets already here, for the strip east of the laser survey
export function shape(road,lot){
 // the crossing's own ground, where it is close: its height, and how far off
 const by=(x,z)=>{if(x>1316||z<-864||z>-768)return null;for(let r=0;r<=12;r+=1.5)for(let i=0,n=r?16:1;i<n;i++){const y=sink(x+Math.cos(i*.3927)*r,z+Math.sin(i*.3927)*r);if(y!=null)return[y,r]}return null};
 G=new Float32Array(nx*nz);
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const x=x0+i*s,z=z0+j*s;let h=raw[j*nx+i]/100;
  if(z>-859){ // south of 48th
   h=mix(5.12,h,smooth((x-1238.5)/22));const c=by(x,z),q=road(x,z);if(c)h=mix(c[0]+.44,h,smooth((c[1]-1.5)/10));
   if(x>2282&&x<2375){const y=lot(x,z);if(y!=null)h=mix(y-.09,h,x>2360?0:smooth(((q?q[0]:99)-40)/12))}
   if(q)h=mix(q[1]-.09,h,smooth((q[0]-q[2]-1.1)/5));G[j*nx+i]=h;continue}
  // down from Washington, which stands higher here than it does today, and up to Paradise Valley's raised lots north and east, a finger above them so their ragged edge is covered
  h=mix(4.96,h,smooth((x-1236.5)/13));h=mix(5.165,h,smooth((z+1663)/(x<1512?14:26)));if(x>1975&&z<-1225)h=mix(5.165,h,Math.max(smooth((2004-x)/28),smooth((z+1262)/34)));
  // meet the finished ground around the crossing
  const u=Math.min(x,1311),v=Math.max(z,-900),u2=Math.min(x,1253),v2=Math.max(z,-958);
  const B=x>1248&&x<1316&&z>-886&&z<-860;if(B)h=mix((sink(Math.min(x,1312),-884)??2.7)+.47,h,smooth((x-1306)/9));else for(const[a,b]of[[u,v],[u2,v2]]){const d=Math.hypot(x-a,z-b),y=d<12?sink(a,b):null;if(y!=null)h=mix(y+.44,h,smooth((d-2)/9))}
  const q=road(x,z);if(q)h=mix(q[1]-.09,h,smooth((q[0]-q[2]-1.1)/(B?8:5)));if(B&&x<1262)h=mix((floorAt(1250.8,Math.min(z,-871))??h)-.02,h,smooth((x-1251)/10));
  G[j*nx+i]=h}}
// height on the very triangles that are drawn
export const tri=(x,z)=>{if(x<1237&&z>S48)return 5.1;const u=(x-x0)/s,v=(z-z0)/s,i=Math.min(nx-2,Math.max(0,Math.floor(u))),j=Math.min(nz-2,Math.max(0,Math.floor(v))),a=u-i,b=v-j,k=j*nx+i,A=G[k],B=G[k+1],C=G[k+nx],D=G[k+nx+1];return a+b<=1?A+(B-A)*a+(C-A)*b:D+(C-D)*(1-a)+(B-D)*(1-b)};
export const grid=()=>({x0,z0,s,nx,nz,G});
// driveways: a point every 1.5 m
export const WAYS=DRIVES.map(([kind,w,P])=>{const o=[];for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/1.5));for(let j=0;j<n;j++)o.push([a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n])}o.push(P.at(-1));
 // corners bend like a driven line
 for(let q=0;q<4;q++)for(let i=1;i<o.length-1;i++)o[i]=[(o[i-1][0]+2*o[i][0]+o[i+1][0])/4,(o[i-1][1]+2*o[i][1]+o[i+1][1])/4];return{kind,w,P:o}});
const BIN=new Map(),key=(x,z)=>Math.floor(x/16)*4096+Math.floor(z/16);
for(const y of WAYS)for(const p of y.P)for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const k=key(p[0]+a*16,p[1]+b*16);let S=BIN.get(k);if(!S)BIN.set(k,S=new Set());S.add(y)}
// how far outside the closest driveway a spot is. Below 0: on it
export const offWay=(x,z)=>{let m=99;for(const y of BIN.get(key(x,z))||[])for(const p of y.P)m=Math.min(m,Math.hypot(p[0]-x,p[1]-z)-y.w/2);return m};
// wide ones lie a little higher, so no bump in the lawn comes through
export const lift=y=>y.w>7?.085:.05;
export const heightAt=(x,z)=>{let h=0;for(const y of BIN.get(key(x,z))||[]){const l=lift(y);if(l>h)for(const p of y.P)if(Math.hypot(p[0]-x,p[1]-z)<y.w/2){h=l;break}}return tri(x,z)+h};
// trees: x, z, height, and whether it stays green all year
export const TREES=[];for(let i=0;i<S.t.length;i+=3)TREES.push([S.t[i]/10+1200,S.t[i+1]/10-1700,Math.abs(S.t[i+2])/10,S.t[i+2]<0]);
// fences where the modeled ground ends: the far side of the field, and the woods past the dry channel
export const FENCES=[[[2284.4,-1262],[2284.4,-866]],REG.slice(1,17).map(([x,z])=>[x,z+.3])];
// 0 to 1: the sandy bed of the dry channel
const BED=[[1220,-603],[1300,-628],[1370,-642],[1450,-647],[1550,-639],[1620,-614],[1700,-562],[1760,-526],[1830,-500],[1900,-476],[1960,-448],[2030,-402],[2100,-362],[2170,-330],[2220,-288],[2270,-240],[2300,-195]];
export const sand=(x,z)=>{if(z<-690||x>2320)return 0;let m=1e9;for(let i=1;i<BED.length;i++){const a=BED[i-1],b=BED[i],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.min(1,Math.max(0,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)));m=Math.min(m,Math.hypot(a[0]+dx*t-x,a[1]+dz*t-z))}return smooth((24+4*Math.sin(x*.07)+3*Math.sin(z*.13)-m)/9)};
// the farm pond: left, right, back, front and how high the water stands. Its bed is the measured ground, under half a metre down
export const POND=[1896,1956,-1312,-1277,1.5];
// 0 to 1: how much a spot belongs to the plowed field east of the second lane. The hay lot in its corner is left green
export const crop=(x,z)=>{const e=Math.min(x-(z<-1165?2100:2070+(-890-z)*.115),z+1248,-893-z),h=Math.max(2099-x,x-2154,z+1119);return smooth(e/7)*smooth(h/7+.5)};
