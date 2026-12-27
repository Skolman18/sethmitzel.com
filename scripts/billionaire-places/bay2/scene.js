import * as T from 'three';
import {makeKit,rnd,rr,reseed} from '../kit.js';
import L from './layout.json';
// x east, z south, in metres; y=0 is the river. A main lake with boat channels off both sides, laid out by layout.py.
export const LON=-100.8455+820*.048/1132,LAT=46.7680714-580*.0411428/970,Y=5.1;
// Y is 1,636.5 ft (NAVD88): FEMA's 100-year level here tops out at 1,634.5 ft, and the county wants homes 2 ft above it.
// The entrance streets ramp down to meet the real road, which sits lower.
export const H=z=>Y-1.3*Math.min(1,Math.max(0,(-835-z)/27));
const F=(x,y)=>[2.12122*x-1978.4,2.12122*y-1497.6],V=a=>a.map(p=>new T.Vector2(...p));
export const WATER=V(L.water),SITE=V(L.site),X0=-1290,X1=1230,Z0=-890,Z1=690;
const CLUB={x:335,z:-424},RAMP=[280,11,-420,-372],inR=(x,z,m=0)=>Math.abs(x-RAMP[0])<RAMP[1]/2+m&&z>RAMP[2]-m&&z<RAMP[3]+m;
const path=(k,P)=>{k.beginPath();P.forEach((p,i)=>i?k.lineTo(p.x,p.y):k.moveTo(p.x,p.y));k.closePath()};
// a 2 m grid that answers "what is here": red = site, green = well inside it, blue = water
const grid=draw=>{const c=document.createElement('canvas'),w=c.width=(X1-X0)/2,h=c.height=(Z1-Z0)/2,k=c.getContext('2d',{willReadFrequently:true});k.setTransform(.5,0,0,.5,-X0/2,-Z0/2);k.lineCap='round';draw(k);const d=k.getImageData(0,0,w,h).data;return(x,z,i)=>{const a=(x-X0)>>1,b=(z-Z0)>>1;return a<0||b<0||a>=w||b>=h?0:d[(b*w+a)*4+i]}};
let G0;const at0=()=>G0||(G0=grid(k=>{k.globalCompositeOperation='lighter';k.fillStyle='#f00';path(k,SITE);k.fill();k.fillStyle='#0f0';L.inn.forEach(p=>{path(k,V(p));k.fill()});k.fillStyle='#00f';path(k,WATER);k.fill()}));
let Z0N;const zone=(x,z)=>(Z0N||(Z0N=grid(k=>{k.fillStyle='#f00';path(k,V(L.zone));k.fill()})))(x,z,0)>127;
export const top=(x,z)=>{const g=at0();return g(x,z,2)>127?.1:g(x,z,0)>127?H(z):zone(x,z)?4:null};
// rooftops, so the camera rides over buildings instead of through them
let GR;export const roof=(x,z)=>(GR||(GR=grid(k=>{k.fillStyle='#f00';for(const l of L.lots){const s=Math.sin(l[2]),q=Math.cos(l[2]);k.save();k.transform(q,-s,s,q,l[0],l[1]);k.fillRect(-l[4]*2-12.5,15,25,18);k.fillRect(l[4]*9.5-6.5,28,13,9);k.restore()}for(const x of[-78,0,78])k.fillRect(945+x-24,-706,48,21);for(const z of[-134,-52,26,104])k.fillRect(1093,-480+z-24,21,48);k.fillRect(317,-434,36,20)})))(x,z,0)>127?Y+11.5:0;
export const ground=(x,z)=>{const g=at0(),s=g(x,z,0)>127,w=g(x,z,2)>127;return s?(w||g(x,z,1)>127?-9:H(z)-.5):w?-4:zone(x,z)?-5:null};
const inP=(x,z,P)=>{let c=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const a=P[i],b=P[j];if((a.y>z)!==(b.y>z)&&x<(b.x-a.x)*(z-a.y)/(b.y-a.y)+a.x)c=!c}return c};
export const acres=L.acres,LOTS=L.lots;
const flat=(P,y)=>{const g=new T.ShapeGeometry(new T.Shape(P.map(p=>new T.Vector2(p.x,-p.y))));g.rotateX(-Math.PI/2);g.translate(0,y,0);return g};
export function build(renderer){reseed(57);
 const K=makeKit(renderer,{land:{y:Y},docks:{px:0,pz:0,rot:-Math.PI/2,y:0},grill:{px:945,pz:-672,rot:0,y:Y},bar:{px:1080,pz:-480,rot:-Math.PI/2,y:Y},plaza:{px:1122,pz:-722,rot:0,y:Y},river:{y:.1}}),{box,wall,add,gable,board,site,car,man,crowd,lamp,umb,flag,inst,kinds,mover,small,crown,std,mats}=K;
 mats.sand=std('#d6c59a',{roughness:1});mats.pool=std('#3fa3bd',{roughness:.15});
 const G=at0(),wet=(x,z)=>G(x,z,2)>127,here=(x,z)=>G(x,z,0)>127;
 const shoreZ=x=>Math.max(...WATER.filter(p=>Math.abs(p.x-x)<9&&p.y<-300&&p.y>-470).map(p=>p.y));
 const beach=p=>(p.x>385&&p.x<458&&p.y<-384&&p.y>-412)||(p.x>-560&&p.x<-215&&p.y>-160&&p.y<60),BE=WATER.filter(beach);
 const pos=(l,u,v)=>{const s=Math.sin(l[2]),c=Math.cos(l[2]);return[l[0]+c*u+s*v,l[1]-s*u+c*v]};
 /* ground, painted at true size */
 const mt=renderer.capabilities.maxTextureSize||4096,S=Math.min(small?1.3:2.9,mt/(X1-X0)),cv=document.createElement('canvas');cv.width=(X1-X0)*S|0;cv.height=(Z1-Z0)*S|0;const k=cv.getContext('2d');k.setTransform(S,0,0,S,-X0*S,-Z0*S);k.lineCap=k.lineJoin='round';
 const st=(p,w,c)=>{k.strokeStyle=c;k.lineWidth=w;k.beginPath();p.forEach((q,i)=>i?k.lineTo(...q):k.moveTo(...q));k.stroke()},R=(x,z,w,d,c)=>{k.fillStyle=c;k.fillRect(x-w/2,z-d/2,w,d)};
 k.fillStyle='#76804f';k.fillRect(X0,Z0,X1-X0,Z1-Z0);for(let i=0;i<(small?16000:42000);i++){k.fillStyle=`hsla(${56+rnd()*34} ${18+rnd()*14}% ${30+rnd()*18}% / .2)`;const r=rr(1,9);k.beginPath();k.ellipse(rr(X0,X1),rr(Z0,Z1),r,r*.6,rnd()*3,0,7);k.fill()}
 for(const q of[1,-1])st(BE.filter(p=>p.x*q>0).map(p=>[p.x,p.y]),44,'#d6c59a');
 const asphalt='#5d5f61',lotR=(l,u,v,w,d,c)=>{const s=Math.sin(l[2]),q=Math.cos(l[2]),[x,z]=pos(l,u,v);k.save();k.transform(q,-s,s,q,x,z);k.fillStyle=c;k.fillRect(-w/2,-d/2,w,d);k.restore()};
 LOTS.forEach((l,i)=>lotR(l,0,l[5]/2,31.4,l[5],['#6f8f48','#6a8a45','#759350'][i%3]));
 LOTS.forEach((l,i)=>{const s=l[4],g=pos(l,s*9.5,l[3]&&l[5]>45?36:35.5);st([g,pos(l,s*9.5,l[5]-1),[l[6],l[7]]],6,'#c9c3b6');lotR(l,s*9.5,37.5,9.6,4,'#c9c3b6');lotR(l,-s*2,14,19,7,'#cfc4ae');if(l[3])lotR(l,-s*2,4,1.6,14,'#cfc4ae');if(i%3!==1){lotR(l,-s*2-3,9.6,11,5.6,'#ddd6c6');lotR(l,-s*2-3,9.6,9,3.8,'#3fa3bd')}});
 // harbor: concrete promenade on both sides and two parking lots, four rows each
 const PK={n:[],e:[]};k.fillStyle='#c3beb2';k.fillRect(822,-775,346,103);k.fillRect(1080,-775,88,457);k.strokeStyle='#aba698';k.lineWidth=.12;for(let x=822;x<1168;x+=6){k.beginPath();k.moveTo(x,-775);k.lineTo(x,x<1080?-672:-318);k.stroke()}for(let z=-775;z<-318;z+=6){k.beginPath();k.moveTo(z<-672?822:1080,z);k.lineTo(1168,z);k.stroke()}
 for(const[s,t,a,out]of[['n',[1,0,0,1,945,-672],105.3,-108],['e',[0,1,-1,0,1080,-480],145.8,-88]]){k.save();k.transform(...t);k.fillStyle=asphalt;k.fillRect(-a-4,-76,2*a+8,38);for(const x of[-a+6,a-6])k.fillRect(x-4,out,8,-76-out+2);k.strokeStyle='#ecebe3';k.lineWidth=.15;for(const[z,o]of[[-75.6,1],[-57.2,-1],[-56.8,1],[-38.4,-1]])for(let i=0;i<=2*a/2.7;i++){const x=-a+i*2.7;if(z===-75.6&&Math.abs(Math.abs(x+1.35)-a+6)<6)continue;k.beginPath();k.moveTo(x,z);k.lineTo(x,z+o*5.4);k.stroke();if(i<2*a/2.7-1&&rnd()<.55&&!(z===-75.6&&Math.abs(Math.abs(x+4)-a+6)<7))PK[s].push([x+1.35,z+o*2.7,o>0?0:Math.PI])}k.restore()}
 L.streets.forEach(p=>{st(p,8.7,'#bdb8aa');for(const e of[p[0],p.at(-1)])if(e[1]>-855&&here(...e)&&L.streets.filter(q=>q!==p&&q.some(a=>Math.hypot(a[0]-e[0],a[1]-e[1])<14)).length===0)st([e,e],22,'#bdb8aa')});
 L.streets.forEach(p=>{st(p,8,asphalt);for(const e of[p[0],p.at(-1)])if(e[1]>-855&&L.streets.filter(q=>q!==p&&q.some(a=>Math.hypot(a[0]-e[0],a[1]-e[1])<14)).length===0)st([e,e],21.3,asphalt)});
 st(L.path,3.6,'#b7b1a2');st(L.path,3,'#d3cbb8');
 // neighborhood dock, ramp, beach and a small lot
 const cars=[];R(CLUB.x,CLUB.z+4,52,34,'#cfc7b5');R(375,-478,66,18.4,asphalt);R(375,-463,7,22,asphalt);k.strokeStyle='#ecebe3';k.lineWidth=.15;for(let i=0;i<=24;i++){const x=342.6+i*2.7;k.beginPath();k.moveTo(x,-487);k.lineTo(x,-481.6);k.stroke();if(i<24&&rnd()<.5)cars.push([x+1.35,-484.3,0])}
 st([[RAMP[0],-448],[RAMP[0],-420]],11,'#a5a39b');st([[362,-424],[400,-420],[455,-424]],2.6,'#cbc3b1');
 const block=grid(q=>{q.fillStyle='#f00';q.strokeStyle='#f00';LOTS.forEach(l=>{path(q,[[-16,0],[16,0],[16,l[5]],[-16,l[5]]].map(a=>new T.Vector2(...pos(l,...a))));q.fill()});q.lineWidth=13;L.streets.forEach(p=>{q.beginPath();p.forEach((a,i)=>i?q.lineTo(...a):q.moveTo(...a));q.stroke()});q.fillRect(250,-497,235,118);q.fillRect(822,-778,348,108);q.fillRect(1078,-778,92,462);q.lineWidth=16;path(q,WATER);q.fill();q.stroke()});
 st([...WATER,WATER[0]].map(p=>[p.x,p.y]),2.6,'#e4dcc6');k.globalCompositeOperation='destination-in';k.fillStyle='#000';path(k,SITE);k.fill();k.globalCompositeOperation='destination-out';path(k,WATER);k.fill();k.fillRect(RAMP[0]-RAMP[1]/2,RAMP[2],RAMP[1],RAMP[3]-RAMP[2]);k.globalCompositeOperation='source-over';
 const tx=new T.CanvasTexture(cv);tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=renderer.capabilities.getMaxAnisotropy();{const g=new T.PlaneGeometry(1,1,1,3),p=g.attributes.position,u=g.attributes.uv,rows=[Z0,-862,-835,Z1];for(let i=0;i<p.count;i++){const z=rows[i>>1];p.setXYZ(i,i&1?X1:X0,H(z),z);u.setXY(i,i&1,1-(z-Z0)/(Z1-Z0))}g.computeVertexNormals();const m=new T.Mesh(g,std('#fff',{map:tx,roughness:.96,alphaTest:.5}));m.receiveShadow=true;K.root.add(m)}
 // shore: stone wall behind homes, sand at the beach, rock everywhere else; grass slope on the outside edge
 const strip=(r,out,w,y0,mat)=>{const v=[],ix=[];r.forEach((p,i)=>{const a=r[Math.max(0,i-1)],b=r[Math.min(r.length-1,i+1)],d=new T.Vector2(b.y-a.y,a.x-b.x).normalize();if(out(p.x+d.x*3,p.y+d.y*3))d.negate();v.push(p.x,H(p.y)+.02,p.y,p.x+d.x*w,y0,p.y+d.y*w);if(i)ix.push(i*2-2,i*2-1,i*2,i*2,i*2-1,i*2+1)});const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(ix);g.computeVertexNormals();const m=new T.Mesh(g,mat);m.receiveShadow=true;K.root.add(m)};
 const runs=(P,kind,fn)=>{let run=[],t0=null;[...P,P[0]].forEach(p=>{const t=kind(p);if(t!==t0){if(run.length&&t0){run.push(p);if(run.length>2)fn(t0,run)}run=[];t0=t}if(t)run.push(p)});if(run.length>2)fn(t0,run)};
 const FR=LOTS.filter(l=>l[3]).map(l=>pos(l,0,0)),M={s:[20,std('#d0be92',{roughness:1,side:2})],w:[2.2,std('#b3aa98',{roughness:1,side:2})],c:[.35,std('#b9b2a3',{roughness:1,side:2})],r:[9,std('#8f897d',{roughness:1,side:2})]};
 // homes get a sandy hill that runs down into the water; the harbor and the club dock keep a wall; the island keeps rock
 const flowAt=p=>p.x<-1149&&Math.abs(p.y+226)<9,wallAt=p=>(p.x<-1128&&p.y<-150&&p.y>-300)||(p.x>1066&&p.y<-322)||(p.x>842&&p.y<-650)||(p.x>272&&p.x<386&&p.y<-384&&p.y>-412);
 const sandM=std('#ffffff',{roughness:1,side:2,vertexColors:true}),slope=r=>{const v=[],c=[],ix=[],n=r.length,ring=[[0,0,'#e4dcc6'],[.9,-.05,'#d9c49a'],[7,.55,'#d3bb8e'],[12.2,.9,'#c4a878'],[13.4,.985,'#8f7a58'],[18,1.2,'#6d604a']],C=ring.map(q=>new T.Color(q[2]));r.forEach((p,i)=>{const a=r[Math.max(0,i-2)],b=r[Math.min(n-1,i+2)],d=new T.Vector2(b.y-a.y,a.x-b.x).normalize();if(!inP(p.x+d.x*3,p.y+d.y*3,WATER))d.negate();const k=Math.min(1,.16+Math.min(i,n-1-i)/5)*(beach(p)?1.25:1);ring.forEach((q,m)=>{v.push(p.x+d.x*q[0]*k,Y+.02-Math.max(0,q[1])*Y,p.y+d.y*q[0]*k);c.push(C[m].r,C[m].g,C[m].b)});if(i)for(let m=0;m<5;m++){const e=i*6+m;ix.push(e-6,e-5,e,e,e-5,e+1)}});const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setIndex(ix);g.computeVertexNormals();const m=new T.Mesh(g,sandM);m.receiveShadow=true;K.root.add(m)};
 // loose rock on the river face of the west bank, and down to the water
 const westRock=()=>SM.forEach((p,i)=>{if(p.x>-1172||p.y<-300||p.y>-140)return;const a=SM[(i+SM.length-1)%SM.length],b=SM[(i+1)%SM.length],d=new T.Vector2(b.y-a.y,a.x-b.x).normalize();if(inP(p.x+d.x*3,p.y+d.y*3,SITE))d.negate();for(let k=0;k<(small?40:130);k++){const u=rr(-.5,13),v=rr(-6,6),x=p.x+d.x*u-d.y*v,z=p.y+d.y*u+d.x*v;if(Math.abs(z+226-(x<-1192?(x+1192)*-.3:0))<4.4)continue;RK.push([x,Y-Math.max(0,u)*.4+.1,z])}});
 // loose rock down to the water, one stone at a time
 const RK=[],riprap=r=>{strip(r,(x,z)=>!inP(x,z,WATER),11,-1.4,M.r[1]);r.forEach((p,i)=>{const a=r[Math.max(0,i-1)],b=r[Math.min(r.length-1,i+1)],d=new T.Vector2(b.y-a.y,a.x-b.x).normalize(),L=b.distanceTo(a)/2;if(!inP(p.x+d.x*3,p.y+d.y*3,WATER))d.negate();for(let k=0;k<L*(small?4:9);k++){const u=rr(-.6,10.2),v=rr(-.55,.55)*L;RK.push([p.x+d.x*u-d.y*v,Y-Math.max(0,u)*(Y+1.4)/11+.1,p.y+d.y*u+d.x*v])}})};
 runs(WATER,p=>!here(p.x,p.y)||inR(p.x,p.y)?null:flowAt(p)?'c':wallAt(p)?'h':p.x<-215&&p.y>-255&&!beach(p)?'r':'s',(t,r)=>{if(t==='s')return slope(r);if(t==='h')return riprap(r);strip(r,(x,z)=>!inP(x,z,WATER),M[t][0],-1,M[t][1])});
 const SM=[];SITE.forEach((a,i)=>{const b=SITE[(i+1)%SITE.length],n=Math.ceil(a.distanceTo(b)/10);for(let j=0;j<n;j++)SM.push(a.clone().lerp(b,j/n))});
 westRock();
 const gs=std('#666b45',{roughness:1,side:2});runs(SM,p=>wet(p.x,p.y)?null:'g',(t,r)=>strip(r,(x,z)=>inP(x,z,SITE),14,-.5,gs));

 // twelve house designs, all real size: 4,500 to 5,500 sq ft on two floors with a three-car garage. Each lot gets one.
 const WL=['white','cream','tan','white','stone','wood'],RF=['dark','roof','dark','bronze'],NV=12,sets=[...Array(NV+1)].map(()=>[]);
 LOTS.forEach((l,i)=>{let v=(i*5+(i/7|0))%6;sets[v*2+(l[4]>0?1:0)].push(l)});
 const spread=(id,list,off)=>{const g=K.groups[id],d=new T.Object3D();for(const o of[...g.children]){if(!o.isMesh||!o.geometry.attributes.position)continue;const m=new T.InstancedMesh(o.geometry,o.material,list.length);list.forEach((l,i)=>{const[x,z]=off?pos(l,0,-l[8]):[l[0],l[1]];d.position.set(x,0,z);d.rotation.y=l[2];d.updateMatrix();m.setMatrixAt(i,d.matrix)});m.castShadow=o.castShadow;m.receiveShadow=true;g.remove(o);g.add(m)}g.position.y=Y};
 for(let i=0;i<NV;i++){if(!sets[i].length)continue;site('h'+i,()=>{const q0=i>>1,s=i&1?1:-1,at=(u,v)=>[u,v],l=0,e=0,B=(m,u,y,v,w,h,d,t)=>box(m,u,y,v,w,h,d,0,t),Wl=(u,y,v,w,h,b,m)=>wall(u,y,v,w,h,'z',b,m),Gb=(u,v,y,w,d,r,m,al,f)=>gable([u,v],al?Math.PI/2:0,y,al?d:w,al?w:d,r,m,.8,f);{const i=q0;
   const m=WL[i*7%6],m2=m==='wood'||m==='stone'?'white':['stone','wood'][i%2],rf=RF[i*5%4],mod=i%3===0,u=-s*2,L=20+i%3,D=13;
   // main house, 24 m back from the wall
   B('stone',u,0,24,L+.3,.5,D+.3,3);B(m,u,.5,24,L,mod?6.4:6,D,3);
   if(mod){B(rf,u,6.9,24,L+2,.4,D+2.4);B(m2,u+s*3,0,24,6,8.2,D+.8,2);B(rf,u+s*3,8.2,24,7,.3,D+2)}
   else{Gb(u,24,6.5,L,D,4,rf,true,m);Gb(u-s*5,24,6.5,7.5,D+2.4,4,rf,false,m2);B(m2,u-s*5,0,24,7.5,6.5,D+2.4,2);B('stone',u+s*7,6,25,1.4,5.6,1.4,2)}
   // glass toward the water, covered patio with a deck on top
   Wl(u+s*4,.7,17.45,9,2.7,2.2);Wl(u+s*4,3.9,17.45,9,2.4,2.2);if(mod)Wl(u-s*5.5,3.9,17.45,7,2.4,2.3);Wl(u-s*5,.7,mod?17.45:16.25,5.6,2.6,1.9);if(!mod)Wl(u-s*5,3.8,16.25,5.6,3,1.9);
   B('wood',u+s*4,3.3,15.6,11,.25,3.6,2);for(const q of[-5,0,5])B(m2==='stone'?'stone':'white',u+s*4+q,0,14.1,.4,3.3,.4);B('glassL',u+s*4,3.55,13.9,11,1,.06);
   // front: door, windows, garage wing
   const F=mod?30.55:31.75;Wl(u-s*5,.6,F+(mod?.35:0),3,mod?5.4:2.6,1.5);for(const q of[1,4.6])for(const y of[1.1,4])B(i%5===q%5?'lit':'glass',u+s*q,y,30.52,1.9,1.8,.14);
   B(m,s*9.5,0,31.5,10.5,3.4,7.5,3);if(mod)B(rf,s*9.5,3.4,31.5,11.6,.35,8.6);else Gb(s*9.5,31.5,3.4,10.5,7.5,2.6,rf,true,m);for(const q of[-3.3,0,3.3])B(m2==='wood'?'wood':'dark',s*9.5+q,.1,35.27,2.7,2.5,.12);
   }for(const q of[-1,1])for(let j=0;j<6;j++)B('hedge',q*15.4,0,13+j*5,.7,1.1,4.8);if(q0%3!==1)umb(-s*2-3-s*7.5,9.6,['white','navy','rust'][q0%3])});spread('h'+i,sets[i])}
 /* river side: long back yards that run down to a rock bank. Cottonwoods stay only on the low strip that is not filled */
 {const B=V(L.bank),C=L.cove,E=SITE.filter(p=>p.y>40&&p.x>-200),nb=(P,x,z)=>{let m=1e9,k=0;for(let i=0;i<P.length;i++){const d=(P[i].x-x)**2+(P[i].y-z)**2;if(d<m){m=d;k=i}}return[Math.sqrt(m),k]},sm=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t)},N=B.map((_,i)=>{const a=B[Math.max(0,i-3)],b=B[Math.min(B.length-1,i+3)],d=new T.Vector2(b.y-a.y,a.x-b.x).normalize();return d.y>0?d.negate():d}); // inland normals
  const E2=[];E.forEach((a,i)=>{const b=E[(i+1)%E.length],n=Math.min(40,Math.ceil(a.distanceTo(b)/8));if(a.distanceTo(b)>300)return;for(let j=0;j<n;j++)E2.push(a.clone().lerp(b,j/n))});
  const NAT=3,info=(x,z)=>{const[d0,i]=nb(B,x,z),s=(x-B[i].x)*N[i].x+(z-B[i].y)*N[i].y<0?-1:1,c=C[i],d=s*d0-15*c,D=nb(E2,x,z)[0]*(here(x,z)?-1:1);const yb=d<0?Math.max(-2.2,d*.13):d<27?d*.075:2.03+sm((d-27)/7)*(NAT-2.03),yr=d<-5?-2.2:d<9?-2.2+(d+5)/14*5.2:NAT;let y=yb*c+yr*(1-c);if(d>9)y=Math.max(y,NAT*0+y)+(Y-.15-y)*(1-sm((D-1)/11));return[y,d,D,c,i]};
  const Q=small?5:3,x0=-172,z0=60,nx=Math.ceil(1362/Q),nz=Math.ceil(625/Q),v=[],col=[],ix=[],id=new Int32Array((nx+1)*(nz+1)).fill(-1),c1=new T.Color(),c2=new T.Color(),mix=(a,b,t)=>c1.set(a).lerp(c2.set(b),t);
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){const x=Math.min(1188,x0+i*Q),z=z0+j*Q;if(!zone(x,z)&&!zone(x+Q,z)&&!zone(x-Q,z)&&!zone(x,z+Q)&&!zone(x,z-Q))continue;const[y,d,D,c]=info(x,z);id[j*(nx+1)+i]=v.length/3;const deepIn=D<-1;v.push(x,deepIn?Y-.5:y,z);const n=rnd();if(d<1.5)mix('#8a7859','#7d6d50',n);else if(d<27.5&&c>.35)mix('#d8c69c','#cdb98c',n);else if(d<10)mix('#8a8478','#7c766b',n);else if(D<46)mix('#6f8f48','#7a9a52',n);else mix('#7b7a4c','#8f8857',n);if(c>.35&&d>=1.5&&d<4)c1.lerp(c2.set('#a78f66'),.6);col.push(c1.r,c1.g,c1.b)}
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const a=id[j*(nx+1)+i],b=id[j*(nx+1)+i+1],c=id[(j+1)*(nx+1)+i],d=id[(j+1)*(nx+1)+i+1];if(a>=0&&b>=0&&c>=0&&d>=0)ix.push(a,c,b,b,c,d)}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setIndex(ix);g.computeVertexNormals();const m=new T.Mesh(g,sandM);m.receiveShadow=true;K.root.add(m);
  // riprap: the bank between beaches, a rock point at both ends of every beach, and a rock line at the back of the sand
  const put=(x,z,y,e)=>RK.push([x,y,z,e]);for(let i=1;i<B.length-1;i++){const c=C[i],p=B[i],n=N[i],tx=-n.y,tz=n.x;if(c<.75)for(let k=0;k<(small?18:72);k++){const d=rr(-6,9.5),u=d+15*c,w=rr(-2.2,2.2);put(p.x+n.x*u+tx*w,p.y+n.y*u+tz*w,Math.min(NAT,-2.2+(d+5)/14*5.2)+.15)}
   if(c>.6)for(let k=0;k<(small?3:9);k++){const u=15*c+rr(27.5,31),w=rr(-2.2,2.2);if(i%9<1)continue;put(p.x+n.x*u+tx*w,p.y+n.y*u+tz*w,2.35+rr(0,.5))}
   if((C[i-1]<.45&&c>=.45)||(C[i-1]>=.45&&c<.45)){const lean=.35;for(let k=0;k<(small?110:380);k++){const t=rr(-6,24),h=1.5*(1-Math.max(0,t-12)/22),a=rr(-1,1),w=a*(3.4+.05*t),dx=-n.x+tx*lean*(tx>0?1:-1),dz=-n.y+tz*lean*(tx>0?1:-1);put(p.x+n.x*8+dx*t+tx*w,p.y+n.y*8+dz*t+tz*w,(h+.4)*(1-Math.abs(a))-.1+rr(0,.3))}}}
  // cottonwoods where the aerial photo shows woods today, 60 to 80 feet tall
  const CT=[],SH=['#7d9446','#6c8540','#8a9d50','#5f7a3a'];L.cw.forEach(([x,z],i)=>{if(small&&i%2)return;const y=info(x,z)[0];CT.push([x,y-.2,z,rnd()*6,rr(3,4.1),rr(1.05,1.3)])});K.cotton={crown:crown(SH,5,1),CT};
  // people on the beaches
  K.rv=[];for(let i=2;i<B.length;i++)if(C[i]>.8)for(let k=0;k<(small?1:2);k++){const u=15*C[i]+rr(-7,24),x=B[i].x+N[i].x*u,z=B[i].y+N[i].y*u;K.rv.push([x,info(x,z)[0],z,u-15*C[i]])}}
 {const g=new T.IcosahedronGeometry(1,0),m=new T.InstancedMesh(g,std('#ffffff',{roughness:1,flatShading:true}),RK.length),d=new T.Object3D(),c=new T.Color(),C=['#a39c8f','#8c867b','#b8b0a1','#77736b','#9a8f80'];RK.forEach((q,i)=>{const e=q[3]||rr(.35,.85);d.position.set(q[0],q[1],q[2]);d.rotation.set(rnd()*6,rnd()*6,rnd()*6);d.scale.set(e*rr(.9,1.4),e*rr(.6,.9),e);d.updateMatrix();m.setMatrixAt(i,d.matrix);m.setColorAt(i,c.set(C[rnd()*5|0]))});m.castShadow=m.receiveShadow=true;K.root.add(m)}
 const FL=LOTS.filter(l=>l[3]);for(let q=0;q<3;q++){site('hd'+q,()=>{const B=(m,u,y,v,w,h,d,t)=>box(m,u,y,v,w,h,d,0,t),y=.45-Y,g=new T.BoxGeometry(1.5,.14,14);g.rotateX(-Math.atan2(4.75,13));g.translate(0,-1.85,-6.2);add('conc',g);B('conc',0,y,-15.4,1.8,.16,6.4,2.4);
  if(q===0)B('conc',0,y,-19.2,9,.16,2.4,2.4);if(q===1){B('conc',0,y,-20.6,1.8,.16,5,2.4);B('conc',2,y,-22.6,5,.16,1.5,2.4)}if(q===2){B('conc',0,y,-14.6,6.6,.16,1.8,2.4);for(const o of[-1,1])B('conc',o*2.7,y,-19,1.2,.16,8.6,2.4);for(const o of[-2.7,2.7])for(const z of[-16,-22.6])B('white',o,y,z,.16,3.1,.16);B(['navy'][0],0,y+3.1,-19.3,6.2,.14,8)}for(const o of[-3.6,3.6])B('dark',q===1?o/4:o*.75,-1.5-Y,q===0?-20.2:-22.4,.22,2.6,.22)});spread('hd'+q,FL.filter((_,i)=>i%3===q),1)}

 site('land',()=>{
  for(const wp of[WATER,V(L.rw)]){K.water(10,10,0,0,-Y+.08,[0,0,0,0]);const m=K.G.children.at(-1),g=flat(wp,0),p=g.attributes.position,u=g.attributes.uv;for(let i=0;i<p.count;i++)u.setXY(i,p.getX(i)/26,p.getZ(i)/26);m.geometry=g;m.material.normalMap.repeat.set(1,1);m.material.alphaMap=null;m.material.color.set('#2d464c')}
  const HB=kinds.map(()=>[]),TL=[];FL.forEach((l,i)=>{const q=i%3;if(rnd()<.82){const c=pos(l,q===1?-2.9:0,-l[8]-[22,18.6,18.8][q]);HB[q===2?[0,1,2,5][rnd()*4|0]:rnd()*8|0].push([c[0],-Y+.05,c[1],l[2]+(q?0:Math.PI/2)+(rnd()<.5?Math.PI:0),1])}if(rnd()<(small?.12:.3)){const v=rr(4,8),y=-Y*v/12.7*.98,a=pos(l,rr(5,12)*(i%2?1:-1),-l[8]-v);if(wet(...a)){umb(a[0],a[1],['white','navy','rust','gold'][i%4],y);man(a[0]+1.4,a[1]+.6,y)}}});kinds.forEach((t,i)=>inst(t,HB[i],{roughness:.35}));
  LOTS.forEach(l=>{const s=l[4],wd=l[9];if(rnd()<.7)car(...pos(l,s*9.5+rr(-2,2),39.5),l[2]);for(const[a,b]of[[-s*10,l[5]-4],[s*13.5,8],[-s*13.5,31],[s*2,l[5]-3],[-s*15,4]])if(rnd()<(small?.4:wd?.5:.7)){const c=pos(l,a,b);if(!wet(c[0],c[1])&&here(c[0],c[1]))TL.push([c[0],-.1,c[1],rnd()*6,rr(1,1.8),rr(.9,1.2)])}if(rnd()<.4)man(...pos(l,rr(-6,2),12))});
  for(let i=0,n=0;i<14000&&n<(small?200:900);i++){const x=rr(X0,X1),z=rr(Z0,Z1);if(!here(x,z)||block(x,z,0)>20)continue;if(z<-450&&x>280&&rnd()<.6)continue;TL.push([x,-.1,z,rnd()*6,rr(1,2),rr(.9,1.2)]);n++}
  inst(crown(['#5b6f33','#6a7d3e','#4d612c'],4,.95),TL,{roughness:1});
  inst(K.cotton.crown,K.cotton.CT.map(q=>[q[0],q[1]-Y,...q.slice(2)]),{roughness:1});K.rv.forEach(([x,y,z,u],i)=>{man(x,z,y-Y-(u<0&&u>-50?.3:0));if(u>5&&i%3===0){umb(x+1.8,z,['rust','navy','gold','white'][i%4],y-Y)}});
  L.streets.forEach(p=>{let d=30;for(let i=1;i<p.length;i++){const a=p[i-1],b=p[i],q=Math.hypot(b[0]-a[0],b[1]-a[1]);while(d<q){const t=d/q,x=a[0]+(b[0]-a[0])*t-(b[1]-a[1])/q*5.4,z=a[1]+(b[1]-a[1])*t+(b[0]-a[0])/q*5.4;lamp(x,z);d+=75}d-=q}});
  // west end: the bay is closed here. A low tunnel under a stone footbridge lets river water in, too small for boats
  {const bx=-1167,bz=-226;box('conc',bx,-.55,bz,6.4,.6,10);for(const o of[-1,1]){box('stone',bx+o*3,-.6,bz,.7,1.75,12.4,0,2);box('conc2',bx+o*3,1.15,bz,1,.18,12.8);for(const q of[-6.2,6.2]){box('stone',bx+o*3,-1,bz+q,1.2,2.5,1.2,0,2);box('conc2',bx+o*3,1.5,bz+q,1.5,.2,1.5);box('dark',bx+o*3,1.7,bz+q,.14,1.5,.14);box('bulb',bx+o*3,3.1,bz+q,.5,.5,.5)}
   box('stone',bx+o*2.6,1.15-Y,bz,.7,Y-1.6,6.4,0,2);for(let k=-2;k<=2;k++)box('stone',bx+o*2.75,1.0-Y,bz+k*1.1,.75,.45,.9,0,1);for(let k=-6;k<=6;k++)box('dark',bx+o*2.95,-.8-Y,bz+k*.44,.07,2.1,.07)}
   for(const q of[-3.1,3.1])for(const x of[-1152,-1182])box('stone',x,-6,bz+q,1,6.4,.6);man(bx+.8,bz-1);man(bx-1,bz+3);man(bx,-262);for(let i=8;i<L.path.length;i+=5)if(i%2)man(...L.path[i]);for(const z of[-292,-254,-198])lamp(bx+4,z)}
  // clubhouse, 30 m by 15 m
  const{x,z}=CLUB;box('stone',x,0,z,30,1.1,15,0,3);box('white',x,1.1,z,29.7,3.6,14.7);wall(x,.7,z+7.5,24,3.6,'z',2.4);wall(x,.7,z-7.5,9,2.8,'z',2.2);gable([x,z],Math.PI/2,4.7,15,30,4.2,'dark',1.4,'white');board('SIBLEY BAY CLUBHOUSE',14,.9,x,3.7,z-7.75,Math.PI,'#1c2f63');for(let i=0;i<6;i++)umb(x-12+i*4.8,z+13,i%2?'navy':'white');crowd(18,x-14,x+14,z+10,z+17);flag(x+20,z+10,10);cars.forEach(c=>car(...c));
  {const zs=shoreZ(RAMP[0]),q=RAMP[0];RAMP.zs=zs;for(const o of[-1,1])box('conc',q+o*5.8,-7,-396,.7,7.12,48);const g=new T.BoxGeometry(11,.4,62.5);g.rotateX(Math.atan2(7.8,62));g.translate(q,-4.05,-389.5);add('conc',g)}
  for(let i=0;i<34;i++){const x=rr(390,454),z=shoreZ(x)-rr(3,17);if(wet(x,z))continue;if(i%2){const u=new T.ConeGeometry(1.5,.6,8);u.translate(x,2.4,z);add(['rust','navy','gold','white'][i%4],u);box('white',x,0,z,.06,2.3,.06)}man(x+1.5,z)}
  // swim area: roped off with buoys in front of the club beach; boat beach across the bay; boats tied up together in the middle
  const buoy=(a,b)=>{const n=Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])/5);for(let i=0;i<=n;i++){const g=new T.SphereGeometry(.35,8,6);g.translate(a[0]+(b[0]-a[0])*i/n,-Y+.2,a[1]+(b[1]-a[1])*i/n);add(i%4?'white':'rust',g)}},sw=[[390,shoreZ(395)+4],[390,shoreZ(395)+50],[456,shoreZ(445)+50],[456,shoreZ(445)+4]];for(let i=0;i<3;i++)buoy(sw[i],sw[i+1]);
  for(let i=0;i<40;i++)man(rr(393,453),shoreZ(420)+rr(8,42),-Y-1.1);{const q=[424,shoreZ(420)+38];box('wood',q[0],-Y+.15,q[1],7,.35,5,0,2.4)}
  const BB=BE.filter(p=>p.x<0),HB2=kinds.map(()=>[]);for(let i=6;i<BB.length-6;i+=4){const p=BB[i],a=BB[i-1],b=BB[i+1],d=new T.Vector2(b.y-a.y,a.x-b.x).normalize();if(!wet(p.x+d.x*12,p.y+d.y*12))d.negate();if(rnd()<.75)HB2[[3,4,5,0,1,6][rnd()*6|0]].push([p.x+d.x*25,-Y+.05,p.y+d.y*25,Math.atan2(d.x,d.y),rr(1,1.08)]);if(rnd()<.7){const x=p.x-d.x*rr(2,9),z=p.y-d.y*rr(2,9);if(!wet(x,z)){man(x,z);if(i%3===0){const u=new T.ConeGeometry(1.5,.6,8);u.translate(x+1.6,2.4,z);add(['rust','navy','gold','white'][i%4],u);box('white',x+1.6,0,z,.06,2.3,.06)}}}man(p.x+d.x*rr(19,24),p.y+d.y*rr(19,24),-Y-1.0)}
  const RF2=[700,-235];for(let i=0;i<7;i++)HB2[[3,6,4,7,5,3,6][i]].push([RF2[0]+i*3.4,-Y+.05,RF2[1],0,1.05]);kinds.forEach((t,i)=>inst(t,HB2[i],{roughness:.35}));
  for(const[sx]of[[64],[270],[743],[-419],[1172]]){for(const o of[-9,9])box('stone',sx+o,-.8,-846,1.6,2.8,1.6,0,2);board('SIBLEY BAY',3.4,.7,sx-9,1.4,-846.9,Math.PI)}});
 /* neighborhood dock: 2 piers, 56 slips. In this frame x runs out into the water */
 site('docks',()=>{const Q=kinds.map(()=>[]);let n=0;for(const wx of[318,356]){const c=-wx,x0=shoreZ(wx)+14,N=14,P=7,len=N*P+2;box('conc2',x0+len/2,.5,c,len,.16,2.4,0,2.4);box('conc',x0+len/2,.08,c,len,.42,2.2);{const g=new T.BoxGeometry(17,.14,1.8);g.rotateZ(-Math.atan2(Y-.6,16.4));g.translate(x0-7.5,(Y+.65)/2,c);add('steel',g)}
   for(let i=0;i<=N;i++){const x=x0+1+i*P;for(const o of[-1,1]){box('conc2',x,.48,c+o*5.6,1,.13,8.8,0,2.4);box('conc',x,.1,c+o*5.6,.8,.38,8.6);if(i<N){n++;if(rnd()<.75)Q[rnd()*8|0].push([x+P/2,.03,c+o*6,(o>0?0:Math.PI),rr(1,1.08)])}}}}kinds.forEach((t,i)=>inst(t,Q[i],{roughness:.35}));K.info={slips:n,acres,homes:LOTS.length,onWater:FL.length}});

 /* harbor: seven restaurants, a promenade, guest docks and paid slips. In these frames the shoreline is z=0, water +z, parking -z */
 const yw=.5-Y;let paid=0,guest=0;
 const place=(st,name,X)=>{const W=[44,38,36,32][st],D=18,c=-23,zf=c+D/2,B=(m,x,y,z,w,h,d,t)=>box(m,X+x,y,z,w,h,d,0,t);
  B('stone',0,0,c,W,1,D,3);B(['dkbrick','wood','white','cream'][st],0,1,c,W-.3,4,D-.3,3);wall(X,.6,zf,W-4,3.9,'z',2.4);wall(X-W/4,.6,c-D/2,8,2.8,'z',2);
  if(st===0){B('conc',0,5,c,W+1.4,.4,D+1.4);B('wood',-W/4,5.4,c+1,W/2-2,.12,D-3,2.4);for(const q of[-1,1])B('glassL',-W/4,5.5,c+1+q*(D/2-1.6),W/2-2,1,.06);B('dkbrick',W/4,5.4,c,W/2-1,3.6,D-2,3);wall(X+W/4,5.7,zf-1,W/2-5,2.8,'z',2.4,'lit');B('dark',W/4,9,c,W/2+.6,.35,D-.6);for(let i=0;i<8;i++)umb(X-W/2+4+(i%4)*5,c-3+(i/4|0)*6,i%2?'rust':'white',5.5);crowd(22,X-W/2+3,X-2,c-5,c+6,5.5)}
  if(st===1||st===3){gable([X,c],Math.PI/2,5,D,W,st===1?4.6:5.4,st===1?'dark':'copper',1.8,st===1?'wood':'cream');B('wood',0,3.6,-10,W,.22,8.4,2);for(let i=0;i<6;i++)B('white',-W/2+1+i*(W-2)/5,0,-6.2,.35,3.6,.35);B('wood',0,0,-9.5,12,1.1,1.2,2);B('white',0,1.1,-9.5,12.4,.1,1.6);for(let i=0;i<9;i++)man(X-5+i*1.25,-8.3)}
  if(st===2){B('dark',0,5,c+1.5,W+3,.45,D+6);B('wood',-W/2+5,1,c,8,6.6,D+.6,2);for(let i=0;i<9;i++)B(i%2?'navy':'white',-W/2+2+i*(W-4)/8,3.5,zf+1.6,(W-4)/8,.12,3)}
  const sz=st===0?zf+.75:st===2?zf+4.6:-5.75,sy=st===2?5.3:4;B('navy',0,sy,sz,20,1.8,.24);board(name,18,1.5,X,sy+.9,sz+.14,0,'#f6d98e');board(name,16,1.5,X,st===0?4.1:6.2,c-D/2-(st===0?.8:1.9),Math.PI,'#f6d98e');
  // patio at ground level, on the concrete
  B('conc2',0,.02,-6.4,54,.08,11.6);const cl=[['rust','white'],['navy','white'],['gold','white'],['green','white']][st];for(let i=0;i<8;i++)umb(X-24.5+i*7,-3.2,cl[i%2],.1);for(const q of[-1,1])for(const z of st%2?[-11,-18,-25]:[-9.5,-16,-23])umb(X+q*(W/2+4.6),z,cl[z&1],0);if(!(st%2))for(let i=0;i<6;i++)umb(X-17.5+i*7,-9.6,cl[(i+1)%2],.1);crowd(44,X-26,X+26,-12,-1.6,.1)};
 // docks laid out like Southport: a long walk just off the rocks, ramps down to it, and even piers with fingers on both sides
 const strip7=(id,side,L0,L1,P,W0,W1,piers,n,ramps,huts)=>site(id,()=>{const BL=kinds.map(()=>[]),TR=[],m='conc',zw=16,p=7;P.forEach(a=>place(...a));
  const deck=(x,z,w,d)=>{box(m,x,yw,z,w,.16,d);box('dark',x,yw-.4,z,w-.3,.4,d-.3)},post=(x,z)=>{box('dark',x,-Y-1.6,z,.28,4.3,.28);box('white',x,-Y+2.7,z,.36,.22,.36)};
  deck((W0+W1)/2,zw,W1-W0,2.6);for(let x=W0;x<=W1;x+=10)post(x,zw-1.5);
  for(const x of ramps){const len=14.4,h=4.55,a=Math.atan2(h,len),l=Math.hypot(len,h);for(const[dx,y,w,t]of[[0,0,1.6,.14],[-.8,1,.06,.06],[.8,1,.06,.06]]){const g=new T.BoxGeometry(w,t,l);g.translate(dx,y,0);g.rotateX(a);g.translate(x,-h/2+.05,len/2+.4);add('steel',g)}}
  for(const x of piers){const z0=zw+1.3,len=n*p+1.4;deck(x,z0+len/2,2.4,len);for(let i=0;i<=n;i++){const z=z0+1+i*p;for(const o of[-1,1]){deck(x+o*5.6,z,8.8,1);post(x+o*10.2,z);if(i<n){side==='n'?guest++:paid++;box('white',x+o*.95,yw+.16,z+.9,.28,1.05,.28);if(rnd()<.8)BL[[0,1,2,3,3,4,4,5,6,6,7,7][rnd()*12|0]].push([x+o*6.1,-Y+.03,z+p/2,o*Math.PI/2+(rnd()<.25?Math.PI:0),rr(1,1.08)])}}}deck(x,z0+len+1.4,12,3);for(const o of[-5.6,5.6])post(x+o,z0+len+2.7)}
  for(const x of huts){box('white',x,0,-14,5.4,3,4.6);gable([x,-14],0,3,5.4,4.6,1.8,'navy',.6,'white');wall(x,1,-11.7,3.4,1.5,'z',1.6);board('BOAT SLIPS',4.6,.7,x,3.35,-11,0,'#1c2f63');man(x,-10.4)}
  for(let x=L0+8;x<L1;x+=17)lamp(x,-1.6);for(let x=L0+6;x<L1-4;x+=11){TR.push([x,-.1,-35.4,rnd()*6,rr(.8,1.1),1]);if(!P.some(a=>Math.abs(a[2]-x)<30)&&!huts.some(a=>Math.abs(a-x)<6))TR.push([x,-.1,-22,rnd()*6,rr(.8,1.2),1])}inst(crown(['#5b6f33','#6a7d3e','#4d612c'],4,.95),TR,{roughness:1});
  crowd(small?30:80,L0+4,L1-4,-8.4,-1,0);kinds.forEach((t,i)=>inst(t,BL[i],{roughness:.35}));PK[side].forEach(a=>car(...a))});
 strip7('grill','n',-118,122,[[0,'NORTH HARBOR GRILL',-78],[3,'WALLEYE HOUSE',0],[2,'HARBOR PIZZA',78]],-108,96,[-96,-63,-30,3,36,69],4,[-84,-14,54],[-39,39]);
 strip7('bar','e',-176,158,[[2,'THE BOATHOUSE',-134],[0,'SMOKE AND ANCHOR',-52],[1,'SUNSET DOCK BAR',26],[3,'SIBLEY TAPROOM',104]],-128,146,[-99,-66,-33,0,33,66,99,132],16,[-93,-13,65,139],[-13,65]);
 // corner plaza: fountain and a small stage
 site('plaza',()=>{K.fountain(0,0,5);box('wood',22,0,-22,13,1,9,-Math.PI/4,2.4);for(const[a,b]of[[17,-29],[29,-17],[13,-24],[25,-12]])box('dark',a+1,0,b-1,.3,5.4,.3);box('navy',22,5.4,-22,15,.3,11,-Math.PI/4);crowd(40,-14,14,-14,14);const t=[];for(let i=0;i<8;i++){const a=i*Math.PI/4+.4;t.push([Math.cos(a)*17,-.1,Math.sin(a)*17,a,1,1])}inst(crown(['#5b6f33','#6a7d3e','#4d612c'],4,.95),t,{roughness:1})});
 K.info.paid=paid;K.info.cottonwoods=K.cotton.CT.length;K.info.guest=guest;
 site('river',()=>{const C=(x,z)=>[x+18*Math.sin(z/105),z],up=(x,a,b)=>[C(x-7,a),C(x-7,(a+b)/2),C(x-7,b),C(x,b+(b<a?-6:6)),C(x+7,b),C(x+7,(a+b)/2),C(x+7,a)];mover(6,[[-1000,-250],[-400,-260],[200,-270],[900,-260],[1000,-235],[900,-205],[200,-200],[-150,-200],[-400,-215],[-1000,-225]],11);mover(0,[[560,-300],[800,-300],[880,-420],[930,-570],[985,-560],[1000,-420],[900,-260],[760,-190],[560,-180],[480,-240]],12);mover(3,[...up(42,-280,-640),[60,-240],[30,-240]],3.5);mover(4,[[-225,170],[-222,0],[-215,-120],[-100,-240],[-180,-240],[-240,-120],[-238,0],[-240,170]],5);mover(2,[...up(674,-190,380),[690,-230],[660,-230]],4);mover(5,[...up(-486,-280,-620),[-470,-240],[-500,-240]],3.5)});
 return{root:K.root,groups:K.groups,info:K.info,step:K.step}}
