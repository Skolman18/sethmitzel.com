// Where you can stand in the corner twin home, what is solid and where the camera may go. No drawing here, so it can be tested.
// u across the house from the shared wall, v from the garage doors to the back, h up from the garage floor, all in feet.
import PLAN from './plan.js';
import ROOM from './room.js';
// Seen from behind a shoulder a room feels a good deal smaller than it is, so the whole house is drawn a quarter larger. Furniture was made smaller to match
// (blender/rooms.py), which leaves more floor. SIZE is the one number to change. F is a foot as it is drawn in the house itself
export const SIZE=1.25,F=.3048,X0=879.5,Z0=-2079,Y0=5.22,F1=.5,C1=9.5,F2=10.6,C2=18.6,RISE=(F2-F1)/13;
export const HOME={x:X0,z:Z0,y:Y0};
export const spot=['Corner twin home',X0-9.5,Z0+10.3,X0+1,Z0+7.6];
// the yard past the house is squeezed back, so the fence still ends where the lot does
const KU=36,KV=64,eu=(53.2-KU*SIZE)/(53.2-KU),ev=(118-KV*SIZE)/(118-KV),back=(q,k,e)=>q<=k*SIZE?q/SIZE:k+(q-k*SIZE)/e;
export const yard=(u,v)=>[u<=KU?u:(KU*SIZE+(u-KU)*eu)/SIZE,v<=KV?v:(KV*SIZE+(v-KV)*ev)/SIZE];
const ft=(x,z)=>[back((z-Z0)/F,KU,eu),back((x-X0)/F,KV,ev)],up=y=>(y-Y0)/F/SIZE;
export const at=(u,v)=>{const q=yard(u,v);return[X0+q[1]*F*SIZE,Z0+q[0]*F*SIZE]},stair=u=>F1+(17.5-u)*RISE;
// --- what is solid, in a coarse grid
const CELL=new Map(),key=(a,b)=>a*64+b,put=(s,l,r,b,t)=>{for(let i=Math.floor(l/6);i<=Math.floor(r/6);i++)for(let j=Math.floor(b/6);j<=Math.floor(t/6);j++){const k=key(i,j);CELL.has(k)||CELL.set(k,[]);CELL.get(k).push(s)}};
const block=(a,b,c,d,e,f)=>{const s=[a,b,c,d,e,f];put(s,a-.6,b+.6,c-.6,d+.6)};
for(const s of PLAN.solid){const q=s.map(q=>q/F);if(q[0]>31||q[2]>52.5||q[3]<-3)block(...q)} // what stands in the yard
for(const[a,b,c,d]of PLAN.fence){const[p,q,r,s]=[a,b,c,d].map(v=>v/F),n=Math.ceil(Math.hypot(r-p,s-q)/1.2);for(let i=0;i<=n;i++){const u=p+(r-p)*i/n,v=q+(s-q)*i/n;block(u-.35,u+.35,v-.35,v+.35,-1,6)}}
block(-30.9,-.3,-2.4,51.2,-1,28); // the neighbor's half
// the two cars in the garage: kind, paint, where the middle is, length
export const CARS=[['honda','#f0f0ec',18.3,7.6,4.9],['cross','#15161a',6.3,7.9,4.7]];
const near=(u,v)=>u>-34&&u<56&&v>-14&&v<121,hit=(u,v,lo,hi,r)=>{const L=CELL.get(key(Math.floor(u/6),Math.floor(v/6)));if(L)for(const s of L)if(u>s[0]-r&&u<s[1]+r&&v>s[2]-r&&v<s[3]+r&&hi>s[4]&&lo<s[5])return true;return false};
// --- the house itself, measured: room.js says where a body fits
const bits=s=>{const b=atob(s),o=new Uint8Array(b.length);for(let i=0;i<b.length;i++)o[i]=b.charCodeAt(i);return o},MAP=ROOM.m.map(bits),full=(k,u,v)=>{const i=Math.floor((u-ROOM.o[0])/ROOM.q),j=Math.floor((v-ROOM.o[1])/ROOM.q);if(i<0||j<0||i>=ROOM.n[0]||j>=ROOM.n[1])return false;const n=i*ROOM.n[1]+j;return!!(MAP[k][n>>3]>>(n&7)&1)};
const steps=(u,v,h)=>u>4.5&&u<17.6&&v>24.3&&v<28.1&&!(u<8.9&&h<2.5);
// the doors, all shut until somebody opens them. How far open each is (0 to 1) is set by home.js. u0,u1,v0,v1: the opening
export const OPEN={front:0,side:0,patio:0,pantry:0,gate0:0,gate1:0};
export const DOORS={front:[25.6,28.75,16.1,16.1],side:[24.3,24.3,1.05,4.05],patio:[6,11.5,51,51],pantry:[13.75,16.45,35.2,35.2],gate0:[1.55,10.55,.12,.12],gate1:[13.7,22.7,-1.88,-1.88]};
const gate=n=>n[0]==='g',NAMES=Object.keys(DOORS);
// in the way of a shut door (r: how near), and under a garage door that is up
export const inDoor=(n,u,v,r)=>{const[a,b,c,d]=DOORS[n];return u>a-r&&u<b+r&&v>c-r&&v<d+r};
const shutAt=(u,v,r)=>NAMES.some(n=>!gate(n)&&OPEN[n]<.6&&inDoor(n,u,v,r)),under=(u,v,m,k)=>NAMES.some(n=>gate(n)&&OPEN[n]>k&&u>DOORS[n][0]+m&&u<DOORS[n][1]-m&&Math.abs(v-DOORS[n][2])<1.7);
export const feet=(x,z)=>ft(x,z);
export function solid(x,z,y=Y0){const[u,v]=ft(x,z);if(!near(u,v))return;const h=up(y);if(h<5&&under(u,v,.7,.9))return undefined;if(h<5&&shutAt(u,v,.6))return true;if(h<16&&full(steps(u,v,h)?1:h>F2-3.4?2:0,u,v))return true;return hit(u,v,h+1.1,h+5,.6)||undefined}
const indoors=(u,v)=>u>.2&&u<30.1&&v>15.9&&v<51,garage=(u,v)=>u>.2&&u<24.3&&v>(u<12.15?0:-2)&&v<24.2;
export function floor(x,z,y=Y0){const[u,v]=ft(x,z);if(!near(u,v))return;const h=up(y),at=q=>Y0+q*F*SIZE;
 if(h>F2-3.4&&u>0&&u<30.3&&v>7.9&&v<51.1&&(v>15.9||u<15.1)){if(!(u>4.5&&u<17.7&&v>24.3&&v<28.1))return at(F2)}
 if(u>4.5&&u<17.6&&v>24.3&&v<28.1&&!(u<8.9&&h<2.5))return at(Math.min(F2,stair(u)));
 if(indoors(u,v)&&(v>24.1||u>24.2))return at(F1);
 if(u>5&&u<8.4&&v>22.8&&v<=24.2)return at(.27);
 if(garage(u,v))return at(0);
 if(u>=24.2&&u<30.7&&v>-8.5&&v<=16.1&&u<27.4+(v+8.4)*.94)return at(.14);
 if(u>0&&u<12&&v>=51&&v<63.1)return at(.12)}
export const inside=(x,z)=>{const[u,v]=ft(x,z);return near(u,v)&&(indoors(u,v)||garage(u,v))};
// may the camera be here. The grid comes with the house (space.py): every wall, ceiling and piece of furniture, with room for the lens round it
let LENS=null;export const lens=(b,...n)=>{LENS={b,n}};
// the doors that open by themselves: how far open, set by home.js. A shut one keeps the camera on its side
const DOORWAY=[['front',25.5,28.9,15.7,16.5],['side',23.9,24.7,.9,4.1],['patio',5.9,11.6,50.4,51.3],['pantry',13.6,16.6,34.9,35.5]];
export function camera(x,z,y){const[u,v]=ft(x,z);if(!near(u,v))return;const h=up(y);
 if(hit(u,v,h-.1,h+.1,.28))return false;
 if(h<9)for(const[n,a,b,c,d]of DOORWAY)if(OPEN[n]<.55&&u>a&&u<b&&v>c&&v<d)return false;
 if(h<7.5&&under(u,v,.3,.9))return true;
 if(LENS){const i=Math.floor((u-ROOM.o[0])/ROOM.q),j=Math.floor((v-ROOM.o[1])/ROOM.q),k=Math.floor((h+.5)/ROOM.q),[a,b,c]=LENS.n;if(i>=0&&j>=0&&k>=0&&i<a&&j<b&&k<c){const n=(i*b+j)*c+k;if(LENS.b[n>>3]>>(n&7)&1)return false}}
 return true}
