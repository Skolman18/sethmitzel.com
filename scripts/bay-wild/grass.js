// Tall grass in the pasture, drawn only around you: full clumps close by, lighter ones farther out. It parts for nothing and stops nobody.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {blade} from '../bay-pilot/beds.js';
import {wild,hash,drift} from './field.js';
import {tri} from '../bay-glenwood/ground.js';
const smooth=t=>(t=Math.min(1,Math.max(0,t)),t*t*(3-2*t));
// a far clump: a few wide blades, each one triangle
const fan=R=>{const p=[],n=[],c=[];for(let i=0;i<9;i++){const a=R()*6.283,b=R()*6.283,r=R()*.22,h=.34+.36*R(),l=.10+.26*R(),w=.012+.014*R(),x=Math.cos(b)*r,z=Math.sin(b)*r,dx=Math.cos(a),dz=Math.sin(a),t=R();p.push(x-dz*w,0,z+dx*w,x+dz*w,0,z-dx*w,x+dx*l,h,z+dz*l);for(let k=0;k<3;k++){n.push(dx*.3,.92,dz*.3);const u=k===2?1:.42;c.push((.20+.20*t)*u,(.22+.13*t)*u,(.085+.05*t)*u)}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setIndex(c.slice(0,27).map((_,i)=>i));return g};
export function makeWild({root,time,still}){let s=71;const R=()=>(s=(s*16807)%2147483647)/2147483647,G=new T.Group();G.name='wildgrass';G.userData.keep=G.userData.move=1;
 const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.86,side:2,name:'wildgrass'});m.defines={...m.defines,CLEAN:''};
 m.onBeforeCompile=q=>{q.uniforms.bt=time;q.uniforms.bs=still;q.vertexShader=q.vertexShader.replace('#include <common>','#include <common>\nuniform float bt,bs;').replace('#include <begin_vertex>',`#include <begin_vertex>
  {vec3 bo=instanceMatrix[3].xyz;float k=transformed.y*transformed.y,g=.6+.4*sin(bt*.37+bo.x*.05+bo.z*.03);transformed.x+=bs*g*k*(.16*sin(bt*1.5+bo.x*.35+bo.z*.22)+.04*sin(bt*3.6+bo.x*2.7));transformed.z+=bs*g*k*.09*sin(bt*1.2+bo.z*.5+bo.x*.2);}`)};m.customProgramCacheKey=()=>'wildgrass';
 const tuft=(n,tall,wide,lean,heads)=>mergeGeometries([...Array(n)].map((_,i)=>blade(R,tall*(i<heads?1.3:1),wide,i<heads?lean*.5:lean,i<heads)));
 // cell size, inner and outer reach, the most there can be, shapes
 const rings=[{d:.62,r0:0,r1:17,max:2600,g:[tuft(20,.50,.0066,.75,5),tuft(22,.34,.0060,1.0,2)]},{d:1.02,r0:13,r1:58,max:9000,g:[fan(R),fan(R)]}];
 for(const q of rings){q.o=q.g.map(g=>{const o=new T.InstancedMesh(g,m,q.max);o.count=0;o.frustumCulled=false;o.receiveShadow=true;o.castShadow=q.r0===0;o.setColorAt(0,new T.Color());o.instanceMatrix.setUsage(T.DynamicDrawUsage);G.add(o);return o});q.seen=new Map()}
 root.add(G);const D=new T.Object3D(),C=new T.Color();let at=null,todo=false,level=-1;
 // what stands in one cell: nothing, or x, y, z, turn, size, height, red, green, blue, which shape
 const cell=(q,i,j,k)=>{const x=(i+hash(i,j,k))*q.d,z=(j+hash(i,j,k+1))*q.d,w=wild(x,z);if(!w)return 0;const f=drift(x,z),v=hash(i,j,k+2);if(v>w*(.38+.62*smooth(f*1.5)))return 0;const u=hash(i,j,k+3),t=hash(i,j,k+4),gold=smooth(.5*f+.75*u-.2),h=(.62+.55*u)*(.7+.55*f)*(.55+.45*w);return[x,tri(x,z)-.015,z,t*6.283,.85+.4*u,h,.92+.72*gold,1.02+.10*gold,.80-.10*gold,t>.55?1:0]};
 const lay=(p,most)=>{let fresh=0;todo=false;for(const[k,q]of rings.entries()){const n=[0,0],r1=level>.5?q.r1:q.r1*.6,a=Math.floor(p.x/q.d),b=Math.floor(p.z/q.d),e=Math.ceil(r1/q.d);if(q.seen.size>70000)q.seen.clear();
   for(let i=a-e;i<=a+e;i++)for(let j=b-e;j<=b+e;j++){const dd=Math.hypot((i+.5)*q.d-p.x,(j+.5)*q.d-p.z);if(dd>r1||dd<q.r0)continue;const key=i*65536+j;let c=q.seen.get(key);if(c===undefined){if(fresh>=most){todo=true;continue}fresh++;q.seen.set(key,c=cell(q,i,j,k*7+11))}if(!c)continue;const s=c[9];if(n[s]>=q.max)continue;
    const f=Math.min(1,(r1-dd)/(r1*.22))*(q.r0?Math.min(1,(dd-q.r0)/4+.15):1);D.position.set(c[0],c[1],c[2]);D.rotation.set(0,c[3],0);D.scale.set(c[4],c[5]*f*(k?1.25:1),c[4]);D.updateMatrix();q.o[s].setMatrixAt(n[s],D.matrix);q.o[s].setColorAt(n[s]++,C.setRGB(c[6],c[7],c[8]))}
   q.o.forEach((o,s)=>{o.count=n[s];o.instanceMatrix.needsUpdate=o.instanceColor.needsUpdate=true})}};
 return{G,rings,frame(p,q){G.visible=!!p&&q>0&&p.x>1235&&p.x<2390&&p.z>-1725&&p.z<-180;if(!G.visible)return;if(q!==level){level=q;at=null}if(todo||!at||Math.hypot(at.x-p.x,at.z-p.z)>2.5){at={x:p.x,z:p.z};lay(at,1600)}}}}
