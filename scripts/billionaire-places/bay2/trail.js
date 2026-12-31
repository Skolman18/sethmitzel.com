import {buildCrossing,surveyed} from '../../bay-junction/crossing.js';
import {roadX,roadW,roadY,SW,RN,RB} from './road.js';
import {plant,leafM} from './look/plants.js';
import {plantCotton} from '../../bay-trees/cottonwood.js';
import {oldDraws} from '../../bay-trees/dice.mjs';
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {buildBlocks,onBlock,blockSolid} from './blocks.js';
import {buildMeadows} from './meadows.js';
import {drawn as nwDrawn} from '../../bay-northwest/ground.js';
import {buildAround} from './around.js';
import {buildCircle,APRON} from '../../bay-north/circle.js';
// The real walk along Washington Street: a narrow worn asphalt path set back from the road, old cottonwoods in full leaf, summer grass, a rail fence, spruces and power lines
// traced from the aerial, south to north: [x, z]
const W=[[1204.8,-784],[1203.4,-845],[1198,-888],[1197.8,-917],[1199.2,-953],[1198.8,-1030],[1198.6,-1111],[1198.6,-1205],[1198.2,-1330],[1198.6,-1371],[1200.4,-1459],[1199,-1530],[1199.3,-1563],[1198.8,-1607],[1195.8,-1632],[1194.2,-1660],[1194.3,-1766],[1198.8,-1781],[1199.3,-1797],[1195.2,-1815],[1194,-1835],[1194.1,-2121],[1200.6,-2138],[1200.4,-2155],[1195,-2168],[1194.1,-2182],[1194.1,-2436]];
const N0=-2436,S0=-784,NA=-1793;
export const tx=z=>{if(z>=S0)return W[0][0];for(let i=1;i<W.length;i++)if(z>=W[i][1]){const a=W[i-1],b=W[i],t=(z-a[1])/(b[1]-a[1]);return a[0]+(b[0]-a[0])*t*t*(3-2*t)}return W.at(-1)[0]};
export const TRAIL=[];for(let z=S0;z>N0;z-=3)TRAIL.push([tx(z),z,5.1]);TRAIL.push([1194.1,N0,5.1]);
export {roadX} from './road.js';
// side streets and driveways that cross the path or meet the road: [z, west side, east side, half width]
export const SIDE=[[-866,1,1,4.6],[-943.6,1,0,2.3],[-1006,1,0,1.8],[-1076,1,0,3.6],[-1363,1,1,3.7],[-1537,0,1,4.6],[-1648,1,0,4.8],[-1788.8,1,1,5.4],[-2146,1,0,6.4],[-2289.1,0,1,5.4]];
const gap=(z,x,m=3)=>SIDE.some(s=>Math.abs(z-s[0])<s[3]+m&&(x<1211?s[1]:s[2]));
export const FX=1189.4,eastX=z=>z>-1664?1236:1224,westX=z=>z<-2158?1156:z<-1560?1183:1185;
const fenced=z=>z<-1290&&z>-1582&&!gap(z,1190,2);
export const trunks=[];
// the apartments and garage beside the path at the north end: x0, x1, z0, z1
export const APT=[[1158,1180,-2432,-2345.6],[1158,1180,-2338.6,-2230.4],[1089,1176,-2185,-2164.6]],GAR=[1149,1180,-2222,-2208];
export const onVerge=(x,z)=>onBlock(x,z)||z<-880&&z>N0&&x>=westX(z)&&x<=eastX(z);
export const blocked=(x,z)=>{if(z>-880||z<N0-9||x<1073||x>1280)return false;if(blockSolid(x,z))return true;if(Math.abs(x-FX)<.3&&fenced(z))return true;if(z<-2160)for(const b of[...APT,GAR])if(x>b[0]-.4&&x<b[1]+(b===GAR?.3:.5)&&z>b[2]-.4&&z<b[3]+.4)return true;for(const t of trunks)if(Math.abs(t[0]-x)<.8&&Math.abs(t[1]-z)<.8&&Math.hypot(t[0]-x,t[1]-z)<.65*t[2])return true;return false};
export function buildTrail(K,root){
 let s=77;const R=()=>(s=(s*16807)%2147483647)/2147483647,rr=(a,b)=>a+R()*(b-a),{std,cv,small}=K,G=new T.Group(),near=new T.Group();root.add(G);G.add(near);near.visible=false;near.userData.tog=1;
 const Y=5.1,mesh=(g,m,p=G,c=0)=>{const o=new T.Mesh(g,m);o.receiveShadow=true;o.castShadow=!!c;p.add(o);return o};
 const speck=(x,n,cols,a,b,w=512)=>{for(let i=0;i<n;i++){const u=R()*w,v=R()*w,r=rr(a,b);x.fillStyle=cols[R()*cols.length|0];for(const du of[0,w,-w])for(const dv of[0,w,-w])if(u+du>-9&&u+du<w+9&&v+dv>-9&&v+dv<w+9){x.beginPath();x.ellipse(u+du,v+dv,r,r*.55,R()*3,0,7);x.fill()}}};
 const leafT=cv(512,512,x=>{x.fillStyle='#8a7a5d';x.fillRect(0,0,512,512);speck(x,900,['rgba(60,48,32,.2)','rgba(200,184,140,.16)','rgba(104,112,58,.22)'],6,22);speck(x,6500,['#6d5a3e','#9c8a62','#b59a5c','#7b6440','#54452f','#a7813c'],1.6,4.2)},1);
 const grassT=(b,c)=>cv(512,512,x=>{x.fillStyle=b;x.fillRect(0,0,512,512);speck(x,700,c.map(q=>q+'44'),8,30);x.lineWidth=1.3;for(let i=0;i<9000;i++){const u=R()*512,v=R()*512;x.strokeStyle=c[R()*c.length|0];x.globalAlpha=.55;x.beginPath();x.moveTo(u,v);x.lineTo(u+rr(-4,4),v-rr(4,11));x.stroke()}x.globalAlpha=1},1);
 const asph=(b,cr)=>cv(512,512,x=>{x.fillStyle=b;x.fillRect(0,0,512,512);speck(x,7000,['rgba(255,250,235,.16)','rgba(20,20,24,.2)','rgba(160,150,130,.2)'],.7,2);x.lineCap='round';for(let i=0;i<cr;i++){let u=R()*512,v=R()*512;const a=R()<.5;x.strokeStyle='rgba(38,39,43,.6)';x.lineWidth=rr(1.5,5);x.beginPath();x.moveTo(u,v);for(let j=0;j<8;j++){u+=a?rr(-14,14):rr(8,30);v+=a?rr(8,30):rr(-12,12);x.lineTo(u,v)}x.stroke()}},1);
 const tm=t=>K.grain(std('#fff',{map:t,roughness:1,side:2})),M={leaf:tm(leafT),green:tm(grassT('#66803a',['#5a7431','#7c9446','#86974d','#4d6529'])),dry:tm(grassT('#93835c',['#a48f63','#7d6c49','#b39c6e','#6f7440','#8a6a4c'])),path:tm(asph('#77746d',5)),tan:tm(asph('#a89c8a',1)),road:tm(asph('#6d6c69',7))};Object.assign(M.green,{name:'grass'});M.dry.name='dry';M.leaf.name='bank';M.path.name='path';M.tan.name='asph';M.road.name='road';
 // strips that run along the road. Edges wander a little so nothing looks ruled
 const strip=(m,f0,f1,y0,y1,z0,z1,st=4,skip)=>{const v=[],u=[],ix=[];let n=0,ok=false;for(let z=z0;z>=z1-.01;z-=st){if(skip&&skip(z)){ok=false;continue}const a=f0(z),b=f1(z);v.push(a,y0,z,b,y1,z);u.push(a/5,z/5,b/5,z/5);if(ok)ix.push(n-2,n-1,n,n,n-1,n+1);n+=2;ok=true}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('uv',new T.Float32BufferAttribute(u,2));g.setIndex(ix);g.computeVertexNormals();const q=g.attributes.normal;for(let i=0;i<q.count;i++)if(q.getY(i)<0)q.setXYZ(i,-q.getX(i),-q.getY(i),-q.getZ(i));return mesh(g,m)};
 const tilt=(m,d=0)=>{const p=m.geometry.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,roadY(p.getZ(i))+d);p.needsUpdate=true;m.geometry.computeBoundingSphere();return m};
 const wob=(z,p,a)=>a*(Math.sin(z/3.1+p)+.6*Math.sin(z/1.37+p*2)),rw=z=>roadX(z)-roadW(z)-.05,re=z=>roadX(z)+roadW(z)+.05,c=q=>()=>q,A=-880,LW=-1560;
 for(const[a,b]of[[A,LW],[LW-.01,-2158],[-2158.01,N0]]){strip(M.green,c(westX((a+b)/2)),rw,Y+.01,Y+.01,a,b,6);strip(M.green,c(westX((a+b)/2)-7),c(westX((a+b)/2)),1.6,Y+.01,a,b,12)}
 strip(M.leaf,z=>tx(z)-2.7+wob(z,1,.35),z=>Math.min(rw(z)-1.6,tx(z)+7)+wob(z,3,.35),Y+.03,Y+.03,A,LW,2,z=>gap(z,1190,1));
 strip(M.leaf,c(1185),z=>tx(z)-3.4+wob(z,6,.4),Y+.02,Y+.02,A,-1290,2,z=>gap(z,1190,1));
 strip(M.dry,re,eastX,Y,Y-.12,A,-1664,8);strip(M.dry,eastX,z=>eastX(z)+9,Y-.12,1.6,A,-1664,12);strip(M.green,re,c(1224.5),Y,Y,-1664,N0,8);
 strip(M.green,re,z=>re(z)+2.4+wob(z,2,.4),Y+.03,Y+.02,A,N0,2);strip(M.green,c(1221.4),z=>1222.8+wob(z,5,.5),Y+.01,Y+.01,A,-1664,2);
 for(const[m,a,b]of[[M.path,S0,NA],[M.tan,NA,N0]])strip(m,z=>tx(z)-1.35+wob(z,4,.05),z=>tx(z)+1.35+wob(z,7,.05),Y+.06,Y+.06,a,b,2);
 tilt(strip(M.road,z=>roadX(z)-roadW(z)+wob(z,1,.04),z=>roadX(z)+roadW(z)+wob(z,6,.04),0,0,SW,RN,3));
 const wh=std('#e2dfd2',{roughness:.95,side:2,name:'paint'}),ye=std('#c9973a',{roughness:.95,side:2,name:'paint'}),noX=z=>SIDE.some(q=>Math.abs(z-q[0])<q[3]+1);for(const o of[-1,1])tilt(strip(wh,z=>roadX(z)+o*(roadW(z)-.4)-.06,z=>roadX(z)+o*(roadW(z)-.4)+.06,0,0,SW,RN,1,z=>noX(z)||Math.abs(z+866)<14),.015);for(const o of[-.17,.17])tilt(strip(ye,z=>roadX(z)+o-.06,z=>roadX(z)+o+.06,0,0,SW,RN,1,noX),.015);
 {const g=[];for(let z=-606;z>RN+4;z-=12)if(!noX(z))for(const o of[-1,1]){const p=new T.PlaneGeometry(.12,3);p.rotateX(-Math.PI/2);p.translate(roadX(z)+o*(roadW(z)-.3)/2,roadY(z)+.015,z);g.push(p)}mesh(mergeGeometries(g),wh)}
 // the roundabout at Burleigh, where the four lanes start: two circling lanes, a concrete apron and a planted island
 {const[x,z,r1,r0,y]=RB,ring=(m,a,b,h,t0=0,t1=6.2832,n=72)=>{const g=new T.RingGeometry(a,b,n,1,t0,t1-t0).rotateX(-Math.PI/2),u=g.attributes.uv,q=g.attributes.position;for(let i=0;i<u.count;i++)u.setXY(i,(q.getX(i)+x)/5,(q.getZ(i)+z)/5);g.translate(x,h,z);return mesh(g,m)},cn=std('#c9c5b9',{roughness:1,side:2,name:'conc'});
  buildCircle({std,cv,G});
  ring(ye,r0+APRON+.4,r0+APRON+.53,y+.045);
  // curb between the four streets. Angles run from east through north
  for(const[a,b]of[[.24,1.33],[1.81,2.9],[3.38,4.36],[5.06,6.04]]){ring(cn,r1,r1+.7,y+.05,a,b,18);ring(wh,r1-.35,r1-.23,y+.045,a,b,18)}
  const st=std('#a79c88',{roughness:1,name:'ledge'});for(let i=0;i<9;i++){const a=i*.7+.2,q=rr(1.2,2.6);rr(.45,.85)}
  const pl=[];for(let i=0;i<34;i++){const a=i*2.4,q=3.4+Math.sqrt(i/34)*5.2;pl.push([x+Math.cos(a)*q,y+.15,z+Math.sin(a)*q,R()*6,rr(.4,.75)])}}
 // side streets cross the path and drop off the far edge
 for(const[z,w,e,h]of SIDE)for(const[on,d]of[[w,-1],[e,1]])if(on&&z!==-866){const far=d<0?(z<-1560?1182:westX(z)-1):(z<-1664?1224:eastX(z)),x0=roadX(z)+d*(roadW(z)-.2),g=new T.PlaneGeometry(Math.abs(far-x0),h*2);g.rotateX(-Math.PI/2);g.translate((far+x0)/2,Y+.07,z);const u=g.attributes.uv,p=g.attributes.position;for(let i=0;i<u.count;i++)u.setXY(i,p.getX(i)/5,p.getZ(i)/5);mesh(g,M.road);if(d>0&&z< -1664)continue;const L=30,dy=2.2,l=Math.hypot(L,dy),r=new T.PlaneGeometry(l,h*2);r.rotateX(-Math.PI/2);r.rotateZ(-d*Math.atan2(dy,L));r.translate(far+d*L/2,Y+.07-dy/2,z);mesh(r,M.road)}
 const inst=(g,m,L,p=G,sh=1)=>{if(!L.length)return;const o=new T.InstancedMesh(g,m,L.length),d=new T.Object3D();L.forEach((a,i)=>{d.position.set(a[0],a[1],a[2]);d.rotation.set(a[5]||0,a[3]||0,a[6]||0);d.scale.setScalar(a[4]||1);d.updateMatrix();o.setMatrixAt(i,d.matrix);if(a[7])o.setColorAt(i,new T.Color(a[7]))});o.castShadow=!!sh;o.receiveShadow=true;if(g.userData.lo)Object.assign(o.userData,{lo:g.userData.lo,cell:120,hi:30,air:9e9,far:640});p.add(o);o.computeBoundingSphere()};
 // cottonwoods: big grey leaning trunks, bare lower limbs and full green summer leaves
 const V=(x,y,z)=>new T.Vector3(x,y,z),UP=V(0,1,0),limb=(a,b,r0,r1,n)=>{const d=b.clone().sub(a),g=new T.CylinderGeometry(r1,r0,d.length(),n,1,true);{const U=g.attributes.uv,q=Math.max(.55,Math.round(5.7*r0)*1.1);for(let i=0;i<U.count;i++)U.setXY(i,U.getX(i)*q,U.getY(i)*d.length());}g.applyMatrix4(new T.Matrix4().compose(a.clone().lerp(b,.5),new T.Quaternion().setFromUnitVectors(UP,d.normalize()),V(1,1,1)));return g};
 const bark=cv(128,256,(x,w,h)=>{x.fillStyle='#8a8174';x.fillRect(0,0,w,h);for(let i=0;i<420;i++){x.strokeStyle=['#5f574c','#a39a8b','#6e655a','#4b443b'][R()*4|0];x.lineWidth=rr(1,3.4);x.globalAlpha=.7;const u=R()*w,v=R()*h;x.beginPath();x.moveTo(u,v);x.lineTo(u+rr(-5,5),v+rr(12,44));x.stroke()}},1);bark.repeat.set(3,3);
 const nm=(n,m)=>(m.name=n,m),leaf=cv(256,256,(x,w,h)=>{x.clearRect(0,0,w,h);x.strokeStyle='#5d5446';x.lineWidth=2;for(let i=0;i<9;i++){const a=i*.7+R();x.beginPath();x.moveTo(128,128);x.lineTo(128+Math.cos(a)*105,128+Math.sin(a)*105);x.stroke()}for(let i=0;i<150;i++){const a=R()*7,r=Math.sqrt(R())*112;x.fillStyle=['#8c9440','#a59a3e','#75853a','#b99a35','#66782f','#9aa04c'][R()*6|0];x.beginPath();x.ellipse(128+Math.cos(a)*r,128+Math.sin(a)*r,rr(4,7.5),rr(3,5),a,0,7);x.fill()}});
 // (these numbers were once drawn for the old trees: they are still drawn, so that everything after them stays in its place)
 for(const k of[0,1,2])for(let i=oldDraws(k,small);i--;)R();
 const spots=[[],[],[]],put=(x,z,sc)=>{const k=R()*3|0,a=R()*6.3;if(surveyed(x,z))return;spots[k].push([x,Y-.05,z,a,sc]);trunks.push([x,z,sc])};
 const f=small?1.6:1,row=(z0,z1,a,b,lo,hi,s0,s1,side)=>{for(let z=z0;z>z1;z-=rr(lo,hi)*f)if(!gap(z,side,2.5)){const u=a(z),v=b(z);if(v>u)put(rr(u,v),z,rr(s0,s1))}};
 row(-1292,-1585,c(FX+.8),z=>tx(z)-2.2,9,17,.85,1.3,1190);row(-1292,-1556,z=>tx(z)+2.3,z=>rw(z)-3,14,30,.8,1.25,1190); // big ones along the fence
 row(-886,-1288,c(1186),z=>tx(z)-3.6,4,8,.7,1.25,1190);row(-890,-1288,z=>tx(z)+3,z=>rw(z)-3.6,45,90,.6,.9,1190); // the woods
 row(-888,-1530,c(1225.5),c(1235.5),4,8,.65,1.2,1230);row(-1550,-1655,c(1225),c(1235),14,30,.6,1,1230);
 row(-1560,-1640,c(1184.5),c(1188),22,40,.6,.9,1190);
 // bare ground around them, but not over the path, the road or the walk
 const wild=(x,z)=>Math.max(0,Math.min(1,(Math.abs(x-tx(z))-1.45)/.5,x<roadX(z)?(rw(z)-x-.3)/.5:(x-re(z)-.3)/.5));
 {const L=[];spots.forEach(q=>q.forEach(a=>{R();L.push([a[0],a[1],a[2],a[3],a[4]*.72])}));plantCotton(L,G,leafM,wild)}
 let brushG,SHOW;
 // brush under the trees
 {const q=[];for(let i=0;i<16;i++){const p=new T.PlaneGeometry(rr(1.1,1.8),rr(1.1,1.8)),a=R()*6.3,h=R();p.rotateX(rr(-.6,.6));p.rotateY(R()*6);p.translate(Math.cos(a)*(1.3-h*.7),.5+h*1.7,Math.sin(a)*(1.3-h*.7));q.push(p)}const g=brushG=mergeGeometries(q),L=[],cl=['#a8d088','#c8e0a0','#90b878','#e8dc98','#b0c890'];const add=(x0,x1,z0,z1,n)=>{for(let i=0;i<n/f;i++){const z=rr(z0,z1),x=rr(x0,x1);if(!gap(z,x<1211?1190:1230,2.5))L.push([x,Y-.1,z,R()*6,rr(.6,1.3),0,0,cl[R()*5|0]])}};add(1185.4,1193.8,-1286,-886,340);add(1227,1236,-1528,-886,300);add(1227,1235,-1655,-1550,10);plant('shrub',L.map(a=>[a[0],a[1],a[2],a[3],a[4]*1.25]),G)}
 let spruce;const later=[];
 // spruces in a row behind the fence
 {const g=[];for(let i=0;i<8;i++){const t=i/8,q=new T.ConeGeometry(1.5*(1-t)+.18,1.15,11,1,true),p=q.attributes.position;for(let j=0;j<p.count;j++)if(p.getY(j)<0){const m=j%2?1.12:.8;p.setXYZ(j,p.getX(j)*m,p.getY(j)-(j%2?.12:0),p.getZ(j)*m)}q.rotateY(i*.9);q.translate(0,.75+i*.52,0);g.push(q)}g.push(new T.CylinderGeometry(.1,.14,.6,6).translate(0,.25,0));const G2=mergeGeometries(g);G2.computeVertexNormals();const L=[],sp=spruce=(x,z,s0=.7,s1=1.2,y=Y)=>{const o=[x+rr(-.4,.4),y-.05,z,R()*6,rr(s0,s1),0,0,['#4c6656','#567263','#41594a','#60796d'][R()*4|0]];if(!nwDrawn(x,z))L.push(o)};for(let z=-1380;z>-1508;z-=rr(5,7))sp(1186.4,z);for(let z=-1298;z>-1350;z-=rr(5,7))sp(1186.8,z);for(let z=-1561;z>-1583;z-=5.5)sp(1184.6,z);sp(1187.2,-1620.3);sp(1190.8,-1598.8);sp(1183.8,-1594.4);sp(1178.7,-1594);sp(1189,-1240);sp(1188,-1120);later.push(()=>plant('spruce',L.map(a=>[a[0],a[1],a[2],a[3],a[4]]),G))}
 // split rail fence
 {const bx=(x,y,z,w,h,d)=>new T.BoxGeometry(w,h,d).translate(x,y,z),g=mergeGeometries([bx(0,.6,0,.14,1.25,.14),bx(.02,.4,-1.35,.05,.13,2.75),bx(-.02,.74,-1.35,.05,.13,2.75),bx(.02,1.08,-1.35,.05,.13,2.75)]),L=[];for(let z=-1290;z>-1590;z-=2.7)if(fenced(z)&&fenced(z-2.7))L.push([FX,Y,z,0,1,0,0,['#7a4a2e','#84543a','#6f452c'][R()*3|0]]);inst(g,std('#fff',{roughness:1}),L)}
 // power line on the east side
 {const P=[],bx=(x,y,z,w,h,d,r=0)=>new T.BoxGeometry(w,h,d).rotateZ(r).translate(x,y,z),g=mergeGeometries([new T.CylinderGeometry(.11,.17,10.4,7).toNonIndexed().translate(0,5,0),...[bx(0,9.7,0,2.5,.13,.11),bx(-.5,9.3,.08,1.25,.07,.05,-.72),bx(.5,9.3,.08,1.25,.07,.05,.72),...[-1.15,-.55,.55,1.15].map(x=>bx(x,9.86,0,.09,.2,.09))].map(q=>q.toNonIndexed())]);for(let z=-890;z>-2430;z-=56){let q=z;while(gap(q,1230,2.5))q-=1;P.push([1222.9,Y-.1,q])};inst(g,std('#7d6a55',{roughness:1}),P);const v=[];for(let i=1;i<P.length;i++)for(const x of[-1.15,-.55,.55,1.15,0])for(let j=0;j<10;j++)for(const t of[j/10,(j+1)/10])v.push(P[i][0]+x,Y+(x?9.85:7.4)-1.1*4*t*(1-t),P[i-1][2]+(P[i][2]-P[i-1][2])*t);const w=new T.BufferGeometry();w.setAttribute('position',new T.Float32BufferAttribute(v,3));G.add(new T.LineSegments(w,new T.LineBasicMaterial({color:'#4a4d52',transparent:true,opacity:.6})))}
 // tall pole line west of the path at the north end, with the lower crossarm
 {const P=[],bx=(x,y,z,w,h,d,r=0)=>new T.BoxGeometry(w,h,d).rotateZ(r).translate(x,y,z).toNonIndexed(),X=1188.6;for(let z=-1812;z>-2435;z-=62)P.push([X,Y-.1,gap(z,1190,2)?z+9:z]);const at=[[.75,18],[-.75,16.6],[.75,15.2],[0,19.4],[-1.3,11.7],[-.6,11.7],[.6,11.7],[1.3,11.7]];inst(mergeGeometries([new T.CylinderGeometry(.13,.24,19.6,8).translate(0,9.7,0).toNonIndexed(),bx(.4,18,0,.8,.1,.1),bx(-.4,16.6,0,.8,.1,.1),bx(.4,15.2,0,.8,.1,.1),bx(0,11.5,0,2.9,.14,.12),bx(-.55,11.1,.08,1.3,.07,.05,-.7),bx(.55,11.1,.08,1.3,.07,.05,.7)]),std('#7b6752',{roughness:1}),P);const v=[];for(let i=1;i<P.length;i++)for(const[x,y]of at)for(let j=0;j<10;j++)for(const t of[j/10,(j+1)/10])v.push(X+x,Y+y-1.3*4*t*(1-t),P[i-1][2]+(P[i][2]-P[i-1][2])*t);const w=new T.BufferGeometry();w.setAttribute('position',new T.Float32BufferAttribute(v,3));G.add(new T.LineSegments(w,new T.LineBasicMaterial({color:'#4a4d52',transparent:true,opacity:.6})))}
 // three-story apartments: tan siding, grey-green top floor, white balconies under small gables
 {const lap=(x,y,w,h,b,d)=>{x.fillStyle=b;x.fillRect(0,y,w,h);x.fillStyle=d;for(let i=0;i<h;i+=7)x.fillRect(0,y+i,w,1.6)},win=(x,u,v,w,h)=>{x.fillStyle='#f4f3ee';x.fillRect(u-5,v-5,w+10,h+10);x.fillStyle='#3c4a53';x.fillRect(u,v,w,h);x.fillStyle='rgba(205,222,232,.4)';x.fillRect(u,v,w/2-2,h*.55);x.fillStyle='#f4f3ee';x.fillRect(u+w/2-2,v,4,h)};
  const face=k=>cv(512,512,x=>{lap(x,0,512,172,'#6f746e','#5e635d');lap(x,172,512,312,'#cdc4b1','#b8ae9a');x.fillStyle='#efece3';x.fillRect(0,168,512,9);x.fillStyle='#8d7f70';x.fillRect(0,474,512,38);for(let i=0;i<90;i++){x.fillStyle=['#a39483','#776a5c','#94867a','#b0a292'][R()*4|0];x.fillRect(R()*512,474+R()*30,18+R()*26,8)}for(let f=0;f<3;f++){const v=52+f*160;if(k){win(x,60,v,66,84);win(x,212,v-6,92,116);win(x,392,v,66,84)}else{win(x,120,v,76,72);win(x,330,v,76,72)}}},1);
  const FA=face(1),FB=face(0),H=9.4,roofM=std('#3b4046',{roughness:.95,side:2}),white=std('#eeece6',{roughness:.9}),gab=std('#d9d7cf',{roughness:1,side:2}),bay=9.4;
  const wall=(a,b,tx0,n)=>{const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz),g=new T.PlaneGeometry(l,H),m=new T.Matrix4().makeRotationY(Math.atan2(-dz,dx)).setPosition((a[0]+b[0])/2,Y+H/2,(a[1]+b[1])/2);const u=g.attributes.uv;for(let i=0;i<u.count;i++)u.setX(i,u.getX(i)*n);g.applyMatrix4(m);const o=mesh(g,std('#fff',{map:tx0,roughness:.95,side:2}),G,1)};
  const hip=(x0,x1,z0,z1,h,e)=>{x0-=e;x1+=e;z0-=e;z1+=e;const ns=z1-z0>x1-x0,m=Math.min(x1-x0,z1-z0)/2,y=Y+H,a=ns?[(x0+x1)/2,y+h,z0+m]:[x0+m,y+h,(z0+z1)/2],b=ns?[(x0+x1)/2,y+h,z1-m]:[x1-m,y+h,(z0+z1)/2],p=[[x0,y,z0],[x1,y,z0],[x1,y,z1],[x0,y,z1]],v=[],t=(...q)=>q.forEach(w=>v.push(...w));if(ns){t(p[0],a,p[1]);t(p[1],a,b,p[1],b,p[2]);t(p[2],b,p[3]);t(p[3],b,a,p[3],a,p[0])}else{t(p[0],a,b,p[0],b,p[1]);t(p[1],b,p[2]);t(p[2],b,a,p[2],a,p[3]);t(p[3],a,p[0])}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.computeVertexNormals();mesh(g,roofM,G,1)};
  const bal=[],gb=[],rf=[],B=(x,y,z,w,h,d)=>new T.BoxGeometry(w,h,d).translate(x,y,z);
  for(const y of[3.05,6.2]){bal.push(B(0,y,.85,3.4,.18,1.7),B(0,y+1.05,1.66,3.4,.07,.07),B(-1.68,y+1.05,.85,.07,.07,1.6),B(1.68,y+1.05,.85,.07,.07,1.6));for(let i=0;i<=11;i++)bal.push(B(-1.65+i*.3,y+.55,1.66,.03,1,.03))}for(const x of[-1.6,1.6])bal.push(B(x,4.6,1.62,.16,9.3,.16));
  {const s=new T.Shape([[-2.3,0],[0,1.75],[2.3,0]].map(a=>new T.Vector2(...a)));gb.push(new T.ShapeGeometry(s).translate(0,H-.05,1.5));for(const d of[-1,1]){const q=new T.PlaneGeometry(3.15,5);q.rotateX(-Math.PI/2);q.rotateZ(-d*.65);q.translate(d*1.24,H+.86,-.7);rf.push(q)}}
  const BL=[],rowB=(a,b,n,ry)=>{for(let i=0;i<n;i++){const t=(i+.5)/n;BL.push([a[0]+(b[0]-a[0])*t,Y,a[1]+(b[1]-a[1])*t,ry])}};
  for(const[x0,x1,z0,z1]of APT){const ns=z1-z0>x1-x0,n=Math.round((ns?z1-z0:x1-x0)/bay);wall([x1,z1],[x1,z0],ns?FA:FB,ns?n:2);wall([x0,z0],[x0,z1],ns?FA:FB,ns?n:2);wall([x0,z1],[x1,z1],ns?FB:FA,ns?2:n);wall([x1,z0],[x0,z0],ns?FB:FA,ns?2:n);hip(x0,x1,z0,z1,4,.6);if(ns)rowB([x1,z0],[x1,z1],n,Math.PI/2);else rowB([x0,z1],[x1,z1],n,0)}
  inst(mergeGeometries(bal),white,BL);inst(mergeGeometries(gb),gab,BL);inst(mergeGeometries(rf),roofM,BL);
  {const[x0,x1,z0,z1]=GAR,l=x1-x0,d=z1-z0,g=[B((x0+x1)/2,Y+1.4,(z0+z1)/2,l,2.8,d)];mesh(mergeGeometries(g),std('#cdc4b1',{roughness:1}),G,1);const s=new T.Shape([[-d/2-.4,0],[0,2.6],[d/2+.4,0]].map(a=>new T.Vector2(...a))),q=new T.ExtrudeGeometry(s,{depth:l+.6,bevelEnabled:false});q.rotateY(Math.PI/2);q.translate(x0-.3,Y+2.8,(z0+z1)/2);mesh(q,roofM,G,1);const w=[];for(let x=x0+2.4;x<x1-1;x+=4.2)w.push(B(x,Y+1.15,z1+.02,2.9,2.3,.08));mesh(mergeGeometries(w),white)}
  // young trees and low shrubs along the balconies
  const T1=[];for(let z=-2425;z<-2234;z+=9.4)if(Math.abs(z+2342)>5)T1.push([1183.6+rr(-.4,.4),Y,z,R()*6,rr(.26,.36),0,0,['#ffd0a0','#ffffff','#e0a890','#d8f0c0'][R()*4|0]]);plant('ash',T1.map(a=>[a[0],a[1],a[2],a[3],a[4]*2.2]),G)}
 // concrete at the crossings, a walk line across each side street
 {const g=[],l=[],yb=[],P=(x,z,w,d,y)=>new T.PlaneGeometry(w,d).rotateX(-Math.PI/2).translate(x,y,z);for(const[z,w,,h]of SIDE)if(w&&h>3&&z!==-866){for(const d of[-1,1]){const q=z+d*(h+1.7);g.push(P(tx(q),q,2.9,3.4,Y+.075));if(h>5)yb.push(P(tx(z+d*(h+.4)),z+d*(h+.4),2.5,.6,Y+.09))}if(h>5)for(const d of[-1.5,1.5])l.push(P(tx(z)+d,z,.14,h*1.9,Y+.095))}mesh(mergeGeometries(g),std('#c6c2b6',{roughness:1}));mesh(mergeGeometries(l),wh);mesh(mergeGeometries(yb),ye)}
 buildCrossing(G,M,wh,ye,std);
 buildBlocks({std,cv,mesh,inst,strip,M,Y,R,rr,spruce,brush:brushG,G});
 // signs
 {const post=[],sg=(x,z,ry,y,w,h,draw,W=256,HH=128)=>{const t=cv(W,HH,draw),o=mesh(new T.PlaneGeometry(w,h),std('#fff',{map:t,alphaTest:.5,roughness:.7}),G,1);o.position.set(x,Y+y,z);o.rotation.y=ry;const bk=h<.4?mesh(new T.PlaneGeometry(w,h).rotateY(Math.PI),o.material,o):mesh(w===h?new T.CircleGeometry(w*.49,8,.3927).rotateY(Math.PI):new T.PlaneGeometry(w,h).rotateY(Math.PI),std('#9ba0a3',{roughness:.6,metalness:.3}),o);bk.position.z=-.012;if(!post.some(p=>p[0]===x&&p[1]===z))post.push([x,z,y+h/2])},txt=(bg,fg,L,f=54)=>(x,w,h)=>{x.fillStyle=bg;x.fillRect(0,0,w,h);x.strokeStyle=fg;x.lineWidth=5;x.strokeRect(6,6,w-12,h-12);x.fillStyle=fg;x.textAlign='center';x.textBaseline='middle';x.font=`700 ${f}px Arial`;L.forEach((s,i)=>x.fillText(s,w/2,h*(i+.5)/L.length+3))},stop=(x,w)=>{x.clearRect(0,0,w,w);for(const[r,c]of[[.5,'#f4f3ee'],[.46,'#b3262d']]){x.fillStyle=c;x.beginPath();for(let i=0;i<8;i++)x.lineTo(w/2+Math.cos(i*.7854+.3927)*w*r,w/2+Math.sin(i*.7854+.3927)*w*r);x.fill()}x.fillStyle='#f4f3ee';x.font='700 76px Arial';x.textAlign='center';x.textBaseline='middle';x.fillText('STOP',w/2,w/2+4)};
  buildMeadows({K:K.K,std,inst,mesh,M,R,rr,spruce,brush:brushG,small,sg,txt,stop,G});SHOW=buildAround({K:K.K,std,mesh,M,R,rr,small,sg,txt,inst,G});later.forEach(f=>f());
  sg(1202.6,-1796.6,Math.PI,2.3,.62,.5,txt('#1d6b45','#fff',['BIKE','ROUTE'],56),256,200);sg(1197.2,-2135.6,Math.PI,2.3,.62,.5,txt('#1d6b45','#fff',['BIKE','ROUTE'],56),256,200);sg(1197.2,-2135.6,Math.PI,1.7,.62,.6,txt('#f4f3ee','#222',['NO MOTOR','VEHICLES'],46),256,240);
  sg(1221.9,-985,0,2.1,.62,.78,txt('#f4f3ee','#222',['SPEED','LIMIT','40'],54),200,250);
  mesh(mergeGeometries(post.map(([x,z,h])=>new T.BoxGeometry(.06,h,.05).translate(x,Y+h/2,z-.04))),std('#8b8f92',{roughness:.6,metalness:.4}),G,1);
  mesh(mergeGeometries([new T.BoxGeometry(.12,1.05,.12).translate(1204.7,Y+.52,-940.2),new T.BoxGeometry(.9,.1,.12).translate(1204.8,Y+1.05,-940.2)]),std('#7d5f40',{roughness:1}),G,1);mesh(new T.CapsuleGeometry(.13,.36,3,8).rotateX(Math.PI/2).rotateY(Math.PI/2).translate(1205.05,Y+1.26,-940.2),std('#23262a',{roughness:.6}),G,1)}
 // tall dry grass and short green tufts, only drawn while walking
 {const tuft=(n,h,w,l)=>{const v=[],nn=[];for(let i=0;i<n;i++){const a=R()*6.3,r=R()*w,x=Math.cos(a)*r,z=Math.sin(a)*r,b=R()*6.3,H=h*rr(.6,1.1),q=.018;v.push(x-Math.cos(b)*q,0,z-Math.sin(b)*q,x+Math.cos(b)*q,0,z+Math.sin(b)*q,x+rr(-l,l),H,z+rr(-l,l));for(let j=0;j<3;j++)nn.push(0,1,0)}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('normal',new T.Float32BufferAttribute(nn,3));return g},m=std('#fff',{roughness:1,side:2}),D=[],S=[];
  const n=small?2200:7000;for(let i=0;i<n;i++){const z=rr(-884,-1660),x=R()<.75?rr(1223,1235.5):rr(1221.4,1223);if(!gap(z,1230,1))D.push([x,Y-.1,z,R()*6,rr(.7,1.4),0,0,['#c4ab68','#b09a55','#cdb87c','#a8924e','#8f9a4c'][R()*5|0]])}
  for(let i=0;i<n;i++){const z=rr(-884,-2430),q=R(),t=tx(z),x=q<.4?t-1.5-R()*.5:q<.7?t+1.5+R()*.4:q<.9||!fenced(z)?rw(z)-rr(.1,1.8):FX+rr(-.5,.5);if(!gap(z,1190,1))S.push([x,Y,z,R()*6,rr(.6,1.2),0,0,['#6d8a3c','#7f9647','#5b7530','#96924f'][R()*4|0]])}
  // split into short runs so only the stretch in view is drawn
  for(const[L,g]of[[D,tuft(18,.62,.4,.16)],[S,tuft(12,.17,.22,.07)]]){const B={};L.forEach(a=>(B[a[2]/90|0]=B[a[2]/90|0]||[]).push(a));for(const k in B)inst(g,m,B[k],near,0)}
  // loose leaves on the path
  const lf=new T.PlaneGeometry(.09,.06).rotateX(-Math.PI/2),C={};for(let i=0;i<(small?150:450);i++){const z=rr(-884,-1560),a=[tx(z)+(R()<.7?Math.sign(R()-.5)*rr(.5,1.7):rr(-1,1)),Y+.075,z,R()*6,rr(.7,1.5),rr(-.2,.2),0,['#7d9446','#8b8a4a','#6c8540','#a3924c'][R()*4|0]];(C[z/90|0]=C[z/90|0]||[]).push(a)}for(const k in C)inst(lf,m,C[k],near,0)}
 const setNear=v=>near.visible=v;setNear.show=SHOW;return setNear}
