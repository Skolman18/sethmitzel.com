import {instruments} from '../bay-vehicles/dynamics.mjs';
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {chamfer} from './bay2/look/goods.js';
// The inside of the car, seen from the driver's seat. Built to fit each kind of car from its own measurements (KINDS in crash.js):
// dash with a live speed readout and the map on its screen, a wheel that turns, doors, seats, pillars, roof and mirror.
//   K: the kind, geo: its body, map: the canvas of the little map. eye: where his head is
const cache=new Map();
export function cockpit(n,K,geo,map){if(cache.has(n))return cache.get(n);
 const h=K.hood[2],R=K.roof,w=K.w*.90,d0=K.dr[0],d1=K.dr[1],d2=Math.max(d1+.2,K.dr[2]),cow=K.hood[1],g=new T.Group(),L=[],two=d2-d1<.5||K.top>45&&R<1.35,low=Math.max(.2,h-.72);
 // where the top of the windshield and the back of the cabin are
 let gy=0,zt=cow+.7,ze=d2;const P=geo.attributes.position,I=geo.attributes.id;for(let i=0;i<P.count;i++)if(Math.round(I.getX(i))%16===1)gy=Math.max(gy,P.getY(i));{let a=1e9,b=-1e9;for(let i=0;i<P.count;i++)if(Math.round(I.getX(i))%16===1&&P.getY(i)>gy-.09){a=Math.min(a,P.getZ(i));b=Math.max(b,P.getZ(i))}if(a<1e8){zt=a;ze=Math.max(d1+.5,Math.min(b,d2+.5))}}
 const sport=R<1.4, luxury=['lux','big','escalade','deville'].includes(n), electric=['ev','cyber','tesla'].includes(n);
 const C={soft:'#1c1d20',mid:'#2b2c30',seat:luxury?'#81563e':sport?'#33282b':electric?'#978f82':'#3a3937',seam:luxury?'#563523':sport?'#572329':electric?'#645f58':'#27272a',liner:'#a9a69e',trim:'#8d9195',wood:'#1a1b1d',carpet:'#141415'},put=(q,c)=>{q=q.index?q.toNonIndexed():q;for(const a in q.attributes)if(!/^(position|normal)$/.test(a))q.deleteAttribute(a);const k=new T.Color(c),a=new Float32Array(q.attributes.position.count*3);for(let i=0;i<a.length;i+=3){a[i]=k.r;a[i+1]=k.g;a[i+2]=k.b}q.setAttribute('color',new T.BufferAttribute(a,3));L.push(q)},
  box=(c,x,y,z,a,b,d,r=.015,rx=0,rz=0,ry=0)=>put(chamfer(a,b,d,Math.min(r,a/2.1,b/2.1,d/2.1)).rotateX(rx).rotateZ(rz).rotateY(ry).translate(x,y,z),c),bar=(c,A,B,r0,r1=r0,n=10)=>{const a=new T.Vector3(...A),d=new T.Vector3(...B).sub(a),q=new T.CylinderGeometry(r1,r0,d.length(),n);q.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.clone().normalize()));put(q.translate(a.x+d.x/2,a.y+d.y/2,a.z+d.z/2),c)};
 // the dash: one long shape with a rounded brow
 const lathe=(pts,x0,x1,c)=>{const s=new T.Shape(pts.map(q=>new T.Vector2(q[0],q[1]))),q=new T.ExtrudeGeometry(s,{depth:x1-x0,bevelEnabled:false,curveSegments:6});q.rotateY(-Math.PI/2);q.translate(x1,0,0);put(q,c)};
 const z0=cow-.02,zf=Math.max(d0+.16,cow+.42),t=h-.005;lathe([[z0,t-.03],[z0+.12,t+.005],[zf-.10,t+.03],[zf-.03,t+.022],[zf+.005,t-.008],[zf-.012,t-.05],[zf-.03,t-.06],[z0,t-.12]],-w,w,C.soft);lathe([[z0,t-.06],[zf-.03,t-.06],[zf+.035,t-.15],[zf+.03,t-.19],[z0,t-.19]],-w,w,C.mid);lathe([[z0,t-.19],[zf+.028,t-.19],[zf-.01,t-.40],[z0,t-.45]],-w,w,C.soft);
 box(C.trim,0,t-.168,zf+.036,w*1.9,.012,.012,.004,-.2);for(const x of[-w+.12,-.13,.13,w-.12]){box('#0c0d0e',x,t-.105,zf+.008,.13,.055,.02,.008,-.62);for(let i=0;i<4;i++)box(C.mid,x,t-.088-i*.012,zf+.016+i*.008,.12,.003,.012,.001,-.62)}
 const wx=-Math.min(.40,w*.46),ey=Math.min(R-.205,h+.42),up=ey-t>.31?1:0,wz=zf+.22,ez=Math.min(d1-.12,wz+.52);
 // in low cars the wheel drops until its rim clears the speed, unless the seat is so low that you read it through the wheel
 const see=ey+(t+.012-ey)*(ez-wz+.074)/(ez-zf+.055)-.152,wy=up?t-.045:see<t&&see>t-.17?see:t;
 // brow over the gauges, and the frame of the middle screen
 {const q=new T.CylinderGeometry(.165,.165,.16,24,1,true,-Math.PI/2,Math.PI).rotateX(Math.PI/2).scale(1,.55,1).translate(wx,t+.028+.03*up,zf-.03);put(q,C.soft);const u=q.clone().scale(1,1,1);const i=u.attributes.normal;for(let k=0;k<i.count;k++)i.setXYZ(k,-i.getX(k),-i.getY(k),-i.getZ(k));// Reverse triangle winding on the index buffer, keeping each normal paired with its vertex.
 const idx=u.index.array;
 for(let j=0;j<idx.length;j+=3){const v=idx[j+1];idx[j+1]=idx[j+2];idx[j+2]=v}
 u.deleteAttribute('color');put(u,'#0b0c0d')}
 box('#0a0b0c',0,t+.02,zf+.012,.27,.175,.022,.008,-.16);box(C.mid,0,t-.30,zf+.10,.24,.05,.34,.02,.5);
 // Knurled climate dials, indicator stripes and a recessed switch bank.
 for(const x of [-.087,0,.087]){
   const y=t-.211;
   bar(C.trim,[x,y,zf+.026],[x,y,zf+.054],.028,.027,24);
   bar(C.soft,[x,y,zf+.054],[x,y,zf+.058],.024,.024,24);
   box(x<0?'#68bde2':x>0?'#e86845':'#dddede',x,y+.016,zf+.059,.003,.009,.002,.0005);
   for(let j=-4;j<=4;j++){
     const a=j*.55;
     bar('#18191b',[x+.027*Math.sin(a),y+.027*Math.cos(a),zf+.036],[x+.027*Math.sin(a),y+.027*Math.cos(a),zf+.052],.0014,.0014,5);
   }
 }
 for(let j=-2;j<=2;j++){
   box(C.soft,j*.042,t-.258,zf+.04,.039,.018,.014,.003);
   box(j?'#81878a':'#dc5840',j*.042,t-.258,zf+.047,.012,.002,.002,.0005);
 }
 // console with the shifter and cup holders
 box(C.mid,0,low+.24,zf+.52,.22,.26,.86,.03);box(C.soft,0,low+.40,zf+.80,.20,.07,.36,.03);for(const z of[.36,.47])put(new T.CylinderGeometry(.038,.038,.004,18).translate(.05,low+.372,zf+z),'#060607');bar(C.trim,[-.04,low+.37,zf+.38],[-.04,low+.46,zf+.36],.009);put(new T.SphereGeometry(.026,14,10).scale(1,1.2,1).translate(-.04,low+.475,zf+.355),C.soft);
 // floor, pedals
 box(C.carpet,0,low,(zf+ze)/2,w*2,.04,ze-zf+1.3);box(C.carpet,0,(low+t)/2,z0+.06,w*2,t-low,.05,.01,-.2);for(const x of[-.06,.09])box('#4a4c4e',wx+x,low+.19,zf-.02,.06,.10,.015,.004,-.7);
 // doors with an armrest, a pull and a strip of trim
 for(const s of[-1,1]){for(const[a,b,k]of two?[[z0+.1,d1,1]]:[[z0+.1,d1,1],[d1+.05,d2,0]]){const m=(a+b)/2,l=b-a;box(C.soft,s*(w-.005),(low+t)/2-.02,m,.05,t-low+.02,l,.02);box(C.soft,s*(w-.02),t+.0,m,.10,.035,l,.016);box(C.seat,s*(w-.035),t-.13,m,.03,.13,l*.86,.014);box(C.trim,s*(w-.052),t-.21,m,.008,.012,l*.86,.003);box(C.mid,s*(w-.075),t-.27,m+l*.10,.09,.05,l*.52,.02);box(C.trim,s*(w-.058),t-.145,k?a+.36:a+.2,.014,.022,.10,.005);box('#0c0d0e',s*(w-.045),low+.17,m,.02,.17,l*.5,.02)}
  // pillars: windshield, middle, back
  const tx=Math.min(w*.80,w-.12);bar(C.liner,[s*(w-.035),t-.01,z0+.10],[s*tx,R-.085,zt+.05],.034,.03);if(!two)bar(C.liner,[s*(w-.02),t,d1+.02],[s*tx,R-.075,d1+.06],.042,.036);bar(C.liner,[s*(w-.03),t,Math.max(ze,d2)-.02],[s*tx,R-.085,ze-.08],.05);bar(C.liner,[s*tx,R-.085,zt+.05],[s*tx,R-.085,ze-.08],.034);
  box(C.liner,s*.34,R-.078,zt+.15,.36,.014,.15,.006,.10);if(!two)bar(C.liner,[s*(tx-.03),R-.12,d1-.32],[s*(tx-.03),R-.12,d1-.12],.010)}
 box(C.liner,0,R-.055,(zt+ze)/2,w*1.52,.03,ze-zt+.06,.012);
 // mirror
 box('#0c0d0e',0,R-.155,zt+.10,.235,.066,.022,.012,.12);bar('#0c0d0e',[0,R-.08,zt+.03],[0,R-.14,zt+.09],.008);
 // seats
 const seat=(x,z,wd,hd)=>{const y=low+.17,H=Math.min(.60,R-.30-y);box(C.seat,x,y+.06,z,wd,.15,.50,.05,-.06);box(C.seat,x,y+.075,z,wd*.62,.14,.46,.04,-.06);for(const s of[-1,1])box(C.seam,x+s*wd*.42,y+.09,z,.07,.15,.46,.03,-.06);box(C.seat,x,y+.10+H/2,z+.29,wd*.94,H,.13,.05,.2);box(C.seam,x,y+.12+H/2,z+.27,wd*.55,H*.86,.13,.04,.2);if(hd)for(const u of hd)box(C.seat,x+u,Math.min(R-.17,y+.20+H),z+.40,.25,.15,.09,.035,.15)};
 const sz=d1-.24;seat(wx,sz,.50,[0]);seat(-wx,sz,.50,[0]);if(!two)seat(0,Math.min(ze-.52,sz+1.0),w*1.72,[-w*.52,w*.52]);
 // One material for the merged cabin. Separate brushed silver from soft trim by vertex color.
 const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.78,envMapIntensity:.74});
 m.onBeforeCompile=shader=>{
   shader.vertexShader='varying vec3 dashPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n dashPoint=position;');
   shader.fragmentShader='varying vec3 dashPoint;\n'+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
     float silver=1.-smoothstep(.012,.035,distance(vColor.rgb,vec3(.266,.283,.301)));
     vec3 cell=dashPoint*360.;
     float grain=fract(dot(fract(floor(cell)*vec3(.1031,.11369,.13787)),vec3(31.7,17.3,27.1)))-.5;
     grain*=1.-smoothstep(.45,1.4,length(fwidth(cell)));
     diffuseColor.rgb*=1.+grain*.19;
     float roughnessFactor=mix(.76,.31,silver)+grain*.1;
   `).replace('#include <metalnessmap_fragment>','float metalnessFactor=.76*silver;');
 };
 const o=new T.Mesh(mergeGeometries(L),m);o.receiveShadow=true;g.add(o);
 // the wheel
 const W=new T.Group(),q=[],rim=new T.TorusGeometry(.182,.0155,12,44);L.length=0;put(rim,'#17181a');put(chamfer(.13,.10,.045,.02).translate(0,-.005,.0),'#1d1e21');for(const a of[0,Math.PI,-Math.PI/2])put(chamfer(.13,.032,.018,.007).translate(.115,0,0).rotateZ(a),a===-Math.PI/2?'#17181a':'#25272a');for(const s of[-1,1])put(chamfer(.032,.026,.006,.003).translate(s*.088,0,.012),C.trim);// Wheel thumb pads and inset stitching, merged into the rotating mesh.
 for(const s of [-1,1]){
   for(let i=-1;i<=1;i++)box('#121418',s*.088,i*.007,.016,.022,.005,.003,.001);
   for(let i=0;i<32;i++){
     const a=i*Math.PI/32;
     put(new T.CylinderGeometry(.00085,.00085,.009,4).rotateZ(a).translate(s*.174*Math.cos(a),s*.174*Math.sin(a),.0136),sport?'#c44b40':'#83786c');
   }
 }
 const wm=new T.Mesh(mergeGeometries(L),new T.MeshStandardMaterial({vertexColors:true,roughness:.55,envMapIntensity:.7}));wm.receiveShadow=true;W.add(wm);const tilt=new T.Group();tilt.position.set(wx,wy-.03,wz);tilt.rotation.x=-.42;tilt.add(W);g.add(tilt);{L.length=0;bar('#17181a',[wx,wy-.045,wz-.02],[wx,wy-.13,zf-.03],.03,.045);for(const s of[-1,1])bar('#17181a',[wx,wy-.07,wz-.06],[wx+s*.15,wy-.05,wz-.055],.007);g.add(new T.Mesh(mergeGeometries(L),m))}
 // gauges and screen
 const c=document.createElement('canvas');c.width=512;c.height=192;const k=c.getContext('2d'),tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;const face=new T.Mesh(new T.PlaneGeometry(.27,.10),new T.MeshBasicMaterial({map:tx,toneMapped:true}));face.position.set(wx,t+.055+.037*up,zf-.055);face.rotation.x=-.2;g.add(face);
 const mt=map?new T.CanvasTexture(map):null;if(mt){mt.colorSpace=T.SRGBColorSpace;mt.repeat.set(1,.62);mt.offset.set(0,.19)}const nav=new T.Mesh(new T.PlaneGeometry(.248,.154),new T.MeshBasicMaterial({map:mt,color:'#c9ced2'}));nav.position.set(0,t+.0215,zf+.0265);nav.rotation.x=-.16;g.add(nav);
 const mir=new T.Mesh(new T.PlaneGeometry(.215,.05),new T.MeshStandardMaterial({color:'#dfe6ea',metalness:1,roughness:.04,envMapIntensity:1.2}));mir.position.set(0,R-.157,zt+.1125);mir.rotation.x=.12;g.add(mir);
 g.traverse(q=>{q.frustumCulled=false;q.userData.keep=1});let last=-1,lt=0;
 const cluster={rpm:780,gear:0};
 const dial=mph=>{
   const rpm=Math.round(cluster.rpm/50)*50,gear=cluster.gear;
   const key=mph*10000+(gear+1)*500+rpm/50;
   if(key===last)return;last=key;k.fillStyle='#07090b';k.fillRect(0,0,512,192);const arc=(x,v,c)=>{k.lineWidth=11;k.lineCap='round';k.strokeStyle='#222a31';k.beginPath();k.arc(x,112,66,Math.PI*.8,Math.PI*2.2);k.stroke();
   k.lineWidth=3;k.strokeStyle='#818c94';
   for(let j=0;j<=12;j++){
     const a=Math.PI*(.8+1.4*j/12),dx=Math.cos(a),dy=Math.sin(a);
     k.beginPath();k.moveTo(x+76*dx,112+76*dy);k.lineTo(x+82*dx,112+82*dy);k.stroke();
   }
   k.lineWidth=11;k.strokeStyle=c;k.beginPath();k.arc(x,112,66,Math.PI*.8,Math.PI*(.8+1.4*Math.max(.004,Math.min(1,v))));k.stroke()};arc(92,mph/120,'#5cc8ff');arc(420,rpm/(electric?16000:7000),'#ff8a4a');k.fillStyle='#f3f6f8';k.textAlign='center';k.font='700 92px system-ui,sans-serif';k.fillText(mph,256,122);k.font='600 24px system-ui,sans-serif';k.fillStyle='#94a3ae';k.fillText('MPH',256,156);k.font='700 34px system-ui,sans-serif';k.fillStyle='#f3f6f8';k.fillText(gear<0?'R':electric||!gear?'D':'D'+gear,92,124);k.font='600 19px system-ui,sans-serif';k.fillStyle='#94a3ae';k.fillText(electric?'MOTOR':'RPM',420,104);k.fillStyle='#f3f6f8';k.font='600 26px system-ui,sans-serif';k.fillText(rpm,420,137);tx.needsUpdate=true};dial(0);
 // roof rack feet reach through the roof: from inside, the body is drawn without them
 const N=geo.index,CO=geo.attributes.color,keep=[],hi=i=>P.getY(i)>R-.25&&Math.round(I.getX(i))%16>1&&(!CO||CO.getX(i)<.02||Math.round(I.getX(i))%16===3);for(let i=0,n=N?N.count:P.count;i<n;i+=3){const a=N?N.getX(i):i,b=N?N.getX(i+1):i+1,c=N?N.getX(i+2):i+2;if(!(hi(a)&&hi(b)&&hi(c)))keep.push(a,b,c)}
 const body=new T.BufferGeometry();for(const a in geo.attributes)body.setAttribute(a,geo.attributes[a]);body.setIndex(keep);body.boundingSphere=geo.boundingSphere;body.boundingBox=geo.boundingBox;
 const r={g,body,eye:new T.Vector3(wx,ey,ez),set(st,mph,dt,speed){
   if(electric){
     cluster.gear=speed<-.08?-1:1;
     cluster.rpm=Math.abs(speed)*60*9/(2*Math.PI*K.r);
   }else instruments(cluster,speed,K.r,dt);
   W.rotation.z+=((st||0)*7-W.rotation.z)*(-Math.expm1(-dt*12));dial(mph);if(mt&&(lt+=dt)>.14){lt=0;mt.needsUpdate=true}}};cache.set(n,r);return r}
