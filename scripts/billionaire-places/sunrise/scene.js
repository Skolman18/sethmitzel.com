import * as T from 'three';
import {mergeGeometries,mergeVertices} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {makeKit,rnd,rr,reseed} from '../kit.js';
import GRID from './grid.json';
// x is east, z is south, in metres from this point. Heights are U.S. Geological Survey ground heights (tenths of a metre), every 26 m east and 28 m south.
export const LON=-100.7142671,LAT=46.84885095,BASE=551.54;
const raw=(x,z)=>{let u=Math.min(29.999,Math.max(0,(x+400)/26)),v=Math.min(31.999,Math.max(0,(z+420)/28));const i=u|0,j=v|0,g=(a,b)=>GRID[b*31+a]/10-BASE;u-=i;v-=j;return(g(i,j)*(1-u)+g(i+1,j)*u)*(1-v)+(g(i,j+1)*(1-u)+g(i+1,j+1)*u)*v};
const soft=(x,z)=>{let s=0,w=0;for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++){const k=Math.exp(-(a*a+b*b)/3);s+=k*raw(x+a*13,z+b*14);w+=k}return s/w};
// the open field, stopping short of the homes and roads already there
const SITE=[[-352,-394],[356,-394],[356,322],[205,322],[120,300],[62,262],[36,250],[36,196],[-108,196],[-108,150],[-276,150],[-276,-22],[-352,-28]].map(p=>new T.Vector2(...p));
const inP=(x,z,poly=SITE)=>{let c=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a.y>z)!==(b.y>z)&&x<(b.x-a.x)*(z-a.y)/(b.y-a.y)+a.x)c=!c}return c};
export const acres=Math.abs(T.ShapeUtils.area(SITE))/4046.86;
const ss=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x)};
// gentle bend so the streets follow the hill instead of a stiff grid
const W=(u,v)=>{const t=ss(0,90,Math.min(u+352,356-u))*ss(0,60,v+394);return[u+t*7*Math.sin(v/95),v+t*13*Math.sin((u+30)/118)]};
const PARK=[-77,145,-182,-38],pc=(u,v)=>W(u,v);
const C={hoops:pc(-48,-150),tennis:pc(104,-142),play:pc(-42,-72),pav:pc(104,-74),pond:pc(28,-66)};
const LEVEL=[[...C.hoops,21,17],[...C.tennis,30,21],[...C.play,17,14],[...C.pav,13,11]].map(([x,z,a,b])=>{let s=0,n=0;for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){s+=soft(x+i*a,z+j*b);n++}return[x,z,a,b,s/n]});
const pondY=soft(...C.pond)-.5;
export const H=(x,z)=>{let y=soft(x,z);for(const[cx,cz,a,b,l]of LEVEL){const d=Math.max(Math.abs(x-cx)-a,Math.abs(z-cz)-b);if(d<14)y=l+(y-l)*ss(0,14,d)}const e=Math.hypot((x-C.pond[0])/32,(z-C.pond[1])/20);if(e<1.7)y=e<1?pondY-1.3*(1-e*e):pondY+(y-pondY)*ss(1,1.7,e);return y+.45};
export const ground=(x,z)=>inP(x,z)?H(x,z):null;
export {W,C,SITE};
export function build(renderer){reseed(41);
 const K=makeKit(renderer,{sun:{}}),{tint,bx,inst,carP,manP,small,site,board,box}=K;let flatPhoto=1;
 const SV=[...Array(9)].map((_,k)=>-352+k*80),NS=[-86,154];
 const okS=(u,v)=>{const p=W(u,v);return[[12,0],[-12,0],[0,12],[0,-12]].every(q=>inP(p[0]+q[0],p[1]+q[1]))};
 // streets as runs of points
 const runs=[];SV.forEach((v,k)=>{let r=null;for(let u=-342;u<=346;u+=4){const cut=k===3&&u>-86&&u<154,o=okS(u,v)&&!cut;if(o){if(!r){r={k,v,a:u};runs.push(r)}r.b=u}else r=null}});
 const R0=runs.filter(r=>r.b-r.a>50);R0.forEach(r=>{for(const n of NS){if(Math.abs(r.a-n)<6)r.a=n;if(Math.abs(r.b-n)<6)r.b=n}});
 const cross=NS.map(u=>{let e=-404;for(let v=-404;v<330;v+=4)if(v<-380||okS(u,v))e=v;else break;const last=Math.max(...SV.filter(v=>v<=e+2));return{u,a:-404,b:last}});
 const line=(f,a,b,s=5)=>{const n=Math.max(2,Math.ceil(Math.abs(b-a)/s)),o=[];for(let i=0;i<=n;i++)o.push(f(a+(b-a)*i/n));return o};
 const paths=[...R0.map(r=>line(u=>W(u,r.v),r.a,r.k===4&&r.b>300?372:r.b)),...cross.map(c=>line(v=>W(c.u,v),c.a,c.b))];
 const bulbs=[];R0.forEach(r=>{for(const [e,o]of[[r.a,-1],[r.b,1]]){if(NS.some(n=>Math.abs(n-e)<8)||(r.k===4&&o>0&&r.b>300))continue;bulbs.push(W(e,r.v))}});
 // lots along both sides of each street
 const LW=16.9,lots=[];R0.forEach(r=>{for(const o of[-1,1]){const cuts=[r.a,...NS.filter(n=>n>r.a+4&&n<r.b-4),r.b];for(let c=0;c<cuts.length-1;c++){const a=cuts[c]+(NS.includes(cuts[c])?8.5:2),b=cuts[c+1]-(NS.includes(cuts[c+1])?8.5:2),n=Math.floor((b-a)/LW),w=(b-a)/n;for(let i=0;i<n;i++){const u=a+(i+.5)*w,v=r.v+o*21,q=[[-w/2,-13.5],[w/2,-13.5],[-w/2,16.5],[w/2,16.5]].map(d=>W(u+d[0],v+o*d[1]));if(!q.every(p=>inP(...p)))continue;if(u>-86&&u<154&&v>PARK[2]-6&&v<PARK[3]+6)continue;const p=W(u,r.v+o*21),f=W(u,r.v);lots.push({x:p[0],z:p[1],ry:Math.atan2(f[0]-p[0],f[1]-p[1]),k:r.k,o,u,v,w,q})}}}});
 // duplexes sit around the park and along the north road; everything else is a house
 const score=l=>(l.k===2&&l.o<0||l.k===4&&l.o>0)&&l.u>-150&&l.u<215?0:l.k===0&&l.o<0?1:l.k===3?2:3;
 const total=lots.length;lots.sort((a,b)=>score(a)-score(b)||a.u-b.u);let extra=[];if(lots.length>460){const far=lots.slice(60).sort((a,b)=>(b.z+Math.abs(b.x)*.2)-(a.z+Math.abs(a.x)*.2)).slice(0,lots.length-460);extra=far;for(const f of far)lots.splice(lots.indexOf(f),1)}
 lots.forEach((l,i)=>{l.dup=i<60;l.t=l.dup?4:[0,1,2,3,1,2,0,3][rnd()*8|0];l.flip=rnd()<.5;l.y=Math.max(H(l.x,l.z),(H(...l.q[0])+H(...l.q[1]))/2)+.15});
 K.info={homes:lots.length-60+120,houses:lots.length-60,duplex:60,possible:total,acres:+acres.toFixed(1),park:+((PARK[1]-PARK[0])*(PARK[3]-PARK[2])/4046.86).toFixed(1)};

 /* ground */
 const S=small?3:7,X0=-362,Z0=-408,WX=738,WZ=738,cv=document.createElement('canvas');cv.width=WX*S;cv.height=WZ*S;const k=cv.getContext('2d');k.setTransform(S,0,0,S,-X0*S,-Z0*S);k.lineJoin=k.lineCap='round';
 k.fillStyle='#727a50';k.fillRect(X0,Z0,WX,WZ);for(let i=0;i<30000;i++){k.fillStyle=`hsla(${64+rnd()*28} ${20+rnd()*14}% ${30+rnd()*18}% / .2)`;const r=rr(.6,5);k.beginPath();k.ellipse(X0+rnd()*WX,Z0+rnd()*WZ,r,r*.6,rnd()*3,0,7);k.fill()}
 const poly=(p,c)=>{k.fillStyle=c;k.beginPath();p.forEach((q,i)=>i?k.lineTo(...q):k.moveTo(...q));k.closePath();k.fill()};
 lots.forEach(l=>{poly([l.q[0],l.q[1],l.q[3],l.q[2]],`hsla(${68+rnd()*20} ${20+rnd()*10}% ${33+rnd()*9}% / .75)`)});
 const st=(p,w,c,d)=>{k.strokeStyle=c;k.lineWidth=w;k.setLineDash(d||[]);k.beginPath();p.forEach((q,i)=>i?k.lineTo(...q):k.moveTo(...q));k.stroke();k.setLineDash([])},dot=(p,r,c)=>{k.fillStyle=c;k.beginPath();k.arc(...p,r,0,7);k.fill()};
 // driveways and patios in each lot's own frame
 const loc=(l,x,z)=>{const c=Math.cos(l.ry),s=Math.sin(l.ry);return[l.x+x*c+z*s,l.z-x*s+z*c]};
 const drv={0:[3.6,5.6],1:[3.4,5.6],2:[-3.2,5.8],3:[3.2,5.6]};
 lots.forEach(l=>{const m=l.flip?-1:1,q=(x0,z0,x1,z1,c)=>poly([loc(l,x0,z0),loc(l,x1,z0),loc(l,x1,z1),loc(l,x0,z1)],c);if(l.dup)for(const d of[-1,1])q(d*4.4-1.75,3,d*4.4+1.75,17,'#bdb9ae');else{const[a,w]=drv[l.t];q(m*a-w/2,3,m*a+w/2,17,'#bdb9ae');q(m*(a-4.6)-.6,4,m*(a-4.6)+.6,8,'#c6c2b7')}q(-2.4,-8.6,2.4,-4.6,'#aaa498')});
 for(const [w,c]of[[13.6,'#c2beb3'],[11.2,'#767f52'],[9.4,'#c9c5ba'],[8.6,'#5a5c5f']]){paths.forEach(p=>st(p,w,c));bulbs.forEach(p=>dot(p,w/2+7.5-(13.6-w)*.02,c))}
 bulbs.forEach(p=>{dot(p,3.4,'#c9c5ba');dot(p,3,'#6d7c45')});
 lots.forEach(l=>{const m=l.flip?-1:1,q=(x0,x1)=>poly([loc(l,x0,14),loc(l,x1,14),loc(l,x1,16.9),loc(l,x0,16.9)],'#bdb9ae');if(l.dup)for(const d of[-1,1])q(d*4.4-1.75,d*4.4+1.75);else{const[a,w]=drv[l.t];q(m*a-w/2,m*a+w/2)}});
 // the park
 {const e=(a,b)=>line(u=>W(u,b),PARK[0],PARK[1]),n=line(u=>W(u,PARK[2]),PARK[0],PARK[1]),s=line(u=>W(u,PARK[3]),PARK[1],PARK[0]);poly([...n,...line(v=>W(PARK[1],v),PARK[2],PARK[3]),...s,...line(v=>W(PARK[0],v),PARK[3],PARK[2])],'#6d7b49');for(let i=0;i<5000;i++){k.fillStyle=`hsla(${72+rnd()*22} 30% ${33+rnd()*12}% / .3)`;k.beginPath();k.arc(...W(rr(PARK[0],PARK[1]),rr(PARK[2],PARK[3])),rr(.3,1.4),0,7);k.fill()}
  const cr=(p,c)=>{const q=new T.CatmullRomCurve3(p.map(a=>new T.Vector3(...[W(...a)[0],0,W(...a)[1]])),!!c).getPoints(140).map(v=>[v.x,v.z]);st(q,3.1,'#d3cdbd');st(q,2.7,'#c8c1b0')};cr([[-70,-176],[34,-176],[138,-176],[138,-110],[138,-44],[80,-44],[28,-41],[-70,-44],[-70,-110]],1);cr([[-70,-110],[-20,-112],[30,-104],[78,-108],[138,-110]]);cr([[30,-176],[26,-140],[30,-104]]);cr([[-16,-66],[28,-94],[70,-64],[28,-41]],1);
  k.fillStyle='#5e6b41';k.beginPath();k.ellipse(...C.pond,33.6,21.4,0,0,7);k.fill();
  const rc=(c,a,b,col)=>{k.fillStyle=col;k.fillRect(c[0]-a,c[1]-b,a*2,b*2)};k.lineCap='butt';
  const L=(p,w=.09)=>{k.strokeStyle='#fff';k.lineWidth=w;k.beginPath();p.forEach((q,i)=>i?k.lineTo(...q):k.moveTo(...q));k.stroke()},bxl=(x,z,a,b,w)=>{k.strokeStyle='#fff';k.lineWidth=w||.09;k.strokeRect(x-a,z-b,a*2,b*2)};
  // two basketball courts, side by side, playing north and south
  rc(C.hoops,20,17,'#4d5f86');for(const o of[-9.6,9.6]){const x=C.hoops[0]+o,z=C.hoops[1];rc([x,z],7.6,14.3,'#a94f35');bxl(x,z,7.6,14.3,.12);L([[x-7.6,z],[x+7.6,z]]);k.beginPath();k.arc(x,z,1.8,0,7);k.stroke();for(const d of[-1,1]){rc([x,z+d*11.4],2.45,2.9,'#4d5f86');bxl(x,z+d*11.4,2.45,2.9);k.beginPath();k.arc(x,z+d*12.7,6.75,d>0?Math.PI:0,d>0?0:Math.PI);k.stroke()}}
  // three tennis courts
  rc(C.tennis,29,20,'#4f7a57');for(const o of[-18.6,0,18.6]){const x=C.tennis[0]+o,z=C.tennis[1];rc([x,z],5.5,11.9,'#2f5a8c');bxl(x,z,5.5,11.9,.1);bxl(x,z,4.1,11.9,.08);bxl(x,z,4.1,6.4,.08);L([[x,z-6.4],[x,z+6.4]],.08)}
  k.fillStyle='#b99a6b';k.beginPath();k.ellipse(...C.play,16,13,0,0,7);k.fill();rc(C.pav,12,9,'#cbc4b4');k.lineCap='round'}
 k.globalCompositeOperation='destination-in';poly(SITE.map(p=>[p.x,p.y]),'#000');k.globalCompositeOperation='source-over';
 paths.forEach(p=>{const q=p.filter(a=>!inP(...a));if(q.length)st(p.filter((a,i)=>!inP(...a)||p[i+1]&&!inP(...p[i+1])||p[i-1]&&!inP(...p[i-1])),8.6,'#5a5c5f')});
 const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=renderer.capabilities.getMaxAnisotropy();
 const g=new T.PlaneGeometry(WX,WZ,small?92:148,small?92:148);g.rotateX(-Math.PI/2);g.translate(X0+WX/2,0,Z0+WZ/2);const gp=g.attributes.position,Y=[];for(let i=0;i<gp.count;i++){Y[i]=H(gp.getX(i),gp.getZ(i));gp.setY(i,Y[i])}g.computeVertexNormals();
 const gm=new T.Mesh(g,new T.MeshStandardMaterial({map:tex,roughness:.96,alphaTest:.5}));gm.receiveShadow=true;K.root.add(gm);
 {const v=[],ix=[];const e=[];SITE.forEach((p,i)=>{const q=SITE[(i+1)%SITE.length],n=Math.ceil(p.distanceTo(q)/6);for(let j=0;j<n;j++)e.push(p.clone().lerp(q,j/n))});e.push(e[0]);e.forEach((p,i)=>{const y=H(p.x,p.y);v.push(p.x,y,p.y,p.x,y-5,p.y);if(i)ix.push(i*2-2,i*2-1,i*2,i*2,i*2-1,i*2+1)});const q=new T.BufferGeometry();q.setAttribute('position',new T.Float32BufferAttribute(v,3));q.setIndex(ix);q.computeVertexNormals();K.root.add(new T.Mesh(q,new T.MeshStandardMaterial({color:'#646c42',side:2,roughness:1})))}

 /* house kit: front faces +z. Three layers each: walls and roof take a colour, trim keeps its own */
 const prism=(w,d,rise,x,y,z,ax,over)=>{const W2=w/2+over,s=new T.Shape([[-W2,-over*rise/(w/2)],[0,rise],[W2,-over*rise/(w/2)],[W2,.28-over*rise/(w/2)],[0,rise+.3],[-W2,.28-over*rise/(w/2)]].map(a=>new T.Vector2(...a)));const r=new T.ExtrudeGeometry(s,{depth:d+over*2,bevelEnabled:false});r.translate(0,0,-d/2-over);const f=new T.ExtrudeGeometry(new T.Shape([[-w/2,0],[0,rise],[w/2,0]].map(a=>new T.Vector2(...a))),{depth:d-.1,bevelEnabled:false});f.translate(0,0,-d/2+.05);for(const q of[r,f]){if(ax)q.rotateY(Math.PI/2);q.translate(x,y,z)}return[tint(r,'#fff'),tint(f,'#fff')]};
 const WN='#33485a',TR='#f4f2ec';
 const house=(blocks,opt)=>{const B=[],Rf=[],D=[];for(const[x,z,w,d,h,rise,ax,y0=0]of blocks){B.push(bx('#fff',x,y0-(y0?0:3),z,w,h+(y0?0:3),d));const[r,f]=ax?prism(d,w,rise,x,y0+h,z,1,.5):prism(w,d,rise,x,y0+h,z,0,.5);Rf.push(r);B.push(f)}
  const win=(x,y,z,w,h,sd)=>{if(sd){D.push(bx(TR,x,y-.1,z,.08,h+.2,w+.24),bx(WN,x,y,z,.14,h,w))}else D.push(bx(TR,x,y-.1,z,w+.24,h+.2,.08),bx(WN,x,y,z,w,h,.14))};
  opt.win.forEach(a=>win(...a));opt.gar.forEach(([x,z,w])=>{D.push(bx(TR,x,.05,z,w,2.35,.1));for(let i=1;i<4;i++)D.push(bx('#cfcbc1',x,i*.58,z+.03,w,.04,.08))});opt.door.forEach(([x,z,c])=>D.push(bx(TR,x,.1,z,1.3,2.35,.08),bx(c,x,.1,z,1,2.15,.16)));(opt.bx||[]).forEach(a=>D.push(bx(...a)));if(opt.stone)opt.stone.forEach(a=>D.push(bx('#a79c8b',...a)));return[mergeGeometries(B),mergeGeometries(Rf),mergeGeometries(D)]};
 const porch=(x,z,w,d)=>[['#cfc9bc',x,-.6,z,w,.7,d],['#e9e6de',x,2.7,z,w+.4,.22,d+.3],[TR,x-w/2+.15,.1,z+d/2-.15,.2,2.6,.2],[TR,x+w/2-.15,.1,z+d/2-.15,.2,2.6,.2]];
 const types=[
  house([[-1,-2,12.6,8.6,3,2.3,1],[3.6,2.4,6.2,6,2.8,2.1,0]],{win:[[-4.6,1,2.36,2.4,1.4],[-1.2,1,2.36,1.4,1.4],[-4.6,1,-6.36,2.2,1.3],[-1,1,-6.36,1.2,1.3],[2.6,.9,-6.36,2.6,1.7],[-7.36,1,-2,1.4,1.3,1]],gar:[[3.6,5.46,5]],door:[[-2.9,2.4,'#7a2a2a']],bx:porch(-2.9,3.2,3.4,1.7),stone:[[.75,-.5,5.46,.5,2.6,.14],[6.45,-.5,5.46,.5,2.6,.14]]}),
  house([[-1.4,-1.8,9.6,8.4,5.7,2.6,1],[3.4,2,6.2,6.6,2.9,2.1,0]],{win:[[-4,1,2.46,2,1.5],[-4,3.8,2.46,1.7,1.4],[-1.6,3.8,2.46,1.2,1.4],[1.4,3.8,2.46,1.7,1.4],[-4,3.8,-6.06,1.6,1.3],[1.4,3.8,-6.06,1.6,1.3],[-1.4,.9,-6.06,3,1.8],[-6.26,3.8,-2,1.4,1.3,1]],gar:[[3.4,5.36,5]],door:[[-1.6,2.5,'#24406b']],bx:porch(-1.8,3.4,3.2,1.8),stone:[[-1.4,-.5,2.44,9.62,1.3,.1]]}),
  house([[1.6,-1.8,10.6,8.8,3.9,2.2,1],[-3.2,2.2,6.4,6.4,4.6,2.4,0]],{win:[[4,1.5,2.66,2.4,1.5],[1.2,1.5,2.66,1.4,1.5],[-3.2,3.05,5.46,2.6,1.2],[4,1.4,-6.26,2.2,1.5],[0,1.4,-6.26,2.4,1.8],[6.96,1.5,-2,1.6,1.3,1]],gar:[[-3.2,5.46,5.1]],door:[[1.35,2.7,'#3b5a44']],bx:porch(1.7,3.4,2.6,1.6)}),
  house([[-1,-2.2,11.4,8.2,5.6,2.4,1],[-3.6,-.2,4.8,6.6,5.6,2.2,0],[3.2,2,6,6.4,2.9,1.9,0]],{win:[[-3.6,.9,3.16,2.8,1.7],[-3.6,3.7,3.16,2.6,1.5],[1,3.7,1.96,1.5,1.4],[3.6,3.7,1.96,1.5,1.4],[-3.6,3.7,-6.36,1.8,1.4],[2,3.7,-6.36,1.8,1.4],[-1,.9,-6.36,3.2,1.8]],gar:[[3.2,5.26,4.9]],door:[[-.4,2,'#8a5a2b']],bx:porch(-.4,2.7,2.2,1.6),stone:[[-3.6,-.5,3.14,4.82,1.2,.12]]}),
  house([[0,-1.8,14.4,9,5.6,2.6,1],[-3.6,1.8,4.8,3.4,5.4,1.9,0],[3.6,1.8,4.8,3.4,5.4,1.9,0]],{win:[[-3.6,3.6,3.56,2.4,1.4],[3.6,3.6,3.56,2.4,1.4],[-1,1,2.76,.9,1.3],[1,1,2.76,.9,1.3],[-5,3.6,-6.36,1.6,1.3],[-2,.9,-6.36,2.4,1.8],[2,.9,-6.36,2.4,1.8],[5,3.6,-6.36,1.6,1.3],[-7.26,3.6,-2,1.4,1.3,1],[7.26,3.6,-2,1.4,1.3,1]],gar:[[-4.4,3.56,2.9],[4.4,3.56,2.9]],door:[[-1.75,2.8,'#24406b'],[1.75,2.8,'#7a2a2a']],bx:[...porch(0,3.2,4.8,1.3),[TR,0,-.5,-1.8,.16,6,9.1]],stone:[[-3.6,-.5,3.54,4.82,1,.1],[3.6,-.5,3.54,4.82,1,.1]]})];
 const SID=['#e9e4d8','#cfd6d9','#b9c3c6','#d8cbb2','#f0ede5','#a9b4a4','#8f9ea8','#c7b79c','#dcdcd4','#7d8b95'],ROOF=['#55504c','#44484d','#6a5d52','#5d6166','#4b433e'];
 const D=new T.Object3D(),lay=(geo,list,o,col)=>{const m=new T.InstancedMesh(geo,new T.MeshStandardMaterial({vertexColors:true,...o}),list.length);list.forEach((l,i)=>{D.position.set(l.x,l.y,l.z);D.rotation.set(0,l.ry,0);D.scale.set(l.flip&&!l.dup?-1:1,1,1);D.updateMatrix();m.setMatrixAt(i,D.matrix);if(col)m.setColorAt(i,new T.Color(l[col]))});m.castShadow=m.receiveShadow=true;K.root.add(m)};
 lots.forEach(l=>{l.c=SID[rnd()*10|0];l.r=ROOF[rnd()*5|0]});
 types.forEach((t,i)=>[false,true].forEach(f=>{const L=lots.filter(l=>l.t===i&&(l.flip&&!l.dup)===f);if(!L.length)return;lay(t[0],L,{roughness:.85,side:f?1:0},'c');lay(t[1],L,{roughness:.9,side:f?1:0},'r');lay(t[2],L,{roughness:.5,side:f?1:0})}));

 /* trees: light enough for a whole neighborhood */
 const leaf=(cols,n,sq)=>{const a=[];const t=new T.CylinderGeometry(.12,.2,2.6,5);t.translate(0,1.3,0);a.push(tint(t,'#5b4a3a'));for(let i=0;i<n;i++){let q=new T.IcosahedronGeometry(1,small?1:i%2?1:2);q.deleteAttribute('normal');q.deleteAttribute('uv');q=mergeVertices(q,1e-3);const p=q.attributes.position,an=i/n*6.28,r=i?1:0,s=rr(1.1,1.5),oy=i?rr(2.9,4.2):4.8;for(let j=0;j<p.count;j++){const x=p.getX(j),y=p.getY(j),z=p.getZ(j),f=1+.17*Math.sin(x*6+i)*Math.sin(y*7+i)+.1*Math.sin(z*9);p.setXYZ(j,x*f*s+Math.cos(an)*r,y*f*s*sq+oy,z*f*s+Math.sin(an)*r)}q.computeVertexNormals();const c=tint(q,cols[i%cols.length]),C2=c.attributes.color,Q=c.attributes.position;for(let j=0;j<C2.count;j++){const f=.62+.5*Math.max(0,Math.min(1,(Q.getY(j)-2)/4));C2.setXYZ(j,C2.getX(j)*f,C2.getY(j)*f,C2.getZ(j)*f)}a.push(c)}return a};
 const pine=[];{const t=new T.CylinderGeometry(.14,.2,1.2,5);t.translate(0,.6,0);pine.push(tint(t,'#5b4a3a'));[[2,3,2.3],[1.6,2.7,3.9],[1.1,2.4,5.5]].forEach(([r,h,y])=>{const c=new T.ConeGeometry(r,h,8);c.translate(0,y,0);pine.push(tint(c,'#3d5237'))})}
 const TR3=[[],[],[]],pl=(x,z,s,t)=>{if(inP(x,z))TR3[t??(rnd()<.16?2:rnd()*2|0)].push([x,H(x,z)-.1,z,rnd()*6,s,rr(.92,1.12)])};
 lots.forEach(l=>{const m=l.flip?-1:1,a=l.dup?0:m*(drv[l.t][0]>0?-1:1)*Math.abs(drv[l.t][0])*1.75;pl(...loc(l,a,11),rr(.7,1.05),rnd()*2|0);if(rnd()<.62)pl(...loc(l,rr(-6,6),rr(-15,-10.5)),rr(.8,1.25))});
 const PK=[C.hoops.concat(24,20),C.tennis.concat(32,24),C.play.concat(18,15),C.pav.concat(15,12),C.pond.concat(37,24)];for(let i=0;i<(small?150:300);i++){const u=rr(PARK[0]+2,PARK[1]-2),v=rr(PARK[2]+2,PARK[3]-2),p=W(u,v);if(PK.some(q=>Math.abs(p[0]-q[0])<q[2]&&Math.abs(p[1]-q[1])<q[3]))continue;if(Math.abs(v+110)<6||Math.abs(v+176)<4||Math.abs(v+43)<4||Math.abs(u+70)<4||Math.abs(u-138)<4||Math.abs(u-28)<5||(Math.abs(u-28)<30&&v<-108&&v>-168))continue;pl(...p,rr(.95,1.5))}
 extra.forEach(l=>{for(let i=0;i<3;i++)pl(l.x+rr(-6,6),l.z+rr(-9,9),rr(.9,1.4))});
 inst(leaf(['#55692f','#647a38','#4a5e2a'],5,.88),TR3[0].length?TR3[0]:[[0,-99,0]],{roughness:1});
 inst(leaf(['#6d7f3c','#7b8c48','#5d6f34'],5,1),TR3[1],{roughness:1});inst(pine,TR3[2],{roughness:1});K.info.trees=TR3.flat().length;
 // cars and people
 const PT=['#e9e9e6','#1f2327','#8d9398','#7f1d22','#22406b','#c9c4b6','#4a5a45'],SH=['#c23b3b','#e8e3d6','#2f5d9b','#e0b13c','#4b8a5a','#8a4f8f'],cars=[],ppl=[];
 lots.forEach(l=>{const n=l.dup?2:1;for(let i=0;i<n;i++)if(rnd()<.58){const x=l.dup?(i?4.4:-4.4):(l.flip?-1:1)*(drv[l.t][0]+(rnd()<.5?1.3:-1.3)),p=loc(l,x,rr(8.6,10.2));cars.push([...[p[0],H(...p)+.05,p[1]],l.ry+(rnd()<.8?Math.PI:0),1,1,PT[rnd()*7|0]])}});
 paths.forEach(p=>{for(let i=6;i<p.length-4;i+=rr(12,30)|0){const a=p[i],b=p[i+1],d=Math.atan2(b[0]-a[0],b[1]-a[1]),s=rnd()<.5?1:-1,x=a[0]+Math.cos(d)*2*s,z=a[1]-Math.sin(d)*2*s;if(inP(x,z))cars.push([x,H(x,z)+.05,z,d+(s>0?0:Math.PI),1,1,PT[rnd()*7|0]])}});
 const pp=(x,z)=>ppl.push([x,H(x,z),z,rnd()*6,rr(.9,1.05),1,SH[rnd()*6|0]]);for(let i=0;i<14;i++)pp(C.hoops[0]+rr(-15,15),C.hoops[1]+rr(-12,12));for(const o of[-18.6,0,18.6])for(const d of[-1,1])pp(C.tennis[0]+o+rr(-3,3),C.tennis[1]+d*rr(8,12));for(let i=0;i<24;i++)pp(C.play[0]+rr(-13,13),C.play[1]+rr(-10,10));for(let i=0;i<20;i++)pp(C.pav[0]+rr(-10,10),C.pav[1]+rr(-8,8));for(let i=0;i<34;i++)pp(...W(rr(8,52),rr(-164,-114)));lots.forEach(l=>{if(rnd()<.22)pp(...loc(l,rr(-6,6),rr(9,15)))});
 inst(carP(),cars,{roughness:.3,metalness:.25});inst(manP(),ppl,{roughness:.9});

 /* park pieces and street lamps */
 site('sun',()=>{const hp=LEVEL[0][4]+.45,tn=LEVEL[1][4]+.45,py=LEVEL[2][4]+.45,pv=LEVEL[3][4]+.45;
  for(const o of[-9.6,9.6])for(const d of[-1,1]){const x=C.hoops[0]+o,z=C.hoops[1]+d*15;box('dark',x,hp,z,.2,3.6,.2);box('dark',x,hp+3.4,z-d*.7,.12,.12,1.5);box('white',x,hp+2.9,z-d*1.4,1.8,1.1,.06);const g=new T.TorusGeometry(.23,.03,6,16);g.rotateX(Math.PI/2);g.translate(x,hp+3.05,z-d*1.7);K.add('rust',g)}
  for(const o of[-18.6,0,18.6]){box('white',C.tennis[0]+o,tn+.9,C.tennis[1],12.8,.06,.06);const g=new T.BoxGeometry(12.8,.9,.03);g.translate(C.tennis[0]+o,tn+.45,C.tennis[1]);K.add('dark2',g);for(const q of[-6.4,6.4])box('dark',C.tennis[0]+o+q,tn,C.tennis[1],.1,1.07,.1)}
  const fence=(c,a,b,y,h)=>{for(const [x,z,w,d]of[[c[0],c[1]-b,a*2,.04],[c[0],c[1]+b,a*2,.04],[c[0]-a,c[1],.04,b*2],[c[0]+a,c[1],.04,b*2]]){box('mesh',x,y,z,w,h,d);box('dark',x,y+h,z,w+.05,.07,d+.05);const n=Math.round(Math.max(w,d)/3.4);for(let i=0;i<=n;i++)box('dark',x+(w>d?-w/2+i*w/n:0),y,z+(d>w?-d/2+i*d/n:0),.08,h,.08)}};fence(C.tennis,29,20,tn,3);
  for(const c of[C.hoops,C.tennis])for(const a of[-1,1])for(const b of[-1,1]){const x=c[0]+a*(c===C.hoops?20:29),z=c[1]+b*(c===C.hoops?17:20),y=c===C.hoops?hp:tn;box('steel',x,y,z,.18,9,.18);box('bulb',x-a*.4,y+8.8,z-b*.3,1.1,.35,.5)}
  // playground
  {const [x,z]=C.play;const tw=(a,b,h,m)=>{for(const i of[-1,1])for(const j of[-1,1])box('gold',x+a+i,py,z+b+j,.14,h+1.8,.14);box('wood',x+a,py+h,z+b,2.2,.14,2.2,0,2);const g=new T.ConeGeometry(1.9,1.3,4);g.rotateY(Math.PI/4);g.translate(x+a,py+h+2.4,z+b);K.add(m,g)};tw(-3,0,1.7,'rust');tw(3,1,2.1,'navy');box('wood',x,py+1.8,z+.5,4,.12,1.1,0,2);for(const[a,b,h,m]of[[-3,-3,1.75,'gold'],[3,4.1,2.15,'rust']]){const g=new T.BoxGeometry(.9,.1,4);g.rotateX((b<0?-1:1)*Math.atan2(h,3.6));g.translate(x+a,py+h/2,z+b);K.add(m,g)}for(const a of[-10,-7,8,11]){for(const j of[-1.6,1.6])box('steel',x+a,py,z-6+j*(1),.1,2.6,.1);}for(const a of[-8.5,9.5]){box('steel',x+a,py+2.6,z-7.6,3.2,.1,.1);for(const q of[-.7,.7]){box('dark',x+a+q,py+.6,z-7.6,.04,2,.04);box('rust',x+a+q,py+.5,z-7.6,.6,.08,.3)}for(const q of[-1.6,1.6])box('steel',x+a+q,py,z-7.6,.1,2.6,.1)}}
  // picnic shelter
  {const [x,z]=C.pav;for(const a of[-8,-2.7,2.7,8])for(const b of[-5,5])box('stone',x+a,pv,z+b,.7,1.1,.7,0,2),box('wood',x+a,pv+1.1,z+b,.35,2.2,.35,0,2);K.gable([x,z],Math.PI/2,pv+3.3,11,18,2.8,'copper',1.2,'wood');for(const a of[-5.4,0,5.4])for(const b of[-2.2,2.2]){box('wood',x+a,pv+.7,z+b,2.2,.08,.9,0,2);for(const q of[-.85,.85])box('wood',x+a,pv+.42,z+b+q,2.2,.07,.35,0,2);box('dark',x+a,pv,z+b,.2,.7,1.6)}}
  // pond
  {const g=new T.CircleGeometry(1,56);g.rotateX(-Math.PI/2);g.scale(32,1,20);const w=new T.Mesh(g,new T.MeshStandardMaterial({color:'#3a5560',roughness:.08,metalness:.15,envMapIntensity:.9}));w.position.set(C.pond[0],pondY+.3,C.pond[1]);w.receiveShadow=true;K.G.add(w);box('wood',C.pond[0]+20,pondY+.6,C.pond[1]-12,2.4,.16,16,.5,2.4);for(let i=0;i<46;i++){const a=i/46*6.28+rr(-.05,.05),g2=new T.DodecahedronGeometry(rr(.4,.9));g2.translate(C.pond[0]+Math.cos(a)*32.3,pondY+.35,C.pond[1]+Math.sin(a)*20.3);K.add('stone',g2)}}
  // lamps and the sign at the north entrance
  const lamp=(x,z)=>{const y=H(x,z);box('dark',x,y,z,.12,4.6,.12);box('bulb',x,y+4.6,z,.42,.36,.42);box('dark',x,y+4.95,z,.6,.09,.6)};paths.forEach(p=>{for(let i=3;i<p.length-2;i+=9){const a=p[i],b=p[i+1],d=Math.atan2(b[0]-a[0],b[1]-a[1]),x=a[0]+Math.cos(d)*5.4,z=a[1]-Math.sin(d)*5.4;if(inP(x,z))lamp(x,z)}});for(const [u,v]of[[-70,-140],[-70,-80],[138,-140],[138,-80],[0,-176],[70,-176],[0,-44],[70,-44],[0,-110],[56,-107]])lamp(...W(u,v+3));
  {const p=W(-72,-385),y=H(...p);box('stone',p[0],y-1,p[1],10,2,1,0,3);box('navy',p[0],y+1,p[1],9,1.7,.6);for(const q of[-1,1])board('HOMES BY SUNRISE',8.4,.95,p[0],y+1.85,p[1]+q*.33,q>0?0:Math.PI,'#fff')}});
 // backup photo: drape it over the same hill
 const level=ph=>{const m=ph.children[1],q=m.geometry.parameters,g=new T.PlaneGeometry(q.width,q.height,150,180),p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i)+m.position.x,z=-p.getY(i)+m.position.z;p.setZ(i,Math.min(soft(x,z)-.4,(ground(x,z)??99)-1.6))}m.geometry=g;ph.children[0].position.y=-14};
 return{root:K.root,groups:K.groups,info:K.info,step:K.step,level}}
