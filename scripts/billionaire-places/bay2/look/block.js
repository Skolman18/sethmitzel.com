import * as T from 'three';
import {fetchPic} from '../../pics.js';
import {LITE,GFX} from '../../lite.js';
import {DU} from './daytime.js';
// One block, the harbor plaza around Beer & Fish, at film quality: sunlight that has bounced off the ground and walls (traced by block.c,
// stored in real/block.webp), reflections of what is really around you, sun glowing through the umbrellas, and wear and dirt.
// It is written into the page's one surface program, so everything standing there gets it: buildings, cars, people, guns. Outside the block it does nothing.
export const BOX={x0:929,x1:1029,z0:-772,z1:-644,y0:5.5,ground:5.2,NX:100,NY:12,NZ:128,sy:.8,max:1.6};
const blank3=()=>{const t=new T.Data3DTexture(new Uint8Array([120,120,130,255]),1,1,1);t.needsUpdate=true;return t},blank2=()=>{const t=new T.DataTexture(new Uint8Array([128,128,0,255]),1,1);t.needsUpdate=true;return t},blankC=()=>{const c=document.createElement('canvas');c.width=c.height=1;const t=new T.CubeTexture([c,c,c,c,c,c]);t.needsUpdate=true;return t};
export const BU={bA:{value:blank3()},bB:{value:blank3()},bN:{value:blank2()},bE:{value:blankC()},bZ:{value:0},bY:{value:0},bR:{value:0},bK:DU.bounce};
const f=n=>'('+n.toFixed(2)+')',GL=`
uniform mediump sampler3D bA,bB;uniform sampler2D bN;uniform samplerCube bE;uniform float bZ,bY,bR;uniform vec3 bK;varying vec3 vBw;float bW=0.;vec3 bP=vec3(0.),bGn=vec3(0.,1.,0.);
float blkW(vec3 p){vec2 a=min(p.xz-vec2(${f(BOX.x0+1)},${f(BOX.z0+1)}),vec2(${f(BOX.x1-1)},${f(BOX.z1-1)})-p.xz);return smoothstep(0.,13.,min(a.x,a.y))*(1.-smoothstep(14.,20.,p.y));}
vec3 blkE(vec3 p,vec3 n){vec3 u=vec3((p.x-${f(BOX.x0)})/${f(BOX.NX)},(p.z-${f(BOX.z0)})/${f(BOX.NZ)},((p.y-${f(BOX.y0)})/${f(BOX.sy)}+.5)/${f(BOX.NY)});vec3 a=texture(bA,u).rgb;a*=a*${f(BOX.max)}*bK;return a*max(.12,1.+dot(texture(bB,u).rgb*4.-2.,n));}
float bh(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
`,COLOR=`
 #ifdef RL
 if(vRD.w<.5)
 #endif
 {bP=vBw-vec3(0.,bY,0.);bW=bZ*blkW(bP);}
 #ifndef CLEAN
 if(bW>.01&&diffuseColor.a>.6){
 #ifdef FLAT_SHADED
  bGn=normalize(cross(dFdx(vBw),dFdy(vBw)));
 #else
  bGn=normalize(inverseTransformDirection(normalize(vNormal),viewMatrix));
 #endif
  float up=abs(bGn.y),h=bP.y-${f(BOX.ground)},nr=1.-smoothstep(16.,60.,length(vViewPosition));vec3 c=diffuseColor.rgb;
  if(up>.8&&h<.45&&bGn.y>0.){vec2 w=bP.xz;float a=texture2D(bN,w/31.).r,b=texture2D(bN,w/6.3+.17).g,d=texture2D(bN,w/1.9+.6).r,st=smoothstep(.50,.74,a*.6+b*.5),k=texture2D(bN,w/8.5+.4).b;
   c*=mix(1.,.76,st)*(.90+.20*d)*(1.-.15*k*k*nr);c=mix(c,c*vec3(1.03,.99,.92),smoothstep(.4,.7,b)*.45);
   // drink spills, gum and scuffs, and a dark line in the joint along the walls
   vec2 id=floor(w/1.7),q=fract(w/1.7)-.5-(vec2(bh(id),bh(id+7.))-.5)*.7;float r=.025+.10*bh(id+3.)*bh(id+5.),s=smoothstep(r,r*.72,length(q*vec2(1.,.8+.5*bh(id+9.)))+.05*(d-.5))*step(.62,bh(id+1.));c*=1.-.34*s*nr;
   float oc=clamp(dot(blkE(bP+vec3(0.,.45,0.),vec3(0.,1.,0.)),vec3(.33))/.40,0.,1.);c*=mix(.72,1.,smoothstep(.25,.9,oc));}
  else if(up<.75){float along=dot(bP,normalize(vec3(-bGn.z,0.,bGn.x)+vec3(1e-4,0.,0.))),a=texture2D(bN,vec2(along,bP.y)/5.7).r,sp=exp(-max(h,0.)*2.6)*smoothstep(.15,.7,a+.25),run=smoothstep(.52,.86,texture2D(bN,vec2(along/1.3,bP.y/21.)).g+.12*a)*smoothstep(.3,2.5,h);
   c=mix(c,vec3(.30,.255,.195)*(.5+dot(c,vec3(.6))),sp*.55);
   #ifndef CLOTH
   c*=1.-.13*run;
   #endif
   c*=.90+.20*a;{float dk=1.-smoothstep(.0,.07,dot(c,vec3(.33)));c*=1.+2.1*dk;c+=vec3(.0075,.0065,.0055)*a*dk;}}
  else if(bGn.y>0.)c=mix(c,vec3(.42,.38,.31),.10*smoothstep(.35,.7,texture2D(bN,bP.xz/2.3).r));
  diffuseColor.rgb=mix(diffuseColor.rgb,c,bW);}
 #endif`,ROUGH=`
 #ifndef CLEAN
 if(bW>.01)roughnessFactor=clamp(roughnessFactor+bW*(texture2D(bN,(bP.xz+bP.yy*.7)/1.7).r-.5)*.34*min(1.,roughnessFactor*3.),.03,1.);
 #endif`,LIT=`
 if(bW>.01){vec3 wn=normalize(inverseTransformDirection(normal,viewMatrix));vec3 E=blkE(bP+wn*.62,wn);irradiance=mix(irradiance,E*PI,bW);iblIrradiance*=1.-bW;
  float oc=clamp(dot(E,vec3(.33))/.42,.10,1.);vec3 R=reflect(inverseTransformDirection(normalize(-vViewPosition),viewMatrix),wn);
  if(bR>.5&&material.roughness<.62){vec3 L=textureLod(bE,R,material.roughness*7.5).rgb;L=min(max(L,vec3(0.)),vec3(9.));radiance=mix(radiance,mix(L,E,smoothstep(.40,.62,material.roughness)),bW);
   #ifdef USE_CLEARCOAT
   {vec3 cn=normalize(inverseTransformDirection(clearcoatNormal,viewMatrix)),cR=reflect(inverseTransformDirection(normalize(-vViewPosition),viewMatrix),cn);clearcoatRadiance=mix(clearcoatRadiance,min(max(textureLod(bE,cR,material.clearcoatRoughness*7.5).rgb,vec3(0.)),vec3(9.)),bW);}
   #endif
  }else radiance*=mix(1.,oc,bW);}`,THRU=`
 #ifdef CLOTH
 #if NUM_DIR_LIGHTS>0
 if(bW>.01&&bP.y>${f(BOX.ground+1.9)})totalEmissiveRadiance+=bW*diffuseColor.rgb*directionalLights[0].color*.3183*.55*max(0.,-dot(normal,directionalLights[0].direction));
 #endif
 #endif`;
// into the one program that all lit surfaces share, before any of them is made
{const P=T.ShaderLib.physical,put=(k,a,b)=>{if(!P[k].includes(a))throw new Error('block '+a);P[k]=P[k].replace(a,b)};
 put('vertexShader','#include <common>','#include <common>\nvarying vec3 vBw;');put('vertexShader','#include <fog_vertex>',`#include <fog_vertex>
 {vec4 bq=vec4(transformed,1.);
 #ifdef USE_INSTANCING
  bq=instanceMatrix*bq;
 #endif
 vBw=(modelMatrix*bq).xyz;}`);
 put('fragmentShader','#include <common>','#include <common>\n'+GL);put('fragmentShader','#include <alphamap_fragment>','#include <alphamap_fragment>\n'+COLOR);put('fragmentShader','#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\n'+ROUGH);
 put('fragmentShader','#include <lights_fragment_end>',LIT+'\n#include <lights_fragment_end>');put('fragmentShader','#include <aomap_fragment>','#include <aomap_fragment>\n'+THRU);
 P.uniforms.bA={value:null};const own=T.UniformsUtils.clone;T.UniformsUtils.clone=u=>{const r=own(u);if(u.bA)Object.assign(r,BU);return r}}
export const CLOTH=/^(canvas|navy|green|subRed|subBlue|rust)$/;
export function makeBlock({r,sc,world}){let ok=false,w=0,pos=new T.Vector3(1e9,0,0),face=-1,cam=null,RT=[],i=0;const near=q=>{const dx=Math.max(BOX.x0-q.x,q.x-BOX.x1,0),dz=Math.max(BOX.z0-q.z,q.z-BOX.z1,0);return Math.hypot(dx,dz)};
 const load=async()=>{const[im,nz]=await Promise.all([fetchPic('real/block.webp?v=1'),fetchPic('real/tex/noise.webp')]),{NX,NY,NZ}=BOX,c=document.createElement('canvas');c.width=im.width;c.height=im.height;const k=c.getContext('2d',{willReadFrequently:true});k.drawImage(im,0,0);const d=k.getImageData(0,0,c.width,c.height).data,mk=o=>{const a=new Uint8Array(NX*NY*NZ*4);for(let y=0;y<NY;y++)for(let z=0;z<NZ;z++){const s=((o+(y>>2)*NZ+z)*c.width+(y%4)*NX)*4;a.set(d.subarray(s,s+NX*4),(y*NZ+z)*NX*4)}const t=new T.Data3DTexture(a,NX,NZ,NY);t.minFilter=t.magFilter=T.LinearFilter;t.unpackAlignment=1;t.needsUpdate=true;return t};
  BU.bA.value=mk(0);BU.bB.value=mk(NZ*3);const n=new T.Texture(nz);n.wrapS=n.wrapT=T.RepeatWrapping;n.anisotropy=4;n.generateMipmaps=true;n.minFilter=T.LinearMipmapLinearFilter;n.needsUpdate=true;BU.bN.value=n;ok=true};
 if(!/[?&]block=0/.test(location.search))load().catch(e=>console.warn('block',e));
 // what is around you, drawn onto a small box a side at a time, so paint and glass reflect the real place. Two boxes take turns
 const mirror=eye=>{if(!GFX.mirror||innerWidth<760)return;if(face<0){if(pos.distanceTo(eye)<7||w<.02)return;pos.copy(eye);face=0;if(!cam){for(let j=0;j<2;j++)RT.push(new T.WebGLCubeRenderTarget(160,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter}));cam=new T.CubeCamera(.4,420,RT[0]);for(const c of cam.children)c.layers.enable(1)}cam.position.copy(eye);cam.updateMatrixWorld(true);cam.coordinateSystem??=(cam.coordinateSystem=r.coordinateSystem,cam.updateCoordinateSystem(),r.coordinateSystem)}
  const t=RT[i],f0=sc.fog.near,f1=sc.fog.far,a=r.shadowMap.autoUpdate,b=r.shadowMap.needsUpdate,s=t.texture.generateMipmaps,was=r.getRenderTarget();t.texture.generateMipmaps=face===5&&s;r.shadowMap.autoUpdate=r.shadowMap.needsUpdate=false;hide(true);r.setRenderTarget(t,face);r.clear();r.render(sc,cam.children[face]);r.setRenderTarget(was);hide(false);t.texture.generateMipmaps=s;r.shadowMap.autoUpdate=a;r.shadowMap.needsUpdate=b;sc.fog.near=f0;sc.fog.far=f1;if(++face===6){face=-1;BU.bE.value=t.texture;BU.bR.value=1;i^=1}},hide=v=>{const A=window.WLK&&WLK.hero&&WLK.hero.A;if(A){if(v){hide.v=A.o.visible;A.o.visible=false}else A.o.visible=hide.v}};
 // how much of the look applies where you are: 0 away from the block or high above it
 return{get w(){return w},frame(eye,foot){const want=ok?Math.max(0,1-near(eye)/16)*(foot?1:0):0;w+=(want-w)*.06;if(Math.abs(want-w)<.002)w=want;BU.bY.value=world.root.position.y;BU.bZ.value=ok?Math.max(0,Math.min(1,(95-eye.y)/40)):0;if(foot)mirror(eye)},
  cloth(m){if(CLOTH.test(m.name)&&m.isMeshStandardMaterial&&!('CLOTH'in m.defines)){m.defines.CLOTH='';m.needsUpdate=true}},set now(v){w=v}}}
