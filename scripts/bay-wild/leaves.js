// Fallen leaves where wind leaves them: thick along the edge of the street by each tree, a few out on the road. Flat on the pavement, nothing to bump into.
import * as T from 'three';
import {fetchPic} from '../billionaire-places/pics.js';
import {sink} from '../bay-junction/crossing.js';
import {hash} from './field.js';
// trees: [x, z]. street(x,z): [metres to the middle, height, half width, middle x, middle z]
export function patches(trees,street){const out=[],tile=(x,z,ax,az,l,w,k)=>{const q=[];for(const[a,b]of[[-1,-1],[1,-1],[1,1],[-1,1]]){const X=x+ax*a*l/2-az*b*w/2,Z=z+az*a*l/2+ax*b*w/2,r=street(X,Z);if(!r||r[0]>r[2]-.04||sink(X,Z)!=null)return;q.push([X,r[1]+.068,Z])}out.push({q,k:k&3,flip:k>>2&1})};
 trees.forEach(([x,z],i)=>{const r=street(x,z);if(!r||r[0]>r[2]+11||r[0]<.5)return;const nx=(x-r[3])/r[0],nz=(z-r[4])/r[0],h=n=>hash(Math.round(x*10),Math.round(z*10),n);
  for(let k=0;k<6;k++){if(h(k)>.88)continue;const along=(k-2.5)*1.15+(h(k+9)-.5)*.6,w=.62+.35*h(k+20),o=r[2]-.07-w/2;tile(r[3]+nx*o-nz*along,r[4]+nz*o+nx*along,-nz,nx,1.25,w,h(k+30)*8|0)}
  if(h(50)<.75)for(let e=0;e<3;e++){const o=r[2]*(.10+.70*h(51+e*4)),along=(h(52+e*4)-.5)*7;tile(r[3]+nx*o-nz*along,r[4]+nz*o+nx*along,-nz,nx,1.5,1.5,h(53+e*4)*8|0)}});return out}
export function strewn(trees,street,block){const by=new Map();for(const p of patches(trees,street)){const b=block(p.q[0][0],p.q[0][2]);by.has(b)?by.get(b).push(p):by.set(b,[p])}
 const m=new T.MeshStandardMaterial({roughness:.95,alphaTest:.22,color:new T.Color(1.9,1.65,1.35),polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4,visible:false,name:'fallen'});
 fetchPic('real/tex/leaf-litter.webp?v=1').then(im=>{const t=new T.Texture(im);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;t.needsUpdate=true;m.map=t;m.visible=true;m.needsUpdate=true}).catch(()=>{});
 let n=0;for(const[b,L]of by){const v=[],u=[],ix=[];for(const{q,k,flip}of L){const i=v.length/3,U=(k&1)*.5,V=(k>>1)*.5;q.forEach((p,j)=>{v.push(...p);const a=j===1||j===2?1:0,c=j>1?1:0;u.push(U+(flip?1-a:a)*.5,V+c*.5)});ix.push(i,i+2,i+1,i,i+3,i+2);n++}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('uv',new T.Float32BufferAttribute(u,2));g.setAttribute('normal',new T.Float32BufferAttribute(v.map((_,i)=>i%3===1?1:0),3));g.setIndex(ix);
  // the winding follows which side of the street it is on
  for(let i=0;i<ix.length;i+=3){const[a,c,d]=[ix[i],ix[i+1],ix[i+2]].map(q=>[v[q*3],v[q*3+2]]);if((c[0]-a[0])*(d[1]-a[1])-(c[1]-a[1])*(d[0]-a[0])>0)[ix[i+1],ix[i+2]]=[ix[i+2],ix[i+1]]}g.setIndex(ix);
  const o=new T.Mesh(g,m);o.receiveShadow=true;b.userData.near.add(o)}return n}
