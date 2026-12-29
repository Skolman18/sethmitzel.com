import * as T from 'three'
import L from './layout.json'
// Street faces +z. The unscaled end unit shares the x=11.6 party wall.
const [X,Z,a]=L.twin[0],c=Math.cos(a),s=Math.sin(a),Y=5.1,M=.88,D=-2.04
const world=(x,z)=>[X+c*(x-11.6)+s*z,Z-s*(x-11.6)+c*z]
export const visit=['Bayview Court',...world(2,27),...world(2,19)]
const hits=[]
function local(x,z){
 const dx=x-X,dz=z-Z
 return [11.6+c*dx-s*dz,s*dx+c*dz]
}
export function homeFloor(x,z,y){
 if(Math.abs(x-X)>36||Math.abs(z-Z)>36)return
 const [u,v]=local(x,z)
 if(u< -2.4||u>11.65||v<4||v>26)return
 if(u>5.65&&u<7.35&&v>=12.6&&v<=17)return Y+M-(v-12.6)*(M-D)/4.4
 if(u>=0&&v>=7.1&&v<=19.7)return Y+(y<4.5?D:M)
 if(v<7.1||u<0&&v<12)return Y+M
 if(u>=0&&u<4.3&&v>19.7&&v<23.4)return Y+M*Math.min(1,(23.4-v)/1.6)
 if(u>=4.3&&v>=19.7)return Y+.1+(Math.abs(u-8.4)<.87?(M-.1)*Math.max(0,(21.3-v)/1.6):0)
}
export function homeSolid(x,z,y=Y){
 if(Math.abs(x-X)>36||Math.abs(z-Z)>36)return
 const [u,v]=local(x,z)
 if(u< -3||u>11.6||v<3||v>27)return
 if(u>5.65&&u<7.35&&v>=12.6&&v<=17){
   if((v<13.3&&y<4)||(v>16.3&&y>5))return true
 }
 return hits.some(([l,r,b,t,level])=>u>l&&u<r&&v>b&&v<t&&(!level||level===(y<4.5?-1:1)))
}
export function bayview(K){
 hits.length=0
 K.site('bayview',site=>{
 Object.assign(site,{px:X-11.6*c,pz:Z+11.6*s,rot:a,y:Y})
 const b=(m,x,y,z,w,h,d)=>K.box(m,x,y,z,w,h,d,0,m==='wood'?2:0)
 const cylinder=(m,x,y,z,r,h,t=r)=>K.cyl(m,x,y,z,t,r,h,20)
 const block=(x,z,w,d,f=0)=>hits.push([x-w/2,x+w/2,z-d/2,z+d/2,f])
 for(const [m,col] of Object.entries({sage:0x859681,trim:0xfaf7ee,plaster:0xd6cbbb,rug:0xbdb4a5,oak:0xad734a,sofa:0xd4cabe,ink:0x27272b,denim:0x344574,brass:0xbf9452,granite:0x514742,sand:0xe6d8b9,fern:0x46733e,sky:0x8cb7c7,clay:0x9e503f}))K.mats[m]=K.std(col)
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
 for(const z of [6.42,20.38])b('conc',5.8,-.09,z,14,.09,1.23)
 for(const x of [-.68,12.28])b('conc',x,-.09,13.4,1.23,.09,12.6)
 for(let j=0;j<5;j++)b('wood',8.4,.1,21.14-j*.32,1.7,.156*(j+1),.32)
 b('rug',5.8,D-.14,13.4,11.6,.14,12.6)
 for(const [x,z,w,d] of [[2.85,13.4,5.7,12.6],[9.45,13.4,4.3,12.6],[6.5,9.85,1.6,5.5],[6.5,18.35,1.6,2.7]]){
 b('trim',x,M-.16,z,w,.14,d);b('wood',x,M-.02,z,w,.02,d)
 }
 b('trim',5.8,M+2.76,13.4,11.6,.14,12.6)
 wall(0,7.1,0,11.6,1,[[2.65,3.2,.57],[6.2,1.62],[9.45,2.65]],-1)
 wall(1,0,7.1,19.7,1,[[9.4,1.9,.74],[17,2,.65]],-1)
 wall(1,11.6,7.1,19.7,1)
 wall(0,19.7,0,11.6,1,[[2.15,1.45],[8.4,1.35]],1)
 for(const f of [-1]){
 wall(0,7.1,0,11.6,f,[[2.5,2.9,1.58],[8.7,3.4,1.58]])
 wall(0,19.7,0,11.6,f);wall(1,0,7.1,19.7,f);wall(1,11.6,7.1,19.7,f)
 }
 wall(1,5.14,7.1,15.35,1,[[11.1,1.44]])
 wall(0,11.95,0,5.14,1,[[1.4,1.14],[4.16,1.15]])
 wall(1,2.83,11.95,15.35,1,[[14.35,1.05]])
 wall(0,15.35,0,5.14,1)
 wall(1,5.14,17.15,19.7,1,[[18.35,1.16]])
 wall(0,17.15,5.14,7.3,1)
 wall(1,7.3,17.15,19.7,1)
 wall(0,16.85,7.3,11.6,1,[[8.42,1.38]])
 wall(1,7.3,12.6,16.85,1)
 wall(0,12.6,7.3,11.6,1,[[8.2,1.32],[10.24,2.23,1.02]])
 wall(1,4.8,7.1,14.6,-1,[[11.82,1.48]])
 wall(0,12.74,0,4.8,-1)
 wall(0,14.6,0,5.66,-1,[[3.9,1.4]])
 wall(1,3,12.74,17.7,-1,[[16.58,1.28]])
 wall(0,17.7,0,5.66,-1,[[4.32,1.42]])
 wall(1,5.66,14.6,17,-1)
 // Straight flight, rounded bottom tread and white spindle railing
 for(let i=0;i<17;i++){
 const h=(M-D)*i/17
 b('rug',6.5,D+h-.13,17-(i+.5)*4.4/17,1.6,.13,.263)
 if(i)b('trim',6.5,D+h-.18,17-i*4.4/17,1.6,.18,.035)
 }
 for(const x of [5.7,7.3]){
 block(x,14.8,.13,4.38)
 for(let j=0;j<=28;j++)b('trim',x,M,12.6+j*4.4/28,.046,.91,.046)
 b('trim',x,M+.91,14.8,.1,.07,4.5)
 for(const z of [12.6,17])b('trim',x,M,z,.13,1.05,.13)
 K.add('trim',new T.BoxGeometry(.08,.08,5.27).rotateX(Math.atan2(M-D,4.4)).translate(x,.29,14.8))
 }
 block(6.5,17,1.6,.09,1)
 for(let i=0;i<=10;i++)b('trim',5.7+i*.16,M,17,.05,.91,.05)
 b('trim',6.5,M+.91,17,1.7,.07,.1)
 // Garage, twin overhead panel doors, porch and side steps
 const roof=(x,z,y,w,d,r,rot=0)=>{
 K.gable([x,z],rot,y,w,d,r,'dark',.32,'sage')
 for(const e of [-1,1])for(const side of [-1,1]){
 const g=new T.BoxGeometry(Math.hypot(w/2+.32,r*(1+.64/w))+.1,.16,.1)
 g.rotateZ(-side*Math.atan2(r,w/2)).translate(side*(w/4+.16),r/2-.32*r/w,e*(d/2+.34)).rotateY(rot).translate(x,y,z)
 K.add('trim',g)
 }}
 roof(5.8,13.4,3.75,12.6,11.6,3.05,Math.PI/2)
 roof(6.52,9.42,3.85,8.72,4.71,2.54)
 for(const x of [.08,5.06,7.29,11.51])b('trim',x,M,6.94,.14,2.87,.19)
 b('trim',5.8,3.58,6.92,11.63,.15,.2)
 for(let i=0;i<13;i++)b('sage',6.52,3.94+i*.16,7.35,8.12-.54*i,.025,.06)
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
 b('trim',2.1,.68,20.8,4.4,.2,2.2)
 b('trim',2.1,3.46,20.8,4.6,.24,2.6);roof(4.15,20.83,3.71,8.34,2.26,2.53)
 for(const x of [.14,4.1]){part('trim',x,.88,21.65,.18,2.6,.18);b('trim',x,.87,21.65,.29,.34,.29)}
 for(let j=0;j<5;j++)b('trim',2.15,0,23.24-.32*j,2.45,(j+1)*M/5,.325)
 b('conc',2.15,-.04,26.6,2.55,.052,6.6)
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
 b('trim',4.6,M-.19,5.55,14,.19,3.15)
 b('trim',-1.2,M-.19,9.5,2.4,.19,4.86)
 for(let i=0;i<88;i++)b('rug',-2.32+i*.159,M,5.55,.155,.013,3.12)
 for(const x of [-2.34,1.3,5,7.4,11.48])b('trim',x,-.25,4.1,.16,1.14,.16)
 function rail(x,z,w,d){
 part('trim',x,M+.92,z,w,.095,d)
 const n=Math.ceil(Math.max(w,d)/.14)
 for(let i=0;i<n;i++)b('trim',x+(w>.15?w:0)*((i+.5)/n-.5),M,z+(d>.15?d:0)*((i+.5)/n-.5),.043,.92,.043)
 }
 rail(2.5,4.08,9.75,.1);rail(-2.33,8,.1,7.9);rail(-1.2,11.9,2.4,.1)
 wall(0,4.08,7.4,11.6,1,[[9.5,3.93,.24]],-1,2.54)
 wall(1,7.4,4.08,7.1,1,[[4.95,1.36],[6.35,1.15,.2]],-1,2.54)
 wall(1,11.6,4.08,7.1,1,[[5.6,2.77,.22]],1,2.54)
 roof(9.5,5.39,3.42,4.2,2.58,1.42)
 b('trim',9.5,3.35,5.62,4.23,.1,3.14)
 b('sage',-.22,0,12.1,.84,6.1,1.35)
 b('trim',-.22,6,12.1,1,.18,1.5)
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
 table(1.06,M,5.54,.79,5);table(9.58,M,5.64,.55,4)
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
 bed(2.32,M,8.82,'trim');bed(2.3,D,8.9,'denim')
 for(let i=0;i<9;i++)b('clay',2.32+(i-4)*.06,M+.7,8.42,.03,.28,.16)
 function couch(x,y,z,n,m,e){
 part(m,x,y,z,.94,.33,n*.76,y<0?-1:1)
 for(let i=0;i<n;i++){
 const v=z+(i-(n-1)/2)*.76
 b(m,x,y+.33,v,.93,.19,.742)
 b(m,x+e*.37,y+.5,v,.21,.47,.746)
 }
 for(const j of [-1,1])b(m,x,y+.33,z+j*n*.38,.94,.36,.15)
 }
 couch(10.8,M,9.65,3,'sofa',1);couch(5.97,M,9.32,1,'clay',-1)
 couch(10.74,D,10.2,4,'ink',1);couch(8.72,D,16.15,3,'denim',1)
 for(const [x,y,z,e] of [[5.26,M,9.32,1],[4.92,D,9.54,1]]){
 b('trim',x,y,z,.37,1.21,1.97);b('ink',x+e*.2,y+.11,z,.09,.94,1.44)
 b('trim',x,y+1.21,z,.55,.12,2.19)
 for(let i=0;i<7;i++)ball('clay',x+e*.26,y+.22,z+(i-3)*.16,.03,.12+i%3*.04,.08)
 for(const [m,r,o] of [['ink',.61,.12],['sky',.52,.15]])K.add(m,new T.CylinderGeometry(r,r,.04,40).rotateZ(Math.PI/2).translate(x+e*o,y+2,z))
 b('sand',8.6,y+.009,z,3.35,.018,2.66)
 b('wood',8.6,y+.32,z,.86,.11,1.42)
 for(const j of [-1,1])for(const k of [-1,1])b('bronze',8.6+j*.34,y,z+k*.6,.06,.33,.06)
 }
 // Shaker cabinetry, kitchen pass-through, stainless appliances and laundry
 function counter(x,y,z,w,m='trim'){
 part(m,x,y,z,w,.87,.61,y<0?-1:1);b('granite',x,y+.87,z,w+.05,.053,.68)
 const n=Math.ceil(w/.58)
 for(let i=0;i<n;i++){
 const u=x-w/2+w*(i+.5)/n
 for(const e of [-1,1]){
 b(m,u,y+.09,z+e*.315,w/n-.035,.72,.036)
 b('brass',u,y+.7,z+e*.35,.12,.03,.04)
 }}}
 counter(10.21,M,12.89,2.19)
 counter(9.63,M,16.46,1.57)
 counter(11.1,M,14.7,.74)
 b('ink',11.09,M+.91,14.7,.72,.03,.6)
 for(const j of [-1,1])for(const k of [-1,1])cylinder('steel',11.09+.16*j,M+.94,14.7+k*.15,.115,.012)
 for(const x of [9.63,11.1])b('trim',x,M+1.53,x===11.1?14.7:16.55,x===11.1?.77:1.57,.98,.51)
 part('steel',8.08,M,16.32,1.18,2.06,.87,1)
 for(const e of [-1,1])b('ink',8.08+e*.07,M+.92,15.85,.03,.84,.06)
 b('steel',10.2,M+.927,12.92,.61,.02,.43)
 cylinder('steel',10.21,M+.94,12.71,.024,.31);b('steel',10.21,M+1.22,12.81,.05,.04,.24)
 for(const x of [9.63,10.84]){
 cylinder('ink',x,M+1.92,12.19,.015,.84)
 cylinder('sand',x,M+1.78,12.19,.2,.16,.08)
 b('trim',x,M+.72,12.12,.43,.09,.44)
 for(const e of [-1,1])for(const j of [-1,1])b('ink',x+e*.17,M,12.12+j*.17,.046,.72,.046)
 }
 for(const x of [9.83,10.68]){
 part('trim',x,M,17.42,.8,.96,.8,1)
 b('steel',x,M+.97,17.42,.7,.04,.67);b('trim',x,M+1.55,17.25,.81,.91,.53)
 }
 // Library, baths and blue-floored storage room
 for(let j=0;j<7;j++){
 b('trim',2.5,M+j*.37,15.61,4.83,.047,.42)
 for(let i=0;i<44;i++)if((i+j)%13<10)b(['oak','denim','sage','clay','sand'][(i*7+j)%5],.23+i*.104,M+j*.37+.047,15.64,.092,.21+.035*(i%4),.25)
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
 for(const [x,y,z] of [[1.28,M,14.94],[6.16,M,17.57],[1.49,D,13.16]]){
 counter(x,y,z,1.43,'wood')
 ball('trim',x,y+.94,z,.34,.06,.21)
 b('sky',x,y+1.1,z+(z===14.94?.28:-.28),1.25,1.07,.05)
 cylinder('steel',x,y+.96,z,.034,.15)
 const t=z===14.94?-1:1
 ball('trim',x+.42,y+.3,z+t*1.15,.23,.2,.34)
 b('trim',x+.42,y,z+t*1.44,.43,.77,.17)
 }
 for(const [y,z] of [[M,13.03],[D,15.84]]){
 b('trim',.51,y,z,.87,.34,1.84);b('pane',.94,y+.34,z,.04,1.71,1.63)
 }
 b('denim',2.81,D+.01,18.69,5.49,.02,1.82)
 for(let i=0;i<11;i++)b('wood',.4+i*.49,D+2.43,18.67,.065,.15,1.91)
 for(let i=0;i<4;i++){
 b('wood',1.71,D+i*.5,19.28,3.1,.07,.56)
 for(let j=0;j<5;j++)b(j%2?'sage':'granite',.55+j*.55,D+.07+i*.5,19.27,.48,.32,.42)
 }
 // Closet rods, jackets, mudroom bench and open shelving
 for(const x of [3.12,4.87]){
 b('trim',x,M+2,13.58,.4,.08,2.98)
 b('steel',x,M+1.82,13.54,.036,.036,2.87)
 for(let j=0;j<10;j++)b(['clay','ink','denim','sand','sage'][j%5],x,M+.84+(j%3)*.08,12.35+j*.135,.37,.96-(j%3)*.08,.105)
 }
 b('trim',10.45,M,19.32,1.93,.44,.55);b('ink',10.45,M+.44,19.32,1.93,.08,.55)
 for(const x of [9.68,10.22,10.76,11.3])b('brass',x,M+1.83,19.56,.06,.11,.14)
 // Cabinet doors and stainless range
 for(let j=0;j<3;j++){
 const x=9.63+(j-1)*.495
 b('white',x,M+1.59,16.27,.47,.86,.045)
 b('brass',x+.17,M+1.66,16.21,.032,.14,.04)
 }
 b('steel',11.09,M+.08,14.7,.79,.82,.77)
 b('ink',10.68,M+.22,14.7,.04,.49,.64)
 b('steel',10.62,M+.72,14.7,.055,.048,.69)
 for(let j=0;j<4;j++)b('ink',10.65,M+.81,14.47+j*.15,.06,.06,.06)
 for(let j=0;j<2;j++){
 b('white',10.69,M+1.58,14.51+j*.375,.045,.85,.35)
 b('brass',10.65,M+1.68,14.65+j*.095,.035,.14,.03)
 }
 b('trim',11.14,M,15.66,.63,.88,1.15);b('granite',11.14,M+.88,15.66,.67,.05,1.16)
 // Framed landscapes, console and striped accent textiles
 for(const [x,y,z] of [[3.55,M,15.45],[8.8,D,19.58]]){
 const e=z===19.58?-1:1
 b('bronze',x,y+1.29,z,1.14,.85,.06)
 b('trim',x,y+1.34,z+e*.04,1.04,.75,.04)
 for(let j=0;j<4;j++)b(['denim','sage','sand','sky'][j],x,y+1.43+j*.145,z+e*.068,.88,.146,.02)
 }
 b('wood',8.82,D,19.32,2.14,.67,.5)
 b('ink',8.82,D+.68,19.36,1.73,1,.08)
 b('glass',8.82,D+.72,19.3,1.65,.92,.03)
 for(const y of [M,D]){
 for(const z of [8.99,10.39])b(y===D?'clay':'sand',10.68,y+.53,z,.24,.44,.43)
 for(let i=0;i<4;i++)b(i%2?'sand':'denim',8.61,y+.43+i*.035,9.56,.32,.034,.47)
 }
 for(const y of [M,D])for(const x of [2.6,8.6])for(const z of [9.6,15.4]){
 cylinder('bulb',x,y+2.7,z,.115,.04)
 if(z<10){
 cylinder('trim',x,y+2.43,z,.13,.29)
 for(let i=0;i<5;i++)K.add('trim',new T.BoxGeometry(.15,.035,.52).translate(0,0,.35).rotateY(i*1.257).translate(x,y+2.49,z))
 }}
 })
}
