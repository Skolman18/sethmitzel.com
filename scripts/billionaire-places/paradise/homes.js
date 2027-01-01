import * as T from 'three';
import {crate} from '../../bay-start/quick.js';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
// neighborhood house kit: front faces +z. Each type is [siding, shingles, everything else]. Sizes follow the homes on Meridian Drive and Nina Lane.
// mt on the third mesh says what a part is made of: 0 paint, 1 glass, 2 stone, 3 metal, 4 concrete
export function homeTypes({tint}){
 const V=a=>a.map(p=>new T.Vector2(...p)),TR='#f1f0ea',WN='#6d7f8d',DK='#26292d';
 const slabs=(pts,d)=>{const g=new T.ExtrudeGeometry(new T.Shape(V(pts)),{depth:d,bevelEnabled:false});g.translate(0,0,-d/2);return g};
 const house=(blocks,o)=>{const W=[],R=[],D=[];
  const put=(L,g,c,mt=0)=>{const q=tint(g,c),n=q.attributes.position.count;if(L===D)q.setAttribute('mt',new T.BufferAttribute(new Float32Array(n).fill(mt),1));L.push(q)},
   bx=(c,x,y,z,w,h,d,mt=0,L=D)=>{const q=crate(c,x,y,z,w,h,d);if(L===D)q.setAttribute('mt',new T.BufferAttribute(new Float32Array(36).fill(mt),1));L.push(q)};
  // a gable roof over w (across the slope) and d (along the ridge): thin shingles, white fascia, rake boards, soffit and gutters
  const roof=(w,d,rise,x,y,z,ax,ov=.45)=>{const k=rise/(w/2),e=w/2+ov,yo=-ov*k,t=.09,spin=g=>{if(ax)g.rotateY(Math.PI/2);return g.translate(x,y,z)};
   put(R,spin(slabs([[-e-.06,yo+.15],[0,rise+.15+.06*k],[e+.06,yo+.15],[e+.06,yo+.15+t],[0,rise+.15+t+.06*k],[-e-.06,yo+.15+t]],d+ov*2+.08)),'#fff');put(R,spin(slabs([[-.16,rise+.2-.16*k+t],[0,rise+.27+t],[.16,rise+.2-.16*k+t]],d+ov*2+.1)),'#d8d8d8');
   put(W,spin(slabs([[-w/2,0],[0,rise],[w/2,0]],d-.02)),'#fff');
   for(const s of[-1,1]){put(D,spin(slabs(s>0?[[0,rise-.02],[e,yo-.02],[e,yo+.15],[0,rise+.15]]:[[-e,yo-.02],[0,rise-.02],[0,rise+.15],[-e,yo+.15]],d+ov*2-.06)),TR);const L=Math.hypot(e,rise-yo),a=Math.atan(k);for(const q of[-1,1])put(D,spin(new T.BoxGeometry(L,.165,.035).rotateZ(-s*a).translate(s*e/2,(rise+yo)/2+.045,q*(d/2+ov-.02))),TR);
    put(D,spin(new T.BoxGeometry(.12,.11,d+ov*2-.1).translate(s*(e+.07),yo+.03,0)),TR,3)}};
  for(const[x,z,w,d,h,rise,ax,y0=0,lean=0]of blocks){put(W,new T.BoxGeometry(w,h+(y0?0:3),d).translate(x,y0+(h-(y0?0:3))/2,z),'#fff');if(!y0)bx('#b5b1a8',x,-1,z,w+.03,1.22,d+.03,4);if(!lean)ax?roof(d,w,rise,x,y0+h,z,1):roof(w,d,rise,x,y0+h,z,0);
   for(const a of[-1,1])for(const b of[-1,1]){const X=x+a*(w/2-.045),Z=z+b*(d/2-.045);if(blocks.some(q=>q[0]!==x&&Math.abs(X-q[0])<q[2]/2-.05&&Math.abs(Z-q[1])<q[3]/2-.05&&q[4]>=h))continue;bx(TR,X,y0+.2,Z,.12,h-.2,.12)}}
  // windows: casing, sash, a centre bar and glass set back in the frame
  const win=(x,y,z,w,h,sd)=>{const P=(c,u,v,q,a,b,e,mt)=>sd?bx(c,x+(x<0?-1:1)*(q),v,z+u,e,b,a,mt):bx(c,x+u,v,z+(z<0?-1:1)*q,a,b,e,mt);P(TR,-w/2-.05,y-.03,0,.11,h+.06,.09);P(TR,w/2+.05,y-.03,0,.11,h+.06,.09);P(TR,0,y+h,0,w+.3,.14,.11);P(TR,0,y-.12,.01,w+.26,.09,.13);P(WN,0,y,-.02,w,h,.05,1);const n=w>1.9?3:w>1?2:1;for(let i=0;i<=n;i++)P(TR,-w/2+.025+(w-.05)*i/n,y,.005,i&&i<n?.07:.05,h,.05);P(TR,0,y,.005,w,.05,.05);P(TR,0,y+h-.05,.005,w,.05,.05);if(n===1)P(TR,0,y+h*.5,.005,w,.045,.05)};
  o.win.forEach(a=>win(...a));
  // garage doors: stamped panels, a track of windows on some, casing, lights
  o.gar.forEach(([x,z,w,nl])=>{const h=2.2,y=.06;bx('#eceae4',x,y,z-.05,w,h,.05);const n=Math.max(2,Math.round(w/.62));for(let r=0;r<4;r++)for(let i=0;i<n;i++){const u=x-w/2+w*(i+.5)/n;bx('#f3f2ed',u,y+.07+r*.55,z-.015,w/n-.11,.4,.03)}for(let r=1;r<4;r++)bx('#a9a79f',x,y+r*.55-.008,z-.02,w,.014,.013);for(const s of[-1,1])bx(TR,x+s*(w/2+.07),y-.04,z+.02,.15,h+.05,.1);bx(TR,x,y+h,z+.02,w+.42,.18,.12);
   if(!nl)for(const s of[-1,1]){const u=x+s*(w/2+.32);bx(DK,u,1.86,z+.05,.13,.28,.12,3);bx('#ffe9c0',u,1.9,z+.07,.08,.18,.11)}});
  o.door.forEach(([x,z,c])=>{bx(TR,x,.16,z,1.22,2.28,.09);bx(c,x,.18,z+.02,.94,2.1,.09);for(const a of[-1,1])for(const[v,h]of[[.34,.62],[1.12,.3]])bx(c,x+a*.22,v,z+.075,.3,h,.02);bx(WN,x,1.62,z+.06,.6,.44,.03,1);bx('#c9b78a',x+.38,1.08,z+.09,.06,.12,.06,3);bx('#b5b1a8',x,-.3,z+.55,1.5,.46,1.1,4);bx(DK,x+.82,1.75,z+.03,.12,.26,.12,3)});
  (o.stone||[]).forEach(([x,y,z,w,h,d])=>{bx('#fff',x,y,z,w,h,d,2);bx('#c3bdb0',x,y+h,z+.01,w+.05,.07,d+.05,4)});
  (o.post||[]).forEach(([x,z,h=2.6,st])=>{if(st){bx('#fff',x,-.3,z,.42,1.25,.42,2);bx('#c3bdb0',x,.95,z,.48,.07,.48,4)}bx(TR,x,st?1.02:0,z,.19,h-(st?1.02:0),.19);bx(TR,x,h-.16,z,.27,.16,.27);if(!st)bx(TR,x,.0,z,.27,.2,.27)});
  (o.gab||[]).forEach(([x,y,z,w,d,r])=>{roof(w,d,r,x,y,z,0,.22);bx(TR,x,y-.2,z,w,.22,d)});
  // a low roof leaning on the wall: x, z of its middle, y of its low edge, width, depth, rise
  (o.pent||[]).forEach(([x,z,y,w,d,r])=>{const g=slabs([[-d/2-.35,-r*.35/d],[d/2,r],[d/2,r+.1],[-d/2-.35,.1-r*.35/d]],w+.5).rotateY(Math.PI/2);put(R,g.clone().translate(x,y+.08,z),'#fff');put(D,g.clone().scale(.995,1,.99).translate(x,y-.02,z),TR);bx(TR,x,y-r*.35/d-.04,z+d/2+.36,w+.5,.17,.05);bx(TR,x,y-r*.35/d+.02,z+d/2+.43,w+.5,.11,.12,3)});
  (o.bx||[]).forEach(a=>bx(...a));
  // downspouts, roof vents, meter, air conditioner, dryer vent
  (o.spout||[]).forEach(([x,z,h])=>bx(TR,x,.1,z,.09,h-.1,.07,3));(o.vent||[]).forEach(([x,y,z])=>{put(D,new T.CylinderGeometry(.05,.05,.5,8).translate(x,y+.2,z),'#8c8f92',3);bx('#3a3d40',x+1.4,y+.02,z,.3,.14,.3,3)});
  // a rock bed with an edging along the front
  (o.bed||[]).forEach(([x,z,w])=>{bx('#fff',x,-.05,z,w,.13,1.3,2);bx('#8d877b',x,-.05,z+.68,w+.1,.17,.08,4);for(let i=0;i<4;i++){const q=.16+.07*Math.sin(i*7+x);put(D,new T.IcosahedronGeometry(q,1).scale(1.2,.75,1).translate(x-w/2+w*(i+.5)/4+.2*Math.sin(i*5),.12,z+.3*Math.sin(i*3+x)),'#a59c8c',4)}});
  if(o.ac){const[x,z]=o.ac;bx('#a9a9a2',x,-.05,z,.95,.12,.95,4);bx('#bdbcb4',x,.07,z,.78,.74,.78,3);for(let i=0;i<6;i++)bx('#8f8f88',x,.15+i*.1,z,.8,.03,.8,3);bx('#77797a',x+.0,1.35,z+1.6,.34,.5,.16,3)}
  return[W,R,D].map(L=>L.length?mergeGeometries(L.map(g=>{g.deleteAttribute('uv');return g})):null)};
 const porch=(x,z,w,d,st,c=1)=>({bx:[['#c6c1b5',x,-.6,z,w,.72,d,4],[TR,x,2.62,z,w+.3,.24,d+.25]],post:[[x-w/2+.2,z+d/2-.2,2.64,st],...(c?[[x+w/2-.2,z+d/2-.2,2.64,st]]:[])]});
 const types=[
  // ranch with a front garage
  house([[-1,-2,12.6,8.6,3,2.1,1],[3.6,2.4,6.2,6,2.8,1.9,0]],{win:[[-5.1,1,2.36,1.9,1.4],[-.9,1,2.36,1.1,1.4],[-4.6,1,-6.36,2.2,1.3],[-1,1,-6.36,1.2,1.3],[2.6,.9,-6.36,2.6,1.7],[-7.36,1,-2,1.4,1.3,1]],gar:[[3.6,5.46,4.9]],door:[[-2.9,2.38,'#6d2a2a']],...porch(-2.9,3.2,3.2,1.7,1),gab:[[-2.9,2.86,3.15,3.5,2,.85]],stone:[[.83,-.4,5.42,.62,1.55,.1],[6.37,-.4,5.42,.62,1.55,.1]],spout:[[-7.2,2.36,2.9],[.44,2.5,2.9],[6.75,5.3,2.7]],vent:[[-3,4.2,-3.4]],bed:[[-5.2,2.95,3.6]],ac:[-8.1,-4]}),
  // two storeys with the garage in front
  house([[-1.4,-1.8,9.6,8.4,5.7,2.3,1],[3.4,2,6.2,6.6,2.9,1.9,0]],{win:[[-4.6,1,2.46,1.6,1.5],[-4,3.8,2.46,1.7,1.4],[-1.6,3.8,2.46,1,1.4],[1.4,3.95,2.46,1.6,1.2],[-4,3.8,-6.06,1.6,1.3],[1.4,3.8,-6.06,1.6,1.3],[-1.4,.9,-6.06,3,1.8],[-6.26,3.8,-2,1.4,1.3,1]],gar:[[3.4,5.36,4.9]],door:[[-1.6,2.5,'#24406b']],...porch(-1.8,3.4,3.2,1.8,1),pent:[[-2.7,3.3,2.95,6.4,1.9,.75]],stone:[[-1.4,-.4,2.43,9.62,1.25,.1],[.6,-.4,5.33,.6,1.65,.1],[6.2,-.4,5.33,.6,1.65,.1]],spout:[[-6.1,2.5,5.6],[6.44,5.2,2.8]],vent:[[-3,7,-3.2]],bed:[[-4.75,3.05,2.4]],ac:[-7,-4]}),
  // split level
  house([[1.6,-1.8,10.6,8.8,3.9,2,1],[-3.2,2.2,6.4,6.4,4.6,2.1,0]],{win:[[4.2,1.5,2.66,2.2,1.5],[2.8,-.05,2.66,.01,.01],[-3.2,3.05,5.46,2.6,1.25],[4,1.4,-6.26,2.2,1.5],[0,1.4,-6.26,2.4,1.8],[6.96,1.5,-2,1.6,1.3,1]],gar:[[-3.2,5.46,5]],door:[[1.35,2.7,'#3b5a44']],...porch(1.7,3.4,2.6,1.6,1),gab:[[1.7,2.86,3.3,3,1.9,.8]],stone:[[-6.05,-.4,5.43,.6,1.65,.1],[-.35,-.4,5.43,.6,1.65,.1]],spout:[[6.8,2.7,3.8],[-6.45,5.3,4.4]],vent:[[3,5.3,-3.3]],bed:[[4.9,3.3,3.6]],ac:[7.8,-4.2]}),
  // two storeys, gable in front
  house([[-1,-2.2,11.4,8.2,5.6,2.2,1],[-3.6,-.2,4.8,6.6,5.6,2,0],[3.2,2,6,6.4,2.9,1.8,0]],{win:[[-3.6,.9,3.16,2.8,1.7],[-3.6,3.7,3.16,2.4,1.5],[1,3.8,1.96,1.4,1.3],[3.6,3.95,1.96,1.4,1.15],[-3.6,3.7,-6.36,1.8,1.4],[2,3.7,-6.36,1.8,1.4],[-1,.9,-6.36,3.2,1.8]],gar:[[3.2,5.26,4.8]],door:[[-.4,2,'#7d4f28']],...porch(-.4,2.7,2,1.6,0,0),pent:[[-.45,2.72,2.86,1.6,1.7,.7]],stone:[[-3.6,-.4,3.13,4.82,1.15,.1],[.5,-.4,5.23,.55,1.65,.1],[5.9,-.4,5.23,.55,1.65,.1]],spout:[[-6.02,3.1,5.4],[6.14,5.1,2.8]],vent:[[1.5,6.9,-3.6]],bed:[[-3.7,3.85,4.6]],ac:[-7.4,-4]}),
  // the four-door twin home on Meridian Drive: two gables side by side up top, a long low roof over four garage doors, a small gable over each entry
  house([[0,-2.4,14.4,8.4,5.7,2.1,1],[-1.98,-.1,3.9,5.4,5.75,1.45,0],[1.98,-.1,3.9,5.4,5.75,1.45,0],[0,2.3,14.4,2.5,2.75,0,1,0,1]],{win:[[-1.98,3.75,2.66,1.5,1.35],[1.98,3.75,2.66,1.5,1.35],[-5.5,3.75,1.86,1.6,1.35],[5.5,3.75,1.86,1.6,1.35],[-5,3.6,-6.66,1.6,1.3],[-2,.9,-6.66,2.4,1.8],[2,.9,-6.66,2.4,1.8],[5,3.6,-6.66,1.6,1.3],[-1.6,3.6,-6.66,1.1,1.1],[1.6,3.6,-6.66,1.1,1.1],[-7.26,3.6,-2.6,1.4,1.3,1],[7.26,3.6,-2.6,1.4,1.3,1],[-7.26,1,-2.6,1.2,1.2,1],[7.26,1,-2.6,1.2,1.2,1]],
   gar:[[-5.85,3.6,2.45,1],[-1.45,3.6,2.45,1],[1.45,3.6,2.45,1],[5.85,3.6,2.45,1]],door:[],pent:[[0,2.75,2.78,14.4,1.75,.92]],gab:[[-3.65,2.95,3.05,2.3,1.9,.78],[3.65,2.95,3.05,2.3,1.9,.78]],
   stone:[[-4.4,-.4,3.6,.42,1.9,.16],[-2.9,-.4,3.6,.42,1.9,.16],[2.9,-.4,3.6,.42,1.9,.16],[4.4,-.4,3.6,.42,1.9,.16],[0,-.4,3.6,.36,1.9,.16]],
   bx:[...[-3.65,3.65].flatMap(x=>[['#3a3632',x,.1,3.565,1.12,2.45,.06],['#463530',x,.14,3.6,.92,2.05,.06],[WN,x,1.45,3.62,.5,.5,.05,1],['#c6c1b5',x,-.2,4.1,1.3,.32,1,4],[DK,x-.56,1.75,3.72,.12,.26,.12,3]])],spout:[[-7.24,1.86,5.6],[7.24,1.86,5.6],[-7.28,3.58,2.7],[7.28,3.58,2.7]],vent:[[-4,6.8,-3.6],[3.4,6.8,-3.6]],ac:[-3.4,-7.4]})];
 const SID=['#c9c2b2','#9aa3a8','#7f8a92','#b8a98d','#d9d5ca','#7f8a78','#626d76','#a08e72','#565a5f','#5d6873'],ROOF=['#615c58','#53585e','#6b645c','#5c6066','#55504b'];
 return{types,SID,ROOF,house}}
