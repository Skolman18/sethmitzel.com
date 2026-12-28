import * as T from 'three';
// Trees, cars, rocks and leaves come in batches that cover the whole map. This cuts each big batch into squares,
// so only what is in view gets drawn, small things far from a walker are left out, and far cars and people use a light copy.
const FAR={detail:340,leaf:520,bark:520,rock:320};
export function splitter(root){
 const cells=[],wholes=[],done=new WeakSet();
 const split=()=>{root.updateMatrixWorld(true);const list=[];const look=o=>{if(o.isInstancedMesh&&!done.has(o)&&!o.userData.keep)list.push(o);if(!o.userData.near||o.userData.cells)o.children.forEach(look);else o.userData.near.children.forEach(q=>q.isInstancedMesh&&q.userData.lo&&!done.has(q)&&list.push(q))};look(root); // the outer streets already come in blocks
  for(const o of list){done.add(o);const g=o.geometry,U=o.userData,S=U.cell||200,n=(g.index?g.index.count:g.attributes.position.count)/3*o.count;if((o.count<24||n<6000)&&!U.far||o.children.length)continue;
   if(!g.boundingSphere)g.computeBoundingSphere();const M=new T.Matrix4(),p=new T.Vector3(),c=new T.Color(),bins=new Map();let big=0;
   for(let i=0;i<o.count;i++){o.getMatrixAt(i,M);if(i<9)big=Math.max(big,M.getMaxScaleOnAxis());p.setFromMatrixPosition(M).applyMatrix4(o.matrixWorld);const k=Math.floor(p.x/S)+','+Math.floor(p.z/S);if(!bins.has(k))bins.set(k,[]);bins.get(k).push(i)}
   const G=new T.Group();G.position.copy(o.position);G.quaternion.copy(o.quaternion);G.scale.copy(o.scale);G.visible=o.visible;const r=U.far||FAR[o.material.name]||Math.min(900,Math.max(140,g.boundingSphere.radius*big*150));
   for(const[k,L]of bins){const[a,b]=k.split(',').map(Number),mk=q=>{const m=new T.InstancedMesh(q,o.material,L.length);if(U.lo)m.userData.col=U.lo;if(U.flat)m.userData.flat=1;L.forEach((i,j)=>{o.getMatrixAt(i,M);m.setMatrixAt(j,M);if(o.instanceColor){o.getColorAt(i,c);m.setColorAt(j,c)}});m.castShadow=o.castShadow;m.receiveShadow=o.receiveShadow;m.renderOrder=o.renderOrder;m.computeBoundingSphere();done.add(m);G.add(m);return m},m=mk(g),lo=U.lo?mk(U.lo):null;if(lo){m.visible=false;lo.userData.dup=1}cells.push({m,lo,S,x:(a+.5)*S,z:(b+.5)*S,r,hi:U.hi||18,air:U.air||r*3})}
   if(U.lo){const w=new T.InstancedMesh(U.lo,o.material,o.count);w.instanceMatrix=o.instanceMatrix;w.instanceColor=o.instanceColor;w.position.copy(o.position);w.castShadow=false;w.userData.dup=1;w.userData.c=o.castShadow&&U.air>1e9;w.receiveShadow=true;w.computeBoundingSphere();w.visible=false;done.add(w);o.parent.add(w);wholes.push({w,G,air:U.air||r*4})}
   o.parent.add(G);o.parent.remove(o)}};
 // p: where the walker is. From the air, pass the camera's height above the ground too
 const near=(p,up=0)=>{const hi=up>130;for(const q of wholes){q.w.visible=hi&&up<q.air;q.w.castShadow=q.w.userData.c&&up<420;q.G.visible=!hi}for(const q of cells){if(hi&&q.lo)continue;const d=Math.hypot(Math.max(0,Math.abs(q.x-p.x)-q.S/2),Math.max(0,Math.abs(q.z-p.z)-q.S/2),up),on=d<(up?q.air:q.r);if(q.lo){const c=d<q.hi*(up?2:1);q.m.visible=c;q.lo.visible=on&&!c}else q.m.visible=on}};
 return{split,near,cells}}
