// A person in deep water: how he floats, how he moves, and where his hands, feet and spine are.
// Metres and seconds. y is the height of his feet if he were standing up straight. The pose is given in his own space:
// x is his left, y up from his feet, z ahead of him.
export const TALL=1.75, FLOAT=1.43, STAND=1.3;          // height that displaces water, how deep his feet hang when he floats, and where he can stand
const TAU=Math.PI*2, clamp=(x,a,b)=>Math.min(b,Math.max(a,x)), sm=x=>{x=clamp(x,0,1);return x*x*(3-2*x)}, damp=(r,dt)=>1-Math.exp(-r*dt), mix=(a,b,t)=>a+(b-a)*t;

export const makeSwim=()=>({vx:0,vz:0,vy:0,w:0,prone:0,ph:0,tread:0,deep:false,air:0,roll:0,power:0,pokes:[],drops:[],hit:0});

// Up and down: his weight, the lift of the water he displaces, and the drag of moving through it. level: the water here, waves and all.
// bed: the bottom. Returns his new height
export function float(s,dt,y,level,bed){
 const n=Math.max(1,Math.ceil(dt/.012)),h=dt/n,was=y;
 for(let i=0;i<n;i++){const sub=clamp((level-y)/TALL,0,1);
  // his lungs carry him: he displaces a little more than he weighs, so with his head out he is in balance
  let a=-9.81+9.81*TALL/FLOAT*sub;a-=s.vy*(2.1*sub+1.6*Math.abs(s.vy)*sub);s.vy+=a*h;y+=s.vy*h;if(y<bed){y=bed;if(s.vy<0)s.vy=0}}
 const wasOut=was>level-.05,isIn=y<level-.05;if(wasOut&&isIn&&s.vy<-1.2)s.hit=-s.vy;
 return y}

// Along the water. want: where the keys point, as a velocity. deep water carries him on for a while when he stops
export function glide(s,dt,wx,wz,depth){
 const k=sm(depth/STAND),go=Math.hypot(wx,wz)>.01,r=s.deep?(go?1.9:.85):mix(9,3.2,k);
 s.vx+=(wx-s.vx)*damp(r,dt);s.vz+=(wz-s.vz)*damp(r,dt);if(!go&&Math.hypot(s.vx,s.vz)<.03)s.vx=s.vz=0;return Math.hypot(s.vx,s.vz)}

// How much of his land speed is left: none lost at the ankles, half of it at the chest. Swimming is about half again
export const pace=(sp,depth,deep)=>deep?Math.min(4.2,.35+.44*sp):sp*(1-.52*sm(depth/STAND));

// One frame of the body. speed: how fast he really goes. Fills s.pose, and lists what his hands and feet do to the water
export function body(s,dt,speed,deep){
 s.w+=((deep?1:0)-s.w)*damp(deep?5.5:4.2,dt);if(s.w<.004&&!deep)s.w=0;
 s.prone+=(sm((speed-.28)/.6)-s.prone)*damp(2.6,dt);
 const was=s.ph;s.ph=(s.ph+dt*(.42+.20*Math.min(speed,3.6))*s.prone)%1;s.tread=(s.tread+dt*.92*(1-.7*s.prone))%1;
 const P=s.prone,calm=1-P,t=s.tread*TAU,c=s.ph*TAU;
 const lean=mix(.16+.05*Math.sin(t*2),1.30,P);                         // from upright to flat on the water
 const roll=P*.42*Math.sin(c-.5);s.roll=roll;
 const o=s.pose={lean,roll,hipY:mix(.93,1.31,P)+.012*calm*Math.sin(t*2),hipZ:mix(-.04,-.34,P),head:mix(-.10,-1.0,P),turn:-roll*.75,hands:{},feet:{},pole:null};
 for(const[k,x,off]of[['L',1,0],['R',-1,.5]]){
  const h=arm((s.ph+off)%1),a=t+off*TAU,w=[x*(.37+.13*Math.sin(a*1)),-.30+.05*Math.cos(2*a),.30+.07*Math.cos(a)];
  o.hands[k]=[mix(w[0],h[0]*x,P),mix(w[1],h[1],P),mix(w[2],h[2],P)];
  const f=c*3+off*TAU,e=[x*(.15+.11*Math.cos(a)),-.70+.07*Math.sin(a),.12+.17*Math.sin(a)],q=[x*.085,-.83+.02*Math.cos(f),.02+.135*Math.sin(f)];
  o.feet[k]={at:[mix(e[0],q[0],P),mix(e[1],q[1],P),mix(e[2],q[2],P)],pitch:mix(.45+.3*Math.sin(a),1.12+.22*Math.sin(f+.7),P)};
  // a hand going in, and the kick, push the water about
  const crossed=v=>{const a0=(was+off)%1,b0=(s.ph+off)%1;return a0<=v&&b0>v||b0<a0&&(v>=a0||v<b0)};
  if(deep&&P>.5&&crossed(.97)){s.pokes.push([x*.16,.78,.5,-.34*P]);s.drops.push([x*.16,.80,5,.8])}
  if(deep&&P>.5&&crossed(.55))s.pokes.push([x*.24,-.35,.45,.16*P]);}
 if(deep){const kick=Math.sin(c*3)*Math.sin(was*TAU*3)<0;if(P>.5&&kick){s.pokes.push([.1*Math.sin(c*7),-1.12,.45,.2*P]);if(Math.cos(c*3)>0)s.drops.push([.1*Math.sin(c*7),-1.15,3,.55])}
  if(calm>.4&&Math.sin(t)*Math.sin((s.tread-dt*.92*(1-.7*P))*TAU)<0)s.pokes.push([.3*Math.sign(Math.cos(t)),.25,.55,-.11*calm])}
 return o}
// The front crawl, from the shoulder: in ahead, down and back under the chest, out at the hip, and over the water with a high elbow
const KEY=[[0,.09,.57,.02],[.16,.11,.47,.17],[.34,.07,.12,.38],[.46,.10,-.18,.32],[.56,.19,-.44,.10],[.68,.34,-.24,-.13],[.82,.31,.14,-.24],[.93,.17,.46,-.13],[1,.09,.57,.02]];
export function arm(u){let i=1;while(i<KEY.length-1&&KEY[i][0]<u)i++;const n=KEY.length-1,a=KEY[i-1],b=KEY[i],p=KEY[i>1?i-2:n-1],q=KEY[i<n?i+1:1],t=(u-a[0])/(b[0]-a[0]),r=[];
 for(let j=1;j<4;j++){const m0=(b[j]-p[j])*.5,m1=(q[j]-a[j])*.5,t2=t*t,t3=t2*t;r.push((2*t3-3*t2+1)*a[j]+(t3-2*t2+t)*m0+(-2*t3+3*t2)*b[j]+(t3-t2)*m1)}return r}
