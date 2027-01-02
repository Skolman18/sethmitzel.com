// Where you can stand in the corner twin home, what is solid and where the camera may go. No drawing here, so it can be tested.
// u across the house from the shared wall, v from the garage doors to the back, h up from the garage floor, all in feet.
import PLAN from './plan.js';
export const F=.3048,X0=879.5,Z0=-2079,Y0=5.22,F1=.5,C1=9.5,F2=10.6,C2=18.6,RISE=(F2-F1)/13;
export const HOME={x:X0,z:Z0,y:Y0};
export const spot=['Corner twin home',X0-9.5,Z0+10.3,X0+1,Z0+7.6];
const ft=(x,z)=>[(z-Z0)/F,(x-X0)/F],stair=u=>F1+(17.5-u)*RISE;
// --- what is solid, in a coarse grid
const CELL=new Map(),key=(a,b)=>a*64+b,put=(s,l,r,b,t)=>{for(let i=Math.floor(l/6);i<=Math.floor(r/6);i++)for(let j=Math.floor(b/6);j<=Math.floor(t/6);j++){const k=key(i,j);CELL.has(k)||CELL.set(k,[]);CELL.get(k).push(s)}};
const block=(a,b,c,d,e,f)=>{const s=[a,b,c,d,e,f];put(s,a-.6,b+.6,c-.6,d+.6)};
for(const s of PLAN.solid)block(...s.map(q=>q/F));
for(const s of[[1.4,10.7,-.2,.4,0,9],[13.5,22.9,-2.2,-1.5,0,9],[4.8,7.5,50.5,51.2,0,8],[4.5,8.9,27.9,28.3,6.9,9.6],[17.5,17.9,27.6,28.3,0,9.5]])block(...s);
for(const[a,b,c,d]of PLAN.fence){const[p,q,r,s]=[a,b,c,d].map(v=>v/F),n=Math.ceil(Math.hypot(r-p,s-q)/1.2);for(let i=0;i<=n;i++){const u=p+(r-p)*i/n,v=q+(s-q)*i/n;block(u-.35,u+.35,v-.35,v+.35,-1,6)}}
block(-30.9,-.3,-2.4,51.2,-1,28); // the neighbor's half
// the two cars in the garage: kind, paint, where the middle is, length
export const CARS=[['honda','#f0f0ec',18.3,7.6,4.9],['cross','#15161a',6.3,7.9,4.7]];
for(const[,,u,v,l]of CARS)block(u-3.2,u+3.2,v-l/F/2,v+l/F/2,0,5.6);
const near=(u,v)=>u>-34&&u<56&&v>-14&&v<121,hit=(u,v,lo,hi,r)=>{const L=CELL.get(key(Math.floor(u/6),Math.floor(v/6)));if(L)for(const s of L)if(u>s[0]-r&&u<s[1]+r&&v>s[2]-r&&v<s[3]+r&&hi>s[4]&&lo<s[5])return true;return false};
export function solid(x,z,y=Y0){const[u,v]=ft(x,z);if(!near(u,v))return;const h=(y-Y0)/F;return hit(u,v,h+1.1,h+5.5,.3)||undefined}
const indoors=(u,v)=>u>.2&&u<30.1&&v>15.9&&v<51,garage=(u,v)=>u>.2&&u<24.3&&v>(u<12.15?0:-2)&&v<24.2;
export function floor(x,z,y=Y0){const[u,v]=ft(x,z);if(!near(u,v))return;const h=(y-Y0)/F,at=q=>Y0+q*F;
 if(h>F2-3.4&&u>0&&u<30.3&&v>7.9&&v<51.1&&(v>15.9||u<15.1)){if(!(u>4.5&&u<17.7&&v>24.3&&v<28.1))return at(F2)}
 if(u>4.5&&u<17.6&&v>24.3&&v<28.1&&!(u<8.9&&h<2.5))return at(Math.min(F2,stair(u)));
 if(indoors(u,v)&&(v>24.1||u>24.2))return at(F1);
 if(u>5&&u<8.4&&v>22.8&&v<=24.2)return at(.27);
 if(garage(u,v))return at(0);
 if(u>=24.2&&u<30.7&&v>-1.5&&v<=16.1&&u<27.6+(v+1.5))return at(.26);
 if(u>0&&u<12&&v>=51&&v<63.1)return at(.12)}
export const inside=(x,z)=>{const[u,v]=ft(x,z);return near(u,v)&&(indoors(u,v)||garage(u,v))};
// may the camera be here, for somebody whose feet are at this height
export function camera(x,z,y,feet){const[u,v]=ft(x,z);if(!near(u,v))return;const h=(y-Y0)/F,f=(feet-Y0)/F;
 if(hit(u,v,h-.1,h+.1,.28))return false;
 if(indoors(u,v)||garage(u,v)||u>0&&u<15.1&&v>7.9&&v<24.2){
  const well=u>4.6&&u<17.5&&v>24.5&&v<27.9;
  if(well)return h>stair(u)+.5&&h<C2-.3;
  if(f>F2-4)return h>F2+.25&&h<C2-.25;
  return h<(garage(u,v)&&v<24?9:C1)-.25&&h>F1+.2&&(indoors(u,v)||garage(u,v))}
 if(u>-31&&u<31.5&&v>-3.3&&v<52&&h>8.2&&h<28&&f<4)return false;
 return true}
