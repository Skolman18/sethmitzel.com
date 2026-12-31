// The country northwest of 48th and South Washington, and the ditches on both sides of 48th: ground, driveways and what is solid, from the survey.
// survey.json is made by extract.py and finish.py. x east, z south, metres; heights are NAVD88 less 494.52. Same shape as bay-glenwood/ground.js,
// so the same builder draws both.
import S from './survey.json';
import {sink} from '../bay-junction/crossing.js';
import L from '../billionaire-places/bay2/layout.json';
export const {b:HOMES,d:DRIVES,pond:POOL}=S;
// up to the verge of Washington, which begins at 1185
export const REG=S.reg.map(([x,z])=>[x===1184?1185.8:x===44?-133:x,z]);
// 60 columns more to the west, where 48th goes on past the survey: they repeat its first column
const W=60,{z0,s,nz}=S,x0=S.x0-W*S.s,nx=S.nx+W,smooth=t=>(t=Math.min(1,Math.max(0,t)),t*t*(3-2*t)),mix=(a,b,t)=>a+(b-a)*t;
const raw=(()=>{const b=atob(S.g),n=S.nx,o=new Int16Array(n*nz),at=i=>b.charCodeAt(i);for(let i=0,k=0,p=0;i<o.length;i++){const d=at(k++);if(d===128){p=(at(k)|at(k+1)<<8)<<16>>16;k+=2}else p+=d>127?d-256:d;o[i]=p}const q=new Int16Array(nx*nz);for(let j=0;j<nz;j++)for(let i=0;i<nx;i++)q[j*nx+i]=o[j*n+Math.max(0,i-W)];return q})();
const inP=(x,z,P)=>{let r=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const a=P[i],b=P[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])r=!r}return r};
// the bay's own raised ground, south of the ditch, and its two streets that cross it. How far off, less than 0 inside
const SITE=L.site,EDGE=SITE.map((a,i)=>[a,SITE[(i+1)%SITE.length]]).filter(([a,b])=>Math.min(a[1],b[1])<-815);
const lawn=z=>5.1-1.3*Math.min(1,Math.max(0,(-835-z)/27));
const bay=(x,z)=>{let m=99;for(const[a,b]of EDGE){const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.min(1,Math.max(0,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));m=Math.min(m,Math.hypot(a[0]+dx*t-x,a[1]+dz*t-z))}return inP(x,z,SITE)?-m:m};
// the gravel yard beside Washington keeps its own ground
const yard=(x,z)=>x>1133&&z>-1655&&z<-1593;
const near=(x,z)=>x>=x0&&x<x0+(nx-1)*s&&z>=z0&&z<z0+(nz-1)*s&&inP(x,z,REG)&&!yard(x,z)&&sink(x,z)==null;
export const inside=(x,z)=>near(x,z)&&(z<-862||!inP(x,z,SITE));
// drawn a step farther than you can stand on it, in under the bay's lawns, so no gap can open
export const drawn=near;
const bil=(A,x,z,k=1)=>{const u=Math.min(nx-1.001,Math.max(0,(x-x0)/s)),v=Math.min(nz-1.001,Math.max(0,(z-z0)/s)),i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,q=j*nx+i;return((A[q]*(1-a)+A[q+1]*a)*(1-b)+(A[q+nx]*(1-a)+A[q+nx+1]*a)*b)*k};
// how high the survey has a street, evened out over a few steps
export const level=(x,z)=>{let t=0;for(const[a,b]of[[0,0],[2,0],[-2,0],[0,2],[0,-2]])t+=bil(raw,x+a,z+b,.01);return t/5};
let G=null;
// road(x,z): [metres to the middle of the closest street, its height, half its width]. lot(x,z): height of the lawns next door
export function shape(road,lot){
 const by=(x,z)=>{if(x<1084||z<-976)return null;for(let r=0;r<=12;r+=1.5)for(let i=0,n=r?16:1;i<n;i++){const y=sink(x+Math.cos(i*.3927)*r,z+Math.sin(i*.3927)*r);if(y!=null)return[y,r]}return null};
 const rim=(x,z)=>{let m=99;for(let i=0;i<REG.length;i++){const a=REG[i],b=REG[(i+1)%REG.length];if(Math.min(a[1],b[1])>-1000&&Math.max(a[0],b[0])>298||Math.min(a[0],b[0])>806)continue;const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.min(1,Math.max(0,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));m=Math.min(m,Math.hypot(a[0]+dx*t-x,a[1]+dz*t-z))}return m};
 G=new Float32Array(nx*nz);for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const x=x0+i*s,z=z0+j*s,k=j*nx+i;let h=raw[k]/100;
  // up to Washington, which stands higher in the game than it does today
  if(z<-880)h=mix(5.03,h,Math.min(1,Math.max(0,(1184-x)/30)));
  // into the lawns next door along the west and north edges
  if(z<-884&&x<830){const d=rim(x,z);if(d<14){const y=lot(x,z);if(y!=null)h=mix(y-.09,h,smooth(d/14))}}
  if(inP(x,z,POOL))h=Math.min(h,LEVEL-1.3);
  // the ditch along the bay climbs to the bay's own lawns
  if(z>-862){const d=bay(x,z);h=d<=0?Math.min(h,lawn(z)-.4):mix(lawn(z)-.16,h,smooth((d-1.2)/8.3))}
  const c=by(x,z);if(c)h=mix(c[0]+.44,h,smooth((c[1]-1.5)/10));
  const q=road(x,z);if(q)h=mix(q[1]-.09,h,smooth((q[0]-q[2]-1)/4.2));
  G[k]=h}}
export const tri=(x,z)=>{const u=(x-x0)/s,v=(z-z0)/s,i=Math.min(nx-2,Math.max(0,Math.floor(u))),j=Math.min(nz-2,Math.max(0,Math.floor(v))),a=u-i,b=v-j,k=j*nx+i,A=G[k],B=G[k+1],C=G[k+nx],D=G[k+nx+1];return a+b<=1?A+(B-A)*a+(C-A)*b:D+(C-D)*(1-a)+(B-D)*(1-b)};
export const grid=()=>({x0,z0,s,nx,nz,G});
// how high the pond stands: just under the lowest of its shore
export const LEVEL=(()=>{let m=9;for(const[x,z]of POOL)if(x>300)m=Math.min(m,bil(raw,x+(x>400?5:0),z+(z<-1640?-5:5),.01));return m-.12})();
export const WAYS=DRIVES.map(([kind,w,P])=>{const o=[];for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/1.5));for(let j=0;j<n;j++)o.push([a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n])}o.push(P.at(-1));
 for(let q=0;q<4;q++)for(let i=1;i<o.length-1;i++)o[i]=[(o[i-1][0]+2*o[i][0]+o[i+1][0])/4,(o[i-1][1]+2*o[i][1]+o[i+1][1])/4];return{kind,w,P:o}});
const BIN=new Map(),key=(x,z)=>Math.floor(x/16)*4096+Math.floor(z/16);
for(const y of WAYS)for(const p of y.P)for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const k=key(p[0]+a*16,p[1]+b*16);let S=BIN.get(k);if(!S)BIN.set(k,S=new Set());S.add(y)}
export const offWay=(x,z)=>{let m=99;for(const y of BIN.get(key(x,z))||[])for(const p of y.P)m=Math.min(m,Math.hypot(p[0]-x,p[1]-z)-y.w/2);return m};
export const lift=y=>y.w>7?.085:.05;
export const heightAt=(x,z)=>{let h=0;for(const y of BIN.get(key(x,z))||[]){const l=lift(y);if(l>h)for(const p of y.P)if(Math.hypot(p[0]-x,p[1]-z)<y.w/2){h=l;break}}return tri(x,z)+h};
export const TREES=[];for(let i=0;i<S.t.length;i+=3)TREES.push([S.t[i]/10,S.t[i+1]/10-1800,Math.abs(S.t[i+2])/10,S.t[i+2]<0]);
export const FENCES=[],PARK=[],BOX=[300,1183,-1735,-884];
export const sand=()=>0,crop=()=>0;
// nothing is planted in the pond, or in the bottom of the ditch along the bay
export const skip=(x,z)=>inP(x,z,POOL)||z>-862;
// open water, so that nobody walks on it
export const wet=(x,z)=>x<430&&z<-1570&&inP(x,z,POOL);
// where each bay street crosses the ditch there is a pipe under it: [x, z, how it lies]
export const PIPES=(()=>{const o=[];let was=false;for(let x=-130;x<1090;x++){const i=inP(x,-850,SITE);if(i!==was)o.push([x,-850,i?-1:1]);was=i}return o})();
