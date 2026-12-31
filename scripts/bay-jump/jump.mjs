// Jumping: the arc, and what the body does on the way. Metres and seconds.
export const G=11.2, UP=4.95, STEP=.36;                // pull, take-off speed (1.09 m), and how far above his feet an edge may be and still take his foot
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)), damp=(r,dt)=>1-Math.exp(-r*dt), mix=(a,b,t)=>a+(b-a)*t;
export const makeLeap=()=>({w:0,prone:0,tuck:0,give:0,low:0,pose:null});

// one step of flight. air: {vx,vz,vy}. want: where the keys point, as a velocity. He can bend his path a little, not turn it round
export function flight(air,dt,wx,wz){const k=damp(2.2,dt),y=air.vy*dt-.5*G*dt*dt;air.vx+=(wx-air.vx)*k;air.vz+=(wz-air.vz)*k;air.vy-=G*dt;return y}

// up: in the air. vy: how fast he rises. Fills s.pose for the actor. give: how hard he just landed, 0 to 1, set by land()
export const land=(s,vy)=>{s.give=clamp((-vy-1)/6,.12,1)};
export function limbs(s,dt,up,vy){
 s.give=Math.max(0,s.give-dt*3.1);const hold=up?1:s.give>0?1:0;s.w+=(hold-s.w)*damp(up?20:hold?26:12,dt);if(s.w<.004&&!hold)s.w=0;
 const t=up?clamp(.55+vy*.11,.12,1):0;s.tuck+=(t-s.tuck)*damp(13,dt);
 s.low+=((up?0:Math.sin(Math.min(1,s.give*1.25)*Math.PI*.5))-s.low)*damp(up?16:22,dt);const k=s.tuck,b=s.low,hip=.935-.20*b,o=s.pose={lean:.06+.10*k+.30*b,roll:0,hipY:hip,hipZ:-.02-.10*b,head:-.05-.10*b,turn:0,hands:{},feet:{}};
 for(const[n,x]of[['L',1],['R',-1]]){const lead=n==='L'?1:0;
  o.hands[n]=[x*(.24+.12*k),mix(-.42,-.12,k)-.02*b,mix(.10,.30,k)+.12*b];
  // knees come up on the way up, legs reach for the ground on the way down, and fold a little under him as he lands
  const y=up?mix(-.845,-.60-.05*lead,k):-(hip-.095),z=up?mix(.02,.10+.16*lead,k):.05+.10*b;o.feet[n]={at:[x*.09,y,z],pitch:up?mix(.10,.55-.25*lead,k)-o.lean:-o.lean}}
 return o}
