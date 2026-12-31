// Entry distance into a posed approximate volume. Never accept an entry behind cover.
export function bodyEntry(o,d,limit,x,y,z,scale=1,moving=false){
 const dx=o.x-x,dz=o.z-z;
 if(Math.abs(dx)>limit+.5||Math.abs(dz)>limit+.5)return null;
 let best=limit;
 function ellipsoid(h,w,r){
  const dy=o.y-y-h*scale,ratio=w*w/(r*r),a=d.x*d.x+d.z*d.z+ratio*d.y*d.y;
  const b=dx*d.x+dz*d.z+ratio*dy*d.y,c=dx*dx+dz*dz+ratio*dy*dy-(w*scale)**2;
  const disc=b*b-a*c;
  if(disc<0)return;
  const t=(-b-Math.sqrt(disc))/a;
  if(t>.04&&t<best)best=t;
 }
 ellipsoid(1.64,.153,.19);
 ellipsoid(1.18,moving?.325:.29,.51);
 ellipsoid(.49,moving?.29:.225,.53);
 return best<limit?best:null;
}
export function withinMap([west,east,north,south],x,z){
 return x>=west&&x<=east&&z>=north&&z<=south;
}
