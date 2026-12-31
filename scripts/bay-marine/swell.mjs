// Small wind waves on open water: heights in metres, one list for the picture and for whatever floats, so a boat sits on the very
// wave you see. Each: direction (radians), length, height either side of level, speed-up of its phase.
export const SWELL=[[.55,11.3,.021,.4],[1.35,7.1,.015,2.1],[-.35,4.6,.0095,4.4],[2.15,3.05,.0055,1.2]];
const K=SWELL.map(([a,l,h,p])=>{const k=2*Math.PI/l;return{x:Math.cos(a)*k,z:Math.sin(a)*k,h,w:Math.sqrt(9.81*k),p}});
export const TOP=SWELL.reduce((s,w)=>s+w[2],0);
// height, slope across, slope along
export const swell=(x,z,t)=>{let h=0,a=0,b=0;for(const q of K){const f=q.x*x+q.z*z-q.w*t+q.p,c=Math.cos(f)*q.h;h+=Math.sin(f)*q.h;a+=c*q.x;b+=c*q.z}return[h,a,b]};
const f=n=>n.toFixed(6);
export const swellGLSL=`vec3 swell(vec2 p,float t){vec3 s=vec3(0.);float f,c;${K.map(q=>`f=${f(q.x)}*p.x+${f(q.z)}*p.y-${f(q.w)}*t+${f(q.p)};c=cos(f)*${f(q.h)};s+=vec3(sin(f)*${f(q.h)},c*${f(q.x)},c*${f(q.z)});`).join('')}return s;}`;
// White water: a hull churns it up at the stern and along both shoulders, and it thins out over a few seconds.
// foam: n x n cells whose corner is at ox,oz. Returns whether any is left
export const FADE=2.6;
export const churn=(foam,n,cell,ox,oz,b,dt)=>{const f=Math.exp(-dt/FADE);let any=false;for(let k=0;k<n*n;k++)if(foam[k]){foam[k]=foam[k]*f;if(foam[k]<.02)foam[k]=0;else any=true}
 const go=b?Math.min(1,Math.max(0,Math.abs(b.v)-1.5)/8):0;if(!go)return any;const s=Math.sin(b.yaw),c=Math.cos(b.yaw),run=Math.abs(b.v)*dt/b.l,r=b.l*(1.3+run)+cell,i0=Math.max(0,Math.floor((b.x-r-ox)/cell)),i1=Math.min(n-1,Math.ceil((b.x+r-ox)/cell)),j0=Math.max(0,Math.floor((b.z-r-oz)/cell)),j1=Math.min(n-1,Math.ceil((b.z+r-oz)/cell)),bump=u=>Math.max(0,1-u*u);
 for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const x=ox+(i+.5)*cell-b.x,z=oz+(j+.5)*cell-b.z,u=Math.abs(x*c-z*s)/b.w,q0=(x*s+z*c)/b.l,q=q0>1?Math.max(1,q0-run):q0; // run: how far it went since the last picture, so a slow computer leaves no gaps
  const stern=bump(u/1.15)*bump((q-1)/.3),along=q>-.45&&q<1.1?bump((u-1-.28*(q+.45))/(.22+.25*(q+.45)))*Math.min(1,(q+.45)*2.5)*.8:0,m=go*Math.max(stern,along);if(m>foam[j*n+i]){foam[j*n+i]=m;any=true}}return any};
// the same foam after the square of cells has moved by di,dj
export const slide=(a,n,di,dj)=>{const b=a.slice();for(let j=0;j<n;j++)for(let i=0;i<n;i++){const p=i+di,q=j+dj;a[j*n+i]=p>=0&&q>=0&&p<n&&q<n?b[q*n+p]:0}};
// How freely the water moves, cell by cell: 0 at land, 1 out in the open. solid: which cells hold it still. reach: metres to full height
export const openWater=(n,cell,solid,near,reach,out)=>{const D=out;for(let k=0;k<n*n;k++)D[k]=solid(k)?0:99;const S=Math.SQRT2;
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){const k=j*n+i;if(i)D[k]=Math.min(D[k],D[k-1]+1);if(j){D[k]=Math.min(D[k],D[k-n]+1);if(i)D[k]=Math.min(D[k],D[k-n-1]+S);if(i<n-1)D[k]=Math.min(D[k],D[k-n+1]+S)}}
 for(let j=n-1;j>=0;j--)for(let i=n-1;i>=0;i--){const k=j*n+i;if(i<n-1)D[k]=Math.min(D[k],D[k+1]+1);if(j<n-1){D[k]=Math.min(D[k],D[k+n]+1);if(i<n-1)D[k]=Math.min(D[k],D[k+n+1]+S);if(i)D[k]=Math.min(D[k],D[k+n-1]+S)}}
 for(let k=0;k<n*n;k++){const u=Math.max(0,Math.min(1,(D[k]*cell-near)/(reach-near)));D[k]=u*u*(3-2*u)}return D};
