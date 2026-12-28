import * as T from 'three';
// Drawing in few pieces. The map is cut into small squares (split.js) so far things can be left out, but every square used to be
// a drawing order of its own, and handing out thousands of orders a frame is what made the page slow. Here all squares that share
// a shape and a surface go out together. The squares stay in the scene, unseen, because boats and crashes look things up in them.
const OFF=5;
export function pooler(root){
 const groups=new Map(),known=new WeakSet(),all=[],solo=[];let act=[],n=0,first=true,stamp=0;const inv=new T.Matrix4(),A=new T.Matrix4(),B=new T.Matrix4(),c=new T.Vector3(),pv=new T.Matrix4(),fr=new T.Frustum(),L=new T.Matrix4(),box={},top=new T.Group();top.userData.dup=top.userData.move=1;top.name='pool';root.add(top);
 const moves=o=>{for(;o&&o!==root;o=o.parent)if(o.userData.move||o.userData.water)return true;return false};
 // two paints with the same recipe count as one
 const PLAIN=T.Material.prototype.onBeforeCompile,SAME=/^(siding|shingle|detail|glassy|leaf|bark)$/,recipe=m=>{if(m.userData.rk)return m.userData.rk;if(!m.isMeshStandardMaterial||!SAME.test(m.name)&&m.onBeforeCompile!==PLAIN||m.isMeshPhysicalMaterial)return m.uuid;const id=t=>t?t.uuid:'';return m.userData.rk=[m.type,m.name,id(m.map),id(m.normalMap),id(m.roughnessMap),id(m.emissiveMap),m.color.getHex(),m.emissive.getHex(),m.emissiveIntensity,m.roughness,m.metalness,m.side,m.transparent,m.opacity,m.alphaTest,m.vertexColors,m.flatShading,m.depthWrite,m.polygonOffset,m.polygonOffsetFactor,m.envMapIntensity,m.toneMapped].join()};
 const group=o=>{const k=[o.geometry.uuid,recipe(o.material),o.renderOrder,o.receiveShadow,!!o.instanceColor].join();let g=groups.get(k);if(!g){g={geo:o.geometry,mat:o.material,order:o.renderOrder,rec:o.receiveShadow,col:!!o.instanceColor,L:new Set(),mesh:null,cap:0,nv:0,na:0,dirty:true};groups.set(k,g)}return g};
 // places of one square's things, seen from the root
 const read=e=>{const o=e.o,N=o.count,s=o.instanceMatrix.array;A.multiplyMatrices(inv,o.matrixWorld);const m=e.M&&e.M.length===N*16?e.M:(e.M=new Float32Array(N*16)),a=A.elements;for(let i=0;i<N;i++){const q=i*16;for(let k=0;k<4;k++){const x=s[q+k*4],y=s[q+k*4+1],z=s[q+k*4+2],w=s[q+k*4+3];m[q+k*4]=a[0]*x+a[4]*y+a[8]*z+a[12]*w;m[q+k*4+1]=a[1]*x+a[5]*y+a[9]*z+a[13]*w;m[q+k*4+2]=a[2]*x+a[6]*y+a[10]*z+a[14]*w;m[q+k*4+3]=w}}
  e.C=o.instanceColor?o.instanceColor.array:null;e.v=o.instanceMatrix.version;e.cv=o.instanceColor?o.instanceColor.version:0;e.n=N;if(!o.boundingSphere)o.computeBoundingSphere();c.copy(o.boundingSphere.center).applyMatrix4(A);e.x=c.x;e.y=c.y;e.z=c.z;e.r=o.boundingSphere.radius*A.getMaxScaleOnAxis();const t=o.matrixWorld.elements,r=root.matrixWorld.elements;e.px=t[12]-r[12];e.py=t[13]-r[13];e.pz=t[14]-r[14]};
 const add=()=>{root.updateMatrixWorld(true);inv.copy(root.matrixWorld).invert();const look=o=>{if(o===top)return;if(o.isMesh&&!known.has(o)){known.add(o);const U=o.userData,m=o.material;
    if(o.isInstancedMesh){if(o.count&&!(U.keep&&U.move)&&!U.dynamic&&!Array.isArray(m)&&!o.geometry.isInstancedBufferGeometry&&!o.morphTexture&&!moves(o)){const e={o,mt:o.material,g:group(o),st:0,M:null};e.g.L.add(e);read(e);o.layers.set(OFF);all.push(e)}}
    else if(!Array.isArray(m)&&m.visible!==false&&!U.keep&&o.frustumCulled&&!moves(o)&&o.layers.mask===1){if(!o.geometry.boundingSphere)o.geometry.computeBoundingSphere();const S=o.geometry.boundingSphere;c.copy(S.center).applyMatrix4(o.matrixWorld);const r=S.radius*o.matrixWorld.getMaxScaleOnAxis();if(r<9)solo.push({o,x:c.x,y:c.y-root.position.y,z:c.z,r,off:false})}}
   for(const q of o.children)look(q)};look(root);first=true};
 // which squares are switched on. A branch's own switch is userData.on when it has one
 const lit=new Map(),on=p=>{if(!p||p===root)return true;let v=lit.get(p);if(v===undefined){v=(p.userData.on??p.visible)&&on(p.parent);lit.set(p,v)}return v};
 const drop=e=>{e.gone=1;e.g.L.delete(e);if(e.st)e.g.dirty=true;e.st=0;e.o.layers.set(0)};
 const scan=p=>{lit.clear();const B=[],R=root.matrixWorld.elements;inv.copy(root.matrixWorld).invert();let bad=false;for(const e of all){const o=e.o;if(o.visible&&o.count&&on(o.parent)){const t=o.matrixWorld.elements;if(Math.abs(t[12]-R[12]-e.px)+Math.abs(t[13]-R[13]-e.py)+Math.abs(t[14]-R[14]-e.pz)>.004){drop(e);bad=true;continue}
    if(o.material!==e.mt||o.geometry!==e.g.geo){e.mt=o.material;e.g.L.delete(e);e.g.dirty=true;e.g=group(o);e.g.L.add(e);e.g.dirty=true;e.st=0}B.push(e)}else if(e.st){e.st=0;e.g.dirty=true}}
  if(bad)for(let i=all.length;i--;)if(all[i].gone)all.splice(i,1);act=B;
  // single things too small to see from here
  for(const s of solo){const d=Math.hypot(s.x-p.x,s.y-p.y,s.z-p.z),f=s.r<d*(s.off?.0036:.003);if(f!==s.off){s.off=f;s.o.layers.set(f?OFF:0)}}};
 const fill=g=>{g.dirty=false;let v=0,a=0;for(const e of g.L){if(e.st)a+=e.n;if(e.st&&e.st<3)v+=e.n}g.nv=v;g.na=a;if(!a){if(g.mesh)g.mesh.visible=false;return}
  if(a>g.cap){if(g.mesh){top.remove(g.mesh);g.mesh.dispose()}g.cap=Math.ceil(a*1.4)+4;const m=g.mesh=new T.InstancedMesh(g.geo,g.mat,g.cap);if(g.col)m.instanceColor=new T.InstancedBufferAttribute(new Float32Array(g.cap*3),3);m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.frustumCulled=false;m.matrixAutoUpdate=false;m.receiveShadow=g.rec;m.renderOrder=g.order;Object.assign(m.userData,{keep:1,move:1,dup:1,pool:1});
   m.onBeforeShadow=()=>{m.count=g.na};m.onAfterShadow=()=>{m.count=g.nv};top.add(m);m.updateMatrixWorld(true)}
  const m=g.mesh,X=m.instanceMatrix.array,Y=g.col?m.instanceColor.array:null;let i=0,cast=false;for(let k=0;k<2;k++)for(const e of g.L){if(!e.st||(e.st===3)!==!!k)continue;X.set(e.M,i*16);if(Y)Y.set(e.C.length===e.n*3?e.C:e.C.subarray(0,e.n*3),i*3);i+=e.n;if(e.st>1)cast=true}
  m.castShadow=cast;m.count=v;m.visible=true;const q=(b,z)=>{b.clearUpdateRanges();b.addUpdateRange(0,a*z);b.needsUpdate=true};q(m.instanceMatrix,16);if(Y)q(m.instanceColor,3)};
 // every frame: what is in view, or close enough to throw a shadow into view
 const frame=(cam,sun)=>{const y0=root.position.y,p=cam.position;if(first||++n%8===0){scan({x:p.x,y:p.y-y0,z:p.z});first=false}
  pv.multiplyMatrices(cam.projectionMatrix,B.copy(cam.matrixWorld).invert());fr.setFromProjectionMatrix(pv);const P=fr.planes;const S=sun.shadow.camera,W=S.right,E=L.copy(sun.matrixWorld);let sx,sy;{const d=c.copy(sun.position).sub(sun.target.position).normalize();sx=[d.z,0,-d.x];const l=Math.hypot(sx[0],sx[2])||1;sx[0]/=l;sx[2]/=l;sy=[d.y*sx[2]-d.z*0,d.z*sx[0]-d.x*sx[2],d.x*0-d.y*sx[0]]}const T0=sun.target.position;
  for(const e of act){const x=e.x,y=e.y+y0,z=e.z,r=e.r,o=e.o,was=e.st;if(o.instanceMatrix.version!==e.v||o.count!==e.n||o.instanceColor&&o.instanceColor.version!==e.cv){inv.copy(root.matrixWorld).invert();read(e);e.g.dirty=true}
   let st=0;const dx=x-p.x,dy=y-p.y,dz=z-p.z,near=26+r;if(dx*dx+dy*dy+dz*dz<near*near)st=1;else{const R=-(r+(was===1||was===2?9:3));st=1;for(let i=0;i<6;i++){const q=P[i],N=q.normal;if(N.x*x+N.y*y+N.z*z+q.constant<R){st=0;break}}}
   if(o.castShadow){if(st)st=2;else{const a=x-T0.x,b=y-T0.y,d=z-T0.z,w=W+r+(was===3?6:0);if(Math.abs(a*sx[0]+d*sx[2])<w&&Math.abs(a*sy[0]+b*sy[1]+d*sy[2])<w)st=3}}
   if(st!==was){e.st=st;e.g.dirty=true}}
  for(const g of groups.values())if(g.dirty)fill(g)};
 return{add,frame,touch:()=>first=true,get stat(){return{squares:all.length,active:act.length,groups:groups.size,drawn:[...groups.values()].filter(g=>g.na).length}}}}
