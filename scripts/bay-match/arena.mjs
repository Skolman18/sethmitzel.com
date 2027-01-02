// The barge: a flat steel deck on the open water with containers and crates on it. It is the same from both ends, so neither team has
// the better side. Metres, seen from the middle of the deck: x along it, z across it, y up from the deck.
export const AT=[152,-228], DECK=1.6, HALF=[32,20], BODY=.3, EYE=1.62;
const half=[
 // x, z, size along x, size along z, height, what it is, color
 [-12,-9,12.2,2.44,5.2,'box','#2f5f8f'],[-11,8,2.44,6.1,2.6,'box','#b5482f'],[-25.5,0,2.44,6.1,2.6,'box','#3d6b4f'],[0,-14.6,6.1,2.44,2.6,'box','#c99a2e'],
 [-6,3.6,3,.6,1.05,'wall'],[-18,1.5,.6,4,1.05,'wall'],[-5.5,-4.5,3,.6,1.05,'wall'],[-20,12.5,1.3,1.3,1.3,'crate'],[-20,-11,1.3,2.7,1.3,'crate'],[-4.4,-13.6,1.3,1.3,1.3,'crate'],[-15.2,12,1.3,2.7,1.3,'crate'],
 [0,-4,1.3,1.3,1.3,'crate']];
export const BOXES=[[0,0,2.44,6.1,2.6,'box','#8c8f94'],...half.flatMap(([x,z,...r])=>[[x,z,...r],[-x,-z,...r]])].map(([x,z,w,d,h,kind,color])=>({x,z,w,d,h,kind,color,x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2}));
// can nobody stand at x,z with his feet at y. Without y: is there something at head height
export function solid(x,z,y){if(Math.abs(x)>HALF[0]-.45||Math.abs(z)>HALF[1]-.45)return true;for(const b of BOXES)if(x>b.x0-BODY&&x<b.x1+BODY&&z>b.z0-BODY&&z<b.z1+BODY&&(y==null?b.h>1.5:y<b.h-.05))return true;return false}
// nothing between two points
export function clear(a,b){const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]];for(const q of BOXES){let t0=0,t1=1;const lo=[q.x0,0,q.z0],hi=[q.x1,q.h,q.z1];let hit=true;for(let i=0;i<3&&hit;i++){if(Math.abs(d[i])<1e-9){if(a[i]<lo[i]||a[i]>hi[i])hit=false;continue}let u=(lo[i]-a[i])/d[i],v=(hi[i]-a[i])/d[i];if(u>v)[u,v]=[v,u];t0=Math.max(t0,u);t1=Math.min(t1,v);if(t0>t1)hit=false}if(hit)return false}return true}
// where people come in: along both ends and in the quiet corners
export const STARTS=[...[-15,-9,9,15].flatMap(z=>[[-29.5,z],[29.5,-z]]),[-29.5,-4],[29.5,4],[-29.5,4],[29.5,-4],[-22,17.5],[22,-17.5],[-22,-17.5],[22,17.5],[-6,18],[6,-18]];
// a net of spots two metres apart, for the computer players to find their way
const S=2,key=(i,j)=>i*100+j,NET=new Map();
for(let i=-15;i<=15;i++)for(let j=-9;j<=9;j++){const x=i*S,z=j*S;if(![[0,0],[.3,0],[-.3,0],[0,.3],[0,-.3]].every(([a,b])=>!solid(x+a,z+b,0)))continue;NET.set(key(i,j),{i,j,x,z,to:[]})}
const free=(a,b)=>{for(let t=0;t<=1;t+=.1){const x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t;if(solid(x+.15,z,0)||solid(x-.15,z,0)||solid(x,z+.15,0)||solid(x,z-.15,0))return false}return true};
for(const n of NET.values())for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){const m=NET.get(key(n.i+a,n.j+b));if(m&&free(n,m))n.to.push([m,Math.hypot(a,b)*S])}
export const SPOTS=[...NET.values()].filter(n=>n.to.length);
export const nearest=(x,z)=>{let b=null,d=1e9;for(const n of SPOTS){const q=(n.x-x)**2+(n.z-z)**2;if(q<d){d=q;b=n}}return b};
export function way(x,z,X,Z){const a=nearest(x,z),b=nearest(X,Z),open=new Map([[a,0]]),cost=new Map([[a,0]]),from=new Map(),shut=new Set();while(open.size){let n=null,f=1e9;for(const[q,v]of open)if(v<f){f=v;n=q}if(n===b){const p=[];for(let q=b;q;q=from.get(q))p.push([q.x,q.z]);return p.reverse()}open.delete(n);shut.add(n);for(const[m,c]of n.to){if(shut.has(m))continue;const g=cost.get(n)+c;if(g<(cost.get(m)??1e9)){cost.set(m,g);from.set(m,n);open.set(m,g+Math.hypot(m.x-b.x,m.z-b.z))}}}return[]}
