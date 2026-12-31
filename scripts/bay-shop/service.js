import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import station from './station.json';

// Read the tap order and cup colors from the actual Blender fascia.
export const taps=station.labels.filter(a=>a[1]===-12.54).map(([name,,,z,,,fg,bg])=>({name,z,bg:'#'+bg,fg:'#'+fg}));
export const fountainId=i=>-40-i;
export const liquid=['#482111','#52291a','#301611','#d9ecda','#ed7a13','#ffffff','#392116','#c6e7ee','#af5421','#f4d861'];
export function cupImage(i){
 const {bg,fg,name}=taps[i%10],c=document.createElement('canvas');c.width=c.height=96;c.style.cssText='width:34px;height:34px;pointer-events:none';
 const g=c.getContext('2d');g.fillStyle=bg;g.beginPath();g.moveTo(17,15);g.lineTo(79,15);g.lineTo(69,89);g.lineTo(27,89);g.fill();
 g.fillStyle='#d8dee1';g.fillRect(14,9,68,9);g.fillStyle=fg;g.textAlign='center';g.font='bold 13px Arial';g.fillText(name,48,52,49);return c;
}
function part(parent,geometry,color,x,y,z,metal=0){
 const m=new T.MeshStandardMaterial({color,metalness:metal,roughness:metal?.26:.42,emissive:color,emissiveIntensity:.27});
 m.userData.room=1;
 const o=new T.Mesh(geometry,m);o.position.set(x,y,z);parent.add(o);return o;
}
export function service(G){
 const doors=[],box=(p,c,x,y,z,w,h,d,m)=>part(p,new T.BoxGeometry(w,h,d),c,x,y,z,m);
 function hinge(name,x,z,width,stall){
  const pivot=new T.Group(),height=stall?1.82:2.26,base=stall?.16:.024;
  pivot.position.set(x,0,z);pivot.name='Station '+name;G.add(pivot);
  box(pivot,0x246361,width/2,base+height/2,0,width,height,.045);
  for(const side of [-1,1]){
   box(pivot,0xaab5b6,width-.09,1.03,side*.035,.056,.148,.026,.66);
   box(pivot,0xc9d1ce,width-.137,1.04,side*.069,.146,.025,.043,.72);
   if(!stall){
    box(pivot,0x164648,width/2,1.69,side*.024,width-.135,.401,.01);
    box(pivot,0x88beba,width/2,1.69,side*.03,width-.161,.378,.008);
   }
  }
  for(const y of [.32,1.06,1.79])part(pivot,new T.CylinderGeometry(.028,.028,.116,12),0x919c9c,0,y,0,.68);
  // Keep each leaf in one colored batch, including hardware.
  const pieces=pivot.children.map(o=>{
   const g=o.geometry.toNonIndexed().translate(...o.position.toArray());
   const colors=new Float32Array(g.attributes.position.count*3);
   for(let j=0;j<colors.length;j+=3)o.material.color.toArray(colors,j);
   g.setAttribute('color',new T.BufferAttribute(colors,3));
   o.geometry.dispose();o.material.dispose();return g;
  });
  pivot.clear();
  const paint=new T.MeshStandardMaterial({vertexColors:true,roughness:.39});
  paint.userData.room=1;
  paint.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>',
    '#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*.32;')};
  pivot.add(new T.Mesh(mergeGeometries(pieces),paint));
  if(!stall){
   const c=document.createElement('canvas');c.width=768;c.height=256;
   const g=c.getContext('2d');g.fillStyle='#102e39';g.fillRect(0,0,768,256);
   g.strokeStyle='#75bdb2';g.lineWidth=4;g.strokeRect(12,12,744,232);
   g.textAlign='center';g.fillStyle='#fffef2';g.font='bold 98px Arial';g.fillText(x<0?'MEN':'WOMEN',384,160);
   const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
   const plaque=new T.Mesh(new T.PlaneGeometry(width-.168,.37),new T.MeshBasicMaterial({map}));
   plaque.position.set(width/2,1.69,.036);pivot.add(plaque);
  }
  const angle=(stall?-1:1)*Math.PI/2;
  const hits=(u,v,a=pivot.rotation.y)=>{
   const dx=u-x,dz=v-z,t=T.MathUtils.clamp(dx*Math.cos(a)-dz*Math.sin(a),0,width);
   return Math.hypot(dx-t*Math.cos(a),dz+t*Math.sin(a))<.245;
  };
  pivot.rotation.y=angle;
  doors.push({name,pivot,angle,hits,x:x+width*.5,z,goal:angle,stall});
 }
 hinge('men’s door',-5.048,-10.699,1.156,false);
 hinge('women’s door',1.062,-10.699,1.156,false);
 for(const x of [-7.425,-5.975,-1.795,-.345,1.105])hinge('stall door',x-.66,-13.929,.979,true);
 const pour=new T.Group();G.add(pour);pour.name='Station pour';pour.visible=false;
 const cup=part(pour,new T.CylinderGeometry(.052,.036,.161,32,1,true),0xffffff,0,.08,0);
 cup.material.side=T.DoubleSide;
 part(pour,new T.TorusGeometry(.052,.003,8,32),0xffffff,0,.161,0).rotation.x=Math.PI/2;
 const stream=part(pour,new T.CylinderGeometry(.008,.01,1,12),0xffffff,0,0,0);
 const surface=part(pour,new T.CylinderGeometry(.047,.047,.005,32),0xffffff,0,0,0);
 const cubes=Array.from({length:4},(_,j)=>box(pour,0xc1e4f1,(j%2-.5)*.035,0,((j>>1)-.5)*.035,.025,.023,.025));
 let job=null;
 return {doors,pour,
  solid:(u,v)=>doors.some(d=>d.hits(u,v)),
  near:(u,v)=>doors.filter(d=>Math.abs(d.x-u)<(d.stall?.79:1.12)&&Math.abs(d.z-v)<(d.stall?1.51:1.94)),
  toggle(d){d.goal=d.goal===0?d.angle:0},
  fill(i,done){
   job={elapsed:0,done};const j=i%10;
   pour.position.set(-12.618,1.061,taps[j].z);pour.visible=true;
   cup.material.color.set(taps[j].bg);cup.material.emissive.copy(cup.material.color);
   for(const o of [stream,surface]){o.material.color.set(liquid[j]);o.material.emissive.copy(o.material.color)}
   cubes.forEach(o=>o.visible=i>=10);stream.visible=true;stream.scale.y=.33;
  },
  update(u,v,dt){
   for(const d of doors){
    const a=d.pivot.rotation.y;
    if(a===d.goal)continue;
    const next=a+T.MathUtils.clamp(d.goal-a,-3.3*dt,3.3*dt);
    // Subdivide motion so dropped frames cannot swing through a player.
    const n=Math.ceil(Math.abs(next-a)/.035);
    for(let i=1;i<=n;i++){
     const b=a+(next-a)*i/n;
     if(d.hits(u,v,b)){d.goal=d.goal===0?d.angle:0;break}
     d.pivot.rotation.y=b;
    }
   }
   if(!job)return;
   job.elapsed+=dt;const k=Math.min(1,job.elapsed/1.15),y=.014+.125*k;
   stream.visible=k<1;stream.scale.y=.339-y;stream.position.y=(.339+y)/2;
   surface.position.y=y;surface.scale.x=surface.scale.z=.75+.25*k;
   cubes.forEach((o,i)=>{o.position.y=y+.006;o.rotation.y=i+k});
   if(job.elapsed>=1.48){const {done}=job;job=null;pour.visible=false;done()}
  }
 };
}
