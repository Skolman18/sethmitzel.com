import * as T from 'three'
import {mark} from './carryout.js'
export const CAFE={x:1267,z:-2421,name:'Meg-A-Latte',id:'latte',W:18}
export function cafe(K,room,shell){
 const {x,z}=CAFE
 const r=room({...CAFE,ry:0,theme:'latte',H:4.2,wl:1.15,wt:3.55,floor:'floorW',wall:'#e6dfd2',lightIndex:2})
 for(const [key,c] of Object.entries({espresso:'#242325',maple:'#a97647',linen:'#ebe5d8'}))K.mats[key]=K.std(c)
 const b=(m,u,y,v,w,h,d,t)=>K.box(m,x+u,y,z+v,w,h,d,0,t)
 shell(r,b,'stone','linen',4.25)
 b('conc',0,-.22,0,19,.3,23)
 b('espresso',0,4.24,0,18.7,.29,18.6)
 b('espresso',0,3.63,9,18.3,.93,.45)
 for(const s of [-1,1]){
  for(let j=0;j<6;j++)b('maple',s*(7.96+j*.177),.06,9.07,.145,4.41,.19)
  K.planter(x+s*5,z+10.55,4.5,1.06)
 }
 b('espresso',0,3.4,9,8,2.85,.65)
 b('maple',0,6.25,9,8.24,.13,.86)
 mark(K.G,'latte',x-2.7,4.86,z+9.35,2.25)
 K.board('MEG·A·LATTE',5.15,.95,x+1.14,5,z+9.37,0,'#fff','#242325')
 K.board('S P E C I A L T Y   C O F F E E',4,.28,x+1.15,4.22,z+9.38,0,'#e2c294','#242325')
 b('espresso',0,3.01,9.83,7.9,.17,2.1)
 for(let i=-4;i<=4;i++)b('maple',i*.9,2.91,9.85,.085,.1,2)
 // West pickup window, reached from behind the shop.
 // Two framed panes slide into pockets on either side of the opening.
 for(const v of [-3.53,-.47])b('espresso',-8.89,1,v,.55,1.82,.12)
 for(const y of [1,2.69])b('espresso',-8.89,y,-2,.55,.12,3.2)
 const glass=new T.MeshStandardMaterial({color:'#91c7d6',opacity:.28,transparent:true,depthWrite:false,roughness:.13})
 const sash=new T.Group()
 sash.userData.move=1;sash.name='Coffee pickup window';sash.position.set(x-8.85,1.12,z-2)
 K.G.add(sash)
 for(const s of [-1,1]){
  const panel=new T.Group()
  const part=(m,w,h,d,v,y)=>{const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(0,y,v);panel.add(o)}
  part(glass,.025,1.52,1.42,0,.79)
  for(const v of [-.72,.72])part(K.mats.espresso,.075,1.58,.06,v,.79)
  for(const y of [.04,1.54])part(K.mats.espresso,.075,.08,1.48,0,y)
  panel.position.z=s*.75;sash.add(panel)
 }
 let travel=0
 r.slidePickup=(open,dt)=>{
  travel=Math.max(0,Math.min(1,travel+(open?1:-1)*dt*1.7))
  const offset=.75+1.51*travel*travel*(3-2*travel)
  sash.children[0].position.z=-offset;sash.children[1].position.z=offset
 }
 b('maple',-8.98,1,-2,1.45,.11,3.4)
 b('espresso',-9.79,3.24,-2,2,.16,4.4)
 K.board('PICK UP',2.5,.48,x-9.17,3.79,z-2,-Math.PI/2,'#fff','#242325')
 for(const [u,v,label] of [[15,9,'DRIVE THRU  ↑'],[-9.5,-8,'ORDER  ↓']]){
  b('espresso',u,0,v,.12,2,.12)
  K.board(label,2.55,.63,x+u,2,z+v,u>0?0:-Math.PI/2,'#fff','#242325')
 }
}
export function coffeeInterior({G,box,cyl,skin,block,man,table,sign,add}){
 const dark='#242222',brass='#c19358',cream='#fff4df',oak='#bc895e'
 const text=(t,x,y,z,w,h)=>sign(t,x,y,z,w,h,{bg:dark,col:cream,wt:700})
 box(dark,0,0,-8.47,17.3,4.1,.09)
 skin('walnut',0,0,-1.55,12,1.04,.94)
 block(0,-1.55,12,.98)
 for(let j=-42;j<=42;j++)box(oak,j*.14,.06,-1.07,.061,.95,.042)
 box(dark,0,1.04,-1.55,12.25,.1,1.12)
 box(dark,0,0,-7.77,16,1,.94)
 block(0,-7.77,16,1)
 for(const s of [-1,1]){
  for(const y of [1.5,2.13,2.76]){
   skin('oak',s*5.7,y,-8.04,4.4,.08,.63)
   for(let j=-5;j<=5;j++){
    const x=s*5.7+j*.34
    cyl([dark,brass,'#653726',cream][(j+6)%4],x,y+.08,-7.9,.088,.088,.29,12)
    cyl(brass,x,y+.37,-7.9,.042,.045,.1,10)
    box(cream,x,y+.17,-7.81,.11,.11,.012)
   }
  }
  for(const v of [1.85,5.86])for(const u of [3.4,6.89]){
   table(s*u,v,oak,true)
   cyl(cream,s*u,.77,v,.058,.04,.115,20)
   cyl('#56321b',s*u,.885,v,.051,.051,.006,20)
  }
  for(const v of [1,3.9,7.3]){
   skin('walnut',s*8.5,0,v,.17,4,.15)
   skin('oak',s*8.48,2.14,v,.19,1.42,1.43)
   box(dark,s*8.36,2.22,v,.08,1.26,1.27)
   mark(G,'latte',s*8.31,2.85,v,.92,-s*Math.PI/2)
  }
 }
 mark(G,'latte',0,2.5,-8.38,2.42)
 for(const x of [-4,-1.45,1.45,4]){
  box(dark,x,2.39,-3.75,2.45,1.41,.07)
  const lines=x===-4?['ESPRESSO','Americano    4','Latte    5']:x===-1.45?['SIGNATURE','Caramel Latte    6','Mocha    6']:x===1.45?['TEA','Spiced Chai    5','Matcha    6']:['BAKERY','Muffin    4','Scone    4']
  lines.forEach((t,i)=>text(t,x,3.46-i*.36,-3.69,2,.26))
  for(const d of [-1,1])cyl(dark,x+d,3.8,-3.75,.012,.012,.39)
 }
 for(const z of [-1.5,4.4])for(let x=-6;x<=6;x+=2.4){
  cyl(dark,x,3.05,z,.012,.012,1.15)
  cyl(brass,x,2.77,z,.08,.31,.31,24)
  add('lamp',new T.SphereGeometry(.112,14,10).translate(x,2.74,z))
 }
 for(const x of [-4.8,4.8]){
  box('#86847e',x,1.14,-1.5,1.32,.53,.65)
  box(dark,x,1.23,-1.15,1.25,.32,.06)
  for(let i=-2;i<=2;i++)cyl(cream,x+i*.21,1.67,-1.46,.075,.058,.14,14)
 }
 for(let j=0;j<3;j++){
  box(dark,2.45,1.16+j*.21,-1.5,2,.025,.82)
  for(let i=0;i<6;i++)cyl(j===1?'#9b522c':'#dda75b',1.68+i*.3,1.19+j*.21,-1.42,.11,.077,.12,12)
 }
 for(const x of [1.45,3.45])box(brass,x,1.15,-1.12,.035,.68,.035)
 box(cream,2.45,1.82,-1.49,2.08,.04,.84)
 box(dark,0,1.14,-1.6,.11,.22,.11)
 text('ORDER HERE',0,1.35,-1.52,.59,.21)
 block(-8.42,-2,.6,3.4)
 text('DRIVE THROUGH',-7.35,3.08,-3.66,2,.36)
 man(-7.98,-2.6,-Math.PI/2)
 man(0,-2.63,0);man(-4,-2.67,.4)
}
