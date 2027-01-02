// The scanned stones of the front yard, and the driveway. The scans are from Poly Haven (CC0), packed by blender/scans.py.
import * as T from 'three';
import {F,yard} from './where.js';
// the beds lie level with the lawn: how many feet lower than they were modeled
export const DROP=.17;
const SMALL=typeof innerWidth!=='undefined'&&innerWidth<760;
const picture=async(u,own)=>{const b=await(await fetch(u)).blob(),i=await createImageBitmap(b,{colorSpaceConversion:own?'none':'default'});return i};
// two stacks of four surfaces, as one array texture each
export async function surfaces(base){const S=SMALL?512:1024,one=async n=>{const i=await picture(base+n,1),c=document.createElement('canvas');c.width=S;c.height=S*4;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(i,0,0,S,S*4);const t=new T.DataArrayTexture(new Uint8Array(x.getImageData(0,0,S,S*4).data.buffer),S,S,4);t.wrapS=t.wrapT=T.RepeatWrapping;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;return t};return[await one('scan_c.webp'),await one('scan_n.webp')]}
const tex=async(u,srgb)=>{const t=await new T.TextureLoader().loadAsync(u);t.flipY=false;if(srgb)t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;t.wrapS=t.wrapT=T.RepeatWrapping;return t};
export async function stones(G,base){const B=await(await fetch(base+'yard.bin')).arrayBuffer(),n=new DataView(B).getUint32(0,true),H=JSON.parse(new TextDecoder().decode(new Uint8Array(B,4,n))),D=n+4,M={};
 for(const[k,tint,ns]of[['big','#fff',1],['cob','#fff',1],['peb','#fff',.4]]){const[c,nr]=await Promise.all([tex(base+k+'_c.webp',1),tex(base+k+'_n.webp')]);M[k]=new T.MeshStandardMaterial({name:'scan',map:c,normalMap:nr,normalScale:new T.Vector2(ns,ns),roughness:.93,color:tint})}
 const geo=([nv,ni,p,no,uv,ix])=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(B,D+p,nv*3),3));g.setAttribute('normal',new T.BufferAttribute(new Float32Array(B,D+no,nv*3),3));g.setAttribute('uv',new T.BufferAttribute(new Float32Array(B,D+uv,nv*2),2));g.setIndex(new T.BufferAttribute(new Uint16Array(B,D+ix,ni),1));return g};
 const o=new T.Object3D(),hue=new T.Color();let sd=7;const R=()=>(sd=(sd*16807)%2147483647)/2147483647;
 for(const k of['big','cob','peb']){const V=H.m[k];V.forEach((g,j)=>{const L=H[k].filter((_,i)=>i%V.length===j&&(!SMALL||k!=='peb'||i%3===0));if(!L.length)return;const m=new T.InstancedMesh(geo(g),M[k],L.length);
   L.forEach(([u,v,h,r,a],i)=>{const q=yard(u,v),s=r*F*(k==='cob'?1.25:k==='peb'?(r<.126?.92:1):1.3);o.position.set(q[1]*F,(h-DROP)*F+s*(k==='big'?.27:k==='cob'?.12:.07),q[0]*F);o.rotation.set((R()-.5)*(k==='big'?.25:.9),a*Math.PI/180,(R()-.5)*(k==='big'?.2:.9));o.scale.set(s,s*(k==='big'?.72:k==='cob'?1.25:1),s);o.updateMatrix();m.setMatrixAt(i,o.matrix);const t=.78+.4*R(),w=(R()-.5)*.16;m.setColorAt(i,hue.setRGB(t*(1+w),t,t*(1-w)))});
   m.castShadow=!SMALL||k!=='peb';m.receiveShadow=true;m.userData.keep=1;m.frustumCulled=false;G.add(m)})}
 G.updateMatrixWorld(true);window.SHADE&&SHADE()}
// the driveway: one broomed pour with its joints, from the street to the garage. y: its height in the house
export function driveway(G,mat,y,id){const u0=-7.44,u1=7.44,v0=-9.84,v1=.62,nu=30,nv=42,P=[],N=[],L=[],C=[],M=[],I=[];
 for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const z=u0+(u1-u0)*i/nu,x=v0+(v1-v0)*j/nv,door=z>3.7?-.58:0,d=Math.max(0,door-x);P.push(x,y,z);N.push(0,1,0);const s=Math.sqrt(.5+.5*Math.min(1,d/1.5));L.push(s,0);C.push(.628,.630,.632,1);M.push(.86,0,0,id/255)}
 for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=j*(nu+1)+i,b=a+nu+1;I.push(a,a+1,b,b,a+1,b+1)}
 const g=new T.BufferGeometry(),k=800;g.setAttribute('position',new T.BufferAttribute(new Float32Array(P.map(q=>q*k)),3));for(const[n,A,s]of[['normal',N,3],['aL',L,2],['aC',C,4],['aM',M,4]])g.setAttribute(n,new T.BufferAttribute(new Float32Array(A),s));g.setIndex(I);const o=new T.Mesh(g,mat);o.scale.setScalar(1/k);o.receiveShadow=true;o.userData.keep=1;o.name='driveway';G.add(o);return o}
