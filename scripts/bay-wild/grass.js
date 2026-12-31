// Tall grass in the pasture, drawn only around you: full clumps close by, lighter ones farther out. It parts for nothing and stops nobody.
import * as T from 'three';
import {wild,hash,drift,tri} from './field.js';
const smooth=t=>(t=Math.min(1,Math.max(0,t)),t*t*(3-2*t));
// one clump of prairie grass: green at the root, straw toward the tip, some blades with a thin seed head.
// n blades, tall, wide, lean, reach of the roots, steps along a blade, how many carry seed
const clump=(R,{n,tall,wide,lean,foot,steps,heads=0})=>{const p=[],N=[],c=[],ix=[],put=(x,y,z,nx,nz,r,g,b)=>{p.push(x,y,z);N.push(nx*.55,1,nz*.55);c.push(r*1.32,g*1.30,b*1.22)};
 for(let i=0;i<n;i++){const a=R()*6.283,q=R()*6.283,r=Math.sqrt(R())*foot,h=tall*(.55+.6*R())*(i<heads?1.22:1),L=lean*(.3+R())*(i<heads?.6:1),X=Math.cos(q)*r,Z=Math.sin(q)*r,dx=Math.cos(a),dz=Math.sin(a),straw=R(),k=p.length/3;
  for(let j=0;j<=steps;j++){const t=j/steps,w=wide*(j===steps?.12:1-.35*t)*(i<heads?.6:1),o=L*h*t*t,y=h*t*(1-.25*L*t),u=.40+.60*smooth(t*1.4),e=smooth(t*1.25-.15)*(.45+.55*straw);for(const s of[-1,1])put(X+dx*o-dz*w*s,y,Z+dz*o+dx*w*s,dx*.35,dz*.35,(.19+.37*e)*u,(.25+.22*e)*u,(.085+.13*e)*u);if(j){const m=k+j*2;ix.push(m-2,m-1,m,m,m-1,m+1)}}
  if(i<heads){const o=L*h,y=h*(1-.25*L);for(let j=0;j<2;j++){const m=p.length/3,f=a+j*1.571,x=Math.cos(f)*.0065,z=Math.sin(f)*.0065,H=.075+.05*R();for(const[s,v]of[[-.5,0],[.5,0],[-1,.4],[1,.4],[0,1]])put(X+dx*(o+v*H*.45)+x*s,y-.01+H*v,Z+dz*(o+v*H*.45)+z*s,dx*.3,dz*.3,.62,.52,.32);ix.push(m,m+1,m+2,m+2,m+1,m+3,m+2,m+3,m+4)}}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(N,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setIndex(ix);return g};
export function makeWild({root,time,still,bare}){let s=71;const R=()=>(s=(s*16807)%2147483647)/2147483647,G=new T.Group();G.name='wildgrass';G.userData.keep=G.userData.move=1;
 const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.86,side:2,name:'wildgrass'});m.defines={...m.defines,CLEAN:''};
 m.onBeforeCompile=q=>{q.uniforms.bt=time;q.uniforms.bs=still;q.vertexShader=q.vertexShader.replace('#include <common>','#include <common>\nuniform float bt,bs;').replace('#include <begin_vertex>',`#include <begin_vertex>
  {vec3 bo=instanceMatrix[3].xyz;float k=transformed.y*transformed.y,g=.6+.4*sin(bt*.37+bo.x*.05+bo.z*.03);transformed.x+=bs*g*k*(.16*sin(bt*1.5+bo.x*.35+bo.z*.22)+.04*sin(bt*3.6+bo.x*2.7));transformed.z+=bs*g*k*.09*sin(bt*1.2+bo.z*.5+bo.x*.2);}`)};m.customProgramCacheKey=()=>'wildgrass';
 // cell size, inner and outer reach, how far you go before it is laid again, the most there can be, shapes
 const rings=[{d:.44,r0:0,r1:13,step:2,max:1700,g:[clump(R,{n:30,tall:.56,wide:.0048,lean:.8,foot:.17,steps:3,heads:6}),clump(R,{n:34,tall:.36,wide:.0052,lean:1.1,foot:.20,steps:3,heads:1})]},
  {d:.74,r0:10.5,r1:46,step:5,max:8200,g:[clump(R,{n:15,tall:.56,wide:.013,lean:.75,foot:.34,steps:1}),clump(R,{n:15,tall:.40,wide:.014,lean:1,foot:.36,steps:1})]},
  {d:1.3,r0:42,r1:105,step:12,max:9000,g:[clump(R,{n:11,tall:.50,wide:.034,lean:.7,foot:.62,steps:1}),clump(R,{n:11,tall:.36,wide:.036,lean:.9,foot:.66,steps:1})]}];
 for(const q of rings){q.o=q.g.map(g=>{const o=new T.InstancedMesh(g,m,q.max);o.count=0;o.frustumCulled=false;o.receiveShadow=true;o.castShadow=false;o.setColorAt(0,new T.Color());o.instanceMatrix.setUsage(T.DynamicDrawUsage);G.add(o);return o});q.seen=new Map()}
 root.add(G);let level=-1;
 // what stands in one cell: nothing, or x, y, z, turn, size, height, red, green, blue, which shape
 const cell=(q,i,j,k)=>{const x=(i+hash(i,j,k))*q.d,z=(j+hash(i,j,k+1))*q.d,w=wild(x,z);if(!w)return 0;const f=drift(x,z),v=hash(i,j,k+2);if(v>w*(.62+.5*f))return 0;if(bare&&bare(x,z,tri(x,z)))return 0;const u=hash(i,j,k+3),t=hash(i,j,k+4),gold=smooth(.75*f+.6*u-.2),h=(.70+.50*u)*(.62+.70*f)*(.5+.5*w);return[x,tri(x,z)-.015,z,t*6.283,.85+.4*u,h,.88+.50*gold,1.0+.12*gold,.86-.04*gold,t>.3+.5*f?1:0]};
 // the matrices are written by hand: turned about the upright and scaled, nothing else
 const lay=(q,k,p,ms)=>{let fresh=0,full=false;const t0=performance.now();q.todo=false;const n=[0,0],r1=level>.5?q.r1:q.r1*.6,a=Math.floor(p.x/q.d),b=Math.floor(p.z/q.d),e=Math.ceil(r1/q.d);if(q.seen.size>60000)q.seen.clear();
  for(let i=a-e;i<=a+e;i++)for(let j=b-e;j<=b+e;j++){const dd=Math.hypot((i+.5)*q.d-p.x,(j+.5)*q.d-p.z);if(dd>r1||dd<q.r0)continue;const key=i*65536+j;let c=q.seen.get(key);if(c===undefined){if(full||!(++fresh%48)&&(full=performance.now()-t0>ms)){q.todo=true;continue}q.seen.set(key,c=cell(q,i,j,k*7+11))}if(!c)continue;const s=c[9];if(n[s]>=q.max)continue;
   const f=Math.min(1,(r1-dd)/(r1*.35))*(q.r0?Math.min(1,(dd-q.r0)/3+.2):1),M=q.o[s].instanceMatrix.array,K=q.o[s].instanceColor.array,m=n[s]*16,l=n[s]++*3,C=Math.cos(c[3])*c[4],S=Math.sin(c[3])*c[4];
   M[m]=C;M[m+2]=-S;M[m+5]=c[5]*f;M[m+8]=S;M[m+10]=C;M[m+12]=c[0];M[m+13]=c[1];M[m+14]=c[2];M[m+15]=1;K[l]=c[6];K[l+1]=c[7];K[l+2]=c[8]}
  q.o.forEach((o,s)=>{o.count=n[s];for(const[A,w]of[[o.instanceMatrix,16],[o.instanceColor,3]]){A.clearUpdateRanges();A.addUpdateRange(0,n[s]*w);A.needsUpdate=true}})};
 return{G,rings,frame(p,v,fast){G.visible=!!p&&v>0&&p.x>-400&&p.x<2390&&p.z>-3500&&p.z<-180;if(!G.visible)return;for(const o of rings[0].o)o.visible=!fast;if(v!==level){level=v;for(const q of rings)q.at=null}
  for(const[k,q]of rings.entries())if((k||!fast)&&(q.todo||!q.at||Math.hypot(q.at.x-p.x,q.at.z-p.z)>q.step)){q.at={x:p.x,z:p.z};lay(q,k,q.at,1.5);break}}}}
