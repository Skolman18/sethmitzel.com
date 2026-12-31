import {DU} from '../billionaire-places/bay2/look/daytime.js';
import * as T from 'three';
import {makeSea,N,CELL} from './sea.mjs';
// Hands the moving water in sea.mjs to the picture. Waves tip the light on the water, docks and moored boats ride on it.
const data=new Float32Array(N*N*4),map=new T.DataTexture(data,N,N,T.RGBAFormat,T.FloatType);map.minFilter=map.magFilter=T.NearestFilter;map.generateMipmaps=false;map.needsUpdate=true;
const U={seaMap:{value:map},seaBox:{value:new T.Vector4(0,0,1/CELL,0)},
 // somebody in the water: where, how much they stir it, and a clock for the small rings that are too fine for the square above
 swimAt:{value:new T.Vector4(0,0,0,0)}};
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
export const seaUniforms=s=>Object.assign(s.uniforms,U);
const ride=(m,name,code)=>{if(m.userData.sea)return m;m.userData.sea=name;const was=m.onBeforeCompile,own=Object.prototype.hasOwnProperty.call(m,'customProgramCacheKey')?m.customProgramCacheKey:null,key=(own?own.call(m):was.toString())+name;
 m.onBeforeCompile=(s,r)=>{was.call(m,s,r);seaUniforms(s);s.vertexShader=seaAt+s.vertexShader.replace('#include <project_vertex>',code+'\n#include <project_vertex>')};m.customProgramCacheKey=()=>key;return m};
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
export const moored=m=>ride(m,'moored',`
 #ifdef USE_INSTANCING
 {vec4 seaO=modelMatrix*instanceMatrix[3];vec2 seaAx=(modelMatrix*vec4(instanceMatrix[2].xyz,0.)).xz*2.2;
 transformed.y+=mix(seaAt(seaO.xz-seaAx).z,seaAt(seaO.xz+seaAx).z,clamp(position.z/4.4+.5,-.3,1.3));}
 #endif`);

export function startSea(W){
 const S=makeSea(W.wet,W.dock);let still=0,left=0;
 // where: who the water travels with. boat: the one being driven. feet: a person standing on a dock
 S.swimmer=(x,z,much,dt)=>{const q=U.swimAt.value;q.x=x;q.y=z;q.z+=(much-q.z)*Math.min(1,dt*(much>q.z?6:1.4));if(q.z<.004&&!much)q.z=0;q.w=(q.w+dt)%628.3185};
 S.tick=(dt,where,boat,feet,light,body)=>{S.center(where.x,where.z);const most=light?2:4;if(body)for(const q of body.pokes||[])S.poke(...q);left=Math.min(left+dt,most/40);const n=Math.min(most,Math.max(1,Math.round(left*60))),h=Math.min(1/40,left/n);for(let i=0;i<n;i++)S.step(h,{boat:boat&&{...boat,x:boat.x-Math.sin(boat.yaw)*boat.v*h*(i+1-n),z:boat.z-Math.cos(boat.yaw)*boat.v*h*(i+1-n)},feet,body});left=0;
  U.seaBox.value.set(S.x,S.z,1/CELL,1);
  if(S.busy<2e-4&&!S.docks&&still++>2)return;if(S.busy>=2e-4||S.docks)still=0;S.pack(data);map.needsUpdate=true};
 S.rest=()=>{U.seaBox.value.w=0;U.swimAt.value.z=0};
 return S}
