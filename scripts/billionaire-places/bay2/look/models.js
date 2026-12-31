import {loadPilot} from '../../../bay-vehicles/pilot.js';
import {paintBadges} from './badges.js';
import {mix as MIX, chassis, configure, customize} from './fleetVariants.js';
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {swap} from '../../kit.js';
import MORE from './kinds.json';
import {people} from './people.js';
// Cars and people made in models.py. They load after the page opens; anything placed before that waits in a list.
let G=null;const wait=[],cb=[];export const onModels=f=>G?f(G):cb.push(f);
// What you see through a car's windows. There is nothing behind the glass: for every dot of glass the line of sight is followed on
// into the cabin until it meets a seat, the dash, the wheel, a door or the driver, or comes out of a window on the other side.
// CB: how high the doors reach, front edge and back edge of the front door, roof (10 more when there is no back seat)
const CABIN=`
float rb(vec3 p,vec3 b,float r){vec3 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;}
vec4 CBx;float DRV;
float cabD(vec3 p,out int m){float h=CBx.x,f=h-.62,z=CBx.z-.25,R=mod(CBx.w,10.),k=clamp((R-h)/.6,.55,1.);m=1;vec3 q=vec3(abs(p.x)-.41,p.y,p.z);
 float d=rb(q-vec3(0.,f+.24,z),vec3(.25,.10,.27),.06);float c=cos(.2),s=sin(.2);vec3 a=q-vec3(0.,f+.58,z+.30);a.yz=mat2(c,s,-s,c)*a.yz;d=min(d,rb(a,vec3(.235,.33*k+.02,.075),.06));d=min(d,rb(q-vec3(0.,min(R-.2,f+1.0),z+.41),vec3(.125,.085,.05),.045));
 if(CBx.w<10.){vec3 b=p-vec3(0.,f+.24,z+.98);d=min(d,rb(b,vec3(.68,.10,.25),.05));b=p-vec3(0.,f+.58,z+1.27);b.yz=mat2(c,s,-s,c)*b.yz;d=min(d,rb(b,vec3(.68,.32*k,.07),.05));b=vec3(abs(p.x)-.42,p.y-min(R-.2,f+.98),p.z-z-1.37);d=min(d,rb(b,vec3(.12,.07,.05),.04));}
 float e=rb(p-vec3(0.,h-.12,CBx.y+.06),vec3(.80,.15,.22),.06);e=min(e,rb(p-vec3(0.,h+.02,CBx.y+.27),vec3(.13,.08,.015),.01));if(e<d){d=e;m=2;}
 vec3 w=p-vec3(-.42,h+.0,CBx.y+.46);float cw=cos(.42),sw=sin(.42);w.yz=mat2(cw,-sw,sw,cw)*w.yz;e=length(vec2(length(w.xy)-.18,w.z))-.018;e=min(e,rb(w,vec3(.17,.02,.012),.01));if(e<d){d=e;m=3;}
 if(DRV>.5){vec3 b=p-vec3(-.41,min(R-.20,f+1.02),z+.16);e=length(b*vec3(1.1,.85,1.))-.105;if(e<d){d=e;m=b.y>.03||b.z>.03?5:4;}b=p-vec3(-.41,f+.58,z+.13);e=rb(b,vec3(.21,.27*k+.03,.12),.10);b=vec3(abs(p.x+.42)-.19,p.y-h+.10,p.z-mix(z+.08,CBx.y+.5,.5));b.yz=mat2(.98,-.2,.2,.98)*b.yz;e=min(e,rb(b,vec3(.045,.045,(z-CBx.y)*.32),.04));if(e<d){d=e;m=6;}}
 return d;}
vec3 cabin(vec3 ro,vec3 rd,vec3 up){float h=CBx.x,f=h-.62,R=mod(CBx.w,10.),W=.84;float t=0.;int m=0;bool hit=false;for(int i=0;i<30;i++){vec3 p=ro+rd*t;float d=cabD(p,m);if(d<.006){hit=true;break;}t+=d;if(t>4.6)break;}
 vec3 iv=1./(abs(rd)+1e-5)*sign(rd+1e-7);float tx=((rd.x>0.?W:-W)-ro.x)*iv.x,ty=((rd.y>0.?R-.07:f)-ro.y)*iv.y,zb=CBx.w<10.?CBx.z+1.25:CBx.z+.42,tz=((rd.z>0.?zb:CBx.y-.12)-ro.z)*iv.z,te=min(max(tx,.0),min(max(ty,.0),max(tz,.0)));
 if(hit&&t<te+.12){vec3 p=ro+rd*t;int q;float e=.004;vec3 n=normalize(vec3(cabD(p+vec3(e,0.,0.),q),cabD(p+vec3(0.,e,0.),q),cabD(p+vec3(0.,0.,e),q))-cabD(p,q));vec3 c=m==1?vec3(.060,.052,.046):m==2?vec3(.018):m==3?vec3(.012):m==4?vec3(.36,.20,.13):m==5?vec3(.03,.022,.018):vec3(.05,.075,.12);
  if(m==1)c*=.82+.18*step(.12,abs(fract(p.x*7.)-.5)*2.);return c*(.40+.75*max(n.y,0.)+.35*max(-n.z*rd.z,0.)+.25*abs(n.x))*mix(.55,1.35,smoothstep(f,h+.3,p.y));}
 vec3 p=ro+rd*te;if(te==max(ty,0.))return rd.y>0.?vec3(.20,.195,.185):vec3(.010);
 if(p.y<h-.02)return te==max(tx,0.)?vec3(.03,.029,.028)*(.6+.8*smoothstep(f,h,p.y))+vec3(.03)*step(abs(p.y-h+.22),.012):vec3(.014);
 if(te==max(tx,0.)&&CBx.w<10.&&abs(p.z-CBx.z)<.055)return vec3(.05);
 float y=rd.y;return y>0.?mix(vec3(.62,.68,.72),vec3(.26,.40,.62),smoothstep(0.,.5,y)):mix(vec3(.40,.42,.40),vec3(.13,.13,.12),smoothstep(0.,-.35,y));}
`;
// one material for all: attribute id says what a part is (0 tinted paint or cloth, 1 glass, 2 trim, 3 chrome, 4 tire, 5 tail light, 6 head light, 7 plain)
const mat=car=>{const m=new T.MeshPhysicalMaterial({vertexColors:true,roughness:.6,clearcoat:car?1:0,clearcoatRoughness:.085,envMapIntensity:car?1.5:1});m.onBeforeCompile=s=>{s.vertexShader='attribute float id;varying float vI;varying vec3 vK;'+(car?'\n#ifndef CABU\nattribute vec4 cab;\n#else\nuniform vec4 cabU;uniform float drv;\n#endif\nflat varying vec4 vCB;flat varying vec3 vCC;flat varying float vDR;':'')+'\n'+s.vertexShader.replace('#include <color_vertex>',`vColor=color;vI=id;
 #ifdef USE_INSTANCING_COLOR
 if(id<.5)vColor*=instanceColor;
 #endif`).replace('#include <begin_vertex>','#include <begin_vertex>\n vK=position;'+(car?`
 {mat4 CM=modelMatrix;
 #ifdef USE_INSTANCING
 CM=CM*instanceMatrix;
 #endif
 vCC=transpose(mat3(CM))*(cameraPosition-CM[3].xyz)/dot(CM[0].xyz,CM[0].xyz);
 #ifdef CABU
 vCB=cabU;vDR=drv;
 #else
 vCB=cab/1000.;vDR=0.;
 #endif
 }`:''));
 s.fragmentShader='varying float vI;varying vec3 vK;\n'+(car?'flat varying vec4 vCB;flat varying vec3 vCC;flat varying float vDR;float bare=0.;\n'+CABIN:'')+s.fragmentShader.replace('#include <roughnessmap_fragment>',car?'int I=int(vI+.5);float roughnessFactor=I==0?.265:I==1?.045:I==3?.155:I==4?.86:I==5||I==6?.18:.56;\n if(I==0){\n   float roadFilm=.12*(1.-smoothstep(.18,.78,vK.y));\n   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.19,.16,.125),roadFilm*.36);\n   roughnessFactor+=roadFilm;\n }else if(I==1){diffuseColor.rgb*=vec3(.89,.97,1.);}\n else if(I==4){diffuseColor.rgb*=vec3(.87,.89,.91);}':'float roughnessFactor=.92;').replace('#include <metalnessmap_fragment>',car?'float metalnessFactor=I==0?.26:I==1?.0:I==3?.92:0.;':'float metalnessFactor=0.;').replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\n'+(car?'material.clearcoat=I<2||I==5||I==6?1.:0.;':'')).replace('#include <emissivemap_fragment>',car?'if(I==6)totalEmissiveRadiance+=vec3(.16);if(I==5)totalEmissiveRadiance+=vec3(.05,0.,0.);\n if(I==1&&vCB.x>.1){float cd=distance(vCC,vK);if(cd<34.){CBx=vCB;DRV=vDR;vec3 rd=normalize(vK-vCC);float fr=pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),4.);vec3 k=cabin(vK+rd*.02,rd,vec3(0.));bool back=vK.z>vCB.z+.15;totalEmissiveRadiance+=k*(bare>.5?1.:(back?.42:.80)*(1.-.85*fr))*(1.-smoothstep(22.,34.,cd));}}':'').replace('#include <color_fragment>',car?'#include <color_fragment>':`#include <color_fragment>
 if(vI<.5)diffuseColor.rgb*=.82+.18*sin(vK.y*46.+sin(vK.x*31.)*1.6)*smoothstep(.0,.5,abs(sin(vK.y*5.)));`);if(car)paintBadges(s)};m.customProgramCacheKey=()=>'mdl'+(car?1:0);return m};
export const carM=mat(true);
// moored runabouts use the same boat you can drive
// every boat on the map, so any of them can be driven
export const BOATS=[];
export const boats=(L,par)=>{if(!L.length)return;for(const a of L)BOATS.push({par,a,kind:'boat',col:a[7]});const f=()=>make('boat',L,par);G?f():wait.push(f)};swap.boat=(l,g,col)=>boats(l.map(a=>[a[0],a[1],a[2],a[3],(a[4]||1)*1.02,0,0,{'#b3262d':'#7a1a1f','#f2f0ea':'#d3d2cc','#1c2f63':'#14294d'}[col]||col]),g);
const make=(n,L,par)=>{const o=new T.InstancedMesh(G[n],carM,L.length),d=new T.Object3D(),c=new T.Color();L.forEach((a,i)=>{d.position.set(a[0],a[1],a[2]);d.rotation.set(0,a[3]||0,0);d.scale.setScalar(a[4]||1);d.updateMatrix();o.setMatrixAt(i,d.matrix);o.setColorAt(i,c.set(a[7]||'#fff'))});o.castShadow=o.receiveShadow=true;Object.assign(o.userData,{cell:60,far:n==='boat'?420:300,lo:G[n+'_f']});o.computeBoundingSphere();par.add(o)};
// soft dark patch under each car, where hardly any light gets in
let SH=null;const shadow=()=>{if(SH)return SH;const c=document.createElement('canvas');c.width=64;c.height=128;const k=c.getContext('2d'),d=k.createImageData(64,128);for(let y=0;y<128;y++)for(let x=0;x<64;x++){const u=Math.min(x,63-x)/16,v=Math.min(y,127-y)/22,a=Math.min(1,u)*Math.min(1,v);d.data[(y*64+x)*4+3]=225*a*a*(3-2*a)}k.putImageData(d,0,0);const m=new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4});return SH=[new T.PlaneGeometry(2.15,1).rotateX(-Math.PI/2),m]};
export const under=l=>{const[g,m]=shadow(),o=new T.Mesh(g,m);o.scale.z=l;o.position.y=.012;o.renderOrder=1;return o};
const pools=(L,len,par)=>{const[g,m]=shadow(),o=new T.InstancedMesh(g,m,L.length),d=new T.Object3D();L.forEach((a,i)=>{d.position.set(a[0],a[1]+.012,a[2]);d.rotation.set(0,a[3]||0,0);d.scale.set(1,1,len);d.updateMatrix();o.setMatrixAt(i,d.matrix)});Object.assign(o.userData,{far:200,cell:60});o.renderOrder=1;o.computeBoundingSphere();par.add(o)};
const pick=(a,n)=>{const h=Math.abs(Math.round(a[0]*13.7)+Math.round(a[2]*7.3));return h%n};
// rows are x, y, z, turn, size, -, -, color
configure(MORE);
const PLAIN='#d9dad8 #d9dad8 #cfd1d0 #17181a #17181a #1c1d20 #8b9095 #8b9095 #a3a7aa #4a4e53 #4a4e53 #2f3338 #1b3357 #27496f #6d1519 #8c1c20 #a8a496 #6e6250 #2f4436 #55606a',WORK=PLAIN+' #d9dad8 #cfd1d0 #6d1519 #7a5a36 #1f4b7a',PAINTS=Object.fromEntries(Object.entries({truck:WORK,hd:WORK,big:PLAIN+' #17181a #17181a #d9dad8 #3b2f2a',lux:'#cfc7b2 #d8d3c4 #5c1a22 #17181a #26364f #7c8288 #a9adad #3d4a3c #8a7a5c',muscle:'#17181a #8c1115 #b32424 #c55a11 #d9b11a #1d4fa0 #4a4e53 #d9dad8 #5b2a7a #3f7a2c #2f3338',ev:'#dcdddb #dcdddb #17181a #8f1a1e #1f3f7a #55595e #a3a7aa',exotic:'#e0b400 #d25a00 #3f9a26 #a3121a #e4e4df #1b1c1f #2e6fc4 #6a2ea0',compact:PLAIN+' #1f6f8f #8f2a2a #c7b48a'}).map(([k,v])=>[k,v.split(' ')])),PLAINS=PLAIN.split(' ');
const roll=(a,k)=>{const v=Math.sin(a[0]*12.9898+a[2]*78.233+k*37.7)*43758.5453;return v-Math.floor(v)},KEEP=new WeakMap(),kindOf=a=>{if(KEEP.has(a))return KEEP.get(a);let q=roll(a,1)*MIX.reduce((sum,m)=>sum+m[1],0),n='suv';for(const[k,w]of MIX){if((q-=w)<0){n=k;break}}const P=(n==='cyber'?['#939799','#a0a3a5','#24272c','#26334a','#c8c8c4']:PAINTS[chassis[n]])||PLAINS,r=[n,n==='honda'&&Math.hypot(a[0]-1127.2,a[2]+755.6)<.25?'#f4f4f0':P[roll(a,2)*P.length|0]];KEEP.set(a,r);return r},ALL=MIX.map(m=>m[0]);
// every parked car on the map, so any of them can be driven: where it is (inside its parent), its kind and its paint
export const LOT=[];
export const cars=(L,par)=>{if(!L.length)return;for(const a of L){const[n,col]=kindOf(a);LOT.push({par,a,n,col})}const f=()=>{const S={};L.forEach(a=>{const[n,c]=kindOf(a);(S[n]=S[n]||[]).push([...a.slice(0,5),0,0,c])});for(const n in S)if(S[n].length){make(n,S[n],par);pools(S[n],MORE[n]?MORE[n].s:n==='truck'?6.1:5.1,par)}};G?f():wait.push(f)};
swap.car=(l,g)=>cars(l.map(a=>[a[0],a[1],a[2],a[3],1,0,0,a[6]]),g);swap.man=(l,g)=>people(l.map(a=>[a[0],a[1],a[2],a[3],a[4]]),g);
// the newer kinds come as a body and share the wheel, so put the two together for the parked ones
const whole=(b,w,k)=>{const W=[];for(const z of[k.f,k.b])for(const s of[-1,1]){const q=w.clone();q.scale(k.r/.405,k.r/.405,k.r/.405);q.translate(s*k.x,0,z);W.push(q)}const g=mergeGeometries([b.clone(),...W]),i=g.attributes.id;for(let j=0;j<i.count;j++)i.setX(j,i.getX(j)%16);return g};
// the cabin's measurements go on the full copies of the cars; far copies have plain dark glass
export const cabOf=K=>[K.hood[2],K.dr[0],K.dr[1],K.roof+(K.dr[2]-K.dr[1]<.5||K.top>45&&K.roof<1.35?10:0)];
export const fitCabs=KINDS=>onModels(()=>{for(const n in KINDS){const g=G[n];if(!g||g.attributes.cab)continue;const c=cabOf(KINDS[n]).map(v=>Math.round(v*1000)),a=new Int16Array(g.attributes.position.count*4);for(let i=0;i<a.length;i+=4){a[i]=c[0];a[i+1]=c[1];a[i+2]=c[2];a[i+3]=c[3]}g.setAttribute('cab',new T.BufferAttribute(a,4))}});
export const loadModels=async base=>{const [b,pilot]=await Promise.all([
 fetch(base+'models.bin?v=64').then(r=>r.arrayBuffer()),
 loadPilot(base).catch(e=>{console.warn('Using fallback Pilot',e);return null})
 ]),n=new DataView(b).getUint32(0,true),H=JSON.parse(new TextDecoder().decode(new Uint8Array(b,4,n))),o=4+n,g={};for(const[k,v,i,f]of H){const q=new T.BufferGeometry(),p=new Float32Array(v*3),P=new Int16Array(b,o+f[0],v*3);for(let j=0;j<p.length;j++)p[j]=P[j]/2000;q.setAttribute('position',new T.BufferAttribute(p,3));const N=new Int8Array(b,o+f[1],v*3);q.setAttribute('normal',new T.BufferAttribute(Float32Array.from(N,x=>x/120),3));const C=new Uint8Array(b,o+f[2],v*3);q.setAttribute('color',new T.BufferAttribute(Float32Array.from(C,x=>x/255),3));q.setAttribute('id',new T.BufferAttribute(Float32Array.from(new Uint8Array(b,o+f[3],v)),1));q.setIndex(new T.BufferAttribute(new Uint16Array(b,o+f[4],i),1));g[k]=q}
 Object.assign(g,pilot);
 customize(g,MORE);for(const n in MORE)g[n]=whole(g['rig_'+n],g['wheel_'+n]||g.wheel,MORE[n]);g.honda.name='2005 Honda Pilot';
 g.honda_f=g.cross_f.clone().scale(...MORE.honda.stretch);
 G=g;wait.splice(0).forEach(f=>f());cb.splice(0).forEach(f=>f(G))};

// the same for many cars in one go
export const liftAll=(root,L)=>{const S=new Set([shadow()[0]]),K=new Set();for(const n of ALL)S.add(G[n]).add(G[n+'_f']);const key=(x,z)=>Math.round(x*10)+','+Math.round(z*10);for(const e of L)for(const a of[-.03,.03])for(const b of[-.03,.03])K.add(key(e.x+a,e.z+b));const M=new T.Matrix4(),p=new T.Vector3(),O=new T.Matrix4().makeScale(0,0,0);root.updateMatrixWorld();root.traverse(o=>{if(!o.isInstancedMesh||!S.has(o.geometry)||o.userData.keep)return;for(let i=0;i<o.count;i++){o.getMatrixAt(i,M);if(!M.elements[5])continue;p.setFromMatrixPosition(M).applyMatrix4(o.matrixWorld);if(K.has(key(p.x,p.z))){o.setMatrixAt(i,O);o.instanceMatrix.needsUpdate=true}}})};
// takes one parked car out of every batch it is drawn in (near copy, far copy, soft shadow, view from the air)
export const lift=(root,x,z)=>{const S=new Set([shadow()[0]]);for(const n of ALL)S.add(G[n]).add(G[n+'_f']);const M=new T.Matrix4(),p=new T.Vector3(),O=new T.Matrix4().makeScale(0,0,0);let c=0;root.updateMatrixWorld();root.traverse(o=>{if(!o.isInstancedMesh||!S.has(o.geometry)||o.userData.keep)return;for(let i=0;i<o.count;i++){o.getMatrixAt(i,M);if(!M.elements[15]||!M.elements[5])continue;p.setFromMatrixPosition(M).applyMatrix4(o.matrixWorld);if(Math.abs(p.x-x)<.04&&Math.abs(p.z-z)<.04){o.setMatrixAt(i,O);o.instanceMatrix.needsUpdate=true;c++}}});return c};
// the same paint, glass and trim for one car that can be damaged. U: paint color, dm (its sheet of scratches, see crash.js), gs (windows: 0 whole, 1 cracked, 2 gone; front, back, left, right), brake
export const carMat=(U,m)=>{const own=m||mat(true),base=mat(true).onBeforeCompile;own.onBeforeCompile=s=>{base(s);Object.assign(s.uniforms,U);s.vertexShader='#define CABU\nattribute vec3 rest,restn;varying vec3 vR,vO;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vR=rest;vO=restn;').replace('vColor=color;','vColor=color;');
 s.fragmentShader=`varying vec3 vR,vO;uniform vec3 paint;uniform sampler2D dm;uniform vec4 gs;uniform vec3 hole;uniform float brake;float dA=0.,gone=0.;
`+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 {int J=int(vI+.5);if(J==0)diffuseColor.rgb*=paint;vec3 a=abs(normalize(vO));vec2 q;bool side=J==1?a.x>.6:a.x>a.z;
  if(J==1&&!side){float st=vR.z<.35?gs.x:gs.y;if(st>1.5)gone=1.;q=vR.z<.35?vec2(.5+(vR.x+1.25)/2.5*.5,.6+vR.y*.4/2.2):vec2(.3+(vR.x+1.25)/2.5*.2,.6+vR.y*.4/2.2);}
  else if(J!=1&&a.y>.72&&a.y>a.x)q=vec2((vR.x+1.25)/2.5*.3,.6+(vR.z+3.3)/6.6*.4);
  else if(side){if(J==1&&(vR.x<0.?gs.z:gs.w)>1.5)gone=1.;q=vec2((vR.z+3.3)/6.6,(vR.x<0.?.3:0.)+vR.y*.3/2.2);}
  else q=vR.z<0.?vec2(.5+(vR.x+1.25)/2.5*.5,.6+vR.y*.4/2.2):vec2(.3+(vR.x+1.25)/2.5*.2,.6+vR.y*.4/2.2);
  if(J==1&&gone>.5){bare=1.;gone=0.;}if(J==1&&!side&&vR.z<.35&&hole.z>0.){vec2 h=vR.xy-hole.xy;float t=atan(h.y,h.x);if(length(h)<hole.z*(.8+.22*sin(t*7.+hole.x*40.)+.16*sin(t*13.+hole.y*50.)))bare=1.;}
  if(!gl_FrontFacing){diffuseColor.rgb=J==1?vec3(.01):vec3(.03);gone=1.;}if(bare>.5)diffuseColor.rgb=vec3(0.);
  vec4 D=texture2D(dm,q);dA=D.a;if(dA>.003){vec3 c=D.rgb/dA;diffuseColor.rgb=mix(diffuseColor.rgb,c*c,dA);}
  if(gone>.5){float n=fract(sin(dot(floor(vR.zy*70.+vR.x*9.),vec2(12.99,78.2)))*43758.5);diffuseColor.rgb=mix(vec3(.010,.010,.011),vec3(.02),n);}}`)
 .replace('float metalnessFactor=','roughnessFactor=mix(roughnessFactor,.62,dA);if(gone>.5||bare>.5)roughnessFactor=1.;float metalnessFactor=')
 .replace('material.clearcoat=I<2||I==5||I==6?1.:0.;','material.clearcoat=(I<2||I==5||I==6?1.:0.)*(1.-dA)*(1.-gone)*(1.-bare);if(gone>.5||bare>.5){material.specularColor*=.05;material.specularF90=.05;}')
 .replace('if(I==5)totalEmissiveRadiance+=vec3(.05,0.,0.);','if(I==5)totalEmissiveRadiance+=vec3(.05+brake,.0,.0)*(1.-dA);')};own.customProgramCacheKey=()=>'mdlD';own.needsUpdate=true;return own};
