import {DU} from '../billionaire-places/bay2/look/daytime.js';
import * as T from 'three';
import {makeSea,N,CELL} from './sea.mjs';
import {swell,swellGLSL,churn,slide} from './swell.mjs';
import {makeWake,makeWind,M,STEP,REACH} from './wake.mjs';
// Hands the moving water in sea.mjs to the picture. Waves tip the light on the water, docks and moored boats ride on it.
const data=new Float32Array(N*N*4),map=new T.DataTexture(data,N,N,T.RGBAFormat,T.FloatType);map.minFilter=map.magFilter=T.NearestFilter;map.generateMipmaps=false;map.needsUpdate=true;
const U={seaMap:{value:map},seaBox:{value:new T.Vector4(0,0,1/CELL,0)},
 // somebody in the water: where, how much they stir it, and a clock for the small rings that are too fine for the square above
 swimAt:{value:new T.Vector4(0,0,0,0)},
 // where the surface itself moves: around whom, whether it does, and the clock of the wind waves
 liftAt:{value:new T.Vector4(0,0,0,0)},liftMap:{value:null},
 // the big waves of wake.mjs, and how hard the wind blows
 wakeMap:{value:null},wakeBox:{value:new T.Vector4(0,0,1/STEP,0)},windNow:{value:0},
 // the swimmer's own picture, for the water to show him through (sunken.js)
 bodyMap:{value:null},bodyDep:{value:null},bodyP:{value:new T.Matrix4()},bodyNf:{value:new T.Vector2(.1,1e4)},bodyAt:{value:new T.Vector3()},bodyLit:{value:1}};
export const sunken=U;
const big=new Float32Array(M*M*4),bigMap=new T.DataTexture(big,M,M,T.RGBAFormat,T.FloatType);bigMap.minFilter=bigMap.magFilter=T.NearestFilter;bigMap.needsUpdate=true;U.wakeMap.value=bigMap;
// foam, in blue
const free=new Uint8Array(N*N*4),freeMap=new T.DataTexture(free,N,N);freeMap.minFilter=freeMap.magFilter=T.LinearFilter;U.liftMap.value=freeMap;
// No trough gets deeper than DIP
const DIP=.8,soft=h=>h<0?h/(1-h/DIP):h;
const IN=40,OUT=60; // full height this close, flat from here on
export const liftGLSL=swellGLSL+`
uniform sampler2D liftMap; uniform highp vec4 liftAt; uniform highp float windNow;
float liftSoft(float h){return h<0.?h/(1.-h*${(1/DIP).toFixed(4)}):h;}
float liftNear(vec2 p){return liftAt.z*(1.-smoothstep(${IN}.,${OUT}.,distance(p,liftAt.xy)));}
// how freely the water moves so many metres from a bank or dock: x for boat waves, y for wind waves
vec2 liftFree(float far){return vec2(smoothstep(.3,2.6,far),smoothstep(.6,6.5,far));}
float liftFoam(vec2 p){vec2 q=(p-seaBox.xy)*seaBox.z/${N}.,e=min(q,1.-q);return texture2D(liftMap,q).b*liftAt.z*smoothstep(0.,.1,min(e.x,e.y));}
float liftOf(vec2 p){float k=liftNear(p);if(k<=0.)return 0.;vec4 w=wakeAt(p);vec2 o=liftFree(w.w);return liftSoft(k*(o.x*(seaAt(p).z+w.z)+o.y*windNow*swell(p,liftAt.w).x));}
`;
// the bay's own water, told to us by surface.js: its material, and how to make one like it for the moving part
export const river={m:null,twin:null};
// slope across, slope along, water height and dock height at a place in the world. Nothing outside the square
export const seaAt=`
uniform highp sampler2D seaMap; uniform highp vec4 seaBox;
vec4 seaAt(vec2 p){
  if(seaBox.w<.5)return vec4(0.);
  vec2 q=(p-seaBox.xy)*seaBox.z-.5,e=min(q,vec2(${N-2}.)-q);
  float edge=clamp(min(e.x,e.y)*.2,0.,1.);
  if(edge<=0.)return vec4(0.);
  ivec2 i=ivec2(floor(q));vec2 f=fract(q);
  return mix(mix(texelFetch(seaMap,i,0),texelFetch(seaMap,i+ivec2(1,0),0),f.x),mix(texelFetch(seaMap,i+ivec2(0,1),0),texelFetch(seaMap,i+ivec2(1,1),0),f.x),f.y)*edge;
}
`;
// the same for the big waves, with metres to the closest bank or dock last
export const wakeGLSL=`
uniform highp sampler2D wakeMap; uniform highp vec4 wakeBox;
vec4 wakeAt(vec2 p){
  if(wakeBox.w<.5)return vec4(0.);
  vec2 q=(p-wakeBox.xy)*wakeBox.z-.5;
  if(q.x<0.||q.y<0.||q.x>${M-1}.||q.y>${M-1}.)return vec4(0.);
  ivec2 i=ivec2(floor(q));vec2 f=fract(q);
  return mix(mix(texelFetch(wakeMap,i,0),texelFetch(wakeMap,i+ivec2(1,0),0),f.x),mix(texelFetch(wakeMap,i+ivec2(0,1),0),texelFetch(wakeMap,i+ivec2(1,1),0),f.x),f.y);
}
`;
export const seaUniforms=s=>Object.assign(s.uniforms,U);
const ride=(m,name,code)=>{if(m.userData.sea)return m;m.userData.sea=name;const was=m.onBeforeCompile,own=Object.prototype.hasOwnProperty.call(m,'customProgramCacheKey')?m.customProgramCacheKey:null,key=(own?own.call(m):was.toString())+name;
 m.onBeforeCompile=(s,r)=>{was.call(m,s,r);seaUniforms(s);s.vertexShader=seaAt+wakeGLSL+MOOR+s.vertexShader.replace('#include <project_vertex>',code+'\n#include <project_vertex>')};m.customProgramCacheKey=()=>key;return m};
const MOOR='float moorWake(vec2 p){vec4 w=wakeAt(p);return w.z*smoothstep(.3,2.6,w.w+1.2);}\n';
const PLACE=`vec4 seaPos=vec4(transformed,1.);
 #ifdef USE_INSTANCING
  seaPos=instanceMatrix*seaPos;
 #endif
 seaPos=modelMatrix*seaPos;`;
// Docks: everything on a section goes up and down with it. The pipes it slides on are driven into the bed and stay (see fixed)
export const afloat=m=>{ride(m,'afloat',`{${PLACE}
 float seaHold=1.-smoothstep(2.2,5.,seaPos.y);
 #if defined(USE_COLOR)||defined(USE_COLOR_ALPHA)
  if(vColor.r>4.){vColor.r-=8.;seaHold=0.;}
  seaLamp=0.;if(vColor.g>4.){vColor.g-=8.;seaLamp=1.;}
 #endif
 transformed.y+=seaAt(seaPos.xz).a*seaHold;}`);
 // the caps of the power posts light up at dusk
 if(m.vertexColors){const was=m.onBeforeCompile;m.onBeforeCompile=(s,r)=>{was.call(m,s,r);s.uniforms.nk=DU.night;s.vertexShader='varying float seaLamp;\n'+s.vertexShader;s.fragmentShader='uniform float nk;varying float seaLamp;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance+=vec3(1.,.72,.38)*seaLamp*nk*2.6;')}}
 return m};
// marks a shape that must not move with the dock. Read back above
// marks a lamp, read back above too
export const glowing=g=>{const c=g.attributes.color;for(let i=0;i<c.count;i++)c.setY(i,c.getY(i)+8);return g};
export const fixed=g=>{const c=g.attributes.color;for(let i=0;i<c.count;i++)c.setX(i,c.getX(i)+8);return g};
// Moored boats: lifted by the water at the bow and at the stern
export const moored=m=>ride(m,'moored3',`
 #ifdef USE_INSTANCING
 {vec4 seaO=modelMatrix*instanceMatrix[3];vec2 seaAx=(modelMatrix*vec4(instanceMatrix[2].xyz,0.)).xz*2.2;
 transformed.y+=mix(seaAt(seaO.xz-seaAx).z+moorWake(seaO.xz-seaAx),seaAt(seaO.xz+seaAx).z+moorWake(seaO.xz+seaAx),clamp(position.z/4.4+.5,-.3,1.3));}
 #endif`);

// The sheet of water around the player, fine enough to bend. The big flat one is cut away underneath it
const sheet=root=>{let big=null;root.traverse(o=>{if(o.isMesh&&o.material===river.m)big=o});if(!big)return null;
 // fine close by, coarser farther out. Every line of it falls on the same 1.6 m grid, so nothing shimmers as it follows you
 const line=[];for(let x=0;x<OUT+2.4;x+=x<12.7?.4:x<28.7?.8:1.6)line.push(x);const row=[...line.slice(1).reverse().map(x=>-x),...line],n=row.length-1,g=new T.PlaneGeometry(1,1,n,n).rotateX(-Math.PI/2),q=g.attributes.position;for(let j=0;j<=n;j++)for(let i=0;i<=n;i++)q.setXYZ(j*(n+1)+i,row[i],0,row[j]);const m=new T.Mesh(g,river.twin());
 m.position.copy(big.position);m.renderOrder=big.renderOrder;m.receiveShadow=true;m.frustumCulled=false;m.userData.water=m.userData.move=1;m.visible=false;big.parent.add(m);return{m,at:m.material.userData.patchAt.value}};
export function startSea(W,root){
 const S=makeSea(W.wet,W.dock),P=root&&river.m?sheet(root):null;let still=0,left=0,flat=true;const K=makeWake(W.wet,W.dock),wind=makeWind();let moved=-1,was=0;
 const raw=S.water,white=new Float32Array(N*N);let bx=0,bz=0,frothy=false;W.sea=S;S.wind=wind;S.wake=K;U.windNow.value=wind.now;const step=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
 // the height of the water as it is drawn. calm: leave out the waves boats and people make
 const rise=(x,z,calm)=>{const a=U.liftAt.value,q=Math.min(1,Math.max(0,(Math.hypot(x-a.x,z-a.y)-IN)/(OUT-IN))),k=1-q*q*(3-2*q);if(k<=0)return 0;const far=K.at(K.far,x,z);return soft(k*(step(.3,2.6,far)*(K.at(K.h,x,z)+(calm?0:raw(x,z)))+(wind.now?step(.6,6.5,far)*wind.now*swell(x,z,a.w)[0]:0)))};
 S.water=(x,z)=>flat?raw(x,z):rise(x,z);
 // how a hull lies on the wind waves: up, bow up, and over to one side. null while the water is drawn flat
 S.lie=(x,z,yaw,w,l)=>{if(flat)return null;const s=Math.sin(yaw),c=Math.cos(yaw),h=(u,q)=>rise(x+c*u+s*q,z-s*u+c*q,true),b=h(0,-l*.7),a=h(0,l*.7),p=h(-w*.8,0),r=h(w*.8,0);return[(a+b+p+r)/4,(b-a)/(1.4*l),(r-p)/(1.6*w)]};
 // where: who the water travels with. boat: the one being driven. feet: a person standing on a dock
 S.swimmer=(x,z,much,dt)=>{const q=U.swimAt.value;q.x=x;q.y=z;q.z+=(much-q.z)*Math.min(1,dt*(much>q.z?6:1.4));if(q.z<.004&&!much)q.z=0;q.w=(q.w+dt)%628.3185};
 S.tick=(dt,where,boat,feet,light,body)=>{S.center(where.x,where.z);flat=light||!P;{const a=U.liftAt.value;a.set(where.x,where.z,flat?0:1,(a.w+dt)%3600);if(P){P.m.visible=!flat;U.windNow.value=wind.step(dt);if(flat)U.wakeBox.value.w=0;else{if((bx!==S.x||bz!==S.z)&&frothy)slide(white,N,Math.round((S.x-bx)/CELL),Math.round((S.z-bz)/CELL));bx=S.x;bz=S.z;K.center(where.x,where.z);K.step(Math.min(dt,.12),boat);if(K.busy||was||moved!==K.moved){K.pack(big);bigMap.needsUpdate=true}was=K.busy;moved=K.moved;U.wakeBox.value.set(K.x,K.z,1/STEP,1);const had=frothy;frothy=churn(white,N,CELL,S.x,S.z,boat,dt);if(frothy||had){for(let k=0;k<N*N;k++)free[k*4+2]=S.kind[k]===1?white[k]*255:0;freeMap.needsUpdate=true}P.at.set(Math.round(where.x/1.6)*1.6,Math.round(where.z/1.6)*1.6);P.m.position.x=P.at.x;P.m.position.z=P.at.y;P.m.updateMatrix();P.m.updateMatrixWorld(true)}}}const most=light?2:4;if(body)for(const q of body.pokes||[])S.poke(...q);left=Math.min(left+dt,most/40);const n=Math.min(most,Math.max(1,Math.round(left*60))),h=Math.min(1/40,left/n);for(let i=0;i<n;i++)S.step(h,{boat:boat&&{...boat,x:boat.x-Math.sin(boat.yaw)*boat.v*h*(i+1-n),z:boat.z-Math.cos(boat.yaw)*boat.v*h*(i+1-n)},feet,body});left=0;
  U.seaBox.value.set(S.x,S.z,1/CELL,1);
  if(S.busy<2e-4&&!S.docks&&still++>2)return;if(S.busy>=2e-4||S.docks)still=0;S.pack(data);map.needsUpdate=true};
 S.rest=()=>{flat=true;if(P)P.m.visible=false;U.liftAt.value.z=0;U.wakeBox.value.w=0;U.seaBox.value.w=0;U.swimAt.value.z=0};
 return S}
