import * as T from 'three';
import {DU} from '../billionaire-places/bay2/look/daytime.js';
import {DEN,VIEW,TABLE,CABINETS,BLOCKS} from './layout.mjs';
// Light for the gambling room, worked out where it falls: the brass lamp over the table, a spot on each slot machine, the lit
// screens, the strip along the ceiling and the open sky through the long window. The picture-based light of the other rooms
// (roomlight.js) stops at the Boathouse wall.
const L=[],lamp=(x,y,z,r,g,b,cone)=>L.push([new T.Vector4(x,y,z,cone),new T.Vector3(r,g,b)]);
for(const o of[-.62,.62])lamp(TABLE.a+o,2.42,TABLE.c-.1,1.12,1.04,.9,.3);
for(const{a,c}of CABINETS)lamp(a,DEN.H-.2,c+1.25,3.5,2.3,1.25,.72);
for(const{a,c}of CABINETS)lamp(a,1.5,c+.75,.10,.17,.2,-2);
lamp(5.3,DEN.H-.2,2.6,2.6,1.7,.95,.72);lamp(-5.2,DEN.H-.2,-1.6,3.4,2.2,1.2,.6);
export const U={dInv:{value:new T.Matrix4()},dP:{value:L.map(l=>l[0])},dC:{value:L.map(l=>l[1])},dB:{value:BLOCKS.map(([a,c,w,d])=>new T.Vector4(a,c,w/2,d/2))},dSky:DU.mid,dLow:DU.low,dNight:DU.night};
const f=n=>Number(n).toFixed(3),W=DEN.W/2-.15,D=DEN.hd-.15,H=DEN.H;
const FRAG=`uniform mat4 dInv;uniform vec4 dP[${L.length}];uniform vec3 dC[${L.length}];uniform vec4 dB[${BLOCKS.length}];uniform vec3 dSky,dLow;uniform float dNight;varying vec3 vDP;
vec3 denDay(){return mix(dSky*.35+dLow*.8,dLow*1.2,dNight);}
vec3 denE(vec3 p,vec3 n){vec3 e=vec3(.15,.125,.11);
 for(int i=0;i<${L.length};i++){vec3 l=dP[i].xyz-p;float d2=dot(l,l);l/=sqrt(d2);float k=dP[i].w;e+=dC[i]*2.1*max(0.,dot(n,l)*.86+.14)*smoothstep(k,min(1.,k+.3),l.y)/(.85+d2);}
 vec3 q=vec3(clamp(p.x,${f(VIEW.a0)},${f(VIEW.a1)}),clamp(p.y,${f(VIEW.y0)},${f(VIEW.y1)}),${f(D+.1)})-p;float d=length(q);e+=denDay()*max(0.,dot(n,q/max(d,.01))*.8+.2)*1.5/(1.+d*d*.32);
 float w=min(${f(W)}-abs(p.x),${f(D)}-abs(p.z));e+=vec3(2.7,1.38,.52)*exp(-max(w,0.)*1.9)*exp(-abs(${f(H-.3)}-p.y)*.8);
 if(p.y<.3)for(int i=0;i<${BLOCKS.length};i++){vec2 b=max(abs(p.xz-dB[i].xy)-dB[i].zw*.9,0.);e*=1.-.62*exp(-dot(b,b)*22.);}
 return e;}
vec3 denR(vec3 p,vec3 r,float ro){vec3 c=vec3(0.);float s=.04+ro*1.5;
 if(r.z>.02){vec3 h=p+r*((${f(D+.1)}-p.z)/r.z);vec2 a=smoothstep(vec2(${f(VIEW.a0)},${f(VIEW.y0)})-s,vec2(${f(VIEW.a0)},${f(VIEW.y0)})+s,h.xy)*(1.-smoothstep(vec2(${f(VIEW.a1)},${f(VIEW.y1)})-s,vec2(${f(VIEW.a1)},${f(VIEW.y1)})+s,h.xy));c+=denDay()*mix(1.25,.7,smoothstep(1.2,3.3,h.y))*a.x*a.y;}
 float k=mix(900.,6.,sqrt(clamp(ro,0.,1.)));for(int i=0;i<${L.length};i++){vec3 l=normalize(dP[i].xyz-p);c+=dC[i]*pow(max(0.,dot(l,r)),k)*mix(1.6,.12,sqrt(ro))*(1.-.8*ro);}
 vec3 m=(sign(r)*vec3(${f(W)},0.,${f(D)})-p)/r;float t=min(m.x,m.z),y=p.y+r.y*t;c+=vec3(1.6,.78,.27)*exp(-pow((y-${f(H-.27)})/(.06+ro*.8),2.))*mix(.9,.25,ro);
 return c;}
`;
export function denLight(m){if(m.userData.den)return m;m.userData.den=m.userData.room=1;m.envMapIntensity=0;const old=m.onBeforeCompile;m.onBeforeCompile=(s,r)=>{old?.call(m,s,r);Object.assign(s.uniforms,U);
 s.vertexShader='uniform mat4 dInv;varying vec3 vDP;\n'+s.vertexShader.replace('#include <project_vertex>',`{vec4 q=vec4(transformed,1.);
 #ifdef USE_INSTANCING
 q=instanceMatrix*q;
 #endif
 vDP=(dInv*modelMatrix*q).xyz;}
 #include <project_vertex>`);
 s.fragmentShader=FRAG+s.fragmentShader.replace('#include <lights_fragment_maps>',`#include <lights_fragment_maps>
 {vec3 n=normalize(mat3(dInv)*inverseTransformDirection(normal,viewMatrix)),w=normalize(mat3(dInv)*inverseTransformDirection(normalize(-vViewPosition),viewMatrix));vec3 E=denE(vDP,n);irradiance=E*PI;iblIrradiance=vec3(0.);radiance=denR(vDP,reflect(w,n),material.roughness)+E*.25;}`)};
 m.customProgramCacheKey=()=>'den';m.needsUpdate=true;return m}
export const denLightAll=o=>o.traverse(q=>{for(const m of q.isMesh?[].concat(q.material):[])if(m.isMeshStandardMaterial)denLight(m)});
