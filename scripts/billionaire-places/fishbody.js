import * as T from 'three';
// A fish with a real photo wrapped around a solid body, bent every frame along a living backbone.
// shape.json (from fish_photos.py) gives the outline of the body in the photo; fins are thin sheets down the middle.
let SH=null;const TX={},base='real/fish/';
const thick={bluegill:.34,walleye:.72,pike:.8,carp:.62,largemouth:.62,smallmouth:.6};
export const loadFish=()=>SH||(SH=fetch(base+'shape.json').then(r=>r.json()).then(s=>{const l=new T.TextureLoader();return Promise.all(Object.keys(s).map(k=>l.loadAsync(base+k+'.webp').then(t=>{t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;TX[k]=t}))).then(()=>s)}).catch(e=>{console.log('fish',e);SH=null;return null}));
export const makeBody=(k,s)=>{const d=s[k],A=d.h/d.w,N=56,R=22,P=[],U=[],I=[],at=(a,t)=>{const x=t*40,i=Math.min(39,x|0);return a[i]+(a[i+1]-a[i])*(x-i)},span=d.x1-d.x0;
 // P: [along the length 0..1, up, sideways, how far out on a fin]
 for(let i=0;i<=N;i++){const t=(i/N)**1.12,q=Math.sin(Math.min(1,t*5)*Math.PI/2),tp=-at(d.top,t),bt=-at(d.bot,t),c=(tp+bt)/2,h=(tp-bt)/2*(t<.004?.45:1),w=h*thick[k]*(.5+.5*q)*(1-.38*Math.max(0,t-.45)/.55),x=d.x0+t*span;
  for(let j=0;j<=R;j++){const a=j/R*Math.PI*2,y=c+h*Math.cos(a),z=w*Math.sign(Math.sin(a))*Math.abs(Math.sin(a))**.86;P.push([x,y,z,0]);U.push(x,.5+(c+(y-c)*.968)/A)}}
 for(let i=0;i<N;i++)for(let j=0;j<R;j++){const a=i*(R+1)+j,b=a+R+1;I.push(a,a+1,b,a+1,b+1,b)}
 const nb=I.length;// nose cap
 {const v=P.length;P.push([d.x0-.002,-(d.top[0]+d.bot[0])/2,0,0]);U.push(d.x0+.004,.5-(d.top[0]+d.bot[0])/2/A);for(let j=0;j<R;j++)I.push(v,j+1,j)}
 const cap=I.length,f0=P.length,X=72,Y=26;for(let i=0;i<=X;i++)for(let j=0;j<=Y;j++){const x=i/X,y=(j/Y-.5)*A,t=(x-d.x0)/span,tp=t<0||t>1?0:-at(d.top,t),bt=t<0||t>1?0:-at(d.bot,t);P.push([x,y,0,t>1?Math.min(1,(t-1)*4):Math.max(0,y-tp,bt-y)*6]);U.push(x,.5+y/A)}
 for(let i=0;i<X;i++)for(let j=0;j<Y;j++){const a=f0+i*(Y+1)+j,b=a+Y+1;I.push(a,b,a+1,a+1,b,b+1)}
 const g=new T.BufferGeometry(),n=P.length,pos=new Float32Array(n*3);P.forEach((p,i)=>pos.set([p[0]-.5,p[1],p[2]],i*3));g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(U,2));g.setIndex(I);g.computeVertexNormals();
 // soften the seam where each ring closes
 {const m=g.attributes.normal;for(let i=0;i<=N;i++){const a=i*(R+1),b=a+R;const v=new T.Vector3(m.getX(a)+m.getX(b),m.getY(a)+m.getY(b),0).normalize();m.setXYZ(a,v.x,v.y,0);m.setXYZ(b,v.x,v.y,0)}}
 const n0=new Float32Array(g.attributes.normal.array);g.addGroup(0,cap,0);g.addGroup(cap,I.length-cap,1);
 const map=TX[k],skin=new T.MeshPhysicalMaterial({map,bumpMap:map,bumpScale:1.1,roughness:.42,clearcoat:.75,clearcoatRoughness:.22,envMapIntensity:.9,side:2}),fin=new T.MeshPhysicalMaterial({map,transparent:true,alphaTest:.04,roughness:.45,clearcoat:.4,side:2,depthWrite:false,emissive:'#ffffff',emissiveMap:map,emissiveIntensity:.07});
 skin.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n diffuseColor.a=1.;')};
 const m=new T.Mesh(g,[skin,fin]);m.castShadow=true;m.frustumCulled=false;m.userData.move=1;m.renderOrder=4;
 // backbone: S pieces, each turned a little more than the last. bend(s) is the curve at s (0 nose, 1 tail tip)
 const S=48,sx=new Float32Array(S+1),sz=new Float32Array(S+1),sa=new Float32Array(S+1),PA=g.attributes.position,NA=g.attributes.normal;
 m.pose=(bend,flutter=0,t=0,head=.3)=>{let a=0,x=0,z=0;sx[0]=sz[0]=sa[0]=0;for(let i=1;i<=S;i++){a+=bend(i/S)/S;x+=Math.cos(a)/S;z+=Math.sin(a)/S;sx[i]=x;sz[i]=z;sa[i]=a}
  // hold it steady near the shoulders, so the head and tail both swing
  const hi=Math.round(head*S),ha=sa[hi],hc=Math.cos(-ha),hs=Math.sin(-ha),X0=sx[hi],Z0=sz[hi];for(let i=0;i<=S;i++){const u=sx[i]-X0,v=sz[i]-Z0;sx[i]=u*hc-v*hs+head-.5;sz[i]=u*hs+v*hc;sa[i]-=ha}
  for(let i=0;i<n;i++){const p=P[i],q=Math.max(0,Math.min(.9999,p[0]))*S,j=q|0,f=q-j,A0=sa[j]+(sa[j+1]-sa[j])*f,c=Math.cos(A0),s=Math.sin(A0);let w=p[2];if(p[3]&&flutter)w+=p[3]*flutter*.05*Math.sin(p[0]*17+p[1]*9-t*8);const ex=p[0]<0?p[0]:p[0]>1?p[0]-1:0;PA.array[i*3]=sx[j]+(sx[j+1]-sx[j])*f-s*w+ex*c;PA.array[i*3+1]=p[1];PA.array[i*3+2]=sz[j]+(sz[j+1]-sz[j])*f+c*w+ex*s;const nx=n0[i*3],nz=n0[i*3+2];NA.array[i*3]=nx*c-nz*s;NA.array[i*3+1]=n0[i*3+1];NA.array[i*3+2]=nx*s+nz*c}PA.needsUpdate=NA.needsUpdate=true};
 m.pose(()=>0);return m};
// ways a fish bends. All are functions of the clock
export const swim=(t,f=7,a=1)=>s=>a*(.5+3.4*s*s)*Math.sin(s*5.2-t*f);
export const flop=(t,f,a)=>s=>a*(1.2+2.6*Math.sin(Math.PI*Math.min(1,s*1.05)))*Math.sin(t*f-s*.9)+a*.8*s*Math.sin(t*f*2.3);
