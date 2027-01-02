import * as T from 'three';
import {sunken as U} from './sea.js';
// The part of him that is under water. It is drawn by itself first, with its own depth, in the same light as everything else. The water
// then looks for it: each line of sight is bent where it enters (Snell, 1 to 1.333), followed down until it meets him, and what comes
// back has lost color on the way, red first, as much as the metres it went through.
export const lookGLSL=`
// his color, and in the last place how many metres from the camera. One picture, because the water already uses fifteen and many chips stop at sixteen
uniform highp sampler2D bodyMap; uniform mat4 bodyP; uniform vec3 bodyAt;
float bodyZ(vec2 u){float d=texture2D(bodyMap,u).a;return d<=0.?1e5:d;}
vec2 bodyUV(vec3 q){vec4 c=bodyP*vec4(q,1.);return c.xy/c.w*.5+.5;}
// p: where the sight enters the water, n: the lean of the surface there, both as the camera sees them. rgb: his color there, a: metres of water, 0 for nobody
vec4 bodyIn(vec3 p,vec3 n,float grain){
  vec3 d=refract(normalize(p),n,.75);float a=0.,b=0.;bool hit=false;
  for(int i=0;i<20;i++){float s=(float(i)+grain)/20.;b=.004+2.9*s*s;vec3 q=p+d*b;float over=-q.z-bodyZ(bodyUV(q));if(over>=0.&&over<.42){hit=true;break;}a=b;}
  if(!hit)return vec4(0.);
  for(int i=0;i<5;i++){float m=(a+b)*.5;vec3 q=p+d*m;if(-q.z>=bodyZ(bodyUV(q)))b=m;else a=m;}
  vec2 u=bodyUV(p+d*b);vec4 c=texture2D(bodyMap,u);if(u.x<0.||u.y<0.||u.x>1.||u.y>1.||c.a<=0.)return vec4(0.);
  return vec4(min(c.rgb,vec3(4.)),b);}
`;
// Put into the water's own light, after it is lit and before the sky is laid over it. normal, vViewPosition and the two totals are three.js's
export const drawGLSL=`
 if(bodyAt.z>.5&&gl_FrontFacing&&distance(bayXZ,bodyAt.xy)<3.6){
  vec3 up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);
  vec4 him=bodyIn(-vViewPosition,normalize(mix(up,normal,.62)),fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))));
  if(him.a>0.){
   vec3 way=refract(-normalize(vViewPosition),normalize(mix(up,normal,.62)),.75)*mat3(viewMatrix);float under=max(0.,-way.y*him.a);
   // daylight loses some on its way down to him, and the ripples gather it into moving lines
   vec3 k=vec3(1.02,.56,.66),there=exp(-k*.55*under);vec2 on=bayXZ+way.xz*him.a;
   float net=1.-abs(texture2D(normalMap,on/2.3+vNormalMapUv*.9).x+texture2D(normalMap,on.yx/3.1-vNormalMapUv*1.2).y-1.)*3.2;there*=1.+.55*pow(clamp(net,0.,1.),5.)*smoothstep(.03,.25,under)*bodyLit;
   vec3 back=exp(-k*him.a)*(1.-.9*foam);
   outgoingLight=totalSpecular+totalEmissiveRadiance+totalDiffuse*(1.-back)+him.rgb*there*back;diffuseColor.a=1.;
  }
 }
`;
// r: the renderer, sc: the whole scene. Returns the step to take before each picture
export function makeSunken(r,sc,cam,root){
 const mini=new T.Scene(),size=new T.Vector2(),clear=new T.Color();mini.matrixWorldAutoUpdate=false;let rt=null,out=null,lights=null;
 const pack=new T.ShaderMaterial({uniforms:{c:{value:null},d:{value:null},nf:{value:new T.Vector2()}},depthTest:false,depthWrite:false,toneMapped:false,vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'varying vec2 v;uniform sampler2D c;uniform highp sampler2D d;uniform vec2 nf;void main(){float z=texture2D(d,v).x;gl_FragColor=vec4(texture2D(c,v).rgb,z>=1.?0.:nf.x*nf.y/(nf.y-z*(nf.y-nf.x)));}'}),quad=new T.Mesh(new T.PlaneGeometry(2,2),pack),flat=new T.Scene(),eye=new T.OrthographicCamera(-1,1,1,-1,0,1);quad.frustumCulled=false;flat.add(quad);
 return(him,wet)=>{U.bodyAt.value.z=0;const A=him?.A,w=A?.wet?.a.value;if(!A||!A.ready||!w||!A.o.visible||!root.visible)return false;const q=A.o.position,ry=root.position.y;
  if(q.y+ry>w.x-.015||q.y+ry<w.x-4||!wet(q.x,q.z)||Math.hypot(cam.position.x-q.x,cam.position.z-q.z)>40)return false;
  r.getDrawingBufferSize(size);if(!rt||rt.width!==size.x||rt.height!==size.y){rt?.depthTexture.dispose();rt?.dispose();rt=new T.WebGLRenderTarget(size.x,size.y,{type:T.HalfFloatType,depthTexture:new T.DepthTexture(size.x,size.y,T.FloatType)});out?.dispose();out=new T.WebGLRenderTarget(size.x,size.y,{type:T.HalfFloatType,depthBuffer:false,minFilter:T.NearestFilter,magFilter:T.NearestFilter});U.bodyMap.value=out.texture;pack.uniforms.c.value=rt.texture;pack.uniforms.d.value=rt.depthTexture}
  if(!lights){lights=[];sc.traverse(o=>{if(o.isLight)lights.push(o)})}
  // only he and the lights, without taking them out of the world. The sun's shadow picture is left alone
  mini.children=[...lights,A.o];mini.environment=sc.environment;mini.environmentIntensity=sc.environmentIntensity;mini.environmentRotation=sc.environmentRotation;mini.fog=sc.fog;
  const sm=r.shadowMap,need=sm.needsUpdate,auto=sm.autoUpdate,t0=r.getRenderTarget(),a0=r.getClearAlpha(),shade=A.shade?.visible,pool=A.pool?.visible;r.getClearColor(clear);
  A.o.updateWorldMatrix(true,true);cam.updateMatrixWorld();if(A.shade)A.shade.visible=false;if(A.pool)A.pool.visible=false;A.wet.c.value=w.x+.05;sm.autoUpdate=sm.needsUpdate=false;
  r.setRenderTarget(rt);r.setClearColor(0,0);r.clear();r.render(mini,cam);pack.uniforms.nf.value.set(cam.near,cam.far);r.setRenderTarget(out);r.render(flat,eye);
  r.setRenderTarget(t0);r.setClearColor(clear,a0);sm.autoUpdate=auto;sm.needsUpdate=need;A.wet.c.value=1e9;if(A.shade)A.shade.visible=shade;if(A.pool)A.pool.visible=pool;mini.children=[];
  U.bodyP.value.copy(cam.projectionMatrix);U.bodyAt.value.set(q.x,q.z,1);return true}}
