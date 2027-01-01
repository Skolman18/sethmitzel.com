import {DAY,DU,aimSun,glows} from './daytime.js';
import {wash} from '../../../bay-marine/wash.js';
import {roadSurface,roadNormal} from '../../../bay-roads/surface.js';
import {finishSkin,pourVertex,pourJoints,terrainFinish,terrainNormal,leafTone} from '../../../bay-materials/surfaces.js';
import * as T from 'three';
import MEAN from './means.json';
import {LITE,GFX,stepDown} from '../../lite.js';
import {fetchPic} from '../../pics.js';
import {makeBlock} from './block.js';
import {wornCurb} from '../../../bay-street/curb.js';
import {noSquares} from '../../../bay-wild/lawn.js';
import {makeWild} from '../../../bay-wild/grass.js';
import {relief,reliefOf,reliefName} from '../../../bay-materials/relief.js';
import {cut,clip} from '../../../bay-southbay/clip.js';
// The realistic look: true-size surfaces, a sky that lights everything, contact shadows, and grass you can see the blades of.
// Materials are matched by name. [texture, size in metres, options]: col base color, n bump strength, r roughness, mac patchiness, ck cracks, uv the mesh already has metre UVs
const S={grass:['grass',3,{col:'#67833c',n:.55,r:1,mac:.45}],dry:['grass',3,{col:'#94834a',n:.7,r:1,mac:1}],bank:['grass',3,{col:'#72803f',n:.6,r:1,mac:1}],
 asph:['asph',1.7,{col:'#a39a87',n:.3,r:.95,mac:.4,ck:.3,soft:.4}],road:['asph',1.9,{col:'#78746a',soft:.6,n:.4,r:.95,mac:.55,ck:.62}],path:['asph',1.7,{col:'#807b72',soft:.5,n:.35,r:.95,mac:.5,ck:.35}],lot:['asph',1.7,{col:'#757069',soft:.45,n:.35,r:.95,mac:.5,ck:.3}],
 paint:['asph',1.7,{soft:.55,n:.3,r:.8,mac:.5,ck:.4}],walk:['walk',3,{col:'#b3ad9c',n:.7,r:.92,mac:.12,uv:1}],curb:['conc',3,{col:'#bab4a6',n:.6,r:.92,mac:.12}],curbside:['conc',3,{col:'#bab4a6',n:.6,r:.92,mac:.12}],drive:['walk',3,{col:'#b2ac9c',n:.6,r:.9,mac:.12,uv:1}],pour:['conc',3,{n:.6,r:.92,uv:1}],slab:['conc',3,{col:'#c4beb1',n:.6,r:.92,mac:.1}],
 siding:['siding',2,{n:.9,r:.62}],shingle:['shingle',2.4,{n:.9,r:.95}],bark:['bark',1.1,{col:'own',n:1.1,r:1,uv:1}],barn:['siding',2.6,{n:.8,r:.7}],log:['cedar',2.6,{n:1.2,r:.85}],rail:['cedar',1.8,{n:.8,r:.95}],cotbark:['cotbark',1.6,{col:'own',n:1.15,r:1,uv:1}],rock:['conc',2.2,{n:1.3,r:.95,mac:.8}],ledge:['stone',1.6,{col:'own',n:1.2,r:.95}],
 // the shared kit's own materials
 red:['brick',2,{col:'own',n:1,r:.9}],dkbrick:['brick',2,{col:'#5b3d36',n:1,r:.9}],tan:['brick',2,{col:'#a58b70',n:1,r:.9}],cream:['brick',2,{col:'#cbbda4',n:1,r:.9}],stone:['stone',1.8,{col:'#aba08d',n:1.1,r:.95}],swall:['stone',2,{col:'#94866f',n:1.1,r:.95}],
 wood:['cedar',1.8,{col:'#7b5a43',n:.8,r:.7}],conc:['conc',3,{n:.6,r:.92,mac:.06}],conc2:['conc',3,{n:.6,r:.92,mac:.08}],roof:['shingle',2.4,{n:.8,r:.95,mac:.25}],lawn:['grass',3,{col:'own',n:.6,r:1,mac:1}],hedge:['grass',1.1,{col:'#4d6330',n:1.6,r:1,mac:.6}],white:['siding',3,{n:.35,r:.6}],dockc:['conc',3,{n:.6,r:.9,mac:.12}]};
const NZ=`uniform sampler2D nz;varying vec2 vM;`,lin=c=>new T.Color(c),ONE=T.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0','1.0');
export function makeLook({r,sc,cam,sun,dl,hemi,sky,land,world,phone}){
 /* 1 on foot, easing to 0 in a moving vehicle, where nobody can see a centimeter of brick: that time goes to a steady picture */const near={value:1},L={},BK=makeBlock({r,sc,world}),base='real/tex/',A=Math.min(phone?4:12,r.capabilities.getMaxAnisotropy()),tx={},u0={};
 const get=(n,srgb,wrap=1)=>tx[n]||(tx[n]=fetchPic(base+n+'.webp').then(im=>{const t=new T.Texture(im);t.needsUpdate=true;if(srgb)t.colorSpace=T.SRGBColorSpace;if(wrap)t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=A;return t}));
 const time={value:0},calm=matchMedia('(prefers-reduced-motion:reduce)'),wind={value:calm.matches?0:1};calm.addEventListener?.('change',()=>wind.value=calm.matches?0:1);const WG=makeWild({root:world.root,time,still:wind,
  // last word before anything grows: is this spot paved, or is something standing on it
  bare:(x,z,y)=>{const k=world.walk;if(!k)return false;const h=k.at(x,z,y+.3);return h!=null&&h-y>.03&&h-y<.6||k.solid(x,z,y)}});
 // map a texture at true size on any flat-sided shape, however it is turned or stretched
 const metres=(s,uv)=>s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vM;uniform float tile;').replace('#include <uv_vertex>',`#include <uv_vertex>
 {${uv?'vM=uv;':`vec3 q=vec3(1.);
 #ifdef USE_INSTANCING
  q=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
 #endif
  vec3 sp=position*q,sn=normalize(normal/q),t=abs(sn.y)>.985?vec3(1.,0.,0.):normalize(vec3(sn.z,0.,-sn.x)),b=cross(sn,t);vM=vec2(dot(sp,t),dot(sp,b));
 #ifdef USE_INSTANCING
  vM+=fract(instanceMatrix[3].xz*.137)*vec2(7.,0.);
 #endif`}
 #ifdef USE_MAP
  vMapUv=vM/tile;
 #endif
 #ifdef USE_NORMALMAP
  vNormalMapUv=vM/tile;
 #endif
 }`);
<<<<<<< HEAD
 const DEEP={get value(){return GFX.level==='high'?1:GFX.level==='medium'?.6:0}};const skin=async m=>{const d=S[m.userData.skin||m.name];if(!d||m.userData.sk)return;m.userData.sk=1;const[n,tile,o]=d,dp=LITE.on||phone?null:reliefOf(m.name,n),[c,nm,nz,rS,hm]=await Promise.all([get(n+'_c',1),get(n+'_n'),get('noise'),get('road-stone'),dp&&get(reliefName(dp))]),own=o.col==='own',up=/^(grass|dry|bank|asph|road|path|lot|walk|curb|curbside|drive|slab|pour|paint)$/.test(m.name),k=new T.Vector3(...(MEAN[n]||[1,1,1]).map(v=>own?1:1/v));
=======
 const DEEP={get value(){return(GFX.level==='high'?1:GFX.level==='medium'?.6:0)*near.value}};const skin=async m=>{const d=S[m.userData.skin||m.name];if(!d||m.userData.sk)return;m.userData.sk=1;const[n,tile,o]=d,dp=LITE.on||phone?null:reliefOf(m.name,n),[c,nm,nz,rS,hm]=await Promise.all([get(n+'_c',1),get(n+'_n'),get('noise'),get('road-stone'),dp&&get(reliefName(dp))]),own=o.col==='own',up=/^(grass|dry|bank|asph|road|path|lot|walk|curb|curbside|drive|slab|pour|paint)$/.test(m.name),k=new T.Vector3(...(MEAN[n]||[1,1,1]).map(v=>own?1:1/v));
>>>>>>> origin/main
  m.map=c;m.normalMap=nm;if(m.userData.relief){const h=await get(n+'_h');h.repeat.setScalar(1/tile);m.displacementMap=h}m.normalScale.setScalar(o.n||1);m.roughness=o.r??m.roughness;if(o.col)m.color.set(own?'#fff':o.col);m.flatShading=false;m.onBeforeCompile=s=>{Object.assign(s.uniforms,{roadS:{value:rS},tile:{value:tile},tK:{value:k},nz:{value:nz},mc:{value:new T.Vector3(o.mac||0,o.ck||0,o.soft??1)}});metres(s,o.uv);
   s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n'+NZ+'uniform vec3 tK,mc;').replace('#include <map_fragment>',`#include <map_fragment>
 {vec3 k=sampledDiffuseColor.rgb*tK;diffuseColor.rgb*=mix(vec3(1.),k,mc.z)/max(sampledDiffuseColor.rgb,vec3(.0001));}if(mc.x>0.){float a=texture2D(nz,vM/47.).r,b=texture2D(nz,vM/9.+.31).g;diffuseColor.rgb*=mix(1.,(.62+.76*a)*(.78+.44*b),mc.x);if(mc.y>0.){float k=texture2D(nz,vM/12.).b;diffuseColor.rgb*=1.-mc.y*k;}}`);if(/^(grass|dry|bank)$/.test(m.name))noSquares(s);if(m.name==='siding')s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 diffuseColor.rgb*=mix(1.75,1.,smoothstep(.03,.5,dot(diffuseColor.rgb,vec3(.3,.6,.1))));`);finishSkin(s,m.name);if(m.name==='curbside')wornCurb(s);if(m.name==='pour'){s.vertexShader=pourVertex(s.vertexShader);s.fragmentShader=pourJoints(s.fragmentShader)}relief(s,dp,hm||nz,tile,DEEP);if(up)s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',ONE)};
  if(m.name==='pour')m.defines={...m.defines,POURED:1};m.customProgramCacheKey=()=>'sk'+(o.uv?1:0)+(up?1:0)+(m.name==='siding'?1:m.name==='pour'?2:m.name==='curbside'?3:/^(grass|dry|bank)$/.test(m.name)?4:0);m.needsUpdate=true};
 // Pavement with straight sides, given as true rectangles so its edges stay sharp however close you stand.
 // kinds: 0 concrete, 1 asphalt, 2 concrete let into the asphalt, 3 lawn (with a painted path through it)
 const paved=R=>{if(!R)return{uniforms:{},head:'',body:''};const by=k=>R.filter(r=>r[4]===k),n=[0,1,2,3].map(k=>by(k).length),L=[0,1,2,3].flatMap(by).map(r=>new T.Vector4(...r)),at=k=>n.slice(0,k).reduce((a,b)=>a+b,0),
  B=[Math.min(...R.map(r=>r[0]))-1,Math.min(...R.map(r=>r[1]))-1,Math.max(...R.map(r=>r[2]))+1,Math.max(...R.map(r=>r[3]))+1],c=h=>{const q=new T.Color(h);return`vec3(${[q.r,q.g,q.b].map(v=>v.toFixed(4))})`},
  loop=(k,o)=>`for(int i=${at(k)};i<${at(k)+n[k]};i++)${o}=max(${o},paveIn(w,pvR[i],pf));`;
  return{uniforms:{pvR:{value:L}},head:`uniform vec4 pvR[${L.length}];
 float paveIn(vec2 w,vec4 r,vec2 f){vec2 d=(r.zw-r.xy)*.5-abs(w-(r.xy+r.zw)*.5);return min(clamp(d.x/f.x+.5,0.,1.),clamp(d.y/f.y+.5,0.,1.));}
`,body:`
 {vec2 pf=max(fwidth(w),vec2(.0005));if(w.x>${B[0].toFixed(1)}&&w.y>${B[1].toFixed(1)}&&w.x<${B[2].toFixed(1)}&&w.y<${B[3].toFixed(1)}){float co=0.,ap=0.,pd=0.;${loop(0,'co')}${loop(1,'ap')}${loop(2,'pd')}
  vec4 lw=pvR[${at(3)}];vec2 e=abs(w-(lw.xy+lw.zw)*.5)-(lw.zw-lw.xy)*.5+6.;float ld=length(max(e,0.))+min(max(e.x,e.y),0.)-6.,li=clamp(.5-ld/max(pf.x,pf.y),0.,1.);
  ap*=1.-pd;float hard=max(co,max(ap,pd))*(1.-li);harbor=hard*(1.-ap);
  c=mix(c,mix(${c('#c2beb4')},${c('#5d5f61')},ap),hard);gr=mix(gr,0.,hard);as=mix(as,ap,hard);sat=mix(sat,.06,hard);
  // the painted lawn is soft at its rim, so call the rim grass, except where the path comes in
  float rim=li*smoothstep(-1.,-.6,ld)*step(1.9,abs(w.y+706.));c=mix(c,${c('#6f8f48')},rim);gr=mix(gr,1.,rim);as=mix(as,0.,rim);}}`}};
 // painted ground: the paint says what is there, the texture says what it looks like up close
 const sandMaps=()=>Promise.all([get('sand03-Diffuse',true),get('sand03-nor_gl'),get('sand03-Rough')]).catch(()=>null);
 const ground=async m=>{if(m.userData.sk)return;m.userData.sk=1;const PV=paved(m.userData.pave);const[g,rS,c,nz,beachMaps]=await Promise.all([get('grass_c',1),get('road-stone'),get('conc_c',1),get('noise'),sandMaps()]),v=n=>({value:new T.Vector3(...MEAN[n])});m.onBeforeCompile=s=>{Object.assign(s.uniforms,{sandC:{value:beachMaps?.[0]||c},sandN:{value:beachMaps?.[1]||nz},sandR:{value:beachMaps?.[2]||nz},sandReady:{value:beachMaps?1:0},gT:{value:g},roadS:{value:rS},...PV.uniforms,cT:{value:c},nz:{value:nz},gM:v('grass'),cM:v('conc')});
   s.vertexShader='varying vec3 vGw;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vGw=(modelMatrix*vec4(transformed,1.)).xyz;');
   s.fragmentShader='varying vec3 vGw;uniform sampler2D gT,cT,nz,sandC,sandN,sandR;uniform float sandReady;uniform vec3 gM,cM;float sM=0.,sF=0.,bayHeight=0.,bayRough=1.;\n'+roadSurface+PV.head+SAND+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 {bayRough=roughness;vec3 c=diffuseColor.rgb;float mx=max(c.r,max(c.g,c.b)),mn=min(c.r,min(c.g,c.b)),sat=(mx-mn)/max(mx,.001),gr=smoothstep(.0,.025,c.g-c.r)*smoothstep(.25,.4,sat),as=(1.-gr)*(1.-smoothstep(.14,.24,sat))*(1.-smoothstep(.2,.3,mx));vec2 w=vGw.xz;
 float harbor=0.;${PV.body}
 // two sizes of the grass picture turned against each other, evened out from afar, so it never shows as squares
 vec2 wr=mat2(.8,.6,-.6,.8)*w;float wide=smoothstep(.04,.34,max(length(dFdx(w)),length(dFdy(w))));
 float a=.40*texture2D(nz,w/61.3).r+.34*texture2D(nz,wr/149.+.2).r+.26*texture2D(nz,wr/383.+.6).g,b=mix(texture2D(nz,w/9.+.31).g,.5,wide);vec3 G=mix(texture2D(gT,w/3.).rgb,texture2D(gT,wr/7.3+.27).rgb,smoothstep(.40,.60,.6*texture2D(nz,w/23.7).r+.4*texture2D(nz,wr/9.3+.4).g)),q=c;G=mix(G,gM,wide*.85);
 q=mix(q,mix(c*G/gM,G,.55)*(.82+.36*a)*(.9+.2*b),gr);vec4 pave=vec4(0.,0.,0.,.95);if(as>.01){pave=roadSkin(w,c*vec3(1.42,1.34,1.2),distance(vGw,cameraPosition));bayWear(w,distance(vGw,cameraPosition),pave);q=mix(q,pave.rgb,as);}{vec3 fine=texture2D(cT,w/3.).rgb/mix(cM,textureLod(cT,w/3.,5.).rgb,.88);q=mix(q,c*fine*(.965+.07*b),(1.-gr)*(1.-as));}
 sM=(1.-gr)*(1.-as)*smoothstep(.30,.42,sat)*smoothstep(.3,.42,mx);sF=1.-smoothstep(10.,55.,distance(vGw,cameraPosition));if(sM>.01)q=mix(q,c*(.84+.32*b)*mix(1.,.80+.40*texture2D(nz,w*5.3).b,sF),sM);
 // the harbor is one pour: three-metre squares laid out from the water's edge, the same on both sides of the corner
 if(harbor>.01){vec2 u=w-vec2(1119.,-672.),f=fwidth(w);float l=max(bayJoint(u.x,3.,.005,f.x),bayJoint(u.y,3.,.005,f.y)),h=fract(sin(dot(floor(u/3.),vec2(12.98,78.2)))*43758.5),br=w.x*45.;
  q*=1.-harbor*(.42*l+.035*(h-.5)-.025*sin(6.283185*br)*(1.-smoothstep(.14,.48,fwidth(br))));}
 ${terrainFinish}
 if(sM*sandReady>.01 && c.r>c.g+.025 && c.g>c.b){
   vec3 sand=texture2D(sandC,w*.5).rgb*vec3(3.68,3.51,3.64)*(.89+.22*b);
   q=mix(q,sand,sM);
   bayRough=mix(bayRough,clamp(texture2D(sandR,w*.5).r,.54,.98),sM);
 }else sM=0.;
 diffuseColor.rgb=q;}`).replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n roughnessFactor=bayRough;').replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
 ${terrainNormal}
 ${roadNormal}
 if(sM*sF>.01){
   vec2 tilt=texture2D(sandN,vGw.xz*.5).xy*2.-1.;
   normal=normalize(normal+mat3(viewMatrix)*vec3(tilt.x,0.,-tilt.y)*sM*sF*1.18);
 }`)};m.customProgramCacheKey=()=>'gnd';m.needsUpdate=true};
 // sand: wind ripples, grains and scuffs up close, dark and shiny where the water has just been
 const SAND=`float sH(vec2 w,float f){vec2 k=w+vec2(texture2D(nz,w/7.).r,texture2D(nz,w/7.+.4).g)*.9;float r=sin(k.x*24.+k.y*9.)*.5+.5;return (r*r*.012*(.35+texture2D(nz,w/11.).r)+texture2D(nz,w*.9).r*.030+texture2D(nz,w*3.7).g*.006)*f;}
 vec3 sG(vec2 w,float f){float e=.012,h=sH(w,f);return vec3(h-sH(w+vec2(e,0.),f),0.,h-sH(w+vec2(0.,e),f))/e;}
 // Bank gravel: real stones and coarse sand, modelled in Blender and baked (scripts/bay-shore/gravel.py). Two turned copies trade
 // places so it never lines up into a pattern. h: metres above the water. near: 1 at your feet, 0 far off. n: lean of the surface
 uniform sampler2D shoreC,shoreN,shoreS,shoreT;
 vec3 gravel(vec2 w,float h,float wet,float near,inout vec2 n){
  float low=1.-smoothstep(.1,2.4,h),big=texture2D(nz,w/37.).r,d=texture2D(nz,w/9.+.2).g,e=texture2D(nz,w/3.1+.3).b;
  vec2 q=vec2(w.y*.8+w.x*.6,w.y*.6-w.x*.8);float swap=smoothstep(.42,.58,texture2D(nz,w/5.3+.6).r);
  vec3 a=mix(texture2D(shoreC,w/1.6).rgb,texture2D(shoreC,q/2.1+.37).rgb,swap);
  vec4 b=texture2D(shoreN,w/1.6),c=texture2D(shoreN,q/2.1+.37);vec2 lb=(b.rg-.5)/.42,lc=(c.rg-.5)/.42;lc=vec2(lc.x*.6-lc.y*.8,lc.x*.8+lc.y*.6);
  float tall=mix(b.b,c.b,swap);vec2 la=mix(lb,lc,swap);
  vec3 s=mix(texture2D(shoreS,w/.55).rgb,texture2D(shoreS,q/.83+.21).rgb,swap);vec2 ls=(texture2D(shoreT,w/.55).rg-.5)/.42;
  // stony stretches and sandy ones, stonier toward the water. The biggest stones still stand out of the sand
  // but the two swimming beaches are sand
  float swim=max((1.-smoothstep(30.,44.,abs(w.x-421.)))*(1.-smoothstep(18.,30.,abs(w.y+394.))),(1.-smoothstep(172.,186.,abs(w.x+388.)))*(1.-smoothstep(58.,70.,abs(w.y+125.))));
  // Home beaches are sand (SHORELINE_SPEC.md): pebbles gather in a loose band where the waves reach, and only a rare stone lies higher up
  float wash=smoothstep(.03,.12,h)*(1.-smoothstep(.22,.62,h)),drift=smoothstep(.40,.66,d*.6+e*.5),stony=0.,k=smoothstep(mix(.62,.27,wash*drift),mix(.72,.36,wash*drift),tall)*(1.-swim)*max(wash,step(.55,d)*(1.-smoothstep(.6,2.2,h)));
  // long low ripples left by the wind, running along the shore
  float rp=sin(w.x*5.1+w.y*3.7+7.*d+3.*texture2D(nz,w/2.3).r);
  vec3 g=mix(s*vec3(2.02,1.82,1.66)*(.80+.24*big+.12*e+.022*rp*(1.-wet)),a*vec3(1.35,1.24,1.15),k);
  n=mix(ls*.5+vec2(.5,.36)*cos(w.x*5.1+w.y*3.7+7.*d)*.06*(1.-wet),la,k)*near;
  g*=mix(vec3(1.),vec3(.46,.42,.37),wet);
  // a thin line of green growth where the water usually stands
  return mix(g,g*vec3(.78,.95,.58),smoothstep(.55,.9,e+.2*d)*(1.-smoothstep(.06,.2,h))*.35);}
 float wetAt(vec3 g){return 1.-smoothstep(.17,.36,g.y+.10*(texture2D(nz,g.xz/3.).r-.4)+.02*sin(g.x*.9+g.z*.7));}
`;
 const sandy=async m=>{if(m.userData.sk)return;m.userData.sk=1;const [nz,maps,...shore]=await Promise.all([get('noise'),sandMaps(),get('shore-gravel_c',1),get('shore-gravel_n'),get('shore-sand_c',1),get('shore-sand_n')]);
 m.onBeforeCompile=s=>{s.uniforms.nz={value:nz};['shoreC','shoreN','shoreS','shoreT'].forEach((k,i)=>s.uniforms[k]={value:shore[i]});s.uniforms.ry={get value(){return world.root.position.y}};s.vertexShader='varying vec3 vGw;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vGw=(modelMatrix*vec4(transformed,1.)).xyz;');
   if(maps){
     const [sandC,sandN,sandR]=maps;
     Object.assign(s.uniforms,{sandC:{value:sandC},sandN:{value:sandN},sandR:{value:sandR}});
     s.fragmentShader=wash+'varying vec3 vGw;uniform sampler2D nz,sandC,sandN,sandR;uniform float ry;\n'+SAND+s.fragmentShader
       .replace('#include <color_fragment>',`#include <color_fragment>
         vec2 beachUV=vGw.xz*.5;
         float beachWet=wetAt(vGw-vec3(0.,ry,0.));
         float reach=beachMask(vGw.xz);
         float drift=vGw.z+378.16-beachReach(vGw.x);
         float noiseGrain=texture2D(nz,vGw.xz/1.48).r-.5;
         float margin=drift+.38*noiseGrain+.12*sin(.71*vGw.x);
         beachWet=mix(beachWet,smoothstep(-1.85,-.4,margin),reach);
         float grainNear=1.-smoothstep(2.,13.,length(vViewPosition));
         float sandMask=smoothstep(.025,.088,diffuseColor.r-diffuseColor.b)*smoothstep(-.02,.035,diffuseColor.r-diffuseColor.g);
         vec3 beach=texture2D(sandC,beachUV).rgb;
         beach*=.89+.22*texture2D(nz,vGw.xz/11.).r;
         beach*=mix(vec3(1.),vec3(.53,.51,.48),beachWet);
         float grain=dot(beach,vec3(.25,.65,.1));
         float tideMark=1.-smoothstep(.015,.16,abs(margin+.97+.17*noiseGrain));
         beach*=1.-.14*tideMark*reach;
         vec3 submerged=vec3(.139,.128,.094)*clamp(grain*5.,.4,1.7);
         beach=mix(beach,submerged,reach*smoothstep(-.4,.32,drift)*.62);
         vec2 pebble=vec2(0.);
         if(reach<.99){float gNear=1.-smoothstep(14.,60.,length(vViewPosition));beach=mix(gravel(vGw.xz,vGw.y-ry-.08,beachWet,gNear,pebble),beach,reach);pebble*=1.-reach;}
         diffuseColor.rgb=mix(diffuseColor.rgb,beach,sandMask);`)
       .replace('#include <roughnessmap_fragment>',`
         float beachR=texture2D(sandR,beachUV).r;
         float roughnessFactor=mix(roughness,mix(clamp(beachR,.54,.98),mix(.5,.26,reach),beachWet),sandMask);`)
       .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
         vec2 relief=texture2D(sandN,beachUV).xy*2.-1.;
         relief+=grainNear*.16*(texture2D(sandN,beachUV*6.7).yx*2.-1.);
         normal=normalize(normal+mat3(viewMatrix)*vec3(relief.x,0.,-relief.y)*sandMask*mix(.55-.35*beachWet,1.18-.43*beachWet,reach)+mat3(viewMatrix)*vec3(pebble.x,0.,pebble.y)*sandMask*(.85-.35*beachWet));`);
     return;
   }
   s.fragmentShader=wash+'varying vec3 vGw;uniform sampler2D nz;uniform float ry;\n'+SAND+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 float sF=1.-smoothstep(10.,55.,distance(vGw,cameraPosition)),sW=wetAt(vGw-vec3(0.,ry,0.));
 sW=mix(sW,smoothstep(-1.85,-.4,vGw.z+378.16-beachReach(vGw.x)),beachMask(vGw.xz));
 diffuseColor.rgb*=(.86+.28*texture2D(nz,vGw.xz/9.).r)*mix(1.,.82+.36*texture2D(nz,vGw.xz*5.3).b,sF);
 vec2 pebble=vec2(0.);float shoreK=beachMask(vGw.xz);diffuseColor.rgb=mix(gravel(vGw.xz,vGw.y-ry-.08,sW,(1.-shoreK)*(1.-smoothstep(10.,40.,distance(vGw,cameraPosition))),pebble),diffuseColor.rgb*mix(vec3(1.),vec3(.50,.47,.43),sW),shoreK);`).replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(roughness,mix(.66,.28,shoreK),sW);').replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
 normal=normalize(normal+(viewMatrix*vec4(sG(vGw.xz,sF*(1.-sW*.8)),0.)).xyz*mix(.5,1.2,shoreK)+(viewMatrix*vec4(pebble.x,0.,pebble.y,0.)).xyz*(.85-.35*sW));`)};m.customProgramCacheKey=()=>maps?'sand03-gravel':'sand-gravel';m.needsUpdate=true};
 // leaves: lit as one soft crown, not a pile of cards
 const leaf=async m=>{if(m.userData.sk)return;m.userData.sk=1;const t=await get('leaf2_c',1,0);Object.assign(m,{map:t,alphaTest:.38,side:2,roughness:1,alphaToCoverage:!phone,visible:true,envMapIntensity:.8});m.onBeforeCompile=s=>{s.uniforms.time=time;s.uniforms.wind=wind;s.uniforms.sd={value:sun};
   s.vertexShader='varying float bayCrown; uniform float time,wind;varying float vCot;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
 ${leafTone}
 #ifdef USE_INSTANCING
  {float h=instanceMatrix[3].x*.7+instanceMatrix[3].z*.4;vCot=step(.5,uv.x)*step(.5,uv.y);
   if(vCot<.5)transformed.xz+=vec2(sin(time*1.3+h+position.y),cos(time*1.1+h+position.x*2.))*.012*wind*max(0.,position.y);
   // cottonwoods: a slow gust crosses the crown, and each spray trembles on its own twig. The wood stands still
   else{float g=.5+.5*sin(time*.45+h*.35+position.x*.12),k=smoothstep(4.,15.,position.y)*wind,b=dot(floor(position.xz*1.7),vec2(1.7,2.9));vec2 e=uv*2.-1.5;
    transformed.xz+=vec2(sin(time*1.1+h+position.y*.3),cos(time*.9+h+position.x*.4))*.05*k*(.35+g);
    transformed.y+=(e.x*sin(time*4.3+b)+e.y*cos(time*5.1+b))*.09*k*(.25+g);}
  }
 #else
  vCot=0.;
 #endif`);
   s.fragmentShader='#define CLEAN\nvarying float bayCrown,vCot;\n'+s.fragmentShader.replace('#include <normal_fragment_begin>',ONE).replace('#include <color_fragment>',`#include <color_fragment>
 // midsummer green: no yellow or brown left in the leaves
 // except the few gold ones a cottonwood always carries
 diffuseColor.r=min(diffuseColor.r,diffuseColor.g*mix(.74,1.35,vCot));diffuseColor.b=min(diffuseColor.b,diffuseColor.g*mix(.5,.8,vCot));
 diffuseColor.rgb*=mix(vec3(.82,.91,1.07),vec3(1.16,1.08,.92),bayCrown);`).replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
 #if NUM_DIR_LIGHTS>0
 // sun through a thin leaf: yellow-green, seen looking toward the light, and only in the outer crown
 {float thru=max(0.,-dot(normalize(vViewPosition),directionalLights[0].direction));totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.15,1.25,.45)*directionalLights[0].color*(.03+.15*thru*thru)*bayCrown;}
 #endif`)};m.customProgramCacheKey=()=>'leaf';m.needsUpdate=true};
 const ROOM=`vec3 X=dFdx(-vViewPosition),Y=dFdy(-vViewPosition);vec2 a=dFdx(vM),b=dFdy(vM);float dt=a.x*b.y-a.y*b.x;if(abs(dt)>1e-9){vec3 TT=normalize((X*b.y-Y*a.y)/dt),BB=normalize((Y*a.x-X*b.x)/dt),NN=cross(TT,BB),V=normalize(-vViewPosition);if(dot(NN,V)>0.)NN=-NN;vec3 rd=vec3(dot(V,TT),dot(V,BB),0.);rd.z=abs(dot(V,NN));
   vec3 S=vec3(4.2,2.7,4.+1.5*h);vec2 cell=floor(vM/S.xy);vec3 p0=vec3(fract(vM/S.xy)*S.xy,0.),tm=(max(sign(rd),0.)*S-p0)/(abs(rd)+1e-5)*sign(rd+1e-6);float tz=S.z/max(rd.z,.02),t0=min(min(abs(tm.x),abs(tm.y)),tz);vec3 H=p0+rd*t0;vec3 wall=mix(vec3(.62,.58,.52),vec3(.44,.50,.52),h),k;
   if(t0==tz){k=wall;vec2 q=abs(H.xy-vec2(2.1,1.55));if(max(q.x/.7,q.y/.42)<1.)k=mix(vec3(.16,.2,.24),vec3(.5,.36,.22),fract(h*7.));if(H.y<.85&&abs(H.x-2.)<1.15)k=mix(vec3(.24,.25,.28),vec3(.36,.24,.17),fract(h*3.));}else if(abs(tm.y)<=abs(tm.x))k=rd.y>0.?vec3(.72,.71,.68):vec3(.30,.19,.11);else k=wall*.8;
   k*=mix(1.,.28,smoothstep(0.,S.z,H.z));`;
 // plain house glass gets the same rooms
 const pane=m=>{if(m.userData.sk||m.isShaderMaterial)return;m.userData.sk=1;m.onBeforeCompile=s=>{s.uniforms.tile={value:1};s.uniforms.nk=DU.night;metres(s);s.vertexShader='varying vec3 vO;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vO=position;');s.fragmentShader='uniform float nk;varying vec2 vM;varying vec3 vO;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
 {float h=fract(sin(dot(floor(vO.xz*.25),vec2(12.98,78.2)))*43758.5),c=0.;vec3 room=vec3(0.);${ROOM}room=k*.2;float on=step(.46,fract(h*13.7));room=mix(room,k*vec3(1.25,.82,.42)*(on*.95+.012),nk);}totalEmissiveRadiance+=room*(1.-pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),3.))*mix(1.-smoothstep(60.,160.,length(vViewPosition)),1.,nk);}`)};m.customProgramCacheKey=()=>'pane';m.needsUpdate=true};
 // house trim, glass, stone and doors in one mesh: attribute mt says which is which (0 paint, 1 glass, 2 stone, 3 metal, 4 concrete)
 const detail=async m=>{if(m.userData.sk)return;m.userData.sk=1;const[st,sn,cn]=await Promise.all([get('stone_c',1),get('stone_n'),get('conc_c',1)]);m.map=st;m.normalMap=sn;m.roughness=.55;m.onBeforeCompile=s=>{Object.assign(s.uniforms,{tile:{value:1.6},cT:{value:cn},nk:DU.night});metres(s);s.vertexShader='attribute float mt;varying float vT;varying vec3 vO;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
 vT=mt;vO=position;
 #ifdef USE_INSTANCING
  vO+=instanceMatrix[3].xyz*.31;
 #endif`);
   s.fragmentShader='uniform float nk;varying float vT;varying vec3 vO;varying vec2 vM;uniform sampler2D cT;vec3 room=vec3(0.);\n'+s.fragmentShader.replace('#include <map_fragment>',`vec4 sC=texture2D(map,vMapUv);bool isG=abs(vT-1.)<.3,isS=abs(vT-2.)<.3,isM=abs(vT-3.)<.3;if(isS)diffuseColor.rgb=sC.rgb;`).replace('#include <color_fragment>',`#ifdef USE_COLOR
 if(!isS)diffuseColor.rgb*=vColor;
 #endif
 if(abs(vT-4.)<.3)diffuseColor.rgb*=texture2D(cT,vM/3.).rgb*2.3;
 if(isG){vec2 q=floor(vO.xz*.45+vO.yy*.33);float h=fract(sin(dot(q,vec2(12.98,78.2)))*43758.5);float c=smoothstep(.42,.5,abs(fract(vM.x*.42+h)-.5));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.60,.59,.54),max(c,step(.72,h)*step(.12,fract(vM.y*13.)))*step(.3,h)*.8);
  // a room behind the pane, worked out from where you stand: walls, floor, ceiling, and a few things in it
${ROOM}float cu=max(c,0.)*step(.3,h),on=step(.46,fract(h*13.7));room=mix(k*.27*(1.-cu*.85),mix(k*vec3(1.25,.82,.42),vec3(.62,.40,.20),cu)*(on*.95+.012),nk);}}`).replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
 if(isG)totalEmissiveRadiance+=room*(1.-pow(1.-abs(dot(normal,normalize(vViewPosition))),3.))*mix(1.-smoothstep(60.,160.,length(vViewPosition)),1.,nk);`).replace('#include <roughnessmap_fragment>','float roughnessFactor=isG?.04:isM?.35:isS?.95:abs(vT-4.)<.3?.92:roughness;').replace('#include <metalnessmap_fragment>','float metalnessFactor=isG?.55:isM?.7:0.;').replace('#include <normal_fragment_maps>',`if(isS){
 #include <normal_fragment_maps>
 }else if(isG)normal=normalize(normal+.012*vec3(sin(vM.x*3.+vO.y),sin(vM.y*2.6+vO.x),0.));`)};m.customProgramCacheKey=()=>'det';m.needsUpdate=true};
 L.dress=()=>{const J=[],seen=new Set();for(const mats of world.mats||[])for(const k in mats)if(!mats[k].name)mats[k].name=k;world.root.traverse(o=>{for(const m of o.material?[].concat(o.material):[]){if(seen.has(m))continue;seen.add(m);const n=m.name;BK.cloth(m);if(n==='ground')J.push(ground(m));else if(n==='leaf')J.push(leaf(m));else if(n==='cotfloor')J.push(Promise.all([get('cotfloor_c',1),get('cotfloor_n')]).then(([c,b])=>{m.map=c;m.normalMap=b;m.needsUpdate=true}));else if(n==='sand'||n==='shore')J.push(sandy(m));else if(n==='detail')J.push(detail(m));else if(S[n])J.push(skin(m));if(n==='glass')pane(m);if(/^glass/.test(n)){m.envMapIntensity=1.25;m.roughness=.05}}});return Promise.all(J)};

 /* sky */
 aimSun(sun);
 const SK={uniforms:{sd:DU.glow,time,hz:DU.low,mid:DU.mid,top:DU.top,warm:DU.warm,disc:DU.disc,cA:DU.cA,cB:DU.cB,cC:DU.cC,earth:DU.earth,stars:DU.stars},vertexShader:'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',fragmentShader:`varying vec3 d;uniform vec3 sd,hz,mid,top,warm,disc,cA,cB,cC;uniform float time,earth,stars;
 float h2(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
 float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
 float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*ns(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
 vec3 sky(vec3 v){float y=max(v.y,0.),m=max(dot(v,sd),0.);float az=dot(normalize(v.xz+1e-5),normalize(sd.xz))*.5+.5;az=max(az,0.);/* rounding can take it a hair below nothing, which has no power: black specks */vec3 c=mix(hz,mid,1.-exp(-y*3.9));c=mix(c,top,smoothstep(.3,1.,y));c+=warm*pow(az,2.5)*exp(-y*6.5);if(stars>0.){vec2 g=v.xz/(y+.35)*95.;vec2 i=floor(g);float n=h2(i);c+=stars*step(.975,n)*smoothstep(.32,.0,length(fract(g)-.5))*smoothstep(.25,.6,y)*(.25+.6*h2(i+7.))*(1.-.7*az);}c+=disc*(pow(m,900.)*46.+pow(m,60.)*.55+pow(m,9.)*.16);return c;}
 vec4 cl(vec3 v){if(v.y<.012)return vec4(0.);vec2 p=v.xz/(v.y+.16)*.92+time*.0005;float n=fb(p*1.25+fb(p*.7)*.6),cv=smoothstep(.615,.76,n)*smoothstep(.012,.11,v.y);float l=fb((p+sd.xz*.16)*1.25+fb((p+sd.xz*.16)*.7)*.6),sh=clamp((n-l)*3.2+.62,0.,1.);vec3 k=mix(cA,cB,sh);k*=1.-.32*smoothstep(.62,.86,n);float w=smoothstep(.5,.95,fb(vec2(p.x*.55+3.,p.y*2.6)))*.16*smoothstep(.05,.25,v.y)*(1.-smoothstep(.3,.62,v.y));return vec4(mix(cC,k,cv/max(cv+w*(1.-cv),1e-3)),cv+w*(1.-cv));}
 void main(){vec3 v=normalize(d),c=sky(v);vec4 k=cl(v);float m=max(dot(v,sd),0.);c=mix(c,k.rgb+disc*pow(m,12.)*.33,k.a*.94);
 #ifdef ENV
  vec3 gd=mix(vec3(.2,.21,.12),vec3(.3,.29,.26),smoothstep(-.3,-1.,v.y))*1.5*earth;c=mix(gd,c,smoothstep(-.02,.0,v.y));float t=.035+.03*ns(vec2(atan(v.z,v.x)*22.,1.))+.02*ns(vec2(atan(v.z,v.x)*70.,4.));if(v.y>-.02&&v.y<t)c=vec3(.10,.125,.07)*earth;c=min(c,vec3(26.));c=mix(vec3(dot(c,vec3(.3,.55,.15))),c,.62);
 #endif
 gl_FragColor=vec4(c,1.);
 #if !defined(ENV)&&!defined(BAKE)
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 #endif
 }`,side:T.BackSide,depthWrite:false,fog:false};
 // the clouds are worked out onto the six sides of a box, one side now and then, and the picture only looks them up
 const CB=phone?512:1024,cube=new T.WebGLCubeRenderTarget(CB,{type:T.HalfFloatType,generateMipmaps:false,minFilter:T.LinearFilter}),cc=new T.CubeCamera(.1,100,cube),cs=new T.Scene();cs.add(new T.Mesh(new T.SphereGeometry(50,48,32),new T.ShaderMaterial({...SK,uniforms:{...SK.uniforms},defines:{BAKE:1}})));cc.update(r,cs);let cf=0,cn=0;const clouds=()=>{if(++cn%50)return;cf=(cf+1)%5;const f=[0,1,2,4,5][cf],t=r.getRenderTarget();r.setRenderTarget(cube,f);r.render(cs,cc.children[f]);r.setRenderTarget(t)};
 const dome=new T.Mesh(new T.SphereGeometry(1,24,16),new T.ShaderMaterial({uniforms:{sk:{value:cube.texture},belowSurface:{value:false}},vertexShader:SK.vertexShader,fragmentShader:`varying vec3 d;uniform samplerCube sk;uniform bool belowSurface;
 void main(){gl_FragColor=vec4(textureCube(sk,d).rgb,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
  if(belowSurface)gl_FragColor=vec4(.278,.388,.337,1.);
 }`,side:T.BackSide,depthWrite:false,fog:false}));
 // Sample the same cloud cube for distant water reflections.
 // late in the day the water takes on more of the sky, and its true color. Added over the river's own program, which is kept as it is
 const late={value:0},seen=new Set();world.root.traverse(o=>{const m=o.material;if(!m?.userData?.riverSky)return;m.userData.riverSky.value=cube.texture;if(seen.has(m))return;seen.add(m);const own=m.onBeforeCompile,key=m.customProgramCacheKey();
  m.onBeforeCompile=(s,g)=>{own.call(m,s,g);s.uniforms.lateK=late;const put=(a,b)=>{if(!s.fragmentShader.includes(a))throw new Error('river '+a);s.fragmentShader=s.fragmentShader.replace(a,b)};s.fragmentShader='uniform float lateK;\n'+s.fragmentShader;
   put('.rgb*vec3(.86,1.,.88)','.rgb*mix(vec3(.86,1.,.88),vec3(1.12,1.,.98),lateK)');put('clouds,skyWeight*','clouds,min(.86,skyWeight*(1.+1.55*lateK)+.10*lateK)*')};m.customProgramCacheKey=()=>key+'-late'});
 Promise.all([get('shore-gravel_c',1),get('shore-sand_c',1),get('noise')]).then(([c,b,n])=>world.root.traverse(o=>{const q=o.material?.userData?.shore;if(q){q.c.value=c;q.s.value=b;q.n.value=n;q.on.value=1}}));
 dome.scale.setScalar(1);dome.frustumCulled=false;dome.renderOrder=-10;sky.visible=false;sc.add(dome);
 const es=new T.Scene();es.add(new T.Mesh(new T.SphereGeometry(50,48,32),new T.ShaderMaterial({...SK,uniforms:{...SK.uniforms},defines:{ENV:1}})));let envT=null;
 // everything that follows from the time of day and is not read straight from the shared values: the light, the sky picture and its reflections, lamps
 const setTime=()=>{aimSun(sun);const was=r.getRenderTarget();cc.update(r,cs);const pm=new T.PMREMGenerator(r),t=pm.fromScene(es,0,.1,200);pm.dispose();sc.environment=t.texture;envT?.dispose();envT=t;r.setRenderTarget(was);
  sc.environmentIntensity=DAY.open;dl.intensity=DAY.power;dl.color.set(DAY.light);sc.fog.color.setRGB(...DU.low.value.toArray()).lerp(new T.Color(...DU.warm.value.toArray()),.12);lastWidth=null;gp=null;L.lamps();window.SHADE&&SHADE()};
 L.lamps=()=>{const n=DU.night.value;world.root.traverse(o=>{for(const m of o.material?[].concat(o.material):[]){if(/^(lit|bulb|warm)/.test(m.name)&&m.emissive){m.userData.em??=m.emissiveIntensity;m.emissiveIntensity=m.userData.em*(1+n*(m.name==='lit'?3.2:2.2))}else if(m.envMap&&!m.userData.riverSky){m.userData.ei??=m.envMapIntensity;m.envMapIntensity=m.userData.ei*(DAY.dark?.12:DAY.at==='midday'?1:.7)}}})};
 hemi.intensity=.14;sc.fog.near=4000;sc.fog.far=30000;r.toneMappingExposure=.84;

 // A fixed -.0004 bias over 1550 metres separated feet from shadows by
 // up to 62 cm even when the close camera covered just 170 metres.
 // Scale depth and normal offsets to the current shadow texel instead.
 // Keep room lighting and the overview's coarser shadow settings intact.
 const outsideSky=new T.Color(),outsideGround=new T.Color();
 const roomSky=hemi.color.clone(),roomGround=hemi.groundColor.clone();
 let lastInside,lastWidth,lastNormal;let gp=null;
 function daylight(){
  const p=window.WLK?.on && window.WLK.pos;
  const inside=!!(p && world.walk?.inside?.(p.x,p.z));
  const shadow=dl.shadow,c=shadow.camera,width=c.right-c.left;
  if(lastInside===inside && lastWidth===width && shadow.normalBias===lastNormal)return;
  lastInside=inside;lastWidth=width;outsideSky.set(DAY.fillSky);outsideGround.set(DAY.fillGround);
  hemi.color.copy(inside?roomSky:outsideSky);
  hemi.groundColor.copy(inside?roomGround:outsideGround);
  hemi.intensity=inside ? .14 : DAY.fill;
  const close=width<600;
  const texel=width/shadow.mapSize.x;
  shadow.bias=close&&!inside ? -Math.min(.0004,1.25*texel/(c.far-c.near)) : -.0004;
  lastNormal=shadow.normalBias=close&&!inside ? Math.min(.12,.85*texel) : close ? .06 : .35;
 }
 /* contact shadows and final picture */
 const post=!phone&&r.capabilities.isWebGL2,Q=new T.Mesh(new T.PlaneGeometry(2,2)),qc=new T.OrthographicCamera(-1,1,1,-1,0,1),qs=new T.Scene();qs.add(Q);Q.frustumCulled=false;let RT=null,A1,A2,G1,G2,G3,W=0,H=0;L.q=GFX.q;
<<<<<<< HEAD
 const vs='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',U={immersion:{value:0},dimK:DU.dim,dT:{value:null},cT:{value:null},aT:{value:null},nf:{value:new T.Vector2()},pj:{value:new T.Vector2()},px:{value:new T.Vector2()},dir:{value:new T.Vector2()},ht:{value:0},tm:time,gz:{value:0},bT:{value:null},bk:{value:0},ld:{value:0},sv:{value:new T.Vector3()},su:{value:new T.Vector2()},sT:{value:null},sh:{value:0},df:{value:0},sc0:{value:new T.Color()}},Z='uniform sampler2D dT;uniform vec2 nf,pj,px;float vz(vec2 u){vec2 R=vec2(textureSize(dT,0));float d=texelFetch(dT,ivec2(clamp(u,0.,.99999)*R),0).x;return nf.x*nf.y/(nf.y-d*(nf.y-nf.x));}vec3 vp(vec2 u){float z=vz(u);vec2 R=vec2(textureSize(dT,0));u=(floor(clamp(u,0.,.99999)*R)+.5)/R;return vec3((u*2.-1.)*pj*z,-z);}';
 const sm=(f,o)=>new T.ShaderMaterial({uniforms:U,vertexShader:vs,fragmentShader:'varying vec2 v;'+f,depthTest:false,depthWrite:false,...o});
 const mAO=sm(Z+`uniform sampler2D cT;void main(){float z0=vz(v);if(z0>260.){gl_FragColor=vec4(0.,0.,0.,.8);return;}vec3 hue=vec3(0.);vec3 p=vp(v),a=vp(v+vec2(px.x,0.))-p,b=p-vp(v-vec2(px.x,0.)),c=vp(v+vec2(0.,px.y))-p,e=p-vp(v-vec2(0.,px.y));/* at the rim of the screen there is no next spot to look at */if(v.x+px.x>=1.)a=b;if(v.x-px.x<=0.)b=a;if(v.y+px.y>=1.)c=e;if(v.y-px.y<=0.)e=c;vec3 n=normalize(1e-9+cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(e.z)?c:e));
 float g=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),s=0.,s2=0.;float R=min(.22,.9/(z0*pj.y)),R2=min(.38,4.4/(z0*pj.y));
 for(int i=0;i<12;i++){float t=(float(i)+g)/12.,an=(float(i)+g)*2.399963;vec2 o=vec2(cos(an),sin(an))*vec2(pj.y/pj.x,1.);vec3 q=vp(v+o*R*t*.5+o*px*1.5)-p;float l=dot(q,q);s+=max(0.,dot(q,n)-.012*z0*.12-.01)/(l+.02)*step(l,1.6);q=vp(v+o*R2*t*.5+o*px*2.)-p;l=dot(q,q);float k=max(0.,dot(q,n)-.03-.002*z0)/(l+.12)*step(l,18.);s2+=k;if(k>0.)hue+=min(texture2D(cT,v+o*R2*t*.5+o*px*2.).rgb,vec3(1.5))*min(k,1.);}
=======
 const vs='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',U={immersion:{value:0},dimK:DU.dim,dT:{value:null},cT:{value:null},aT:{value:null},nf:{value:new T.Vector2()},pj:{value:new T.Vector2()},px:{value:new T.Vector2()},dir:{value:new T.Vector2()},ht:{value:0},tm:time,gz:{value:0},bT:{value:null},bk:{value:0},ld:{value:0},sv:{value:new T.Vector3()},su:{value:new T.Vector2()},sT:{value:null},hq:near,sh:{value:0},df:{value:0},sc0:{value:new T.Color()}},Z='uniform sampler2D dT;uniform vec2 nf,pj,px;float vz(vec2 u){vec2 R=vec2(textureSize(dT,0));float d=texelFetch(dT,ivec2(clamp(u,0.,.99999)*R),0).x;return nf.x*nf.y/(nf.y-d*(nf.y-nf.x));}vec3 vp(vec2 u){float z=vz(u);vec2 R=vec2(textureSize(dT,0));u=(floor(clamp(u,0.,.99999)*R)+.5)/R;return vec3((u*2.-1.)*pj*z,-z);}';
 const sm=(f,o)=>new T.ShaderMaterial({uniforms:U,vertexShader:vs,fragmentShader:'varying vec2 v;'+f,depthTest:false,depthWrite:false,...o});
 const mAO=sm(Z+`uniform sampler2D cT;uniform float hq;void main(){float z0=vz(v);if(z0>260.){gl_FragColor=vec4(0.,0.,0.,.8);return;}vec3 hue=vec3(0.);vec3 p=vp(v),a=vp(v+vec2(px.x,0.))-p,b=p-vp(v-vec2(px.x,0.)),c=vp(v+vec2(0.,px.y))-p,e=p-vp(v-vec2(0.,px.y));/* at the rim of the screen there is no next spot to look at */if(v.x+px.x>=1.)a=b;if(v.x-px.x<=0.)b=a;if(v.y+px.y>=1.)c=e;if(v.y-px.y<=0.)e=c;vec3 n=normalize(1e-9+cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(e.z)?c:e));
 float g=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),s=0.,s2=0.;float R=min(.22,.9/(z0*pj.y)),R2=min(.38,4.4/(z0*pj.y));
 for(int i=0;i<12;i++){float t=(float(i)+g)/12.,an=(float(i)+g)*2.399963;vec2 o=vec2(cos(an),sin(an))*vec2(pj.y/pj.x,1.);vec3 q=vp(v+o*R*t*.5+o*px*1.5)-p;float l=dot(q,q);s+=max(0.,dot(q,n)-.012*z0*.12-.01)/(l+.02)*step(l,1.6);q=vp(v+o*R2*t*.5+o*px*2.)-p;l=dot(q,q);float k=max(0.,dot(q,n)-.03-.002*z0)/(l+.12)*step(l,18.);s2+=k;if(k>0.&&hq>0.)hue+=min(texture2D(cT,v+o*R2*t*.5+o*px*2.).rgb,vec3(1.5))*min(k,1.);}
>>>>>>> origin/main
 float ao=pow(max(0.,1.-s*.10),1.45)*pow(max(0.,1.-s2*.22),1.35);float sz=2.*z0*px.y*pj.y,cv=max(-dot(a-b,n),-dot(c-e,n))/max(sz,1e-5),ridge=smoothstep(.3,.8,cv)*(1.-smoothstep(1.8,3.,cv))*(1.-smoothstep(14.,45.,z0));
 ao=mix(ao,1.,smoothstep(140.,260.,z0))*(1.+.24*ridge);gl_FragColor=vec4(hue/12.*(1.-smoothstep(60.,140.,z0)),min(1.,ao*.8));}`),
 mBL=sm(Z+`uniform sampler2D aT;uniform vec2 dir;void main(){float z=vz(v),w=0.;vec4 s=vec4(0.);for(int i=-3;i<=3;i++){vec2 u=v+dir*float(i);float k=exp(-float(i*i)*.14)*max(0.,1.-abs(vz(u)-z)/(z*.02+.03));s+=texture2D(aT,u)*k;w+=k;}gl_FragColor=w>0.?s/w:vec4(0.,0.,0.,.8);}`),
 // bright things bleed a little light around them, as they do in a lens
 mBR=sm(`uniform sampler2D cT;uniform vec2 dir;void main(){vec3 s=vec3(0.);for(int i=0;i<4;i++){vec3 c=min(texture2D(cT,v+dir*vec2(i<2?-1.:1.,i%2==0?-1.:1.)).rgb,vec3(12.));s+=c*smoothstep(.75,1.9,max(c.r,max(c.g,c.b)));}gl_FragColor=vec4(s*.25,1.);}`),
 mGB=sm(`uniform sampler2D bT;uniform vec2 dir;void main(){vec3 s=vec3(0.);float w=0.;for(int i=-6;i<=6;i++){float k=exp(-float(i*i)*.07);s+=texture2D(bT,v+dir*float(i)).rgb*k;w+=k;}gl_FragColor=vec4(s/w,1.);}`),
 // shafts: how much open sky lies between this spot and the sun. Trees and roofs in the way leave dark streaks
 mSH=sm(Z+`uniform vec2 su;void main(){vec2 d=su-v;d*=min(1.,.55/max(length(d),1e-4));float g=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),s=0.,w=0.;for(int i=0;i<22;i++){float t=(float(i)+g)/22.,k=1.-.6*t;vec2 u=v+d*t;s+=step(nf.y*.5,vz(u))*k;w+=k;}gl_FragColor=vec4(vec3(s/w),1.);}`),
<<<<<<< HEAD
 mOut=sm(Z+`uniform sampler2D cT,aT,bT,sT;uniform float ht,tm,gz,bk,immersion,sh,df;uniform vec2 su;uniform vec3 sv,sc0;
=======
 mOut=sm(Z+`uniform sampler2D cT,aT,bT,sT;uniform float ht,tm,gz,bk,immersion,sh,df,hq;uniform vec2 su;uniform vec3 sv,sc0;
>>>>>>> origin/main
 // a lens set on the walker: things right by the camera go soft, and the far distance very slightly
 vec3 lens(vec2 u,vec3 c){float H=float(textureSize(cT,0).y)/1000.,z=vz(u),r=(4.5*smoothstep(.62,.25,z/df)+1.15*smoothstep(160.,900.,z)*step(z,nf.y*.5))*H;if(r<.5)return c;vec2 p=r/vec2(textureSize(cT,0));vec3 s=c;float w=1.;for(int i=0;i<8;i++){float a=float(i)*2.4,q=sqrt((float(i)+.7)/8.);vec2 o=u+vec2(cos(a),sin(a))*q*p;float zz=vz(o),k=z<df?1.:step(150.,zz);s+=min(texture2D(cT,o).rgb,vec3(6.))*k;w+=k;}return s/w;}
 // film: a shoulder on the bright end, warm light and cool shade, a darker rim, fine grain
 uniform float dimK,ld;
 /* haze is the scene's own, light and only on foot (L.render). Only the glow around bright things is added here */vec3 air(vec3 c){return(c+texture2D(bT,v).rgb*bk*.16)*mix(1.,.97,gz);}
 vec3 film(vec3 k){float l=dot(k,vec3(.2126,.7152,.0722));float bl=smoothstep(.02,.16,k.b-k.r);vec3 g=mix(vec3(l),k,mix(.95,1.06,bl));g=mix(g,g*g*(3.-2.*g),.34);/* late in the day color runs deeper */g=max(mix(vec3(dot(g,vec3(.2126,.7152,.0722))),g,1.+.24*ld),vec3(0.));g*=mix(vec3(.965,1.,1.035),mix(vec3(1.03,1.003,.965),vec3(1.),bl),smoothstep(.12,.72,l));vec2 q=(v-.5)*vec2(1.05,.95);g*=1.-.45*dot(q,q)*smoothstep(.12,.6,dot(q,q)*2.);g+=(fract(sin(dot(floor(gl_FragCoord.xy)+fract(tm)*61.,vec2(12.9898,78.233)))*43758.5)-.5)*.018*(1.-l*.6);return mix(k,g,gz);}
<<<<<<< HEAD
 void main(){vec2 w=v;if(ht>0.){float z=min(min(vz(v),vz(v-vec2(0.,.004))),vz(v+vec2(0.,.004))),k=smoothstep(70.,420.,z)*(1.-smoothstep(1500.,4000.,z))*ht;w+=vec2(sin(v.y*620.+tm*5.3+sin(v.x*41.+tm*1.7)*1.6),.5*sin(v.y*410.-tm*6.1+v.x*70.))*k*.00055;}vec4 c=texture2D(cT,w);if(df>0.)c.rgb=lens(w,c.rgb);vec4 near=texture2D(aT,v);float a=near.a*1.25;vec3 own=c.rgb/(max(c.r,max(c.g,c.b))+.22);{float g=step(c.r*.95,c.g)*smoothstep(1.7,2.4,c.g/max(c.b,1e-4));a=mix(a,1.-(1.-a)*.4,g);}gl_FragColor=vec4(c.rgb*mix(vec3(a),vec3(1.),vec3(.06,.05,.04))+own*near.rgb*.55,1.);if(sh>.003){float d=length((su-v)*vec2(pj.x/pj.y,1.));gl_FragColor.rgb+=sc0*texture2D(sT,v).r*sh*(.035+.13*exp(-d*3.2))*smoothstep(3.,60.,vz(v));}if(gz>.003)gl_FragColor.rgb=air(gl_FragColor.rgb);
=======
 void main(){vec2 w=v;if(ht>0.){float z=min(min(vz(v),vz(v-vec2(0.,.004))),vz(v+vec2(0.,.004))),k=smoothstep(70.,420.,z)*(1.-smoothstep(1500.,4000.,z))*ht;w+=vec2(sin(v.y*620.+tm*5.3+sin(v.x*41.+tm*1.7)*1.6),.5*sin(v.y*410.-tm*6.1+v.x*70.))*k*.00055;}vec4 c=texture2D(cT,w);if(df>0.)c.rgb=lens(w,c.rgb);vec4 near=texture2D(aT,v);float a=near.a*1.25;vec3 own=c.rgb/(max(c.r,max(c.g,c.b))+.22);{float g=step(c.r*.95,c.g)*smoothstep(1.7,2.4,c.g/max(c.b,1e-4));a=mix(a,1.-(1.-a)*.4,g);}gl_FragColor=vec4(c.rgb*mix(vec3(a),vec3(1.),vec3(.06,.05,.04))+own*near.rgb*.55*hq,1.);if(sh>.003){float d=length((su-v)*vec2(pj.x/pj.y,1.));gl_FragColor.rgb+=sc0*texture2D(sT,v).r*sh*(.035+.13*exp(-d*3.2))*smoothstep(3.,60.,vz(v));}if(gz>.003)gl_FragColor.rgb=air(gl_FragColor.rgb);
>>>>>>> origin/main
 // Optical path through silty water. Warm wavelengths fall off first.
 if(immersion>0.){
   float path=min(length(vp(v)),12.);
   vec3 transmit=exp(-vec3(.96,.59,.68)*path);
   vec3 scatter=dimK*vec3(.059,.112,.096)*exp(-.43*immersion);
   vec3 filtered=gl_FragColor.rgb*transmit+scatter*(1.-transmit);
   gl_FragColor.rgb=mix(gl_FragColor.rgb,filtered,smoothstep(0.,.09,immersion));
 }
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 vec3 k=gl_FragColor.rgb;float l=dot(k,vec3(.2126,.7152,.0722));k=mix(vec3(l),k,1.04);if(gz>.003)k=film(k);gl_FragColor.rgb=k+(fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))-.5)/255.;}`);
 const size=()=>{const v=r.getDrawingBufferSize(new T.Vector2());if(v.x===W&&v.y===H&&RT)return;W=v.x;H=v.y;for(const t of[RT,A1,A2,G1,G2,G3])if(t){t.depthTexture&&t.depthTexture.dispose();t.dispose()}RT=new T.WebGLRenderTarget(W,H,{type:T.HalfFloatType,samples:GFX.samples,depthTexture:new T.DepthTexture(W,H,T.FloatType)});const o={type:T.UnsignedByteType,depthBuffer:false};A1=new T.WebGLRenderTarget(W>>1,H>>1,o);A2=new T.WebGLRenderTarget(W>>1,H>>1,o);const h={type:T.HalfFloatType,depthBuffer:false};G1=new T.WebGLRenderTarget(W>>2,H>>2,h);G2=new T.WebGLRenderTarget(W>>2,H>>2,h);G3=new T.WebGLRenderTarget(W>>2,H>>2,o)};
 const pass=(m,t)=>{Q.material=m;r.setRenderTarget(t);r.render(qs,qc)};
 // Google's ground already looks like a photo, so undo the tone curve it is about to get
 const INV=`{vec3 y=gl_FragColor.rgb;{float l=dot(y,vec3(.2126,.7152,.0722));vec3 w=y*vec3(1.42,1.08,.66);w*=l/max(dot(w,vec3(.2126,.7152,.0722)),1e-4);y=mix(y,w,wk);}y=clamp(y,0.,.985);y=mat3(0.64303825,0.05926869,0.00596190,0.31118675,0.93143649,0.06392902,0.04577546,0.00929492,0.93011838)*y;y=clamp(y,0.,.99);vec3 A=1.-.983729*y,B=.0245786-.432951*y,C=-(.000090537+.238081*y);vec3 x=(-B+sqrt(max(B*B-4.*A*C,0.)))/(2.*A);gl_FragColor.rgb=max(mat3(1.76474097,-0.14702785,-0.03633683,-0.67577768,1.16025151,-0.16243644,-0.08896329,-0.01322366,1.19877327)*x,0.)*.6/${r.toneMappingExposure.toFixed(4)};}`;
 const warm={value:0};L.tile=m=>{m.toneMapped=false;if(m.color)m.color=DAY.ground;L.clip=clip;m.onBeforeCompile=s=>{cut(s);if(!post)return;s.uniforms.wk=warm;s.fragmentShader='uniform float wk;\n'+s.fragmentShader.replace('#include <tonemapping_fragment>',INV)};m.customProgramCacheKey=()=>'tile'+!!post};

 /* grass blades: a picture of the ground from straight above says where it is green, how high it is and how it is lit */
 L.eye=new T.Vector3();L.go=new T.Vector3();L.gt=new T.Vector2();let GM=null,blades=null,gc=null;const GS=52,GN=512;
 if(post){gc=new T.OrthographicCamera(-GS/2,GS/2,GS/2,-GS/2,.05,9);gc.up.set(0,0,-1);gc.layers.enable(1);GM=new T.WebGLRenderTarget(GN,GN,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,depthTexture:new T.DepthTexture(GN,GN,T.FloatType)});
  blades=new T.Group();blades.visible=false;sc.add(blades);const UN={gm:{value:GM.texture},gd:{value:GM.depthTexture},o:{value:L.go},ct:{value:L.gt},time};
  // two layers: thick short blades around your feet, then bigger, sparser tufts out to where single blades can no longer be seen
  // N, D: cells across and their size. B blades to a tuft. PS cells to a patch. r0 r1: grows in; r2 r3: shrinks away
  const layer=({N,D,B,PS,w0,w1,h0,h1,r0,r1,r2,r3,sp,flat})=>{const v=[];let s=9;const R=()=>(s=s*16807%2147483647)/2147483647;for(let i=0;i<B;i++){const a=R()*6.28,x=(R()-.5)*D*sp,z=(R()-.5)*D*sp,w=w0+R()*(w1-w0),h=.55+R()*.6,lx=(R()-.5)*1.1,lz=(R()-.5)*1.1,c=Math.cos(a)*w,e=Math.sin(a)*w,m=.55;if(flat)v.push(x-c,0,z-e,x+c,0,z+e,x+lx,h,z+lz);else v.push(x-c,0,z-e,x+c,0,z+e,x+lx*.3+c*.75,h*m,z+lz*.3+e*.75,x-c,0,z-e,x+lx*.3+c*.75,h*m,z+lz*.3+e*.75,x+lx*.3-c*.75,h*m,z+lz*.3-e*.75,x+lx*.3-c*.75,h*m,z+lz*.3-e*.75,x+lx*.3+c*.75,h*m,z+lz*.3+e*.75,x+lx,h,z+lz)}
   const P=new T.Float32BufferAttribute(v,3),PT=new Map();for(let i=0;i<N;i++)for(let j=0;j<N;j++){const x=i-N/2+.5,z=j-N/2+.5,q=Math.hypot(x,z)*D;if(q>r3+D||q<r0-D*2)continue;const a=Math.floor(i/PS),b=Math.floor(j/PS),k=a*99+b;if(!PT.has(k))PT.set(k,{x:((a+.5)*PS-N/2)*D,z:((b+.5)*PS-N/2)*D,l:[]});PT.get(k).l.push(x,z)}
   const m=new T.MeshBasicMaterial({side:2});m.onBeforeCompile=s=>{Object.assign(s.uniforms,UN);s.vertexShader='attribute vec2 gid;uniform sampler2D gm,gd;uniform vec3 o;uniform vec2 ct;uniform float time;varying vec3 vB;\n'+s.vertexShader.replace('#include <begin_vertex>',`vec2 cell=floor(ct/${D.toFixed(3)})+gid;vec2 hs=fract(sin(vec2(dot(cell,vec2(127.1,311.7)),dot(cell,vec2(269.5,183.3))))*43758.5453);float an=hs.x*6.283,ca=cos(an),sa=sin(an);vec2 c0=(cell+hs*.9)*${D.toFixed(3)};vec3 P=position;float dc=length(c0-ct),fd=smoothstep(${r0.toFixed(1)},${r1.toFixed(1)},dc)*(1.-smoothstep(${r2.toFixed(1)},${r3.toFixed(1)},dc)),hh=mix(${h0},${h1},hs.y*hs.y)*fd;
 float tp=P.y;vec2 lean=vec2(ca*P.x-sa*P.z,sa*P.x+ca*P.z),q=c0+lean*mix(1.,.5,tp)*(${flat?'1.':'1.+dc*.05'});
 vec2 ug=c0+(hs.yx-.5)*.20,uc=vec2((ug.x-o.x)/${GS}.+.5,.5-(ug.y-o.z)/${GS}.),u0=vec2((c0.x-o.x)/${GS}.+.5,.5-(c0.y-o.z)/${GS}.);vec3 k=textureLod(gm,uc,2.).rgb;if(k.g<k.r*.94||k.g<k.b*1.8)k=textureLod(gm,uc,0.).rgb;vec3 k0=textureLod(gm,uc,0.).rgb;float dd=textureLod(gd,uc,0.).x;float ok=step(k.r*.94,k.g)*step(k.b*1.8,k.g)*step(k0.b*1.5,k0.g)*step(k0.r*.90,k0.g)*step(dd,.999)*step(.0001,k.g)*step(.02,fd);for(int i=0;i<4;i++){vec2 e=i<2?vec2(float(i)*2.-1.,0.):vec2(0.,float(i)*2.-5.);ok*=step((textureLod(gd,uc+e*.0065,0.).x-dd)*8.95,.32);}
 float yg=o.y-.05-dd*8.95;{float up=(dd-textureLod(gd,u0,0.).x)*8.95;if(up>.015&&up<.14)yg+=up-.012;}hh*=ok;q+=vec2(sin(time*1.7+c0.x*.8)+.5*sin(time*3.1+c0.y*2.3),cos(time*1.4+c0.y*.8))*.007*tp*tp;vec3 transformed=vec3(q.x,yg+tp*hh-.004,q.y);if(ok<.5)transformed=vec3(0.,-99.,0.);
 // a drift of dry and deep green tufts, darker down in the roots, bright where the sun comes through the tips
 float dr=sin(c0.x*.31+sin(c0.y*.23)*2.)*sin(c0.y*.27+1.3)*.5+.5;vec3 tn=mix(vec3(.90,1.03,.82),vec3(1.16,1.04,.80),clamp(hs.x*.75+dr*.45-.1,0.,1.));vB=k*tn*mix(${flat?'1.02,1.44':'.80,1.95'},tp)*(.86+.3*hs.y);vB=mix(vB,k*1.16,${flat?`smoothstep(${((r1+r2)/2).toFixed(1)},${r3.toFixed(1)},dc)`:'0.'});`);s.fragmentShader='varying vec3 vB;\n'+s.fragmentShader.replace('#include <color_fragment>','diffuseColor.rgb=clamp(vB,0.,4.);')};m.customProgramCacheKey=()=>'blade'+D;
   for(const q of PT.values()){const h=new T.InstancedBufferGeometry();h.setAttribute('position',P);h.setAttribute('gid',new T.InstancedBufferAttribute(new Float32Array(q.l),2));h.instanceCount=q.l.length/2;h.boundingSphere=new T.Sphere(new T.Vector3(),PS*D*.75+1.2);const o=new T.Mesh(h,m);o.userData.q=q;o.userData.D=D;blades.add(o)}};
  // Around your feet every blade is its own: where it stands, how tall and wide it is, which way it bends, its green, and the light on it.
  // position: x is the side of the blade (narrowing to the tip), y how far up it, z its number in the patch
  const strands=({N,D,B,PS,seed,r2,r3,hi})=>{const v=[],T5=[0,.36,.7,1],W5=[1,.92,.62,0];for(let b=0;b<B;b++)for(let i=0;i<3;i++){const a=T5[i],c=T5[i+1],p=W5[i],q=W5[i+1];v.push(-p,a,b,p,a,b,q,c,b);if(q)v.push(-p,a,b,q,c,b,-q,c,b)}
   const P=new T.Float32BufferAttribute(v,3),PT=new Map();for(let i=0;i<N;i++)for(let j=0;j<N;j++){const x=i-N/2+.5,z=j-N/2+.5,q=Math.hypot(x,z)*D;if(q>r3+D)continue;const a=Math.floor(i/PS),b=Math.floor(j/PS),k=a*99+b;if(!PT.has(k))PT.set(k,{x:((a+.5)*PS-N/2)*D,z:((b+.5)*PS-N/2)*D,l:[]});PT.get(k).l.push(x,z)}
   const m=new T.MeshBasicMaterial({side:2});m.onBeforeCompile=s=>{Object.assign(s.uniforms,UN,{sunK:{value:sun},nightK:DU.night});s.vertexShader=`attribute vec2 gid;uniform sampler2D gm,gd;uniform vec3 o,sunK;uniform vec2 ct;uniform float time,nightK;varying vec3 vB;varying float vSide;
vec3 h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}\n`+s.vertexShader.replace('#include <begin_vertex>',`
 vec2 cell=floor(ct/${D.toFixed(3)})+gid;vec3 r1=h3(vec3(cell,position.z*7.+${seed.toFixed(1)})),r2=h3(vec3(cell.yx+3.7,position.z*13.+${(seed+5).toFixed(1)}));
 vec2 c0=(cell+.5)*${D.toFixed(3)},b0=c0+(r1.xy-.5)*${(D*1.7).toFixed(3)};float dc=length(c0-ct),fd=1.-smoothstep(${r2.toFixed(1)},${r3.toFixed(1)},dc),t=position.y;
 vec2 ug=c0+(r1.xz-.5)*.19,uc=vec2((ug.x-o.x)/${GS}.+.5,.5-(ug.y-o.z)/${GS}.),u0=vec2((c0.x-o.x)/${GS}.+.5,.5-(c0.y-o.z)/${GS}.);vec3 k=textureLod(gm,uc,2.).rgb;if(k.g<k.r*.94||k.g<k.b*1.8)k=textureLod(gm,uc,0.).rgb;vec3 k0=textureLod(gm,uc,0.).rgb;float dd=textureLod(gd,uc,0.).x;float ok=step(k.r*.94,k.g)*step(k.b*1.8,k.g)*step(k0.b*1.5,k0.g)*step(k0.r*.90,k0.g)*step(dd,.999)*step(.0001,k.g)*step(.02,fd);for(int i=0;i<4;i++){vec2 e=i<2?vec2(float(i)*2.-1.,0.):vec2(0.,float(i)*2.-5.);ok*=step((textureLod(gd,uc+e*.0065,0.).x-dd)*8.95,.32);}
 // growth: patches of longer and shorter lawn, most blades near the mown height, a few that missed the mower
 float lush=sin(b0.x*.9+sin(b0.y*.7)*2.)*sin(b0.y*.8+1.1)*.5+.5,hh=(mix(.040,.074,r1.z*.7+lush*.3)+.030*step(.93,r2.x))*fd*ok,an=r2.x*39.5,bend=.18+.75*r2.y*r2.y;
 vec2 f=vec2(cos(an),sin(an)),n=vec2(-f.y,f.x);float gust=sin(time*1.7+b0.x*.8+b0.y*.5)+.5*sin(time*3.1+b0.y*2.3+r1.x*3.);
 float w=mix(.0014,.0027,r2.z)*(1.+dc*.33);vec2 q=b0+f*bend*hh*t*t+vec2(.012,.009)*gust*t*t*hh*9.+n*position.x*w;
 float yg=o.y-.05-dd*8.95;{float up=(dd-textureLod(gd,u0,0.).x)*8.95;if(up>.015&&up<.14)yg+=up-.012;}vec3 transformed=ok<.5?vec3(0.,-99.,0.):vec3(q.x,yg+hh*t*(1.-.30*bend*t)-.004,q.y);
 // light: a blade is brightest when its flat side meets the sun, glows when the sun is behind it, and stands in its neighbours' shade at the root
 vec3 N0=normalize(vec3(f.x*(-1.+t*.6),.35+bend*t,f.y*(-1.+t*.6)));float day=1.-nightK,face=abs(dot(N0,sunK)),glow=pow(max(dot(normalize(transformed-cameraPosition),sunK),0.),3.);
 vec3 hue=mix(vec3(.70,.99,.66),vec3(1.00,1.03,.60),r1.y*.65+lush*.2);hue=mix(hue,vec3(1.75,1.26,.80),step(.968,r2.y)*.7);
 vB=k*hue*mix(.34,1.46,pow(t,.8))*(.72+.62*face*day+.25*nightK)*(1.+.9*glow*t*day)*(.84+.32*r1.x)*1.12;vB=mix(vB,k*1.10,smoothstep(${(r2*.6).toFixed(1)},${r3.toFixed(1)},dc)*.7);vSide=position.x/max(1.-t*.7,.3);`);
 s.fragmentShader='varying vec3 vB;varying float vSide;\n'+s.fragmentShader.replace('#include <color_fragment>','float vS=clamp(vSide,-1.,1.);diffuseColor.rgb=clamp(vB,0.,4.)*(1.+.16*vS)*(1.-.20*(1.-smoothstep(.0,.22,abs(vS))));')};m.customProgramCacheKey=()=>'strand'+seed;
   for(const q of PT.values()){const h=new T.InstancedBufferGeometry();h.setAttribute('position',P);h.setAttribute('gid',new T.InstancedBufferAttribute(new Float32Array(q.l),2));h.instanceCount=q.l.length/2;h.boundingSphere=new T.Sphere(new T.Vector3(),PS*D*.75+1.2);const o=new T.Mesh(h,m);o.userData.q=q;o.userData.D=D;o.userData.hi=hi;blades.add(o)}};
  strands({N:180,D:.074,B:3,PS:45,seed:1,r2:4.6,r3:6.6});
  // on High twice as many, and as many again right around you
  strands({N:180,D:.074,B:3,PS:45,seed:9,r2:4.6,r3:6.6,hi:1});
  strands({N:150,D:.066,B:7,PS:50,seed:20,r2:3,r3:4.9,hi:1});
  layer({N:226,D:.21,B:8,PS:46,w0:.006,w1:.012,h0:.05,h1:.095,r0:3.4,r1:6.2,r2:15,r3:23.5,sp:1.5,flat:1});
  blades.at=(x,y,z)=>{for(const o of blades.children){const D=o.userData.D;o.visible=!o.userData.hi||L.q>.9;o.geometry.boundingSphere.center.set(Math.floor(x/D)*D+o.userData.q.x,y,Math.floor(z/D)*D+o.userData.q.z)}}}
 const map=p=>{gp=p.clone();const ry=world.root.position.y,y=p.y+1.05+ry;L.my=ry;gc.position.set(p.x,y,p.z);gc.lookAt(p.x,y-1,p.z);gc.updateMatrixWorld();const f=sc.fog,f0=f.near,f1=f.far,b=land.visible,a=r.shadowMap.autoUpdate;f.near=1e7;f.far=2e7;land.visible=dome.visible=blades.visible=false;r.shadowMap.autoUpdate=false;const c0=r.getClearColor(new T.Color()),a0=r.getClearAlpha();r.setClearColor(0,0);r.setRenderTarget(GM);r.clear();r.render(sc,gc);r.setRenderTarget(null);r.setClearColor(c0,a0);f.near=f0;f.far=f1;land.visible=b;dome.visible=blades.visible=true;r.shadowMap.autoUpdate=a;if(L.go)L.go.set(p.x,y,p.z);blades.position.y=0};
 // walker's position, or null when flying. fast is true in a moving truck
 // Mobile skips the depth compositor. Use scene fog for the submerged pass.
 const immersion=()=>{const d=.08+world.root.position.y-cam.position.y;
   return d>0&&world.walk?.water?.wet(cam.position.x,cam.position.z)?d:0};
 if(!post){
   const air=sc.fog,water=new T.FogExp2('#476356',.57),before=sc.onBeforeRender;
   sc.onBeforeRender=function(renderer,scene,camera,...args){
     before.call(this,renderer,scene,camera,...args);
     if(camera===cam){
       const depth=immersion();
       water.density=.57+.16*Math.min(2,depth);
       dome.material.uniforms.belowSurface.value=depth>0;
       sc.fog=depth>0?water:air;
     }
   };
 }
 let foot=null;L.foot=(p,fast)=>{foot=p;L.fast=fast};

 let nt=0,sl=0,js=0,last=0,ch=0,low=0,wait=5000;let bad=0;L.s=LITE.soft?.6:1;const refit=()=>{W=0;if(L.resize)L.resize()};L.fit=()=>r.setPixelRatio(Math.max(GFX.level==='low'?.5:.7,Math.min(devicePixelRatio||1,phone?1.6:2,Math.sqrt((phone?1.5e6:GFX.px)/(innerWidth*innerHeight)))*L.s));r.info.autoReset=false;
 // a new graphics setting: start from full sharpness and measure again
 GFX.change.push(()=>{if(phone)return;L.q=GFX.q;L.s=1;nt=sl=js=low=bad=0;L.t0=performance.now()-1500;refit()});
<<<<<<< HEAD
 L.render=t=>{daylight();/* far things pale a little when you stand on the ground (Seth, Jan 1, 2027: haze is fine). Clear from the air */{const k=foot?1-T.MathUtils.smoothstep(cam.position.y,25,160):0,f=sc.fog;if(f){f.near=4000*(1-k);f.far=30000+(4600-30000)*k}}r.info.reset();time.value=t;warm.value+=((foot?1:0)-warm.value)*.08;const now=performance.now(),dt=now-last;last=now;
=======
 L.render=t=>{daylight();{const to=L.fast&&foot?0:1;near.value+=(to-near.value)*.08;if(Math.abs(to-near.value)<.01)near.value=to}/* far things pale a little when you stand on the ground (Seth, Jan 1, 2027: haze is fine). Clear from the air */{const k=foot?1-T.MathUtils.smoothstep(cam.position.y,25,160):0,f=sc.fog;if(f){f.near=4000*(1-k);f.far=30000+(4600-30000)*k}}r.info.reset();time.value=t;warm.value+=((foot?1:0)-warm.value)*.08;const now=performance.now(),dt=now-last;last=now;
>>>>>>> origin/main
  // keep it smooth: if the graphics chip is behind, give up a little sharpness, and take it back when there is room again.
  // Slow frames that are not the chip's fault (loading, a busy processor, a hidden page) are not counted
  if(L.done&&(L.t0??=now)&&now-L.t0>4000&&dt<600&&document.visibilityState==='visible'){sl+=dt;js+=L.js||0;if(++nt>=60||sl>2500){const a=sl/nt,b=js/nt;nt=0;sl=0;js=0;if(!L.lock){if(a>17.9&&(LITE.on||b<a*.6)){if(a<24&&++bad<2);else if(L.s>(LITE.on?.6:.72)){bad=0;L.s*=a>30?.78:.9;ch=now;refit()}else if(++low>1)stepDown()}else if(bad=0,a<17.4&&L.s<1&&now-ch>wait){L.s=Math.min(1,L.s/.9);wait=Math.min(6e4,wait*1.6);ch=now;refit()}}}}
  clouds();BK.frame(cam.position,!!foot);WG.frame(foot,GFX.q,L.fast);late.value=DAY.at==='dusk'?1:DAY.at==='afternoon'?.45:0;
  if(blades){blades.visible=!!foot&&!L.fast&&foot.y>1.2&&L.q>.4&&L.done;if(blades.visible){if(!gp||gp.distanceTo(foot)>2.4||Math.abs(world.root.position.y-L.my)>.015||(L.mt=(L.mt||0)+1)%240===0)map(foot);L.gt.set(foot.x,foot.z);blades.at(foot.x,foot.y+world.root.position.y,foot.z)}else gp=null}
  if(!post){r.render(sc,cam);return}size();r.setRenderTarget(RT);r.render(sc,cam);U.dT.value=RT.depthTexture;U.cT.value=RT.texture;U.nf.value.set(cam.near,cam.far);const ty=Math.tan(cam.fov*Math.PI/360);U.pj.value.set(ty*cam.aspect,ty);U.px.value.set(1/(W>>1),1/(H>>1));
  if(L.q>0&&(foot||cam.position.y<350)){pass(mAO,A1);U.aT.value=A1.texture;U.dir.value.set(1/(W>>1),0);pass(mBL,A2);U.aT.value=A2.texture;U.dir.value.set(0,1/(H>>1));pass(mBL,A1);U.aT.value=A1.texture}else{r.setRenderTarget(A1);const c0=r.getClearColor(new T.Color());r.setClearColor(0,.8);r.clear();r.setClearColor(c0,1);U.aT.value=A1.texture}
  U.immersion.value=immersion();
  U.ht.value+=((foot&&L.q>0?1:0)-U.ht.value)*.05;U.gz.value=BK.w;U.ld.value=DAY.at==='midday'?0:DAY.at==='afternoon'?1:.45;U.sv.value.copy(sun).transformDirection(cam.matrixWorldInverse);{const q=U.sv.value,f=-q.z,on=foot&&L.q>.5&&!U.immersion.value&&!DAY.dark&&f>.12;U.sh.value=0;U.sT.value=null;if(on){U.su.value.set(q.x/f/U.pj.value.x*.5+.5,q.y/f/U.pj.value.y*.5+.5);const off=Math.max(Math.abs(U.su.value.x-.5),Math.abs(U.su.value.y-.5)),k=T.MathUtils.smoothstep(f,.12,.45)*(1-T.MathUtils.smoothstep(off,.9,1.9));if(k>.01){pass(mSH,G3);U.sh.value=k;U.sc0.value.copy(dl.color)}}
   U.sT.value=G3.texture;U.df.value=foot&&!L.fast&&L.q>.5&&!U.immersion.value?Math.max(1.2,cam.position.distanceTo(L.eye.set(foot.x,foot.y+world.root.position.y+1.2,foot.z))):0}
  U.bk.value=0;U.bT.value=G2.texture;if(BK.w>.01&&L.q>.5){const a=1/(W>>2),b=1/(H>>2);U.dir.value.set(a*.6,b*.6);U.bT.value=null;pass(mBR,G1);U.bT.value=G1.texture;U.dir.value.set(a*1.5,0);pass(mGB,G2);U.bT.value=G2.texture;U.dir.value.set(0,b*1.5);pass(mGB,G1);U.bT.value=G1.texture;U.bk.value=BK.w}pass(mOut,null)};L.block=BK;
 setTime();DAY.change.push(setTime);if(world.walk?.water)glows({root:world.root,wet:world.walk.water.wet,time,tone:!post});
 L.ready=L.dress().then(()=>{L.done=true;L.lamps();window.SHADE&&SHADE()});window.LOOK=L;return L}
