import * as T from 'three';
import {makeKit,rnd,rr,reseed} from '../kit.js';
export const LON=-100.8160318,LAT=46.78710456;
// pixels on the marina photo (west -100.8190, north 46.79028571, .006 by .00514286 degrees over 1132x970)
export const A=(px,py)=>[(px-560)*.4047,(py-600)*.5894];
// the two basins, each with its own frame: x runs away from its bank, z runs along it
export const UP={px:-16.2,pz:14.7,rot:-.333,y:0},LO={px:-111.3,pz:73.7,rot:-.4,y:0};
export const at=(s,x,z)=>{const c=Math.cos(s.rot),n=Math.sin(s.rot);return[s.px+x*c+z*n,s.pz-x*n+z*c]};
export const LAND={x0:1.5,x1:30.5,z0:-324,z1:-5},Y=3.1;
export function build(renderer){reseed(23);
 const K=makeKit(renderer,{shore:{...UP,...LAND,y:Y},upper:UP,lower:LO,river:{y:.7}}),{box,cyl,wall,add,gable,board,site,pad,R,paver,car,man,crowd,tree,lamp,bench,umb,strand,planter,flag,inst,kinds,water,mover,small}=K;
 const slips=[];
 const pier=(z,dir,n,p,W=2.4)=>{const L=n*p+1.4,x0=dir*2.7;const cx=x0+dir*L/2;box('wood',cx,.5,z,L,.16,W,0,2.4);box('conc',cx,.08,z,L,.42,W-.2);for(let i=0;i<=n;i++){const x=x0+dir*(1+i*p);for(const o of[-1,1]){box('wood',x,.48,z+o*(W/2+4.4),1.1,.13,8.8,0,2.4);box('conc',x,.1,z+o*(W/2+4.4),.9,.38,8.6);box('dark',x,-1.5,z+o*(W/2+9),.28,4.3,.28);box('white',x,2.8,z+o*(W/2+9),.36,.22,.36);if(i<n){box('white',x+dir*.9,.66,z+o*(W/2-.25),.28,1.05,.28);box('bulb',x+dir*.9,1.71,z+o*(W/2-.25),.3,.12,.3);slips.push([x+dir*p/2,z+o*(W/2+4.9),o])}}}const tx=x0+dir*(L+1.4);box('wood',tx,.5,z,3,.16,12,0,2.4);box('conc',tx,.08,z,2.8,.42,11.6);for(const o of[-5.6,5.6])box('dark',tx+dir*1.3,-1.5,z+o,.28,4.3,.28)};
 const fill=(k=.8)=>{const L=kinds.map(()=>[]);slips.splice(0).forEach(([x,z,o])=>{K.count=(K.count||0)+1;if(rnd()<k){const i=[0,1,2,3,3,4,4,5,6,6,7,7][rnd()*12|0];L[i].push([x,.03,z,(o>0?0:Math.PI)+(rnd()<.25?Math.PI:0),rr(1,1.12)])}});kinds.forEach((q,i)=>inst(q,L[i],{roughness:.35}))};
 const gang=(x,z,len,y1,y0,axis)=>{const g=new T.BoxGeometry(axis==='x'?Math.hypot(len,y1-y0):1.6,.14,axis==='x'?1.6:Math.hypot(len,y1-y0)),h=[];const a=Math.atan2(y1-y0,len);for(const o of[-.8,.8]){const r=new T.BoxGeometry(axis==='x'?Math.hypot(len,y1-y0):.06,.06,axis==='x'?.06:Math.hypot(len,y1-y0));r.translate(axis==='x'?0:o,1,axis==='x'?o:0);h.push(r)}[g,...h].forEach(q=>{axis==='x'?q.rotateZ(-a):q.rotateX(a);q.translate(x,(y1+y0)/2,z);add('steel',q)})};

 /* boardwalk, parking and the marina building */
 site('shore',s=>{
  pad(s,k=>{R(k,s.x0,s.z0,s.x1,s.z1,'#7a8450');for(let i=0;i<3500;i++){k.fillStyle=`hsla(${66+rnd()*24} 26% ${32+rnd()*14}% / .4)`;k.beginPath();k.arc(rr(s.x0,s.x1),rr(s.z0,s.z1),rr(.2,.9),0,7);k.fill()}
   for(let z=s.z0;z<-3;z+=.3){k.fillStyle=`hsl(${27+rnd()*7} 30% ${46+rnd()*9}%)`;k.fillRect(1.5,z,5.6,.27)}
   R(k,9,-316,28,-84,'#4f5154');R(k,8.8,-316,9,-84,'#d5d1c6');R(k,28,-316,28.2,-84,'#d5d1c6');R(k,17,-86,30.5,-80,'#4f5154');R(k,17,-318,30.5,-312,'#4f5154');
   paver(k,1.5,-82,30.5,-56,30,16,62,.7);paver(k,1.5,-56,30.5,-5,34,10,68,.9);k.strokeStyle='#eceae2';k.lineWidth=.12;for(let i=0;i<=84;i++)for(const [a,b]of[[9.2,14.3],[22.9,28]]){const z=-314+i*2.7;k.beginPath();k.moveTo(a,z);k.lineTo(b,z);k.stroke()}},small?6:12);
  for(let i=0;i<84;i++)for(const [x,r]of[[11.8,1.57],[25.4,-1.57]])if(rnd()<.66)car(x,-314+(i+.5)*2.7,r);
  const L=s.z1-s.z0;box('stone',1.3,-4,(s.z0+s.z1)/2,.7,4.05,L,0,3);
  for(let i=0;i<=106;i++){const z=-323+i*2.5;box('dark',1.75,0,z,.09,1.05,.09)}for(const y of[.35,.7,1.05])box('dark',1.75,y,-190.5,.05,.05,265);
  for(let i=0;i<19;i++){const z=-318+i*13.4;lamp(6.6,z);if(i%2)bench(6.2,z+5,1.57);tree(8,z+4,rr(.75,.95));tree(29.4,z,rr(.9,1.15));tree(29.4,z+6.7,rr(.85,1.05))}
  // plaza with fire pits
  for(const [x,z]of[[7,-63],[7,-75],[15,-69]]){cyl('stone',x,0,z,1.2,1.3,.55,20);cyl('lit',x,.5,z,.8,.8,.12,16);for(let i=0;i<7;i++){const a=i*.9;box('wood',x+Math.cos(a)*2.7,.1,z+Math.sin(a)*2.7,.8,.4,.8,-a,2);box('wood',x+Math.cos(a)*3.05,.4,z+Math.sin(a)*3.05,.12,.7,.8,-a,2)}crowd(5,x-3,x+3,z-3,z+3)}
  for(const [a,b]of[[[3,-58],[22,-58]],[[3,-80],[22,-80]],[[3,-58],[3,-80]],[[22,-58],[22,-80]],[[3,-58],[22,-80]],[[22,-58],[3,-80]]])strand(new T.Vector3(a[0],6.2,a[1]),new T.Vector3(b[0],6.2,b[1]),1);for(const [x,z]of[[3,-58],[22,-58],[3,-80],[22,-80]])box('dark',x,0,z,.16,6.3,.16);
  // entry sign by the road
  box('stone',28.6,0,-66,1,1.1,11,0,3);box('navy',28.6,1.1,-66,.7,2,10);for(const q of[-1,1])board('SOUTHPORT MARINA',9.4,1.1,28.6+q*.37,2.1,-66,q*1.57,'#fff');planter(28.6,-59.4,1.6,2);planter(28.6,-72.6,1.6,2);
  // marina building: shop and offices below, restaurant above
  const x=12.5,z=-30,w=14,d=44;box('stone',x,0,z,w,.9,d,0,3);box('white',x,.9,z,w-.3,3.5,d-.3);box('conc',x,4.4,z,w+.6,.4,d+.6);box('white',x,4.8,z,w-1,3.7,d-1);
  for(let i=0;i<30;i++)for(const y of[1.2,1.8,2.4,3,3.6])if(i<1)box('conc',x,y,z,w-.24,.03,d-.24);
  wall(x-w/2-.02,.9,z,d-3,3.2,'x',2.6);wall(x-w/2+.46,4.9,z,d-3,3.5,'x',2.3,'glassL');box('lit',x-w/2+.9,5,z,.2,3,d-6);wall(x,4.9,z-d/2+.46,10,3.4,'z',2.4,'glassL');wall(x,.9,z+d/2,10,3,'z',2.4);wall(x,4.9,z+d/2-.46,10,3.4,'z',2.4);for(let i=0;i<7;i++){box('glass',x+w/2,1.6,z-18+i*6,.14,1.9,2.6);box('glass',x+w/2-.5,5.5,z-18+i*6,.14,2,2.6)}
  gable([x,z],0,8.5,w+.4,d,3.6,'dark',1.4);for(const q of[-13,0,13])gable([x-2.6,z+q],Math.PI/2,8.5,8.6,11,3.5,'dark',.8);
  for(const q of[-13,0,13]){box('glassL',x-8.22,8.7,z+q,.12,1.7,3.4);box('dark',x-8.24,9.5,z+q,.16,.1,3.4)}
  // deck over the water
  box('wood',2.6,4.55,z,6.6,.25,d+2,0,2.4);for(let i=0;i<=8;i++)box('dark',-.4,-4,z-d/2+i*d/8,.34,8.6,.34);for(const y of[5.2,5.55,5.9])box('steel',-.6,y,z,.05,.05,d+2);for(let i=0;i<=20;i++)box('steel',-.6,4.8,z-d/2-1+i*2.3,.07,1.15,.07);for(let i=0;i<9;i++)umb(2.4,z-19+i*4.7,['navy','white','rust'][i%3],4.8);crowd(26,.4,5,z-21,z+21,4.8);
  {const n=8;for(let i=0;i<n;i++)box('wood',3,i*.57,z-d/2-1.6-(n-i)*.42,2.2,.57,.42,0,2)}
  {const g=K.G;box('navy',x-9.1,8.1,z,.3,1.7,19);board('SOUTHPORT',17.6,1.5,x-9.28,8.95,z,-1.57,'#fff')}
  box('navy',x-w/2-.55,4.02,z,.1,.75,30);board('MARINA   SHIP STORE   GRILL',28,.62,x-w/2-.63,4.4,z,-1.57,'#fff');flag(24,-48,10);flag(24,-52,9);for(let i=0;i<6;i++)tree(27.5,-50+i*8,.9);for(let i=0;i<5;i++)planter(22.4,-46+i*8,1.2,3);crowd(16,20,26,-54,-8);crowd(70,2.4,6.4,-320,-58);crowd(18,2,22,-82,-56);
  // paddle boards for rent
  for(let i=0;i<9;i++)box(['gold','rust','navy','white','green'][i%5],2.6+i*.55,0,-54.6,.12,3,.75,.12)});
 /* upper basin: 11 piers of 10 slips */
 site('upper',()=>{water(45.5,344,-21.2,-164,.05,[4,0,5,5]);box('wood',-1.2,.5,-166,2.6,.16,318,0,2.4);box('conc',-1.2,.08,-166,2.4,.42,317.6);for(let i=0;i<11;i++)pier(-21.6-i*29.4,-1,5,6.9);for(const z of[-70,-150,-230,-306])gang(.6,z,14,Y,.65,'z');for(let i=0;i<32;i++)box('dark',.2,-1.5,-322+i*10,.28,4.3,.28);
  // fuel dock
  box('wood',-9,.5,-4.6,13,.16,7,0,2.4);box('conc',-9,.08,-4.6,12.8,.42,6.8);for(const x of[-14,-5])for(const z of[-7,-2.4])box('white',x,.6,z,.22,3.2,.22);box('white',-9.5,3.8,-4.7,11,.35,6.4);box('rust',-9.5,4.1,-4.7,11.1,.3,6.5);for(const x of[-11.4,-7.6]){box('rust',x,.66,-4.7,.8,1.6,.6);box('dark',x,1.4,-4.7,.82,.5,.62)}board('FUEL',3.4,.7,-9.5,4.3,-1.4,0,'#fff');fill(.82)});
 /* lower basin: 5 piers of 8 slips */
 site('lower',()=>{water(58,190,26.5,85,.05,[2,5,4,5]);box('wood',1.2,.5,79,2.6,.16,160,0,2.4);box('conc',1.2,.08,79,2.4,.42,159.6);for(let i=0;i<5;i++)pier(14+i*33,1,4,8.2);for(const z of[30,96])gang(-7,z,14.5,4.3,.65,'x');fill(.8)});
 /* the river: a dredge at the mouth and boats under way */
 site('river',()=>{const [x,z]=A(-60,1160);box('navy',x,-.5,z,30,1.9,10);box('conc',x,1.4,z,29.4,.12,9.4);for(const q of[-1,1])for(const p of[-12.5,12.5]){box('steel',x+p,-4,z+q*4.2,.7,15,.7);box('gold',x+p,1.4,z+q*4.2,1.5,2.4,1.5)}box('white',x-7.5,1.5,z,7,2.7,5.6);box('white',x-8.5,4.2,z,4,2.6,4.4);box('glass',x-8.5,5,z,4.06,1.2,4.46);box('dark',x-7.5,4.2,z+1,1,3.4,1);
  // digger
  box('dark',x+7,1.5,z,5,1,4.4);box('gold',x+6.4,2.6,z,4.6,1.7,3.4);box('glass',x+7.6,3.2,z+1.1,1.8,2,1.3);const arm=(x0,y0,x1,y1,t)=>{const l=Math.hypot(x1-x0,y1-y0),g=new T.BoxGeometry(l,t,.7);g.rotateZ(Math.atan2(y1-y0,x1-x0));g.translate((x0+x1)/2,(y0+y1)/2,z);add('gold',g)};arm(x+8,3.6,x+13.5,8.8,.9);arm(x+13.3,8.8,x+18.5,3.4,.7);box('dark',x+18.6,1.7,z,1.7,1.7,1.6);
  // sand barge beside it, and the floating pipe
  box('rust',x+4,-.4,z+11.5,26,2,8);{const g=new T.ConeGeometry(3.6,2.6,18);g.scale(3,1,1);g.translate(x+4,2.6,z+11.5);K.mats.sand=K.mats.sand||K.std('#c9b88f',{roughness:1});add('sand',g)}
  const p=new T.CatmullRomCurve3([[x-15,z],[x-34,z+6],[x-56,z-4],[x-84,z+4],[x-116,z-8]].map(q=>new T.Vector3(q[0],.45,q[1])));add('dark',new T.TubeGeometry(p,60,.34,10));for(let i=0;i<=16;i++){const q=p.getPoint(i/16),g=new T.SphereGeometry(.8,10,6);g.translate(q.x,.2,q.z);add('gold',g)}
  for(const [a,b]of[[24,-9],[24,18],[-22,-10],[-22,16]]){const g=new T.ConeGeometry(.7,1.7,10);g.translate(x+a,.8,z+b);add('rust',g)}man(x+1,z+2.5,1.5);man(x-2,z-3,1.5);
  const M=(l)=>l.map(q=>A(...q));mover(6,M([[-700,700],[-420,1000],[-330,1300],[-560,1700],[-900,1900],[-1020,1500],[-860,1000]]),13);mover(0,M([[-300,300],[-420,700],[-380,1100],[-620,1300],[-760,900],[-620,400],[-420,120]]),18);mover(4,M([[330,800],[400,860],[330,1000],[200,1110],[60,1170],[-90,1118],[-260,1090],[-420,1180],[-300,1130],[-60,1128],[90,1190],[260,1110],[350,960],[300,850]].filter((_,i)=>i!==20)),5);mover(3,M([[300,1180],[330,1500],[420,1900],[360,2050],[300,1700],[262,1300]]),4)});
 return{...K,root:K.root,groups:K.groups,step:K.step,slips:()=>K.count,level:()=>{K.groups.shore.position.y=1.2;K.groups.river.position.y=0}}}
