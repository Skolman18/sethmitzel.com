import * as T from 'three';
import {makeKit,rnd,rr,reseed} from '../kit.js';
// x east, z south, in metres; y=0 is the river. Points are pixels on a 1132x970 state aerial photo.
export const LON=-100.8455+820*.048/1132,LAT=46.7680714-580*.0411428/970,Y=3.5;
export const Q=(x,y)=>[(x-820)*3.2403,(y-580)*4.7153];
const spl=(p,n)=>new T.CatmullRomCurve3(p.map(a=>new T.Vector3(Q(...a)[0],0,Q(...a)[1])),true,'centripetal').getSpacedPoints(n).slice(0,-1).map(v=>new T.Vector2(v.x,v.z));
// the basin, with a boat entrance on the west and a second opening to the south so the water keeps moving
const BASIN=spl([[708,603],[737,581],[756,564],[800,553],[870,549],[945,553],[1008,570],[1035,612],[1018,654],[970,674],[951,682],[950,724],[934,724],[934,682],[884,672],[848,652],[822,624],[790,605],[757,594],[722,615]],700);
// the home coves: a 50 m channel north from the bay entrance, with three 52 m wide arms ending in round coves
export const COVES=[-620,-460,-300],CX=-833;
const ARMS=(()=>{const o=[[-360,72]],arm=c=>{o.push([-360,c+34],[-368,c+26]);for(let a=.707;a<=5.577;a+=.1218){const t=a;o.push([CX+Math.cos(t)*40,c+Math.sin(t)*40])}o.push([-368,c-26]);if(c!==COVES[0])o.push([-360,c-34])};[...COVES].reverse().forEach(arm);o.push([-318,COVES[0]-26],[-310,COVES[0]-18],[-310,30]);
 const r=[];for(let i=0;i<o.length-1;i++){const a=new T.Vector2(...o[i]),b=new T.Vector2(...o[i+1]),n=Math.max(1,Math.ceil(a.distanceTo(b)/5));for(let j=0;j<n;j++)r.push(a.clone().lerp(b,j/n))}r.push(new T.Vector2(...o.at(-1)));return r})();
export const WATER=(()=>{const j=BASIN.findIndex((p,i)=>i>2&&p.x>-306);return[BASIN[0],...ARMS,...BASIN.slice(j)]})();
export const SITE=[[868,452],[868,398],[884,398],[884,452],[1040,452],[1050,560],[1056,640],[1034,690],[985,704],[900,698],[842,681],[806,646],[772,619],[738,608]].map(p=>new T.Vector2(...Q(...p))).concat([[-385,88],[-385,-198],[-945,-198],[-945,-718],[-412,-718],[-412,-858],[-388,-858],[-388,-718],[-272,-718],[-272,-603]].map(p=>new T.Vector2(...p)));
const inP=(x,z,P)=>{let c=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const a=P[i],b=P[j];if((a.y>z)!==(b.y>z)&&x<(b.x-a.x)*(z-a.y)/(b.y-a.y)+a.x)c=!c}return c};
// the cut where the boat ramp runs down into the water
const RAMP=[-118,39.2,-150,-96],ramp=(x,z,m=0)=>Math.abs(x-RAMP[0])<RAMP[1]/2+m&&z>RAMP[2]-m&&z<RAMP[3]+m;
// well inside the site the real ground is dropped out of the way, so rough far-off tiles can't poke up through the water
const deep=(x,z)=>[[14,0],[-14,0],[0,14],[0,-14]].every(([a,b])=>inP(x+a,z+b,SITE));
export const ground=(x,z)=>inP(x,z,SITE)?(deep(x,z)||inP(x,z,WATER)?-9:Y-.5):inP(x,z,WATER)?-4:null;
// open water inside the banks, not counting the two channels
const CORE=WATER.filter(p=>p.x>Q(745,0)[0]&&p.y<Q(0,678)[1]);
export const acres=Math.abs(T.ShapeUtils.area(CORE))/4046.86;
const flat=(P,y)=>{const g=new T.ShapeGeometry(new T.Shape(P.map(p=>new T.Vector2(p.x,-p.y))));g.rotateX(-Math.PI/2);g.translate(0,y,0);return g};
export function build(renderer){reseed(57);
 const D={px:0,pz:0,rot:-Math.PI/2,y:0},K=makeKit(renderer,{land:{y:Y},docks:D,river:{y:.1}}),{box,cyl,wall,add,gable,board,site,car,man,crowd,tree,lamp,bench,umb,strand,planter,flag,inst,kinds,mover,small,bx,crown,std,mats}=K;
 mats.sand=std('#d6c59a',{roughness:1});
 const near=(x,z)=>{let m=1e9;for(let i=0;i<WATER.length;i+=3){const d=(WATER[i].x-x)**2+(WATER[i].y-z)**2;if(d<m)m=d}return Math.sqrt(m)};
 const beach=p=>p.x>Q(985,0)[0]&&p.y>Q(0,562)[1]&&p.y<Q(0,662)[1],BE=WATER.filter(beach);
 /* ground, painted at true size */
 const S=small?1.3:2.7,X0=-955,X1=780,Z0=-870,Z1=600,cv=document.createElement('canvas');cv.width=(X1-X0)*S|0;cv.height=(Z1-Z0)*S|0;const k=cv.getContext('2d');k.setTransform(S,0,0,S,-X0*S,-Z0*S);k.lineCap=k.lineJoin='round';
 const poly=(P,c)=>{k.fillStyle=c;k.beginPath();P.forEach((p,i)=>i?k.lineTo(p.x,p.y):k.moveTo(p.x,p.y));k.closePath();k.fill()},st=(p,w,c,d)=>{k.strokeStyle=c;k.lineWidth=w;k.setLineDash(d||[]);k.beginPath();p.forEach((q,i)=>i?k.lineTo(...q):k.moveTo(...q));k.stroke();k.setLineDash([])},R=(x,z,w,d,c)=>{k.fillStyle=c;k.fillRect(x-w/2,z-d/2,w,d)};
 k.fillStyle='#747c50';k.fillRect(X0,Z0,X1-X0,Z1-Z0);for(let i=0;i<38000;i++){k.fillStyle=`hsla(${56+rnd()*34} ${18+rnd()*14}% ${30+rnd()*18}% / .22)`;const r=rr(1,9);k.beginPath();k.ellipse(rr(X0,X1),rr(Z0,Z1),r,r*.6,rnd()*3,0,7);k.fill()}
 st(BE.map(p=>[p.x,p.y]),90,'#d6c59a');
 k.save();const ring=(off,w,c)=>{const o=[];const W=BASIN;for(let i=0;i<W.length;i+=4){const a=W[(i+W.length-4)%W.length],b=W[(i+4)%W.length],n=new T.Vector2(b.y-a.y,a.x-b.x).normalize();let q=[W[i].x+n.x*off,W[i].y+n.y*off];if(inP(...q,W))q=[W[i].x-n.x*off,W[i].y-n.y*off];o.push(q)}o.push(o[0]);st(o,w,c);return o};const walk=ring(12,5.2,'#cbc3b1');k.restore();
 const asphalt='#55575a',DR=(p,w=7.4)=>{st(p,w+1,'#b9b4a6');st(p,w,asphalt)};
 // entrance road from the existing section road, then the roads inside
 const main=[[180,-856],[180,-300]],east=[[180,-430],[400,-430],[700,-430]],west=[[180,-430],[-150,-430],[-150,-345]];[main,east,west].forEach(p=>DR(p));DR([[-80,-292],[430,-292]]);DR([[-150,-345],[-150,-292],[-80,-292]]);
 const cars=[],stalls=(x0,x1,z,o,n=(x1-x0)/2.7|0)=>{k.strokeStyle='#ecebe3';k.lineWidth=.13;for(let i=0;i<=n;i++){k.beginPath();k.moveTo(x0+i*2.7,z);k.lineTo(x0+i*2.7,z+o*5.4);k.stroke();if(i<n&&rnd()<.6)cars.push([x0+(i+.5)*2.7,z+o*2.7,o>0?0:Math.PI])}};
 // two car lots of four rows, each row 5.4 m stalls with 7.3 m aisles
 for(const [a,b]of[[-60,160],[200,420]]){R((a+b)/2,-331,b-a+4,38,asphalt);stalls(a,b,-349.5,1);stalls(a,b,-331.2,-1);stalls(a,b,-330.8,1);stalls(a,b,-312.5,-1)}DR([[-150,-349],[-150,-430]]);
 // trailer lot: 4 m by 17 m pull-through stalls
 R(-222,-318,100,96,asphalt);const rigs=[];k.strokeStyle='#ecebe3';for(const z of[-352,-318,-284])for(let i=0;i<24;i++){const x=-268+i*4;k.lineWidth=.13;k.beginPath();k.moveTo(x,z-8.5);k.lineTo(x,z+8.5);k.stroke();if(i<23&&rnd()<.62)rigs.push([x+2,z])}DR([[-172,-292],[-150,-292]]);
 // boat ramp: eight lanes, 4.9 m each
 const rx=-118,rw=39.2;DR([[-150,-292],[-118,-250],[-118,-185]],12);R(rx,-168,rw+14,44,'#a5a39b');
 // campground: 144 sites, 12 m apart, plus 20 cabins
 const rv=[],cab=[];for(const z of[-560,-500,-370]){DR([[430,z],[720,z]],6);for(let i=0;i<24;i++)for(const o of[-1,1]){const x=440+i*12,c=z+o*12;R(x,c,4.6,16,'#a9a59a');R(x+4.4,z+o*11,3,4,'#8d7f66');rv.push([x,c,o])}}DR([[430,-560],[430,-370]],6);DR([[720,-560],[720,-370]],6);
 DR([[-230,-530],[140,-530],[180,-530]],5.6);for(let i=0;i<20;i++){const x=-220+(i%10)*37,o=i<10?-1:1;cab.push([x,-530+o*21,o]);R(x+6,-530+o*8,3.2,11,'#a9a59a')}
 // home streets: 78 lots, 34 m wide by 46 m deep, on 16 m street strips
 k.fillStyle='#6f8f48';k.fillRect(-945,-718,585,520);const lots=[];DR([[-400,-858],[-400,-700]]);DR([[-927,-700],[-927,-220]]);for(const z of[-700,-540,-380,-220]){DR([[-927,z],[-384,z]],7.4);k.fillStyle=asphalt;k.beginPath();k.arc(-384,z,z===-700?7:9.5,0,7);k.fill()}
 for(const c of COVES){for(let i=0;i<12;i++)for(const o of[-1,1])lots.push([-393-i*34,c+o*26,o,0]);for(const o of[-1,1])lots.push([-873+4,c+o*18,o,1])}
 // u runs along the shore, v runs back from the water
 const at=([x,z,o,e],u,v)=>e?[x-v,z+u]:[x+u,z+o*v];const lotR=(l,u,v,w,d,c)=>{const[x,z]=at(l,u,v);l[3]?R(x,z,d,w,c):R(x,z,w,d,c)};
 lots.forEach((l,i)=>{const s=l[3]?l[2]:i%4<2?1:-1;l[4]=s;l[5]=l[3]?52:46;lotR(l,s*9.5,(35+l[5])/2,7,l[5]-34,'#c9c3b6');lotR(l,-s*2,14,19,7,'#cfc4ae');lotR(l,-s*2,6,1.6,11,'#cfc4ae');if(i%3!==1){lotR(l,-s*2-3,9.6,11,5.6,'#ddd6c6');lotR(l,-s*2-3,9.6,9,3.8,'#3fa3bd')}});
 // paved fronts, lawns and paths
 R(180,-236,130,70,'#cfc7b5');R(-10,-214,86,46,'#cfc7b5');R(362,-214,56,46,'#cfc7b5');DR([[180,-292],[180,-276]],9);for(const x of[-10,180,362])st([[x,-200],[x,-160]],6,'#cbc3b1');st([[560,-330],[600,-120]],3.4,'#cbc3b1');for(let i=0;i<4;i++)R(500+i*24,-190,9,18,'#d8c79c');
 const rawB=k.getImageData(0,0,cv.width,cv.height).data,green=(x,z)=>{const i=(((z-Z0)*S|0)*cv.width+((x-X0)*S|0))*4;return rawB[i+1]>rawB[i]&&rawB[i+1]>rawB[i+2]+18};
 k.globalCompositeOperation='destination-in';poly(SITE,'#000');k.globalCompositeOperation='destination-out';poly(WATER,'#000');k.fillRect(RAMP[0]-RAMP[1]/2,RAMP[2],RAMP[1],RAMP[3]-RAMP[2]);k.globalCompositeOperation='source-over';
 const tx=new T.CanvasTexture(cv);tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=renderer.capabilities.getMaxAnisotropy();{const g=new T.PlaneGeometry(X1-X0,Z1-Z0);g.rotateX(-Math.PI/2);const m=new T.Mesh(g,std('#fff',{map:tx,roughness:.96,alphaTest:.5}));m.position.set((X0+X1)/2,Y,(Z0+Z1)/2);m.receiveShadow=true;K.root.add(m)}
 // banks: rock around the basin, sand at the beach, grass on the outside
 const bank=(P,inside,w,y0,mat,closed)=>{const v=[],ix=[],n=P.length;for(let i=0;i<=(closed?n:n-1);i++){const p=P[i%n],a=P[(i+n-1)%n],b=P[(i+1)%n],d=new T.Vector2(b.y-a.y,a.x-b.x).normalize();if(inP(p.x+d.x*2,p.y+d.y*2,P)!==inside)d.negate();const W=typeof w==='function'?w(p):w;v.push(p.x,Y+.02,p.y,p.x+d.x*W,y0,p.y+d.y*W);if(i&&!inP(p.x,p.y,WATER)&&!inP(a.x,a.y,WATER))ix.push(i*2-2,i*2-1,i*2,i*2,i*2-1,i*2+1)}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(ix);g.computeVertexNormals();const m=new T.Mesh(g,mat);m.receiveShadow=true;K.root.add(m)};
 const SM=[];for(let i=0;i<SITE.length;i++){const a=SITE[i],b=SITE[(i+1)%SITE.length],n=Math.ceil(a.distanceTo(b)/10);for(let j=0;j<n;j++)SM.push(a.clone().lerp(b,j/n))}
 const shown=WATER.filter(p=>inP(p.x,p.y,SITE));const rock=std('#8f897d',{roughness:1,side:2}),sand=std('#d0be92',{roughness:1,side:2}),wallM=std('#b3aa98',{roughness:1,side:2});{let run=[],kind=null;const out=[];[...WATER,WATER[0]].forEach(p=>{const t=!inP(p.x,p.y,SITE)||ramp(p.x,p.y)?null:beach(p)?'s':p.x<-300&&p.y<40?'w':'r';if(t!==kind){if(run.length>2){run.push(p);out.push([kind,run])}run=[];kind=t}if(t)run.push(p)});if(run.length>2)out.push([kind,run]);
  for(const [t,r]of out){const v=[],ix=[];r.forEach((p,i)=>{const a=r[Math.max(0,i-1)],b=r[Math.min(r.length-1,i+1)],d=new T.Vector2(b.y-a.y,a.x-b.x).normalize();if(!inP(p.x+d.x*2,p.y+d.y*2,WATER))d.negate();const w=t==='s'?22:t==='w'?3:8;v.push(p.x,Y+.02,p.y,p.x+d.x*w,-1,p.y+d.y*w);if(i)ix.push(i*2-2,i*2-1,i*2,i*2,i*2-1,i*2+1)});const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(ix);g.computeVertexNormals();const m=new T.Mesh(g,t==='s'?sand:t==='w'?wallM:rock);m.receiveShadow=true;K.root.add(m)}}
 bank(SM,false,9,-.5,std('#666b45',{roughness:1,side:2}),true);

 site('land',()=>{const s0=[];
  K.water(10,10,0,0,-Y+.08,[0,0,0,0]);{const m=K.G.children.at(-1),g=flat(WATER,0),p=g.attributes.position,u=g.attributes.uv;for(let i=0;i<p.count;i++)u.setXY(i,p.getX(i)/26,p.getZ(i)/26);m.geometry=g;m.material.normalMap.repeat.set(1,1);m.material.alphaMap=null;m.material.color.set('#2d464c')}
  cars.forEach(c=>car(...c));rigs.forEach(([x,z])=>{car(x,z-5,0);box('dark',x,.45,z+2.4,2,.14,7);box(['white','navy','rust'][rnd()*3|0],x,.7,z+2.2,2.1,.9,6);box('white',x,1.6,z+1.4,1.6,.5,2.4)});
  // ramp into the water
  {for(const q of[-1,1])box('conc',rx+q*(rw/2+.3),-5,-123,.7,5.15,54);const g=new T.BoxGeometry(rw,.4,42);g.rotateX(Math.atan2(5.2,41));g.translate(rx,-2.5,-128);add('conc',g);for(let i=0;i<=8;i++){const l=new T.BoxGeometry(.18,.05,36);l.rotateX(Math.atan2(5.2,41));l.translate(rx-rw/2+i*4.9,-2.1,-131);add('gold',l)}}
  // lodge: three floors, 84 m by 19 m, looking over the water
  const lodge=(x,z)=>{const L=84,W=19;box('stone',x,0,z,L,3.9,W,0,3);box('wood',x,3.9,z,L-.6,6.6,W-.6,0,3);gable([x,z],Math.PI/2,10.5,W,L,5.4,'dark',1.5,'wood');for(const f of[0,1,2])for(let i=0;i<20;i++){const a=x-L/2+4+i*4,y=f?3.9+(f-1)*3.3+.6:.7;if(Math.abs(a-x)<11)continue;for(const o of[-1,1]){box(rnd()<.15?'lit':'glass',a,y,z+o*(W/2-(f?.28:-.02)),2.2,f?2.1:2.4,.14);box('dark',a,y-.1,z+o*(W/2-(f?.25:-.05)),2.4,.1,.24);if(f&&o>0){box('wood',a,y-.55,z+W/2+.7,3,.14,1.7,0,2);box('dark',a,y+.45,z+W/2+1.5,3,.06,.06)}}}
   box('stone',x,0,z,20,11.5,W+7,0,3);wall(x,.6,z+W/2+3.6,16,9.8,'z',2.7,'glassL');wall(x,.6,z-W/2-3.6,10,4.4,'z',2.5);gable([x,z],0,11.5,20,W+7,6,'dark',1.4,'wood');for(const q of[-6,6])box('stone',x+q*5,8,z,2.4,10.5,2.4,0,2);board('BAY 2 LODGE',9,1.1,x,5.8,z-W/2-3.8,Math.PI,'#f6d98e');box('wood',x,.06,z+22,64,.2,17,0,2.4);for(let i=0;i<14;i++)umb(x-27+i*4.2,z+20+(i%2)*6,['navy','white','rust'][i%3],.2);crowd(50,x-30,x+30,z+15,z+29,.2)};lodge(180,-232);
  // marina building and restaurant
  const hall=(x,z,L,W,t,m)=>{box('stone',x,0,z,L,1.1,W,0,3);box(m,x,1.1,z,L-.3,5.6,W-.3,0,3);wall(x,.9,z+W/2,L-5,4.8,'z',2.6);wall(x,.9,z-W/2,L*.4,3,'z',2.5);gable([x,z],Math.PI/2,6.7,W,L,4.4,'dark',1.5,'white');box('navy',x,5.9,z+W/2+.3,L*.6,1.4,.2);board(t,L*.56,1.1,x,6.6,z+W/2+.43,0)};hall(-10,-222,52,19,'MARINA','white');hall(362,-222,30,18,'BOAT HOUSE GRILL','wood');box('wood',362,.06,-203,34,.2,16,0,2.4);for(let i=0;i<12;i++)umb(348+(i%6)*5.6,-206+(i/6|0)*6,i%2?'rust':'white',.2);crowd(30,346,378,-210,-196,.2);crowd(24,-34,14,-210,-190);for(const x of[-45,-52])flag(x,-206,11);
  // the homes: two floors, about 4,500 to 5,500 sq ft, three-car garage, dock at the back
  const WL=['white','cream','tan','white','stone','wood'],RF=['dark','roof','dark','bronze'],HB=kinds.map(()=>[]),HT=[];
  lots.forEach((l,i)=>{const e=l[3],s=l[4],B=(m,u,y,v,w,h,d,t)=>{const[x,z]=at(l,u,v);e?box(m,x,y,z,d,h,w,0,t):box(m,x,y,z,w,h,d,0,t)},Wl=(u,y,v,w,h,b,m)=>{const[x,z]=at(l,u,v);wall(x,y,z,w,h,e?'x':'z',b,m)},Gb=(u,v,y,w,d,r,m,al,f)=>gable(at(l,u,v),(e?!al:al)?Math.PI/2:0,y,al?d:w,al?w:d,r,m,.8,f);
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
   // yard
   for(const q of[-1,1])for(let j=0;j<6;j++)B('hedge',q*16.7,0,13+j*5,.8,1.1,4.8);const pt=at(l,u-s*3,13.5);if(i%3!==1){umb(pt[0],pt[1],['white','navy','rust'][i%3])}
   if(rnd()<.7){const c=at(l,s*9.5+rr(-2,2),40.5);car(c[0],c[1],e?Math.PI/2:0)}for(const[a,b]of[[-s*11,l[5]-6],[s*14,10],[-s*13.5,30],[s*3,l[5]-5]])if(rnd()<.85){const c=at(l,a,b);HT.push([c[0],-.1,c[1],rnd()*6,rr(1,1.7),rr(.9,1.2)])}if(rnd()<.6){const c=at(l,rr(-6,2),12);man(c[0],c[1])}
   // dock, sitting on the river: stairs down, 10 m walk, 9 m by 3 m boat platform, a covered lift
   for(let j=0;j<9;j++)B('wood',u,-.4-j*.34,.6-j*.42,1.6,.12,.44);B('wood',u,-3.05,-5.6,1.8,.16,5,2.4);B('wood',u,-3.05,-9,9,.16,2.6,2.4);for(const q of[-4.2,4.2])B('dark',u+q,-5,-10,.25,3.2,.25);
   const c=at(l,u,-12);HB[[0,1,2,3,4,5,6,7][rnd()*8|0]].push([c[0],-Y+.05,c[1],(e?0:Math.PI/2)+(rnd()<.5?Math.PI:0),rr(1,1.08)])});
  kinds.forEach((t,i)=>inst(t,HB[i],{roughness:.35}));
  for(const x of[-411,-389]){box('stone',x,0,-722,2,3,2,0,2);box('dark',x,3,-722,2.4,.3,2.4)}board('THE COVES',2.2,.5,-411,2,-723.1,Math.PI);for(const z of[-700,-540,-380,-220])for(let x=-900;x<-400;x+=68)lamp(x,z+5.6);
  // campers and cabins
  rv.forEach(([x,z,o])=>{if(rnd()<.8){const L=rr(7,11);box('white',x,.7,z+o*1.5,2.5,2.6,L);box(['navy','rust','green','bronze'][rnd()*4|0],x,1.5,z+o*1.5,2.54,.45,L-.4);box('dark',x,.1,z+o*1.5,2,.6,1.8);if(rnd()<.6)box(['navy','rust','green'][rnd()*3|0],x+2.4,2.9,z+o*1.5,2.4,.08,4);if(rnd()<.6)car(x,z-o*6.2,0)}box('wood',x+4.4,.7,z-o*1,1.8,.08,.8,0,2);if(rnd()<.6)man(x+4,z+rr(-2,2))});
  cab.forEach(([x,z,o])=>{box('wood',x,.4,z,7.4,2.9,9,0,2);gable([x,z],0,3.3,7.4,9,2.6,'green',.8,'wood');box('wood',x,.2,z-o*6,7.4,.2,3,0,2);wall(x,.7,z-o*4.56,3,2.2,'z',1.5);car(x+6,z-o*13,0)});
  // small light trees; many, since the river bottom is wooded
  const TL=[],add2=(x,z,s)=>TL.push([x,-.1,z,rnd()*6,s,rr(.9,1.2)]);const ok=(x,z)=>inP(x,z,SITE)&&!inP(x,z,WATER)&&!ramp(x,z,26)&&green(x,z)&&green(x+3,z)&&green(x-3,z);
  TL.push(...HT);for(let i=0,n=0;i<9000&&n<(small?420:1000);i++){const x=rr(-380,X1),z=rr(-600,560);if(!ok(x,z)||(x<-355&&z<-190))continue;const d=near(x,z);if(d<17||(z<-120&&z>-300&&x>-60&&x<420)||(z<-300&&rnd()<.55))continue;add2(x,z,z>-110?rr(1.3,2.3):rr(1,1.6));n++}
  for(const [x,z]of rv)if(rnd()<.8&&ok(x-6,z))add2(x-6,z,rr(.9,1.4));for(let z=-840;z<-310;z+=22)for(const x of[170,190])if(ok(x,z))add2(x,z,1.1);inst(crown(['#5b6f33','#6a7d3e','#4d612c'],4,.95),TL,{roughness:1});
  walk.forEach(([x,z],i)=>{if(!inP(x,z,SITE)||inP(x,z,WATER)||ramp(x,z,4))return;if(i%7===0)lamp(x,z);if(i%5===2)man(x+rr(-2,2),z+rr(-2,2));if(i%3===1)man(x+rr(-2,2),z+rr(-2,2))});
  const sandy=BE.filter((_,i)=>i%2===0);for(let i=0;i<70;i++){const p=sandy[rnd()*sandy.length|0],x=p.x+rr(8,38),z=p.y+rr(-14,14);if(inP(x,z,WATER)||!inP(x,z,SITE)||green(x,z)||near(x,z)<5)continue;const u=new T.ConeGeometry(1.5,.6,8);u.translate(x,2.4,z);add(['rust','navy','gold','white'][i%4],u);box('white',x,0,z,.06,2.3,.06);man(x+1.5,z)}
  box('stone',196,0,-600,.9,1.2,12,1.57,3);box('navy',196,1.2,-600,.6,1.9,11,1.57);board('BAY 2',8,1.2,196,2.15,-600.4,Math.PI)});
 /* docks: 10 piers of 40 slips on the north shore. In this frame x runs out into the water */
 site('docks',()=>{const L=kinds.map(()=>[]);let n=0;for(let q=0;q<10;q++){const wx=20+q*36,c=-wx;const sh=Math.max(...WATER.filter(p=>Math.abs(p.x-wx)<20&&p.y<0).map(p=>p.y)),x0=sh+12,B=20,P=7,len=B*P+2;box('wood',x0+len/2,.5,c,len,.16,3,0,2.4);box('conc',x0+len/2,.08,c,len,.42,2.8);{const g=new T.BoxGeometry(16,.14,2);g.rotateZ(-Math.atan2(Y-.6,15.6));g.translate(x0-7,(Y+.65)/2,c);add('steel',g)}
   for(let i=0;i<=B;i++){const x=x0+1+i*P;for(const o of[-1,1]){box('wood',x,.48,c+o*5.9,1,.13,8.8,0,2.4);box('conc',x,.1,c+o*5.9,.8,.38,8.6);box('dark',x,-1.5,c+o*10.4,.28,4.2,.28);if(i<B){n++;box('white',x+.9,.66,c+o*1.2,.28,1,.28);if(rnd()<.74){const t=[0,1,2,3,3,4,4,5,6,6,7,7][rnd()*12|0];L[t].push([x+P/2,.03,c+o*6.3,(o>0?0:Math.PI)+(rnd()<.25?Math.PI:0),rr(1,1.1)])}}}}
   box('wood',x0+len+1,.5,c,3,.16,14,0,2.4);box('conc',x0+len+1,.08,c,2.8,.42,13.6)}kinds.forEach((t,i)=>inst(t,L[i],{roughness:.35}));K.info={slips:n,acres:+acres.toFixed(1),sites:rv.length,cabins:cab.length,homes:78}});
 site('river',()=>{const M=l=>l.map(p=>Q(...p));mover(6,M([[640,560],[690,602],[735,597],[800,590],[900,625],[980,640],[985,600],[900,595],[800,582],[738,590],[690,607],[655,590]]),11);mover(0,M([[860,600],[960,585],[1000,615],[960,655],[890,650],[840,622]]),15);mover(3,M([[770,582],[880,612],[960,630],[930,660],[860,640],[800,598]]),4);mover(4,M([[880,640],[942,664],[942,730],[1000,760],[930,745],[942,690],[920,655]]),5)});
 return{root:K.root,groups:K.groups,info:K.info,step:K.step}}
