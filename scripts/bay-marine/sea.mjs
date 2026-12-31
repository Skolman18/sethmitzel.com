// A square of moving water that travels with whoever is on foot or at the wheel. Boats press it down as they pass, waves run out and
// bounce off the banks, and floating docks ride on it: water lifts a dock, a person on it pushes it down, and the dock pushes the water.
// Everything is in metres and seconds. h: water above its resting level. d: dock above its resting level.
export const N=144, CELL=.4;
const SPEED=3.8, FADE=10, LEVEL=7;                             // how fast waves travel, the width of the calm edge in cells, and how firmly water finds its level
const FLOAT=30, DRAG=4.2, STIFF=46, WEIGHT=.03, PUSH=.32;  // dock: lift from the water, loss, stiffness between sections, footfall, hold on the water

export function makeSea(wet,dock){
 const n=N*N,S={x:0,z:0,h:new Float32Array(n),v:new Float32Array(n),d:new Float32Array(n),w:new Float32Array(n),kind:new Uint8Array(n),ready:false,busy:0,docks:0,t:0},hold=new Float32Array(n),W=new Int32Array(n),E=new Int32Array(n),U=new Int32Array(n),D=new Int32Array(n);let WET=[],DOCK=[],EDGE=[];
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){const e=Math.min(i,j,N-1-i,N-1-j);hold[j*N+i]=e<FADE?(1-e/FADE)**2*9:0}
 const X=i=>S.x+(i+.5)*CELL,Z=j=>S.z+(j+.5)*CELL;
 // 0 land, 1 water, 2 a dock on the water
 const read=(i,j)=>{const x=X(i),z=Z(j);return wet(x,z)?dock(x,z)?2:1:0};
 S.center=(x,z)=>{const ox=Math.round(x/CELL)-N/2,oz=Math.round(z/CELL)-N/2,di=S.ready?ox-Math.round(S.x/CELL):N,dj=S.ready?oz-Math.round(S.z/CELL):N;if(S.ready&&Math.abs(di)<12&&Math.abs(dj)<12)return;
  S.x=ox*CELL;S.z=oz*CELL;S.ready=true;const far=Math.abs(di)>=N||Math.abs(dj)>=N;
  for(const a of[S.h,S.v,S.d,S.w,S.kind]){const b=far?null:a.slice();for(let j=0;j<N;j++)for(let i=0;i<N;i++){const p=i+di,q=j+dj,k=j*N+i;a[k]=!far&&p>=0&&q>=0&&p<N&&q<N?b[q*N+p]:a===S.kind?read(i,j):0}}
  // neighbours are looked up once. A wave meeting land sees itself there, which sends it back
  WET=[];DOCK=[];EDGE=[];const K=S.kind;for(let j=1;j<N-1;j++)for(let i=1;i<N-1;i++){const k=j*N+i;W[k]=K[k-1]?k-1:k;E[k]=K[k+1]?k+1:k;U[k]=K[k-N]?k-N:k;D[k]=K[k+N]?k+N:k;if(K[k])WET.push(k);if(K[k]===2)DOCK.push(k)}
  // cells just past a dock's edge, and the dock cells they take their height from
  const near=new Map();for(const k of DOCK)for(let b=-2;b<=2;b++)for(let a=-2;a<=2;a++){const q=k+b*N+a;if(q<0||q>=n||K[q]===2)continue;if(!near.has(q))near.set(q,[]);near.get(q).push([k,1/(a*a+b*b)])}
  for(const[k,L]of near){const t=L.reduce((s,q)=>s+q[1],0);EDGE.push([k,L.map(q=>[q[0],q[1]/t])])}S.docks=DOCK.length};
 const cells=(x,z,r,f)=>{const a=Math.max(1,Math.floor((x-r-S.x)/CELL)),b=Math.min(N-2,Math.ceil((x+r-S.x)/CELL)),c=Math.max(1,Math.floor((z-r-S.z)/CELL)),e=Math.min(N-2,Math.ceil((z+r-S.z)/CELL));for(let j=c;j<=e;j++)for(let i=a;i<=b;i++)f(j*N+i,X(i),Z(j))};
 // a hull at x,z, turned by yaw, half as wide as w and half as long as l, moving at v metres a second
 // deep: for something lighter than a boat, how far it presses the water down
 const hull=(b,dt)=>{const s=Math.sin(b.yaw),c=Math.cos(b.yaw),deep=b.deep??.04+.3*Math.min(1,Math.abs(b.v)/8),go=Math.min(1,Math.abs(b.v)/1.5)*Math.sign(b.v);cells(b.x,b.z,b.l*1.6+.6,(k,x,z)=>{if(S.kind[k]!==1)return;const X=x-b.x,Z=z-b.z,u=(X*c-Z*s)/b.w,q=(X*s+Z*c)/b.l,r=u*u+q*q;if(r>2.6)return;const m=(1-r/1.15)*Math.exp(-r*1.1),want=(-deep-deep*.75*q*go)*m;S.v[k]+=(want*42-(S.h[k]*42+S.v[k]*5)*Math.abs(m))*dt})};
 // feet: weight on a dock at x,z, 1 while standing still
 const press=(f,dt)=>{let sum=0;cells(f.x,f.z,.9,(k,x,z)=>{if(S.kind[k]===2)sum+=Math.exp(-((x-f.x)**2+(z-f.z)**2)*4)});if(sum>0)cells(f.x,f.z,.9,(k,x,z)=>{if(S.kind[k]===2)S.w[k]-=WEIGHT*60*f.load*Math.exp(-((x-f.x)**2+(z-f.z)**2)*4)/sum*dt*10})};
 // a hand, a kick or a jump: gives the water a push of a metres a second within r metres, up around the rim and down in the middle
 // or the other way about, so that no water is made or lost
 S.poke=(x,z,r,a)=>{if(!S.ready)return;const R=Math.max(r,CELL*1.05);let up=0,L=[];cells(x,z,R*2.4,(k,X,Z)=>{if(S.kind[k]!==1)return;const q=((X-x)**2+(Z-z)**2)/(R*R),m=(1-q)*Math.exp(-q);L.push([k,m]);up+=m});for(const[k,m]of L)S.v[k]+=a*(m-up/L.length)};
 S.step=(dt,o={})=>{
  if(!S.ready)return;const{h,v,d,w,kind}=S,k2=SPEED*SPEED/(CELL*CELL),loss=Math.exp(-.34*dt);S.t+=dt;
  if(o.boat)hull(o.boat,dt);if(o.body)hull(o.body,dt);if(o.feet)press(o.feet,dt);let most=0;
  // Swell from the river, a few millimetres, too long to see on the water but enough to keep a dock from ever being quite still
  const sw=S.t*1.25;
  for(let i=0;i<WET.length;i++){const k=WET[i];v[k]=(v[k]+(h[W[k]]+h[E[k]]+h[U[k]]+h[D[k]]-4*h[k])*k2*dt-LEVEL*h[k]*dt)*(loss-Math.min(.9,hold[k]*dt))}
  for(const k of DOCK){const e=d[k],swell=.004*Math.sin(sw+X(k%N)*.21+Z(k/N|0)*.16);let lap=0;if(kind[k-1]===2)lap+=d[k-1]-e;if(kind[k+1]===2)lap+=d[k+1]-e;if(kind[k-N]===2)lap+=d[k-N]-e;if(kind[k+N]===2)lap+=d[k+N]-e;
   w[k]+=((h[k]+swell-e)*FLOAT+lap*STIFF/(CELL*CELL)-w[k]*DRAG)*dt;v[k]+=(w[k]-v[k])*PUSH*Math.min(1,dt*22)}
  const calm=1-.12*dt;for(let i=0;i<WET.length;i++){const k=WET[i],a=h[k]=(h[k]+v[k]*dt)*calm;if(a>most)most=a;else if(-a>most)most=-a}for(const k of DOCK)d[k]+=w[k]*dt;
  S.busy=most};
 // the water or the dock at a point, read smoothly between cells
 const at=(a,x,z,only)=>{const p=(x-S.x)/CELL-.5,q=(z-S.z)/CELL-.5,i=Math.floor(p),j=Math.floor(q);if(!S.ready||i<0||j<0||i>N-2||j>N-2)return 0;const f=p-i,g=q-j;let s=0,t=0;for(const[k,u]of[[j*N+i,(1-f)*(1-g)],[j*N+i+1,f*(1-g)],[j*N+N+i,(1-f)*g],[j*N+N+i+1,f*g]])if(!only||S.kind[k]===only){s+=a[k]*u;t+=u}return t>0?s/(only?t:1):0};
 S.water=(x,z)=>at(S.h,x,z);S.deck=(x,z)=>at(S.d,x,z,2);
 // For the picture: slope across, slope along, water height, dock height. A dock's edge is carried a little past its last cell
 S.pack=o=>{const{h,d}=S,g=1/(2*CELL);if(S.fresh!==S.x+S.z*7919){S.fresh=S.x+S.z*7919;o.fill(0)}for(let i=0;i<WET.length;i++){const k=WET[i],m=k*4;o[m]=(h[E[k]]-h[W[k]])*g;o[m+1]=(h[D[k]]-h[U[k]])*g;o[m+2]=h[k]}
  for(const k of DOCK)o[k*4+3]=d[k];for(const[k,L]of EDGE){let s=0;for(const q of L)s+=d[q[0]]*q[1];o[k*4+3]=s}return o};
 return S}
