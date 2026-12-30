import * as T from 'three';
// Time of day: midday, late afternoon and dusk. One place for the sun, the sky's colors, how bright the open sky is, and how far on the
// lamps and windows are. look.js builds the sky from it; panes, docks and glows read the shared values straight from the graphics chip.
const lin=(c,k=1)=>new T.Color(c).multiplyScalar(k);
// sun: degrees from straight up, and around from south. glow: the same for what the sky draws. low, mid, top: sky from the horizon up.
// warm: the band of light over the sunset. cloud: shaded side, lit side, thin haze. ground: tint of the photographed ground
const TIMES={
 midday:{sun:[30.4,325.6],glow:[30.4,325.6],light:'#fff1da',power:4.3,open:.66,fill:.24,fillSky:'#c6dffb',fillGround:'#988466',low:lin('#bfd6ea',1.3),mid:[.075,.25,.76],top:[.035,.135,.52],
  warm:[0,0,0],disc:[1,.86,.62],cloud:[[.70,.77,.88],[1.8,1.76,1.68],[1.35,1.35,1.35]],earth:1,ground:[1,1,1],bounce:[1,1,1],air:[1,1,1],night:0,stars:0},
 afternoon:{sun:[66,258],glow:[66,258],light:'#ffc48a',power:4.5,open:1.0,fill:.95,fillSky:'#c9cfe6',fillGround:'#a98558',low:lin('#e6c4a2',.92),mid:[.115,.235,.53],top:[.045,.115,.36],
  warm:[.85,.42,.13],disc:[1,.72,.38],cloud:[[.50,.48,.58],[1.75,1.28,.86],[1.25,1.0,.80]],earth:.72,ground:[.93,.80,.66],bounce:[.74,.60,.46],air:[1.05,.88,.72],night:.16,stars:0},
 dusk:{sun:[62,262],glow:[95.5,262],light:'#d79a94',power:.62,open:1.5,fill:.85,fillSky:'#8f9cd0',fillGround:'#5c5060',low:[.215,.195,.30],mid:[.062,.105,.27],top:[.022,.042,.135],
  warm:[.95,.34,.12],disc:[.5,.2,.08],cloud:[[.075,.085,.155],[.46,.23,.235],[.30,.20,.25]],earth:.12,ground:[.155,.175,.30],bounce:[.13,.135,.21],air:[.26,.25,.36],night:1,stars:1}};
export const ORDER=[['midday','Midday'],['afternoon','Afternoon'],['dusk','Dusk']];
const v3=()=>({value:new T.Vector3()});
export const DU={night:{value:0},low:v3(),mid:v3(),top:v3(),warm:v3(),disc:v3(),cA:v3(),cB:v3(),cC:v3(),glow:v3(),earth:{value:1},stars:{value:0},bounce:v3(),air:v3(),dim:{value:1}};
export const DAY={at:'afternoon',change:[],ground:new T.Color(1,1,1)};
const aim=(v,[a,b])=>v.setFromSphericalCoords(1,T.MathUtils.degToRad(a),T.MathUtils.degToRad(b));
export const setDay=n=>{const d=TIMES[n];if(!d)return;DAY.at=n;Object.assign(DAY,{light:d.light,power:d.power,open:d.open,fill:d.fill,fillSky:d.fillSky,fillGround:d.fillGround,sun:d.sun,dark:d.night>.5});
 const put=(u,c)=>c.isColor?u.value.set(c.r,c.g,c.b):u.value.fromArray(c);for(const k of['low','mid','top','warm','disc','bounce','air'])put(DU[k],d[k]);put(DU.cA,d.cloud[0]);put(DU.cB,d.cloud[1]);put(DU.cC,d.cloud[2]);
 aim(DU.glow.value,d.glow);DU.earth.value=d.earth;DU.stars.value=d.stars;DU.night.value=d.night;DU.dim.value=d.night>.5?.16:1;DAY.ground.fromArray(d.ground);for(const f of DAY.change)f()};
export const aimSun=v=>aim(v,DAY.sun);
{const q=typeof location!=='undefined'&&/[?&]day=(midday|afternoon|dusk)/.exec(location.search);setDay(q?q[1]:'afternoon');if(typeof window!=='undefined'){window.DAY=DAY;window.setDay=setDay}}

// Lamps, dock posts and lit homes, noted down as they are built. o: what they stand in. p: where. kind: street, small, dock or home
export const LAMPS=[];
// At dusk every lamp gets a soft halo, street lamps a pool of light on the ground, and lamps by the water a trembling reflection on it.
// Three draws for all of them, no matter how many, and none at all by day
export function glows({root,wet,time,tone}){
 root.updateMatrixWorld(true);const inv=root.matrixWorld.clone().invert(),v=new T.Vector3(),H=[],P=[],R=[],near=(x,z,r)=>{for(let i=0;i<8;i++){const a=i*.785;if(wet(x+Math.cos(a)*r,z+Math.sin(a)*r))return true}return false};
 for(const l of LAMPS){v.fromArray(l.p);if(l.o){v.applyMatrix4(l.o.matrixWorld).applyMatrix4(inv)}const{x,y,z}=v,k=l.kind;
  if(k!=='home')H.push(x,y,z,k==='street'?1.25:k==='dock'?.4:.22,k==='small'?.55:1);
  if(k==='street')P.push(x,y-4.33,z,7.5,1);
  if(k==='dock')P.push(x,y-.88,z,1.7,1.25);
  if(k==='dock'||k==='home'||k==='street'&&(near(x,z,9)||near(x,z,18)))R.push(x,y,z,k==='home'?-1.1:k==='dock'?.24:.42,k==='home'?.55+.45*Math.abs(Math.sin(x*12.9+z*78.2)):1)}
 const quad=new T.PlaneGeometry(2,2),make=(L,vert,frag,order)=>{if(!L.length)return;const g=new T.InstancedBufferGeometry();g.index=quad.index;g.setAttribute('position',quad.attributes.position);const b=new T.InstancedInterleavedBuffer(new Float32Array(L),5);g.setAttribute('at',new T.InterleavedBufferAttribute(b,3,0));g.setAttribute('sz',new T.InterleavedBufferAttribute(b,2,3));g.instanceCount=L.length/5;
  const m=new T.Mesh(g,new T.ShaderMaterial({uniforms:{night:DU.night,time},transparent:true,depthWrite:false,blending:T.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4,toneMapped:true,
   vertexShader:'attribute vec3 at;attribute vec2 sz;varying vec2 q;varying float k;varying vec2 w;void main(){q=position.xy;k=sz.y;vec3 P=(modelMatrix*vec4(at,1.)).xyz;'+vert+'}',
   fragmentShader:'uniform float night,time;varying vec2 q;varying float k;varying vec2 w;void main(){vec3 c=vec3(1.,.66,.31)*k*night;'+frag+'gl_FragColor=vec4(c,1.);'+(tone?'\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n':'')+'}'}));
  m.frustumCulled=false;m.renderOrder=order;Object.assign(m.userData,{move:1,keep:1,boat:1});m.visible=DAY.dark;root.add(m);m.updateMatrixWorld(true);return m};
 const all=[
  make(P,'P+=vec3(position.x,.0,-position.y)*sz.x;w=P.xz;float d=distance(P,cameraPosition);P.y+=.05+min(.25,d*.002);k*=1.-smoothstep(250.,420.,d);gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);','float r=dot(q,q);if(r>1.)discard;c*=.17*pow(1.-r,2.2);',5),
  make(R,`float wy=(modelMatrix*vec4(0.,.08,0.,1.)).y+.035,a=cameraPosition.y-wy,b=max(P.y-wy,.05);if(a<.1){gl_Position=vec4(2.);return;}
   float t=a/(a+b),D=distance(P.xz,cameraPosition.xz);vec2 f=(P.xz-cameraPosition.xz)/max(D,.01),C=mix(cameraPosition.xz,P.xz,t);float L=min(clamp(D*.16,.5,16.),D*t*.8),W=abs(sz.x)+D*.0036;if(sz.x<0.)k*=smoothstep(14.,55.,D);
   w=C+f*position.y*L+vec2(-f.y,f.x)*position.x*W;k*=(1.-smoothstep(260.,520.,D))*smoothstep(1.,6.,D);gl_Position=projectionMatrix*viewMatrix*vec4(w.x,wy,w.y,1.);`,
   'float s=sin(w.x*3.1+w.y*1.7+time*1.9)+sin(w.y*4.3-w.x*2.2-time*2.6)+sin((w.x+w.y)*7.7+time*4.1)*.7;float e=exp(-q.x*q.x*4.5)*exp(-q.y*q.y*3.)*(1.-smoothstep(.75,1.,abs(q.x)))*(1.-smoothstep(.8,1.,abs(q.y)));c*=.44*e*(.35+.65*smoothstep(-.9,1.3,s));',6),
  make(H,'vec4 e=viewMatrix*vec4(P,1.);float d=-e.z,s=sz.x+d*.0035;e.xyz*=1.-min(.4/max(d,.5),.3);e.xy+=position.xy*s;k*=1.-smoothstep(420.,800.,d);w=P.xz;gl_Position=projectionMatrix*e;','float r=dot(q,q);if(r>1.)discard;c*=.85*pow(1.-r,5.)+.13*pow(1.-r,2.);',7)].filter(Boolean);
 DAY.change.push(()=>all.forEach(m=>m.visible=DAY.dark));return all}
