import * as T from 'three';
import {onModels,carM,under} from './bay2/look/models.js';
// The car for walk mode. It stays on the pavement, and the camera rides above and behind it (the camera lives in walk.js).
//   W.roads = {lines:[[points,half width]], discs:[[x,z,r]], rects:[[ox,oz,cos,sin,u0,u1,v0,v1]], cars:[[x,z,turn]]}
const EDGE=.3,TOP=29,BACK=7,BASE=3.24;
function carMesh(){
 const g=new T.Group(),m=(c,o)=>new T.MeshStandardMaterial({color:c,roughness:.5,...o}),paint=m('#b3202a',{roughness:.28,metalness:.25}),glass=m('#18222c',{roughness:.08,metalness:.3}),dark=m('#1b1d20',{roughness:.85}),chrome=m('#d4d8dc',{roughness:.25,metalness:.8}),tire=m('#17181a',{roughness:.95}),head=m('#fffbe8',{emissive:'#fff3cf',emissiveIntensity:.7}),tail=m('#8d1016',{emissive:'#ff1a1a',emissiveIntensity:.25});
 const put=(geo,mt,x=0,y=0,z=0,p=g)=>{const o=new T.Mesh(geo,mt);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;p.add(o);return o},box=(mt,x,y,z,w,h,d)=>put(new T.BoxGeometry(w,h,d),mt,x,y,z);
 // side profiles are drawn nose to the right, then turned so the nose points down -z
 const side=(draw,w,mt,b=.05)=>{const s=new T.Shape();draw(s);const e=new T.ExtrudeGeometry(s,{depth:w-2*b,bevelEnabled:true,bevelSize:b,bevelThickness:b,bevelSegments:3,curveSegments:14});e.translate(0,0,-(w-2*b)/2);e.rotateY(Math.PI/2);return put(e,mt)};
 const AX=1.62,R=.5;
 side(s=>{s.moveTo(-2.6,.5);s.lineTo(-AX-R,.42);s.absarc(-AX,.42,R,Math.PI,0,true);s.lineTo(AX-R,.42);s.absarc(AX,.42,R,Math.PI,0,true);s.lineTo(2.52,.46);s.lineTo(2.62,.62);s.lineTo(2.58,.98);s.quadraticCurveTo(2.5,1.12,2.1,1.15);s.lineTo(1.05,1.22);s.lineTo(-2.6,1.22)},1.92,paint);
 side(s=>{s.moveTo(1.16,1.2);s.lineTo(.42,1.8);s.lineTo(-.86,1.8);s.lineTo(-1.02,1.2)},1.66,glass,.04);
 side(s=>{s.moveTo(.46,1.79);s.lineTo(.34,1.9);s.lineTo(-.8,1.9);s.lineTo(-.92,1.79)},1.68,paint,.04);
 for(const x of[-.82,.82]){const a=box(paint,x,1.52,-.77,.07,.92,.09);a.rotation.x=.9;box(paint,x,1.5,.28,.06,.6,.1);box(paint,x,1.5,.93,.06,.62,.14)}
 box(dark,0,1.275,1.8,1.5,.02,1.4);for(const x of[-.84,.84])box(paint,x,1.32,1.8,.17,.1,1.58);box(paint,0,1.32,2.55,1.8,.1,.12);
 box(dark,0,.86,-2.64,1.24,.3,.06);box(chrome,0,.86,-2.68,1.2,.05,.04);box(chrome,0,.56,-2.66,1.9,.16,.14);box(chrome,0,.56,2.66,1.9,.16,.14);
 for(const x of[-.78,.78]){box(head,x,.9,-2.62,.32,.2,.1);box(paint,x*1.32,1.3,-.62,.2,.14,.1)}const T2=[-.84,.84].map(x=>box(tail,x,.98,2.64,.16,.34,.07));
 const wg=new T.CylinderGeometry(.41,.41,.27,24).rotateZ(Math.PI/2),hg=new T.CylinderGeometry(.24,.24,.285,10).rotateZ(Math.PI/2),sp=new T.BoxGeometry(.29,.05,.42),W=[];
 for(const z of[-AX,AX])for(const x of[-.86,.86]){const s=new T.Group(),r=new T.Group();s.position.set(x,.41,z);s.add(r);g.add(s);put(wg,tire,0,0,0,r);put(hg,chrome,0,0,0,r);for(let i=0;i<3;i++)put(sp,dark,0,0,0,r).rotation.x=i*Math.PI/3;W.push({s,r,front:z<0})}
 // the detailed body and wheels, once they have loaded
 onModels(m=>{const old=[...g.children].filter(o=>!W.some(w=>w.s===o));old.forEach(o=>o.visible=false);const b=new T.Mesh(m.rig.clone(),carM);{const c=b.geometry.attributes.color,i=b.geometry.attributes.id,k=new T.Color('#7d1218'),n=new Float32Array(c.array);for(let j=0;j<i.count;j++)if(i.getX(j)<.5)n.set([k.r,k.g,k.b],j*3);b.geometry.setAttribute('color',new T.BufferAttribute(n,3))}b.castShadow=b.receiveShadow=true;g.add(b,under(6.1));T2.forEach((o,i)=>{o.visible=true;o.position.set(i?.955:-.955,1.0,2.86);o.scale.set(.75,.95,.6)});W.forEach((w,i)=>{w.r.clear();const q=new T.Mesh(m.wheel.clone().translate(0,-.405,0),carM);q.castShadow=true;w.r.add(q);w.s.position.set(Math.sign(w.s.position.x)*.87,.405,w.front?-1.86:1.80)})});
 return{g,W,brake:v=>T2.forEach(o=>o.material.emissiveIntensity=v?2.2:.25)}}
export function makeDrive(W,root){
 const N=W.roads,p=new T.Vector3(),M=carMesh(),car=new T.Group();car.add(M.g);car.visible=false;root.add(car);let yaw=0,v=0,st=0,gy=0,tilt=0,lean=0,roll=0,has=false;
 const seg=(P,x,z)=>{let m=1e18,b=null;for(let i=1;i<P.length;i++){const a=P[i-1],c=P[i],dx=c[0]-a[0],dz=c[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1))),X=a[0]+dx*t,Z=a[1]+dz*t,d=(X-x)**2+(Z-z)**2;if(d<m){m=d;b=[X,Z,dx,dz]}}b[4]=Math.sqrt(m);return b};
 // how far off the pavement a point is (0 or less means on it), and the closest spot back on
 const off=(x,z)=>{let o=1e9,r=null;for(const[P,w]of N.lines){const q=seg(P,x,z),k=w+EDGE,e=q[4]-k;if(e<=0)return null;if(e<o){o=e;r=[q[0]+(x-q[0])*k/q[4],q[1]+(z-q[1])*k/q[4],q[2],q[3]]}}for(const[a,b,k]of N.discs){const d=Math.hypot(x-a,z-b),e=d-k;if(e<=0)return null;if(e<o){o=e;r=[a+(x-a)*k/d,b+(z-b)*k/d,-(z-b),x-a]}}
  for(const[a,b,c,s,u0,u1,v0,v1]of N.rects){const X=x-a,Z=z-b,u=c*X+s*Z,w=c*Z-s*X,U=Math.max(u0,Math.min(u1,u)),V=Math.max(v0,Math.min(v1,w)),e=Math.hypot(u-U,w-V);if(e<1e-6)return null;if(e<o){o=e;r=[a+c*U-s*V,b+s*U+c*V,U===u?c:-s,U===u?s:c]}}return r};
 const hit=(x,z)=>W.solid(x,z)||N.cars.some(([a,b,t])=>{const X=x-a,Z=z-b;if(Math.abs(X)+Math.abs(Z)>7)return false;const c=Math.cos(t),s=Math.sin(t);return Math.abs(X*c-Z*s)<1.8&&Math.abs(X*s+Z*c)<2.5});
 const bump=(x,z,a)=>{for(const k of[-2.1,0,2.1])if(hit(x-Math.sin(a)*k,z-Math.cos(a)*k))return true;return false};
 const high=(x,z,y)=>W.at(x,z,y)??y;
 // put the car in the right-hand lane of the nearest street, facing the way you were looking
 const place=(x,z,a)=>{let b=null;for(const[P]of N.lines){const q=seg(P,x,z);if(!b||q[4]<b[4])b=q}let t=Math.atan2(-b[2],-b[3]);if(Math.cos(t-a)<0)t+=Math.PI;yaw=t;const l=Math.hypot(b[2],b[3])||1;let X=b[0],Z=b[1];
  for(const s of[0,8,-8,16,-16,24]){const u=b[0]-Math.sin(t)*s+Math.cos(t)*1.9,w=b[1]-Math.cos(t)*s-Math.sin(t)*1.9;if(!off(u,w)&&!bump(u,w,t)){X=u;Z=w;break}}p.set(X,high(X,Z,W.flat),Z);gy=p.y;v=st=tilt=lean=0;has=true;car.visible=true;draw(0)};
 const draw=mv=>{car.position.copy(p);car.position.y+=.07;car.rotation.set(tilt,yaw,0,'YXZ');M.g.rotation.z=lean;roll-=mv/.41;for(const w of M.W){w.r.rotation.x=roll;if(w.front)w.s.rotation.y=st}};
 return{p,get yaw(){return yaw},get v(){return v},get has(){return has},place,hide(){car.visible=false;has=false;v=0},park(){v=0;st=0;M.brake(false);draw(0)},
  // where you stand after getting out: the driver's side, or whichever spot is clear
  exit(){for(const[a,b]of[[-1.9,0],[1.9,0],[0,3.8],[0,-3.8]]){const x=p.x+Math.cos(yaw)*a+Math.sin(yaw)*b,z=p.z-Math.sin(yaw)*a+Math.cos(yaw)*b;if(W.at(x,z,p.y)!=null&&!hit(x,z)&&!W.solid(x,z))return[x,z]}return[p.x,p.z]},
  step(dt,gas,turn){const x0=p.x,z0=p.z,rev=gas<0&&v<.3,brk=gas*v<0&&Math.abs(v)>.3;
   if(brk)v-=Math.sign(v)*Math.min(Math.abs(v),17*dt);else if(gas)v+=gas*(rev?4.5:8.5*(1-Math.max(0,v)/(TOP*1.06)))*dt;else v-=Math.sign(v)*Math.min(Math.abs(v),(1.6+Math.abs(v)*.16)*dt);v=Math.max(-BACK,Math.min(TOP,v));M.brake(brk);
   const lim=Math.min(.66,Math.atan(8.5*BASE/Math.max(1,v*v)));st+=(turn*lim-st)*Math.min(1,dt*(turn?6:9));
   const n=Math.max(1,Math.ceil(Math.abs(v)*dt/.35)),h=dt/n;for(let i=0;i<n;i++){const a=yaw+v*Math.tan(st)/BASE*h,l=v*h;let x=p.x-Math.sin(a)*l,z=p.z-Math.cos(a)*l;const r=l?off(x,z):null;let t=a;
     if(r){const lost=Math.min(1,Math.hypot(x-r[0],z-r[1])/Math.abs(l));x=r[0];z=r[1];v*=1-.45*lost*lost;let w=Math.atan2(-r[2],-r[3]);if(Math.cos(w-a)<0)w+=Math.PI;w=Math.atan2(Math.sin(w-a),Math.cos(w-a));if(Math.abs(w)<1.25)t=a+w*Math.min(1,Math.abs(l)*.16)}
     if(bump(x,z,t)&&!bump(p.x,p.z,yaw)){v*=-.18;break}
     p.x=x;p.z=z;yaw=t;gy=high(x,z,gy);p.y+=(gy-p.y)*Math.min(1,.12+Math.abs(l)*.9)}
   const s=Math.sin(yaw),c=Math.cos(yaw),f=high(p.x-s*1.6,p.z-c*1.6,gy),b=high(p.x+s*1.6,p.z+c*1.6,gy);tilt+=(Math.atan2(f-b,3.2)-tilt)*Math.min(1,dt*7);lean+=(Math.max(-.045,Math.min(.045,-v*v*Math.tan(st)/BASE*.006))-lean)*Math.min(1,dt*6);
   const mv=Math.hypot(p.x-x0,p.z-z0)*Math.sign(v);draw(mv);return Math.abs(mv)}}}
