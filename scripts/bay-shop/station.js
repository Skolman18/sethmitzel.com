import {service} from './service.js';
import * as T from 'three';
import station from './station.json';

// Batches share the Blender transforms with the walkable-floor blockers.
export function fitStation(G,block,sign){
 G.service=service(G);
 const batches=new Map();
 for(const [key,c,x,y,z,w,h,d] of station.items){
  // The moving leaves and handles replace Blender's open reference poses.
  if((z===-11.34||z===-11.75)&&x> -6||z===-14.45||z===-14.906)continue;
  const [points,index]=station.meshes[key];
  const kind=c==='fff8dd'?'lamp':z< -8?'rear': 'shop';
  if(!batches.has(kind))batches.set(kind,{p:[],rgb:[],ids:[]});
  const {p,rgb,ids}=batches.get(kind),color=new T.Color('#'+c);
  const id=['a46c44','c69663'].includes(c)?1:c==='99a6a8'?2:['Seat','Porcelain','Urinal','Basin'].includes(key)?3:0;
  for(const i of index){
   ids.push(id);
   p.push(x+w*points[3*i],y+h*points[3*i+1],z+d*points[3*i+2]);
   rgb.push(color.r,color.g,color.b);
  }
 }
 for(const [kind,{p,rgb,ids}] of batches){
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geo.setAttribute('surfaceId',new T.Float32BufferAttribute(ids,1));
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));geo.computeVertexNormals();
  const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.51});
  if(kind!=='shop'){
   m.userData.room=1;
   m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>',
    '#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*'+(kind==='lamp'?'2.1':'(0.44+0.17*dot(normalize(vNormal),mat3(viewMatrix)*vec3(.45,.8,.33)))')+';')};
   m.customProgramCacheKey=()=>'station-'+kind;
  }
  if(kind!=='lamp')finishes(m,kind);
  const o=new T.Mesh(geo,m);o.name='Station '+kind;G.add(o);
 }
 vanityGlass(G);
 for(const rect of station.blocks){
  if(rect[1]===-14.45||rect[1]===-11.34&&rect[0]>-6)continue;
  block(...rect);
 }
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
 const leaves=G.service.doors.map(d=>{const copy=d.pivot.clone();room.add(copy);return copy});
 const draw=glass.onBeforeRender,eye=new T.Vector3();
 glass.onBeforeRender=function(renderer,scene,camera){
  G.worldToLocal(eye.setFromMatrixPosition(camera.matrixWorld));
  if(eye.z> -10.82||eye.z< -15.9||eye.x< -8.25||eye.x>3.5)return;
  leaves.forEach((leaf,i)=>leaf.rotation.y=G.service.doors[i].pivot.rotation.y);
  room.matrix.copy(G.matrixWorld);room.matrixWorldNeedsUpdate=true;
  draw.call(this,renderer,reflected,camera);
 };
 G.add(glass);
}

// Bake a local occlusion texture once. No per-frame shadow maps on mobile.
function floorShadow(){
 const width=512,height=224,pixels=new Uint8Array(width*height).fill(255);
 for(const [x,z,w,d] of station.blocks){
  if(z>-9||z===-14.45||z===-11.34)continue;
  const u=(x+13.6)*width/17.2,v=(z+16)*height/7.2;
  const r=w*width/34.4,t=d*height/14.4;
  for(let j=Math.max(0,Math.floor(v-t-14));j<Math.min(height,v+t+14);j++)
   for(let i=Math.max(0,Math.floor(u-r-14));i<Math.min(width,u+r+14);i++){
    const distance=Math.hypot(Math.max(0,Math.abs(i+.5-u)-r),Math.max(0,Math.abs(j+.5-v)-t));
    const a=1-.52*Math.exp(-distance*.27);
    pixels[j*width+i]=Math.min(pixels[j*width+i],255*a);
   }
 }
 const map=new T.DataTexture(pixels,width,height,T.RedFormat);
 map.minFilter=map.magFilter=T.LinearFilter;map.needsUpdate=true;return map;
}
function finishes(m,kind){
 const old=m.onBeforeCompile,shadow=kind==='rear'?floorShadow():null;
 m.onBeforeCompile=function(s,r){
  old.call(m,s,r);
  if(shadow)s.uniforms.contactMap={value:shadow};
  s.vertexShader='attribute float surfaceId; varying vec3 fitPos; varying float fitId;\n'+s.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\n fitPos=position;fitId=surfaceId;');
  s.fragmentShader='varying vec3 fitPos; varying float fitId; uniform sampler2D contactMap;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec3 fp=fitPos;
   if(fitId==1.0){
    float fiber=fp.x*87.+fp.z*73.+2.*sin(fp.y*4.+fp.x*7.);
    diffuseColor.rgb*=.93+.034*sin(fiber)+.028*sin(3.7*fiber+fp.y*3.);
   }
   if(fitId==2.0)diffuseColor.rgb*=.84+.08*cos(16.*fp.y+fp.x*2.)+.046*sin(fp.y*153.);
   ${shadow?`
    float fitEdge=smoothstep(.015,.46,fp.y)*smoothstep(0.,.37,3.04-fp.y);
    if(fp.y<.022){
     vec2 tile=floor((fp.xz+vec2(13.4,15.81))/.6);
     float fleck=fract(sin(dot(tile,vec2(12.989,78.233)))*4375.545);
     diffuseColor.rgb*=texture2D(contactMap,(fp.xz+vec2(13.6,16.))/vec2(17.2,7.2)).r*(.84+.115*fleck);
    }else diffuseColor.rgb*=.70+.30*fitEdge;
    float pools=cos((fp.x+.03)*1.96)*cos((fp.z+9.86)*2.51);
    diffuseColor.rgb*=vec3(.95,.94,.91)+.065*pools;
   ` : ''}`).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    if(fitId>1.5)roughnessFactor=fitId>2.5?.28:.34;`);
 };
 m.customProgramCacheKey=()=>'fit-finish-'+kind;
}
