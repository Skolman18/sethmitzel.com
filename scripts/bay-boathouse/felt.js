import * as T from 'three';
import {denLight} from './denlight.js';
// What is printed on the blackjack table. In the table's own frame: x along the waterfront, z toward the players, 0,0 its middle.
// cards a little larger than life, so they read from the stool. Metres
export const CARD={w:.0635*1.75,h:.0889*1.75};
export const SPOT={cards:[.42,.52],bet:[.165,.3],dealer:-.1};
const X0=-1.2,Z0=-.55,WIDE=2.4,DEEP=1.4,PX=1280;
export const feltMaterial=()=>{
 const c=document.createElement('canvas');c.width=WIDE*PX;c.height=DEEP*PX;const x=c.getContext('2d'),gold='#e3c47c',cream='#f1e6c8';let n=11;const rnd=()=>(n=n*16807%2147483647)/2147483647;
 x.fillStyle='#0a4a34';x.fillRect(0,0,c.width,c.height);
 // short wool fibers: too fine to see from the stool, enough to keep it from looking like plastic
 for(let i=0;i<90000;i++){x.fillStyle=rnd()<.5?'rgba(0,18,10,.16)':'rgba(150,215,180,.05)';x.fillRect(rnd()*c.width,rnd()*c.height,1+rnd()*5,1+rnd()*2)}
 x.setTransform(PX,0,0,PX,-X0*PX,-Z0*PX);x.lineCap='round';
 const arc=(R,w,col,a=.98)=>{x.strokeStyle=col;x.lineWidth=w;x.beginPath();x.arc(0,-.62,R,Math.PI/2-a,Math.PI/2+a);x.stroke()};
 arc(.712,.0035,gold,.74);arc(.636,.0035,gold,.80);
 // lettering that follows the curve, upright for the players
 const curve=(t,R,size,col,gap=0)=>{x.save();x.fillStyle=col;x.textAlign='center';x.textBaseline='middle';const k=.001;x.font='700 '+size/k+'px Georgia,serif';const W=[...t].map(q=>x.measureText(q).width*k+gap),L=W.reduce((a,b)=>a+b,0);let s=-L/2;[...t].forEach((q,i)=>{const a=(s+W[i]/2)/R;s+=W[i];x.save();x.translate(Math.sin(a)*R,-.62+Math.cos(a)*R);x.rotate(-a);x.scale(k,k);x.fillText(q,0,0);x.restore()});x.restore()};
 curve('BLACKJACK PAYS 3 TO 2',.674,.038,gold,.006);
 // the dealer's two card places
 x.strokeStyle='rgba(241,230,200,.5)';x.lineWidth=.0025;for(const s of[-1,1]){x.beginPath();x.roundRect(s*CARD.w*.54-CARD.w*.52,SPOT.dealer-CARD.h*.52,CARD.w*1.04,CARD.h*1.04,.008);x.stroke()}
 for(const t of[0,-.78,.78,-1.3,1.3]){const R=t?SPOT.bet[1]+(Math.abs(t)>1?.2:0):SPOT.bet[0],u=Math.sin(t)*R*(Math.abs(t)>1?1.25:1),v=Math.cos(t)*R;x.strokeStyle=cream;x.lineWidth=.0045;x.beginPath();x.arc(u,v,.062,0,7);x.stroke();x.lineWidth=.0016;x.beginPath();x.arc(u,v,.054,0,7);x.stroke()}
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=16;
 return denLight(new T.MeshStandardMaterial({map,roughness:.95}))};
// a printed cloth cut to the outline of the table model's own, lying just on top of it
export const printFelt=mesh=>{const p=mesh.geometry.attributes.position;let y=-9;for(let i=0;i<p.count;i++)y=Math.max(y,p.getY(i));
 const rim=new Map();for(let i=0;i<p.count;i++)if(p.getY(i)>y-.0006)rim.set(p.getX(i).toFixed(3)+p.getZ(i).toFixed(3),[p.getX(i),p.getZ(i)]);
 const P=[...rim.values()].sort((a,b)=>Math.atan2(a[1]-.1,a[0])-Math.atan2(b[1]-.1,b[0])),s=new T.Shape(P.map(([a,b])=>new T.Vector2(a,-b))),g=new T.ShapeGeometry(s).rotateX(-Math.PI/2).translate(0,y+.0006,0),q=g.attributes.position,uv=g.attributes.uv;
 for(let i=0;i<q.count;i++)uv.setXY(i,(q.getX(i)-X0)/WIDE,1-(q.getZ(i)-Z0)/DEEP);
 const m=new T.Mesh(g,feltMaterial());m.receiveShadow=true;mesh.parent.add(m);return m};
