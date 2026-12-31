// The lake itself: water, the sand all the way around it, and the docks. Drawn from the shore line in survey.json
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {LAKE,LEVEL,DOCKS,DECK,TURNS,tri} from './ground.js';
import {drawn as nw,tri as nwTri} from '../bay-northwest/ground.js';
const y=(x,z)=>nw(x,z)?Math.max(nwTri(x,z),tri(x,z)):tri(x,z);
export function buildShore({std,M,block}){
 const add=(g,m,b)=>{const o=new T.Mesh(g,m);o.receiveShadow=true;b.add(o);return o},n=LAKE.length;
 const out=LAKE.map((p,i)=>{const a=LAKE[(i+n-1)%n],b=LAKE[(i+1)%n],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return[(b[1]-a[1])/l,-(b[0]-a[0])/l]});
 {const g=new T.ShapeGeometry(new T.Shape(LAKE.map((p,i)=>new T.Vector2(p[0]+out[i][0]*2.5,-p[1]-out[i][1]*2.5)))).rotateX(-Math.PI/2).translate(0,LEVEL,0);add(g,std('#21414d',{roughness:.07,transparent:true,opacity:.93,name:'pond'}),block(200,-2000).parent)}
 // sand, laid on the bank as it lies
 {const m=std('#ffffff',{roughness:1,side:2,vertexColors:true,name:'shore'}),O=[-2.5,0,1.6,3.2,4.8,6.4,7.6],dry=new T.Color('#d2bf98'),damp=new T.Color('#a8906a'),c=new T.Color(),q=2,P=[];
  for(let i=0;i<n;i++){const a=LAKE[i],b=LAKE[(i+1)%n],A=out[i],B=out[(i+1)%n];for(let k=0;k<q;k++){const t=k/q;P.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t])}}
  for(let s=0;s<P.length;s+=60){const v=[],u=[],C=[],ix=[];for(let i=s;i<=Math.min(P.length,s+60);i++){const p=P[i%P.length];O.forEach((o,k)=>{const x=p[0]+p[2]*o,z=p[1]+p[3]*o,h=y(x,z)+(k===O.length-1?-.03:.1);v.push(x,h,z);u.push(x/4,z/4);c.copy(damp).lerp(dry,Math.min(1,Math.max(0,(h-LEVEL)/.55)));C.push(c.r,c.g,c.b);if(i>s&&k){const q=(i-s)*O.length+k,w=O.length;ix.push(q-w-1,q-1,q-w,q-w,q-1,q)}})}
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('uv',new T.Float32BufferAttribute(u,2));g.setAttribute('color',new T.Float32BufferAttribute(C,3));g.setIndex(ix);g.computeVertexNormals();if(g.attributes.normal.getY(8)<0){for(let i=0;i<ix.length;i+=3)[ix[i+1],ix[i+2]]=[ix[i+2],ix[i+1]];g.setIndex(ix);g.computeVertexNormals()}add(g,m,block(P[s][0],P[s][1]))}}
 // docks: a gangway off the sand, a cross piece at the end, posts into the lake bed
 {const by=new Map(),B=(w,h,d,x,Y,z)=>new T.BoxGeometry(w,h,d).translate(x,Y,z);for(const[x,z,a,l]of DOCKS){const g=[B(1.7,.09,l+3,0,DECK-.05,(l-3)/2),B(5,.09,1.9,0,DECK-.05,l-.95)];for(let q=1.5;q<l;q+=3)for(const e of[-.8,.8])g.push(B(.09,2.3,.09,e,DECK-1,q));for(const e of[-2.4,2.4])g.push(B(.11,2.7,.11,e,DECK-.7,l-.1));const o=mergeGeometries(g).rotateY(a*Math.PI/180).translate(x,0,z),b=block(x,z);by.has(b)?by.get(b).push(o):by.set(b,[o])}
  const m=std('#aaa69b',{roughness:.8,name:'dock'});for(const[b,L]of by)add(mergeGeometries(L),m,b.userData.mid||b).castShadow=true}
 // the round ends of the dead-end streets
 for(const[x,z,r,h]of TURNS)add(new T.CircleGeometry(r,36).rotateX(-Math.PI/2).translate(x,h+.06,z),M.tan?std('#fff',{map:M.tan.map,roughness:1,side:2,name:'asph'}):M.road,block(x,z))}
