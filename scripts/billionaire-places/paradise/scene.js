import * as T from 'three';
import {mergeGeometries,mergeVertices} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {makeKit,rnd,rr,reseed} from '../kit.js';
import {homeTypes} from './homes.js';
import P from './plan.json';
// Paradise Valley, a real neighborhood under construction. Streets, lots, lake and park follow the developer's public plan, traced by trace.py.
// Same frame as Sibley Bay: x east, z south, metres, y=0 is the river there.
export {LON,LAT} from '../bay2/scene.js';
export const Y=5.15,WL=3.75,C=[1810,0,-1895],X0=1206,X1=2420,Z0=-2496,Z1=-1254;
// Keep the surveyed parcel outline for the map. The ground underneath extends
// to the neighboring pavement. Use the same boundary for road clipping, the
// terrain mask, collision heights and the outside slope, including the inset lot.
const surface = [
 [1223,-2436],[1251,-2468.1],[2015,-2468.1],
 ...P.site.slice(5,15),
 [1226.3,-1664],[1223,-1664],
 [1223,-2090],[1278,-2090],[1278,-2147],[1223,-2147]
];
const V=a=>a.map(p=>new T.Vector2(...p)),SITE=V(surface),LAKE=V(P.lake);
const inP=(x,z,Q)=>{let c=false;for(let i=0,j=Q.length-1;i<Q.length;j=i++){const a=Q[i],b=Q[j];if((a.y>z)!==(b.y>z)&&x<(b.x-a.x)*(z-a.y)/(b.y-a.y)+a.x)c=!c}return c};
const edge=(x,z,Q)=>{let m=1e9;for(let i=0,j=Q.length-1;i<Q.length;j=i++){const a=Q[j],b=Q[i],dx=b.x-a.x,dz=b.y-a.y,t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.y)*dz)/(dx*dx+dz*dz||1)));m=Math.min(m,Math.hypot(a.x+dx*t-x,a.y+dz*t-z))}return m};
const ss=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t)};
// the real height of Burleigh Avenue, read off the real ground, so the north side ties in
const BU=[[1200,4.75],[1300,4.77],[1400,4.4],[1500,3.85],[1600,3.7],[1700,3.95],[1800,3.94],[1900,3.7],[2000,3.62]],bur=x=>{for(let i=1;i<BU.length;i++)if(x<BU[i][0]){const a=BU[i-1],b=BU[i];return a[1]+(b[1]-a[1])*Math.max(0,(x-a[0])/(b[0]-a[0]))}return 3.62};
// Meet the modeled E Burleigh roadway, which sits above the original
// survey. Ease into it beyond the north row of lots without raising buildings.
const northGrade=[[1212,5.4],[1275,5.3],[1320,5.2],[1364,5],[1409,4.9],[1453,4.9],[1470,4.8],[1502,4.7],[1565,4.6],[1614,4.5],[1701,4.5],[1744,4.4],[1830,4.3],[1874,4.2],[1917,4.3],[1960,4.2],[1987,4.1],[2015,4.1]];
const base=(x,z)=>{
 if(z>-2412)return Y;
 const y=Y+(bur(x)+.12-Y)*ss((-2412-z)/44);
 if(z>=-2444)return y;
 const i=northGrade.findIndex(a=>a[0]>=x);
 const [a,h]=northGrade[Math.max(0,i<0?northGrade.length-2:i-1)];
 const [b,k]=northGrade[i<0?northGrade.length-1:Math.max(1,i)];
 const road=h+(k-h)*Math.max(0,Math.min(1,(x-a)/(b-a)));
 return y+(road-y)*ss((-2444-z)/23);
};
const inside=(x,z)=>x>X0&&x<X1&&z>Z0&&z<Z1&&inP(x,z,SITE);
export const H=(x,z)=>x>1335&&x<1606&&z>-2230&&z<-1780&&inP(x,z,LAKE)?Y-Math.min(3.4,edge(x,z,LAKE)*.3):base(x,z);
export const ground=(x,z)=>inside(x,z)?Math.min(H(x,z),WL)-.8:null;
export const top=(x,z)=>inside(x,z)?Math.max(H(x,z),WL):null;
let GR;export const roof=(x,z)=>{if(!GR){const c=document.createElement('canvas'),w=c.width=(X1-X0)/2|0,h=c.height=(Z1-Z0)/2|0,k=c.getContext('2d',{willReadFrequently:true});k.setTransform(.5,0,0,.5,-X0/2,-Z0/2);const b=(q,W,D,f)=>{k.save();k.translate(q[0],q[1]);k.rotate(-q[2]);k.fillStyle=f;k.fillRect(-W/2,-D/2,W,D);k.restore()};P.homes.forEach(q=>b(q,17,16,'rgb(12,0,0)'));P.twins.forEach(q=>b(q,19,17,'rgb(12,0,0)'));P.big.forEach(q=>{k.fillStyle=`rgb(${q[0]==='m'&&q[1]>700?15:9},0,0)`;k.beginPath();q[2].forEach((p,i)=>i?k.lineTo(...p):k.moveTo(...p));k.fill()});k.fillStyle='rgb(9,0,0)';k.fillRect(1384,-2433,46,25);const d=k.getImageData(0,0,w,h).data;GR=(x,z)=>{const a=(x-X0)>>1,e=(z-Z0)>>1;return a<0||e<0||a>=w||e>=h?0:d[(e*w+a)*4]}}const v=GR(x,z);return v?Y+v+1.5:0};
export const DRIVES=[[[1454.8,-2396],[1437,-2396]],[[1454.8,-2312],[1437,-2312]],[[1342,-2288.9],[1342,-2307]],[[1428,-2288.8],[1428,-2307]],[[1338,-2288.9],[1338,-2270]],[[1434,-2288.8],[1434,-2270]],[[1455.6,-2227],[1436,-2227]],[[1454.8,-2369.5],[1475,-2369.5]],[[1508,-2288.6],[1508,-2306]],[[1638,-2288.4],[1638,-2306]],[[1870.2,-2320],[1851,-2320]],[[1712,-2288.2],[1712,-2269]],[[1870.2,-2211],[1851,-2211]],[[1660.8,-2230],[1679,-2230]]];
export function build(renderer){reseed(91);
 const K=makeKit(renderer,{pv:{},o10:{px:100,pz:3}}),{tint,bx,inst,carP,manP,small,site,board,box,cyl,add}=K,roads=Object.entries(P.roads),SC=1.2;
 const homes=[...P.homes.map(q=>({q})),...P.twins.map(q=>({q,dup:1}))].map(l=>{const[x,z,ry,d]=l.q;l.x=x;l.z=z;l.ry=ry;l.d=Math.min(d,46);l.t=l.dup?4:[0,0,1,2,2,1,3,3][rnd()*8|0];l.flip=!l.dup&&rnd()<.5;l.y=base(x,z)+.12;l.sy=l.t===1||l.t===3?.92:l.dup?.95:1.04;return l});
 const loc=(l,x,z)=>{const c=Math.cos(l.ry),s=Math.sin(l.ry);return[l.x+x*c+z*s,l.z-x*s+z*c]};
 /* ground, painted at true size */
 const mt=renderer.capabilities.maxTextureSize||4096,S=small?1.6:Math.min(3.3,mt/1250),cv=document.createElement('canvas'),WX=X1-X0,WZ=Z1-Z0;cv.width=WX*S;cv.height=WZ*S;const k=cv.getContext('2d');k.setTransform(S,0,0,S,-X0*S,-Z0*S);k.lineJoin=k.lineCap='round';
 const poly=(p,c)=>{k.fillStyle=c;k.beginPath();p.forEach((q,i)=>i?k.lineTo(...q):k.moveTo(...q));k.closePath();k.fill()},st=(p,w,c,d)=>{k.strokeStyle=c;k.lineWidth=w;k.setLineDash(d||[]);k.beginPath();p.forEach((q,i)=>i?k.lineTo(...q):k.moveTo(...q));k.stroke();k.setLineDash([])},dot=(p,r,c)=>{k.fillStyle=c;k.beginPath();k.arc(...p,r,0,7);k.fill()};
 k.fillStyle='#72804c';k.fillRect(X0,Z0,WX,WZ);
 homes.forEach((l,i)=>{const w=l.dup?12:10.4;poly([loc(l,-w,-20),loc(l,w,-20),loc(l,w,l.d-6),loc(l,-w,l.d-6)],['#6f8f48','#69883f','#759350','#7a9a52'][i%4])});
 for(let i=0;i<(small?9000:26000);i++){k.fillStyle=`hsla(${66+rnd()*28} ${20+rnd()*14}% ${28+rnd()*18}% / .16)`;const r=rr(.6,5);k.beginPath();k.ellipse(rr(X0,X1),rr(Z0,Z1),r,r*.6,rnd()*3,0,7);k.fill()}
 poly(P.park,'#6d8a46');poly(P.green,'#6d8a46');
 // driveways from the streets into the lots: middle of the street, then a point inside the lot
 const inWay=(x,z,m=0)=>DRIVES.some(([a,b])=>{const X=b[0]-a[0],Z=b[1]-a[1],l=Math.hypot(X,Z),t=((x-a[0])*X+(z-a[1])*Z)/l;return t>0&&t<l+9&&Math.abs((x-a[0])*Z-(z-a[1])*X)/l<4+m});
 // shops and apartments: paved lots with stalls worked around the buildings
 const cars=[],ppl=[],PT=['#e9e9e6','#1f2327','#8d9398','#7f1d22','#22406b','#c9c4b6','#4a5a45'],SH=['#c23b3b','#e8e3d6','#2f5d9b','#e0b13c','#4b8a5a','#8a4f8f'],BP=P.big.map(b=>V(b[2]));
 const O10=[1370,-2433,1429.2,-2408],near=(x,z)=>{if((x-1227)*.741+(z+2427)*.671<9||(x>1351&&z>-2383&&z<-2373.4))return 0;let m=Math.hypot(Math.max(O10[0]-x,0,x-O10[2]),Math.max(O10[1]-z,0,z-O10[3]));for(const q of BP){if(inP(x,z,q))return 0;m=Math.min(m,edge(x,z,q))}return m};
 for(const id in P.parcel){const[[x0,z0],[x1,z1]]=P.parcel[id],m=id[0]==='m';k.fillStyle='#5f6163';k.beginPath();k.roundRect(x0+7,z0+7,x1-x0-14,z1-z0-14,6);k.fill();k.save();k.beginPath();k.rect(x0+4,z0+4,x1-x0-8,z1-z0-8);k.clip();
  P.big.forEach((b,i)=>{if(b[0]!==id[0])return;const c=BP[i][0];if(c.x<x0||c.x>x1||c.y<z0||c.y>z1)return;const lawn=m&&b[1]>700;if(lawn){k.lineWidth=13;k.strokeStyle='#6f8f48';poly2(b[2]);k.stroke()}k.lineWidth=lawn?5:6;k.strokeStyle='#cbc5b7';poly2(b[2]);k.stroke();k.fillStyle='#cbc5b7';k.fill()});k.restore();
  let n=0;for(let z=z0+15;z<z1-14;z+=18.4){for(let x=x0+13;x<x1-13;x+=2.75){if(++n%14===0)continue;for(const o of[-2.7,2.7]){let ok=1;for(const a of[-1.4,1.4])for(const e of[-2.7,2.7,-7.5,7.5])if(near(x+a,z+o+e)<(m?6.8:4))ok=0;if(!ok)continue;if((x>1244&&x<1290&&z+o< -2400)||inWay(x,z+o,1.6)){if(rnd()<(m?.6:.55)){rnd();rnd()}continue}k.strokeStyle='#e9e7de';k.lineWidth=.14;k.beginPath();k.moveTo(x-1.37,z);k.lineTo(x-1.37,z+o*2);k.moveTo(x+1.37,z);k.lineTo(x+1.37,z+o*2);k.stroke();if(rnd()<(m?.6:.55))cars.push([x,base(x,z+o)+.06,z+o,rnd()<.5?0:Math.PI,1,1,PT[rnd()*7|0]])}}}}
 function poly2(p){k.beginPath();p.forEach((q,i)=>i?k.lineTo(...q):k.moveTo(...q));k.closePath()}
 k.fillStyle='#cbc5b7';k.fillRect(1368,-2435,63.5,31);
 k.fillStyle='#5f6163';k.fillRect(1250,-2440,52,32);
 k.fillStyle='#cbc5b7';k.fillRect(1257,-2431,20,22);
 // One-way loop from the front aisle around to the west pickup window.
 k.strokeStyle='#f6efdb';k.lineWidth=.16;
 for(const [x,z,a] of [[1284,-2411,0],[1284,-2425,0],[1269,-2435,-Math.PI/2],[1254,-2426,Math.PI],[1254,-2411,Math.PI]]){
 k.save();k.translate(x,z);k.rotate(a);k.beginPath();k.moveTo(0,1.5);k.lineTo(0,-1.4);k.moveTo(-.7,-.5);k.lineTo(0,-1.4);k.lineTo(.7,-.5);k.stroke();k.restore()}
 k.fillStyle='#b98f6a';k.fillRect(1371,-2431.5,13,23);st([[1227,-2427],[1251,-2453.5]],20,'#6f8f48');k.fillStyle='#c3beb2';k.fillRect(1352,-2382.2,96,8);
 // streets: walk, grass strip, curb, pavement
 const culR=[19.4,16.6,14.6,13.6],W=[[18.4,'#c9c4b8'],[15.4,'#74884a'],[12,'#cbc6ba'],[11,'#6b6b6b']];W.forEach(([w,c],i)=>{for(const[,p]of roads)st(p,w,c);for(const q of P.cul)dot(q,culR[i]-3,c)});
 for(const n of['Rutland Drive','Boston Drive','Mariner Avenue','Fisher Lane'])st(P.roads[n],.18,'#c9ad4a',[3,8]);
 for(const[a,b]of DRIVES){const l=Math.hypot(b[0]-a[0],b[1]-a[1]),q=t=>[a[0]+(b[0]-a[0])*t/l,a[1]+(b[1]-a[1])*t/l];k.lineCap='butt';st([q(5.4),q(l)],9.4,'#cbc6ba');st([q(5.2),q(7.4)],11.5,'#cbc6ba');st([q(5),q(l+2)],8,'#5f6163');k.lineCap='round'}
 const CO='#c6c1b5',drv={0:[3.6,5.6],1:[3.4,5.6],2:[-3.2,5.8],3:[3.2,5.6]};
 homes.forEach(l=>{const m=l.flip?-1:1,q=(a,b,c,d,col)=>poly([loc(l,a,b),loc(l,c,b),loc(l,c,d),loc(l,a,d)],col),E=l.d-5.4;if(l.dup)for(const d of[-1,1])q(d*5.3-2.1,3,d*5.3+2.1,E,CO);else{const[a,w]=drv[l.t].map(v=>v*SC);q(m*a-w/2,3,m*a+w/2,E,CO);q(m*(a-5.6)-.7,4,m*(a-5.6)+.7,10,CO);q(Math.min(m*a,m*(a-5.6)),9,Math.max(m*a,m*(a-5.6)),10.2,CO)}q(-3,-12,3,-6,'#b0aa9e')});
 // park: the loop trail, play area and shelter from the park plan
 P.trail.forEach(p=>{const c=new T.CatmullRomCurve3(p.map(q=>new T.Vector3(q[0],0,q[1])),false,'centripetal').getPoints(120).map(v=>[v.x,v.z]);st(c,3.4,'#d6d0c0');st(c,2.9,'#cac3b2')});
 const PL=P.pk.play,SL=P.pk.shelter;k.save();k.translate(...PL);k.rotate(.62);k.fillStyle='#cfc8b6';k.beginPath();k.roundRect(-14.5,-8.5,29,17,6);k.fill();k.fillStyle='#d9c493';k.beginPath();k.roundRect(-13.6,-7.6,12.6,15.2,5);k.fill();k.beginPath();k.roundRect(1,-7.6,12.6,15.2,5);k.fill();k.fillStyle='#57a9bd';k.fillRect(-1,-7.6,2,15.2);k.restore();dot(SL,5.2,'#cbc4b4');
 k.globalCompositeOperation='destination-in';poly2(surface);k.fillStyle='#000';k.fill('nonzero');k.globalCompositeOperation='source-over';
 const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=renderer.capabilities.getMaxAnisotropy();
 const grid=(x0,z0,x1,z1,q)=>{const nx=Math.round((x1-x0)/q),nz=Math.round((z1-z0)/q),g=new T.PlaneGeometry(x1-x0,z1-z0,nx,nz);g.rotateX(-Math.PI/2);g.translate((x0+x1)/2,0,(z0+z1)/2);const p=g.attributes.position,u=g.attributes.uv;for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i);p.setY(i,H(x,z));u.setXY(i,(x-X0)/WX,1-(z-Z0)/WZ)}return g};
 // fine squares around the lake, plain flat ground elsewhere
 const L0=[1336,-2232,1612,-1780],gs=[[X0,Z0,X1,-2408,4],[X0,-2408,X1,L0[1],80],[X0,L0[1],L0[0],L0[3],80],[...L0,small?4:2.5],[L0[2],L0[1],X1,L0[3],80],[X0,L0[3],X1,Z1,80]].map(a=>grid(...a));
 const gm=new T.Mesh(mergeGeometries(gs),K.grain(new T.MeshStandardMaterial({map:tex,roughness:.96,alphaTest:.5,name:'ground'})));{const g=gm.geometry;g.computeVertexNormals()}gm.receiveShadow=true;K.root.add(gm);
 // grassy slope from the raised lots down to the land around it
 {const v=[],ix=[],e=[];SITE.forEach((p,i)=>{const q=SITE[(i+1)%SITE.length],n=Math.ceil(p.distanceTo(q)/14);for(let j=0;j<n;j++)e.push(p.clone().lerp(q,j/n))});const sg=T.ShapeUtils.area(SITE)>0?1:-1;e.forEach((p,i)=>{const a=e[(i+e.length-1)%e.length],b=e[(i+1)%e.length],d=new T.Vector2(b.y-a.y,a.x-b.x).normalize().multiplyScalar(sg),y=base(p.x,p.y),w=p.x<1295?1.2:9;v.push(p.x,y,p.y,p.x+d.x*w,y-3.2,p.y+d.y*w);const j=(i+1)%e.length;ix.push(i*2,i*2+1,j*2,j*2,i*2+1,j*2+1)});const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(ix);g.computeVertexNormals();const m=new T.Mesh(g,new T.MeshStandardMaterial({color:'#6f8147',side:2,roughness:1,name:'bank'}));m.receiveShadow=true;K.root.add(m)}
 /* homes */
 const{types,SID,ROOF}=homeTypes(K),D=new T.Object3D(),lay=(geo,list,o,col)=>{const m=new T.InstancedMesh(geo,new T.MeshStandardMaterial({vertexColors:true,...o}),list.length);list.forEach((l,i)=>{D.position.set(l.x,l.y,l.z);D.rotation.set(0,l.ry,0);D.scale.set(SC*(l.flip?-1:1),l.sy*1.03,SC);D.updateMatrix();m.setMatrixAt(i,D.matrix);if(col)m.setColorAt(i,new T.Color(l[col]))});m.castShadow=m.receiveShadow=true;K.root.add(m)};
 homes.forEach(l=>{l.c=SID[rnd()*10|0];l.r=ROOF[rnd()*5|0]});types.forEach((t,i)=>[false,true].forEach(f=>{const L=homes.filter(l=>l.t===i&&l.flip===f);if(!L.length)return;lay(t[0],L,{roughness:.85,name:'siding'},'c');lay(t[1],L,{roughness:.9,name:'shingle'},'r');lay(t[2],L,{roughness:.5,name:'detail'})}));
 /* apartments and shops: real footprints from the plan, looks are a guess */
 const face=(w,h,fn)=>{const t=K.cv(w,h,fn);t.wrapS=T.RepeatWrapping;t.wrapT=T.RepeatWrapping;return new T.MeshStandardMaterial({map:t,roughness:.75})};
 const apt=(c1,c2)=>face(512,256,(x,w,h)=>{x.fillStyle=c1;x.fillRect(0,0,w,h);x.fillStyle='#00000012';for(let i=0;i<h;i+=9)x.fillRect(0,i,w,1.5);x.fillStyle=c2;x.fillRect(0,0,190,h);const win=(a,b,q,e)=>{x.fillStyle='#f2f0ea';x.fillRect(a-6,b-6,q+12,e+12);x.fillStyle='#2f4353';x.fillRect(a,b,q,e);x.fillStyle='#8fa9b8';x.fillRect(a,b,q,e*.28);x.fillStyle='#f2f0ea';x.fillRect(a+q/2-2,b,4,e)};win(230,70,74,104);win(400,70,74,104);x.fillStyle='#2f4353';x.fillRect(38,44,116,176);x.fillStyle='#6e8796';x.fillRect(38,44,116,50);x.fillStyle='#f2f0ea';x.fillRect(93,44,6,176);x.fillStyle='#26292d';x.fillRect(14,150,164,7);x.fillRect(14,220,164,10);for(let i=0;i<18;i++)x.fillRect(16+i*9.4,150,2.4,72);x.fillStyle='#00000030';x.fillRect(0,h-5,w,5)});
 const shop=(c1,c2)=>face(512,256,(x,w,h)=>{x.fillStyle=c1;x.fillRect(0,0,w,h);x.fillStyle='#0000000e';for(let r=0;r<20;r++)for(let i=0;i<16;i++)if((i+r)%2)x.fillRect(i*32,r*13,31,12);x.fillStyle=c2;x.fillRect(0,78,w,20);x.fillStyle='#f4f1ea';x.fillRect(0,0,w,9);x.fillStyle='#25323c';x.fillRect(36,108,w-72,130);x.fillStyle='#6f8b9b';x.fillRect(36,108,w-72,34);x.fillStyle='#e9d9ae55';x.fillRect(36,150,w-72,70);x.fillStyle='#1b1f23';for(let i=0;i<=5;i++)x.fillRect(34+i*88,108,5,130)});
 const plain=face(256,256,(x,w,h)=>{x.fillStyle='#d5d0c4';x.fillRect(0,0,w,h);x.fillStyle='#8f8a7e';x.fillRect(22,50,212,206);x.fillStyle='#efece4';for(const i of[0,1])for(let j=0;j<4;j++)x.fillRect(28+i*102,56+j*50,98,46)});
 const condo=face(512,256,(x,w,h)=>{x.fillStyle='#6b645b';x.fillRect(0,0,w,h);x.fillStyle='#00000018';for(let i=0;i<w;i+=11)x.fillRect(i,0,2,h);x.fillStyle='#8c6442';x.fillRect(0,0,150,h);x.fillStyle='#00000022';for(let i=0;i<150;i+=15)x.fillRect(i,0,2,h);x.fillStyle='#a59c8c';x.fillRect(150,196,w-150,60);x.fillStyle='#22282d';x.fillRect(26,112,98,144);x.fillStyle='#7d96a5';x.fillRect(34,120,36,130);x.fillRect(78,120,38,130);x.fillStyle='#22282d';x.fillRect(12,92,126,14);x.fillStyle='#d9d5cb';x.fillRect(200,84,250,172);x.fillStyle='#00000030';for(let i=0;i<5;i++)x.fillRect(200,84+i*35,250,3);x.fillStyle='#7d96a5';x.fillRect(215,124,220,24);x.fillStyle='#22282d';x.fillRect(180,30,60,30);x.fillRect(290,30,60,30);x.fillRect(400,30,60,30)}),AM=[apt('#d8d2c4','#7c4a38'),apt('#b9c1c4','#4d5a63'),apt('#cdbf9f','#5b5148')],SM=[shop('#b98d6b','#22406b'),shop('#cfc7b6','#7a2a2a'),shop('#9a5a44','#2d5a43'),shop('#d9d4c8','#26292d')],bk={},RF=[],CP=[];
 P.big.forEach((b,i)=>{if(i===0)return; // north shop row replaced by the two walk-in businesses
 const pbc=b[0]==='c'&&b[2][0][1]>-2285,m=b[0]==='m',big=b[1]>700,cen=m&&!big,hh=pbc?5.5:m?(big?9.9:3):b[1]>1500?6.6:5.4,uw=m?(big?9:6.4):9,mat=pbc?condo:cen?plain:m?AM[(b[2][0][1]<-2300?0:1)+(i%4===3?1:0)]:SM[i%4],p=BP[i],g=new T.BufferGeometry(),v=[],u=[],y=Math.min(...p.map(q=>base(q.x,q.y)))-.2,yt=Math.max(...p.map(q=>base(q.x,q.y)))+hh,ar=T.ShapeUtils.area(p)>0;
  for(let j=0;j<p.length;j++){const a=p[j],c=p[(j+1)%p.length],L=a.distanceTo(c),n=Math.max(1,Math.round(L/uw)),q=ar?[a,c]:[c,a],f=m&&big?3:1;const A=[q[1].x,y,q[1].y],B=[q[0].x,y,q[0].y],C2=[q[0].x,yt,q[0].y],D2=[q[1].x,yt,q[1].y];v.push(...B,...C2,...A,...A,...C2,...D2);u.push(0,0,0,f,n,0,n,0,0,f,n,f)}
  g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('uv',new T.Float32BufferAttribute(u,2));g.computeVertexNormals();(bk[mat.uuid]=bk[mat.uuid]||[mat,[]])[1].push(g);
  const c=p.reduce((s,q)=>s.add(q),new T.Vector2()).divideScalar(p.length),off=(q,o)=>{const j=p.indexOf(q),a=p[(j+p.length-1)%p.length],e=p[(j+1)%p.length],n1=new T.Vector2(q.y-a.y,a.x-q.x).normalize(),n2=new T.Vector2(e.y-q.y,q.x-e.x).normalize(),s=ar?1:-1,n=n1.add(n2);const k=2/Math.max(.6,n.lengthSq());return q.clone().addScaledVector(n,o*s*k*1)};
  const slab=(o,y0,h)=>{const g=new T.ExtrudeGeometry(new T.Shape(p.map(q=>{const w=off(q,o);return new T.Vector2(w.x,-w.y)})),{depth:h,bevelEnabled:false});g.rotateX(-Math.PI/2);g.translate(0,y0,0);return g};
  if(pbc){const xs=p.map(q=>q.x),zs=p.map(q=>q.y),a=Math.min(...xs),e=Math.max(...xs),f=Math.min(...zs),n=Math.max(...zs),D=(n-f)/2,sh=new T.Shape([[-D-.7,-.25],[0,3.95],[D+.7,-.25],[D+.7,.1],[0,4.3],[-D-.7,.1]].map(q=>new T.Vector2(...q))),ge=new T.Shape([[-D,0],[0,3.95],[D,0]].map(q=>new T.Vector2(...q)));for(const[S2,L,col,L0]of[[sh,e-a+1.2,'#3d3b3a',.6],[ge,e-a-.1,'#6b645b',-.05]]){const g=new T.ExtrudeGeometry(S2,{depth:L,bevelEnabled:false});g.translate(0,0,-L/2);g.rotateY(Math.PI/2);g.translate((a+e)/2,yt,(f+n)/2);RF.push(tint(g,col))}}else if(cen){CP.push(tint(slab(.5,yt,.3),'#5b5752'))}else if(m){CP.push(tint(slab(.9,yt,.35),'#efece4'));RF.push(tint(slab(.55,yt+.35,.75),'#4d4f52'));RF.push(tint(slab(-4.2,yt+1.1,.7),'#5c5f62'))}else{CP.push(tint(slab(.18,yt-.1,.75),'#efece4'));RF.push(tint(slab(-.5,yt+.3,.4),'#8b8d8c'));for(let j=0;j<3;j++){const q=c.clone().lerp(p[j*2%p.length],.35);RF.push(bx('#b9bcbc',q.x,yt+.7,q.y,2.6,1.5,2))}}});
 for(const id in bk){const m=new T.Mesh(mergeGeometries(bk[id][1]),bk[id][0]);m.material.side=2;m.castShadow=m.receiveShadow=true;K.root.add(m)}
 for(const q of[RF,CP]){const m=new T.Mesh(mergeGeometries(q.map(g=>g.index?g.toNonIndexed():g)),new T.MeshStandardMaterial({vertexColors:true,roughness:.9}));m.castShadow=m.receiveShadow=true;K.root.add(m)}
 /* trees: the park and yard trees sit where the plan shows them, street trees are added */
 const leaf=(cols,n,sq)=>{const a=[],t=new T.CylinderGeometry(.12,.2,2.6,5);t.translate(0,1.3,0);a.push(tint(t,'#5b4a3a'));for(let i=0;i<n;i++){let q=new T.IcosahedronGeometry(1,1);q.deleteAttribute('normal');q.deleteAttribute('uv');q=mergeVertices(q,1e-3);const p=q.attributes.position,an=i/n*6.28,r=i?1:0,s=rr(1.1,1.5),oy=i?rr(2.9,4.2):4.8;for(let j=0;j<p.count;j++){const x=p.getX(j),y=p.getY(j),z=p.getZ(j),f=1+.17*Math.sin(x*6+i)*Math.sin(y*7+i)+.1*Math.sin(z*9);p.setXYZ(j,x*f*s+Math.cos(an)*r,y*f*s*sq+oy,z*f*s+Math.sin(an)*r)}q.computeVertexNormals();const c=tint(q,cols[i%cols.length]),A=c.attributes.color,Q=c.attributes.position;for(let j=0;j<A.count;j++){const f=.62+.5*Math.max(0,Math.min(1,(Q.getY(j)-2)/4));A.setXYZ(j,A.getX(j)*f,A.getY(j)*f,A.getZ(j)*f)}a.push(c)}a.kind='tree';return a};
 const TR=[[],[]],pl=(x,z,s)=>{if(inside(x,z)&&edge(x,z,LAKE)>2&&!inP(x,z,LAKE))TR[rnd()*2|0].push([x,base(x,z)-.1,z,rnd()*6,s,rr(.92,1.12)])},allR=roads.flatMap(([,p])=>p);
 const clear=(x,z,r)=>!allR.some(q=>Math.hypot(q[0]-x,q[1]-z)<r);
 P.trees.forEach(([x,z,s])=>pl(x,z,s*1.05));homes.forEach(l=>{const m=l.flip?-1:1,a=l.dup?0:-m*Math.sign(drv[l.t][0])*rr(5,7.4);const q=loc(l,a,l.d-11.5);if(l.d>17&&rnd()<.8&&clear(...q,9))pl(...q,rr(.8,1.15));if(rnd()<.75){const e=loc(l,rr(-7.5,7.5),rr(-17,-13));if(!homes.some(o=>o!==l&&Math.hypot(o.x-e[0],o.z-e[1])<11)&&near(...e)>4&&clear(...e,9))pl(...e,rr(.9,1.4))}});
 for(const id in P.parcel){const[[x0,z0],[x1,z1]]=P.parcel[id];for(let x=x0+6;x<x1;x+=13)for(const z of[z0+3,z1-3])if(near(x,z)>3)pl(x,z,rr(.85,1.1));for(let z=z0+14;z<z1-8;z+=13)for(const x of[x0+3,x1-3])if(near(x,z)>3)pl(x,z,rr(.85,1.1))}
 TR.forEach((L,i)=>TR[i]=L.filter(q=>!inWay(q[0],q[2],2)));
 inst(leaf(['#55692f','#647a38','#4a5e2a'],4,.88),TR[0],{roughness:1});inst(leaf(['#6d7f3c','#7b8c48','#5d6f34'],4,1),TR[1],{roughness:1});
 homes.forEach(l=>{for(const i of l.dup?[-1,1]:[0])if(rnd()<.5){const x=l.dup?i*5.3:(l.flip?-1:1)*(drv[l.t][0]*SC+(rnd()<.5?1.4:-1.4)),p=loc(l,x,rr(10,11.5));cars.push([p[0],base(...p)+.05,p[1],l.ry+(rnd()<.8?Math.PI:0),1,1,PT[rnd()*7|0]])}if(rnd()<.14){const p=loc(l,rr(-6,6),rr(10,14));ppl.push([p[0],base(...p),p[1],rnd()*6,1,1,SH[rnd()*6|0]])}});
 roads.forEach(([,p])=>{for(let i=5;i<p.length-4;i+=rr(9,26)|0){const a=p[i],b=p[i+1],d=Math.atan2(b[0]-a[0],b[1]-a[1]),s=rnd()<.5?1:-1,x=a[0]+Math.cos(d)*2.5*s,z=a[1]-Math.sin(d)*2.5*s;if(inside(x,z))cars.push([x,base(x,z)+.05,z,d+(s>0?0:Math.PI),1,1,PT[rnd()*7|0]])}});
 for(let i=0;i<20;i++)ppl.push([PL[0]+rr(-11,11),Y,PL[1]+rr(-8,8),rnd()*6,rr(.62,1),1,SH[rnd()*6|0]]);for(let i=0;i<9;i++)ppl.push([SL[0]+rr(-4,4),Y,SL[1]+rr(-4,4),rnd()*6,1,1,SH[rnd()*6|0]]);for(const t of P.trail)for(let i=0;i<7;i++){const j=rnd()*(t.length-1)|0,f=rnd(),x=t[j][0]+(t[j+1][0]-t[j][0])*f,z=t[j][1]+(t[j+1][1]-t[j][1])*f;ppl.push([x,Y,z,rnd()*6,1,1,SH[rnd()*6|0]])}
 for(const i in BP){if(P.big[i][0]!=='c')continue;for(let j=0;j<5;j++){const p=BP[i],a=p[0].clone().lerp(p[1],rnd()),c=p[2];a.addScaledVector(a.clone().sub(c).normalize(),2.6);if(Math.abs(a.x-1316)<3&&Math.abs(a.y+2411)<5)a.x+=6;ppl.push([a.x,base(a.x,a.y),a.y,rnd()*6,1,1,SH[rnd()*6|0]])}}
 inst(carP(),cars,{roughness:.3,metalness:.25});inst(manP(),ppl,{roughness:.9});
 /* lake, park pieces, street lamps and the entrance wall */
 site('pv',()=>{{const xs=P.lake.map(p=>p[0]),zs=P.lake.map(p=>p[1]),sh=new T.Shape(LAKE.map(p=>new T.Vector2(p.x,-p.y))),g=new T.ShapeGeometry(sh);g.rotateX(-Math.PI/2);const w=Math.max(...xs)-Math.min(...xs),d=Math.max(...zs)-Math.min(...zs),n0=K.G.children.length;K.water(w,d,0,0,0,[0,0,0,0],'#2a5f78');const m=K.G.children[n0],p=g.attributes.position,u=g.attributes.uv;for(let i=0;i<p.count;i++)u.setXY(i,p.getX(i)/w,-p.getZ(i)/d);m.geometry=g;m.material.alphaMap=null;m.material.transparent=false;m.position.set(0,WL,0);m.renderOrder=0;
   const RK=[];LAKE.forEach((a,i)=>{const b=LAKE[(i+1)%LAKE.length],n=Math.ceil(a.distanceTo(b)/(small?1.6:.75));for(let j=0;j<n;j++){const q=a.clone().lerp(b,(j+rnd())/n),t=new T.Vector2(b.y-a.y,a.x-b.x).normalize();if(!inP(q.x+t.x*3,q.y+t.y*3,LAKE))t.negate();q.addScaledVector(t,rr(3.6,6));RK.push([q.x,H(q.x,q.y)+.05,q.y,rnd()*6,rr(.5,1),rr(.6,.9),['#a39c8f','#8c867b','#b8b0a1'][rnd()*3|0]])}});inst([tint(new T.IcosahedronGeometry(.55,0),'#fff')],RK,{roughness:1,flatShading:true})}
  const y=Y,at=(u,v)=>{const c=Math.cos(.62),s=Math.sin(.62);return[PL[0]+u*c-v*s,PL[1]+u*s+v*c]},b=(m,u,h0,v,w,h,d,a=0)=>{const p=at(u,v);box(m,p[0],y+h0,p[1],w,h,d,-.62+a)};
  // play towers with palm tops, slides, swings, sand box
  for(const[u,v,h]of[[-10,-3,1.7],[-6,2,2.1]]){for(const i of[-1,1])for(const j of[-1,1])b('gold',u+i,0,v+j,.14,h+1.6,.14);b('wood',u,h,v,2.2,.14,2.2);const p=at(u,v);cyl('wood',p[0],y+h,p[1],.12,.16,2.8,7);for(let i=0;i<7;i++){const a=i/7*6.28,g=new T.BoxGeometry(2.1,.06,.55);g.translate(1,0,0);g.rotateZ(-.42);g.rotateY(a);g.translate(p[0],y+h+2.85,p[1]);add('green',g)}const g=new T.BoxGeometry(.9,.1,3.8);g.rotateX(Math.atan2(h,3.4));g.rotateY(-.62);const q=at(u,v+3);g.translate(q[0],y+h/2,q[1]);add('rust',g)}b('wood',-8,1.7,-.5,3.6,.12,1);
  for(const u of[4,10]){b('steel',u,2.6,0,4.6,.1,.1);for(const o of[-2.3,2.3])for(const w of[-.8,.8])b('steel',u+o,0,w,.1,2.6,.1);for(const o of[-1.1,1.1]){b('dark',u+o,.6,0,.05,2,.05);b('rust',u+o,.5,0,.6,.08,.3)}}
  for(let i=0;i<6;i++){const a=i/6*6.28;box('wood',SL[0]+Math.cos(a)*4,y,SL[1]+Math.sin(a)*4,.24,2.9,.24)}{const g=new T.ConeGeometry(5.6,2,6);g.translate(SL[0],y+3.9,SL[1]);add('copper',g)}for(const o of[-1.5,1.5]){box('wood',SL[0]+o,y+.7,SL[1],1,.08,2.2);box('dark',SL[0]+o,y,SL[1],.7,.7,.2);for(const e of[-.8,.8])box('wood',SL[0]+o+e,y+.42,SL[1],.35,.07,2.2)}
  {const p=P.pk.bench;for(const dx of [-.55,0,.55])K.seats.push({x:p[0]+dx,y,z:p[1],h:.51,kind:'bench',yaw:0});box('wood',p[0],y+.42,p[1],1.9,.09,.5);box('dark',p[0],y,p[1],1.5,.42,.3)}
  const lamp=(x,z)=>{const h=base(x,z);box('dark',x,h,z,.13,6,.13);box('bulb',x,h+6,z,.5,.3,.5);box('dark',x,h+6.28,z,.66,.08,.66)};roads.forEach(([,p])=>{let s=20,e=1;for(let i=1;i<p.length-1;i++){s+=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]);if(s<46)continue;s=0;e=-e;const a=p[i],b=p[i+1],d=Math.atan2(b[0]-a[0],b[1]-a[1]),x=a[0]+Math.cos(d)*6.9*e,z=a[1]-Math.sin(d)*6.9*e;if(inside(x,z)&&clear(x,z,6.2))lamp(x,z)}});
  for(const[x,z,r]of[[1244,-1807,-Math.PI/2],[1473,-2452,Math.PI]]){const h=base(x,z);box('stone',x,h-.4,z,9.4,2.4,.9,r,3);box('stone',x-Math.cos(r)*5,h-.4,z+Math.sin(r)*5,1.3,3.2,1.3,r,3);board('PARADISE VALLEY',8.6,.95,x+Math.sin(r)*.47,h+1.2,z+Math.cos(r)*.47,r,'#26392d')}
 });
 site('o10',()=>{
  // Old 10 Bar and Grill, on the 70,000 sq ft lot at Burleigh Avenue and Rutland Drive shown in the sales brochure. The building is a guess
  {const h=base(1406,-2414),x0=1284,x1=1329.2,z0=-2435.3,z1=-2411.1,cx=(x0+x1)/2,cz=(z0+z1)/2,w=x1-x0,d=z1-z0,Bx=(m,x,y,z,a,e,c,t=0)=>box(m,x,h+y,z,a,e,c,0,t);
   Bx('dkbrick',cx,0,z0+3,w,5.2,6,3);Bx('dkbrick',1289.5,0,cz,11,5.2,d,3);Bx('dark',cx,5.2,cz,w+.7,.5,d+.7);Bx('roof',cx,5.7,cz,w-.8,.1,d-.8);
   Bx('wood',x0+5.3,0,cz+2,11.2,7.3,d-3.4,3);Bx('dark',x0+7,7.3,cz+2,15.6,.4,d-2.4);Bx('wood',1312,3.54,z1+.5,8,3.06,1.6,3);Bx('wood',1308.32,0,z1+.5,.64,3.55,1.6,3);Bx('wood',1315.68,0,z1+.5,.64,3.55,1.6,3);Bx('dark',1312,6.6,z1+.4,9,.35,2.6);
   K.wall(x0-.36,h+.5,cz+1,14.5,3.3,'x',2.4);K.wall(1289.5,h+.7,z1+.12,8.8,2.9,'z',2.2);for(const x of[1292,1304,1316])K.wall(x,h+1.2,z0-.12,6,2.2,'z',2);for(const x of[1290.5,1301.5,1322.5])Bx('rust',x,3.75,z1+.9,9.6,.12,1.7);Bx('rust',x0-1,4,cz+1,1.7,.12,15);
   for(const x of[1299,1309,1319])Bx('steel',x,5.8,cz-3,2.8,1.5,2.2);
   board({file:'old'},3.05,3.28,x0-.42,h+5.69,cz+2,-Math.PI/2);board({file:'old'},3.02,3.25,1312,h+4.86,z1+1.36,0);
   // patio on the Washington Street side
   const px0=1271,px1=1283.4,pz0=-2434.4,pz1=-2411.6;for(const[x,z,a,c]of[[px0,(pz0+pz1)/2,.1,pz1-pz0],[(px0+px1)/2,pz0,px1-px0,.1],[1274.4,pz1,6.8,.1]]){Bx('dark',x,1,z,a+.06,.09,c+.06);const n=Math.round(Math.max(a,c)/1.5);for(let i=0;i<=n;i++)Bx('dark',x+(a>c?-a/2+i*a/n:0),0,z+(c>a?-c/2+i*c/n:0),.07,1.05,.07)}
   for(let i=0;i<2;i++)for(let j=0;j<4;j++)K.umb(1274.4+i*5.4,-2431+j*5.6,j%2?'rust':'navy',h);
   for(const z of[pz0+.4,-2423,pz1-.4]){Bx('wood',px0+.3,0,z,.2,4.2,.2);K.strand(new T.Vector3(px0+.3,h+4.2,z),new T.Vector3(x0-.3,h+4.7,z),.5)}
   K.crowd(small?14:30,px0+.8,px1-.6,pz0+.8,pz1-.8,h);K.crowd(7,1306,1318,z1+2.6,z1+4,h);
   {const x=1337,z=-2446.5,g=base(x+100,z+3);box('stone',x,g-.5,z,5.6,1.5,.9,-.785,3);box('dark',x,g+1,z,5.2,1.9,.5,-.785);for(const r of[-.785,-.785+Math.PI])board({file:'old'},1.73,1.86,x+Math.sin(r)*.28,g+1.95,z+Math.cos(r)*.28,r)}}
 });
 K.info={homes:P.homes.length,twins:P.twins.length*2,buildings:P.big.length,trees:TR.flat().length};
 let DT=null;const detail=v=>{if(!DT){DT=new T.Group();const mk=c=>K.grain(K.std(c,{roughness:.95,side:2})),cut=P=>{const o=[];let r=[];for(const q of P){if(inside(...q))r.push(q);else{if(r.length>1)o.push(r);r=[]}}if(r.length>1)o.push(r);return o},ribbon=(P,w,y,m,off=0)=>cut(P).forEach(P=>{const v=[],ix=[];P.forEach((q,i)=>{const a=P[Math.max(0,i-1)],b=P[Math.min(P.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,nx=-(b[1]-a[1])/l,nz=(b[0]-a[0])/l;for(const o of[off-w/2,off+w/2]){const x=q[0]+nx*o,z=q[1]+nz*o;v.push(x,base(x,z)+y,z)}if(i)ix.push(i*2-2,i*2-1,i*2,i*2,i*2-1,i*2+1)});const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(ix);g.computeVertexNormals();const n=g.attributes.normal;for(let i=0;i<n.count;i++)n.setXYZ(i,0,1,0);const o=new T.Mesh(g,m);o.receiveShadow=true;DT.add(o)});
   const side=mk('#cdc8bc'),curb=mk('#c4bfb2'),road=mk('#656667'),yel=mk('#c9ad4a');side.name='slab';curb.name='curb';road.name='lot';for(const[,p]of roads){for(const o of[-8.45,8.45])ribbon(p,1.5,.014,side,o)}for(const[,p]of roads)ribbon(p,12,.022,curb);for(const[,p]of roads)ribbon(p,11,.03,road);for(const n of['Rutland Drive','Boston Drive','Mariner Avenue','Fisher Lane'])ribbon(P.roads[n],.14,.036,yel);
   P.trail.forEach(p=>{const c=new T.CatmullRomCurve3(p.map(q=>new T.Vector3(q[0],0,q[1])),false,'centripetal').getPoints(120).map(v=>[v.x,v.z]);ribbon(c,2.9,.016,mk('#cac3b2'))});K.root.add(DT)}DT.visible=v};
 // the true outline of each home, so you can walk between them. Bigger buildings use the plan's footprints
 const OUT4=[[-7.4,6.8,-6.4,5.55],[-6.3,6.6,-6.1,5.45],[-6.5,7,-6.3,5.55],[-6.8,6.3,-6.4,5.4],[-7.3,7.3,-6.7,3.75]],HG=new Map();homes.forEach(l=>{const o=OUT4[l.t],e=[l.x,l.z,Math.cos(l.ry),Math.sin(l.ry),(l.flip?-o[1]:o[0])*SC,(l.flip?-o[0]:o[1])*SC,o[2]*SC,o[3]*SC];for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const k=(Math.floor(l.x/24)+a)*4096+Math.floor(l.z/24)+b;HG.has(k)?HG.get(k).push(e):HG.set(k,[e])}});
 const hit=(x,z)=>{if(x>1281&&x<1332&&z>-2438&&z< -2407)return false; // Chase has its own walls and door
if(x>=1395&&x<=1429&&z>=-2426.1&&z<=-2407.85)return false; // the open dining room in Old 10
 let by=false;for(const r of HG.get(Math.floor(x/24)*4096+Math.floor(z/24))||[]){const X=x-r[0],Q=z-r[1],u=X*r[2]-Q*r[3],v=X*r[3]+Q*r[2];if(u>r[4]&&u<r[5]&&v>r[6]&&v<r[7])return true;if(u>r[4]-3&&u<r[5]+3&&v>r[6]-3&&v<r[7]+7)by=true}return !by&&roof(x,z)>0};
 const at=(x,z,y)=>{if(!inside(x,z))return undefined;const h=H(x,z);return h<WL+.15?null:Math.abs(h-y)<2.6?h:null};
 return{mats:K.mats,root:K.root,groups:K.groups,info:K.info,step:K.step,walk:{seats:K.seats,at,detail,solid:hit,P,LAKE,CARS:cars.map(c=>[c[0],c[2],c[3]])}}}
