import * as T from 'three';
import station from './station.json';

// Batches share the Blender transforms with the walkable-floor blockers.
export function fitStation(G,block,sign){
 const batches=new Map();
 for(const [key,c,x,y,z,w,h,d] of station.items){
  const [points,index]=station.meshes[key];
  const kind=c==='fff8dd'?'lamp':z< -8?'rear': 'shop';
  if(!batches.has(kind))batches.set(kind,{p:[],rgb:[]});
  const {p,rgb}=batches.get(kind),color=new T.Color('#'+c);
  for(const i of index){
   p.push(x+w*points[3*i],y+h*points[3*i+1],z+d*points[3*i+2]);
   rgb.push(color.r,color.g,color.b);
  }
 }
 for(const [kind,{p,rgb}] of batches){
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));geo.computeVertexNormals();
  const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.51});
  if(kind!=='shop'){
   m.userData.room=1;
   m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>',
    '#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*'+(kind==='lamp'?'2.1':'(0.44+0.17*dot(normalize(vNormal),mat3(viewMatrix)*vec3(.45,.8,.33)))')+';')};
   m.customProgramCacheKey=()=>'station-'+kind;
  }
  const o=new T.Mesh(geo,m);o.name='Station '+kind;G.add(o);
 }
 vanityGlass(G);
 for(const rect of station.blocks)block(...rect);
 for(const [txt,x,y,z,w,h,fg,bg,ry] of station.labels){
  const words=txt==='Coke Zero Sugar'?['Coke','ZERO SUGAR']:txt;
  sign(words,x,y,z,w,h,{bg:'#'+bg,col:'#'+fg,ry,g:.85,font:txt==='Coca-Cola'?'Georgia, serif':'Arial',wt:txt==='Coca-Cola'?'italic 700':800});
  G.children.at(-1).name='Station '+txt;
 }
}

// All four panes share a plane and one small render target. Render only
// static restroom fittings so the mirrors never draw the whole bay again.
import {Reflector} from 'three/addons/objects/Reflector.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
function vanityGlass(G){
 const panes=station.items.filter(a=>a[1]==='92adb7').map(([,,x,y,z,w,h,d])=>
  new T.PlaneGeometry(w,h).translate(-x,y+h/2,0));
 const glass=new Reflector(mergeGeometries(panes),{color:0xc1cdcf,textureWidth:512,textureHeight:512,multisample:0,clipBias:.002});
 glass.name='Station vanity glass';glass.rotation.y=Math.PI;glass.position.z=-10.826;
 const reflected=new T.Scene(),room=G.getObjectByName('Station rear').clone();
 room.matrixAutoUpdate=false;reflected.add(room,new T.HemisphereLight(0xfffdf5,0xe4eceb,1.23));
 const draw=glass.onBeforeRender,eye=new T.Vector3();
 glass.onBeforeRender=function(renderer,scene,camera){
  G.worldToLocal(eye.setFromMatrixPosition(camera.matrixWorld));
  if(eye.z> -10.82||eye.z< -15.9||eye.x< -8.25||eye.x>3.5)return;
  room.matrix.copy(G.matrixWorld);room.matrixWorldNeedsUpdate=true;
  draw.call(this,renderer,reflected,camera);
 };
 G.add(glass);
}
