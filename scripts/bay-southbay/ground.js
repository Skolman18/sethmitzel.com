// The lake neighborhood west of South Meadows, the low basin beside it, and the country down to 48th: ground, driveways and what is solid.
// survey.json is made by make.py. x east, z south, metres; heights are NAVD88 less 494.52. Same shape as bay-northwest/ground.js.
import S from './survey.json';
import {drawn as nw} from '../bay-northwest/ground.js';
import {sink} from '../bay-junction/crossing.js';
export const {b:HOMES,d:DRIVES,lake:LAKE,k:DOCKS}=S,LEVEL=.34,DECK=.98;
const {x0,z0,s,nx,nz}=S,smooth=t=>(t=Math.min(1,Math.max(0,t)),t*t*(3-2*t)),mix=(a,b,t)=>a+(b-a)*t;
export const REG=S.reg.map(([x,z])=>[x===1184?1185.8:x,z]);
// drawn a step farther than you can stand on it, in under the neighbors, so no gap can open
const WIDE=REG.map(([x,z])=>z>-1739&&z<-1689?[x===297?303:x,z+6]:z===-884?[x===297?303:x,-878]:[x,z]);
const raw=(()=>{const b=atob(S.g),o=new Float32Array(nx*nz),at=i=>b.charCodeAt(i);for(let i=0,k=0,p=0;i<o.length;i++){const d=at(k++);if(d===128){p=(at(k)|at(k+1)<<8)<<16>>16;k+=2}else p+=d>127?d-256:d;o[i]=p/50}return o})();
const inP=(x,z,P)=>{let r=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const a=P[i],b=P[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])r=!r}return r};
const off=(x,z,P)=>{let m=1e9;for(let i=0,j=P.length-1;i<P.length;j=i++){const a=P[j],b=P[i],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.min(1,Math.max(0,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));m=Math.min(m,(a[0]+dx*t-x)**2+(a[1]+dz*t-z)**2)}return Math.sqrt(m)};
const box=(x,z)=>x>x0&&x<1186&&z>-2540&&z<-860;
export const inside=(x,z)=>box(x,z)&&inP(x,z,REG)&&!nw(x,z)&&sink(x,z)==null;
export const drawn=(x,z)=>box(x,z)&&inP(x,z,WIDE)&&sink(x,z)==null;
const bil=(A,x,z)=>{const u=Math.min(nx-1.001,Math.max(0,(x-x0)/s)),v=Math.min(nz-1.001,Math.max(0,(z-z0)/s)),i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,q=j*nx+i;return(A[q]*(1-a)+A[q+1]*a)*(1-b)+(A[q+nx]*(1-a)+A[q+nx+1]*a)*b};
// as measured: the land, and a street evened out over a few steps
export const base=(x,z)=>box(x,z)&&inP(x,z,WIDE)?bil(raw,x,z):undefined;
export const level=(x,z)=>{let t=0;for(const[a,b]of[[0,0],[3,0],[-3,0],[0,3],[0,-3]])t+=bil(raw,x+a,z+b);return t/5};
// round ends of the dead-end streets: x, z, radius, height
export const TURNS=[[-171,-1939,13],[29,-1936,13],[229,-1935,13],[116,-1738,13],[535,-2251,13],[250,-1521,12],[547,-2059,12],[424,-1941,13]];
let G=null,TOWN=null,FLAT=null;
// 0 to 1: how much a spot belongs to South Meadows: its streets, yards, lots and park. Nothing grows wild there but in the low field
export const tame=(x,z)=>!TOWN||z>-1680||x<770?0:Math.max(FLAT(x,z),inP(x,z,TOWN)||off(x,z,TOWN)<6?smooth((tri(x,z)-3.9)/.6):0);
// road: closest street, as in the other areas, and a 4th how much level ground it has beside it. nwTri: the ground next door.
// flat(x,z): 0 to 1, how much a spot belongs to the streets and homes of South Meadows, which stand .75 m higher in the game than they do
export function shape(road,nwTri,flat,MEADOW){FLAT=flat;TOWN=MEADOW;
 for(const t of TURNS)t[3]=road(t[0],t[1])[1];
 G=new Float32Array(nx*nz);for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const x=x0+i*s,z=z0+j*s,k=j*nx+i;if(!inP(x,z,WIDE)&&off(x,z,WIDE)>8)continue;let h=raw[k];
  if(x>770&&z<-1680){const m=inP(x,z,MEADOW)?0:off(x,z,MEADOW);if(m<25){h+=.75*(1-smooth(m/25))*(m?smooth((-1738-z)/20):1);h=mix(m?h:Math.min(5.05,h),5.05,flat(x,z))}}
  if(x>1150)h=mix(5.03,h,Math.min(1,Math.max(0,(1184-x)/30)));
  if(h<.7&&x>-300&&x<690&&z>-2380&&z<-1445&&inP(x,z,LAKE))h=Math.min(h,Math.max(-1.7,.5-.2*off(x,z,LAKE)));
  const q=road(x,z);if(q)h=mix(q[1]-.09,h,smooth((q[0]-q[2]-1-(q[2]>4.9?3:0))/4.2));
  for(const t of TURNS){const d=Math.hypot(x-t[0],z-t[1]);if(d<t[2]+9)h=mix(t[3]-.09,h,smooth((d-t[2]-3)/5))}
  if(nw(x,z))h=nwTri(x,z)-.14;
  G[k]=h}}
export const tri=(x,z)=>{const u=(x-x0)/s,v=(z-z0)/s,i=Math.min(nx-2,Math.max(0,Math.floor(u))),j=Math.min(nz-2,Math.max(0,Math.floor(v))),a=u-i,b=v-j,k=j*nx+i,A=G[k],B=G[k+1],C=G[k+nx],D=G[k+nx+1];return a+b<=1?A+(B-A)*a+(C-A)*b:D+(C-D)*(1-a)+(B-D)*(1-b)};
export const grid=()=>({x0,z0,s,nx,nz,G});
export const WAYS=DRIVES.map(([kind,w,P])=>{const o=[];for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/1.5));for(let j=0;j<n;j++)o.push([a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n])}o.push(P.at(-1));
 for(let q=0;q<4;q++)for(let i=1;i<o.length-1;i++)o[i]=[(o[i-1][0]+2*o[i][0]+o[i+1][0])/4,(o[i-1][1]+2*o[i][1]+o[i+1][1])/4];return{kind,w,P:o}});
const BIN=new Map(),key=(x,z)=>Math.floor(x/16)*4096+Math.floor(z/16);
for(const y of WAYS)for(const p of y.P)for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const k=key(p[0]+a*16,p[1]+b*16);let q=BIN.get(k);if(!q)BIN.set(k,q=new Set());q.add(y)}
export const offWay=(x,z)=>{let m=99;for(const y of BIN.get(key(x,z))||[])for(const p of y.P)m=Math.min(m,Math.hypot(p[0]-x,p[1]-z)-y.w/2);return m};
export const lift=y=>y.w>7?.085:.05;
export const heightAt=(x,z)=>{for(const t of TURNS)if(Math.hypot(x-t[0],z-t[1])<t[2])return t[3]+.06;let h=0;for(const y of BIN.get(key(x,z))||[]){const l=lift(y);if(l>h)for(const p of y.P)if(Math.hypot(p[0]-x,p[1]-z)<y.w/2){h=l;break}}return tri(x,z)+h};
// the docks you can walk out on: x, z where they leave the shore, which way, how long. Each has a cross piece at its end
const DD=DOCKS.map(([x,z,a,l])=>[x,z,Math.sin(a*Math.PI/180),Math.cos(a*Math.PI/180),l]);
export const deck=(x,z)=>{if(x<-310||x>700||z<-2390||z>-1440)return;for(const[X,Z,c,n,l]of DD){const a=x-X,b=z-Z;if(a*a+b*b>260)continue;const u=a*c+b*n,v=Math.abs(a*n-b*c);if(u>-3.2&&u<l&&(v<.95||u>l-2&&v<2.6))return DECK}};
export const TREES=[];for(let i=0;i<S.t.length;i+=3)TREES.push([S.t[i]/10,S.t[i+1]/10-2600,Math.abs(S.t[i+2])/10,S.t[i+2]<0]);
export const FENCES=[],BOX=[-390,1184,-2470,-888];
// a car in about every third driveway
export const PARK=DRIVES.filter((d,i)=>d[0]==='pad'&&d[1]>4.4&&i%3===0&&Math.hypot(d[2].at(-1)[0]-d[2][0][0],d[2].at(-1)[1]-d[2][0][1])>8.5).map((d,i)=>{const a=d[2][0],b=d[2].at(-1),l=Math.hypot(b[0]-a[0],b[1]-a[1]);return[a[0]+(b[0]-a[0])*4/l,a[1]+(b[1]-a[1])*4/l,Math.atan2(b[0]-a[0],b[1]-a[1]),['#e9e9e6','#1f2327','#8d9398','#7f1d22','#22406b','#c9c4b6','#4a5a45'][i%7]]});
export const sand=()=>0,crop=()=>0;
export const skip=(x,z)=>tri(x,z)<.72;
// open water, too deep to stand in
export const wet=(x,z)=>x>-300&&x<690&&z>-2380&&z<-1445&&!nw(x,z)&&tri(x,z)<-.15&&inP(x,z,LAKE)&&!deck(x,z);
// steep banks are darker, and low wet ground is greener and darker, so that a basin shows from the air too
export const tone=(x,z,h,up)=>{const k=1-Math.min(.34,(1-up)*7),w=h>.9&&x>780&&z<-1700||x<290&&z<-2080?smooth((3.1-h)/1.3)*.9:0;return[k*(1-.34*w),k*(1-.17*w),k*(1-.26*w)]};
