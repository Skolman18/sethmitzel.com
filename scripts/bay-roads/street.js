import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
// Bay streets up close, shown while you are on the ground: a crowned road with wheel paths, a gutter pan and a rolled curb,
// iron covers and drains, sharp parking lines and wheel stops. The painted ground below stays as it was, so nothing moves.
const IRON='#4a4845';
// what the ground painting draws in line white, kept as true shapes: [x0,z0,x1,z1,width]
export function record(k,S,X0,Z0,white){
 const L=[];let P=[],last=null;const own={};
 const at=(x,z)=>{const m=k.getTransform();return[(m.a*x+m.c*z+m.e)/S+X0,(m.b*x+m.d*z+m.f)/S+Z0]};
 const wrap=(n,f)=>{const real=k[n].bind(k);own[n]=1;k[n]=(...a)=>{f(...a);return real(...a)}};
 wrap('beginPath',()=>{P=[];last=null});wrap('moveTo',(x,z)=>{last=at(x,z)});wrap('lineTo',(x,z)=>{const q=at(x,z);if(last)P.push([...last,...q]);last=q});
 // drawn faintly underneath, so the sharp line on top has no pale halo
 {const real=k.stroke.bind(k);own.stroke=1;k.stroke=(...a)=>{const hit=white.includes(k.strokeStyle)&&k.lineWidth<.3;if(hit)for(const p of P)L.push([...p,.11]);const g=k.globalAlpha;if(hit)k.globalAlpha=.3;real(...a);k.globalAlpha=g}}
 wrap('fillRect',(x,z,w,d)=>{if(!white.includes(k.fillStyle))return;const v=d>=w,a=v?at(x+w/2,z):at(x,z+d/2),b=v?at(x+w/2,z+d):at(x+w,z+d/2);L.push([...a,...b,Math.min(w,d)<.2?.11:Math.min(w,d)])});
 return{lines:L,stop(){for(const n in own)delete k[n]}}}
// half a road, from the middle out: [metres, height, how light]
const ROAD=[[0,.046,.86],[.55,.046,.84],[1.1,.045,1.03],[1.75,.043,.98],[2.4,.040,1.05],[3.0,.035,.95],[3.42,.028,.86],[3.58,.024,.70]];
const CURB=[[3.56,.026,.80],[3.60,.028,.93],[3.98,.018,.72],[4.05,.030,.90],[4.16,.078,1.05],[4.30,.098,1.08],[4.46,.100,1.04],[4.55,.090,.92],[4.60,-.02,.6]];
export function buildStreets({streets,ends,H,skip,lines,std,small}){
 const G=new T.Group(),lot=std('#757069',{roughness:.95,vertexColors:true,name:'lot'}),con=std('#bab4a6',{roughness:.92,vertexColors:true,name:'curb'}),white=std('#e6e3d8',{roughness:.8,name:'paint'}),yellow=std('#cf9f3c',{roughness:.8,name:'paint'}),iron=std(IRON,{roughness:.55,metalness:.65,name:'iron'}),pit=std('#070808',{roughness:1,name:'pit'}),stop=std('#c4c0b6',{roughness:.93,name:'stop'});
 const put=(g,m,sh)=>{const o=new T.Mesh(g,m);o.receiveShadow=true;o.castShadow=!!sh;G.add(o);return o};
 const loft=(rows,sect,sides,m)=>{// rows: x, z, side x, side z, shade, gap before
  const v=[],c=[],ix=[],n=sect.length;for(const s of sides){let ok=false;for(const q of rows){if(q.gap){ok=false;continue}const b=v.length/3,y=H(q.z);for(const[o,h,l]of sect){v.push(q.x+q.nx*o*s,y+h,q.z+q.nz*o*s);const w=l*q.l;c.push(w,w*.995,w*.98)}if(ok)for(let j=0;j<n-1;j++){const a=b-n+j,e=b+j;s>0?ix.push(a,e,a+1,a+1,e,e+1):ix.push(a,a+1,e,e,a+1,e+1)}ok=true}}
  if(!ix.length)return;const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setIndex(ix);g.computeVertexNormals();
  // whichever way the street was drawn, the top faces up
  const N=g.attributes.normal;let up=0;for(let i=0;i<N.count;i++)up+=N.getY(i);if(up<0){for(let i=0;i<ix.length;i+=3){const t=ix[i];ix[i]=ix[i+1];ix[i+1]=t}g.setIndex(ix);g.computeVertexNormals()}put(g,m)};
 const near=(P,x,z)=>{let m=1e9;for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));m=Math.min(m,Math.hypot(a[0]+dx*t-x,a[1]+dz*t-z))}return m};
 const covers=[],drains=[],valves=[],J=[0,5.975,5.985,5.997];
 streets.forEach((P,si)=>{const others=streets.filter(q=>q!==P),busy=(x,z,r)=>others.some(q=>near(q,x,z)<r)||ends.some(e=>Math.hypot(e[0]-x,e[1]-z)<e[2]-.6+(r-4.1))||skip(x,z),D=[0];for(let i=1;i<P.length;i++)D.push(D[i-1]+Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]));
  const len=D.at(-1),T0=new Set(D.map(d=>+d.toFixed(3)));for(let s=0;s<len;s+=6)for(const j of J)if(s+j<len)T0.add(+(s+j).toFixed(3));const at=s=>{let i=1;while(i<P.length-1&&D[i]<s)i++;const a=P[i-1],b=P[i],l=D[i]-D[i-1]||1,t=(s-D[i-1])/l;
   // turn smoothly through the corners
   const dir=k=>{const p=P[Math.max(0,k-1)],q=P[Math.min(P.length-1,k+1)],m=Math.hypot(q[0]-p[0],q[1]-p[1])||1;return[(q[0]-p[0])/m,(q[1]-p[1])/m]},u=dir(i-1),w=dir(i),e=Math.min(1,Math.max(0,t));let ux=u[0]+(w[0]-u[0])*e,uz=u[1]+(w[1]-u[1])*e;const m=Math.hypot(ux,uz)||1;return{x:a[0]+(b[0]-a[0])*t,z:a[1]+(b[1]-a[1])*t,nx:-uz/m,nz:ux/m}};
  const S=[...T0].sort((a,b)=>a-b),road=S.filter((s,i)=>{const j=s%6;return j<5.9||T0.size<8||D.some(d=>Math.abs(d-s)<.002)}).map(s=>({...at(s),l:1})),bits=(R,n)=>{for(let i=0;i<R.length-1;i+=n)yield_(R.slice(i,i+n+1))};let yield_;
  yield_=r=>loft(r,ROAD,[-1,1],lot);bits(road,24);
  for(const side of[-1,1]){const rows=S.map(s=>{const q=at(s),j=s%6,x=q.x+q.nx*4.1*side,z=q.z+q.nz*4.1*side;return{...q,l:j>5.98&&j<5.99?.34:1,gap:busy(x,z,4.12)}});yield_=r=>loft(r,CURB,[side],con);bits(rows,72)}
  for(let s=26+si*7%30;s<len-12;s+=84){const q=at(s);if(busy(q.x,q.z,9))continue;covers.push([q.x+q.nx*1.45,H(q.z)+.045,q.z+q.nz*1.45,s]);const v=at(s+9);valves.push([v.x-v.nx*2.7,H(v.z)+.039,v.z-v.nz*2.7,s])}
  for(let s=14;s<len-8;s+=96)for(const side of[-1,1]){const q=at(s);if(busy(q.x+q.nx*4.1*side,q.z+q.nz*4.1*side,6))continue;drains.push([q.x+q.nx*3.80*side,H(q.z)+.026,q.z+q.nz*3.80*side,Math.atan2(q.nx*side,q.nz*side)])}});
 // the rounds at the dead ends: same road, same curb, open where the street comes in
 ends.forEach(([x,z,r])=>{const g=new T.RingGeometry(.01,r-.42,56,5).rotateX(-Math.PI/2),p=g.attributes.position,c=[];for(let i=0;i<p.count;i++){const q=Math.hypot(p.getX(i),p.getZ(i))/(r-.42),w=q>.95?.72:.92+.12*Math.sin(q*9);p.setY(i,.049-.024*q*q);c.push(w,w,w*.98)}g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.computeVertexNormals();put(g.translate(x,H(z),z),lot);
  const rows=[],n=Math.round(r*6.283/2);for(let i=0;i<=n;i++)for(const[f,l]of i%3?[[0,1]]:[[-.0012,1],[0,.34],[.0012,1]]){const a=i/n*6.283+f,X=x+Math.cos(a)*r,Z=z+Math.sin(a)*r;rows.push({x:x+Math.cos(a)*(r-4.05),z:z+Math.sin(a)*(r-4.05),nx:Math.cos(a),nz:Math.sin(a),l,gap:skip(X,Z)||streets.some(q=>near(q,X,Z)<4.15)})}const y=H(z);loft(rows.map(q=>q),CURB,[1],con)});
 // lines, lying on the pavement and following it
 {const by=new Map();for(const l of lines){const[x0,z0,x1,z1,w,y]=l,L=Math.hypot(x1-x0,z1-z0);if(L<.3)continue;const g=new T.PlaneGeometry(w,L).rotateX(-Math.PI/2).rotateY(Math.atan2(x1-x0,z1-z0)).translate((x0+x1)/2,H((z0+z1)/2)+(y||.03),(z0+z1)/2),k=Math.floor(x0/90)+','+Math.floor(z0/90);by.has(k)?by.get(k).push(g):by.set(k,[g])}for(const q of by.values())put(mergeGeometries(q),white)}
 // a wheel stop at the head of every stall
 const heads=[];for(const a of lines)for(const b of lines){if(a===b||Math.abs(a[4]-.11)>.001||b[4]!==a[4])continue;const dx=b[0]-a[0],dz=b[1]-a[1],d=Math.hypot(dx,dz);if(d<2.55||d>2.85)continue;const L=Math.hypot(a[2]-a[0],a[3]-a[1]);if(L<5||L>5.8)continue;const ux=(a[2]-a[0])/L,uz=(a[3]-a[1])/L;if(Math.abs(dx*ux+dz*uz)>.1||dx*uz-dz*ux<=0||Math.abs(b[2]-a[2]-dx)>.1||Math.abs(b[3]-a[3]-dz)>.1)continue;const x=(a[0]+b[0])/2+ux*.62,z=(a[1]+b[1])/2+uz*.62;heads.push([x,H(z)+.028,z,Math.atan2(ux,uz)])}
 const box=(w,h,d,x=0,y=0,z=0)=>new T.BoxGeometry(w,h,d).translate(x,y+h/2,z),inst=(g,m,L,far,sh)=>{if(!L.length)return;const o=new T.InstancedMesh(g,m,L.length),d=new T.Object3D();L.forEach((a,i)=>{d.position.set(a[0],a[1],a[2]);d.rotation.set(0,a[3]||0,0);d.updateMatrix();o.setMatrixAt(i,d.matrix)});o.receiveShadow=true;o.castShadow=!!sh;Object.assign(o.userData,{cell:60,far,air:9e9});o.computeBoundingSphere();G.add(o)};
 const flat=g=>g.index?g.toNonIndexed():g;
 // cast iron cover: frame, lid with a raised grid, two lift holes
 {const p=[new T.RingGeometry(.345,.425,36).rotateX(-Math.PI/2).translate(0,.012,0),new T.CylinderGeometry(.33,.33,.012,36).translate(0,.004,0),new T.RingGeometry(.285,.305,36).rotateX(-Math.PI/2).translate(0,.0135,0),new T.CylinderGeometry(.425,.425,.012,36,1,true).translate(0,.006,0)];for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++){const x=i*.062,z=j*.062;if(Math.hypot(x,z)<.265&&!(j===0&&Math.abs(i)===3))p.push(box(.034,.006,.034,x,.009,z))}
  inst(mergeGeometries(p.map(flat)),iron,covers,small?45:80);inst(mergeGeometries([new T.RingGeometry(.33,.346,36).rotateX(-Math.PI/2).translate(0,.0075,0),box(.03,.001,.045,-.186,.0105),box(.03,.001,.045,.186,.0105)].map(flat)),pit,covers,small?25:45);
  const v=[new T.CylinderGeometry(.115,.125,.012,20).translate(0,.004,0),new T.RingGeometry(.075,.09,20).rotateX(-Math.PI/2).translate(0,.0112,0),box(.05,.004,.02,0,.01,0)];inst(mergeGeometries(v.map(flat)),iron,valves,45)}
 // gutter drain: frame, bars across the flow, a throat in the curb
 {const p=[box(.96,.02,.045,0,0,-.21),box(.96,.02,.045,0,0,.17),box(.045,.02,.42,-.458,0,-.02),box(.045,.02,.42,.458,0,-.02),box(1.02,.05,.20,0,.055,.40)];for(let i=0;i<13;i++)p.push(box(.026,.016,.36,-.40+i*.0667,0,-.02));for(const z of[-.10,.06])p.push(box(.9,.012,.022,0,0,z));inst(mergeGeometries(p.map(flat)),iron,drains,small?60:110);inst(mergeGeometries([box(.92,.004,.38,0,0,-.02),box(.94,.06,.02,0,.0,.292)].map(flat)),pit,drains,small?60:110)}
 // concrete wheel stop with sloped sides and two pins
 {const s=new T.Shape([[-.075,0],[-.055,.095],[-.035,.112],[.035,.112],[.055,.095],[.075,0]].map(a=>new T.Vector2(...a))),g=new T.ExtrudeGeometry(s,{depth:1.72,bevelEnabled:true,bevelThickness:.03,bevelSize:.012,bevelSegments:2,curveSegments:1}).translate(0,.012,-.86).rotateY(Math.PI/2);inst(g,stop,heads,small?70:150,1);inst(mergeGeometries([-.6,.6].map(x=>new T.CylinderGeometry(.018,.018,.012,10).translate(x,.142,0))),iron,heads,30)}
 return{group:G,yellow,white,counts:{covers:covers.length,drains:drains.length,valves:valves.length,stops:heads.length,lines:lines.length}};
}
