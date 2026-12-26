import * as T from 'three';
import {mergeGeometries,mergeVertices} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
// Everything is in metres. x is east, z is south, y is up from the river surface.
// Points come from pixels on the 994x852 aerial photo, so they line up with the real ground.
export const LAT=46.8035+(426-330)*.017/994,LON=-100.8245+520/994*.017;
export const P=(x,y)=>new T.Vector2((x-520)*1.3056,(y-330)*1.9013);
const H=3.4;
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647,rr=(a,b)=>a+rnd()*(b-a);
const curve=(pts,n)=>new T.CatmullRomCurve3(pts.map(p=>{const v=P(...p);return new T.Vector3(v.x,0,v.y)}),false,'centripetal').getSpacedPoints(n).map(v=>new T.Vector2(v.x,v.z));
export const INNER=curve([[366,384],[392,380],[420,376],[446,373],[463,380],[465,405],[459,434],[457,456],[468,473],[490,470],[514,447],[540,426],[565,406],[580,385],[586,345],[584,300],[580,256],[568,227],[541,210],[506,212],[482,228],[472,262],[469,300],[465,334],[446,342],[422,343],[396,345],[370,346]],360);
export const OUTER=curve([[370,339],[396,335],[420,318],[430,290],[432,240],[438,198],[470,174],[520,164],[566,178],[602,202],[628,240],[641,290],[644,340],[634,380],[604,408],[568,437],[532,467],[502,495],[474,506],[448,492],[440,460],[444,420],[436,396],[414,390],[388,390],[368,392]],215);
const inPoly=(p,poly)=>{let c=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)c=!c}return c};
export const WATER=[...INNER,P(338,344),P(335,387)];
export const CUT=[...INNER,P(362,350),P(360,384)];
export const PAD=[...OUTER.slice().reverse(),...INNER.slice().reverse()].reverse();
export const flat=(poly,y)=>{const g=new T.ShapeGeometry(new T.Shape(poly.map(p=>new T.Vector2(p.x,-p.y))));g.rotateX(-Math.PI/2);g.translate(0,y,0);return g};
const isBeach=p=>{const a=P(450,425),b=P(552,500);return p.x>a.x&&p.x<b.x&&p.y>a.y&&p.y<b.y};

export function build(renderer){
 const root=new T.Group(),B={},mats={};seed=7;
 const std=(c,o={})=>new T.MeshStandardMaterial({color:c,roughness:.8,...o});
 const cv=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t};
 const planks=cv(256,256,(x,w,h)=>{for(let i=0;i<8;i++){const l=52+rnd()*14;x.fillStyle=`hsl(30 22% ${l}%)`;x.fillRect(0,i*32,w,31);x.fillStyle='#4a3d30';x.fillRect(0,i*32+31,w,1);for(let k=0;k<40;k++){x.fillStyle=`rgba(60,45,30,${rnd()*.14})`;x.fillRect(rnd()*w,i*32+rnd()*30,20+rnd()*90,1)}}});planks.wrapS=planks.wrapT=T.RepeatWrapping;
 const cedar=cv(256,256,(x,w,h)=>{for(let i=0;i<16;i++){x.fillStyle=`hsl(${22+rnd()*6} 42% ${34+rnd()*10}%)`;x.fillRect(i*16,0,15,h);x.fillStyle='#2c1c10';x.fillRect(i*16+15,0,1,h)}});cedar.wrapS=cedar.wrapT=T.RepeatWrapping;
 const stone=cv(256,256,(x,w,h)=>{x.fillStyle='#6d675e';x.fillRect(0,0,w,h);for(let r=0;r<10;r++)for(let i=-1;i<7;i++){x.fillStyle=`hsl(${32+rnd()*14} ${6+rnd()*9}% ${50+rnd()*20}%)`;x.fillRect(i*42+(r%2)*21+1,r*25.6+1,39,23)}});stone.wrapS=stone.wrapT=T.RepeatWrapping;
 const rock=cv(256,256,(x,w,h)=>{x.fillStyle='#6f6a61';x.fillRect(0,0,w,h);for(let i=0;i<420;i++){const s=6+rnd()*15;x.fillStyle=`hsl(35 ${4+rnd()*8}% ${36+rnd()*36}%)`;x.beginPath();x.ellipse(rnd()*w,rnd()*h,s,s*.7,rnd()*3,0,7);x.fill()}});rock.wrapS=rock.wrapT=T.RepeatWrapping;
 Object.assign(mats,{plank:std('#fff',{map:planks}),cedar:std('#fff',{map:cedar}),stone:std('#fff',{map:stone,roughness:.95}),white:std('#f1efe9',{roughness:.6}),dark:std('#2b2f33',{roughness:.5,metalness:.4}),roof:std('#3d4a52',{roughness:.45,metalness:.55}),roof2:std('#7a4634',{roughness:.55,metalness:.4}),gravel:std('#b9b4a8'),glass:new T.MeshPhysicalMaterial({color:'#4b6675',roughness:.06,metalness:.55,envMapIntensity:1.5}),steel:std('#c9ced2',{metalness:.7,roughness:.35}),float:std('#9aa0a2'),sand:std('#dccba3',{roughness:1}),canvasR:std('#b3262d',{side:2}),navy:std('#1c2f63',{side:2}),gold:std('#eab23a',{side:2}),warm:std('#ffdf9e',{emissive:'#ffcf80',emissiveIntensity:.55}),conc:std('#c8c4bb')});
 const add=(m,g)=>{(B[m]=B[m]||[]).push(g.index?g.toNonIndexed():g)};
 // box with its base at y; texture follows real size
 const M4=new T.Matrix4(),E=new T.Euler();
 const box=(m,x,y,z,w,h,d,ry=0,tile=0)=>{const g=new T.BoxGeometry(w,h,d);if(tile){const u=g.attributes.uv,n=g.attributes.normal;for(let i=0;i<u.count;i++){const ax=Math.abs(n.getX(i))>.5,ay=Math.abs(n.getY(i))>.5;u.setXY(i,u.getX(i)*(ax?d:w)/tile,u.getY(i)*(ay?d:h)/tile)}}g.translate(0,h/2,0);g.applyMatrix4(M4.makeRotationFromEuler(E.set(0,ry,0)).setPosition(x,y,z));add(m,g);return g};
 // a building kit: parts placed in the building's own frame
 const frame=(p,ry,y=H)=>{const c=Math.cos(ry),s=Math.sin(ry);return(m,x,yy,z,w,h,d,t=0,r=0)=>box(m,p.x+x*c+z*s,y+yy,p.y-x*s+z*c,w,h,d,ry+r,t)};
 const gable=(p,ry,y,w,d,rise,m,over=1.2,x0=0,z0=0)=>{const W=w/2+over,s=new T.Shape([[-W,0],[0,rise*(W/(w/2))],[W,0],[W,.35],[0,rise*(W/(w/2))+.4],[-W,.35]].map(a=>new T.Vector2(...a)));const g=new T.ExtrudeGeometry(s,{depth:d+over*2,bevelEnabled:false});g.translate(0,0,-d/2-over);const c=Math.cos(ry),sn=Math.sin(ry);g.applyMatrix4(M4.makeRotationY(ry).setPosition(p.x+x0*c+z0*sn,y-over*rise/(w/2),p.y-x0*sn+z0*c));add(m,g);
  const e=new T.ExtrudeGeometry(new T.Shape([[-w/2,0],[0,rise],[w/2,0]].map(a=>new T.Vector2(...a))),{depth:d-.6,bevelEnabled:false});e.translate(0,0,-d/2+.3);e.applyMatrix4(M4.makeRotationY(ry).setPosition(p.x+x0*c+z0*sn,y,p.y-x0*sn+z0*c));add('cedar',e)};
 // glass wall with frames, facing +z of its own frame
 const wall=(f,x,y,z,len,h,side,bay=2.4)=>{const X=side==='x';f('glass',x,y,z,X?.14:len,h,X?len:.14);const n=Math.max(1,Math.round(len/bay));for(let i=0;i<=n;i++){const o=-len/2+i*len/n;f('dark',x+(X?0:o),y,z+(X?o:0),X?.3:.13,h,X?.13:.3)}f('dark',x,y,z,X?.3:len,.16,X?len:.3);f('dark',x,y+h-.16,z,X?.3:len,.16,X?len:.3);f('dark',x,y+h*.68,z,X?.24:len,.08,X?len:.24)};

 /* ground, painted in one big texture */
 const b0=P(360,150),b1=P(655,515),S=renderer.capabilities.maxTextureSize>=8192&&!matchMedia('(max-width:760px)').matches?7.4:4;
 const cars=[],rigs=[],treeSpots=[];
 const gc=document.createElement('canvas');gc.width=(b1.x-b0.x)*S|0;gc.height=(b1.y-b0.y)*S|0;const c=gc.getContext('2d',{willReadFrequently:true});
 c.fillStyle='#6a7048';c.fillRect(0,0,gc.width,gc.height);
 for(let i=0;i<26000;i++){const s=(1+rnd()*5)*S*.35;c.fillStyle=`hsla(${58+rnd()*30} ${18+rnd()*14}% ${27+rnd()*17}% / .28)`;c.beginPath();c.ellipse(rnd()*gc.width,rnd()*gc.height,s,s*.6,rnd()*3,0,7);c.fill()}
 c.setTransform(S,0,0,S,-b0.x*S,-b0.y*S);c.lineJoin=c.lineCap='round';
 const line=(pts,w,col,dash)=>{c.strokeStyle=col;c.lineWidth=w;c.setLineDash(dash||[]);c.beginPath();pts.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));c.stroke();c.setLineDash([])};
 const rect=(p,w,d,a,col)=>{c.save();c.translate(p.x,p.y);c.rotate(-a);c.fillStyle=col;c.fillRect(-w/2,-d/2,w,d);c.restore()};
 const cr=(pts,n=60)=>curve(pts,n);
 // beach sand, then the promenade all the way around, then the trail
 const beach=INNER.filter(isBeach);line(beach,44,'#d9c79d');for(let i=0;i<2600;i++){const p=beach[rnd()*beach.length|0],a=rnd()*6.3,r=rnd()*21;c.fillStyle=`hsla(42 ${30+rnd()*20}% ${66+rnd()*16}% / .4)`;c.beginPath();c.arc(p.x+Math.cos(a)*r,p.y+Math.sin(a)*r,.3+rnd()*.7,0,7);c.fill()}
 const dry=INNER.filter(p=>!isBeach(p));let runs=[[]];INNER.forEach(p=>isBeach(p)?(runs[runs.length-1].length&&runs.push([])):runs[runs.length-1].push(p));runs=runs.filter(r=>r.length>2);
 const trail=cr([[384,341],[414,332],[438,312],[440,262],[446,210],[474,186],[520,176]]),trail2=cr([[380,387],[408,384],[438,386],[452,414],[448,456],[462,490],[482,494],[510,474],[548,444],[584,416],[610,394]]);
 line(trail,3.6,'#b8ad97');line(trail2,3.6,'#b8ad97');
 runs.forEach(r=>{line(r,17,'#8d8578');line(r,16.2,'#c9beaa');for(let i=0;i<r.length-1;i++){const a=r[i],b=r[i+1],n=new T.Vector2(b.y-a.y,a.x-b.x).normalize();for(let k=0;k<1;k+=.34){const q=a.clone().lerp(b,k);c.strokeStyle='rgba(120,108,90,.45)';c.lineWidth=.06;c.beginPath();c.moveTo(q.x-n.x*8,q.y-n.y*8);c.lineTo(q.x+n.x*8,q.y+n.y*8);c.stroke()}}line(r,10,'rgba(160,146,122,.35)')});
 const road=cr([[534,150],[540,168],[566,186],[602,212],[622,248],[630,292],[633,338],[624,374],[606,390]],90);
 line(road,10.4,'#a9a69d');line(road,8.6,'#4a4c4e');line(road,.16,'#e8c64a',[3,4]);
 const end=road[road.length-1];c.fillStyle='#4a4c4e';c.beginPath();c.arc(end.x,end.y,9,0,7);c.fill();c.fillStyle='#64723f';c.beginPath();c.arc(end.x,end.y,3.6,0,7);c.fill();
 const lot=(ctr,len,a,two=true,sw=2.7,sd=5.4,aisle=7,list=cars)=>{const D=sd*(two?2:1)+aisle;rect(ctr,len+3,D+2,a,'#a9a69d');rect(ctr,len+2,D+1,a,'#515355');c.save();c.translate(ctr.x,ctr.y);c.rotate(-a);c.strokeStyle='#f3f1ea';c.lineWidth=.12;const n=len/sw|0;for(const s of two?[-1,1]:[-1]){for(let i=0;i<=n;i++){const x=-n*sw/2+i*sw;c.beginPath();c.moveTo(x,s*D/2);c.lineTo(x,s*(D/2-sd));c.stroke();if(i<n&&rnd()<.76){const lx=x+sw/2,lz=s*(D/2-sd/2),co=Math.cos(a),sn=Math.sin(a);list.push([ctr.x+lx*co+lz*sn,ctr.y-lx*sn+lz*co,a+(s>0?0:Math.PI)])}}}c.restore()};
 lot(P(505,188),58,.06);line(cr([[528,186],[540,180],[548,176]],10),7,'#515355');
 lot(P(452,238),76,Math.PI/2,false,4,15,11,rigs);line(cr([[486,186],[462,190],[455,204]],12),7,'#515355');line(cr([[456,262],[464,266],[474,268]],6),23,'#9b9a94');
 const mb=P(605,302),rs=P(602,264),br=P(608,337),ev=P(556,197);
 rect(mb,30,62,0,'#cfc6b3');rect(rs,30,34,0,'#cfc6b3');rect(br,28,32,0,'#cfc6b3');rect(ev,44,26,-.42,'#cfc6b3');rect(P(590,283),18,20,0,'#c2b59b');rect(P(592,320),18,20,0,'#c2b59b');
 for(const q of [P(590,283),P(592,320)]){c.strokeStyle='#8f8167';c.lineWidth=.25;for(let r=2;r<9;r+=2){c.beginPath();c.arc(q.x,q.y,r,0,7);c.stroke()}}
 rect(P(478,489),20,12,-.3,'#cbbf9f');
 const img=c.getImageData(0,0,gc.width,gc.height).data;const grass=p=>{const i=(((p.y-b0.y)*S|0)*gc.width+((p.x-b0.x)*S|0))*4;return img[i+1]>img[i]&&img[i+1]>img[i+2]+22};
 const gt=new T.CanvasTexture(gc);gt.colorSpace=T.SRGBColorSpace;gt.anisotropy=renderer.capabilities.getMaxAnisotropy();
 const guv=g=>{const p=g.attributes.position,u=new Float32Array(p.count*2);for(let i=0;i<p.count;i++){u[i*2]=(p.getX(i)-b0.x)/(b1.x-b0.x);u[i*2+1]=1-(p.getZ(i)-b0.y)/(b1.y-b0.y)}g.setAttribute('uv',new T.BufferAttribute(u,2));return g};
 const pad=new T.Mesh(guv(flat(PAD,H)),std('#fff',{map:gt,roughness:.95}));pad.receiveShadow=true;root.add(pad);
 // banks
 const ribbon=(pts,test,wf,y1f,mat,uvs)=>{const v=[],u=[],ix=[];let L=0;pts.forEach((p,i)=>{const a=pts[Math.max(0,i-2)],b=pts[Math.min(pts.length-1,i+2)],n=new T.Vector2(b.y-a.y,a.x-b.x).normalize();if(!test(p.clone().addScaledVector(n,3)))n.negate();if(i)L+=p.distanceTo(pts[i-1]);const w=wf(p,i,pts.length);v.push(p.x,H+.02,p.y,p.x+n.x*w,y1f(p),p.y+n.y*w);u.push(L/uvs,0,L/uvs,w/uvs);if(i)ix.push(i*2-2,i*2-1,i*2,i*2,i*2-1,i*2+1)});const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('uv',new T.Float32BufferAttribute(u,2));g.setIndex(ix);g.computeVertexNormals();const m=new T.Mesh(g,mat);m.receiveShadow=true;root.add(m)};
 const wet=p=>inPoly(p,WATER);
 let cur=[],k=null;const seg=[];INNER.forEach(p=>{const b=isBeach(p);if(b!==k){if(cur.length){cur.push(p);seg.push([k,cur])}cur=[];k=b}cur.push(p)});seg.push([k,cur]);
 seg.forEach(([b,s])=>b?ribbon(s,wet,(p,i,n)=>6.4+13*Math.min(1,Math.min(i,n-1-i)/14)**.8,()=>-1,std('#d3c196',{roughness:1,side:2}),6):ribbon(s,wet,()=>6.4,()=>-1.2,std('#fff',{map:rock,roughness:1,side:2}),5));
 ribbon(OUTER,p=>!inPoly(p,PAD),()=>11,()=>-1,std('#62663f',{roughness:1,side:2}),6);

 /* water */
 const N=256,hm=new Float32Array(N*N),wv=[...Array(46)].map(()=>{const f=2+rnd()*20,a=rnd()*6.28;return[Math.round(Math.cos(a)*f),Math.round(Math.sin(a)*f),rnd()*6.28,1/(1+f*.55)]});
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){let s=0;for(const w of wv)s+=Math.sin((x*w[0]+y*w[1])/N*6.28318+w[2])*w[3];hm[y*N+x]=s}
 const nd=new Uint8Array(N*N*4);for(let y=0;y<N;y++)for(let x=0;x<N;x++){const dx=hm[y*N+(x+1)%N]-hm[y*N+(x+N-1)%N],dy=hm[((y+1)%N)*N+x]-hm[((y+N-1)%N)*N+x],l=Math.hypot(dx,dy,.9),i=(y*N+x)*4;nd[i]=(-dx/l*.5+.5)*255;nd[i+1]=(-dy/l*.5+.5)*255;nd[i+2]=(.9/l*.5+.5)*255;nd[i+3]=255}
 const nm=new T.DataTexture(nd,N,N);nm.wrapS=nm.wrapT=T.RepeatWrapping;nm.generateMipmaps=true;nm.minFilter=T.LinearMipmapLinearFilter;nm.magFilter=T.LinearFilter;nm.anisotropy=8;nm.needsUpdate=true;
 const wm=new T.MeshStandardMaterial({color:'#35504c',roughness:.2,metalness:.05,normalMap:nm,normalScale:new T.Vector2(.17,.17),transparent:true,envMapIntensity:.62});
 const x0=P(338,0).x.toFixed(1),x1=P(364,0).x.toFixed(1);
 wm.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying float vWx;').replace('#include <begin_vertex>','#include <begin_vertex>\nvWx=position.x;');s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying float vWx;').replace('#include <color_fragment>',`#include <color_fragment>\ndiffuseColor.a*=smoothstep(${x0},${x1},vWx);`)};
 const wg=flat(WATER,.12),wp=wg.attributes.position,wu=wg.attributes.uv;for(let i=0;i<wp.count;i++)wu.setXY(i,wp.getX(i)/26,wp.getZ(i)/26);
 const water=new T.Mesh(wg,wm);water.renderOrder=2;root.add(water);

 /* docks: 5 piers, 20 slips a side, 200 in all */
 const slips=[];
 for(const py of [256,279,302,325,348]){const zc=P(0,py).y;const near=INNER.filter(p=>Math.abs(p.y-zc)<4&&p.x>50).sort((a,b)=>b.x-a.x)[0].x,s=near-11,L=84;
  box('plank',s-L/2,.55,zc,L,.16,2.6,0,2.4);box('float',s-L/2,.1,zc,L,.45,2.3);
  const gw=new T.BoxGeometry(14.4,.14,1.7);gw.rotateZ(Math.atan2(H-.6,13.6));gw.translate(near-4.2,(H+.75)/2,zc);add('steel',gw);for(const o of [-.85,.85]){const r=new T.BoxGeometry(14.4,.06,.06);r.rotateZ(Math.atan2(H-.6,13.6));r.translate(near-4.2,(H+.75)/2+1,zc+o);add('steel',r)}
  for(let i=0;i<=10;i++){const x=s-i*8.4;for(const o of [-1,1]){box('plank',x,.52,zc+o*(1.3+4.7),.95,.13,9.4,0,2.4);box('float',x,.12,zc+o*6,.8,.4,9.2);box('dark',x,-1,zc+o*10.8,.26,3.4,.26);box('white',x,2.4,zc+o*10.8,.32,.2,.32)}if(i<10){box('white',x-4.2,.7,zc+.9,.28,1,.28);for(const o of [-1,1])for(const q of [2.35,6.05])slips.push([x-q,zc+o*6.1,o])}}
  box('plank',s-L-1.6,.55,zc,3.2,.16,9,0,2.4);box('float',s-L-1.6,.1,zc,3,.45,8.6)}
 // fuel dock and courtesy dock by the ramp
 box('plank',P(494,0).x,.55,P(0,259).y,26,.16,2.4,0,2.4);box('float',P(494,0).x,.1,P(0,259).y,26,.45,2.2);box('plank',P(494,0).x,.55,P(0,275).y,26,.16,2.4,0,2.4);box('float',P(494,0).x,.1,P(0,275).y,26,.45,2.2);
 // the ramp: four lanes
 {const a=P(468,0).x,w=22,z=P(0,267).y,g=new T.BoxGeometry(30,.4,w);g.rotateZ(-Math.atan2(H+1.4,29.6));g.translate(a+14,(H-1.4)/2+.05,z);add('conc',g);for(let i=0;i<=4;i++){const l=new T.BoxGeometry(24,.05,.16);l.rotateZ(-Math.atan2(H+1.4,29.6));l.translate(a+11.4,(H-1.4)/2+.72,z-11+i*5.5);add('gold',l)}}

 /* buildings */
 const marina=()=>{const f=frame(mb,0);// 22 x 53 m on two floors: about 25,000 square feet
  f('stone',0,0,0,22,4.6,53,2.2);f('cedar',0,4.9,2,20,4.2,45,3);f('white',0,4.6,0,24.5,.36,56);f('conc',0,0,0,24,.2,55);
  wall(f,-11.1,.5,0,48,3.7,'x');wall(f,11.1,.5,-8,24,3.5,'x');wall(f,-10.1,5.2,2,43,3.4,'x');wall(f,10.1,5.2,2,36,3,'x');wall(f,0,5.2,24.6,18,3.4,'z');wall(f,0,.5,26.6,18,3.6,'z');
  f('plank',-13.4,4.72,0,5.4,.22,54,2.4);for(let i=0;i<=9;i++)f('dark',-15.8,0,-26.5+i*5.9,.3,4.7,.3);for(let y of [.55,1.05])f('steel',-16,4.9+y,0,.06,.06,54);for(let i=0;i<=27;i++)f('steel',-16,4.9,-27+i*2,.06,1.1,.06);
  gable(mb,0,H+9.1,20,45,4.6,'roof',1.8,0,2);
  f('stone',4,0,-21,7,17.6,7,2.2);f('white',4,17.6,-21,8.4,.4,8.4);wall(f,.45,11.6,-21,6.4,4.6,'x',1.6);wall(f,7.55,11.6,-21,6.4,4.6,'x',1.6);wall(f,4,11.6,-17.45,6.4,4.6,'z',1.6);wall(f,4,11.6,-24.55,6.4,4.6,'z',1.6);
  const g=new T.ConeGeometry(6.6,3.6,4);g.rotateY(Math.PI/4);g.translate(mb.x+4,H+19.8,mb.y-21);add('roof',g);f('steel',4,21.4,-21,.1,6,.1)};marina();
 const rest=()=>{const f=frame(rs,0);f('stone',0,0,0,18,1,25,2.2);f('cedar',1,1,0,16,4,24,3);wall(f,-7.2,.8,0,23,4,'x');wall(f,0,.9,12.2,14,3.8,'z');wall(f,0,.9,-12.2,14,3.8,'z');gable(rs,0,H+5,18,25,5,'roof2',1.8);f('stone',5.5,0,-8,2.6,12.4,2.2,2.2);
  // deck over the water
  f('plank',-17,.1,0,15,.24,30,2.4);for(let i=0;i<4;i++)for(let j=0;j<7;j++)f('dark',-11-i*4.4,-5,-14+j*4.6,.3,5.1,.3);for(let y of [.6,1.1]){f('steel',-24.4,y,0,.06,.06,30);f('steel',-17,y,15,15,.06,.06);f('steel',-17,y,-15,15,.06,.06)}
  for(let i=0;i<3;i++)for(let j=0;j<6;j++){const x=-21.4+i*4.4,z=-12+j*4.8;f('white',x,.34,z,1.1,.74,1.1);f('dark',x,.34,z,.07,2.5,.07);const u=new T.ConeGeometry(1.7,.7,8);u.translate(rs.x+x,H+3,rs.y+z);add((i+j)%3?'white':'canvasR',u)}};rest();
 const brew=()=>{const f=frame(br,0);f('stone',0,0,0,17,5.4,24,2.2);f('dark',0,5.4,0,17.6,.5,24.6);f('white',0,5.9,0,17,.12,24);wall(f,-8.6,.5,0,20,4.2,'x',2);wall(f,0,.5,12.1,13,4.2,'z',2);f('cedar',2,5.9,-6,9,3.4,9,3);f('dark',2,9.3,-6,9.8,.3,9.8);wall(f,-2.6,6.2,-6,8,2.6,'x',2);
  for(let i=0;i<3;i++){const t=new T.CylinderGeometry(1.3,1.3,6.6,18);t.translate(br.x+6-i*3,H+3.3,br.y-14.4);add('steel',t);const q=new T.SphereGeometry(1.3,16,8,0,6.3,0,1.57);q.translate(br.x+6-i*3,H+6.6,br.y-14.4);add('steel',q)}
  for(let i=0;i<4;i++)for(let j=0;j<2;j++){f('plank',-13-j*3.4,.55,-8+i*5,1,.1,2.2,2.4);f('dark',-13-j*3.4,0,-8+i*5,.5,.55,1.6)}
  for(let i=0;i<=8;i++){const x=-11+0*i;f('warm',-11.5-(i%2)*5,3.5,-10+i*2.5,.16,.16,.16)}};brew();
 const venue=()=>{const f=frame(ev,-.42);f('stone',0,0,0,38,.8,17,2.2);f('white',0,.8,0,36,5,15.4);wall(f,0,.8,7.85,35,4.6,'z',2.6);wall(f,0,.8,-7.85,24,4,'z',2.6);const p2=ev;gable(p2,-.42+Math.PI/2,H+5.8,15.4,36,4.4,'roof',1.6);for(let i=0;i<7;i++)f('dark',-17+i*5.7,.8,11.4,.3,4.4,.3);f('cedar',0,5.1,10,37,.3,4.6,3)};venue();
 {const q=P(478,489),f=frame(q,-.3);for(const x of [-8,0,8])for(const z of [-4,4])f('cedar',x,0,z,.4,3.4,.4);f('stone',6,0,0,5,3.2,6,2.2);gable(q,-.3+Math.PI/2,H+3.4,10,18,2.6,'roof2',1.4);for(let i=0;i<4;i++)f('plank',-6+i*3,.6,0,1,.1,2.4,2.4)}
 // arched footbridge over the channel mouth
 {const a=P(434,340),b=P(434,380),n=26,L=b.y-a.y;const Y=t=>H+Math.sin(t*Math.PI)*6.4;for(let i=0;i<n;i++){const t0=i/n,t1=(i+1)/n,z=a.y+L*(t0+t1)/2,sl=Math.atan2(Y(t0)-Y(t1),L/n);const s=(m,x,y,w,h)=>{const g=new T.BoxGeometry(w,h,L/n+.12);g.rotateX(sl);g.translate(a.x+x,(Y(t0)+Y(t1))/2+y,z);add(m,g)};s('plank',0,0,3.6,.24);s('white',-1.9,-.3,.4,.9);s('white',1.9,-.3,.4,.9);s('steel',-1.8,1.1,.07,.07);s('steel',1.8,1.1,.07,.07);for(const x of [-1.8,1.8])box('steel',a.x+x,Y(t0),a.y+L*t0,.06,1.1,.06)}
  for(const t of [.2,.8])for(const x of [-1.4,1.4])box('conc',a.x+x,-2,a.y+L*t,.9,Y(t)+1.9,.9)}
 // lamps, benches, flags
 const off=(pts,d,step,fn)=>{let L=0;for(let i=2;i<pts.length-2;i++){L+=pts[i].distanceTo(pts[i-1]);if(L>step){L=0;const n=new T.Vector2(pts[i+1].y-pts[i-1].y,pts[i-1].x-pts[i+1].x).normalize();let q=pts[i].clone().addScaledVector(n,d);if(!inPoly(q,PAD))q=pts[i].clone().addScaledVector(n,-d);fn(q,Math.atan2(n.x,n.y))}}};
 runs.forEach(r=>{off(r,7.2,17,(q)=>{box('dark',q.x,H,q.y,.13,4.4,.13);box('warm',q.x,H+4.4,q.y,.5,.4,.5);box('dark',q.x,H+4.8,q.y,.7,.1,.7)});off(r,6.4,23,(q,a)=>{box('cedar',q.x,H+.42,q.y,1.9,.09,.5,a,2);box('dark',q.x,H,q.y,1.5,.42,.3,a)});off(r,.7,2.6,q=>box('dark',q.x,H,q.y,.09,1.05,.09))});
 runs.forEach(r=>{const o=r.map(p=>new T.Vector3(p.x,H+1.05,p.y));if(o.length>4){const g=new T.TubeGeometry(new T.CatmullRomCurve3(o),o.length*2,.05,5);add('dark',g)}});
 for(let i=0;i<5;i++){const x=P(588,0).x-1,z=P(0,284).y+i*0;}
 // beach umbrellas and towels, volleyball nets
 let nU=0;for(let t=0;t<1500&&nU<52;t++){const p=beach[rnd()*beach.length|0],q=new T.Vector2(p.x+rr(-17,17),p.y+rr(-17,17));if(!inPoly(q,PAD)||grass(q)||Math.min(...beach.map(b=>b.distanceTo(q)))<4)continue;nU++;const u=new T.ConeGeometry(1.5,.6,10);u.translate(q.x,H+2.4,q.y);add(['canvasR','navy','gold','white'][nU%4],u);box('white',q.x,H,q.y,.06,2.3,.06);box(['white','navy','gold'][nU%3],q.x+1.3,H+.03,q.y,.8,.05,1.9,rr(0,3))}

 // merge all static parts by material
 for(const m in B){const g=mergeGeometries(B[m].map(q=>{for(const k in q.attributes)if(!['position','normal','uv'].includes(k))q.deleteAttribute(k);return q}));const o=new T.Mesh(g,mats[m]);o.castShadow=m!=='warm';o.receiveShadow=true;root.add(o)}

 /* repeated things */
 const tint=(g,col)=>{g=g.index?g.toNonIndexed():g;const k=new T.Color(col),a=new Float32Array(g.attributes.position.count*3);for(let i=0;i<a.length;i+=3)k.toArray(a,i);g.setAttribute('color',new T.BufferAttribute(a,3));g.deleteAttribute('uv');return g};
 const inst=(parts,list,o={})=>{if(!list.length)return;const m=new T.InstancedMesh(mergeGeometries(parts),new T.MeshStandardMaterial({vertexColors:true,roughness:.5,...o}),list.length);const d=new T.Object3D();list.forEach((l,i)=>{d.position.set(l[0],l[1],l[2]);d.rotation.set(0,l[3]||0,0);d.scale.setScalar(l[4]||1);if(l[5])d.scale.y*=l[5];d.updateMatrix();m.setMatrixAt(i,d.matrix);if(l[6])m.setColorAt(i,new T.Color(l[6]))});m.castShadow=m.receiveShadow=true;root.add(m);return m};
 const bx=(col,x,y,z,w,h,d)=>{const g=new T.BoxGeometry(w,h,d);g.translate(x,y+h/2,z);return tint(g,col)};
 // hulls point toward -z
 const hull=(L,W,h,col)=>{const s=new T.Shape();s.moveTo(-W/2,L/2);s.lineTo(-W/2,-L*.08);s.quadraticCurveTo(-W/2,-L*.36,0,-L/2);s.quadraticCurveTo(W/2,-L*.36,W/2,-L*.08);s.lineTo(W/2,L/2);s.closePath();const g=new T.ExtrudeGeometry(s,{depth:h,bevelEnabled:true,bevelSize:.12,bevelThickness:.1,bevelSegments:2,curveSegments:10});g.rotateX(Math.PI/2);g.translate(0,h,0);const p=g.attributes.position;for(let i=0;i<p.count;i++){const y=p.getY(i),t=Math.max(0,Math.min(1,y/h)),z=p.getZ(i);p.setX(i,p.getX(i)*(.74+.26*t));if(y>h*.6&&z<0)p.setY(i,y+(-z/L)**2*.8)}g.computeVertexNormals();return tint(g,col)};
 const runabout=col=>[hull(6.6,2.35,.95,col),bx('#e9e3d6',0,.98,.9,1.8,.06,3),bx('#d8c7a4',0,1,2.4,1.8,.5,.6),bx('#c9b590',-.5,1,.6,.6,.7,.6),bx('#c9b590',.5,1,.6,.6,.7,.6),bx('#7fa2b5',0,1.05,-.6,1.9,.62,.1),bx('#26292c',0,.5,3.5,.6,1.1,.5)];
 const pontoon=col=>{const t=x=>{const g=new T.CylinderGeometry(.33,.33,7.4,12);g.rotateX(Math.PI/2);g.translate(x,.22,0);return tint(g,'#c4cace')};return[t(-.95),t(.95),bx('#cbb99a',0,.55,0,2.6,.12,7.2),bx(col,-1.28,.67,-.1,.06,.75,6.4),bx(col,1.28,.67,-.1,.06,.75,6.4),bx(col,0,.67,-3.3,2.6,.75,.06),bx('#eee7da',-.85,.67,-1.8,.7,.55,2.4),bx('#eee7da',.85,.67,-1.8,.7,.55,2.4),bx('#eee7da',0,.67,2.8,2,.55,.7),bx('#33383c',.7,.67,.6,.7,.9,.5),bx('#dfe3e5',-1.1,.67,.1,.06,2,.06),bx('#dfe3e5',1.1,.67,.1,.06,2,.06),bx('#dfe3e5',-1.1,.67,2.6,.06,2,.06),bx('#dfe3e5',1.1,.67,2.6,.06,2,.06),bx(col,0,2.66,1.35,2.5,.1,3),bx('#26292c',0,.3,3.8,.5,1.1,.5)]};
 const cruiser=col=>[hull(8.6,2.9,1.35,'#f4f3ef'),bx(col,0,.75,.8,2.75,.16,6.4),bx('#f4f3ef',0,1.4,-.2,2.1,1,3.6),bx('#2e4655',0,1.75,-.2,2.16,.5,3.3),bx('#f4f3ef',0,2.4,.1,2.4,.12,3.8),bx('#d8c7a4',0,1.4,3.1,2,.45,.7),bx('#dfe3e5',0,2.5,1.2,2,.9,.08)];
 const kinds=[runabout('#b3262d'),runabout('#f2f0ea'),runabout('#1c2f63'),pontoon('#1f3b73'),pontoon('#8f1d24'),pontoon('#3b4247'),cruiser('#1c2f63'),cruiser('#7a1f25')],lists=kinds.map(()=>[]);
 slips.forEach(([x,z,o])=>{if(rnd()<.78){const i=[0,1,2,3,3,4,5,6,7][rnd()*9|0];lists[i].push([x,.02,z,o>0?rnd()<.7?0:Math.PI:rnd()<.7?Math.PI:0,rr(.94,1.04)])}});
 kinds.forEach((q,i)=>inst(q,lists[i],{roughness:.35}));
 // boats under way
 const movers=[];const route=(pts,n)=>new T.CatmullRomCurve3(pts.map(p=>{const v=P(...p);return new T.Vector3(v.x,0,v.y)}),true);
 [[3,route([[492,300],[486,390],[470,360],[430,360],[380,364],[330,300],[290,220],[270,330],[300,440],[350,380],[400,361],[452,358],[480,330]]),9],[0,route([[320,230],[270,300],[240,420],[260,560],[300,660],[330,560],[320,420]]),17],[6,route([[350,240],[300,190],[230,240],[210,380],[230,520],[300,480],[330,350]]),12],[4,route([[504,400],[486,430],[478,390],[482,310],[488,250],[498,310]]),3]].forEach(([i,r,v],j)=>{const g=new T.Group(),m=new T.Mesh(mergeGeometries(kinds[i]),new T.MeshStandardMaterial({vertexColors:true,roughness:.35}));m.castShadow=true;g.add(m);if(v>4){const w=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({transparent:true,depthWrite:false,opacity:.75,map:cv(128,256,(x,W,HH)=>{const g=x.createLinearGradient(0,0,0,HH);g.addColorStop(0,'rgba(255,255,255,.95)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.beginPath();x.moveTo(52,0);x.lineTo(76,0);x.lineTo(128,HH);x.lineTo(98,HH);x.lineTo(68,50);x.lineTo(60,50);x.lineTo(30,HH);x.lineTo(0,HH);x.fill()})}));w.rotation.x=-Math.PI/2;w.scale.set(v*.75,v*2.4,1);w.position.set(0,.2,2.5+v*1.2);w.renderOrder=3;g.add(w)}root.add(g);movers.push({g,r,v,L:r.getLength(),t:j*.23})});
 // cars and trucks with trailers
 const cs=['#e9e9e6','#1f2327','#8d9398','#7f1d22','#22406b','#c9c4b6','#4a5a45'];
 const wheel=(x,z)=>{const g=new T.CylinderGeometry(.34,.34,.24,12);g.rotateZ(Math.PI/2);g.translate(x,.34,z);return tint(g,'#17191b')};
 const car=[bx('#fff',0,.36,0,1.82,.62,4.5),bx('#26333c',0,.96,.2,1.6,.5,2.5),bx('#fff',0,1.44,.25,1.5,.08,2),wheel(-.86,-1.4),wheel(.86,-1.4),wheel(-.86,1.4),wheel(.86,1.4)];
 const truck=[bx('#fff',0,.5,0,1.95,.75,5.6),bx('#26333c',0,1.24,-.7,1.75,.62,2),bx('#fff',0,1.84,-.65,1.65,.08,1.7),wheel(-.92,-1.8),wheel(.92,-1.8),wheel(-.92,1.8),wheel(.92,1.8),bx('#3a3d40',0,.5,6.8,1.7,.14,7),wheel(-1,7.4),wheel(1,7.4)].map(g=>g.translate(0,0,-3.7));
 for(let i=6;i<road.length-8;i+=13){const a=road[i],b=road[i+1],n=new T.Vector2(b.y-a.y,a.x-b.x).normalize(),s=i%2?1:-1;cars.push([a.x+n.x*2*s,a.y+n.y*2*s,Math.atan2(b.x-a.x,b.y-a.y)+(s>0?0:Math.PI)])}
 inst(car,cars.map(q=>[q[0],H,q[1],q[2],1,1,cs[rnd()*7|0]]),{roughness:.3,metalness:.25});inst(truck,rigs.map(q=>[q[0]-4*0,H,q[1],q[2],.94,1,cs[rnd()*7|0]]),{roughness:.35});
 // people
 const man=[bx('#2d3550',0,0,0,.34,.8,.24),bx('#fff',0,.8,0,.46,.62,.28)];{const g=new T.SphereGeometry(.14,8,6);g.translate(0,1.6,0);man.push(tint(g,'#c89b7b'))}
 const ppl=[];runs.forEach(r=>{for(let i=0;i<r.length*.5;i++){const p=r[rnd()*r.length|0],q=new T.Vector2(p.x+rr(-7,7),p.y+rr(-7,7));if(inPoly(q,PAD))ppl.push([q.x,H,q.y,rnd()*6,rr(.92,1.06),1,['#c23b3b','#e8e3d6','#2f5d9b','#e0b13c','#4b8a5a','#8a4f8f'][rnd()*6|0]])}});for(let i=0;i<70;i++){const p=beach[rnd()*beach.length|0],q=new T.Vector2(p.x+rr(-14,14),p.y+rr(-14,14));if(inPoly(q,PAD))ppl.push([q.x,H,q.y,rnd()*6,1,1,['#c23b3b','#2f5d9b','#e0b13c'][rnd()*3|0]])}inst(man,ppl,{roughness:.9});
 // trees: rounded crowns made of several lumps
 const crown=(cols,n,sq)=>{const a=[];const t=new T.CylinderGeometry(.12,.22,2.6,7);t.translate(0,1.3,0);a.push(tint(t,'#5b4a3a'));for(let i=0;i<n;i++){let g=new T.IcosahedronGeometry(1,2);g.deleteAttribute('normal');g.deleteAttribute('uv');g=mergeVertices(g,1e-3);const p=g.attributes.position,an=i/n*6.28+rnd(),r=i?rr(.7,1.25):0,s=rr(.95,1.5),oy=i?rr(2.8,4.4):4.7,h=rnd()*9;for(let k=0;k<p.count;k++){const x=p.getX(k),y=p.getY(k),z=p.getZ(k),q=1+.16*Math.sin(x*6+h)*Math.sin(y*7+h)+.1*Math.sin(z*11+h*2);p.setXYZ(k,x*q*s+Math.cos(an)*r,y*q*s*sq+oy,z*q*s+Math.sin(an)*r)}g.computeVertexNormals();const c=tint(g,cols[i%cols.length]),C=c.attributes.color,Pp=c.attributes.position;for(let k=0;k<C.count;k++){const f=.62+.5*Math.max(0,Math.min(1,(Pp.getY(k)-2)/4));C.setXYZ(k,C.getX(k)*f,C.getY(k)*f,C.getZ(k)*f)}a.push(c)}return a};
 const K=[crown(['#55692f','#647a38','#4a5e2a'],7,.85),crown(['#6d7f3c','#7b8c48','#5d6f34'],6,.95),crown(['#47592b','#53672f'],6,1.25)],TL=[[],[],[]],used=[];
 const plant=(q,s)=>{if(!inPoly(q,PAD)||!grass(q)||!grass(new T.Vector2(q.x+1.6,q.y))||!grass(new T.Vector2(q.x-1.6,q.y))||used.some(u=>u.distanceToSquared(q)<18))return;for(const [b,w,d] of [[mb,28,60],[rs,30,32],[br,26,32],[ev,46,36],[P(478,489),24,18]])if(Math.abs(q.x-b.x)<w/2&&Math.abs(q.y-b.y)<d/2)return;used.push(q);TL[rnd()*3|0].push([q.x,H-.1,q.y,rnd()*6.28,s,rr(.9,1.15)])};
 runs.forEach(r=>off(r,10.4,8.5,q=>plant(q,rr(.95,1.25))));off(road,6.6,10,q=>plant(q,rr(.95,1.3)));off(OUTER,5,7,q=>plant(q,rr(1,1.6)));for(let i=0;i<1500;i++)plant(new T.Vector2(rr(b0.x,b1.x),rr(b0.y,b1.y)),rr(.8,1.5));
 K.forEach((q,i)=>inst(q,TL[i],{roughness:1}));
 // the name over the marina doors
 const sign=new T.Mesh(new T.PlaneGeometry(17,2.1),new T.MeshStandardMaterial({transparent:true,roughness:.6,map:cv(1024,128,(x,w,h)=>{x.fillStyle='#fff';x.font='600 96px Georgia,serif';x.textAlign='center';x.textBaseline='middle';x.fillText('BISMARCK BAY',w/2,h/2+4)})}));sign.rotation.y=-Math.PI/2;sign.position.set(mb.x-12.36,H+4.86+0,mb.y);
 const board=new T.Mesh(new T.BoxGeometry(.3,2.4,18),mats.navy);board.position.set(mb.x-12.2,H+5.2+4.4,mb.y+2);sign.position.set(mb.x-12.38,H+9.6,mb.y+2);root.add(board,sign);
 const step=(t,dt)=>{nm.offset.set(t*.012,t*.008);movers.forEach(m=>{m.t=(m.t+dt*m.v/m.L)%1;const p=m.r.getPointAt(m.t),q=m.r.getTangentAt(m.t);m.g.position.set(p.x,Math.sin(t*2+m.v)*.05,p.z);m.g.rotation.y=Math.atan2(-q.x,-q.z)})};
 return{root,step,slips:slips.length,trees:used.length,area:Math.abs(T.ShapeUtils.area(PAD))+Math.abs(T.ShapeUtils.area(WATER))}}
