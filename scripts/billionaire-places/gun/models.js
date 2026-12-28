import * as T from 'three';
import {light} from '../bay2/look/roomlight.js';
// The guns and the closed hands. Both files are small and made here (blender/guns.py, blender/hands.py).
// polymer, dark steel, bright steel, rubber, lens, painted metal, white dot, red dot, inside of a hole: color, roughness, metal
const KIND=[['#2c2d30',.60,.0],['#55585f',.34,.92],['#b4b2ac',.26,1],['#1d1e20',.86,0],['#23163f',.05,.9],['#5d6048',.58,.1],['#f1f1ea',.5,0],['#ff3b1a',.45,0],['#020202',1,0]];
export const glow={value:0};
let mat=null;const metal=()=>{if(mat)return mat;const m=mat=new T.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:1,envMapIntensity:1.5});m.onBeforeCompile=s=>{s.uniforms.gGlow=glow;s.vertexShader='attribute vec4 srf;varying vec4 vS;varying vec3 vO;varying vec3 vON;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vS=srf;vO=position;vON=normal;');
 s.fragmentShader=`#define CLEAN
varying vec4 vS;varying vec3 vO;varying vec3 vON;uniform float gGlow;
float gh(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float gn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(gh(i),gh(i+vec3(1,0,0)),f.x),mix(gh(i+vec3(0,1,0)),gh(i+vec3(1,1,0)),f.x),f.y),mix(mix(gh(i+vec3(0,0,1)),gh(i+vec3(1,0,1)),f.x),mix(gh(i+vec3(0,1,1)),gh(i+vec3(1,1,1)),f.x),f.y),f.z);}
`+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
  float gR=vS.x,gM=vS.y,gA=vS.w,near=1.-smoothstep(.5,2.2,length(vViewPosition)),n1=gn(vO*vec3(260.,260.,90.)),n2=gn(vO*55.),n3=gn(vO*vec3(1400.,1400.,160.));
  // edges rubbed down to bare metal, more where hands and holsters touch, and a little dust in the corners
  float wear=smoothstep(.42,.95,vS.z*(.45+.75*n1)+(n2-.5)*.35*vS.z)*step(.3,gM);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.41,.40),wear*.75);diffuseColor.rgb*=.86+.28*n2;if(gM<.3)diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.9+.012,vS.z*.45);
  diffuseColor.rgb*=mix(.35,1.,gA);diffuseColor.rgb+=vec3(.030,.026,.020)*(1.-gA)*n2*(1.-gM);`)
 .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(gR+(n1-.5)*.16+(n3-.5)*.14*near*gM-wear*.12,.04,1.);')
 .replace('#include <metalnessmap_fragment>','float metalnessFactor=max(gM,wear*.9);')
 .replace('#include <normal_fragment_maps>',`{float g=gR>.8?gn(vO*vec3(900.))*1.5:gR>.55&&gM<.3?gn(vO*vec3(2100.)):n3*.35;float a=near*(gR>.8?.00042:.00016);vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition),r1=cross(dy,normal),r2=cross(normal,dx);float dt=dot(dx,r1);vec3 q=sign(dt)*(dFdx(g*a)*r1+dFdy(g*a)*r2);normal=normalize(abs(dt)*normal-q);}`)
 .replace('#include <aomap_fragment>','reflectedLight.indirectDiffuse*=gA;reflectedLight.indirectSpecular*=mix(.25,1.,gA);')
 .replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=vec3(1.,.55,.2)*gGlow*(diffuseColor.rgb*2.+.04)*smoothstep(-.1,.7,vO.z);')};
 m.customProgramCacheKey=()=>'gun1';return light(m)};
const get=async(url,n=4)=>{for(;;){try{const r=await fetch(url);if(!r.ok)throw r.status;return await r.arrayBuffer()}catch(e){if(!--n)throw e;await new Promise(f=>setTimeout(f,900))}}},open=b=>{const n=new DataView(b).getUint32(0,true);return[JSON.parse(new TextDecoder().decode(new Uint8Array(b,4,n))),4+n]};
let all=null;export const loadGuns=base=>all??=(async()=>{const[g,h]=await Promise.all([get(base+'guns.bin?v=1'),get(base+'hands.bin?v=1')]),[H,o]=open(g),geo={},c=new T.Color(),K=KIND.map(k=>[...c.set(k[0]).toArray(),k[1],k[2]]);
 for(const k in H){const[v,i,p,n,m,w,a,x]=H[k],q=new T.BufferGeometry(),M=new Uint8Array(g,o+m,v),We=new Uint8Array(g,o+w,v),A=new Uint8Array(g,o+a,v),C=new Float32Array(v*3),S=new Float32Array(v*4);for(let j=0;j<v;j++){const r=K[M[j]];C.set(r.slice(0,3),j*3);S.set([r[3],r[4],We[j]/255,A[j]/255],j*4)}
  q.setAttribute('position',new T.BufferAttribute(Float32Array.from(new Int16Array(g,o+p,v*3),z=>z/20000),3));q.setAttribute('normal',new T.BufferAttribute(new Int8Array(g,o+n,v*3),3,true));q.setAttribute('color',new T.BufferAttribute(C,3));q.setAttribute('srf',new T.BufferAttribute(S,4));q.setIndex(new T.BufferAttribute(new Uint16Array(g,o+x,i),1));q.computeBoundingSphere();geo[k]=q}
 const[F,o2]=open(h),fist=[];for(const k in F.pose){const[n,i,p,a]=F.pose[k];fist.push([new Uint16Array(h,o2+i,n),new Int16Array(h,o2+p,n*3),new Int8Array(h,o2+a,n*3)])}
 // one gun, with its moving parts apart
 const make=fam=>{const G=new T.Group(),P={};for(const k in geo)if(k.startsWith(fam)){const m=P[k.slice(fam.length+1)||'body']=new T.Mesh(geo[k],metal());m.userData.keep=1;m.frustumCulled=false;m.castShadow=m.receiveShadow=false;G.add(m)}G.userData.P=P;return G};
 // the same body with both hands closed
 const close=g=>{const q=new T.BufferGeometry();for(const k in g.attributes)q.setAttribute(k,g.attributes[k]);q.setIndex(g.index);q.boundingSphere=g.boundingSphere;const P=g.attributes.position.clone(),N=g.attributes.normal.clone();for(const[I,A,B]of fist)for(let j=0;j<I.length;j++){P.setXYZ(I[j],A[j*3]/1e4,A[j*3+1]/1e4,A[j*3+2]/1e4);N.array.set([B[j*3],B[j*3+1],B[j*3+2]],I[j]*3)}q.setAttribute('position',P);q.setAttribute('normal',N);return q};
 const fit={};for(const k in F.fit){const a=F.fit[k];fit[k]={q:new T.Quaternion(a[0],a[1],a[2],a[3]),p:new T.Vector3(a[4],a[5],a[6])}}
 return{make,close,fit,brass:geo.case}})();
