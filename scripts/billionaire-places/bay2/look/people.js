import {lods} from '../lod.js';
import * as T from 'three';
import {POSTS} from '../../../bay-jump/posts.js';
import {light} from './roomlight.js';
import {steady} from '../../pics.js';
import {LITE} from '../../lite.js';
import {joined} from '../../../bay-moves/moves.mjs';
// until someone's picture is there (or if it never comes): plain skin, shirt, trousers, hair, shoes and eyes instead of black
let STAND=null;const standIn=c=>{if(!STAND){const mk=f=>{const c=document.createElement('canvas');c.width=c.height=64;f(c.getContext('2d'));return c};STAND=[mk(x=>{for(const[a,b,w,h,s]of[[0,0,32,32,'#c39a80'],[32,0,32,25,'rgba(208,206,202,.66)'],[32,25,32,7,'#2b3444'],[0,32,32,32,'#211b18'],[32,32,16,16,'#4a4d52'],[48,32,16,16,'#d9d4cc'],[48,48,16,16,'rgba(16,16,16,.3)']]){x.fillStyle=s;x.fillRect(a,b,w,h)}}),mk(x=>{x.fillStyle='rgb(128,128,255)';x.fillRect(0,0,64,64)})]}return STAND[c?0:1]};
// The people of the bay. Bodies, clothes and pictures come from people.py, their motion from clips.py (real captured motion).
// Everyone keeps the place, turn and shirt color they were given. Close by they are full bodies that breathe, blink, shift
// their weight, talk or work the till; further out a light still copy stands in the very same spot. The still copy also throws the shadow.
const U={t:{value:0},R:{value:46},eye:{value:new T.Vector3()},hi:{value:9}};
export const ROLE={any:0,till:1,talk:2};
const near2=new T.Vector2(46,1e9);let D=null;const wait=[],all=[],pool=new Map(),phone=()=>matchMedia('(pointer:coarse)').matches;
export const onPeople=f=>D?f(D):wait.push(f);
// what everyone does, by kind of job: names of clips. The spot someone stands on picks one, so it never changes
const DO={0:['idle0','idle1','look','shift'],1:['till','till','till','till'],2:['talk0','talk1','idle1','talk0']},SIP=['drink','idle1','drink','idle2'];
const BONE=`
attribute vec4 bi,bw;
#ifdef BLINK
attribute vec3 bl;
#endif
uniform sampler2D bt;uniform float pt,blinkSeed;uniform vec3 clip[4];uniform vec3 pe;uniform vec2 pr;varying vec2 vP;varying float vIn;
#ifdef SHADE
uniform vec3 flat3;
#endif
#ifdef SOLO
uniform vec4 solo;
#endif
#ifdef ACTOR
// wetA: height of the water, how far up he is soaked, how soaked, how much his clothes float. wetV: which way the water pushes them
uniform vec4 wetA;uniform vec3 wetV;varying float vWet,vWy;
#endif
mat4 bone(float b,float r){int x=int(b+.5)*3,y=int(r+.5);vec4 a=texelFetch(bt,ivec2(x,y),0),c=texelFetch(bt,ivec2(x+1,y),0),d=texelFetch(bt,ivec2(x+2,y),0);return mat4(a.x,c.x,d.x,0.,a.y,c.y,d.y,0.,a.z,c.z,d.z,0.,a.w,c.w,d.w,1.);}
mat4 pose(float r){return bone(bi.x,r)*bw.x+bone(bi.y,r)*bw.y+bone(bi.z,r)*bw.z+bone(bi.w,r)*bw.w;}
mat4 clipAt(vec3 c,float t){float f=mod(t*c.z,c.y),a=floor(f),b=mod(a+1.,c.y);return pose(c.x+a)*(1.-f+a)+pose(c.x+b)*(f-a);}
`;
const TOP=`mat4 PM=modelMatrix;
#ifdef USE_INSTANCING
 PM=PM*instanceMatrix;
#endif
 vec3 PO=PM[3].xyz;float PH=fract(sin(dot(floor(PO.xz*20.+.5),vec2(12.9898,78.233)))*43758.5453),PD=distance(PO,pe);`;
// what each part of the picture is made of
const FRAG=`#define CLEAN
varying vec2 vP;varying float vIn;
#ifdef ACTOR
varying float vWet,vWy;uniform float wetC;
#endif
float pn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec4 h=fract(sin(vec4(dot(i,vec2(127.1,311.7)),dot(i+vec2(1,0),vec2(127.1,311.7)),dot(i+vec2(0,1),vec2(127.1,311.7)),dot(i+1.,vec2(127.1,311.7))))*43758.5);return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);}
// hk: how much of the strand treatment (none for the long blonde hair, whose picture is too soft for it), and the smoothing on strong graphics
uniform vec2 hk;const vec3 LUM=vec3(.3,.59,.11);
vec2 rise(sampler2D m,vec2 p,vec2 s,vec2 a,vec2 b){return vec2(dot(textureGrad(m,p-vec2(s.x,0.),a,b).rgb-textureGrad(m,p+vec2(s.x,0.),a,b).rgb,LUM),dot(textureGrad(m,p-vec2(0.,s.y),a,b).rgb-textureGrad(m,p+vec2(0.,s.y),a,b).rgb,LUM));}
`;
// Hair pictures hold real strands. Their light and dark lines are used as height, so the sun breaks up along the strands
// instead of sitting on the head as one smooth patch. The wide shiny bands painted into the pictures are toned down.
const STRANDS=`
  vec2 HX=dFdx(vP),HY=dFdy(vP);float HL=1.;
  if(Hair&&hk.x>0.){HL=max(.004,dot(textureGrad(map,vP,HX*6.+vec2(.006,0.),HY*6.+vec2(0.,.006)).rgb,LUM));
   float line=clamp(dot(diffuseColor.rgb,LUM)/HL,.35,1.9),wide=max(.004,dot(textureGrad(map,vP,vec2(.11,0.),vec2(0.,.11)).rgb,LUM));
   diffuseColor.rgb*=clamp(mix(1.,wide/HL,.75),.58,1.12)*mix(.86,1.08,smoothstep(.6,1.4,line));}`;
let blinkIndex=0;
export function material(w,o={}){
 const blinkSeed=o.blink?(++blinkIndex*.618033989)%1:0;
 const m=new T.MeshStandardMaterial({map:w.map,normalMap:o.still?null:w.nor,side:2,alphaTest:.42,envMapIntensity:1});m.name=o.still?'folk':'person';m.defines={...(o.still?{STILL:1}:{}),...(o.solo?{SOLO:1}:{}),...(o.actor?{ACTOR:1}:{}),...(o.shade?{SHADE:1}:{}),...(o.blink?{BLINK:1}:{})};
 const c=[...(w.n==='p1'?(o.role?DO[o.role]:SIP):DO[o.role||0])].map(n=>{const q=D.C[n]||D.C.idle2;return new T.Vector3(q[1],q[2],q[3])});
 m.onBeforeCompile=s=>{Object.assign(s.uniforms,{hk:{value:new T.Vector2(w.n==='p3'?0:1,phone()||LITE.on?0:1)},bt:{value:w.bones},blinkSeed:{value:blinkSeed},pt:U.t,pe:U.eye,pr:{value:o.still?near2:new T.Vector2(o.lo||0,o.hi||1e9)},clip:{value:c}},o.solo?{solo:o.solo}:{},o.shade?{flat3:o.shade}:{},o.actor?{wetA:o.wet?.a||{value:new T.Vector4()},wetV:o.wet?.v||{value:new T.Vector3()},wetC:o.wet?.c||{value:1e9}}:{});
  let v=s.vertexShader;
  v=(o.still?'uniform vec3 pe;uniform vec2 pr;varying vec2 vP;varying float vIn;\n':BONE)+v.replace('#include <beginnormal_vertex>',o.still?TOP+'\n#include <beginnormal_vertex>':TOP+`
 #ifdef ACTOR
  mat4 SK=pose(0.);
 #elif defined(SOLO)
  mat4 SK=clipAt(clip[0],pt+blinkSeed*6.)*(1.-solo.y)+pose(solo.z+floor(mod(solo.x,solo.w)))*(1.-fract(solo.x))*solo.y+pose(solo.z+floor(mod(solo.x+1.,solo.w)))*fract(solo.x)*solo.y;
 #else
  vec3 CK=clip[int(PH*3.999)];mat4 SK=clipAt(CK,pt*(.9+.2*fract(PH*17.))+PH*91.);
 #endif
  vec3 objectNormal=mat3(SK)*normal;`).replace('#include <begin_vertex>',o.still?'#include <begin_vertex>\n if(PD<pr.x||PD>pr.y)transformed=vec3(1e6);vP=uv;vIn=1.;':`vec3 transformed=position;
 #ifdef BLINK
  // Independent of position. Blinks close faster than they reopen.
  float lid=mod(pt+blinkSeed*7.,7.3+blinkSeed);
  float pulse=lid<2.?lid:lid-3.1-blinkSeed;
  transformed+=bl*smoothstep(0.,.055,pulse)*(1.-smoothstep(.066,.165,pulse));
 #endif
  transformed=(SK*vec4(transformed,1.)).xyz;
 #ifdef ACTOR
  vWet=wetA.z*(1.-smoothstep(wetA.y-.05,wetA.y+.05,position.y+.02*sin(position.x*40.+position.z*31.)));
  // under water, cloth lifts off him and trails: cuffs, hem and hood the most
  if(wetA.w>.001&&uv.x>=.5&&uv.y<.5){
   float sunk=wetA.w*(1.-smoothstep(wetA.x-.08,wetA.x+.08,(PM*vec4(transformed,1.)).y));
   float loose=.3+.7*max(1.-smoothstep(.10,.42,position.y),max(1.-smoothstep(.0,.15,abs(position.y-.94)),smoothstep(1.28,1.44,position.y)*step(position.z,-.04)));
   float wave=sin(position.y*17.+position.x*9.-pt*4.1)+.6*sin(position.y*31.-position.z*13.+pt*6.3);
   transformed+=sunk*loose*(normalize(mat3(SK)*normal)*(.011+.0085*wave)-wetV*.02);
  }
 #endif
 #ifdef ACTOR
  vWy=(PM*vec4(transformed,1.)).y;
 #endif
 #ifdef SHADE
  {float hy=max(0.,transformed.y);transformed.xz-=flat3.xz/max(.25,flat3.y)*hy;transformed.y=.045;}
 #endif
 if(PD<pr.x||PD>=pr.y)transformed=vec3(1e6);vP=uv;vIn=1.;`);
  s.vertexShader=v;
  if(o.shade){// every triangle of the flat body gives the same depth at the same dot, so no dot is darkened twice and none is lost
   s.uniforms.rs=o.rs;s.vertexShader='flat varying vec4 vPl;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n vPl=transpose(inverse(projectionMatrix*viewMatrix))*vec4(0.,1.,0.,-(modelMatrix*vec4(0.,.045,0.,1.)).y);');
   s.fragmentShader='flat varying vec4 vPl;uniform vec2 rs;\nvoid main(){vec2 n=gl_FragCoord.xy/rs*2.-1.;gl_FragDepth=-(vPl.x*n.x+vPl.y*n.y+vPl.w)/vPl.z*.5+.5-.000004;gl_FragColor=vec4(.015,.02,.035,.46);}';return}
  s.fragmentShader=FRAG+s.fragmentShader.replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
 #ifdef ACTOR
  // under water there is water against the cloth, not air, and the shine is nearly gone
  if(wetC<1e8){reflectedLight.directSpecular*=.10;reflectedLight.indirectSpecular*=.10;}
 #endif`).replace('#include <map_fragment>',`
 #ifdef ACTOR
  if(vWy>wetC)discard;
 #endif
 vec4 PX=texture2D(map,vP);
  bool Skin=vP.x<.5&&vP.y<.5,Suit=vP.x>=.5&&vP.y<.5,Hair=vP.x<.5&&vP.y>=.5,Eye=vP.x>=.75&&vP.y>=.5&&vP.y<.75,Shoe=vP.x>=.5&&vP.x<.75&&vP.y>=.5&&vP.y<.75;
  bool Shirt=Suit&&PX.a<.86;if(Suit||Skin||Shoe||Eye)PX.a=1.;diffuseColor*=PX;`)
  .replace('#include <color_fragment>',`
 #ifdef USE_COLOR
  if(Shirt)diffuseColor.rgb*=vColor.rgb;
 #endif
  // Fade fine grain before it becomes smaller than one pixel.
  vec2 fiberUV=vP*(Suit?1500.:900.);
  float detail=1.-smoothstep(.8,3.,length(fwidth(fiberUV)));
  float PN=mix(.5,pn(fiberUV),detail);if(Skin)diffuseColor.rgb*=.95+.1*PN;else if(Suit)diffuseColor.rgb*=.93+.14*PN;`+STRANDS+`
 #ifdef ACTOR
  diffuseColor.rgb*=1.-vWet*(Suit?.50:Hair?.36:Shoe?.42:.05);
 #endif`)
  .replace('#include <normal_fragment_maps>',o.still?'':`{vec3 e=vec3(0.,0.,1.);if(Suit){e=texture2D(normalMap,vec2(vP.x*2.-1.,vP.y*2.)).xyz*2.-1.;e.xy*=1.25;}
   float k=Suit?.10:Skin?.05:0.;if(k>0.){float q=PN;e.xy+=vec2(dFdx(q),dFdy(q))*k;}
   if(Hair&&hk.x>0.){vec2 st=max(1./vec2(textureSize(map,0)),(abs(HX)+abs(HY))*.75);
    vec2 g=rise(map,vP,st,HX,HY);
    // up close, average along the strand: real strands agree with their neighbors, picture noise does not
    float gl=length(g);if(hk.y>0.&&gl>.0005&&abs(HX.x)+abs(HX.y)<.004){vec2 al=vec2(-g.y,g.x)/gl*st*3.;g=(g+rise(map,vP+al,st,HX,HY)+rise(map,vP-al,st,HX,HY)+rise(map,vP+al*2.,st,HX,HY)+rise(map,vP-al*2.,st,HX,HY))*.2;}
    e.xy+=clamp(g/HL*.75,-.5,.5);}
   vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition);vec2 s0=dFdx(vP),s1=dFdy(vP);vec3 q1p=cross(q1,normal),q0p=cross(normal,q0),TT=q1p*s0.x+q0p*s1.x,BB=q1p*s0.y+q0p*s1.y;float dt=max(dot(TT,TT),dot(BB,BB)),sc=dt==0.?0.:inversesqrt(dt);normal=normalize(TT*e.x*sc+BB*e.y*sc+normal*e.z);}`)
  .replace('#include <roughnessmap_fragment>','float roughnessFactor=Skin?.51+.13*(PN-.5):Hair?mix(.43,.55,hk.x):Eye?.12:Shoe?.61:.86+.12*(PN-.5);\n#ifdef ACTOR\n roughnessFactor=mix(roughnessFactor,Suit?.40:Skin?.27:.30,vWet);\n#endif')
  .replace('#include <emissivemap_fragment>',`{float f=1.-clamp(abs(dot(normalize(vViewPosition),normal)),0.,1.);
   if(Skin)totalEmissiveRadiance+=diffuseColor.rgb*vec3(.12,.055,.035)*(.25+f*f);if(Hair)totalEmissiveRadiance+=diffuseColor.rgb*(.02+.055*f*f);
   #if NUM_DIR_LIGHTS>0
   // light from behind: a bright rim on hair and shoulders, and a little red where it passes through an ear or a hand
   {float back=max(0.,-dot(normalize(vViewPosition),directionalLights[0].direction)),f4=f*f*f*f;totalEmissiveRadiance+=directionalLights[0].color*back*f4*.055*(sqrt(max(diffuseColor.rgb,vec3(0.)))+(Skin?vec3(.5,.10,.04):vec3(0.)));}
   #endif
   if(Suit)totalEmissiveRadiance+=sqrt(max(diffuseColor.rgb,vec3(0.)))*.045*f*f*f;}`)};
 if(o.shade)Object.assign(m,{transparent:true,depthWrite:true,depthFunc:T.LessDepth,alphaTest:0,polygonOffset:true,polygonOffsetFactor:-1.5,polygonOffsetUnits:-3});
 m.customProgramCacheKey=()=>'folk'+Object.keys(m.defines).join();return o.inside?light(m):m}
const share=(a,n,k=1)=>new T.BufferAttribute(a,n,k!==0);
function geo(b,o,r){const[v,i,p,n,u,x,w,ix,bl]=r,g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(Float32Array.from(new Int16Array(b,o+p,v*3),q=>q/10000),3));const N=new Int8Array(b,o+n,v*3);g.setAttribute('normal',share(N,3));g.setAttribute('uv',share(new Uint16Array(b,o+u,v*2),2));g.setAttribute('bi',share(new Uint8Array(b,o+x,v*4),4,0));g.setAttribute('bw',share(new Uint8Array(b,o+w,v*4),4));if(bl)g.setAttribute('bl',new T.BufferAttribute(Float32Array.from(new Int8Array(b,o+bl,v*3),q=>q/8000),3));g.setIndex(new T.BufferAttribute(new Uint16Array(b,o+ix,i),1));g.boundingSphere=new T.Sphere(new T.Vector3(0,.9,0),1.5);return g}
// bone places for every frame of every clip, worked out for one body
function skeleton(w,H,q,hip){const B=H.bones,n=B.length,F=H.n,out=new Float32Array(n*3*F*4),J=w.J.map(a=>new T.Vector3(...a)),k=J[0].y/H.who[0].J[0][1],P=B.map(()=>new T.Vector3()),Q=B.map(()=>new T.Quaternion()),M=new T.Matrix4(),v=new T.Vector3(),turn=new T.Matrix4().makeRotationY(Math.PI);
 for(let f=0;f<F;f++)for(let b=0;b<n;b++){const o=(f*n+b)*4;Q[b].set(q[o+1]/32767,q[o+2]/32767,q[o+3]/32767,q[o]/32767).normalize();const p=B[b][1];if(p<0)P[b].set(hip[f*3]/1e4*k,hip[f*3+1]/1e4*k,hip[f*3+2]/1e4*k);else P[b].copy(J[b]).sub(J[p]).applyQuaternion(Q[p]).add(P[p]);
  M.makeRotationFromQuaternion(Q[b]);v.copy(J[b]).applyMatrix4(M);M.setPosition(P[b].x-v.x,P[b].y-v.y,P[b].z-v.z);M.premultiply(turn);const e=M.elements,z=(f*n+b)*12;for(let r=0;r<3;r++)for(let c=0;c<4;c++)out[z+r*4+c]=e[c*4+r]}
 const t=new T.DataTexture(out,n*3,F,T.RGBAFormat,T.FloatType);t.needsUpdate=true;t.raw=out;return t}
// a still copy, posed on the processor
function still(g,w,H,row){const h=new T.BufferGeometry(),p=g.attributes.position,n=g.attributes.normal,I=g.attributes.bi.array,W=g.attributes.bw.array,A=new Float32Array(p.count*3),N=new Float32Array(p.count*3),R=w.bones.raw,b0=row*H.bones.length*12;
 for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=n.getX(i),b=n.getY(i),c=n.getZ(i);for(let k=0;k<4;k++){const s=W[i*4+k]/255;if(!s)continue;const o=b0+I[i*4+k]*12;for(let r=0;r<3;r++){const e=o+r*4;A[i*3+r]+=s*(R[e]*x+R[e+1]*y+R[e+2]*z+R[e+3]);N[i*3+r]+=s*(R[e]*a+R[e+1]*b+R[e+2]*c)}}}
 h.setAttribute('position',new T.BufferAttribute(A,3));h.setAttribute('normal',new T.BufferAttribute(N,3));h.setAttribute('uv',g.attributes.uv);h.setIndex(g.index);h.computeBoundingSphere();return h}
export const loadPeople=async(base,root)=>{const V='?v=64',moves=fetch(base+'people/moves.bin?v=1').then(r=>r.ok?r.arrayBuffer():null).catch(()=>null),hero=fetch(base+'people/hero.bin'+V).then(r=>r.ok?r.arrayBuffer():null).catch(()=>null),b=await(await fetch(base+'people/people.bin'+V)).arrayBuffer(),n=new DataView(b).getUint32(0,true),H=JSON.parse(new TextDecoder().decode(new Uint8Array(b,4,n))),o=4+n,C=Object.fromEntries(H.clips.map(c=>[c[0],c])),pic=(f,c)=>steady(base+'people/'+f+'.webp'+V,standIn(c),t=>{t.flipY=false;t.anisotropy=8;if(c)t.colorSpace=T.SRGBColorSpace});
 let q=new Int16Array(b,o+H.q,H.n*H.bones.length*4),hip=new Int16Array(b,o+H.hip,H.n*3);
 // a wave, a look around and a shift of weight (scripts/bay-moves), put behind the captured motion. Without them everyone just stands as before
 try{const a=await moves;if(a){const e=joined({q,hip,n:H.n,bones:H.bones.length},a);q=e.q;hip=e.hip;H.n=e.n;for(const c of e.clips)C[c[0]]=c}}catch(e){console.warn('moves',e)}D={C,H,W:{},root,q,hip};
 for(const w of H.who){Object.assign(w,{bones:skeleton(w,H,q,hip),map:pic(w.n,1),nor:pic(w.n+'_n'),g:w.L.map(r=>geo(b,o,r))});w.still=still(w.g[2],w,H,C.idle0[1]);w.till=still(w.g[2],w,H,C.till[1]);w.mats={still:material(w,{still:1}),stillIn:material(w,{still:1,inside:1})};D.W[w.n]=w;w.g.forEach((q,i)=>lods(q,L=>{const b=L.filter(e=>e.err<[.0025,.007,.016][i]).at(-1);if(!b)return;w.g[i]=b.geo;for(const o of pool.values())if(o.geometry===q)o.geometry=b.geo}))}
 // the one you play: his own body, face and clothes (look/hero/), on the same bones
 try{const a=await hero,n=new DataView(a).getUint32(0,true),w=JSON.parse(new TextDecoder().decode(new Uint8Array(a,4,n)));Object.assign(w,{map:pic('hero',1),nor:pic('hero_n'),g:w.L.map(r=>geo(a,4+n,r))});D.W.hero=w}catch(e){console.warn('hero',e)}
 // the shading programs for people close by, outside and in a room, blinking or too far to see it. Unseen: viewer.js makes them before anybody is met
 {const w=D.W.p0;for(const inside of[0,1])for(const blink of[0,1]){const o=new T.InstancedMesh(w.g[2],material(w,{role:0,inside,blink,lo:1,hi:2}),1);o.setColorAt(0,new T.Color('#fff'));o.receiveShadow=true;o.visible=false;o.frustumCulled=false;o.userData.keep=o.userData.move=1;root.add(o)}}
 wait.splice(0).forEach(f=>f(D))};
const pick=(a,n)=>{const h=Math.abs(Math.round(a[0]*13.7)+Math.round(a[2]*7.3));return h%n};
const CLOTH=['#7c2f2d','#d9d6cc','#33465e','#8a7a52','#46584a','#5b5560','#1f2226','#a9b3b8','#9a6a4a','#c5bda8'];
// soft dark patch where the feet meet the floor
let SH=null;export const foot=()=>{if(SH)return SH;const c=document.createElement('canvas');c.width=c.height=64;const k=c.getContext('2d'),g=k.createRadialGradient(32,32,2,32,32,31);g.addColorStop(0,'rgba(0,0,0,.62)');g.addColorStop(.45,'rgba(0,0,0,.30)');g.addColorStop(1,'rgba(0,0,0,0)');k.fillStyle=g;k.fillRect(0,0,64,64);return SH=[new T.PlaneGeometry(.95,.72).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4})]};
// rows: x, y, z, turn, size, job. inside: lit by the room's own lamps
export const people=(L,par,inside)=>{if(!L.length)return;onPeople(({W})=>{const S={},d=new T.Object3D(),c=new T.Color();
 L.forEach(a=>{const n='p'+pick(a,6),role=a[5]||0;(S[n+(role===1?'t':'')]??=[]).push(a);const e={par,n,role,inside:!!inside,m:null,c:new T.Color(CLOTH[pick([a[0]*3.1,0,a[2]*5.7],10)]),x:0,y:0,z:0};d.position.set(a[0],a[1],a[2]);d.rotation.set(0,(a[3]||0)+(inside?Math.PI:0),0);d.scale.setScalar(a[4]||1);d.updateMatrix();e.l=d.matrix.clone();a.e=e;all.push(e);if(!inside)POSTS.push({par,x:a[0],y:a[1],z:a[2],r:.2,h:1.7,off:()=>e.off})});
 for(const k in S){const w=W[k.slice(0,2)],o=new T.InstancedMesh(k[2]?w.till:w.still,inside?w.mats.stillIn:w.mats.still,S[k].length);S[k].forEach((a,i)=>{a.e.st=o;a.e.i=i;o.setMatrixAt(i,a.e.l);o.setColorAt(i,a.e.c)});o.castShadow=o.receiveShadow=true;Object.assign(o.userData,{cell:60,far:190,fwd:1});o.computeBoundingSphere();par.add(o)}
 {const[g,m]=foot(),o=new T.InstancedMesh(g,m,L.length),M=new T.Matrix4().makeTranslation(0,.014,0);L.forEach((a,i)=>o.setMatrixAt(i,new T.Matrix4().multiplyMatrices(a.e.l,M)));Object.assign(o.userData,{cell:60,far:70});o.renderOrder=1;o.computeBoundingSphere();par.add(o)}
 dirty=1;window.SHADE&&SHADE()})};
// take someone off the map, or put them back
export const gone=(a,v)=>{a.off=v;const o=a.st;if(o){o.setMatrixAt(a.i,v?new T.Matrix4().makeScale(0,0,0):a.l);o.instanceMatrix.needsUpdate=true}wt=0;last.set(1e9,0,0);window.SHADE&&SHADE()};
let dirty=1,wt=0;const last=new T.Vector3(1e9,0,0),M=new T.Matrix4(),I=new T.Matrix4();
const shown=o=>{for(;o;o=o.parent)if(!o.visible)return false;return true};
// called every frame: time goes on, and now and then the full bodies move to whoever is near
export const peopleTick=(cam,dt)=>{U.t.value=(U.t.value+dt)%7200;cam.getWorldPosition(U.eye.value);if(!D)return;wt-=dt;const e=U.eye.value;if(!dirty&&wt>0&&last.distanceToSquared(e)<4)return;wt=.6;last.copy(e);
 const R=phone()?24:46,hi=phone()?3.5:6,md=phone()?9:20;near2.x=R;if(dirty){for(const a of all)if(!a.m||a.par.parent){a.par.updateWorldMatrix(true,false);a.m=new T.Matrix4().multiplyMatrices(a.par.matrixWorld,a.l);a.x=a.m.elements[12];a.y=a.m.elements[13];a.z=a.m.elements[14]}dirty=0}
 const K=new Map();I.copy(D.root.matrixWorld).invert();const y0=D.root.matrixWorld.elements[13];
 for(const a of all){if(a.off)continue;const d=Math.hypot(a.x-e.x,a.y-e.y,a.z-e.z);if(d>R+4||!shown(a.par))continue;for(const l of[0,1,2]){if(l===0?d>hi+3:l===1?d<hi-3||d>md+3:d<md-3)continue;const k=a.n+a.role+(a.inside?'i':'')+l;if(!K.has(k))K.set(k,[]);K.get(k).push(a)}}
 for(const[k,o]of pool)if(!K.has(k))o.visible=false;
 for(const[k,A]of K){let o=pool.get(k);if(!o||o.instanceMatrix.count<A.length){if(o){D.root.remove(o);o.dispose()}const w=D.W[A[0].n],l=+k.slice(-1);w.cache??={};const m=w.cache[k]??=material(w,{role:A[0].role,inside:A[0].inside,blink:!l,lo:[1.8,hi,md][l],hi:[hi,md,R][l]});o=new T.InstancedMesh(w.g[l],m,Math.ceil(A.length*1.5)+2);o.setColorAt(0,A[0].c);o.frustumCulled=false;o.receiveShadow=true;o.userData.keep=o.userData.move=1;pool.set(k,o);D.root.add(o)}
  A.forEach((a,i)=>{o.setMatrixAt(i,M.multiplyMatrices(I,a.m));o.setColorAt(i,a.c)});o.count=A.length;o.visible=true;o.instanceMatrix.needsUpdate=true;o.instanceColor.needsUpdate=true}};
// one person on their own, moved by hand. a: what they do standing. U.ph turns through one full running stride every 6.283, U.am blends from standing to running
export const someone=(n,shirt,a='idle0',go='run')=>{const o=new T.Group(),solo={value:new T.Vector4(0,0,0,20)},ph={value:0},am={value:0};o.userData.move=1;onPeople(({W,C})=>{const w=W[n],c=C[go],q=C[a],m=material(w,{solo,blink:1}),base=m.onBeforeCompile;solo.value.set(0,0,c[1],c[2]);m.onBeforeCompile=s=>{base(s);s.uniforms.clip.value[0].set(q[1],q[2],q[3])};m.customProgramCacheKey=()=>'folkS'+a;
 const i=new T.InstancedMesh(w.g[0],m,1);i.setMatrixAt(0,new T.Matrix4());i.setColorAt(0,new T.Color(shirt));i.receiveShadow=true;i.frustumCulled=false;i.userData.keep=i.userData.move=1;i.onBeforeRender=()=>{solo.value.x=ph.value/6.2832*c[2];solo.value.y=Math.min(1,am.value/.55)};
 const[g,f]=foot(),p=new T.Mesh(g,f);p.position.y=.014;p.renderOrder=1;o.add(i,p)});return{o,U:{ph,am}}};
export const crowd=()=>({all,pool,get data(){return D}});
