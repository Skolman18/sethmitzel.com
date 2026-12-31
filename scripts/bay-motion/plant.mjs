// Keeps a foot exactly where it landed until it lifts again.
// Body space: x is his left, y is up from the floor, z is ahead. The body stands in the world at {x,z,yaw} and faces -z.
import {smooth} from './gait.mjs';

export const LAND={L:.525,R:.02}, REACH=.6;       // where in the cycle each heel lands, and how much of the cycle a walking foot is down
const AHEAD=.355, HEEL=-.28, PUSH=.98;                         // foot angle at landing (toes up) and at push off (heel up)
export const toWorld=(b,x,z)=>{const c=Math.cos(b.yaw),s=Math.sin(b.yaw);return[b.x-x*c-z*s,b.z+x*s-z*c]};
export const toBody=(b,X,Z)=>{const c=Math.cos(b.yaw),s=Math.sin(b.yaw),x=X-b.x,z=Z-b.z;return[-x*c+z*s,-x*s-z*c]};
const lerp=(a,b,t)=>a+(b-a)*t;

// foot: {ankle: height of the ankle, toe:[x,y,z] toe joint from the ankle, heel:[y,z] the point of the heel that meets the floor first,
// also from the ankle}
export function makePlant(foot,side,width=.086){
 const land=LAND[side],out=side==='L'?.07:-.07,wide=side==='L'?width:-width,h=foot.ankle,[tx,ty,tz]=foot.toe,[hy,hz]=foot.heel,F={soft:1,lead:0,hold:false,rest:0,down:false,at:null,off:0,seen:null,k:0,pitch:0,toe:0,yaw:out,u:0};
 // a point of the foot, from the ankle, once the foot is tipped by a and turned by yaw
 const arm=(x,y,z,a,yaw=0)=>{const Y=y*Math.cos(a)-z*Math.sin(a),Z=y*Math.sin(a)+z*Math.cos(a),c=Math.cos(yaw),s=Math.sin(yaw);return[x*c+Z*s,Y,-x*s+Z*c]};
 // the angle at which the heel and the ball both rest on the floor
 let flat=0;for(let i=0;i<12;i++)flat+=(arm(tx,ty,tz,flat)[1]-arm(0,hy,hz,flat)[1]-(ty+h))/(tz-hz);
 // soft: how much of the roll there is. All of it at a walk, a little when he only shifts his feet on the spot
 const tip=u=>u<.17?lerp(HEEL*F.soft,flat,smooth(u/.17)):u<.5?flat:flat+(PUSH*F.soft-flat)*((u-.5)/.5)**1.45;
 // where the ankle has to be for a foot standing on its spot
 const stand=(u,body)=>{const a=tip(u),yaw=F.at.yaw-body.yaw,[x,z]=toBody(body,F.at.x,F.at.z),g=arm(0,hy,hz,a,yaw);
  if(u<.5)return[x-g[0],-g[1],z-g[2]];
  // the heel comes up around the toe joint, and the toes stay down
  const q=arm(0,hy,hz,flat,yaw),j=arm(tx,ty,tz,flat,yaw),t=arm(tx,ty,tz,a,yaw);return[x-q[0]+j[0]-t[0],h+ty-t[1],z-q[2]+j[2]-t[2]]};
 // where this foot belongs when he stands
 const own=(body,yaw)=>{const g=arm(0,hy,hz,flat,out);return toWorld(body,wide+g[0],g[2])};
 // set down at once, as after a jump to another place
 F.put=body=>{const w=own(body);F.at={x:w[0],z:w[1],yaw:body.yaw+out};F.down=true;F.k=1;F.rest=1;F.start=null;F.from=out};
 F.lift=()=>{F.down=false;F.start=null;F.from=out;F.rest=0};
 // near enough to where it belongs to stand on
 F.good=body=>{if(!F.down)return false;const[x,z]=toBody(body,F.at.x,F.at.z),g=arm(0,hy,hz,flat,out),q=F.at.yaw-body.yaw-out;return Math.abs(x-wide-g[0])<.075&&Math.abs(z-g[2])<.13&&Math.abs(Math.atan2(Math.sin(q),Math.cos(q)))<.42};
 // ank: where the captured motion puts the ankle. travel: metres covered in one cycle. full: metres a planted walking foot covers
 F.step=(ph,ank,body,travel,full,moving,dt)=>{
  const D=Math.min(REACH,full/travel),p=((ph-land)%1+1)%1;let t;
  F.k+=((moving?1:0)-F.k)*Math.min(1,dt*(moving?14:7));if(F.k<.002&&!moving)F.k=0;
  F.rest+=((F.hold?1:0)-F.rest)*Math.min(1,dt*7);if(F.rest<.002&&!F.hold)F.rest=0;
  if(p<D||F.hold&&F.down){
   // at rest the whole sole settles onto the ground, around the part that already touches it
   const u=lerp(Math.min(1,p/D),p<D*.5?.17:.5,F.rest);
   if(!F.down){ // the heel touches: this spot is his until the toes leave
    const g=arm(0,hy,hz,HEEL*F.soft,out),w=toWorld(body,wide+g[0],travel*(D*AHEAD-p)+g[2]);F.at={x:w[0],z:w[1],yaw:body.yaw+out+F.lead};F.seen=ank[1];F.down=true}
   t=stand(u,body);F.pitch=tip(u);F.toe=Math.min(F.pitch,flat);F.yaw=F.at.yaw-body.yaw;F.u=u;
  }else{
   const w=(p-D)/(1-D);
   if(F.down){F.start=stand(1,body);F.start[2]+=p>D?travel*(p-D):0;F.off=F.start[1]-ank[1];F.from=F.at.yaw-body.yaw;F.down=false}
   const go=1-smooth(w*1.15),end=-arm(0,hy,hz,HEEL*F.soft)[1],hang=F.seen==null?0:(end-F.seen)*smooth(w*2-1);
   F.pitch=w<.62?lerp(PUSH*F.soft,-.12*F.soft,smooth(w/.62)):lerp(-.12*F.soft,HEEL*F.soft,smooth((w-.62)/.38));F.toe=lerp(flat,F.pitch,smooth(w*4));F.yaw=lerp(F.from??out,out+F.lead,smooth(w*2));F.u=1+w;
   // Across the ground: a curve from where the toes left to where the heel comes down next. Its speed at both ends is the speed of the
   // floor passing under him, so the foot leaves the ground, and comes back to it, without any speed over it
   const s=F.start||ank,floor=-travel*(1-D),a=w*w*(3-2*w),b=floor*(w*(1-w)**2-w*w*(1-w));
   t=[lerp(s[0],wide,a),ank[1]+(F.start?F.off:0)*go+hang,lerp(s[2],travel*D*AHEAD,a)+b];
   // clear of the floor at the heel, the ball and the tip of the shoe
   const j=t[1]+arm(tx,ty,tz,F.pitch)[1],ball=-h-ty,low=Math.min(t[1]+arm(0,hy,hz,F.pitch)[1],j+arm(0,ball,0,F.toe)[1],j+arm(0,ball+.012,.066,F.toe)[1]),want=.03*Math.sin(Math.PI*w)**.6;if(low<want)t[1]+=want-low}
  F.target=t;return F};
 return F}
