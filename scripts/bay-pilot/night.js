// The plaza after sunset, worked out once on the processor and kept in the same small light box the daytime bounce uses, so drawing it costs
// nothing extra: street lamps, the fish house's two glass walls, the glow in the west and what is left of the sky. The building blocks lamps.
// Each cell keeps how much light arrives and which way most of it comes from.
const HOUSE=[957.5,1000.5,-704,-686,12.4],GLASS=[[-686.1,1,1.35],[-703.9,-1,.7]],clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),smooth=t=>(t=clamp(t,0,1),t*t*(3-2*t));
// does the straight line from p to q pass through the building?
export const blocked=(px,py,pz,qx,qy,qz)=>{let a=0,b=1;for(const[p,q,l,h]of[[px,qx,HOUSE[0],HOUSE[1]],[pz,qz,HOUSE[2],HOUSE[3]],[py,qy,-9,HOUSE[4]]]){const d=q-p;if(Math.abs(d)<1e-6){if(p<=l||p>=h)return false;continue}let s=(l-p)/d,t=(h-p)/d;if(s>t)[s,t]=[t,s];a=Math.max(a,s);b=Math.min(b,t);if(a>=b)return false}return b-a>1e-3};
export function bakeNight({A,B,box,lamps,bounce,glow}){
 const{NX,NY,NZ,x0,y0,z0,sy,max}=box,a=new Uint8Array(A.length),b=new Uint8Array(B.length),gl=Math.hypot(glow[0],.16,glow[2]),gd=[glow[0]/gl,.16/gl,glow[2]/gl];
 for(let k=0;k<NY;k++)for(let j=0;j<NZ;j++)for(let i=0;i<NX;i++){const o=((k*NZ+j)*NX+i)*4,x=x0+i+.5,y=y0+sy*k,z=z0+j+.5,E=[0,0,0],D=[0,0,0];let W=0;
  // c: color. e: light on a surface that faces it. w: 0 one direction, 1 from everywhere on that side
  const add=(r,g,bl,e,dx,dy,dz,w)=>{const m=e*(.25+.25*w),t=m*2*(1-.55*w);E[0]+=r*m;E[1]+=g*m;E[2]+=bl*m;const l=.3*r+.55*g+.15*bl;W+=l*m;D[0]+=l*t*dx;D[1]+=l*t*dy;D[2]+=l*t*dz};
  const day=[0,1,2].map(n=>(A[o+n]/255)**2*max),open=clamp((day[0]*bounce[0]+day[1]*bounce[1]+day[2]*bounce[2])/3/.42,.1,1);
  {const m=(day[0]*bounce[0]*.3+day[1]*bounce[1]*.55+day[2]*bounce[2]*.15);for(let n=0;n<3;n++){E[n]+=day[n]*bounce[n];D[n]+=m*(B[o+n]/255*4-2)}W+=m}
  add(.34,.31,.50,.385*(.25+.75*open),0,1,0,1);add(.80,.36,.24,.42*(.35+.65*open),...gd,.8);
  for(const[lx,ly,lz]of lamps){const dx=lx-x,dy=ly-y,dz=lz-z,d2=dx*dx+dy*dy+dz*dz;if(d2>420||blocked(x,y,z,lx,ly,lz))continue;const d=Math.sqrt(d2)||1;add(1,.60,.28,31*smooth((dy/d+.35)/.6)*(1-smooth((d2-250)/170))/(d2+2.2),dx/d,dy/d,dz/d,.1)}
  for(const[zw,s,f]of GLASS){const off=(z-zw)*s;if(off<.02||off>24)continue;const dx=clamp(x,958.6,999.4)-x,dy=clamp(y+1,6.2,10.6)-y,dz=zw-z,d2=dx*dx+dy*dy+dz*dz,d=Math.sqrt(d2)||1;add(1,.80,.56,f*smooth(off/.9)*(1-smooth((off-12)/12))*15/(d2+14),dx/d,dy/d,dz/d,.45)}
  for(let n=0;n<3;n++){a[o+n]=Math.round(255*Math.sqrt(clamp(E[n]/max,0,1)));b[o+n]=Math.round(255*clamp((D[n]/(W||1)+2)/4,0,1))}a[o+3]=b[o+3]=255}
 return[a,b]}
