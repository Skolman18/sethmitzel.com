// Draws the surveyed block: ground, driveways, homes with their true footprints and roof lines, trees where they stand.
// Walls, windows, doors and siding colors are made up to suit; no one has photographed the fronts for this.
import * as T from 'three';
import {nearby,pause} from '../bay-start/quick.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import * as E from './ground.js';
import * as NW from '../bay-northwest/ground.js';
import * as SB from '../bay-southbay/ground.js';
import * as NB from '../bay-north/ground.js';
import {buildStreet} from '../bay-north/street.js';
import {buildTown} from '../bay-north/town.js';
import {buildShore} from '../bay-southbay/shore.js';
import {plant} from '../billionaire-places/bay2/look/plants.js';
import {POSTS} from '../bay-jump/posts.js';
import {setField,brush,hash} from '../bay-wild/field.js';
import {cars} from '../billionaire-places/bay2/look/models.js';
// soft uneven patches with no beat to them: three sizes of smoothed chance
const patch=(x,z)=>{const i=Math.floor(x),j=Math.floor(z),e=t=>t*t*(3-2*t),a=e(x-i),b=e(z-j);return(hash(i,j,9)*(1-a)+hash(i+1,j,9)*a)*(1-b)+(hash(i,j+1,9)*(1-a)+hash(i+1,j+1,9)*a)*b},cloud=(x,z,s)=>Math.min(1,Math.max(0,.5+1.5*(.55*patch(x/s,z/s)+.3*patch((x*.8+z*.6)/s*2.1,(z*.8-x*.6)/s*2.1)+.15*patch((x*.6-z*.8)/s*4.3,(z*.6+x*.8)/s*4.3)-.5)));
// ground that has to stay open: [x, z, half width, half depth, turn] in front of every garage and porch
export const KEEP=[];let KN=null,Kn=-1;export const kept=(x,z,r=0)=>(Kn===KEEP.length?KN:(Kn=KEEP.length,KN=nearby(KEEP,a=>a,16)))(x,z,([X,Z,w,d,a])=>{const u=x-X,v=z-Z;return Math.abs(u)<16&&Math.abs(v)<16&&Math.abs(u*Math.cos(a)+v*Math.sin(a))<w+r&&Math.abs(v*Math.cos(a)-u*Math.sin(a))<d+r});
const ONE=[1,1,1],SID=['#c9c2b2','#8f979b','#b8a98d','#d9d5ca','#7b7468','#a7b0b2','#6f7a80','#bcae98','#e0ddd4','#8a7c6a'],rad=Math.PI/180;
export const buildGlenwood=o=>buildArea({...E,drawn:E.inside,east:1,id:1,skip:(x,z,h)=>x<1239||z>-862&&E.sand(x,z)>.5&&h<5||x>E.POND[0]&&x<E.POND[1]&&z>E.POND[2]&&z<E.POND[3]&&E.tri(x,z)<E.POND[4]+.05,PARK:[[1301.5,-1022,.15,'#1f2327'],[1319.5,-1042,3.1,'#e9e9e6'],[1302.5,-953,.1,'#7d8388'],[1338,-919.5,1.2,'#c9c4b6'],[1427,-981,1.55,'#7f1d22'],[1669,-1057,.8,'#22406b'],[1678,-930,2.9,'#8d9398'],[1441,-1346,.7,'#1f2327']],BOX:[1242,2390,-1720,-190]},o);
export const buildNorthwest=o=>buildArea({...NW,POOL:null,id:0},o);
export const buildNorth=o=>{buildStreet(o);buildTown(o);return buildArea({...NB,id:3},o)};
export const buildSouthbay=o=>{buildShore(o);return buildArea({...SB,id:2},o)};
async function buildArea({inside,drawn,grid,tri,offWay,WAYS,HOMES,TREES,FENCES,POND,POOL,LEVEL,PIPES,crop,sand,lift:liftOf,skip,PARK,BOX,east,id,tone,tame},{std,M,tint,house,block,roads,small}){
 const mesh=(g,m,par)=>{const o=new T.Mesh(g,m);o.receiveShadow=true;par.add(o);return o},geo=(v,u,ix,c)=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('uv',new T.Float32BufferAttribute(u,2));if(c)g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setIndex(ix);return g};
 /* ground */
 const{x0,z0,s,nx,nz,G}=grid(),IN=new Uint8Array((nx-1)*(nz-1)),N=nx-1;for(let j=0;j<nz-1;j++)for(let i=0;i<N;i++)IN[j*N+i]=drawn(x0+(i+.5)*s,z0+(j+.5)*s)?1:0;
 // litter under the trees
 const shade=new Float32Array(nx*nz);for(const[x,z,h]of TREES){const r=3+h*.32,a=(x-x0)/s,b=(z-z0)/s,q=Math.ceil(r/s);for(let j=Math.max(0,Math.floor(b)-q);j<=Math.min(nz-1,b+q+1);j++)for(let i=Math.max(0,Math.floor(a)-q);i<=Math.min(nx-1,a+q+1);i++)shade[j*nx+i]+=Math.max(0,1-Math.hypot(i-a,j-b)*s/r)*.62}
 // mown and green by the homes and streets, drier toward the open pasture, and never one even color
 const dry=new Float32Array(nx*nz),lots=HOMES.filter(h=>h.p[0][2]*h.p[0][3]>90).map(h=>h.p[0]),by94=nearby(lots,q=>q,94);for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const x=x0+i*s,z=z0+j*s;let m=1e9;/* beyond 94 m it makes no difference which home is closest */by94(x,z,q=>{const d=Math.hypot(q[0]-x,q[1]-z);if(d<m)m=d});const e=roads(x,z),w=cloud(x,z,74),f=cloud(x+900,z,13),u=Math.min(1,Math.max(0,(m-34)/60))*(e?Math.min(1,Math.max(0,(e[0]-14)/30)):1);dry[j*nx+i]=Math.min(1,u*(.62+.38*w)+.16*w+.14*f)*(1-(tame?tame(x,z):0))}
 setField(id,(x,z)=>dry[Math.min(nz-1,Math.max(0,Math.round((z-z0)/s)))*nx+Math.min(nx-1,Math.max(0,Math.round((x-x0)/s)))],roads);
 const A=140,cells=new Map();for(let j=0;j<nz-1;j++)for(let i=0;i<N;i++)if(IN[j*N+i]){const k=Math.floor((x0+i*s)/A)+','+Math.floor((z0+j*s)/A);cells.has(k)?cells.get(k).push([i,j]):cells.set(k,[[i,j]])}
 const lawn=std('#fff',{map:M.green.map,roughness:1,side:2,vertexColors:true,name:'grass'});lawn.userData.skin='yardgrass';
 for(const L of cells.values()){await pause();const v=[],u=[],c=[],nn=[],ix=[],at=new Map(),id=(i,j)=>{const k=j*nx+i;if(!at.has(k)){at.set(k,v.length/3);v.push(x0+i*s,G[k],z0+j*s);u.push((x0+i*s)/5,(z0+j*s)/5);const g=(a,b)=>G[Math.min(nz-1,Math.max(0,b))*nx+Math.min(nx-1,Math.max(0,a))],n=new T.Vector3(g(i-1,j)-g(i+1,j),2*s,g(i,j-1)-g(i,j+1)).normalize();nn.push(n.x,n.y,n.z);const t=Math.min(1,shade[k]),d=dry[k];const X=x0+i*s,Z=z0+j*s,f=Z>-690?sand(X,Z):X>2060&&Z<-862?crop(X,Z):0,w=1+.09*Math.sin(Z*.52)+.05*Math.sin(Z*.13+X*.01),p=(a,b)=>a+(b*w-a)*f;const[tr,tg,tb]=tone?tone(X,Z,G[k],n.y):ONE;c.push(tr*p((1-.20*t)*(1+.46*d),2.5),tg*p((1-.30*t)*(1-.02*d),1.3),tb*p((1-.40*t)*(1-.16*d),2.7))}return at.get(k)};
  const edge=(a,b)=>{const k=v.length/3;for(const q of[a,b]){v.push(v[q*3],v[q*3+1]-1.4,v[q*3+2]);u.push(u[q*2],u[q*2+1]);c.push(c[q*3],c[q*3+1],c[q*3+2]);nn.push(nn[q*3],nn[q*3+1],nn[q*3+2])}ix.push(a,k,b,b,k,k+1)};
  for(const[i,j]of L){const a=id(i,j),b=id(i+1,j),d=id(i,j+1),e=id(i+1,j+1);ix.push(a,d,b,b,d,e);const o=(p,q)=>p>=0&&q>=0&&p<N&&q<nz-1&&IN[q*N+p];if(!o(i,j-1))edge(a,b);if(!o(i+1,j))edge(b,e);if(!o(i,j+1))edge(e,d);if(!o(i-1,j))edge(d,a)}
  const g=geo(v,u,ix,c);g.setAttribute('normal',new T.Float32BufferAttribute(nn,3));mesh(g,lawn,block(x0+L[0][0]*s,z0+L[0][1]*s))}
 // from the edge of the harbor's own ground to the first of these, beside Washington
 if(east){const by=new Map();for(let j=0;j<nz-1;j++){const z=z0+j*s;if(z<-862||!inside(1231,z+1.5))continue;const b=block(1231,z);if(!by.has(b))by.set(b,[[],[],[],[]]);const[v,u,c,ix]=by.get(b),k=v.length/3;for(const Z of[z,z+s])for(const[x,y]of[[1222,5.075],[1236,G[(j+(Z>z?1:0))*nx]]]){v.push(x,y,Z);u.push(x/5,Z/5);c.push(1.03,.97,.97)}ix.push(k,k+2,k+1,k+1,k+2,k+3)}for(const[b,[v,u,c,ix]]of by){const g=geo(v,u,ix,c);g.setAttribute('normal',new T.Float32BufferAttribute(v.map((_,i)=>i%3===1?1:0),3));mesh(g,lawn,b)}}
 await pause(); /* driveways, laid on the ground as it lies */
 const kinds={tar:M.road,pad:std('#cbc7bb',{roughness:1,side:2,name:'walk'}),rock:M.dry};
 for(const y of WAYS){const{kind,w,P}=y;const v=[],u=[],ix=[],n=Math.max(2,Math.ceil(w/.9)),lift=liftOf(y)+(kind==='rock'?-.012:kind==='pad'?.01:0);let D=0;P.forEach((p,i)=>{const a=P[Math.max(0,i-1)],b=P[Math.min(P.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,X=-(b[1]-a[1])/l,Z=(b[0]-a[0])/l;if(i)D+=Math.hypot(p[0]-P[i-1][0],p[1]-P[i-1][1]);for(let k=0;k<=n;k++){const o=(k/n-.5)*w,x=p[0]+X*o,z=p[1]+Z*o;v.push(x,tri(x,z)+lift,z);u.push(o/5,D/5);if(i&&k){const q=i*(n+1)+k;ix.push(q-n-2,q-n-1,q-1,q-1,q-n-1,q)}}});
  const g=geo(v,u,ix);g.setAttribute('normal',new T.Float32BufferAttribute(v.map((_,i)=>i%3===1?1:0),3));for(let i=0;i<ix.length;i+=3){const[a,b,c]=[ix[i],ix[i+1],ix[i+2]].map(q=>[v[q*3],v[q*3+2]]);if((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])>0)[ix[i+1],ix[i+2]]=[ix[i+2],ix[i+1]]}g.setIndex(ix);mesh(g,kinds[kind],block(...P[P.length>>1]))}
 /* the farm pond */
 if(POND){const[a,b,c,d,y]=POND,g=new T.PlaneGeometry(b-a,d-c).rotateX(-Math.PI/2).translate((a+b)/2,y,(c+d)/2);mesh(g,std('#2b3a38',{roughness:.07,transparent:true,opacity:.86,name:'pond'}),block(1930,-1295))}
 // a pond with a shore of its own shape
 if(POOL){const g=new T.ShapeGeometry(new T.Shape(POOL.map(p=>new T.Vector2(p[0],-p[1])))).rotateX(-Math.PI/2).translate(0,LEVEL,0);mesh(g,std('#22343a',{roughness:.07,transparent:true,opacity:.9,name:'pond'}),block(370,-1630))}
 // pipes that carry the ditch under the streets: a dark mouth in a sloped concrete end
 if(PIPES){const cn=[],dk=[];for(const[x,z,d]of PIPES){const X=x+d*5.2,y=tri(X+d*1.6,z)+.34;cn.push(new T.CylinderGeometry(.52,.52,1.5,18,1,true).rotateZ(Math.PI/2).translate(X+d*.5,y,z),new T.BoxGeometry(.22,1.7,2.9).translate(X-d*.1,y+.1,z));for(const q of[-1,1])cn.push(new T.BoxGeometry(1.7,.75,.2).rotateY(q*d*.5).translate(X+d*.8,y-.15,z+q*1.15));dk.push(new T.CircleGeometry(.44,18).rotateY(d*Math.PI/2).translate(X+d*1.27,y,z))}const o=mesh(mergeGeometries(cn.map(g=>g.toNonIndexed())),std('#a9a396',{roughness:.95,side:2,name:'conc'}),block(PIPES[0][0],-850));o.castShadow=true;mesh(mergeGeometries(dk),std('#0c0d0d',{roughness:1,name:'pipe'}),block(PIPES[0][0],-850))}
 /* post and wire at the far side of the field and past the dry channel: the ground stops there, so there is something to see that stops you */
 {const by=new Map(),bit=(x,z,g)=>{const k=block(x,z);by.has(k)?by.get(k).push(g):by.set(k,[g])};for(const F of FENCES){let q=null;for(let i=1;i<F.length;i++){const a=F[i-1],b=F[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.round(l/4));for(let j=i>1?1:0;j<=n;j++){const x=a[0]+(b[0]-a[0])*j/n,z=a[1]+(b[1]-a[1])*j/n,y=tri(x,z);bit(x,z,new T.BoxGeometry(.11,1.5,.11).translate(x,y+.5,z));if(q){const d=Math.hypot(x-q[0],z-q[2]),w=Math.atan2(x-q[0],z-q[2]);for(const h of[.45,.8,1.15])bit(x,z,new T.BoxGeometry(.025,.025,Math.hypot(d,y-q[1])).rotateX(-Math.atan2(y-q[1],d)).rotateY(w).translate((x+q[0])/2,(y+q[1])/2+h,(z+q[2])/2))}q=[x,y,z]}}}
 for(const[k,L]of by)mesh(mergeGeometries(L),std('#6b5d4c',{roughness:.95,name:'post'}),k.userData.mid||k).castShadow=true}
 await pause(); /* homes */
 const out=new Map(),lot=(x,z)=>{const b=block(x,z);if(!out.has(b))out.set(b,[[],[],[]]);return out.get(b)};
 const paint=(g,hex)=>{const c=new T.Color(hex),a=g.attributes.color;for(let i=0;i<a.count;i++)a.setXYZ(i,a.getX(i)*c.r,a.getY(i)*c.g,a.getZ(i)*c.b);return g};
 const hit=(P,me,x,z)=>P.some((q,i)=>{if(i===me)return false;const c=Math.cos(q[4]*rad),n=Math.sin(q[4]*rad),X=x-q[0],Z=z-q[1];return Math.abs(X*c+Z*n)<q[2]/2-.3&&Math.abs(-X*n+Z*c)<q[3]/2-.3});
 const DOORS=[],APRONS=[];
 const one=({y,c:roofC,p:P,w:own},hi)=>{const area=P.map(q=>q[2]*q[3]),main=area.indexOf(Math.max(...area)),tot=area.reduce((a,b)=>a+b,0),shed=tot<75,barn=P.length===1&&tot>700;
  // turn a part so that one of its four sides is the front. k quarter turns
  const face=(q,k)=>{const a=q[4]*rad+k*Math.PI/2,odd=k%2;return{a,w:(odd?q[3]:q[2])-.9,d:(odd?q[2]:q[3])-.9,fx:-Math.sin(a),fz:Math.cos(a),ax:odd?q[5]:1-q[5]}};
  const front=(i,k)=>{const f=face(P[i],k);return{...f,i,k,x:P[i][0]+f.fx*f.d/2,z:P[i][1]+f.fz*f.d/2}};
  // the garage is where the driveway ends
  let gar=null,best=2.4;P.forEach((q,i)=>{if(area[i]<40)return;for(let k=0;k<4;k++){const f=front(i,k);if(f.w<5||hit(P,i,f.x+f.fx,f.z+f.fz))continue;const o=offWay(f.x+f.fx*2,f.z+f.fz*2)+Math.max(0,offWay(f.x+f.fx*6,f.z+f.fz*6))*.4;if(o<best){best=o;gar=f}}});
  const r=roads(P[main][0],P[main][1]);let door=null,m=-9;for(let k=0;k<4;k++){const f=front(main,k);if(hit(P,main,f.x+f.fx,f.z+f.fz))continue;const l=r?Math.hypot(r[3]-f.x,r[4]-f.z)||1:1,v=(r?((r[3]-f.x)*f.fx+(r[4]-f.z)*f.fz)/l:0)+(gar&&gar.i===main&&gar.k===k?.3:0);if(v>m){m=v;door=f}}
  const S=own||SID[(hi*7+3)%SID.length];
  P.forEach((q,i)=>{const f=gar&&gar.i===i?gar:door&&door.i===i?door:front(i,0),[,,,,,,hip,e,pitch]=q,h=Math.max(2.35,e+pitch*.45),span=f.ax?f.d:f.w,rise=Math.max(.12,pitch*span/2),W=f.w,Dp=f.d,o={win:[],gar:[],door:[]},taken=[];
   const cos=Math.cos(f.a),sin=Math.sin(f.a),world=(x,z)=>[q[0]+x*cos-z*sin,q[1]+x*sin+z*cos];
   if(gar&&gar.i===i){const n=W>11.6&&!shed?2:1,w=n===1&&W<5.9?W-1.2:4.9,mid=door&&door.i===i&&door.k===f.k&&n===1&&W>8.4?W/2-w/2-.8:0;for(let g=0;g<n;g++){const x=n===1?mid:(g-.5)*5.5;o.gar.push([x,Dp/2+.06,w]);taken.push([0,x,w/2+.6])}}
   if(door&&door.i===i&&door.k===f.k){let x=0;for(const t of[0,-W*.28,W*.28,-W*.42,W*.42])if(!taken.some(a=>Math.abs(a[1]-t)<a[2]+.9)){x=t;break}if(!taken.some(a=>Math.abs(a[1]-x)<a[2]+.7)){o.door.push([x,Dp/2+.05,['#6d2a2a','#24406b','#3b4a40','#5a4632','#30343a'][hi%5]]);taken.push([0,x,1])}}
   if(!shed&&!barn&&area[i]>24)for(const[side,L]of[[0,W],[1,Dp],[2,W],[3,Dp]]){const n=Math.max(1,Math.floor((L-1)/3.5));for(let g=0;g<n;g++){const t=(g+.5-n/2)*(L-.8)/n,[x,z]=side===0?[t,Dp/2]:side===2?[t,-Dp/2]:side===1?[W/2,t]:[-W/2,t],[wx,wz]=world(x*1+(side===1?.5:side===3?-.5:0),z+(side===0?.5:side===2?-.5:0));if(hit(P,i,wx,wz))continue;const wide=n>1&&g%3===1?1.1:Math.min(2,(L-1)/n*.62);if(wide<.6)continue;
     for(let fl=0;fl<(h>4.9?2:1);fl++){if(!fl&&side===0&&taken.some(a=>Math.abs(a[1]-t)<a[2]+wide/2+.15))continue;if(!fl&&h<2.5)continue;const Y=fl?3.65:1;side%2?o.win.push([x+Math.sign(x)*.06,Y,t,wide,1.35,1]):o.win.push([x,Y,z+Math.sign(z)*.06,wide,1.35])}}}
   // a small porch roof over most front doors, downspouts at the corners, vents on the roof, a walk to the drive or the street
   if(!shed&&!barn){const e=(hi*37%19)/19;o.spout=[[-W/2-.06,Dp/2-.16,h-.1],[W/2+.06,Dp/2-.16,h-.1]];if(!hip)o.vent=[[W*.18,h+rise*.62,f.ax?-Dp*.19:0]];
    if(o.door.length){const x=o.door[0][0];if(e<.72&&h>2.45){o.gab=[[x,2.62,Dp/2+.72,2.7,1.5,.72]];o.post=[[x-1.15,Dp/2+1.28,2.62,hi%3===0],[x+1.15,Dp/2+1.28,2.62,hi%3===0]];o.bx=[['#c6c1b5',x,-.35,Dp/2+.78,2.75,.46,1.6,4]]}DOORS.push([world(x,Dp/2+1.5),world(x,Dp/2+3.1),y])}}
   // concrete from each garage door out and a little over where (the survey rounds off the end of a drive, which is drawn square) the surveyed driveway starts
   let l=1.4;reach:for(let t=.3;t<14;t+=.3)for(const[x,,w]of o.gar)for(const e of[0,-.45,.45]){const[X,Z]=world(x+w*e,Dp/2+t);if(offWay(X,Z)<.05){l=t+3.1;break reach}}for(const[x,,w]of o.gar){KEEP.push([...world(x,Dp/2+Math.max(l,3)/2),w/2+.3,Math.max(l,3)/2,f.a]);APRONS.push([world(x,Dp/2-.1),world(x,Dp/2+l),o.gar.length>1?2.76:w/2+.2])}
   if(o.door.length&&!shed)KEEP.push([...world(o.door[0][0],Dp/2+1.5),1.5,1.7,f.a]);
   if(shed&&!o.door.length&&i===main)o.door.push([0,Dp/2+.05,'#e5e2d8']);
   if(!o.door.length&&!o.win.length&&!o.gar.length)o.win.push([0,.9,-Dp/2-.06,.6,.6]);
   const g3=house([[0,0,W,Dp,h,rise,f.ax,0,hip?1:0]],o);
   if(hip){// four slopes down to the eaves
    const a=W/2+.45,b=Dp/2+.45,lo=Math.min(a,b),R=pitch*lo,y1=e+.12,y2=e+.12+R,ex=Math.max(0,a-b),ez=Math.max(0,b-a),t=[[-a,-b],[a,-b],[a,b],[-a,b]],top=[[-ex,-ez],[ex,-ez],[ex,ez],[-ex,ez]],v=[];for(let k=0;k<4;k++){const n=(k+1)%4,A=[t[k][0],y1,t[k][1]],B=[t[n][0],y1,t[n][1]],C=[top[n][0],y2,top[n][1]],D=[top[k][0],y2,top[k][1]];v.push(...B,...A,...C,...C,...A,...D)}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(v.slice(0,v.length/3).map((_,i)=>i));g.computeVertexNormals();const c=tint(g,'#fff');c.deleteAttribute('uv');g3[1]=mergeGeometries([g3[1],c].filter(Boolean));
    const f1=tint(new T.BoxGeometry(a*2,.2,b*2).translate(0,y1-.1,0),'#f1f0ea');f1.deleteAttribute('uv');f1.setAttribute('mt',new T.BufferAttribute(new Float32Array(f1.attributes.position.count),1));g3[2]=mergeGeometries([g3[2],f1].filter(Boolean))}
   const X=new T.Matrix4().makeRotationY(-f.a).setPosition(q[0],y+.08,q[1]),B=lot(q[0],q[1]);g3.forEach((g,k)=>{if(!g)return;g.applyMatrix4(X);B[k].push(paint(g,k===0?S:k===1?roofC:'#ffffff'))})})};for(let i=0;i<HOMES.length;i++){one(HOMES[i],i);await pause(.55+.1*id)}
 await pause(); const vc=n=>std('#fff',{vertexColors:true,roughness:.92,name:n}),MT=[vc('siding'),vc('shingle'),vc('detail')];for(const[b,L]of out)L.forEach((g,k)=>{if(!g.length)return;if(k===2){const by=new Map();for(const q of g){if(!q.boundingBox)q.computeBoundingBox();const c=q.boundingBox.min,n=Math.floor(c.x/120)+','+Math.floor(c.z/120);by.has(n)?by.get(n).push(q):by.set(n,[q])}for(const l of by.values())mesh(mergeGeometries(l),MT[2],b.userData.mid)}else mesh(mergeGeometries(g),MT[k],b).castShadow=true});
 await pause(); /* front walks: straight out from the step, then over to the nearest pavement */
 {const cn=std('#cbc7bb',{roughness:1,side:2,name:'walk'}),by=new Map(),paved=(x,z)=>{const r=roads(x,z);return Math.min(offWay(x,z),r?r[0]-r[2]:99)},STRIPS=APRONS.map(([a,b,w])=>[[a,b],w]);
  for(const[a,b]of DOORS){let c=null;for(let d=.5;d<26&&!c;d+=.5)for(let k=0;k<16;k++){const q=k*.3927,x=b[0]+Math.cos(q)*d,z=b[1]+Math.sin(q)*d;if(paved(x,z)<.1){c=[x,z];break}}if(c)STRIPS.push([[a,b,c],.6])}
  for(const[L,hw]of STRIPS){const a=L[0],v=[],u=[],ix=[];let D=0;for(let s=0;s<L.length-1;s++){const p=L[s],q=L[s+1],l=Math.hypot(q[0]-p[0],q[1]-p[1]);if(l<.3)continue;const nx=-(q[1]-p[1])/l*hw,nz=(q[0]-p[0])/l*hw,m=hw>1.5?4:1,n=Math.max(1,Math.ceil(l/1.5));for(let i=0;i<=n;i++){const x=p[0]+(q[0]-p[0])*i/n,z=p[1]+(q[1]-p[1])*i/n,k=v.length/3;for(let h=0;h<=m;h++){const g=h/m*2-1,X=x+nx*g,Z=z+nz*g;v.push(X,tri(X,Z)+.045,Z);u.push(hw+g*hw,D+l*i/n)}if(i)for(let h=0;h<m;h++){const e=k+h,o=e-m-1;ix.push(o,o+1,e,e,o+1,e+1)}}D+=l}
   if(!ix.length)continue;const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('uv',new T.Float32BufferAttribute(u,2));g.setAttribute('normal',new T.Float32BufferAttribute(v.map((_,i)=>i%3===1?1:0),3));g.setIndex(ix);const B=block(a[0],a[1]);by.has(B)?by.get(B).push(g):by.set(B,[g])}
  for(const[B,L]of by)mesh(mergeGeometries(L),cn,B)}
 await pause(); /* trees where the survey found them */
 const TR=new Map();TREES.forEach(([x,z,h,green],i)=>{if(!inside(x,z)||skip(x,z,h)||small&&(h<6||i%3===0))return;const q=roads(x,z);if(q&&q[0]<q[2]+(green&&z>-862?3.2:1.8)||offWay(x,z)<(green&&z>-862?2.2:.7))return;const b=block(x,z);if(!TR.has(b))TR.set(b,{ash:[],cotton:[],spruce:[]});TR.get(b)[green?'spruce':h>12.5?'cotton':'ash'].push([x,tri(x,z)-.12,z,x*1.17+z,green?h/5.35:h>12.5?h/22*3.5:h/6.3])});
 // brush in the wild parts of the pasture
 if(!small)for(const[x,z,a,k]of brush(...BOX)){if(TREES.some(t=>Math.abs(t[0]-x)<1.6&&Math.abs(t[1]-z)<1.6))continue;const b=block(x,z);if(!TR.has(b))TR.set(b,{ash:[],cotton:[],spruce:[]});(TR.get(b).shrub??=[]).push([x,tri(x,z)-.1,z,a,k]);POSTS.push({par:b.userData.near,x,y:tri(x,z)-.1,z,r:.62*k,h:1.2*k})}
 let n=0;for(const[b,L]of TR)for(const k in L){n+=L[k].length;plant(k,L[k],b.userData.near)}
 const park=(x,z,a,c)=>[x,tri(x,z)+.11,z,a,1,0,0,c],by=new Map();for(const a of PARK.map(q=>park(...q))){const b=block(a[0],a[2]);by.has(b)?by.get(b).push(a):by.set(b,[a])}for(const[b,L]of by)cars(L,b.userData.near);
 return{trees:n,homes:HOMES.length}}
