// The ordinary things a street is full of: mailboxes, hydrants, green utility boxes, bins by the garage, air conditioners, a hoop over the
// drive, and bushes along the front of the house. Where they stand is typical for a street like this, not surveyed.
import * as T from 'three';
import {nearby} from '../bay-start/quick.js';
import {mergeGeometries,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {plant} from '../billionaire-places/bay2/look/plants.js';
import {POSTS} from '../bay-jump/posts.js';
const paint=(g,c)=>{g=g.index?g.toNonIndexed():g;const q=new T.Color(c),n=g.attributes.position.count,a=new Float32Array(n*3);for(let i=0;i<n;i++){a[i*3]=q.r;a[i*3+1]=q.g;a[i*3+2]=q.b}g.setAttribute('color',new T.BufferAttribute(a,3));g.deleteAttribute('uv');return g};
// a box with its corners knocked off, for things big enough to catch the light
const soft=(w,h,d,x,y,z,c,r=.025)=>paint(mergeVertices(new RoundedBoxGeometry(w,h,d,1,r)).translate(x,y+h/2,z),c);
const box=(w,h,d,x,y,z,c)=>paint(new T.BoxGeometry(w,h,d).translate(x,y+h/2,z),c),cyl=(a,b,h,x,y,z,c,n=14)=>paint(new T.CylinderGeometry(a,b,h,n).translate(x,y+h/2,z),c);
// every one faces +z: the street, or the drive
export const SHAPES={
 mail:()=>[box(.09,1.06,.09,0,-.1,0,'#6b5846'),box(.2,.13,.5,0,.98,.06,'#ffffff'),paint(new T.CylinderGeometry(.1,.1,.5,14,1,false,-Math.PI/2,Math.PI).rotateX(Math.PI/2).rotateZ(0).translate(0,1.11,.06),'#ffffff'),box(.012,.05,.16,.108,1.14,-.02,'#b3261e'),box(.05,.02,.012,0,1.14,.315,'#55585a')],
 hydrant:()=>[cyl(.095,.095,.3,0,-.25,0,'#8f2b1f'),cyl(.17,.17,.05,0,0,0,'#8f2b1f'),cyl(.1,.115,.5,0,.05,0,'#c23b28'),cyl(.145,.145,.04,0,.52,0,'#a83324'),paint(new T.SphereGeometry(.12,14,8,0,6.2832,0,Math.PI/2).translate(0,.56,0),'#d6d2c6'),cyl(.03,.035,.06,0,.66,0,'#a83324',5),paint(new T.CylinderGeometry(.055,.055,.34,10).rotateZ(Math.PI/2).translate(0,.4,0),'#d6d2c6'),paint(new T.CylinderGeometry(.075,.075,.18,12).rotateX(Math.PI/2).translate(0,.36,.12),'#d6d2c6')],
 power:()=>[box(1.35,.12,1.25,0,-.06,0,'#a9a69c'),soft(1.1,.78,.95,0,.06,0,'#3e5a46'),soft(1.16,.07,1.02,0,.82,.0,'#49684f'),box(.012,.6,.01,0,.14,.48,'#24362a'),box(.22,.16,.008,-.28,.5,.48,'#d8c84a')],
 bin:()=>[paint(new T.CylinderGeometry(.43,.36,.92,4).rotateY(Math.PI/4).scale(.98,1,1.12).translate(0,.55,0),'#ffffff'),soft(.64,.05,.74,0,1.0,.01,'#dddddd'),box(.5,.035,.05,0,.96,-.4,'#bbbbbb'),paint(new T.CylinderGeometry(.13,.13,.06,12).rotateZ(Math.PI/2).translate(.27,.13,-.32),'#1a1a1a'),paint(new T.CylinderGeometry(.13,.13,.06,12).rotateZ(Math.PI/2).translate(-.27,.13,-.32),'#1a1a1a')],
 air:()=>[box(1,.07,1,0,-.03,0,'#a9a69c'),soft(.82,.74,.82,0,.05,0,'#b9b7ae'),...[...Array(9)].map((_,i)=>box(.835,.02,.835,0,.11+i*.07,0,'#77756d')),cyl(.33,.33,.02,0,.785,0,'#34363a',20),cyl(.09,.09,.03,0,.795,0,'#8e8c84')],
 hoop:()=>[cyl(.06,.07,3.1,0,-.1,0,'#2c2f33',10),paint(new T.BoxGeometry(.06,.06,.8).rotateX(-.35).translate(0,3.02,.34),'#2c2f33'),box(1.25,.8,.035,0,2.95,.72,'#e9ecec'),box(.5,.36,.008,0,3.08,.742,'#b3392b'),box(.42,.29,.01,0,3.115,.743,'#e9ecec'),paint(new T.TorusGeometry(.225,.012,6,22).rotateX(Math.PI/2).translate(0,3.05,1.0),'#d0532b')]};
const SIZE={mail:[.12,1.1],hydrant:[.18,.7],power:[.7,.9],bin:[.4,1],air:[.5,.8],hoop:[.1,3]};
// homes: {x,z,f:[toward the street],front,back,lo,hi,all:[four corners of each part, where it has no beds of its own]}. streets: [points, half width]. road(x,z): metres to the nearest pavement edge.
// free(x,z,r): nothing built or paved within r
export function places({homes,streets,road,free}){
 let s=20270101;const R=()=>(s=(s*16807)%2147483647)/2147483647,O={mail:[],hydrant:[],power:[],bin:[],air:[],hoop:[]},bush=[],by60=nearby(homes,h=>[h.x,h.z],60),lives=(x,z,r)=>by60(x,z,h=>Math.hypot(h.x-x,h.z-z)<r),near=(L,x,z,d)=>L.some(a=>Math.abs(a[0]-x)<d&&Math.abs(a[1]-z)<d);
 for(const h of homes){const[fx,fz]=h.f,nx=fz,nz=-fx,at=(u,v)=>[h.x+nx*u+fx*v,h.z+nz*u+fz*v],yaw=Math.atan2(fx,fz),e=R();
  // bushes along the walls you see from the street, in loose rows with gaps, never on a drive
  for(const P of h.all||[])for(let i=0,n=P.length;i<n;i++){const a=P[i],b=P[(i+1)%n],cx=(P[0][0]+P[2][0])/2,cz=(P[0][1]+P[2][1])/2,dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);if(l<2.4)continue;let ox=dz/l,oz=-dx/l;if(((a[0]+b[0])/2-cx)*ox+((a[1]+b[1])/2-cz)*oz<0){ox=-ox;oz=-oz}
   const see=ox*fx+oz*fz;if(see<-.25||see<.5&&R()<.55)continue;const big=.34+.16*R();for(let t=.7+R()*.5;t<l-.5;t+=rOf(R,.9,1.7)){const q=.95+R()*.2,x=a[0]+dx/l*t+ox*q,z=a[1]+dz/l*t+oz*q;if(R()<.55&&free(x,z,.45))bush.push([x,z,R()*6.3,big+.2*R(),Math.atan2(ox,oz)])}}
  for(const u of[h.lo-.8,h.hi+.8])if(R()<.35){const[x,z]=at(u,h.front-1.5-R()*3);if(free(x,z,.3))bush.push([x,z,R()*6.3,.45+.35*R(),yaw])}
  const side=R()<.5?-1:1,edge=side<0?h.lo-.75:h.hi+.75;{const[x,z]=at(edge,(h.front+h.back)/2-1);if(free(x,z,.5))O.air.push([x,z,yaw])}
  if(e<.6)for(let k=0;k<2;k++){const[x,z]=at((side>0?h.lo:h.hi)-side*.62,h.front-1.1-k*.85);if(free(x,z,.3))O.bin.push([x,z,yaw-side*Math.PI/2,k?'#27506f':e<.3?'#2d3a31':'#33363a'])}
  if(e>.9)for(const u of[h.lo+1,h.hi-1]){const[x,z]=at(u,h.front+5.5);if(free(x,z,.2)&&!free(x,z,2.4)&&road(x,z)>3){O.hoop.push([x,z,yaw+(u<0?1:-1)*Math.PI/2]);break}}}
 for(const[P,w,country]of streets){let d=0,mail=R()*12,hyd=40+R()*60,pow=20+R()*50;for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<.01)continue;const ux=(b[0]-a[0])/l,uz=(b[1]-a[1])/l;
   for(let t=0;t<l;t+=1,d+=1){const at=(q,o)=>[a[0]+ux*t-uz*q*o,a[1]+uz*t+ux*q*o],put=(n,o,r,q)=>{const[x,z]=at(q,w+o);if(!free(x,z,r)||road(x,z)<o-.35)return false;O[n].push([x,z,Math.atan2(uz*q,-ux*q)]);return true};
    for(const q of[1,-1]){if(d>mail&&lives(...at(q,w+9),country?60:17)&&!near(O.mail,...at(q,w+.95),15)&&put('mail',.95,.45,q)){mail=d+9+R()*8;break}
     if(!country&&d>hyd&&put('hydrant',1.35,.9,q)){hyd=d+115+R()*30;break}if(d>pow&&put('power',5.2,1.3,-q)){pow=d+85+R()*50;break}}}}}
 return{O,bush}}
const rOf=(R,a,b)=>a+R()*(b-a);
export function buildLife({block,std,height,small,...o}){const{O,bush}=places(o),m=std('#ffffff',{vertexColors:true,roughness:.62,name:'life'}),d=new T.Object3D(),c=new T.Color(),MAIL=['#1d1f22','#e9e7df','#8b9094','#22302a'];
 for(const k in O){const by=new Map(),g=mergeGeometries(SHAPES[k]());for(const a of O[k]){const b=block(a[0],a[1]).userData.near;by.has(b)?by.get(b).push(a):by.set(b,[a])}
  for(const[par,L]of by){const q=new T.InstancedMesh(g,m,L.length);L.forEach((a,i)=>{const y=height(a[0],a[1]);d.position.set(a[0],y-(k==='hoop'?0:k==='bin'?.08:.05),a[1]);d.rotation.set(0,a[2],0);d.updateMatrix();q.setMatrixAt(i,d.matrix);q.setColorAt(i,c.set(a[3]||(k==='mail'?MAIL[Math.abs(Math.round(a[0]*7+a[1]*3))%4]:'#ffffff')));POSTS.push({par,x:a[0],y,z:a[1],r:SIZE[k][0],h:SIZE[k][1]})});q.castShadow=q.receiveShadow=true;q.computeBoundingSphere();par.add(q)}}
 if(!small){const by=new Map();for(const[x,z,a,s]of bush){const b=block(x,z).userData.near,r=[x,height(x,z)-.06,z,a,s];by.has(b)?by.get(b).push(r):by.set(b,[r])}for(const[par,L]of by)plant('shrub',L,par)}
 if(typeof location!=='undefined'&&/[?&]debug/.test(location.search))window.LIFE={...O,bush};
 return{bush:bush.length,...Object.fromEntries(Object.entries(O).map(([k,v])=>[k,v.length]))}}
