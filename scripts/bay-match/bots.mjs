// Computer players. They walk the deck, look where they go, need a moment to notice you, turn at a human speed and miss a lot.
import {way,SPOTS,clear,EYE,solid} from './arena.mjs';
import {GUN} from './rules.mjs';
const turn=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
export class Bot{
 constructor(p,m){this.p=p;this.m=m;this.fresh()}
 fresh(){const R=this.m.rand;this.path=[];this.foe=null;this.seen=0;this.cool=0;this.burst=0;this.look=0;this.still=0;this.side=R()<.5?-1:1;this.skill=.8+R()*.4;this.p.gun=R()<.72?3:R()<.6?1:2;this.left=GUN[this.p.gun].mag}
 spot(){const p=this.p;let b=null,d=46;for(const q of this.m.foes(p)){const r=Math.hypot(q.x-p.x,q.z-p.z);if(r>=d||this.m.t<q.safe)continue;const off=Math.abs(turn(p.yaw,Math.atan2(-(q.x-p.x),-(q.z-p.z))));if(off>1.15&&r>5&&!(q===this.foe)&&this.m.t-p.hurt>.6)continue;if(clear([p.x,p.y+EYE,p.z],[q.x,q.y+1.3,q.z])){d=r;b=q}}return b}
 step(dt){const{p,m}=this,R=m.rand;this.cool-=dt;if((this.look-=dt)<=0){this.look=.16;const f=this.spot();if(f!==this.foe){this.foe=f;this.seen=0}}
  const f=this.foe&&this.foe.alive?this.foe:null;let go=null,sp=0;
  if(f){this.seen+=dt;const a=Math.atan2(-(f.x-p.x),-(f.z-p.z)),d=Math.hypot(f.x-p.x,f.z-p.z),e=turn(p.yaw,a),k=5.2*this.skill*dt;p.yaw+=Math.abs(e)<k?e:Math.sign(e)*k;p.pitch=Math.atan2(f.y-p.y-.3,d);
   // sidesteps while he shoots
   if((this.still-=dt)<=0){this.still=.5+R()*.9;this.side=[-1,0,1][R()*3|0]}go=[p.x+Math.cos(p.yaw)*this.side+(d>20?-Math.sin(p.yaw):0),p.z-Math.sin(p.yaw)*this.side+(d>20?-Math.cos(p.yaw):0)];sp=this.side||d>20?2.1:0;
   const g=GUN[p.gun];if(this.seen>.42/this.skill&&Math.abs(e)<.12&&this.cool<=0){this.cool=g.gap*(p.gun===1?1.9:p.gun===2?1.5:1.05);if(this.burst--<=0){this.burst=p.gun===3?4+R()*4|0:2;this.cool+=.35+R()*.5}if(--this.left<=0){this.left=g.mag;this.cool=g.load}
    const hit=R()<Math.max(.07,(.46-.010*d)*this.skill*(f.v>3?.62:1)*(p.v>1?.85:1)*(p.gun===2?.75:1)),head=hit&&R()<.1,s=hit?.12:.45+d*.02;
    m.tell(null,{t:'shot',id:p.id,gun:p.gun,to:[f.x+(R()-.5)*2*s,f.y+1.25+(R()-.5)*s,f.z+(R()-.5)*2*s].map(v=>Math.round(v*100)/100)});if(hit)m.harm(p,f,p.gun,head)}}
  else{if(!this.path.length){const F=m.foes(p),q=F.length&&R()<.65?F[R()*F.length|0]:SPOTS[R()*SPOTS.length|0];this.path=way(p.x,p.z,q.x,q.z)}while(this.path.length&&Math.hypot(this.path[0][0]-p.x,this.path[0][1]-p.z)<.5)this.path.shift();if(this.path.length){go=this.path[0];sp=4.1;const a=Math.atan2(-(go[0]-p.x),-(go[1]-p.z)),e=turn(p.yaw,a),k=6*dt;p.yaw+=Math.abs(e)<k?e:Math.sign(e)*k;p.pitch*=.9}}
  const x0=p.x,z0=p.z;if(go&&sp){const dx=go[0]-p.x,dz=go[1]-p.z,l=Math.hypot(dx,dz)||1,x=p.x+dx/l*sp*dt,z=p.z+dz/l*sp*dt;if(!solid(x,z,0)){p.x=x;p.z=z}else if(!solid(x,p.z,0))p.x=x;else if(!solid(p.x,z,0))p.z=z;else{this.path=[];this.side=-this.side}if(Math.hypot(p.x-x0,p.z-z0)<sp*dt*.2&&!f)this.path=[]}
  p.v=Math.hypot(p.x-x0,p.z-z0)/dt}
}
