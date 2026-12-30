import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {bearing} from './handling.mjs';

// Local eye and instrument mounts. Cruiser uses the elevated bridge view.
const mounts={
 boat:[[.5,1.72,.52],[.5,1.27,-.32,.34]],
 pontoon:[[.84,2.05,1.81],[.8,1.61,1.048,.31]],
 fish:[[.63,1.63,.97],[.7,1.221,.08,.35]],
 wake:[[.68,1.81,.76],[.68,1.414,-.125,.415]],
 cruiser:[[.55,2.98,1.55],[.55,2.66,.74,.39]],
 ski:[[0,1.45,.25],[0,1.155,-.48,.205]]
};
export function helm(){
 const canvas=document.createElement('canvas');
 canvas.width=512;canvas.height=256;
 const k=canvas.getContext('2d'),map=new T.CanvasTexture(canvas);
 map.colorSpace=T.SRGBColorSpace;
 const face=new T.Mesh(new T.PlaneGeometry(1,.5),new T.MeshBasicMaterial({map,toneMapped:false}));
 // Single batched enclosure, gasket, mounting shoe, fasteners and side keys.
 const parts=[];
 function part(g,color,x,y,z){
   if(g.index)g=g.toNonIndexed();
   g.translate(x,y,z);
   const c=new T.Color(color),values=new Float32Array(3*g.attributes.position.count);
   for(let i=0;i<values.length;i+=3)c.toArray(values,i);
   g.setAttribute('color',new T.BufferAttribute(values,3));
   parts.push(g);
 }
 part(new RoundedBoxGeometry(1.23,.603,.136,2,.034),0x262c30,0,0,-.077);
 part(new RoundedBoxGeometry(1.05,.55,.018,2,.009),0x101516,0,0,-.01);
 part(new RoundedBoxGeometry(.72,.47,.23,1,.036),0x24292c,0,-.41,-.19);
 part(new RoundedBoxGeometry(.82,.044,.3,1,.02),0x171c20,0,-.63,-.19);
 for(const side of [-1,1]){
   for(const y of [-.248,.248])part(new T.CylinderGeometry(.014,.014,.012,8).rotateX(Math.PI/2),0xb4bdc0,side*.558,y,-.007);
   for(let i=-2;i<=2;i++){
     part(new RoundedBoxGeometry(.058,.062,.024,1,.009),0x12171b,.561*side,i*.081,-.004);
     part(new T.BoxGeometry(.027,.006,.004),i===-2?0x65d6d3:0xa4b2b8,.561*side,i*.081,.009);
   }
 }
 const frame=new T.Mesh(mergeGeometries(parts),new T.MeshStandardMaterial({vertexColors:true,roughness:.52}));
 frame.receiveShadow=true;face.add(frame);
 face.userData.move=1;
 // Elevated cruiser station with a bolstered console and moving three-spoke wheel.
 const consoleBox=new T.Mesh(new RoundedBoxGeometry(1.92,1.32,.65,2,.12),new T.MeshStandardMaterial({color:0x283137,roughness:.59}));
 consoleBox.position.set(0,-.96,-.28);
 const wheel=new T.Group();
 const grip=new T.MeshStandardMaterial({color:0x181d20,roughness:.62});
 const steel=new T.MeshStandardMaterial({color:0xabb3bb,metalness:.72,roughness:.24});
 wheel.add(new T.Mesh(new T.TorusGeometry(.39,.04,8,36),grip));
 const spokes=[];
 for(let i=0;i<3;i++)spokes.push(new T.BoxGeometry(.055,.37,.024).translate(0,.19,0).rotateZ(i*2*Math.PI/3));
 wheel.add(new T.Mesh(mergeGeometries(spokes),steel),new T.Mesh(new T.CylinderGeometry(.11,.12,.22,18).rotateX(Math.PI/2),grip));
 wheel.position.set(0,-.78,.52);face.add(consoleBox,wheel);
 let current=null,last='';
 function detach(){
   if(current){current.d.visible=false;face.removeFromParent();current=null}
 }
 function update(rig,speed,yaw,cam,ox,oy,steer=0){
   const [eye,[x,y,z,w]]=mounts[rig.kind];
   if(current!==rig){
     detach();current=rig;rig.m.add(face);
     face.position.set(x,y,z);face.rotation.x=-.48;face.scale.setScalar(w);
   }
   wheel.visible=consoleBox.visible=rig.kind==='cruiser';
   wheel.rotation.z=steer*2.6;
   rig.d.visible=false;
   const knots=(Math.abs(speed)*1.94384).toFixed(1),course=bearing(yaw);
   const key=knots+':'+course+':'+Math.sign(speed);
   if(last!==key){
     last=key;k.fillStyle='#071c29';k.fillRect(0,0,512,256);
     k.textAlign='center';k.fillStyle='#85dfe6';k.font='bold 26px sans-serif';
     k.fillText('KNOTS',128,48);k.fillText('HEADING',384,48);
     k.fillStyle='#effcff';k.font='bold 82px monospace';
     k.fillText(knots,128,145);k.fillText(String(course).padStart(3,'0')+'°',384,145);
     k.fillStyle='#285568';k.fillRect(14,172,484,3);
     k.fillStyle=speed<-.1?'#ffb575':'#83dec6';k.font='bold 30px sans-serif';
     k.fillText(speed<-.1?'ASTERN':speed>.1?'AHEAD':'IDLE',128,225);
     k.fillText(['N','NE','E','SE','S','SW','W','NW'][Math.round(course/45)%8],384,225);
     map.needsUpdate=true;
   }
   rig.m.updateWorldMatrix(true,false);
   cam.position.fromArray(eye).applyMatrix4(rig.m.matrixWorld);
   cam.rotation.set(Math.max(-1.25,Math.min(.72,-.245-oy))+rig.t.rotation.x*.45,yaw+ox,rig.t.rotation.z*.35,'YXZ');
 }
 return {update,detach};
}
