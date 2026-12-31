// Planted beds under the plaza's trees: bark mulch, feather reed grass and low bluestem in clumps. Nothing here can be bumped into.
// One draw for the mulch and one for each of the two grasses. Light computers get no grass.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
// left, right, back, front. They follow the trees that already stand there
export const BEDS=[[931.7,934.3,-708.5,-706.5],[931.7,934.3,-695.3,-692.7],[942.9,956.2,-708.5,-706.5],[1006.8,1012.6,-708.5,-706.5],[1008.7,1011.3,-695.3,-692.7],[1019.7,1022.3,-708.5,-706.5]];
const TREES=[[933,-707.4],[933,-694],[944,-707.4],[948.8,-707.4],[952.4,-707.4],[955,-707.4],[1007.9,-707.4],[1010,-707.4],[1011.4,-707.4],[1010,-694],[1021,-707.4]];
const smooth=t=>(t=Math.min(1,Math.max(0,t)),t*t*(3-2*t));
// where each clump stands: a loose grid, pushed about, clear of the trunks and the rim
export function clumps(){let s=977;const R=()=>(s=(s*16807)%2147483647)/2147483647,out=[[],[]];
 for(const[a,b,c,d]of BEDS)for(let x=a+.24;x<b-.2;x+=.42)for(let z=c+.24;z<d-.2;z+=.42){const X=x+(R()-.5)*.26,Z=z+(R()-.5)*.26,q=R(),t=R(),k=R();if(X<a+.18||X>b-.18||Z<c+.18||Z>d-.18||q<.16||TREES.some(p=>Math.hypot(p[0]-X,p[1]-Z)<.34))continue;
  const mid=Math.min(X-a,b-X,Z-c,d-Z)>.5;out[mid&&t<.62?0:1].push([X,Z,k*6.283,.78+.42*R(),R()])}return out}
export const blade=(R,tall,wide,lean,seed)=>{const n=4,p=[],c=[],ix=[],N=[],a=R()*6.283,r=R()*.085,h=tall*(.7+.4*R()),L=lean*(.35+R()),dx=Math.cos(a),dz=Math.sin(a),g=R();
 for(let i=0;i<=n;i++){const t=i/n,w=wide*(1-t*t*.92),o=r+L*h*t*t,y=h*t*(1-.22*L*t);for(const q of[-1,1]){p.push(dx*o-dz*w*q,y,dz*o+dx*w*q);N.push(dx*.35,.9,dz*.35);const u=.34+.66*smooth(t*1.5),tan=seed?smooth((t-.45)*2.2):g*.35;c.push((.145+.30*tan)*u,(.215+.165*tan)*u,(.070+.10*tan)*u)}if(i){const k=i*2;ix.push(k-2,k-1,k,k,k-1,k+1)}}
 if(seed){const o=r+L*h,y=h*(1-.22*L);for(let j=0;j<2;j++){const k=p.length/3,e=j*1.5708+a,X=Math.cos(e)*.017,Z=Math.sin(e)*.017,H=.17+.07*g;for(const[u,v]of[[-.4,0],[.4,0],[-1,.35],[1,.35],[-.15,1],[.15,1]]){p.push(dx*(o+v*H*.18)+X*u,y-.02+H*v,dz*(o+v*H*.18)+Z*u);N.push(dx*.3,.9,dz*.3);const s=.82+.3*v;c.push(.43*s,.335*s,.205*s)}ix.push(k,k+1,k+2,k+2,k+1,k+3,k+2,k+3,k+4,k+4,k+3,k+5)}}
 const G=new T.BufferGeometry();G.setAttribute('position',new T.Float32BufferAttribute(p,3));G.setAttribute('normal',new T.Float32BufferAttribute(N,3));G.setAttribute('color',new T.Float32BufferAttribute(c,3));G.setIndex(ix);return G};
export function makeBeds({root,mulch,time,still}){let s=31;const R=()=>(s=(s*16807)%2147483647)/2147483647,G=new T.Group(),Y=5.148;
 const soil=[];for(const[a,b,c,d]of BEDS){const g=new T.PlaneGeometry(b-a,d-c,8,4).rotateX(-Math.PI/2).translate((a+b)/2,Y,(c+d)/2),p=g.attributes.position,u=g.attributes.uv;for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),e=Math.min(x-a,b-x,z-c,d-z);p.setY(i,Y+.055*smooth(e/.5)+(e>.05?.012*Math.sin(x*7+z*5):0));u.setXY(i,x/1.6,z/1.6)}g.computeVertexNormals();soil.push(g);
  // a thin steel edge, as landscapers set it
  for(const[x,z,w,l]of[[(a+b)/2,c,b-a,.012],[(a+b)/2,d,b-a,.012],[a,(c+d)/2,.012,d-c],[b,(c+d)/2,.012,d-c]]){const q=new T.BoxGeometry(w,.05,l).translate(x,Y+.012,z);soil.edge=(soil.edge||[]).concat(q)}}
 const floor=new T.Mesh(mergeGeometries(soil),mulch);floor.receiveShadow=true;const edge=new T.Mesh(mergeGeometries(soil.edge),new T.MeshStandardMaterial({color:'#3b3631',roughness:.6,metalness:.5,name:'bededge'}));edge.receiveShadow=true;G.add(floor,edge);
 const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.82,side:2,name:'bedgrass'});m.defines={...m.defines,CLEAN:''};m.onBeforeCompile=q=>{q.uniforms.bt=time;q.uniforms.bs=still;q.vertexShader=q.vertexShader.replace('#include <common>','#include <common>\nuniform float bt,bs;').replace('#include <begin_vertex>',`#include <begin_vertex>
  {vec3 bo=instanceMatrix[3].xyz;float k=transformed.y*transformed.y;transformed.x+=bs*k*(.055*sin(bt*1.35+bo.x*.9+bo.z*.6)+.022*sin(bt*3.1+bo.x*2.7));transformed.z+=bs*k*.035*sin(bt*1.1+bo.z*1.1+bo.x*.4);}`)};m.customProgramCacheKey=()=>'bedgrass';
 const tuft=(n,tall,wide,lean,heads)=>mergeGeometries([...Array(n)].map((_,i)=>blade(R,tall*(i<heads?1.28:1),wide,i<heads?lean*.45:lean,i<heads))),kinds=[tuft(30,.62,.0052,.55,8),tuft(26,.31,.0044,.95,3)],plants=clumps().map((L,k)=>{const o=new T.InstancedMesh(kinds[k],m,L.length),d=new T.Object3D(),c=new T.Color();L.forEach(([x,z,a,h,v],i)=>{d.position.set(x,Y+.03,z);d.rotation.set(0,a,0);d.scale.set(h,h*(.9+.2*v),h);d.updateMatrix();o.setMatrixAt(i,d.matrix);o.setColorAt(i,c.setRGB(.86+.3*v,.92+.14*v,.82+.2*(1-v)))});o.castShadow=o.receiveShadow=true;o.userData.keep=1;o.computeBoundingSphere();G.add(o);return o});
 G.userData.keep=1;root.add(G);return{G,plants,count:n=>plants.forEach(o=>o.count=Math.round(o.instanceMatrix.count*n))}}
