// South Washington as it is at the end of 2026, from Seth's own drive down it: concrete lanes with sawn joints, turn lanes and arrows, curbs,
// walks on both sides, white fences, street lamps and the stoplight at Santa Fe and London. His pictures are not kept here.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {half,tri,LIGHT,VINYL,LINK} from './ground.js';
import {plant} from '../billionaire-places/bay2/look/plants.js';
import {POSTS} from '../bay-jump/posts.js';
// streets that meet it: z, half width, west side, east side
const CROSS=[[-3444,5,1,0],[-3277,5.6,1,1],[-3013,5,1,0],[-2746,5.4,1,1]],gapAt=(z,side,m=1)=>CROSS.some(c=>Math.abs(z-c[0])<c[1]+m&&(side<0?c[2]:c[3]));
const SLAB=(x,w,h)=>{x.fillStyle='#b4b1a8';x.fillRect(0,0,w,h);let s=5;const R=()=>(s=s*16807%2147483647)/2147483647;for(let i=0;i<9000;i++){x.fillStyle=R()<.5?'rgba(255,255,250,.07)':'rgba(60,58,52,.08)';x.fillRect(R()*w,R()*h,1+R()*2,1+R()*2)}x.fillStyle='rgba(70,68,62,.045)';for(let i=0;i<150;i++)x.fillRect(R()*w,0,1+R()*2,h);for(const u of[0,256]){x.fillStyle='rgba(62,59,53,.6)';x.fillRect(u,0,1.3,h);x.fillRect(0,u,w,1.3);x.fillStyle='rgba(235,232,222,.22)';x.fillRect(u+1.3,0,1,h)}x.strokeStyle='rgba(50,48,44,.5)';x.lineWidth=1.3;x.beginPath();x.moveTo(300,40);for(let i=0;i<9;i++)x.lineTo(300+R()*26-13+i*4,40+i*22);x.stroke()};
// a concrete slab: 4.6 m panels, a sawn joint around each, tracks worn a little darker, a few cracks
export const slabOf=cv=>{const t=cv(512,512,SLAB,1);t.wrapS=t.wrapT=T.RepeatWrapping;return t};
export function buildStreet({std,cv,block,P}){
 const Q=P.filter(p=>p[1]<-2480).sort((a,b)=>a[1]-b[1]),at=z=>{let i=1;while(i<Q.length-1&&Q[i][1]<z)i++;const a=Q[i-1],b=Q[i],t=Math.min(1,Math.max(0,(z-a[1])/((b[1]-a[1])||1)));return[a[0]+(b[0]-a[0])*t,a[2]+(b[2]-a[2])*t]};
 const Z0=-3480,Z1=-2494,CH=96,add=(g,m,b,c=0)=>{const o=new T.Mesh(g,m);o.receiveShadow=true;o.castShadow=!!c;b.add(o);return o};
 const slab=slabOf(cv);
 const M={slab:std('#fff',{map:slab,roughness:.95,side:2}),curb:std('#bdb8ab',{roughness:1,side:2,name:'curbside'}),walk:std('#cbc7bb',{roughness:1,side:2,name:'walk'}),wht:std('#e6e4da',{roughness:.9,side:2,name:'paint'}),yel:std('#cf9a35',{roughness:.9,side:2,name:'paint'})};
 const strip=(m,a,b,ya,yb,skip,z0=Z0,z1=Z1,st=4)=>{for(let c=z0;c<z1-.01;c+=CH){const v=[],u=[],ix=[];let k=0,ok=false;const end=Math.min(z1,c+CH);for(let z=c;;z=Math.min(end,z+st)){if(skip&&skip(z))ok=false;else{const[X,Y]=at(z),p=X+a(z),q=X+b(z);v.push(p,Y+ya,z,q,Y+yb,z);u.push((p-X)/9.2,z/9.2,(q-X)/9.2,z/9.2);if(ok)ix.push(k-2,k,k-1,k-1,k,k+1);k+=2;ok=true}if(z>=end)break}
  if(!ix.length)continue;const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('uv',new T.Float32BufferAttribute(u,2));g.setAttribute('normal',new T.Float32BufferAttribute(v.map((_,i)=>i%3===1?1:0),3));g.setIndex(ix);add(g,m,block(at(c)[0],c+CH/2))}},k=o=>()=>o;
 strip(M.slab,z=>-half(z)-.02,z=>half(z)+.02,.05,.05,null,Z0,Z1,4);
 for(const s of[-1,1]){const sk=z=>gapAt(z,s,3.4);strip(M.curb,z=>s*half(z),z=>s*(half(z)+.05),.05,.2,sk,Z0,Z1,2);strip(M.curb,z=>s*(half(z)+.05),z=>s*(half(z)+.2),.2,.205,sk,Z0,Z1,2);strip(M.curb,z=>s*(half(z)+.2),z=>s*(half(z)+.55),.205,-.02,sk,Z0,Z1,2);
  // the wide walk is on the west side
  strip(M.walk,z=>s*(half(z)+3.4),z=>s*(half(z)+(s<0?6.3:5.3)),.075,.075,z=>gapAt(z,s,.2),Z0,Z1-6,4)}
 // where the side streets come in, the concrete runs out to meet them
 for(const[z,h,w,e]of CROSS)for(const s of[-1,1])if(s<0?w:e){const[X,Y]=at(z),a=half(z),sh=new T.Shape(),L=a+9;sh.moveTo(s*a*.98,-(h+7));sh.quadraticCurveTo(s*a,-h,s*L,-h);sh.lineTo(s*L,h);sh.quadraticCurveTo(s*a,h,s*a*.98,h+7);const g=new T.ShapeGeometry(sh,8).rotateX(-Math.PI/2),u=g.attributes.uv,p=g.attributes.position;for(let i=0;i<u.count;i++)u.setXY(i,p.getX(i)/9.2,(p.getZ(i)+z)/9.2);g.translate(X,Y+.06,z);add(g,M.slab,block(X,z))}
 /* paint */
 const near=(z,m)=>CROSS.some(c=>Math.abs(z-c[0])<c[1]+m),L=(m,o,w,a,b)=>strip(m,k(o-w/2),k(o+w/2),.066,.066,z=>near(z,7),a,b,2),Y2=(o,a,b)=>{L(M.yel,o-.14,.11,a,b);L(M.yel,o+.14,.11,a,b)};
 // coming to the light from the north: left, through, right, and one lane the other way
 Y2(3.35,Z0,-3277);L(M.wht,-.2,.16,-3400,-3277);L(M.wht,-3.7,.16,-3400,-3277);
 // past the light, with a turn lane for those coming up
 Y2(-1.9,-3277,-3172);L(M.wht,1.8,.16,-3277,-3172);
 const slant=(m,o0,o1,a,b)=>{for(const d of m===M.yel?[-.14,.14]:[0])strip(m,z=>o0+(o1-o0)*(z-a)/(b-a)+d-.06,z=>o0+(o1-o0)*(z-a)/(b-a)+d+.06,.066,.066,null,a,b,2)};
 slant(M.yel,-1.9,0,-3172,-3130);Y2(0,-3130,-2830);slant(M.yel,0,1.9,-2830,-2800);Y2(1.9,-2800,-2746);L(M.wht,-1.8,.16,-2800,-2746);Y2(-1.9,-2746,-2695);L(M.wht,1.8,.16,-2746,-2695);slant(M.yel,-1.9,0,-2695,-2662);Y2(0,-2662,-2552);
 {const by=new Map(),put=(g,x,z)=>{const b=block(x,z);by.has(b)?by.get(b).push(g):by.set(b,[g])};
  // a turn arrow: a stem that bends into its head. d: which way it is driven, 1 is south. t: 1 turns to the driver's left
  const arrow=(z,o,d,t)=>{const[X,Y]=at(z),s=new T.Shape(),q=[];q.push([-.17,-1.5],[.17,-1.5],[.17,-.1]);for(let i=0;i<=6;i++){const a=i/6*Math.PI/2;q.push([-.55+.72*Math.cos(a),-.1+.95*Math.sin(a)])}q.push([-.75,.85],[-.75,1.2],[-1.6,.62],[-.75,.05],[-.75,.45],[-.55,.45]);for(let i=6;i>=0;i--){const a=i/6*Math.PI/2;q.push([-.55+.38*Math.cos(a),-.1+.55*Math.sin(a)])}s.setFromPoints(q.map(p=>new T.Vector2(p[0]*t+.3*t,p[1]*1.5)));const g=new T.ShapeGeometry(s).rotateX(-Math.PI/2);if(d>0)g.rotateY(Math.PI);g.translate(X+o,Y+.068,z);put(g.toNonIndexed(),X,z)};
  for(const z of[-3302,-3334,-3368]){arrow(z,1.55,1,1);arrow(z,-5.4,1,-1)}for(const z of[-3252,-3222,-3190])arrow(z,0,-1,1);for(const z of[-2766,-2788])arrow(z,0,1,1);for(const z of[-2726,-2706])arrow(z,0,-1,1);
  const bar=(z,a,b)=>{const[X,Y]=at(z);put(new T.PlaneGeometry(b-a,.6).rotateX(-Math.PI/2).translate(X+(a+b)/2,Y+.067,z).toNonIndexed(),X,z)};bar(-3290.5,-7,3.1);bar(-3263.5,-1.6,6);
  for(const z of[-3287,-3284.2])bar(z,-7,7);for(const[b,g]of by)add(mergeGeometries(g.map(q=>{q.deleteAttribute('uv');return q})),M.wht,b)}
 /* lamps: tall grey poles with an arm curved over the road */
 const metal=std('#8d9396',{roughness:.55,metalness:.45}),dark=std('#23272a',{roughness:.6}),B=(w,h,d,x,y,z)=>new T.BoxGeometry(w,h,d).translate(x,y,z).toNonIndexed(),strips=q=>{q=q.index?q.toNonIndexed():q;q.deleteAttribute('uv');return q};
 const pole=(h,reach)=>{const c=new T.CatmullRomCurve3([[0,0],[0,h*.55],[0,h-1.6],[.28,h-.55],[1,h],[reach,h+.18]].map(p=>new T.Vector3(p[0],p[1],0)),false,'centripetal');return[new T.TubeGeometry(c,26,.075,7).toNonIndexed(),new T.CylinderGeometry(.09,.13,h*.6,8).translate(0,h*.3,0).toNonIndexed(),new T.CylinderGeometry(.24,.26,.35,8).translate(0,.1,0).toNonIndexed(),B(.75,.1,.28,reach+.3,h+.17,0)]};
 {const by=new Map();let s=1;for(let z=-3462;z<-2505;z+=52){s=-s;if(near(z,9))continue;const[X,Y]=at(z),x=X+s*(half(z)+2),g=mergeGeometries(pole(9.6,2.4).map(strips)).rotateY(s>0?Math.PI:0).translate(x,Y-.1,z),b=block(x,z);by.has(b)?by.get(b).push(g):by.set(b,[g]);POSTS.push({par:b,x,y:Y-.1,z,r:.16,h:9})}for(const[b,g]of by)add(mergeGeometries(g),metal,b,1)}
 /* young trees between curb and walk */
 {const by=new Map();for(let z=-3470,i=0;z<-2520;z+=17,i++)for(const s of[-1,1]){if(near(z,14)||Math.abs((z+3462)%52)<6||i%5===4)continue;const[X,Y]=at(z),x=X+s*(half(z)+2),b=block(x,z);if(!by.has(b))by.set(b,[]);by.get(b).push([x,Y-.12,z,i*1.9+s,.5+.22*((i*7+s)%3)]);POSTS.push({par:b,x,y:Y-.1,z,r:.1,h:2.2})}for(const[b,l]of by)plant('ash',l,b.userData.near)}
 /* fences */
 const run=(F,fn)=>{for(let i=1;i<F.length;i++){const a=F[i-1],b=F[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.round(l/2.4);for(let j=0;j<n;j++){const p=t=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];fn(p(j/n),p((j+1)/n))}}};
 {const by=new Map(),bk=new Map(),put=(m,x,z,...g)=>{const b=block(x,z);m.has(b)?m.get(b).push(...g):m.set(b,g)};
  for(const F of VINYL)run(F,(p,q)=>{const l=Math.hypot(q[0]-p[0],q[1]-p[1]),r=Math.atan2(q[0]-p[0],q[1]-p[1]),x=(p[0]+q[0])/2,z=(p[1]+q[1])/2,y=tri(x,z);put(by,x,z,strips(new T.BoxGeometry(.05,1.62,l).rotateY(r).translate(x,y+.92,z)),strips(new T.BoxGeometry(.09,.12,l).rotateY(r).translate(x,y+1.76,z)),strips(new T.BoxGeometry(.14,1.95,.14).translate(p[0],tri(...p)+.95,p[1])),strips(new T.ConeGeometry(.12,.1,4).rotateY(.785).translate(p[0],tri(...p)+1.97,p[1])))});
  run(LINK,(p,q)=>{const x=(p[0]+q[0])/2,z=(p[1]+q[1])/2,y=tri(x,z),l=Math.hypot(q[0]-p[0],q[1]-p[1]);for(const h of[.1,1.5])put(bk,x,z,strips(new T.BoxGeometry(.04,.04,l).translate(x,y+h,z)));put(bk,x,z,strips(new T.CylinderGeometry(.03,.03,1.6,5).translate(p[0],y+.75,p[1])));for(let i=0;i<8;i++)for(const s of[-1,1])put(bk,x,z,strips(new T.BoxGeometry(.012,1.95,.012).rotateX(s*.785).translate(x,y+.8,p[1]+(i+.5)*l/8)))});
  const v=std('#efeeea',{roughness:.8});for(const[b,g]of by)add(mergeGeometries(g),v,b,1);for(const[b,g]of bk)add(mergeGeometries(g),dark,b.userData.mid||b)}
 /* the stoplight */
 {const[X,Y]=at(LIGHT[1]),b=block(...LIGHT),z=LIGHT[1],g=[],bl=[],on=[[],[]],W=half(z)+2.3;
  // px, pz: the pole. dx, dz: along its arm. n: how long. go: green for this one
  const arm=(px,pz,dx,dz,n,go)=>{const top=6.1,r=Math.atan2(-dz,dx),put=(q,x,y)=>strips(q.translate(x,y,0).rotateY(r).translate(px,Y,pz));g.push(put(new T.CylinderGeometry(.15,.2,9.4,10),0,4.7),put(new T.CylinderGeometry(.07,.13,n,8).rotateZ(-Math.PI/2),n/2,top+.12),...pole(9.6,2.4).slice(0,1).map(q=>put(q,0,0)));POSTS.push({par:b,x:px,y:Y,z:pz,r:.25,h:9});
   for(const t of[n*.62,n*.97]){bl.push(put(new T.BoxGeometry(.42,1.15,.1),t,top),put(new T.BoxGeometry(.3,1,.24),t,top));for(const[c,h]of[[0,.32],[1,-.32]])if(!!c===go)for(const s of[-1,1])on[c].push(put(new T.CircleGeometry(.1,14).rotateY(s>0?0:Math.PI).translate(0,0,s*.125),t,top+h))}
   bl.push(put(new T.BoxGeometry(2.7,.62,.03),2.6,top-.1));return tx=>{const o=add(new T.PlaneGeometry(2.7,.62),std('#fff',{map:tx,roughness:.6}),b);o.position.set(px+dx*2.6+Math.sin(r)*.03,Y+top-.1,pz+dz*2.6+Math.cos(r)*.03);o.rotation.y=r}};
  const name=(...l)=>cv(512,118,(x,w,h)=>{x.fillStyle='#e9ece8';x.fillRect(0,0,w,h);x.fillStyle='#116b43';x.fillRect(5,5,w-10,h-10);x.fillStyle='#f3f5f1';x.textAlign='center';x.textBaseline='middle';x.font='600 '+(l.length>1?42:62)+'px Arial';l.forEach((s,i)=>x.fillText(s,w/2,l.length>1?35+i*48:h/2))});
  arm(X+W,z+10.5,-1,0,9.4,true)(name('← Santa Fe Ave','London Ave →'));arm(X-W,z-10.5,1,0,9.4,true)(name('← London Ave','Santa Fe Ave →'));arm(X+W,z-11,0,1,8.2,false)(name('S Washington St'));arm(X-W,z+11,0,-1,8.2,false)(name('S Washington St'));
  add(mergeGeometries(g),metal,b,1);add(mergeGeometries(bl),dark,b,1);['#ff3a2a','#35e08a'].forEach((c,i)=>on[i].length&&add(mergeGeometries(on[i]),new T.MeshBasicMaterial({color:c}),b))}
 /* bus shelter on the west walk */
 {const z=-3412,[X,Y]=at(z),x=X-half(z)-5.6,b=block(x,z),y=Y+.08,f=[];for(const p of[-.7,.7])for(const q of[-1.8,1.8])f.push(B(.07,2.4,.07,x+p,y+1.2,z+q));f.push(B(1.8,.1,4.1,x,y+2.45,z),B(.4,.06,2.6,x-.4,y+.48,z));add(mergeGeometries(f),std('#2c4238',{roughness:.6}),b,1);add(mergeGeometries([B(.02,1.9,3.5,x-.7,y+1.3,z),B(1.3,1.9,.02,x,y+1.3,z-1.8),B(1.3,1.9,.02,x,y+1.3,z+1.8)]),std('#a9c0c6',{roughness:.05,transparent:true,opacity:.3,name:'pane'}),b)}
}
