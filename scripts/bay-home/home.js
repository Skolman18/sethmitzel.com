// The corner twin home in South Meadows that you can walk into, both floors and the garage. Built in Blender (blender/house.py), lit by
// blender/bake.c, packed by blender/pack.py into real/home.bin. This file draws it; where.js says where you can stand.
import * as T from 'three';
import {F,X0,Y0,Z0} from './where.js';
export * from './where.js';
// --- drawing
const ID={wall:1,gwall:1,navy:1,under:1,ceil:14,gceil:14,carpet:2,plank:3,marble:4,mosaic:5,tile:6,check:7,quilt:8,shingle:9,stones:10,conc:11,walk:11,found:11,sofa:12,fab2:12,rug:12,rugs:12,towel:12,towel2:12,towel3:12,towel4:12,sheet:12,coat1:12,coat2:12,coat3:12,mat:12,camp:12,wick:15,ash:13,shelf:13,desk:13,frame:13,boul:16,peb1:16,peb2:16,peb3:16,ston1:16,ston2:16,ston3:16,ston4:16,esp:13,mirror:17};
const NOISE=`uniform vec3 uEye;float hh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}float fb(vec2 p){return vn(p)*.5+vn(p*2.03+7.)*.25+vn(p*4.1+3.)*.125+vn(p*8.3)*.0625;}
float lineAt(float x,float w){float f=fwidth(x),d=abs(fract(x-.5)-.5);return(1.-smoothstep(w,w+max(f,.0001),d))*clamp(w*2.4/max(f,.0001),0.,1.);}
// color, roughness and height of each kind of surface, from where it is
void surf(int id,vec3 p,vec3 n,inout vec3 c,inout float ro,out float H){H=0.;vec3 a=abs(n);vec2 q=a.y>.6?p.zx:a.x>a.z?p.zy:p.xy;float px=max(fwidth(q.x),fwidth(q.y)),near=clamp(1.-px*160.,0.,1.);
 if(id==1){H=fb(q*95.)*.0007*near;c*=.985+.03*vn(q*.9);}
 else if(id==14){H=smoothstep(.42,.62,fb(q*26.))*.0014*near;}
 else if(id==2){float m=vn(q*420.)*.6+vn(q*190.)*.4,w=vn(q*2.1+vn(q*5.)*1.3);c*=mix(1.,.62+.76*m,.85*near)*(.93+.13*w);H=m*.004*near;}
 else if(id==3){float r=floor(q.x/.181),o=hh(vec2(r,3.))*1.22,b=floor((q.y+o)/1.22);float t=hh(vec2(r,b)),g=fb(vec2(q.x*62.+t*40.,q.y*3.1+t*9.)),k=fb(vec2(q.x*15.+t*17.,q.y*1.1));c*=(.80+.34*t)*(.72+.62*g)*(.86+.34*k);c=mix(c,c*vec3(1.04,1.,.94),t);float j=max(lineAt(q.x/.181,.006),lineAt((q.y+o)/1.22,.0011));c*=1.-.55*j;ro+=.12*g-.05;H=g*.0006*near-j*.001;}
 else if(id==4){vec2 w=q*1.7+vec2(fb(q*2.2),fb(q*2.2+9.))*1.9;float v=1.-abs(vn(w*1.3)*2.-1.),s=1.-abs(vn(w*3.1+4.)*2.-1.);v=pow(v,9.);s=pow(s,14.);c*=1.-.06*fb(q*3.);c=mix(c,vec3(.33,.34,.37),v*.62*(.4+.6*vn(q*2.)));c=mix(c,vec3(.45,.43,.42),s*.34);}
 else if(id==5){float r=floor(q.y/.0165),o=hh(vec2(r,1.)),L=.07+.11*hh(vec2(r,5.)),b=floor((q.x+o)/L),t=hh(vec2(r,b));c=t<.3?vec3(.018,.019,.022):t<.55?vec3(.075,.085,.1):t<.78?vec3(.19,.21,.23):t<.92?vec3(.36,.38,.4):vec3(.055,.07,.1);c*=.8+.4*vn(q*vec2(30.,8.)+t*50.);float j=max(lineAt(q.y/.0165,.05),lineAt((q.x+o)/L,.008));c=mix(c,vec3(.13),j);ro=mix(t>.5?.12:.3,.8,j);H=-j*.001;}
 else if(id==6){vec2 k=vec2(q.x/.305,q.y/.61);k.y+=floor(k.x)*.5;float t=hh(floor(k));c*=(.9+.16*t)*(.82+.34*fb(q*vec2(4.,16.)+t*9.));float j=max(lineAt(k.x,.006),lineAt(k.y,.003));c=mix(c,c*.72,j);ro=mix(ro,.9,j);H=-j*.001;}
 else if(id==7){vec2 k=vec2(p.z+p.x,p.y)/.105;c=mix(c,vec3(.035,.045,.075),max(lineAt(k.x,.035),lineAt(k.y,.035)));H=fb(q*300.)*.0006*near;}
 else if(id==8){float k=p.x/.34,s=lineAt(k,.07)+lineAt(k+.14,.03)+lineAt(k-.14,.03);c=mix(c,vec3(.19,.2,.22),clamp(s,0.,1.)*(.6+.4*step(.5,vn(vec2(p.z*60.,floor(k*9.))))));H=vn(q*260.)*.001*near;}
 else if(id==9){float y=a.x>.3?p.x:p.z,x=a.x>.3?p.z:p.x,r=floor(y/.13),o=hh(vec2(r,2.))*.3,k=(x+o)/.17,t=hh(vec2(r,floor(k)));c*=(.72+.5*t)*(.8+.4*mix(.5,vn(vec2(x,y)*260.),near));float e=fract(y/.13),j=max(lineAt(y/.13,.045),lineAt(k,.03)*step(.5,hh(vec2(floor(k),r))));c*=1.-.45*j;H=(t*.003+(1.-e)*.001-j*.002)*clamp(1.-px*30.,0.,1.);}
 else if(id==10){vec2 g=q*19.,i=floor(g),f=fract(g);float d=9.,t=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=vec2(x,y),k=vec2(hh(i+o),hh(i+o+37.));float w=length(o+k*.8+.1-f);if(w<d){d=w;t=hh(i+o+11.);}}float far=clamp(1.-px*14.,0.,1.);vec3 s=mix(vec3(.17,.14,.12),vec3(.47,.42,.36),t);s=mix(s,vec3(.36,.24,.18),step(.86,t));c=mix(vec3(.26,.235,.205),s*(1.-.75*smoothstep(.32,.62,d)),far);H=sqrt(max(0.,.42-d*d))*.02*far;}
 else if(id==11){c*=.86+.2*fb(q*3.)+.1*mix(.5,vn(q*240.),near);c*=1.-.1*smoothstep(.55,.8,fb(q*1.1+5.));H=vn(q*190.)*.0006*near;}
 else if(id==12){float m=vn(q*330.);c*=mix(1.,.78+.44*m,near)*(.93+.14*vn(q*7.));H=m*.0011*near;}
 else if(id==13){float g=fb(vec2(q.x*9.,q.y*70.)),k=vn(vec2(q.x*2.,q.y*17.));c*=(.72+.6*g)*(.84+.32*k);H=g*.0004*near;}
 else if(id==15){vec2 k=q*55.;float w=abs(sin(k.x*3.1416)*sin(k.y*3.1416+floor(k.x)*1.57));c*=.5+.7*w;H=w*.002*near;}
 else if(id==17){/* the bathroom it hangs in, seen in the glass */vec3 lo,hi,f=p/.3048;if(f.x<32.){lo=vec3(24.4,.5,.3);hi=vec3(31.8,9.5,4.9);}else if(f.x<38.){lo=vec3(28.,10.6,22.2);hi=vec3(37.2,18.6,29.75);}else{lo=vec3(43.9,10.6,17.4);hi=vec3(50.55,18.6,29.75);}vec3 R=reflect(normalize(f-uEye/.3048),n),t3=max((lo-f)/R,(hi-f)/R);float t=min(t3.x,min(t3.y,t3.z));vec3 h=f+R*max(t,0.),e=min(h-lo,hi-h),s=vec3(.62,.585,.52);if(t==t3.y)s=R.y>0.?vec3(.78,.76,.72):vec3(.33,.31,.28);else{float w=t==t3.x?h.z-lo.z:h.x-lo.x;if(w>1.6&&w<4.2&&h.y-lo.y<6.9){s=vec3(.8,.79,.76)*(w<1.85||w>3.95||h.y-lo.y>6.65?1.:.86);}else if(h.y-lo.y<.36)s=vec3(.8,.79,.76);}float k=clamp(min(max(e.x,.0)+(t==t3.x?9.:0.),min(e.y+(t==t3.y?9.:0.),e.z+(t==t3.z?9.:0.)))*.7,0.,1.);c=s*(.55+.45*k)*.8;ro=.9;}
 else if(id==16){float m=fb(p.xz*9.+p.y*13.),s=fb(q*60.);c*=(.66+.7*m)*mix(1.,.72+.6*s,near);c=mix(c,c*vec3(1.1,.95,.86),vn(p.xy*3.+p.z));H=(m*.01+s*.002)*clamp(1.-px*60.,0.,1.);}
}`;
export const TUNE={sky:{value:5},lamp:{value:new T.Color(1,.83,.66)},k:{value:1.5},eye:{value:new T.Vector3()}};
function light(m,body=''){m.onBeforeCompile=s=>{s.uniforms.uSky=TUNE.sky;s.uniforms.uLamp=TUNE.lamp;s.uniforms.uK=TUNE.k;s.uniforms.uEye=TUNE.eye;
  s.vertexShader='attribute vec4 aL,aC,aM;varying vec2 vL;varying vec3 vC,vP,vNo;flat varying vec4 vM;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvL=aL.xy*aL.xy;vC=aC.rgb*aC.rgb*(aC.rgb*.305306011+.682171111)+.012522878*aC.rgb;vM=aM;vP=position*.00125;vNo=normal;');
  s.fragmentShader='varying vec2 vL;varying vec3 vC,vP,vNo;flat varying vec4 vM;uniform float uSky,uK;uniform vec3 uLamp;\n'+NOISE+'\n'+s.fragmentShader.replace('#include <color_fragment>',body?`#include <color_fragment>
   float sR=vM.x,sH;vec3 sC=vC;int sI=int(vM.w*255.+.5);surf(sI,vP,normalize(vNo),sC,sR,sH);diffuseColor.rgb=sC;`:'#include <color_fragment>')
   .replace('#include <roughnessmap_fragment>',body?'float roughnessFactor=clamp(sR,.04,1.);':'#include <roughnessmap_fragment>').replace('#include <metalnessmap_fragment>',body?'float metalnessFactor=sI==17?0.:vM.y;':'#include <metalnessmap_fragment>')
   .replace('#include <normal_fragment_maps>',body?`#include <normal_fragment_maps>
   {vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);vec3 r1=cross(dy,normal),r2=cross(normal,dx);float d=dot(dx,r1)*faceDirection;vec2 dh=vec2(dFdx(sH),dFdy(sH));vec3 g=sign(d)*(dh.x*r1+dh.y*r2);if(abs(d)>1e-12)normal=normalize(abs(d)*normal-clamp(g,-abs(d)*.8,abs(d)*.8));}`:'#include <normal_fragment_maps>')
   .replace('#include <emissivemap_fragment>',body?'totalEmissiveRadiance+=vC*vM.z*4.;':'#include <emissivemap_fragment>')
   // the sun only gets where the sky does, so none leaks through a wall
   .replace('#include <lights_fragment_begin>',T.ShaderChunk.lights_fragment_begin.replace(/RE_Direct\( directLight,/g,'directLight.color*=smoothstep(.012,.05,vL.x);RE_Direct( directLight,'))
   .replace('#include <lights_fragment_maps>',`#include <lights_fragment_maps>
   {vec3 up=irradiance;
   #ifdef USE_ENVMAP
    up+=getIBLIrradiance((viewMatrix*vec4(0.,1.,0.,0.)).xyz);
   #endif
   float open=smoothstep(.3,.75,vL.x);vec3 own=up*vL.x*uSky+uLamp*vL.y*6.*uK;
   #if defined(USE_ENVMAP) && defined(RE_IndirectSpecular)
    own=mix(own,(irradiance+iblIrradiance)*min(1.,vL.x*1.15)+uLamp*vL.y*6.*uK,open);radiance=mix(own*RECIPROCAL_PI,radiance,open);iblIrradiance=vec3(0.);
   #endif
   irradiance=own;}`)};m.customProgramCacheKey=()=>'home'+(body?1:0);return m}
export function buildHome({root,base='real/'}){
 const G=new T.Group();G.name='home';G.userData.keep=1;G.position.set(X0,Y0,Z0);root.add(G);const P={},doors=[];let ready=false;
 const solidM=light(new T.MeshStandardMaterial({color:'#fff',side:T.DoubleSide,name:'home'}),'1'),glass=new T.MeshStandardMaterial({color:'#dfeaf0',roughness:.03,metalness:0,transparent:true,opacity:.13,depthWrite:false,side:T.DoubleSide,name:'homeglass',envMapIntensity:1.3}),pane=new T.MeshStandardMaterial({color:'#2b343c',roughness:.05,metalness:.35,side:T.DoubleSide,name:'homepane'});
 // from far off the rooms are not drawn, so something dark stands behind the windows
 const far=new T.Group();for(const[a,b,c,d,e,f]of[[.9,29.4,24.8,50.2,.6,18],[.9,14.2,8.8,24.8,10.8,18],[15,29.4,16.8,24.8,10.8,18],[24.8,29.4,17,24.8,.6,9]]){const o=new T.Mesh(new T.BoxGeometry((d-c)*F,(f-e)*F,(b-a)*F),pane);o.position.set((c+d)/2*F,(e+f)/2*F,(a+b)/2*F);far.add(o)}G.add(far);
 const load=async()=>{const B=await(await fetch(base+'home.bin?v=1')).arrayBuffer(),n=new DataView(B).getUint32(0,true),H=JSON.parse(new TextDecoder().decode(new Uint8Array(B,4,n))),D=n+4,by={};
  for(const g of H.g){const k=g[0]+'|'+(g[1]==='glass'?'glass':g[1]==='pane'?'pane':'');(by[k]??=[]).push(g)}
  const made=[];
  for(const k in by){await new Promise(r=>setTimeout(r,10));const L=by[k],N=L.reduce((s,g)=>s+g[2],0),I=L.reduce((s,g)=>s+g[3],0),p=new Int16Array(N*4),no=new Int8Array(N*4),l=new Uint8Array(N*2),c=new Uint8Array(N*4),m=new Uint8Array(N*4),ix=new Uint32Array(I);let a=0,b=0;
   for(const[,name,nv,ni,pa,na,la,ia,big]of L){const sp=new Int16Array(B,D+pa,nv*4),sn=new Int8Array(B,D+na,nv*4);for(let i=0;i<nv*4;i+=4){const o=a*4+i;p[o]=sp[i+1];p[o+1]=sp[i+2];p[o+2]=sp[i];no[o]=sn[i+1];no[o+1]=sn[i+2];no[o+2]=sn[i]}l.set(new Uint8Array(B,D+la,nv*2),a*2);const s=big?new Uint32Array(B,D+ia,ni):new Uint16Array(B,D+ia,ni);for(let i=0;i<ni;i++)ix[b+i]=s[i]+a;
    const[h,ro,em=0,me=0]=H.mats[name],q=parseInt(h.slice(1),16),C=[q>>16,q>>8&255,q&255,255],M=[ro*255,me*255,Math.min(255,em*63),ID[name]||0];for(let i=a;i<a+nv;i++){c.set(C,i*4);m.set(M,i*4)}a+=nv;b+=ni}
   const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,4));g.setAttribute('normal',new T.BufferAttribute(no,4,true));g.setIndex(new T.BufferAttribute(ix,1));const[part,kind]=k.split('|');
   if(!kind){g.setAttribute('aL',new T.BufferAttribute(l,2,true));g.setAttribute('aC',new T.BufferAttribute(c,4,true));g.setAttribute('aM',new T.BufferAttribute(m,4,true))}
   const o=new T.Mesh(g,kind==='glass'?glass:kind==='pane'?pane:solidM);o.scale.setScalar(H.step);o.userData.keep=1;o.castShadow=kind!=='glass';o.receiveShadow=!kind;if(kind==='glass')o.renderOrder=3;
   let at=P[part];if(!at){at=P[part]=new T.Group();at.userData.keep=1;if(part.startsWith('door-')){at.userData.move=1;const d=part.slice(5),mv=H.moving[d],hinge=new T.Group();hinge.userData.move=1;if(mv.length>1){hinge.position.set(mv[1],0,mv[0]);at.position.set(-mv[1],0,-mv[0])}hinge.add(at);made.push(hinge);doors.push({n:d,o:hinge,s:mv[0],k:0,at:{front:[27.2,16.3],side:[24.1,2.5],patio:[8.9,51]}[d]})}else made.push(at)}at.add(o)}
  for(const o of made)G.add(o);ready=true;G.updateMatrixWorld(true);window.SHADE&&SHADE()};
 let asked=false,t0=0;
 // it is asked for at once if you start nearby, and a while after everything else if not
 // doors open for whoever comes near, and close again
 const step=(dt,cam,who)=>{const d=Math.hypot(cam.x-X0-7,cam.z-Z0-5);if(!asked&&(t0+=dt)>(d<900?1.5:25)){asked=true;load().catch(e=>{console.log('home',e);setTimeout(()=>{asked=false},8000)})}
  if(!ready)return;TUNE.eye.value.set(cam.x-X0,cam.y-Y0,cam.z-Z0);const show=d<130;if(P.in.visible!==show||far.visible===show){P.in.visible=show;far.visible=!show;window.SHADE&&SHADE()}if(d>60)return;
  let mv=false;for(const q of doors){const w=who||cam,near=Math.hypot((w.z-Z0)/F-q.at[0],(w.x-X0)/F-q.at[1])<6.2&&w.y<Y0+2.6,k=q.k+Math.sign((near?1:0)-q.k)*Math.min(Math.abs((near?1:0)-q.k),dt*1.5);if(k!==q.k){q.k=k;mv=true;const e=k*k*(3-2*k);if(q.n==='patio')q.o.position.z=q.s*e;else q.o.rotation.y=e*1.48}}
  if(mv)G.updateMatrixWorld(true)};
 return{tune:TUNE,step,group:G,get ready(){return ready}}}
