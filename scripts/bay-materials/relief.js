// Real depth in flat surfaces (parallax occlusion mapping). For every dot on the screen the line of sight is followed down into the
// surface until it meets the height picture, so near stones cover the ones behind them, joints go in and boards stick out. The same
// line is then followed from there toward the sun, so bricks, laps and stones shade each other.
// Heights come from the bump pictures (heights.py), so slope and height always agree. Everything fades to the flat picture by 26 m.
// [height picture, metres deep, kind]. kind 1: asphalt, laid out by world position. 2: a pour with joints of its own
const DEPTH={brick:['brick',.014],stone:['stone',.014],siding:['siding',.016],shingle:['shingle',.014],cedar:['cedar',.012],walk:['walk',.011],grass:['grass',.030],asph:['road-stone',.007,1],conc:['conc',.0025]};
export const reliefOf=(name,pic)=>name==='pour'?['conc',.010,2]:name==='hedge'?['grass',.085]:/^(white|barn|paint|rock)$/.test(name)?null:DEPTH[pic];
export const reliefName=d=>d&&d[0]+'_h';
export function relief(s,d,map,tile,on){
 Object.assign(s.uniforms,{hm:{value:map},hD:{value:d?d[1]:0},hT:{value:tile},hK:{value:d&&d[2]||0},hOn:on});
 s.fragmentShader=s.fragmentShader.replace('void main() {',`
uniform sampler2D hm;uniform float hD,hT,hOn;uniform int hK;vec2 bayM,bayU,bayW;float bayShade=1.,bayCave=1.,bayTop=0.,bayNear=0.;
float bayHigh(vec2 p,vec2 a,vec2 b){
 if(hK==1){vec2 q=vec2(p.y,-p.x)/1.27+.37;float w=smoothstep(.40,.60,textureLod(nz,p/17.+.23,0.).r);return mix(textureGrad(hm,p/1.5,a/1.5,b/1.5).r,textureGrad(hm,q,a/1.27,b/1.27).r,w);}
 float h=textureGrad(hm,p/hT,a/hT,b/hT).r;
#ifdef POURED
 {h=.9+.1*h;vec2 c=abs(vCut),e=abs(fract(p/c+.5)-.5)*c;h-=.9*(1.-smoothstep(.003,.0085,min(e.x,e.y)));}
#endif
 return h;}
void bayDive(){
 vec2 m=hK==1?vBw.xz:vM,a=dFdx(m),b=dFdy(m);vec3 p=dFdx(-vViewPosition),q=dFdy(-vViewPosition),V=normalize(vViewPosition),N=normalize(cross(p,q));
 float far=length(vViewPosition),D=hD*hOn*(1.-smoothstep(12.,26.,far)),det=a.x*b.y-b.x*a.y;
 if(dot(N,V)<0.)N=-N;
 if(D>.0002&&abs(det)>1e-13){
  vec3 U=(p*b.y-q*a.y)/det,W=(q*a.x-p*b.x)/det;float vn=max(dot(N,V),.27);vec2 S=-vec2(dot(V,U),dot(V,W))/vn*D;
  float n=mix(26.,9.,vn),t=0.,g=1.-bayHigh(m,a,b),t0=0.,g0=g;
  for(int i=0;i<26;i++){if(t>=g||t>=1.)break;t0=t;g0=g;t=min(1.,t+1./n);g=1.-bayHigh(m+S*t,a,b);}
  float u=g0-t0,w=t-g;t=mix(t0,t,clamp(u/max(u+w,1e-4),0.,1.));m+=S*t;
  float fade=1.-smoothstep(8.,24.,far);bayCave=mix(1.,mix(1.,.52,smoothstep(.12,.95,t)),fade);bayTop=1.-t;bayNear=fade;
#if NUM_DIR_LIGHTS > 0
  vec3 L=directionalLights[0].direction;float ln=dot(N,L);if(ln>.02){vec2 Z=vec2(dot(L,U),dot(L,W))/max(ln,.14)*D*t;float o=0.;for(int i=1;i<7;i++){float k=float(i)/6.5;o=max(o,bayHigh(m+Z*k,a,b)-(1.-t*(1.-k)));}bayShade=1.-.85*fade*smoothstep(.02,.20,o);}
#endif
 }
 bayM=hK==1?vM:m;bayW=hK==1?m:vBw.xz;bayU=bayM/hT;}
#define vM bayM
#define vMapUv bayU
#define vNormalMapUv bayU
void main() {
 bayDive();`).replace('#include <lights_fragment_end>',`reflectedLight.directDiffuse*=bayShade;reflectedLight.directSpecular*=bayShade;
 #include <lights_fragment_end>`).replace('#include <aomap_fragment>',`#include <aomap_fragment>
 reflectedLight.indirectDiffuse*=bayCave;reflectedLight.indirectSpecular*=bayCave;`)}
