// The corner twin home in South Meadows that you can walk into, both floors and the garage. Built in Blender (blender/house.py), lit by
// blender/bake.c, packed by blender/pack.py into real/home.bin. This file draws it; where.js says where you can stand.
import * as T from 'three';
import {F,SIZE,X0,Y0,Z0,CARS,yard,lens,OPEN,DOORS,inDoor,feet,at as spotAt} from './where.js';
import {gates} from './gate.js';
import {surfaces,stones,driveway,DROP} from './yard.js';
import {onModels,carM,under,LOT} from '../billionaire-places/bay2/look/models.js';
export * from './where.js';
// --- drawing
const ID={lap:24,shake:25,trimo:26,fence:26,gdoor:26,gutter:26,fascia:26,wall:1,gwall:1,navy:1,sage:1,onyx:1,under:1,ceil:14,gceil:14,carpet:2,plank:3,marble:4,mosaic:5,tile:6,plaid:7,stripe:8,shingle:9,stones:10,conc:11,walk:11,found:11,gfloor:18,pebv:19,floral:20,sofa:12,fab2:12,taupe:12,cream:12,cream2:12,tan:12,navyc:12,white2:12,maroon:12,blue:12,towel:12,towel2:12,towel3:12,towel4:12,sheet:12,coat1:12,coat2:12,coat3:12,toolb:12,fur:21,coir:21,wick:15,ash:13,shelf:13,desk:13,frame:13,walnut:13,oakw:13,ebony:13,pine:13,boul:16,cob1:16,cob2:16,peb1:16,peb2:16,peb3:16,ston1:28,ston2:28,ston3:28,ston4:28,esp:13,mirror:17,leather:22};
// outdoors, matched to a photograph of the front in daylight
const RE={lap:'#676666',shaked:'#2a282a',shake:'#605f60',shingle:'#3b424f',ston1:'#474547',ston2:'#575452',ston3:'#353336',ston4:'#aba69f',trimo:'#eeede8',gdoor:'#fbfbf9',gline:'#77777a',walk:'#a09f9d',fence:'#f1f1ee'},GONE=/^(boul|cob1|cob2|peb1|peb2|peb3)$/;
const NOISE=`precision highp sampler2DArray;uniform sampler2DArray uSC,uSN;uniform float uHas;uniform vec3 uEye;uniform vec4 uLs[6];float hh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}float fb(vec2 p){return vn(p)*.5+vn(p*2.03+7.)*.25+vn(p*4.1+3.)*.125+vn(p*8.3)*.0625;}
float lineAt(float x,float w){float f=fwidth(x),d=abs(fract(x-.5)-.5);return(1.-smoothstep(w,w+max(f,.0001),d))*clamp(w*2.4/max(f,.0001),0.,1.);}
// a scanned surface laid twice, the second one turned and shifted, mixed in patches, so it never shows as tiles. w: color and roughness. s: slope
void scan(float l,vec2 q,float size,out vec3 w,out float rr,out vec2 s){vec2 a=q/size,b=mat2(.829,-.559,.559,.829)*a*1.07+vec2(.37,.71);float k=smoothstep(.42,.58,vn(q/size*1.7+l*9.));
 vec4 c1=texture(uSC,vec3(a,l)),c2=texture(uSC,vec3(b,l)),n1=texture(uSN,vec3(a,l)),n2=texture(uSN,vec3(b,l));w=mix(c1.rgb,c2.rgb,k);w*=w*(w*.305306011+.682171111)+.012522878;vec2 t1=n1.xy*2.-1.,t2=transpose(mat2(.829,-.559,.559,.829))*(n2.xy*2.-1.);s=mix(t1,t2,k);rr=mix(n1.z,n2.z,k);}
// color, roughness and height of each kind of surface, from where it is. dN: how the scans tip it
void surf(int id,vec3 p,vec3 n,inout vec3 c,inout float ro,out float H,out vec3 dN){H=0.;dN=vec3(0.);vec3 a=abs(n);vec2 q=a.y>.6?p.zx:a.x>a.z?p.zy:p.xy;float px=max(fwidth(q.x),fwidth(q.y)),near=clamp(1.-px*160.,0.,1.);
 if(uHas>.5&&(id==10||id==11||id==27||id==28||id==9)){vec3 w;float rr;vec2 s;
  if(id==10){scan(0.,q,.92,w,rr,s);float gy=dot(w,vec3(.33));c=mix(vec3(gy),w,.45)*vec3(1.50,1.45,1.40);c*=clamp(pow(gy/.26,.85),.18,1.7);c*=.82+.36*fb(q*.7);ro=.92;dN=vec3(s*1.25,0.);}
  else if(id==28){vec2 o=q+hh(floor(p.xz*1.3+p.y*9.))*3.;scan(2.,o,1.1,w,rr,s);c*=mix(vec3(1.),w/.2122,.85);ro=.9;dN=vec3(s*1.3,0.);c*=mix(.72,1.,smoothstep(0.,.5,p.y));}
  else if(id==9){scan(3.,q,.62,w,rr,s);vec3 g=w/.2122;float y=a.x>.3?p.x:p.z,x=a.x>.3?p.z:p.x,r=floor(y/.13),o2=hh(vec2(r,2.))*.3,k=(x+o2)/.17,t=hh(vec2(r,floor(k)));c*=mix(vec3(1.),g,1.4)*(.74+.46*t);float e=fract(y/.13),j=max(lineAt(y/.13,.045),lineAt(k,.03)*step(.5,hh(vec2(floor(k),r))));c*=1.-.5*j;c*=.9+.2*fb(vec2(x*.7,y*.15));H=(t*.003+(1.-e)*.001-j*.002)*clamp(1.-px*30.,0.,1.);dN=vec3(s*.9,0.);ro=.95;}
  else{/* broomed concrete, stained and worn the way a driveway is */scan(1.,q,1.6,w,rr,s);c*=mix(vec3(1.),w/.2122,.75);float m=fb(q*.55),m2=fb(q*1.9+8.);c*=.70+.52*m;c*=mix(vec3(1.),vec3(.76,.76,.75),smoothstep(.46,.68,m2)*.75);c*=1.-.5*smoothstep(.90,.97,vn(q*34.))*smoothstep(.58,.74,vn(q*2.3+4.));c*=1.-.16*smoothstep(.55,.85,fb(q*3.7+31.))*smoothstep(.45,.7,m);
   if(id==27){float J=max(lineAt((p.z-3.72)/1.86,.0018),lineAt((p.x+.75)/3.25,.0010)),tr=0.;for(int i=0;i<2;i++){float z0=i==0?1.86:5.55;tr+=(1.-smoothstep(.10,.24,abs(abs(p.z-z0)-.78)))*(.5+.5*fb(vec2(p.x*.6,p.z*5.)));}c*=1.-.13*tr;for(int i=0;i<2;i++){vec2 o=vec2(-2.1-1.3*float(i),i==0?5.45:1.95);float d=length((p.xz-o)*vec2(1.,1.25))+.22*(vn(q*7.)-.5);c*=1.-.42*(1.-smoothstep(.04,.34,d));}c*=1.-.62*J;H=-J*.004;float cr=abs(vn(vec2(p.z*.9+4.,p.x*.35))-.5);c*=1.-.12*(1.-smoothstep(.0,.0035+px*.6,cr))*smoothstep(.55,.62,vn(p.xz*.4+3.));}
   ro=.84+.1*m;dN=vec3(s*.55,0.);}
  dN=a.y>.6?vec3(dN.y,0.,dN.x):a.x>a.z?vec3(0.,dN.y,dN.x):vec3(dN.x,dN.y,0.);dN*=clamp(1.15-px*22.,0.,1.);}
 else if(id==24||id==25){/* vinyl siding pressed with a cedar grain, chalky where the sun gets it, dusty low down */vec2 g=id==24?q.yx:q;float n1=fb(vec2(g.x*(id==24?150.:120.),g.y*5.)),n2=vn(vec2(g.x*430.,g.y*11.)),f=clamp(1.2-px*260.,0.,1.);H=(n1*.0007+n2*.0003)*f;float r=id==24?floor(p.y/.1015):floor(p.y/.152),t=hh(vec2(r,floor((p.x+p.z)/3.66+hh(vec2(r,1.)))));if(id==24){float k=fract((p.y-.0762)/.1015),L=smoothstep(.0,.05+px*6.,k)*(1.-smoothstep(.90-px*5.,1.,k));c*=mix(1.,mix(.30,1.,L),clamp(1.3-px*26.,0.,1.));c*=mix(.98,.90+.16*k,clamp(1.3-px*26.,0.,1.));}c*=.97+.06*t;c*=.96+.08*fb(vec2((p.x+p.z)*.5,p.y*.9));c=mix(c,c*1.25+.008,smoothstep(.45,.8,fb(vec2((p.x+p.z)*2.3,p.y*.35+5.)))*.12);c=mix(c,vec3(.20,.18,.15),(1.-smoothstep(.05,.55,p.y))*.30*vn(vec2((p.x+p.z)*3.,p.y*6.)));ro=.62+.12*n1;}
 else if(id==26){float d=(1.-smoothstep(-.25,.35,p.y))*smoothstep(.3,.75,fb(vec2((p.x+p.z)*3.1,p.y*5.)+2.));c=mix(c,vec3(.34,.31,.25),d*.34);c*=.965+.05*fb(vec2((p.x+p.z)*.8,p.y*.5));float st=smoothstep(.62,.85,vn(vec2((p.x+p.z)*9.,p.y*.35)));c*=1.-.07*st;ro+=.12*d+.06*vn(q*14.);H=vn(q*55.)*.00012*near;}
 else if(id==1){float m=smoothstep(.38,.72,fb(q*150.)*1.06);H=m*.0011*clamp(1.-px*260.,0.,1.);c*=.985+.03*vn(q*.9);ro-=.06*m;}
 else if(id==14){H=smoothstep(.42,.62,fb(q*26.))*.0014*near;}
 else if(id==2){float m=vn(q*420.)*.6+vn(q*190.)*.4,w=vn(q*2.1+vn(q*5.)*1.3);c*=mix(1.,.62+.76*m,.85*near)*(.93+.13*w);H=m*.004*near;}
 else if(id==3){/* limed oak planks: pale pores along the board, arches where the saw cut across the rings */
  float r=floor(q.x/.19),b0=(q.y+hh(vec2(r,3.))*1.5)/1.5,b=floor(b0),t=hh(vec2(r,b)),t2=hh(vec2(b+5.,r+9.)),fx=(fract(q.x/.19)-.5)*.19,y=q.y+t*37.,f1=clamp(1.25-px*720.,0.,1.),f2=clamp(1.15-px*150.,0.,1.);
  float wob=(vn(vec2(q.x*11.+t*9.,y*1.9))-.5)*.022,dx=fx+wob-(t2-.5)*.07,ring=t2>.42?(t>.5?y:-y)*4.6+sqrt(dx*dx+.0004)*120.+vn(vec2(dx*30.,y*7.))*.8:dx*125.+y*.5+vn(vec2(q.x*20.,y*2.))*1.1;
  float arch=smoothstep(.70,.96,abs(fract(ring)-.5)*2.)*smoothstep(.2,.8,vn(vec2(q.x*70.,y*9.)))*(t2>.42?1.:.45),pale=smoothstep(.56,.84,vn(vec2(q.x*560.+wob*300.,y*8.))),dark=smoothstep(.58,.88,vn(vec2(q.x*470.+wob*260.+7.,y*6.+3.)));
  float l=.18+.5*t+.9*(fb(vec2(q.x*13.+t*5.,y*1.2))-.45);c=mix(vec3(.110,.091,.081),vec3(.262,.228,.204),clamp(l,0.,1.));c*=mix(1.,1.-.5*dark,f1);c=mix(c,vec3(.44,.40,.355),max(arch*.72*f2,pale*.5*f1));c=mix(c,c*1.09,(1.-f1)*.7);
  float j=max(lineAt(q.x/.19,.005),lineAt(b0,.0008));c*=1.-.6*j;ro=.40+.16*max(arch,pale*f1)-.08*dark*f1;H=(pale*.0003-dark*.0004)*f1-j*.0009;}
 else if(id==4){vec2 w=q*1.15+vec2(fb(q*1.7),fb(q*1.7+9.))*1.5;float v=1.-abs(vn(w*1.5)*2.-1.),s2=1.-abs(vn(w*3.7+4.)*2.-1.),k=vn(q*1.9+3.);c*=1.-.05*fb(q*3.);c=mix(c,vec3(.50,.50,.51),pow(v,4.)*.62*k);c=mix(c,vec3(.15,.155,.175),smoothstep(.91,.99,v)*smoothstep(.25,.58,k)*.85);c=mix(c,vec3(.36,.36,.38),smoothstep(.95,.998,s2)*.5*k);}
 else if(id==5){float r=floor(q.y/.0165),o=hh(vec2(r,1.)),L=.07+.11*hh(vec2(r,5.)),b=floor((q.x+o)/L),t=hh(vec2(r,b));c=t<.3?vec3(.018,.019,.022):t<.55?vec3(.075,.085,.1):t<.78?vec3(.19,.21,.23):t<.92?vec3(.36,.38,.4):vec3(.055,.07,.1);c*=.8+.4*vn(q*vec2(30.,8.)+t*50.);float j=max(lineAt(q.y/.0165,.05),lineAt((q.x+o)/L,.008));c=mix(c,vec3(.13),j);ro=mix(t>.5?.12:.3,.8,j);H=-j*.001;}
 else if(id==6){vec2 k=vec2(q.x/.305,q.y/.61);k.y+=floor(k.x)*.5;float t=hh(floor(k));c*=(.9+.16*t)*(.82+.34*fb(q*vec2(4.,16.)+t*9.));float j=max(lineAt(k.x,.006),lineAt(k.y,.003));c=mix(c,c*.72,j);ro=mix(ro,.9,j);H=-j*.001;}
 else if(id==7){vec2 k=vec2(p.z+p.x,p.y)/.30;float a1=step(.5,fract(k.x)),b1=step(.5,fract(k.y));c=mix(c,vec3(.27,.28,.30),(a1+b1)*.34);c=mix(c,vec3(.13,.14,.16),max(lineAt(k.x+.25,.012),lineAt(k.y+.25,.012))*.6);H=fb(q*300.)*.0006*near;}
 else if(id==8){float k=(p.x+p.z)/.075;c=mix(c,vec3(.07,.07,.075),smoothstep(.42,.5,fract(k))*(1.-smoothstep(.86,.94,fract(k))));H=vn(q*260.)*.001*near;}
 else if(id==9){float y=a.x>.3?p.x:p.z,x=a.x>.3?p.z:p.x,r=floor(y/.13),o=hh(vec2(r,2.))*.3,k=(x+o)/.17,t=hh(vec2(r,floor(k)));c*=(.72+.5*t)*(.8+.4*mix(.5,vn(vec2(x,y)*260.),near));float e=fract(y/.13),j=max(lineAt(y/.13,.045),lineAt(k,.03)*step(.5,hh(vec2(floor(k),r))));c*=1.-.45*j;H=(t*.003+(1.-e)*.001-j*.002)*clamp(1.-px*30.,0.,1.);}
 else if(id==10){vec2 g=q*19.,i=floor(g),f=fract(g);float d=9.,t=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=vec2(x,y),k=vec2(hh(i+o),hh(i+o+37.));float w=length(o+k*.8+.1-f);if(w<d){d=w;t=hh(i+o+11.);}}float far=clamp(1.-px*14.,0.,1.);vec3 s=mix(vec3(.17,.14,.12),vec3(.47,.42,.36),t);s=mix(s,vec3(.36,.24,.18),step(.86,t));c=mix(vec3(.26,.235,.205),s*(1.-.75*smoothstep(.32,.62,d)),far);H=sqrt(max(0.,.42-d*d))*.02*far;}
 else if(id==11){c*=.86+.2*fb(q*3.)+.1*mix(.5,vn(q*240.),near);c*=1.-.1*smoothstep(.55,.8,fb(q*1.1+5.));H=vn(q*190.)*.0006*near;}
 else if(id==12){float m=vn(q*330.);c*=mix(1.,.78+.44*m,near)*(.93+.14*vn(q*7.));H=m*.0011*near;}
 else if(id==13){float g=fb(vec2(q.x*9.,q.y*70.)),k=vn(vec2(q.x*2.,q.y*17.));c*=(.66+.72*g)*(.8+.4*k);H=g*.0004*near;}
 else if(id==15){vec2 k=q*55.;float w=abs(sin(k.x*3.1416)*sin(k.y*3.1416+floor(k.x)*1.57));c*=.5+.7*w;H=w*.002*near;}
 else if(id==18){/* garage slab: troweled, stained, saw cuts */float m=fb(q*2.3),n2=fb(q*.9+4.);c*=.66+.5*m;c*=1.-.38*smoothstep(.46,.72,n2)*(.5+vn(q*6.));c*=.92+.16*mix(.5,vn(q*210.),near);float j=max(1.-smoothstep(.0025,.005,abs(p.z-3.70)),1.-smoothstep(.0025,.005,abs(p.x-3.75)));c*=1.-.72*j;ro=mix(.34,.8,smoothstep(.3,.6,m));H=vn(q*120.)*.0003*near-j*.002;}
 else if(id==19){vec2 g=q*21.,i=floor(g);float d=9.,t=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=i+vec2(x,y);if(hh(o+3.)<.62)continue;vec2 k=vec2(hh(o),hh(o+37.));float w=length((o+k*.7+.15-g)*vec2(1.,1.+.7*k.x));if(w<d){d=w;t=hh(o+11.);}}c*=.93+.1*fb(q*7.);c=mix(c,mix(vec3(.28,.27,.26),vec3(.60,.57,.53),t),(1.-smoothstep(.24,.34,d))*clamp(1.-px*16.,0.,1.)*.8);}
 else if(id==20){vec2 g=q*11.,i=floor(g);float d=9.,t=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=i+vec2(x,y),k=vec2(hh(o),hh(o+37.)),e=o+k-g;float an=atan(e.y,e.x),w=length(e)*(1.+.45*cos(an*5.+k.x*6.));if(w<d){d=w;t=hh(o+11.);}}c=mix(c,t>.6?vec3(.33,.36,.28):t>.3?vec3(.50,.45,.42):vec3(.40,.43,.44),(1.-smoothstep(.13,.22,d))*.55);H=vn(q*260.)*.0009*near+vn(q*8.)*.004;}
 else if(id==21){float m=vn(q*vec2(380.,300.));c*=mix(1.,.5+m,near)*(.8+.4*vn(q*24.));H=m*.003*near;}
 else if(id==22){float m=vn(q*210.);c*=.9+.2*vn(q*9.);H=m*.0004*near;ro+=.12*m;}
 else if(id==17){/* the bathroom it hangs in, seen in the glass */vec3 lo,hi,f=p/.3048;if(f.y<10.){lo=vec3(24.4,.5,.3);hi=vec3(31.8,9.5,4.9);}else if(f.x<38.){lo=vec3(28.,10.6,22.2);hi=vec3(37.2,18.6,29.75);}else{lo=vec3(43.9,10.6,17.4);hi=vec3(50.55,18.6,29.75);}vec3 R=reflect(normalize(f-uEye/.3048),n),t3=max((lo-f)/R,(hi-f)/R);float t=min(t3.x,min(t3.y,t3.z));vec3 h=f+R*max(t,0.),e=min(h-lo,hi-h),s=f.y<10.?(R.x<0.&&t==t3.x?vec3(.02):vec3(.20,.24,.165)):vec3(.64,.61,.55);if(t==t3.y)s=R.y>0.?vec3(.78,.76,.72):vec3(.33,.31,.28);else{float w=t==t3.x?h.z-lo.z:h.x-lo.x;if(w>1.6&&w<4.2&&h.y-lo.y<6.9){s=vec3(.8,.79,.76)*(w<1.85||w>3.95||h.y-lo.y>6.65?1.:.86);}else if(h.y-lo.y<.36)s=vec3(.8,.79,.76);}float k=clamp(min(max(e.x,.0)+(t==t3.x?9.:0.),min(e.y+(t==t3.y?9.:0.),e.z+(t==t3.z?9.:0.)))*.7,0.,1.);c=s*(.55+.45*k)*.8;ro=.9;}
 else if(id==16){float m=fb(p.xz*9.+p.y*13.),s=fb(q*60.);c*=(.66+.7*m)*mix(1.,.72+.6*s,near);c=mix(c,c*vec3(1.1,.95,.86),vn(p.xy*3.+p.z));H=(m*.01+s*.002)*clamp(1.-px*60.,0.,1.);}
}`;
const SMALL=typeof innerWidth!=='undefined'&&innerWidth<760;
const BLANK=new T.DataArrayTexture(new Uint8Array([128,128,255,255]),1,1,1);BLANK.needsUpdate=true;
export const TUNE={sky:{value:5},lamp:{value:new T.Color(1,.90,.78)},k:{value:1.5},eye:{value:new T.Vector3()},has:{value:0},sc:{value:BLANK},sn:{value:BLANK},ls:{value:[...Array(6)].map(()=>new T.Vector4(0,-99,0,0))}};
function light(m,body=''){m.onBeforeCompile=s=>{s.uniforms.uSky=TUNE.sky;s.uniforms.uLamp=TUNE.lamp;s.uniforms.uK=TUNE.k;s.uniforms.uEye=TUNE.eye;s.uniforms.uLs=TUNE.ls;if(body){s.uniforms.uHas=TUNE.has;s.uniforms.uSC=TUNE.sc;s.uniforms.uSN=TUNE.sn}
  s.vertexShader='attribute vec4 aL,aC,aM;centroid varying vec2 vL;centroid varying vec3 vC,vP,vNo;flat varying vec4 vM;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvL=aL.xy*aL.xy;vC=aC.rgb*aC.rgb*(aC.rgb*.305306011+.682171111)+.012522878*aC.rgb;vM=aM;vP=position*.00125;vNo=normal;');
  s.fragmentShader='centroid varying vec2 vL;centroid varying vec3 vC,vP,vNo;flat varying vec4 vM;uniform float uSky,uK;uniform vec3 uLamp;\n'+NOISE+'\n'+s.fragmentShader.replace('#include <color_fragment>',body?`#include <color_fragment>
   float sR=vM.x,sH;vec3 sC=vC,sN;int sI=int(vM.w*255.+.5);surf(sI,vP,normalize(vNo),sC,sR,sH,sN);diffuseColor.rgb=sC;`:'#include <color_fragment>')
   .replace('#include <roughnessmap_fragment>',body?'float roughnessFactor=clamp(sR,.04,1.);':'#include <roughnessmap_fragment>').replace('#include <metalnessmap_fragment>',body?'float metalnessFactor=sI==17?0.:vM.y;':'#include <metalnessmap_fragment>')
   .replace('#include <normal_fragment_maps>',body?`#include <normal_fragment_maps>
   {vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);vec3 r1=cross(dy,normal),r2=cross(normal,dx);float d=dot(dx,r1)*faceDirection;vec2 dh=vec2(dFdx(sH),dFdy(sH));vec3 g=sign(d)*(dh.x*r1+dh.y*r2);if(abs(d)>1e-12)normal=normalize(abs(d)*normal-clamp(g,-abs(d)*.8,abs(d)*.8));normal=normalize(normal+(viewMatrix*vec4(sN,0.)).xyz);}`:'#include <normal_fragment_maps>')
   .replace('#include <emissivemap_fragment>',body?'totalEmissiveRadiance+=vC*vM.z*4.;':'#include <emissivemap_fragment>')
   // the sun only gets where the sky does, so none leaks through a wall
   .replace('#include <lights_fragment_begin>',T.ShaderChunk.lights_fragment_begin.replace(/RE_Direct\( directLight,/g,'directLight.color*=smoothstep(.012,.05,vL.x);RE_Direct( directLight,'))
   .replace('#include <lights_fragment_maps>',`#include <lights_fragment_maps>
   {vec3 up=irradiance;
   #ifdef USE_ENVMAP
    up+=getIBLIrradiance((viewMatrix*vec4(0.,1.,0.,0.)).xyz);
   #endif
   float open=smoothstep(.3,.75,vL.x);${body?'bool outer=sI>=24;/* siding, trim and stone stand in the open: no room light */if(outer)open=1.;':''}vec3 own=up*vL.x*uSky+uLamp*vL.y*6.*uK;
   #if defined(USE_ENVMAP) && defined(RE_IndirectSpecular)
    own=mix(own,(irradiance+iblIrradiance)*min(1.,vL.x*1.15${body?'+(outer?.5:0.)':''})+uLamp*vL.y*6.*uK,open);radiance=mix(own*RECIPROCAL_PI,radiance,open);iblIrradiance=vec3(0.);
   #endif
   /* shade is not as blue as the sky that fills it */irradiance=own*mix(vec3(1.),${body?'outer?vec3(1.,1.,1.02):':''}vec3(1.10,1.,.86),smoothstep(.08,.4,vL.x));
   #ifdef LAMPS
   /* the six closest lamps again, this time with a direction: they bring out the grain and put a shine on what is smooth */
   {vec3 wn=inverseTransformDirection(normal,viewMatrix),gn=normalize(vNo)*faceDirection,V=normalize(uEye-vP),sp=vec3(0.),F0=mix(vec3(.04),diffuseColor.rgb,metalnessFactor);float rel=0.,sum=.02,a=max(.045,roughnessFactor*roughnessFactor),nv=max(dot(wn,V),.03);
    for(int i=0;i<6;i++){vec3 L=uLs[i].xyz-vP;float d2=dot(L,L);L/=sqrt(d2);float w=uLs[i].w/(d2+.15),ng=max(dot(gn,L),0.),nl=max(dot(wn,L),0.);rel+=w*(nl-ng);sum+=w*ng;if(ng>0.){vec3 hv=normalize(L+V);float nh=max(dot(wn,hv),0.),q=nh*nh*(a*a-1.)+1.,D=a*a/(3.1416*q*q),G=.5/mix(2.*nl*nv,nl+nv,a);sp+=w*nl*min(D*G,40.)*(F0+(1.-F0)*pow(1.-max(dot(V,hv),0.),5.));}}
    float seen=clamp(vL.y*6./sum,0.,1.);irradiance*=clamp(1.+1.3*rel/sum*seen,.6,1.45);reflectedLight.directSpecular+=min(uLamp*sp*seen*uK,vec3(6.));}
   #endif
   }`)};if(body&&!SMALL)m.defines={...m.defines,LAMPS:1};m.customProgramCacheKey=()=>'home3'+(body?1:0);return m}
export function buildHome({root,base='real/'}){
 const G=new T.Group();G.name='home';G.userData.keep=1;G.position.set(X0,Y0,Z0);G.scale.setScalar(SIZE);root.add(G);const P={},doors=[],gate=gates();let ready=false;
 const solidM=light(new T.MeshStandardMaterial({color:'#fff',side:T.DoubleSide,name:'home'}),'1'),glass=new T.MeshStandardMaterial({color:'#dfeaf0',roughness:.03,metalness:0,transparent:true,opacity:.13,depthWrite:false,side:T.DoubleSide,name:'homeglass',envMapIntensity:1.3}),pane=new T.MeshStandardMaterial({color:'#2b343c',roughness:.05,metalness:.35,side:T.DoubleSide,name:'homepane'});
 // from far off the rooms are not drawn, so something dark stands behind the windows
 const far=new T.Group();for(const[a,b,c,d,e,f]of[[.9,29.4,24.8,50.2,.6,18],[.9,14.2,8.8,24.8,10.8,18],[15,29.4,16.8,24.8,10.8,18],[24.8,29.4,17,24.8,.6,9]]){const o=new T.Mesh(new T.BoxGeometry((d-c)*F,(f-e)*F,(b-a)*F),pane);o.position.set((c+d)/2*F,(e+f)/2*F,(a+b)/2*F);far.add(o)}G.add(far);
 const load=async()=>{const B=await(await fetch(base+'home.bin?v=5')).arrayBuffer(),n=new DataView(B).getUint32(0,true),H=JSON.parse(new TextDecoder().decode(new Uint8Array(B,4,n))),D=n+4,by={};
  for(const k in RE)if(H.mats[k])H.mats[k][0]=RE[k];
  for(const g of H.g){if(g[0]==='out'&&GONE.test(g[1]))continue;const k=g[0]+'|'+(/^(glass|tube|glass2)$/.test(g[1])?'glass':g[1]==='pane'?'pane':'');(by[k]??=[]).push(g)}
  if(H.room)lens(new Uint8Array(B,D+H.room[0],Math.ceil(H.room[1]*H.room[2]*H.room[3]/8)),...H.room.slice(1));
  const made=[],ft=H.step/F;
  for(const k in by){await new Promise(r=>setTimeout(r,10));const L=by[k],N=L.reduce((s,g)=>s+g[2],0),I=L.reduce((s,g)=>s+g[3],0),p=new Int16Array(N*4),no=new Int8Array(N*4),l=new Uint8Array(N*2),c=new Uint8Array(N*4),m=new Uint8Array(N*4),ix=new Uint32Array(I);let a=0,b=0;
   for(const[part0,name,nv,ni,pa,na,la,ia,big]of L){const sp=new Int16Array(B,D+pa,nv*4),sn=new Int8Array(B,D+na,nv*4);for(let i=0;i<nv*4;i+=4){const o=a*4+i;p[o]=sp[i+1];p[o+1]=sp[i+2];p[o+2]=sp[i];no[o]=sn[i+1];no[o+1]=sn[i+2];no[o+2]=sn[i]}if(name==='fencel'||name==='gline')for(let i=a*4;i<(a+nv)*4;i++)p[i]+=Math.round(no[i]/50);/* drawn lines stand 3 mm proud, or they flicker */
    if(part0==='out'&&/^(stones|black|trimo)$/.test(name))for(let i=a*4;i<(a+nv)*4;i+=4){const v=p[i]*ft,h=p[i+1]*ft,u=p[i+2]*ft;if(name==='trimo'){/* the corner boards stop on top of the stone */if(h<4&&Math.abs(v+2)<.3&&(Math.abs(u-24.3)<.3||Math.abs(u-12.15)<.3))p[i+1]=Math.round(4.2/ft)}else if(h<.1&&(name==='stones'||v<18||v>21)){p[i+1]-=Math.round(DROP/ft);/* the gravel runs in under the slab and the driveway */if(name==='stones'){if(u<32.2&&v>-1.8&&v<8){p[i]+=Math.round(.45/ft);p[i+2]-=Math.round(.45/ft)}else if(u<24.6&&v<-1.8)p[i+2]-=Math.round(.5/ft)}}}
    l.set(new Uint8Array(B,D+la,nv*2),a*2);const s=big?new Uint32Array(B,D+ia,ni):new Uint16Array(B,D+ia,ni);for(let i=0;i<ni;i++)ix[b+i]=s[i]+a;
    const[h,ro,em=0,me=0]=H.mats[name],q=parseInt(h.slice(1),16),C=[q>>16,q>>8&255,q&255,255],M=[ro*255,me*255,Math.min(255,em*63),ID[name]||0];for(let i=a;i<a+nv;i++){c.set(C,i*4);m.set(M,i*4)}a+=nv;b+=ni}
   if(k.startsWith('out|'))for(let i=0;i<N*4;i+=4){const u=p[i+2]*ft,v=p[i]*ft;if(u>36||v>64){const q=yard(u,v);p[i+2]=Math.round(q[0]/ft);p[i]=Math.round(q[1]/ft)}}
   if(k==='out|'||k==='in|')gate.take({k,L,p,no,l,c,m,ix,ft});
   const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,4));g.setAttribute('normal',new T.BufferAttribute(no,4,true));g.setIndex(new T.BufferAttribute(ix,1));const[part,kind]=k.split('|');
   if(!kind){g.setAttribute('aL',new T.BufferAttribute(l,2,true));g.setAttribute('aC',new T.BufferAttribute(c,4,true));g.setAttribute('aM',new T.BufferAttribute(m,4,true))}
   const o=new T.Mesh(g,kind==='glass'?glass:kind==='pane'?pane:solidM);o.scale.setScalar(H.step);o.userData.keep=1;o.castShadow=kind!=='glass';o.receiveShadow=!kind;if(kind==='glass')o.renderOrder=3;
   let at=P[part];if(!at){at=P[part]=new T.Group();at.userData.keep=1;if(part.startsWith('door-')){at.userData.move=1;const d=part.slice(5),mv=H.moving[d],hinge=new T.Group();hinge.userData.move=1;if(mv.length>1){hinge.position.set(mv[1],0,mv[0]);at.position.set(-mv[1],0,-mv[0])}hinge.add(at);made.push(hinge);doors.push({n:d,o:hinge,s:mv[0],k:0,at:{front:[27.2,16.3],side:[24.1,2.5],patio:[8.9,51],pantry:[15.1,36.3]}[d]})}else made.push(at)}at.add(o)}
  for(const o of made)G.add(o);gate.build(G,solidM,H.step);lamps=H.lamps.map(([u,v,h,w])=>({x:v,y:h,z:u,w:Math.abs(w)}));ready=true;driveway(G,solidM,(5.1+.09-Y0)/SIZE+.008,27);G.updateMatrixWorld(true);window.SHADE&&SHADE();
  stones(G,base+'home/').catch(e=>console.log('stones',e));surfaces(base+'home/').then(([a,b])=>{TUNE.sc.value=a;TUNE.sn.value=b;TUNE.has.value=1}).catch(e=>console.log('scans',e))};
 // the two that live in the garage, nose to the house
 const garage=new T.Group();garage.userData.keep=1;garage.visible=false;G.add(garage);onModels(M=>{const m=carM.clone();m.onBeforeCompile=s=>{carM.onBeforeCompile(s);s.fragmentShader=s.fragmentShader.replace('#include <lights_fragment_begin>',T.ShaderChunk.lights_fragment_begin.replace(/RE_Direct\( directLight,/g,'directLight.color*=0.;RE_Direct( directLight,')).replace('#include <lights_fragment_maps>',`#include <lights_fragment_maps>
  {/* indoors: a white ceiling with two bright bulbs above, a dark floor below */vec3 up=(viewMatrix*vec4(0.,1.,0.,0.)).xyz,lg=vec3(1.,.95,.88),r=reflect(-geometryViewDir,normal);float u=dot(r,up),b=smoothstep(.0,.35,u);irradiance=lg*(1.5+1.5*dot(normal,up));iblIrradiance=vec3(0.);radiance=lg*(mix(.10,.62,b)+1.6*smoothstep(.72,.8,u)*(1.-smoothstep(.86,.93,u)));
   #ifdef USE_CLEARCOAT
   clearcoatRadiance=radiance;
   #endif
  }`)};m.customProgramCacheKey=()=>'homecar';for(const[kind,paint,u,v,l]of CARS){if(!M[kind])continue;const o=new T.InstancedMesh(M[kind],m,1),a=new T.Matrix4().makeRotationY(-Math.PI/2).scale(new T.Vector3().setScalar(1/SIZE)).setPosition(v*F,.01,u*F);o.setMatrixAt(0,a);o.setColorAt(0,new T.Color(paint));o.userData.keep=1;o.frustumCulled=false;o.castShadow=o.receiveShadow=true;const s=under(l);s.userData.keep=1;s.scale.multiplyScalar(1/SIZE);s.position.set(v*F,.02,u*F);s.rotation.y=Math.PI/2;garage.add(o,s);/* a car like any other: it can be driven away */LOT.push({par:garage,a:[v*F,.01,u*F,-Math.PI/2],n:kind,col:paint,stow(){o.visible=s.visible=false;window.SHADE&&SHADE()}})}garage.updateMatrixWorld(true)});
 let asked=false,t0=0,lamps=[];
 // what can be opened from where he stands: its name, the words, and the spot the words sit beside
 const want={},SAY={front:'front door',side:'side door',patio:'patio door',pantry:'pantry',gate0:'garage door',gate1:'garage door'};
 const reach=(p,far)=>{if(!ready||p.y>Y0+2.6*SIZE)return[];const[u,v]=feet(p.x,p.z),A=[];for(const n in DOORS){const[a,b,c,d]=DOORS[n],g=n[0]==='g',U=Math.max(a+(g?1:0),Math.min(b-(g?1:0),g?u:(a+b)/2)),V=(c+d)/2,r=Math.hypot(u-U,v-V)*F*SIZE;if(r<(far||(g?3.4:2.6))){const[x,z]=spotAt(U,V);A.push({id:'home-'+n,n,r,words:(want[n]?'Close the ':'Open the ')+SAY[n],at:[x,Y0+1.35,z],run(){want[n]=!want[n]}})}}return A.sort((a,b)=>a.r-b.r)};
 // a thin white line round the one he is about to open
 const LINE=new T.MeshBasicMaterial({color:'#fff',toneMapped:false,name:'homeline'}),edge={};let lit='';
 const mark=id=>{id=ready&&id&&String(id).startsWith('home-')?String(id).slice(5):'';if(id===lit)return;if(edge[lit])edge[lit].visible=false;lit=id;if(!id)return;if(!edge[id]){const[a,b,c,d]=DOORS[id],g=id[0]==='g',h0=g?.05:id==='side'?.1:.5,h1=h0+(g?7.95:id==='patio'?6.75:6.72),w=.07,o=new T.Group();const bar=(u0,u1,v0,v1,y0,y1)=>{const q=new T.Mesh(new T.BoxGeometry((v1-v0)*F,(y1-y0)*F,(u1-u0)*F),LINE);q.position.set((v0+v1)/2*F,(y0+y1)/2*F,(u0+u1)/2*F);q.userData.keep=1;o.add(q)};
   const t=g?.3:.36;if(a===b){for(const y of[h0,h1])bar(a-t,a+t,c-w,d+w,y,y+w);for(const v of[c,d])bar(a-t,a+t,v-w,v+w/2,h0,h1)}else{for(const y of[h0,h1])bar(a-w,b+w,c-t,c+t,y,y+w);for(const u of[a,b])bar(u-w,u+w/2,c-t,c+t,h0,h1)}o.userData.keep=1;G.add(o);o.updateMatrixWorld(true);edge[id]=o}edge[id].visible=true};
 // it is asked for at once if you start nearby, and a while after everything else if not
 // doors open for whoever comes near, and close again
 const step=(dt,cam,who)=>{const d=Math.hypot(cam.x-X0-7,cam.z-Z0-5);if(!asked&&(t0+=dt)>(d<900?1.5:25)){asked=true;load().catch(e=>{console.log('home',e);setTimeout(()=>{asked=false},8000)})}
  if(!ready)return;TUNE.eye.value.set((cam.x-X0)/SIZE,(cam.y-Y0)/SIZE,(cam.z-Z0)/SIZE);const show=d<130;if(P.in.visible!==show||far.visible===show){P.in.visible=garage.visible=show;far.visible=!show;window.SHADE&&SHADE()}if(d>60)return;
  {const e=TUNE.eye.value,d=q=>Math.hypot(q.x-e.x,(q.y-e.y-1)*2.2,q.z-e.z);lamps.sort((a,b)=>d(a)-d(b));const r=lamps[6]?d(lamps[6]):9;for(let i=0;i<6&&lamps[i];i++){const q=lamps[i],k=1-Math.min(1,d(q)/r)**4;TUNE.ls.value[i].set(q.x,q.y,q.z,q.w*k)}}
  const w=who||cam,[wu,wv]=feet(w.x,w.z),low=w.y<Y0+2.6*SIZE;let mv=false;
  for(const q of doors){const go=want[q.n]||q.k>0&&low&&inDoor(q.n,wu,wv,1)?1:0,k=q.k+Math.sign(go-q.k)*Math.min(Math.abs(go-q.k),dt*1.5);if(k!==q.k){q.k=k;if(q.n in OPEN)OPEN[q.n]=k;mv=true;const e=k*k*(3-2*k);if(q.n==='patio')q.o.position.z=q.s*e;else q.o.rotation.y=e*(q.n==='pantry'?-1.6:1.48);if(k===go)window.SHADE&&SHADE()}}
  // a garage door stops for whoever, or whatever, is under it
  for(const n of['gate0','gate1']){const car=window.WLK?.car?.list?.some(e=>{const[a,b]=feet(e.x,e.z);return e.k&&a>DOORS[n][0]&&a<DOORS[n][1]&&Math.abs(b-DOORS[n][2])<e.k.l/F/SIZE+.5}),go=want[n]||OPEN[n]>0&&(low&&inDoor(n,wu,wv,1)||car)?1:0,k=OPEN[n]+Math.sign(go-OPEN[n])*Math.min(Math.abs(go-OPEN[n]),dt*.4);if(k!==OPEN[n]){OPEN[n]=k;gate.pose(n,k);if(k===go)window.SHADE&&SHADE()}}
  if(mv)G.updateMatrixWorld(true)};
 return{tune:TUNE,step,reach,mark,group:G,get ready(){return ready}}}
