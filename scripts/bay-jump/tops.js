import * as T from 'three';
// How high the things around him are, so he can land on a table, a car, a boat or a wall and walk about on it.
// What is within reach is picked out once, and again when he has moved on a little. Then one short ray straight down tells the height
const NOT=/^(ground|grass|lawn|dry|bank|leaf|cotfloor|water|poolwater|pour|person|folk|foam|jet|deep|paint|sand|shore|road|lot|walk|curb|slab)$/;
export function makeTops(root,skip){
 const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0),from=new T.Vector3(),c=new T.Vector3();let L=[],X=1e9,Z=1e9,age=0;
 const gather=(x,z)=>{X=x;Z=z;L=[];age=performance.now();const seek=o=>{if(!o.visible||o===skip||o.isPoints||o.isLight||o.isLOD&&o.userData.far)return;
   if(o.isMesh&&!(Array.isArray(o.material)?false:NOT.test(o.material.name)||o.material.transparent&&!/glass|pane/.test(o.material.name)||o.material.isMeshBasicMaterial||o.material.isShaderMaterial&&!o.material.isMeshStandardMaterial)&&!o.isSkinnedMesh){
    const g=o.geometry;let s;if(o.isInstancedMesh){if(!o.boundingSphere)o.computeBoundingSphere();s=o.boundingSphere}else{if(!g.boundingSphere)g.computeBoundingSphere();s=g.boundingSphere}
    if(s&&s.radius>0){c.copy(s.center).applyMatrix4(o.matrixWorld);const r=s.radius*o.matrixWorld.getMaxScaleOnAxis()+5;if((c.x-x-root.position.x)**2+(c.z-z-root.position.z)**2<r*r)L.push(o)}}
   for(const q of o.children)seek(q)};seek(root)};
 return{get count(){return L.length},
  // the highest thing at x,z that is lower than y, down to `deep` below it. null where there is nothing
  at(x,z,y,deep=3){if(Math.hypot(x-X,z-Z)>3||performance.now()-age>4000)gather(x,z);ray.set(from.set(x+root.position.x,y+root.position.y,z+root.position.z),down);ray.far=deep;const h=ray.intersectObjects(L,false);for(const q of h)if(q.face&&Math.abs(q.normal?.y??q.face.normal.y)>.35||q.object.isInstancedMesh)return q.point.y-root.position.y;return null}}}
