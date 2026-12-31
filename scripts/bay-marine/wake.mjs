// The big waves a fast boat leaves, on a square wide enough to circle back over them. sea.mjs keeps the fine ripples close by; this
// keeps the wake: two walls of water that run outward, stay together for a quarter minute, and come back off banks and docks.
// Metres and seconds. h: height above the resting level. far: metres to the closest bank or dock, up to REACH
export const M=208,STEP=.9,REACH=9,PACE=3.4;
const MOVE=8,FADE=14,LOSS=.05,A=1.9,TALL=.7; // cells it moves by, its calm edge, what is lost each second, half width of the hollow behind a hull, and where a wave gets too steep and breaks
const ramp=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
// how high the wave behind this hull is when it starts out
export const throwOf=b=>.52*ramp(2.5,19,Math.abs(b.v))*Math.min(1.35,Math.max(.6,Math.sqrt(b.w*b.l/4.25)));
export function makeWake(wet,dock){
 const n=M*M,S={x:0,z:0,h:new Float32Array(n),v:new Float32Array(n),far:new Float32Array(n),open:new Uint8Array(n),ready:false,busy:0,moved:0},edge=new Float32Array(n);let W=[],nb=new Int32Array(n*4);
 for(let j=0;j<M;j++)for(let i=0;i<M;i++){const e=Math.min(i,j,M-1-i,M-1-j);edge[j*M+i]=e<FADE?(1-e/FADE)**2*5:0}
 const X=i=>S.x+(i+.5)*STEP,Z=j=>S.z+(j+.5)*STEP;
 S.center=(x,z)=>{const bx=S.ready?Math.round(S.x/STEP):0,bz=S.ready?Math.round(S.z/STEP):0,ox=Math.round(x/STEP/MOVE)*MOVE-M/2,oz=Math.round(z/STEP/MOVE)*MOVE-M/2;if(S.ready&&Math.abs(x/STEP-M/2-bx)<=MOVE*.75&&Math.abs(z/STEP-M/2-bz)<=MOVE*.75||S.ready&&ox===bx&&oz===bz)return;
  const di=ox-bx,dj=oz-bz,all=!S.ready||Math.abs(di)>=M||Math.abs(dj)>=M;S.x=ox*STEP;S.z=oz*STEP;S.ready=true;S.moved++;
  const h=S.h.slice(),v=S.v.slice(),o=S.open.slice();
  for(let j=0;j<M;j++)for(let i=0;i<M;i++){const p=i+di,q=j+dj,k=j*M+i;if(!all&&p>=0&&q>=0&&p<M&&q<M){const m=q*M+p;S.h[k]=h[m];S.v[k]=v[m];S.open[k]=o[m]}else{S.h[k]=S.v[k]=0;const a=X(i),b=Z(j);S.open[k]=wet(a,b)&&!dock(a,b)?1:0}}
  const O=S.open,D=S.far,R=Math.SQRT2;W=[];for(let k=0;k<n;k++)D[k]=O[k]?99:0;
  for(let j=1;j<M-1;j++)for(let i=1;i<M-1;i++){const k=j*M+i;if(O[k])D[k]=Math.min(D[k-1]+1,D[k-M]+1,D[k-M-1]+R,D[k-M+1]+R,99)}
  for(let j=M-2;j>0;j--)for(let i=M-2;i>0;i--){const k=j*M+i;if(!O[k])continue;D[k]=Math.min(D[k],D[k+1]+1,D[k+M]+1,D[k+M+1]+R,D[k+M-1]+R);W.push(k);nb[k*4]=O[k-1]?k-1:k;nb[k*4+1]=O[k+1]?k+1:k;nb[k*4+2]=O[k-M]?k-M:k;nb[k*4+3]=O[k+M]?k+M:k}
  for(let k=0;k<n;k++)D[k]=Math.min(REACH,Math.max(0,D[k]-.5)*STEP)};
 // a hull moving on by dt: behind its stern the water is hollow with a ridge on each side, already running outward
 const cut=(b,dt)=>{const H=throwOf(b),ds=Math.abs(b.v)*dt;if(H<=0||!ds)return;const s=Math.sin(b.yaw)*Math.sign(b.v),c=Math.cos(b.yaw)*Math.sign(b.v),L=1.3,x0=b.x+s*(b.l+2.2),z0=b.z+c*(b.l+2.2),r=7.5,norm=H*ds/(L*2.5066);
  for(let j=Math.max(1,Math.floor((z0-r-S.z)/STEP));j<=Math.min(M-2,Math.ceil((z0+r-S.z)/STEP));j++)for(let i=Math.max(1,Math.floor((x0-r-S.x)/STEP));i<=Math.min(M-2,Math.ceil((x0+r-S.x)/STEP));i++){const k=j*M+i;if(!S.open[k])continue;const x=X(i)-x0,z=Z(j)-z0,u=(x*c-z*s)/A,q=(x*s+z*c)/L,g=norm*Math.exp(-q*q/2)*1.5,w=Math.abs(u),e=(w-1.7)/.62,up=Math.exp(-e*e/2),dn=.5*Math.exp(-u*u/2);S.h[k]+=g*(up-dn);S.v[k]-=g*(-up*e/.62+dn*w)*PACE/A}};
 S.step=(dt,b)=>{if(!S.ready)return;const m=b?throwOf(b):0;if(S.busy<.003&&!m){if(S.busy){S.h.fill(0);S.v.fill(0);S.busy=0}return}
  const N=Math.max(1,Math.ceil(dt/.034)),t=dt/N,{h,v}=S,k2=PACE*PACE/(STEP*STEP)*t,keep=Math.exp(-LOSS*t);let top=0;
  for(let a=0;a<N;a++){if(b)cut({...b,x:b.x-Math.sin(b.yaw)*b.v*-t*(N-1-a),z:b.z-Math.cos(b.yaw)*b.v*-t*(N-1-a)},t);
   for(let i=0;i<W.length;i++){const k=W[i],q=k*4;v[k]=(v[k]+(h[nb[q]]+h[nb[q+1]]+h[nb[q+2]]+h[nb[q+3]]-4*h[k])*k2-.12*h[k]*t)*keep*(1-Math.min(.9,edge[k]*t))}
   top=0;for(let i=0;i<W.length;i++){const k=W[i];let e=(h[k]+v[k]*t)*(1-edge[k]*t*.5);if(e>TALL||e<-TALL){e=e>0?TALL+(e-TALL)*.6:-TALL+(e+TALL)*.6;v[k]*=.8}h[k]=e;if(e>top)top=e;else if(-e>top)top=-e}}S.busy=top};
 S.at=(a,x,z)=>{const p=(x-S.x)/STEP-.5,q=(z-S.z)/STEP-.5,i=Math.floor(p),j=Math.floor(q);if(!S.ready||i<0||j<0||i>M-2||j>M-2)return 0;const f=p-i,g=q-j,k=j*M+i;return(a[k]*(1-f)+a[k+1]*f)*(1-g)+(a[k+M]*(1-f)+a[k+M+1]*f)*g};
 S.pack=o=>{const{h,far}=S,g=.5/STEP;for(let k=0;k<n;k++){const m=k*4;o[m+3]=far[k]}for(let k=0;k<n;k++)if(!S.open[k])o[k*4]=o[k*4+1]=o[k*4+2]=0;for(let i=0;i<W.length;i++){const k=W[i],q=k*4;o[q]=(h[nb[q+1]]-h[nb[q]])*g;o[q+1]=(h[nb[q+3]]-h[nb[q+2]])*g;o[q+2]=h[k]}return o};
 return S}
// Wind that comes and goes: a still spell, then a breeze, each a minute or two, easing from one to the other. 0 still, 1 a good breeze
export function makeWind(rnd=Math.random){let blow=rnd()<.5,now=blow?.45+.55*rnd():0,to=now,left=30+60*rnd();
 return{get now(){return now},set(v){now=to=v;left=1e9},step(dt){if((left-=dt)<0){blow=!blow;to=blow?.45+.55*rnd():0;left=55+70*rnd()}now+=Math.max(-dt/16,Math.min(dt/16,to-now));return now}}}
// How a hull takes a wave: the water throws it up at once, but only gravity brings it down, so a fast boat leaves the top of a steep one
export function heave(s,want,dt){const a=Math.max(-9.81,Math.min(70,(want-s.y)*300-s.v*17)),hard=s.y<want&&s.v<-1.1?-s.v:0;s.v+=a*dt;s.y+=s.v*dt;return hard}
