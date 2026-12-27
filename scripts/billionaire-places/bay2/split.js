import * as T from 'three';
// Trees, cars, grass and leaves come in batches that cover the whole map. This cuts each big batch into 200 m squares,
// so only what is in view gets drawn, and small things far from a walker are left out.
const S=200;
export function splitter(root){
 const cells=[],done=new WeakSet();
 const split=()=>{root.updateMatrixWorld(true);const list=[];const look=o=>{if(o.isInstancedMesh&&!done.has(o)&&!o.userData.keep)list.push(o);if(!o.userData.near)o.children.forEach(look)};look(root); // the outer streets already come in blocks

  for(const o of list){done.add(o);const g=o.geometry,n=(g.index?g.index.count:g.attributes.position.count)/3*o.count;if(o.count<24||n<6000||o.children.length)continue;
   if(!g.boundingSphere)g.computeBoundingSphere();const M=new T.Matrix4(),p=new T.Vector3(),c=new T.Color(),bins=new Map();
   for(let i=0;i<o.count;i++){o.getMatrixAt(i,M);p.setFromMatrixPosition(M).applyMatrix4(o.matrixWorld);const k=Math.floor(p.x/S)+','+Math.floor(p.z/S);if(!bins.has(k))bins.set(k,[]);bins.get(k).push(i)}
   if(bins.size<2)continue;let big=0;
   const G=new T.Group();G.position.copy(o.position);G.quaternion.copy(o.quaternion);G.scale.copy(o.scale);G.visible=o.visible;
   for(const[k,L]of bins){const m=new T.InstancedMesh(g,o.material,L.length);L.forEach((i,j)=>{o.getMatrixAt(i,M);m.setMatrixAt(j,M);if(!j)big=Math.max(big,M.getMaxScaleOnAxis());if(o.instanceColor){o.getColorAt(i,c);m.setColorAt(j,c)}});m.castShadow=o.castShadow;m.receiveShadow=o.receiveShadow;m.renderOrder=o.renderOrder;m.computeBoundingSphere();done.add(m);G.add(m);const[a,b]=k.split(',').map(Number);cells.push({m,x:(a+.5)*S,z:(b+.5)*S,r:0})}
   const r=o.userData.far||Math.min(900,Math.max(140,g.boundingSphere.radius*big*150));for(const m of G.children)cells.find(q=>q.m===m).r=r;
   o.parent.add(G);o.parent.remove(o)}};
 // p: where the walker is, or null from the air
 const near=p=>{for(const q of cells)q.m.visible=!p||Math.hypot(Math.max(0,Math.abs(q.x-p.x)-S/2),Math.max(0,Math.abs(q.z-p.z)-S/2))<q.r};
 return{split,near,cells}}
