import {away} from '../lod.js';
import * as T from 'three';
// Light inside the rooms. bake.py follows light from every lamp, lit sign, cooler and window as it bounces around each room and
// stores how much arrives at points 40 cm apart (rooms.webp). Everything in a room looks its light up there, so corners, shelves
// and people sit in the same light. Shiny things also reflect a picture of the room taken from its middle.
export const GRID={nx:96,ny:13,nz:48,s:.4,max:3.2};
export const RU={A:{value:null},B:{value:null},RM:{value:Array.from({length:13},()=>new T.Vector4(1e6,1e6,1,0))},RD:{value:Array.from({length:13},()=>new T.Vector4(0,0,0,0))},ry:{value:0},on:{value:0},env:{value:null},eb:{value:new T.Vector4(1e6,0,0,0)},ec:{value:new T.Vector4(1,0,1,1)}};
const blank=()=>{const t=new T.Data3DTexture(new Uint8Array([90,90,90,255]),1,1,1);t.needsUpdate=true;return t};RU.A.value=blank();RU.B.value=blank();
export const setRooms=L=>L.forEach((r,i)=>{RU.RM.value[i].set(r.x,r.z,Math.cos(r.ry),Math.sin(r.ry));RU.RD.value[i].set(r.W,r.H,r.lightIndex??i,1)});
// someone is standing in a room that is still dark: finish the light first, a pause costs a whole frame
export const hurry={on:false};
export const loadRooms=async(base,r,tries=3)=>{const{nx,nz}=GRID,{A,B,H}=await away('rooms',{url:new URL(base+'rooms.webp?v=70',location.href).href,nx,nz}).catch(async e=>{if(tries<2)throw e;await new Promise(f=>setTimeout(f,900));return null})||{};if(!A)return loadRooms(base,r,tries-1);const g=r.getContext(),STEP=12;
 const mk=async d=>{const t=new T.Data3DTexture(d,nx,nz,H);t.minFilter=t.magFilter=T.LinearFilter;t.unpackAlignment=1;t.generateMipmaps=false;t.source.dataReady=false;t.needsUpdate=true;r.initTexture(t);let at=0;for(let k=0;k<H;k+=STEP){if(performance.now()-at>(hurry.on?70:0)){await new Promise(f=>setTimeout(f,12));at=performance.now()}const n=Math.min(STEP,H-k);r.state.activeTexture(g.TEXTURE0);r.state.bindTexture(g.TEXTURE_3D,r.properties.get(t).__webglTexture);g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,false);g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);g.pixelStorei(g.UNPACK_ALIGNMENT,1);g.pixelStorei(g.UNPACK_ROW_LENGTH,0);g.texSubImage3D(g.TEXTURE_3D,0,0,0,k,nx,nz,n,g.RGBA,g.UNSIGNED_BYTE,d.subarray(k*nx*nz*4,(k+n)*nx*nz*4))}r.state.unbindTexture();return t};
 const a=await mk(A),b=await mk(B);RU.A.value=a;RU.B.value=b;RU.on.value=1;RU.slices=H};
export const VERT=`uniform vec4 RM[13],RD[13];uniform float ry;varying vec3 vRP;varying mat3 vRT;flat varying vec4 vRD;`;
export const VMAIN=`{vec4 wp=modelMatrix*
#ifdef USE_INSTANCING
 instanceMatrix*
#endif
 vec4(transformed,1.);vRD=vec4(0.);vRP=vec3(0.);vRT=mat3(1.);for(int i=0;i<13;i++){if(RD[i].w<.5)break;vec2 a=wp.xz-RM[i].xy;float c=RM[i].z,s=RM[i].w;vec2 l=vec2(a.x*c-a.y*s,a.x*s+a.y*c);if(abs(l.x)<RD[i].x*.5+.7&&abs(l.y)<9.7){vRD=RD[i];vRP=vec3(l.x,wp.y-ry,l.y);vRT=mat3(c,0.,s,0.,1.,0.,-s,0.,c);break;}}}`;
export const FRAGL=`#define RL
uniform mediump sampler3D rA,rB;uniform float rOn,rS;varying vec3 vRP;varying mat3 vRT;flat varying vec4 vRD;uniform samplerCube rE;uniform vec4 rEB,rEC;
vec3 roomE(vec3 p,vec3 n){vec3 g=vec3(p.x/${GRID.s}+${GRID.nx/2}.,clamp((p.y-.12)/${GRID.s},.0,${GRID.ny-1}.)+vRD.z*${GRID.ny}.+.5,p.z/${GRID.s}+${GRID.nz/2}.);vec3 u=vec3(g.x/${GRID.nx}.,g.z/${GRID.nz}.,g.y/rS);vec3 a=texture(rA,u).rgb;a*=a*${GRID.max.toFixed(1)};vec3 d=texture(rB,u).rgb*4.-2.;return a*max(.06,1.+1.15*dot(d,n));}
// the room as seen from its middle, shifted so a reflection lands on the right spot of the walls
vec3 roomR(vec3 p,vec3 r,float rough){vec3 h=vec3(vRD.x*.5,vRD.y,9.),a=(vec3(h.x,h.y,h.z)-p)/r,b=(vec3(-h.x,0.,-h.z)-p)/r,m=max(a,b);float t=min(min(m.x,m.y),m.z);vec3 q=p+r*t-vec3(0.,1.7,0.);return textureLod(rE,vec3(q.x,q.y,q.z),rough*7.).rgb;}`;
// puts the stored light in place of the open sky's light, for one kind of surface. wet: how strongly it mirrors the room
export const inRoom=(s,k='1.')=>{Object.assign(s.uniforms,{RM:RU.RM,RD:RU.RD,ry:RU.ry,rA:RU.A,rB:RU.B,rOn:RU.on,rS:{get value(){return RU.slices||1}},rE:RU.env,rEB:RU.eb,rEC:RU.ec});
 s.fragmentShader=s.fragmentShader.replace('#include <lights_fragment_maps>',`#include <lights_fragment_maps>
 if(vRD.w>.5){vec3 wn=normalize(vRT*inverseTransformDirection(normal,viewMatrix)),wv=vRT*inverseTransformDirection(normalize(-vViewPosition),viewMatrix);vec3 E=roomE(vRP+wn*.14,wn);irradiance=E*PI*${k};iblIrradiance=vec3(0.);
  vec3 R=reflect(wv,wn);radiance=rEB.w>.5&&abs(rEB.x-vRD.z)<.5?roomR(vRP,R,material.roughness):E*.55;}`)};
export const light=(m,k)=>{if(m.userData.lit2)return m;m.userData.lit2=1;const f=m.onBeforeCompile,q=m.customProgramCacheKey;m.onBeforeCompile=(s,r)=>{f&&f.call(m,s,r);s.vertexShader=VERT+'\n'+s.vertexShader.replace('#include <project_vertex>',VMAIN+'\n#include <project_vertex>');s.fragmentShader=FRAGL+'\n'+s.fragmentShader;inRoom(s,k)};const o=Object.prototype.hasOwnProperty.call(m,'customProgramCacheKey')?q:()=>'';m.customProgramCacheKey=()=>'room'+(k||'')+o.call(m);return m};
// everything under o that is not lit by the room yet
export const lightAll=o=>o.traverse(q=>{for(const m of q.isMesh?[].concat(q.material):[])if(m.isMeshStandardMaterial&&!m.userData.room){m.userData.room=1;light(m);m.needsUpdate=true}});
// a picture of the room for reflections: taken once, when you come near it. It is lined up with the room, not with north
const none=(()=>{const c=document.createElement('canvas');c.width=c.height=1;const t=new T.CubeTexture([c,c,c,c,c,c]);t.needsUpdate=true;return t})();RU.env.value=none;
// One broken pixel (a number that is not a number) would be smeared over every reflection in the room, so the picture is copied without them
let rt=null,eye=null,raw=null,wash=null,ws=null;export const snap=(renderer,scene,G,slot)=>{if(!rt){rt=new T.WebGLCubeRenderTarget(256,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,type:T.HalfFloatType});raw=new T.WebGLCubeRenderTarget(256,{type:T.HalfFloatType,generateMipmaps:false});eye=new T.CubeCamera(.08,90,raw);wash=new T.CubeCamera(.1,10,rt);ws=new T.Scene();ws.add(new T.Mesh(new T.SphereGeometry(2,48,32),new T.ShaderMaterial({uniforms:{a:{value:raw.texture}},side:T.BackSide,depthTest:false,depthWrite:false,vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 d;uniform samplerCube a;void main(){vec3 c=textureCube(a,d).rgb;for(int i=0;i<3;i++)if(!(c[i]>=0.&&c[i]<40.))c[i]=0.;gl_FragColor=vec4(c,1.);}'})));eye.position.y=1.7}
 RU.env.value=none;RU.eb.value.w=0;G.add(eye);G.updateMatrixWorld(true);const a=renderer.shadowMap.autoUpdate,f=scene.fog,f0=f.near,f1=f.far;renderer.shadowMap.autoUpdate=false;f.near=1e7;f.far=2e7;eye.update(renderer,scene);wash.update(renderer,ws);renderer.shadowMap.autoUpdate=a;f.near=f0;f.far=f1;G.remove(eye);RU.env.value=rt.texture;RU.eb.value.set(slot,0,0,1)};
