// The railings along the ramps to the docks and along the footbridge. On the deck they keep you between them: you lean on a rail and slide
// along it. From the rocks beside a ramp they keep you out. The open ends are free. Metres.
export const BODY=.24, OPEN=.3, HIGH=1.6;   // room his shoulders need, how much of each end has no rail, and a rail holds even at the top of a jump
// one ramp: middle of its frame x,z. side and along are unit directions in x,z. m: middle line, w: half the width, v0..v1: its length, h(v): height of the deck
export const ramp=(x,z,side,along,m,w,v0,v1,h)=>({x,z,side,along,m,w,v0,v1,h});
export function makeRails(list){const C=24,cells=new Map();
 for(const r of list)for(let v=r.v0;;v=Math.min(r.v1,v+6)){const X=r.x+r.side[0]*r.m+r.along[0]*v,Z=r.z+r.side[1]*r.m+r.along[1]*v;for(const i of[-1,0,1])for(const j of[-1,0,1]){const k=(Math.floor(X/C)+i)+','+(Math.floor(Z/C)+j);cells.has(k)||cells.set(k,new Set());cells.get(k).add(r)}if(v>=r.v1)break}
 // from x0,z0 to x,z with his feet at y. Null when no rail is in the way, otherwise where he ends up instead
 return(x0,z0,x,z,y)=>{const L=cells.get(Math.floor(x/C)+','+Math.floor(z/C));if(!L)return null;
  for(const r of L){const dx=x-r.x,dz=z-r.z,v=dx*r.along[0]+dz*r.along[1];if(v<r.v0+OPEN||v>r.v1-OPEN)continue;const u=dx*r.side[0]+dz*r.side[1]-r.m,u0=(x0-r.x)*r.side[0]+(z0-r.z)*r.side[1]-r.m,d=r.h(v);let to=u;
   if(Math.abs(u0)<r.w){if(y<d-.6||y>d+HIGH)continue;const most=Math.max(r.w-BODY,Math.abs(u0)-.03);if(Math.abs(u)<=most)continue;to=Math.sign(u)*most}
   else{if(Math.abs(u)>=r.w+BODY||d-y>1.9||y-d>1)continue;to=Math.sign(u0)*Math.max(r.w+BODY,0)}
   return[x+r.side[0]*(to-u),z+r.side[1]*(to-u)]}
  return null}}
