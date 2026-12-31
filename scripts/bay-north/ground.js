// South Washington from the stoplight at Santa Fe down to the roundabout at Burleigh: ground, driveways and what is solid.
// survey.json is made by make.py. x east, z south, metres; heights are NAVD88 less 494.52. Same shape as bay-southbay/ground.js.
import S from './survey.json';
import {RB,roadX,roadW,roadY} from '../billionaire-places/bay2/road.js';
export const {b:HOMES,d:DRIVES}=S;
const {x0,z0,s,nx,nz}=S,smooth=t=>(t=Math.min(1,Math.max(0,t)),t*t*(3-2*t)),mix=(a,b,t)=>a+(b-a)*t;
export const EDGE=[1040,1428,-3480,-2474],LIGHT=[1218,-3277];
const raw=(()=>{const b=atob(S.g),o=new Float32Array(nx*nz),at=i=>b.charCodeAt(i);for(let i=0,k=0,p=0;i<o.length;i++){const d=at(k++);if(d===128){p=(at(k)|at(k+1)<<8)<<16>>16;k+=2}else p+=d>127?d-256:d;o[i]=p/50}return o})();
const box=(x,z,m=0)=>x>EDGE[0]-m&&x<EDGE[1]+m&&z>EDGE[2]-m&&z<EDGE[3]+m;
export const inside=(x,z)=>box(x,z)&&Math.hypot(x-RB[0],z-RB[1])>RB[2]+.4;
export const drawn=(x,z)=>box(x,z)&&Math.hypot(x-RB[0],z-RB[1])>RB[2]-4;
// the two grass corners south of the circle, which no other ground reached
export const corner=(x,z)=>{if(!(z>-2474&&z<-2430&&x>1183&&x<1268))return;const e=Math.abs(x-roadX(z))-roadW(z);if(e<-.2)return;const r=Math.hypot(x-RB[0],z-RB[1]);if(r>RB[2]-.6){const y=mix(roadY(z)+.03,mix(5.4,5.03,smooth((r-24)/9)),smooth((e-1)/5));return mix(y,Math.max(y,5.08+.25*smooth((-2452-z)/7)),smooth((x-1231)/6))}}; // up to the lip of the shops' ground
// trees stay out of the lanes of the circle
export const inLane=(x,z)=>{const r=Math.hypot(x-RB[0],z-RB[1]);return r>RB[3]&&r<RB[2]+1.2};
const bil=(A,x,z)=>{const u=Math.min(nx-1.001,Math.max(0,(x-x0)/s)),v=Math.min(nz-1.001,Math.max(0,(z-z0)/s)),i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,q=j*nx+i;return(A[q]*(1-a)+A[q+1]*a)*(1-b)+(A[q+nx]*(1-a)+A[q+nx+1]*a)*b};
export const base=(x,z)=>box(x,z)?bil(raw,x,z):undefined;
export const level=(x,z)=>{let t=0;for(const[a,b]of[[0,0],[3,0],[-3,0],[0,3],[0,-3]])t+=bil(raw,x+a,z+b);return mix(5.4,t/5,smooth((Math.hypot(x-RB[0],z-RB[1])-26)/50))};
// half the width of the pavement: four lanes at the light, three past it and at Rutland, two in between
const ease=(z,a,b)=>smooth((z-a)/(b-a));
export const half=z=>z<-3200?7.2-.9*ease(z,-3277,-3262):5.2+1.1*(1-ease(z,-3165,-3120))+1.1*ease(z,-2835,-2805)*(1-ease(z,-2690,-2660));
// lots that lie level: x0, x1, z0, z1, height
export const PADS=[[1235,1310,-3264,-3190,5.02],[1235,1333,-3186,-3074,4.95],[1238,1308,-3478,-3300,5]];
let G=null;
export function shape(road,lot){
 G=new Float32Array(nx*nz);for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const x=x0+i*s,z=z0+j*s;let h=raw[j*nx+i];
  const d=Math.min(x-EDGE[0],EDGE[1]-x,z-EDGE[2],EDGE[3]-z);if(d<14){const y=lot(x,z);if(y!=null)h=mix(y-.09,h,smooth(d/14))}
  for(const[a,b,c,e,y]of PADS)h=mix(y-.06,h,smooth(Math.hypot(Math.max(a-x,0,x-b),Math.max(c-z,0,z-e))/6));
  const q=road(x,z);if(q)h=mix(q[1]-.09,h,smooth((q[0]-q[2]-(q[5]?7:q[2]>4.9?4:1))/4.2));
  const r=Math.hypot(x-RB[0],z-RB[1]);if(r<RB[2]+11)h=mix(RB[4]-.12,h,smooth((r-RB[2]-2)/9));if(r<RB[2]-1)h=RB[4]-.6;
  G[j*nx+i]=h}}
export const tri=(x,z)=>{const u=(x-x0)/s,v=(z-z0)/s,i=Math.min(nx-2,Math.max(0,Math.floor(u))),j=Math.min(nz-2,Math.max(0,Math.floor(v))),a=u-i,b=v-j,k=j*nx+i,A=G[k],B=G[k+1],C=G[k+nx],D=G[k+nx+1];return a+b<=1?A+(B-A)*a+(C-A)*b:D+(C-D)*(1-a)+(B-D)*(1-b)};
export const grid=()=>({x0,z0,s,nx,nz,G});
export const WAYS=DRIVES.map(([kind,w,P])=>{const o=[];for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/1.5));for(let j=0;j<n;j++)o.push([a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n])}o.push(P.at(-1));return{kind,w,P:o}});
const BIN=new Map(),key=(x,z)=>Math.floor(x/16)*4096+Math.floor(z/16);
for(const y of WAYS)for(const p of y.P)for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const k=key(p[0]+a*16,p[1]+b*16);let q=BIN.get(k);if(!q)BIN.set(k,q=new Set());q.add(y)}
export const offWay=(x,z)=>{let m=99;for(const y of BIN.get(key(x,z))||[])for(const p of y.P)m=Math.min(m,Math.hypot(p[0]-x,p[1]-z)-y.w/2);return m};
export const lift=()=>.05;
export const heightAt=(x,z)=>{for(const[a,b,c,e,y]of PADS)if(x>a&&x<b&&z>c&&z<e)return y+.02;let h=0;for(const y of BIN.get(key(x,z))||[])for(const p of y.P)if(Math.hypot(p[0]-x,p[1]-z)<y.w/2){h=.05;break}return tri(x,z)+h};
export const TREES=[];for(let i=0;i<S.t.length;i+=3)TREES.push([S.t[i]/10,S.t[i+1]/10-3500,Math.abs(S.t[i+2])/10,S.t[i+2]<0]);
export const FENCES=[],BOX=[1100,1195,-3478,-3300],sand=()=>0,crop=()=>0,skip=(x,z)=>PADS.some(p=>x>p[0]-2&&x<p[1]+2&&z>p[2]-2&&z<p[3]+2);
export const PARK=DRIVES.filter((d,i)=>i%3===0&&Math.hypot(d[2].at(-1)[0]-d[2][0][0],d[2].at(-1)[1]-d[2][0][1])>8.5).map((d,i)=>{const a=d[2][0],b=d[2].at(-1),l=Math.hypot(b[0]-a[0],b[1]-a[1]);return[a[0]+(b[0]-a[0])*4/l,a[1]+(b[1]-a[1])*4/l,Math.atan2(b[0]-a[0],b[1]-a[1]),['#e9e9e6','#1f2327','#8d9398','#7f1d22','#22406b','#c9c4b6','#4a5a45'][i%7]]});
// what was drawn by hand (town.js): x, z, wide, deep, how tall
export const STORE=[1262,-3213,30,18,5.2],TOWER=[1250,-3219,8,8,9.4],APTS=[[1251,-3129,20,102,13],[1296,-3170,70,20,13]],LONG=[1295.5,-3393.5,24,111,10];
export const GARAGES=[[1258.8,-3468.1,29.8],[1255,-3445.7,23.4],[1255.2,-3422.6,23.4],[1254.5,-3378,23.4],[1254.5,-3355.3,23.4],[1257.2,-3333.2,29.7],[1257.1,-3310.2,28.8]];
export const VINYL=[[[1230,-3187],[1229.5,-3070],[1229,-2862]],[[1229,-2855],[1228,-2757]],[[1228,-2736],[1227,-2655]],[[1197.5,-3146],[1197,-3022]],[[1196,-3004],[1195.5,-2922],[1195,-2822]],[[1194.6,-2737],[1194.6,-2500]]],LINK=[[1201,-3474],[1201,-3290]];
const BLOCKS=[STORE,TOWER,...APTS,LONG,...GARAGES.map(g=>[g[0],g[1],g[2],13.6,5.5]),[1166.3,-2798.6,47.6,21.2,6]];
const line=(P,x,z)=>{for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.min(1,Math.max(0,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)));if(Math.hypot(a[0]+dx*t-x,a[1]+dz*t-z)<.3)return true}return false};
export const solid=(x,z)=>{if(!box(x,z))return false;for(const b of BLOCKS)if(Math.abs(x-b[0])<b[2]/2+.35&&Math.abs(z-b[1])<b[3]/2+.35)return true;if(x>1194&&x<1231){for(const F of VINYL)if(line(F,x,z))return true;if(line(LINK,x,z))return true}return false};
export const roofAt=(x,z)=>{if(!box(x,z))return 0;for(const b of BLOCKS)if(Math.abs(x-b[0])<b[2]/2+2&&Math.abs(z-b[1])<b[3]/2+2)return 5+b[4]+1;return 0};
