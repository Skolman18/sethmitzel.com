import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import * as T from 'three'
import L from './layout.json'
// Street faces +z. The unscaled end unit shares the x=11.6 party wall.
const [x0,z0,a]=L.twin[0],c=Math.cos(a),s=Math.sin(a),Y=5.1,M=.88,D=-2.04
// Leave clearance between the return deck and the next sunroom.
const X=x0-2.25*c,Z=z0+2.25*s
export const corner=[X,Z,...L.twin[0].slice(2)]
const world=(x,z)=>[X+c*(x-11.6)+s*z,Z-s*(x-11.6)+c*z]
export const visit=['Bayview Court',...world(2,27),...world(2,19)]
const hits=[]
function local(x,z){
 const dx=x-X,dz=z-Z
 return [11.6-Math.abs(c*dx-s*dz),s*dx+c*dz]
}
export function homeFloor(x,z,y){
 if(Math.abs(x-X)>36||Math.abs(z-Z)>36)return
 const [u,v]=local(x,z)
 if(u< -5.1||u>11.65||v<4||v>26)return
 if(u>5.5&&u<7.45&&v>=12.6&&v<=17){
   if(y<3.65&&v<13.4)return Y+D
   return Y+M-(v-12.6)*(M-D)/4.4
 }
 if(u>=-1.8&&v>=7.1&&v<=19.7)return Y+(y<4.5?D:M)
 if(v<7.1||u< -1.8&&v<16.7)return Y+M
 if(u>=-1.8&&u<4.3&&v>19.7&&v<23.4)return Y+M*Math.min(1,(23.4-v)/1.6)
 if(u>=4.3&&v>=19.7)return Y+.1+(Math.abs(u-6.3)<.87?(M-.1)*Math.max(0,(21.3-v)/1.6):0)
}
export function homeSolid(x,z,y=Y){
 if(Math.abs(x-X)>36||Math.abs(z-Z)>36)return
 const [u,v]=local(x,z)
 if(u< -5.3||u>11.6||v<3||v>27)return
 if(u>5.5&&u<7.45&&v>=12.6&&v<=17){
   if((v<13.3&&y<4)||(v>16.3&&y>5))return true
 }
 return hits.some(([l,r,b,t,level])=>u>l&&u<r&&v>b&&v<t&&(!level||level===(y<4.5?-1:1)))
}
export function bayview(K){
 hits.length=0
 const firstSeat=K.seats.length
 K.site('bayview',site=>{
 Object.assign(site,{px:X-11.6*c,pz:Z+11.6*s,rot:a,y:Y})
 const b=(m,x,y,z,w,h,d)=>K.box(m,x,y,z,w,h,d,0,m==='wood'?2:0)
 const soft=(m,x,y,z,w,h,d,t=0)=>K.add(m,new RoundedBoxGeometry(w,h,d,2,.062).rotateY(t).translate(x,y+h/2,z))
 const cylinder=(m,x,y,z,r,h,t=r)=>K.cyl(m,x,y,z,t,r,h,20)
 const block=(x,z,w,d,f=0)=>hits.push([x-w/2,x+w/2,z-d/2,z+d/2,f])
 for(const [m,col] of Object.entries({sage:0x859681,trim:0xfaf7ee,plaster:0xd6cbbb,rug:0xbdb4a5,oak:0xad734a,sofa:0xd4cabe,ink:0x27272b,denim:0x344574,brass:0xbf9452,granite:0x514742,sand:0xe6d8b9,fern:0x46733e,sky:0x8cb7c7,clay:0x9e503f}))K.mats[m]=K.std(col)
 // Fine, non-repeating flecks on the stone worktops.
 const cv=document.createElement('canvas');cv.width=cv.height=256
 const ctx=cv.getContext('2d')
 ctx.fillStyle='#4d443c';ctx.fillRect(0,0,256,256)
 let seed=981
 const random=()=>((seed=seed*16807%2147483647)/2147483647)
 for(let i=0;i<17500;i++){
 ctx.fillStyle=['#352d2b','#a38c72','#211e1a','#756656'][i%4]
 ctx.fillRect(random()*256,random()*256,random()*2,random()*2)
 }
 const stone=new T.CanvasTexture(cv);stone.colorSpace=T.SRGBColorSpace
 K.mats.granite=K.std(0xffffff,{map:stone,roughness:.26})
 K.mats.pane=K.std(0xa4cad8,{transparent:true,opacity:.17,depthWrite:false})
 const part=(m,x,y,z,w,h,d,f)=>{b(m,x,y,z,w,h,d);block(x,z,w,d,f)}
 // Walls with actual openings, reveals, divided glazing and interior skirting.
 function wall(side,t,l,r,f,holes=[],ext=false,h=2.76){
 const y=f===1?M:D
 const strip=(m,u,v,w,H,d=.14,off=0)=>side?b(m,t+off,y+v,u,d,H,w):b(m,u,y+v,t+off,w,H,d)
 function solid(i,j){
 if(j-i<.01)return
 const mid=(i+j)/2
 strip('plaster',mid,0,j-i,h)
 side?block(t,mid,.16,j-i,f):block(mid,t,j-i,.16,f)
 strip('trim',mid,0,j-i,.12,.19);strip('trim',mid,h-.09,j-i,.09,.2)
 if(ext){
 strip('sage',mid,0,j-i,h,.05,ext*.092)
 for(let k=.16;k<h;k+=.16)strip('sage',mid,k,j-i,.017,.025,ext*.12)
 }
 }
 for(const [u,w,base,top=2.36] of holes){
 solid(l,u-w/2);l=u+w/2
 strip('trim',u,top,w,h-top,.2)
 for(const e of [-1,1])strip('trim',u+e*w/2,0,.09,top,.235)
 if(base!=null){
 strip('plaster',u,0,w,base,.15)
 if(ext)strip('sage',u,0,w,base,.04,ext*.095)
 strip('trim',u,base-.06,w+.14,.09,.28)
 strip('pane',u,base,w,top-base,.028)
 strip('trim',u,top-.48,w,.04,.1)
 const n=Math.ceil(w/1.05)
 for(let i=1;i<n;i++)strip('trim',u+w*(i/n-.5),base,.055,top-base,.12)
 side?block(t,u,.1,w,f):block(u,t,w,.1,f)
 }
 }
 solid(l,r)
 }
 // Main level + finished lower level. Slabs leave the stairwell clear.
 for(const z of [6.42,20.38])b('conc',4.35,-.09,z,14.5,.09,1.23)
 b('conc',-2.48,-.09,13.4,1.23,.09,12.6)
 for(let j=0;j<5;j++)b('wood',6.3,.1,21.14-j*.32,1.7,.156*(j+1),.32)
 b('rug',4.9,D-.14,13.4,13.4,.14,12.6)
 for(const [x,z,w,d] of [[1.9,13.4,7.4,12.6],[9.5,13.4,4.2,12.6],[6.5,9.85,1.8,5.5],[6.5,18.35,1.8,2.7]]){
 b('trim',x,M-.16,z,w,.14,d);b('wood',x,M-.02,z,w,.02,d)
 }
 b('trim',4.9,M+2.76,13.4,13.4,.14,12.6)
 wall(0,7.1,-1.8,11.6,1,[[.13,2.98,.39],[2.55,1.67],[5.5,3.04,1.07],[9.65,2.6,.59]],-1)
 wall(1,-1.8,7.1,19.7,1,[[8.57,1.57,.45],[13.88,1.85],[17.72,1.96,.62]],-1)
 wall(1,11.6,7.1,19.7,1)
 wall(0,19.7,-1.8,11.6,1,[[-.52,1.78,.58],[2.15,1.45],[6.3,1.42]],1)
 wall(0,7.1,-1.8,11.6,-1,[[.8,3.6,1.58],[8.9,3.3,1.58]])
 wall(0,19.7,-1.8,11.6,-1);wall(1,-1.8,7.1,19.7,-1);wall(1,11.6,7.1,19.7,-1)
 // River suite, with no opening through the shared wall
 wall(1,7.63,7.1,16.9,1,[[11.64,1.43],[15.8,1.36]])
 wall(0,12.53,7.63,11.6,1,[[8.77,1.29]])
 wall(0,15.01,7.63,11.6,1,[[10.17,1.21]])
 wall(0,16.9,7.63,11.6,1,[[8.63,1.31]])
 wall(0,15.38,-1.8,3.76,1,[[2.48,1.98]])
 wall(1,3.76,15.38,19.7,1,[[18.3,1.6]])
 wall(0,15.38,3.76,5.61,1)
 wall(1,3.76,13.1,15.38,1,[[14.12,1.17]])
 wall(0,13.1,3.76,5.61,1)
 wall(1,5.61,13.1,15.38,1)
 // Lower level has a continuous family room and an open stair landing.
 wall(1,3.14,7.1,13.1,-1,[[11.98,1.68]])
 wall(0,13.1,-1.8,3.14,-1)
 wall(1,3.14,13.1,19.7,-1,[[14.73,1.58],[18.03,1.55]])
 wall(0,16.33,-1.8,3.14,-1)
 // Straight flight, rounded bottom tread and white spindle railing
 for(let i=0;i<17;i++){
 const h=(M-D)*i/17
 if(i>0)b('plaster',6.5,D,17-(i+.5)*4.4/17,1.76,h,.26)
 b('rug',6.5,D+h-.13,17-(i+.5)*4.4/17,1.8,.13,.263)
 if(i)b('trim',6.5,D+h-.18,17-i*4.4/17,1.8,.18,.035)
 }
 for(const x of [5.6,7.4]){
 block(x,14.8,.13,4.38)
 for(let j=0;j<=28;j++){
 const v=12.6+j*4.4/28
 b('trim',x,M,v,.046,.91,.046)
 b('trim',x,M-(M-D)*j/28,v,.042,.94,.042)
 }
 b('trim',x,D,17,.115,1.07,.115)
 b('trim',x,M+.91,14.8,.1,.07,4.5)
 for(const z of [12.6,17])b('trim',x,M,z,.13,1.05,.13)
 K.add('trim',new T.BoxGeometry(.08,.08,5.27).rotateX(Math.atan2(M-D,4.4)).translate(x,.29,14.8))
 }
 block(6.5,17,1.8,.09,1)
 for(let i=0;i<=10;i++)b('trim',5.6+i*.18,M,17,.05,.91,.05)
 b('trim',6.5,M+.91,17,1.93,.07,.1)
 // Track lighting recessed into the lower ceiling
 for(const x of [4.3,8.3,10.9])for(const z of [8.7,12.2,16.9,18.4]){
 cylinder('trim',x,M-.181,z,.122,.02)
 cylinder('bulb',x,M-.19,z,.085,.01)
 }
 // Family room built-ins beside the landing and a reading corner
 b('wood',4.05,D,14.82,.53,1.97,1.39)
 for(let j=0;j<5;j++){
 b('oak',4.34,D+.37*j,14.82,.16,.05,1.39)
 for(let i=0;i<10;i++)b(['denim','sand','clay','sage'][(i+3*j)%4],4.36,D+.37*j+.05,14.25+i*.121,.19,.23+(i%3)*.028,.102)
 }
 block(4.14,14.82,.72,1.4,-1)
 for(const z of [12.6,14.8,17]){
 b('trim',5.58,D,z,.12,2.77,.12)
 }
 // Garage, twin overhead panel doors, porch and side steps
 const roof=(x,z,y,w,d,r,rot=0)=>{
 K.gable([x,z],rot,y,w,d,r,'slate',.32,'sage')
 for(const e of [-1,1])for(const side of [-1,1]){
 const g=new T.BoxGeometry(Math.hypot(w/2+.32,r*(1+.64/w))+.1,.16,.1)
 g.rotateZ(-side*Math.atan2(r,w/2)).translate(side*(w/4+.16),r/2-.32*r/w,e*(d/2+.34)).rotateY(rot).translate(x,y,z)
 K.add('trim',g)
 }}
 roof(4.9,13.4,3.75,12.6,13.4,3.05,Math.PI/2)
 roof(2.32,9.42,3.85,8.72,4.71,2.54)
 for(const x of [-1.72,3.46,7.53,11.51])b('trim',x,M,6.94,.14,2.87,.19)
 b('trim',4.9,3.58,6.92,13.43,.15,.2)
 for(let i=0;i<13;i++)b('sage',2.32,3.94+i*.16,7.35,8.12-.54*i,.025,.06)
 roof(7.95,23,3.48,7.3,5.8,2.5)
 b('conc',7.95,0,22.8,7.3,.1,6.2)
 for(const x of [4.3,11.6])part('sage',x,0,22.8,.17,3.48,6.2)
 part('sage',7.95,0,25.9,7.4,3.48,.16)
 for(const x of [6.22,9.68]){
 for(const side of [-1,1]){
 const z=25.9+side*.12
 b('trim',x,.06,z,3.07,2.5,.1)
 for(let i=0;i<5;i++)for(let j=0;j<4;j++)b('white',x+(j-1.5)*.71,.18+i*.46,z+.065*side,.65,.37,.045)
 }
 for(const e of [-1,1])b('steel',x+1.45*e,2.61,23.45,.055,.06,4.8)
 b('ink',x,2.72,21.77,.38,.22,.62)
 b('trim',x+.5,2.71,26.06,.21,.26,.19)
 }
 for(const x of [4.38,7.95,11.52])b('trim',x,0,26.02,.14,2.64,.14)
 for(let j=0;j<4;j++)b('sage',7.95,2.71+j*.16,26.004,7.24,.022,.06)
 b('trim',7.95,4.1,26.01,.62,.9,.12)
 for(let i=0;i<7;i++)b('sage',7.95,4.19+i*.11,26.09,.46,.035,.06)
 b('trim',7.95,3.4,25.98,7.7,.14,.22)
 for(const x of [-.3,.32,3.73])for(let j=0;j<4;j++)ballBush(x+.12*Math.sin(j*2),21.95+j*.26,j)
 function ballBush(x,z,j){
 K.add('fern',new T.SphereGeometry(1,9,6).scale(.43,.4,.43).translate(x,.31,z))
 for(let i=0;i<4;i++)K.add(j%2?'sand':'trim',new T.SphereGeometry(.055,6,4).translate(x+.23*Math.sin(i*1.57),.67,z+.23*Math.cos(i*1.57)))
 }
 for(const x of [.14,4.1]){
 b('trim',x,M+.86,20.86,.09,.09,1.65)
 for(let j=0;j<11;j++)b('trim',x,M,19.99+j*.15,.04,.87,.04)
 }
 b('trim',1.24,.68,20.8,6.12,.2,2.2)
 b('trim',1.24,3.46,20.8,6.45,.24,2.6);roof(4.15,20.83,3.71,8.34,2.26,2.53)
 for(const x of [.14,4.1]){part('trim',x,.88,21.65,.18,2.6,.18);b('trim',x,.87,21.65,.29,.34,.29)}
 for(let j=0;j<5;j++)b('trim',2.15,0,23.24-.32*j,2.45,(j+1)*M/5,.325)
 b('conc',2.15,-.04,27.89,2.55,.052,9.24)
 for(const x of [1.04,3.27]){
 cylinder('trim',x,M,20.18,.19,.42,.27)
 for(let i=0;i<12;i++)K.add('fern',new T.SphereGeometry(1,7,5).scale(.095,.28,.085).rotateZ(.7).translate(-.14,.14,0).rotateY(i*.524).translate(x,1.3,20.18))
 }
 // Open paneled front door and sidelight
 b('trim',1.47,M,19.12,.08,2.29,1.15)
 b('pane',1.47,2,19.12,.09,.94,.91)
 b('brass',1.54,1.83,18.7,.13,.065,.08)
 b('pane',2.77,M,19.7,.24,2.28,.05)
 b('trim',2.62,M,19.7,.06,2.32,.12)
 // River porch and screened sunroom
 const deck=(x,z,w,d)=>{
 b('trim',x,M-.2,z,w,.19,d)
 const n=Math.ceil(d/.15)
 for(let i=0;i<n;i++)b('rug',x,M-.01,z-d/2+d*(i+.5)/n,w,.02,d/n-.007)
 }
 deck(3.25,5.55,16.7,3.1);deck(-3.45,11.9,3.3,9.6)
 function rail(x,z,w,d){
 part('trim',x,M+.94,z,w,.095,d)
 b('trim',x,M+.1,z,w,.08,d)
 const n=Math.ceil(Math.max(w,d)/.135)
 for(let i=0;i<=n;i++){
 const u=x+(w>.15?w:0)*(i/n-.5),v=z+(d>.15?d:0)*(i/n-.5),post=i%16===0||i===n
 b('trim',u,post?-.14:M,v,post?.135:.04,post?2.13:.94,post?.135:.04)
 if(post)b('trim',u,1.99,v,.18,.05,.18)
 }}
 rail(-.78,4.06,8.5,.1);rail(-5.03,10.38,.1,12.64);rail(-3.45,16.63,3.2,.1)
 rail(9.55,4.06,3.98,.1);rail(11.54,5.55,.1,3)
 // Side opening leads to living room. The kitchen window has a separate sill.
 wall(0,4.08,3.48,7.56,1,[[5.52,3.82,.2]],-1,2.54)
 wall(1,3.48,4.08,7.1,1,[[4.83,1.1,.23],[6.24,1.43]],-1,2.54)
 wall(1,7.56,4.08,7.1,1,[[5.6,2.76,.22]],1,2.54)
 roof(5.52,5.39,3.42,4.08,2.58,1.42)
 b('trim',5.52,3.35,5.62,4.13,.1,3.14)
 // Glazed corner links the living room to the side door without going outside.
 wall(0,5.48,1.61,3.48,1,[[2.55,1.57,.24]],-1,2.48)
 wall(1,1.61,5.48,7.1,1,[[6.27,1.34,.24]],-1,2.48)
 b('trim',2.53,3.35,6.29,1.98,.12,1.71)
 b('dark',2.53,3.47,6.29,2.07,.08,1.78)
 b('wood',2.55,M+.01,6.29,1.82,.024,1.59)
 b('trim',3.45,M,6.86,.13,2.32,.16)
 b('brass',3.36,M+1.03,6.84,.13,.23,.04)


 part('sage',-2.05,0,10.64,.74,6.13,1.48)
 b('trim',-2.05,6.06,10.64,.92,.17,1.63)
 for(const z of [12.94,14.82])b('trim',-1.89,M,z,.22,2.31,.075)
 b('ink',-2.73,M,12.05,.67,.87,1.19)
 b('steel',-2.73,M+.87,12.05,.78,.31,1.24)
 // Furniture is built from shared materials and batched by the site kit.
 const ball=(m,x,y,z,w,h,d)=>K.add(m,new T.SphereGeometry(1,12,8).scale(w,h,d).translate(x,y,z))
 function table(x,y,z,r,chairs){
 cylinder('ink',x,y,z,.1,.75);cylinder('wood',x,y+.75,z,r,.07)
 block(x,z,r*1.58,r*1.58,y<0?-1:1)
 for(let i=0;i<chairs;i++){
 const t=i*2*Math.PI/chairs,dx=Math.sin(t),dz=Math.cos(t),u=x+(r+.28)*dx,v=z+(r+.28)*dz
 K.box('bronze',u,y+.44,v,.45,.08,.44,t)
 K.box('bronze',u+.2*dx,y+.5,v+.2*dz,.45,.48,.055,t)
 for(const e of [-1,1])for(const j of [-1,1])b('ink',u+.17*(e*dz+j*dx),y,v+.17*(j*dz-e*dx),.038,.45,.038)
 const [wx,wz]=world(u,v)
 K.seats.push({x:wx,z:wz,y:Y+y,h:.52,yaw:a+t,kind:'chair'})
 }}
 table(-3.22,M,5.88,.79,5);table(5.44,M,5.31,.55,4)
 function bed(x,y,z,m){
 part('wood',x,y,z,2.1,.32,2.22,y<0?-1:1)
 b('trim',x,y+.32,z,2.04,.27,2.2);b(m,x,y+.59,z+.24,2.08,.1,1.76)
 b(y<0?'wood':'trim',x,y,z-1.09,2.18,1.2,.1)
 for(const e of [-1,1]){
 ball('trim',x+.48*e,y+.75,z-.76,.45,.17,.29)
 b('wood',x+1.44*e,y,z-.83,.52,.59,.47)
 cylinder('brass',x+1.44*e,y+.59,z-.83,.04,.39)
 cylinder('sand',x+1.44*e,y+.91,z-.83,.21,.28,.14)
 }}
 bed(.4,D,9.34,'denim')
 // Headboard against the party wall, clear of river glazing
 part('trim',10.27,M,9.67,2.25,.27,2.04,1)
 soft('trim',10.27,M+.27,9.67,2.2,.38,2.07)
 soft('trim',9.85,M+.64,9.67,1.55,.1,2.08)
 b('trim',11.43,M,9.67,.14,1.38,2.18)
 b('trim',11.43,M+1.37,9.67,.21,.08,2.31)
 for(const e of [-1,1]){
 soft('trim',11.02,M+.65,9.67+.47*e,.47,.38,.87)
 b('trim',11.08,M,9.67+1.4*e,.63,.62,.58)
 cylinder('brass',11.08,M+.62,9.67+1.4*e,.05,.46)
 cylinder('sand',11.08,M+.98,9.67+1.4*e,.22,.3,.13)
 }
 for(let j=0;j<12;j++)b(j%2?'trim':'clay',10.68,M+.69,9.12+j*.1,.19,.29,.1)
 b('wood',11.47,M+1.72,9.67,.055,.61,1.83)
 for(let j=0;j<4;j++)b(['denim','sage','sand','sky'][j],11.43,M+1.76+j*.13,9.67,.041,.13,1.72)
 sofa(8.32,M,7.88,1,'clay',Math.PI)
 b('rug',9.62,M+.003,9.8,3.83,.015,5.12)
 function sofa(x,y,z,n,m,ang){
 const dx=Math.cos(ang),dz=-Math.sin(ang)
 const box=(u,h,v,w,H,d,col=m)=>soft(col,x+dx*u-dz*v,y+h,z+dz*u+dx*v,w,H,d,ang)
 block(x,z,Math.abs(dx)*n*.76+Math.abs(dz)*.94,Math.abs(dz)*n*.76+Math.abs(dx)*.94,y<0?-1:1)
 box(0,.08,0,n*.76,.28,.91)
 for(let i=0;i<n;i++){
 const u=(i-(n-1)/2)*.76
 box(u,.36,0,.741,.16,.91)
 box(u,.51,.34,.745,.46,.23)
 box(u,.53,.21,.68,.37,.09,m==='ink'?'granite':'sand')
 }
 for(const j of [-1,1])box(j*n*.38,.31,0,.14,.41,.91)
 }
 sofa(.42,M,10.74,3,'sofa',0)
 sofa(-.78,M,8.17,1,'granite',-Math.PI/2)
 sofa(6.92,M,5.55,2,'ink',Math.PI/2)
 sofa(9.78,D,10.36,3,'ink',Math.PI/2)
 sofa(8.38,D,15.1,3,'denim',-Math.PI/2)
 sofa(5.59,D,8.95,1,'sand',Math.PI)
 for(const x of [5.58,9.7]){
 b('wood',x,D,7.91,.6,.53,.54)
 cylinder('brass',x,D+.53,7.91,.04,.69)
 cylinder('sand',x,D+1.13,7.91,.22,.28,.14)
 }
 b('wood',8.1,D,7.44,2.26,.51,.51)
 b('ink',8.1,D+.64,7.4,2.11,1.17,.1)
 b('glass',8.1,D+.68,7.46,2.03,1.09,.02)
 b('ink',8.1,D+.51,7.4,.49,.14,.12)

 sofa(-.25,M,5.93,2,'oak',Math.PI)
 for(const [x,y,z] of [[-1.68,M,10.61],[3.27,D,9.55]]){
 b('trim',x,y,z,.37,1.21,1.97);b('ink',x+.2,y+.11,z,.09,.94,1.44)
 b('trim',x,y+1.21,z,.55,.12,2.19)
 for(let i=0;i<7;i++)ball('clay',x+.26,y+.22,z+(i-3)*.16,.03,.12+i%3*.04,.08)
 for(const [m,r,o] of [['ink',.61,.12],['sky',.52,.15]])K.add(m,new T.CylinderGeometry(r,r,.04,40).rotateZ(Math.PI/2).translate(x+o,y+2,z))
 const u=y===M?.58:7.5
 b('sand',u,y+.009,9.44,3.39,.018,2.62)
 b('wood',u,y+.32,9.44,1.35,.11,.74)
 for(const j of [-1,1])for(const k of [-1,1])b('bronze',u+j*.58,y,9.44+k*.28,.06,.33,.06)
 for(let i=0;i<4;i++)b(i%2?'sand':'denim',u,y+.43+i*.035,9.56,.32,.034,.47)
 }
 // Raised granite bar running perpendicular to the sunroom pass-through
 function counter(x,y,z,w,m='trim'){
 part(m,x,y,z,w,.87,.61,y<0?-1:1);b('granite',x,y+.87,z,w+.05,.053,.68)
 const n=Math.ceil(w/.58)
 for(let i=0;i<n;i++){
 const u=x-w/2+w*(i+.5)/n
 for(const e of [-1,1]){
 b(m,u,y+.09,z+e*.315,w/n-.035,.72,.036)
 b('brass',u,y+.7,z+e*.35,.12,.03,.04)
 }}}
 b('sand',5.56,M+.003,9.17,3.93,.014,4.04)
 // Oak flooring, pleated curtains and turned reading lamps
 for(const x of [-1.27,1.47])for(let i=0;i<6;i++)cylinder('ink',x+i*.044,M+.06,7.28+.028*(i%2),.046,2.54)
 for(const x of [-.99,1.65]){
 b('trim',x,M,10.93,.61,.65,.6)
 cylinder('brass',x,M+.65,10.93,.065,.62)
 cylinder('sand',x,M+1.15,10.93,.235,.36,.17)
 }
 b('trim',.37,M,11.39,2.12,.16,.36)
 b('trim',.37,M+.75,11.39,2.12,.09,.36)
 for(const x of [-.64,.37,1.38])b('trim',x,M,11.39,.07,.8,.36)
 for(let i=0;i<5;i++)b(i%2?'denim':'clay',.9,M+.16+i*.049,11.39,.42,.047,.27)
 cylinder('sand',.2,M+.84,11.39,.17,.23,.1)
 for(let i=0;i<9;i++)ball(i%2?'clay':'fern',.21+.1*Math.sin(i*3),M+1.1+i*.025,11.39+.085*Math.cos(i),.089,.09,.085)
 b('granite',5.53,M+1.05,7.15,3.15,.068,.62)
 for(let j=0;j<3;j++){
 const u=4.66+j*.88
 b('trim',u,M+.67,7.74,.43,.082,.42)
 for(const e of [-1,1])for(const k of [-1,1])b('ink',u+e*.17,M,7.74+k*.17,.05,.67,.05)
 }
 part('trim',4.14,M,9.08,.66,.93,3.13,1)
 b('granite',4.14,M+.93,9.08,.76,.066,3.16)
 b('granite',3.76,M+1.12,9.08,.65,.074,3.28)
 b('trim',3.88,M+.96,9.08,.14,.18,3.1)
 b('steel',4.16,M+1,9.47,.47,.02,.75)
 cylinder('steel',4,M+1,9.47,.028,.36)
 b('steel',4.1,M+1.31,9.47,.23,.046,.05)
 for(const z of [8.45,9.91]){
 cylinder('ink',3.76,M+1.89,z,.014,.87)
 cylinder('sand',3.76,M+1.76,z,.19,.15,.073)
 b('trim',3.15,M+.72,z,.43,.09,.44)
 b('trim',2.95,M+.78,z,.085,.47,.44)
 for(const e of [-1,1])for(const j of [-1,1])b('ink',3.15+e*.17,M,z+j*.17,.046,.72,.046)
 }
 for(const z of [7.89,8.54,9.19,9.84]){
 part('trim',7.18,M,z,.68,.91,.64,1)
 b('granite',7.16,M+.91,z,.77,.055,.65)
 b('trim',7.27,M+1.49,z,.54,1.21,.64)
 for(const h of [.09,1.54]){
 b('white',h<1?6.82:6.98,M+h,z,.042,h<1?.74:1.1,.61)
 b('brass',h<1?6.78:6.94,M+h+.12,z+.18,.053,.14,.033)
 }}
 b('steel',6.77,M+.08,9.07,.116,.82,.89)
 b('ink',6.69,M+.22,9.07,.042,.49,.7)
 b('steel',6.62,M+.72,9.07,.055,.048,.74)
 b('ink',7.06,M+.97,9.07,.68,.034,.89)
 for(let j=0;j<4;j++)cylinder('steel',6.92+.28*(j%2),M+1,8.87+.38*(j>>1),.117,.014)
 b('ink',6.87,M+1.53,9.07,.24,.48,.93);b('glass',6.74,M+1.6,9,.03,.33,.65)
 part('steel',7.06,M,10.68,.92,2.09,1.06,1)
 for(const z of [10.6,10.76])b('ink',6.56,M+.86,z,.045,.98,.041)
 for(const x of [9.83,10.68]){
 part('trim',x,M,17.42,.8,.96,.8,1)
 b('steel',x,M+.97,17.42,.7,.04,.67);b('trim',x,M+1.55,17.25,.81,.91,.53)
 }
 // Library, baths and blue-floored storage room
 for(let j=0;j<7;j++){
 b('trim',-.09,M+j*.37,15.61,3.34,.047,.42)
 for(let i=0;i<30;i++)if((i+j)%13<10)b(['oak','denim','sage','clay','sand'][(i*7+j)%5],-1.59+i*.104,M+j*.37+.047,15.64,.092,.21+.035*(i%4),.25)
 }
 b('rug',2.1,M+.012,16.94,3.82,.02,2.11)
 for(const e of [-1,1]){
 b('trim',2.15+e*.78,M,19.86,.14,2.43,.15)
 b('trim',2.15+e*.68,M,18.01,.13,2.74,.16)
 }
 b('trim',2.15,M+2.35,18.01,1.5,.4,.16)
 b('trim',2.15,M+2.32,19.84,1.7,.14,.16)
 b('sand',2.15,M+.01,18.89,1.46,.024,1.29)
 for(let i=0;i<6;i++)b('oak',2.15,M+.035,18.39+i*.2,1.44,.01,.032)
 b('wood',.61,M+.7,17.3,.8,.08,1.8)
 for(const z of [16.5,18.1])b('wood',.61,M,z,.72,.71,.08)
 for(const [x,y,z] of [[9.2,M,14.61],[4.69,M,14.97],[.71,D,13.53]]){
 counter(x,y,z,1.42,'wood')
 ball('trim',x,y+.94,z,.34,.06,.21)
 const t=y===D?1:-1
 b('sky',x,y+1.1,z-t*.28,1.25,1.07,.05)
 cylinder('steel',x,y+.96,z,.034,.15)
 ball('trim',x+.42,y+.3,z+t*1.15,.23,.2,.34)
 b('trim',x+.42,y,z+t*1.44,.43,.77,.17)
 }
 for(const [x,y,z] of [[10.98,M,13.75],[-1.1,D,14.63]]){
 b('trim',x,y,z,.87,.34,1.84);b('pane',x+.44,y+.34,z,.04,1.71,1.63)
 }
 b('denim',.69,D+.01,18,4.71,.02,3.19)
 for(let i=0;i<10;i++)b('wood',-1.46+i*.48,D+2.43,18,.065,.15,3.25)
 for(let i=0;i<4;i++){
 b('wood',.5,D+i*.5,19.28,3.9,.07,.56)
 for(let j=0;j<6;j++)b(j%2?'sage':'granite',-.92+j*.55,D+.07+i*.5,19.27,.48,.32,.42)
 }
 for(let i=0;i<7;i++)b(['clay','ink','denim','sand','sage'][i%5],11.23,M+.84+(i%3)*.08,15.24+i*.18,.37,.96,.105)
 // Framed landscapes, console and striped accent textiles
 for(const [x,y,z] of [[3.43,M,15.45],[4.78,D,19.58]]){
 const e=z===19.58?-1:1
 b('bronze',x,y+1.29,z,1.14,.85,.06)
 b('trim',x,y+1.34,z+e*.04,1.04,.75,.04)
 for(let j=0;j<4;j++)b(['denim','sage','sand','sky'][j],x,y+1.43+j*.145,z+e*.068,.88,.146,.02)
 }
 b('wood',8.82,D,19.32,2.14,.67,.5)
 b('ink',8.82,D+.68,19.36,1.73,1,.08)
 b('glass',8.82,D+.72,19.3,1.65,.92,.03)
 for(const y of [M,D])for(const x of [1,9.6])for(const z of [9.6,15.4]){
 cylinder('bulb',x,y+2.7,z,.115,.04)
 if(z<10&&!(y===M&&x>6)){
 cylinder('trim',x,y+2.43,z,.13,.29)
 for(let i=0;i<5;i++)K.add('trim',new T.BoxGeometry(.15,.035,.52).translate(0,0,.35).rotateY(i*1.257).translate(x,y+2.49,z))
 }}
 })
 // Reflect the whole modeled half across its party wall, sharing buffers.
 const twin=K.groups.bayview.clone()
 twin.position.set(X+11.6*c,Y,Z-11.6*s)
 twin.scale.x=-1
 twin.userData.keep=1
 K.root.add(twin)
 for(const seat of K.seats.slice(firstSeat)){
 const [u,v]=local(seat.x,seat.z),[x,z]=world(23.2-u,v)
 K.seats.push({...seat,x,z,yaw:2*a-seat.yaw})
 }
}

// Keep the chase camera on the same side of the stair slab as the player.
export function homeCamera(x,z,y,feet){
 if(Math.abs(x-X)>36||Math.abs(z-Z)>36)return
 const [u,v]=local(x,z)
 if(u< -5.3||v<3||v>27)return
 const flight=u>5.71&&u<7.29&&v>12.55&&v<17
 if(flight){
  const h=Y+M-(v-12.6)*(M-D)/4.4
  return y>h+.24&&y<Y+M+2.58
 }
 if(v>7&&v<19.85&&u> -1.93){
  if(feet<Y+M-.16&&y>Y+M-.35)return false
  if(y>Y+M+2.54)return false
 }
 return !homeSolid(x,z,feet)
}
