import {wash} from './wash.js';
import {DU} from '../billionaire-places/bay2/look/daytime.js';
import {seaAt,seaUniforms,liftGLSL,wakeGLSL,river} from './sea.js';
import {lookGLSL,drawGLSL} from './sunken.js';
import * as T from 'three';

// Soft bank-distance tint from the existing polygon, not a navigable depth chart.
export function bankMap(points,river,sand=[]){
 const canvas=document.createElement('canvas');
 canvas.width=1024;canvas.height=768;
 const ctx=canvas.getContext('2d');
 ctx.fillStyle='black';ctx.fillRect(0,0,1024,768);
 ctx.scale(1024/2600,768/1800);ctx.translate(1300,930);
 ctx.beginPath();
 for(const p of points)ctx.lineTo(p.x,p.y);
 ctx.closePath();
 // Include the river-facing bank without connecting the ends across the channel.
 ctx.moveTo(river[0][0],river[0][1]);
 for(const [x,z] of river)ctx.lineTo(x,z);
 ctx.lineJoin='round';
 for(const width of [44,32,22,14,8,4]){
   ctx.lineWidth=width;ctx.strokeStyle='rgba(255,0,0,.24)';ctx.stroke();
 }
 // Blue: how far out from the lawn edge, on home banks only. Their sand reaches the water 15.2 m out, not at the edge itself.
 // sand: [points, stretch] for every run of bank
 ctx.globalCompositeOperation='lighten';ctx.lineCap='butt';
 for(const [run,k] of sand)for(let t=24;t>0;t--){ctx.beginPath();for(const p of run)ctx.lineTo(p.x,p.y);ctx.lineWidth=2*t*k;ctx.strokeStyle=`rgb(0,0,${Math.round(255*(1-(t-.5)/24))})`;ctx.stroke()}
 ctx.globalCompositeOperation='source-over';
 const map=new T.CanvasTexture(canvas);
 map.flipY=false;
 return map;
}

// Green holds only the footprint of rocks that meet the water, after seating.
// Preserve the red distance field and use the same texture lookup on phones.
export function rockContact(map,rocks){
 const ctx=map.image.getContext('2d'),a=rocks.instanceMatrix.array;
 ctx.globalCompositeOperation='lighter';
 ctx.fillStyle='#00ff00';
 for(let i=0;i<rocks.count*16;i+=16){
   const h=Math.hypot(a[i+1],a[i+5],a[i+9]);
   if(Math.abs(a[i+13]-.08)>h)continue;
   ctx.fillRect(a[i+12]-.97,a[i+14]-.97,1.94,1.94);
 }
 ctx.globalCompositeOperation='source-over';
 map.needsUpdate=true;
}

// The same mix as gravel() in look.js, wet, without its relief
const BOTTOM=`vec3 bottom(vec2 w){
  float big=texture2D(shoreZ,w/37.).r,d=texture2D(shoreZ,w/9.+.2).g,e=texture2D(shoreZ,w/3.1+.3).b;
  vec2 q=vec2(w.y*.8+w.x*.6,w.y*.6-w.x*.8);float swap=smoothstep(.42,.58,texture2D(shoreZ,w/5.3+.6).r);
  vec3 a=mix(texture2D(shoreC,w/1.6).rgb,texture2D(shoreC,q/2.1+.37).rgb,swap),s=mix(texture2D(shoreS,w/.55).rgb,texture2D(shoreS,q/.83+.21).rgb,swap);
  vec3 g=mix(s*vec3(2.02,1.82,1.66)*(.80+.24*big+.12*e),a*vec3(1.35,1.24,1.15),.8*smoothstep(.62,.86,d*.62+big*.25+.2*e))*vec3(.46,.42,.37);
  return mix(g,g*vec3(.78,.95,.58),smoothstep(.55,.9,e+.2*d)*.35);}
`;
// of: this is the moving sheet around the player, and shares everything with the water it stands in for
export function surface(m,bank,of){
 if(of)m.defines={...m.defines,SHEET:1};
 else if(!river.m){river.m=m;m.defines={...m.defines,BAY:1};river.twin=()=>{const keep=m.userData;m.userData={};const t=m.clone();m.userData=keep;delete t.defines.BAY;surface(t,bank,m);return t}}
 m.normalScale.set(.22,.22);
 m.envMapIntensity=.92;
 m.side=T.DoubleSide;
 m.forceSinglePass=true;
 const sky=m.userData.riverSky=of?of.userData.riverSky:{value:null};
 // the bank's own gravel, handed over by look.js once it has loaded, so the bottom carries on from the shore stone for stone
 const patchAt=m.userData.patchAt={value:new T.Vector2()};
 const shore=m.userData.shore=of?of.userData.shore:{c:{value:null},s:{value:null},n:{value:null},on:{value:0}};
 m.metalness=0;
 m.onBeforeCompile=shader=>{
   shader.uniforms.riverSky=sky;shader.uniforms.dimK=DU.dim;seaUniforms(shader);Object.assign(shader.uniforms,{shoreC:shore.c,shoreS:shore.s,shoreZ:shore.n,shoreOn:shore.on});
   shader.uniforms.bankMap={value:bank};shader.uniforms.patchAt=patchAt;
   shader.vertexShader='varying vec2 bayXZ;uniform vec2 patchAt;\n#ifdef SHEET\n'+seaAt+wakeGLSL+liftGLSL+'#endif\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
 bayXZ=position.xz;
 #ifdef SHEET
  bayXZ+=patchAt;vNormalMapUv=(normalMapTransform*vec3(bayXZ/26.,1.)).xy;transformed.y+=liftOf(bayXZ);
 #endif`).replace('#include <project_vertex>',`#include <project_vertex>
 #ifdef SHEET
  // The aerial photo lies a hand under the water. Where a trough is deeper than that, keep its place on the screen but give it the
  // distance of the flat water, so the photo never shows through
  {float low=(modelMatrix*vec4(position,1.)).y-.08,at=(modelMatrix*vec4(transformed,1.)).y;
   if(at<low&&cameraPosition.y>low+.05){float f=(cameraPosition.y-low)/(cameraPosition.y-at);gl_Position=projectionMatrix*vec4(mvPosition.xyz*f,1.);}}
 #endif`);
   shader.fragmentShader=seaAt+wakeGLSL+liftGLSL+wash+lookGLSL+'uniform float bodyLit;uniform vec4 swimAt;uniform samplerCube riverSky; uniform sampler2D bankMap,shoreC,shoreS,shoreZ; uniform float shoreOn,dimK; varying vec2 bayXZ;\n'+BOTTOM+shader.fragmentShader
    .replace('#include <color_fragment>',`#include <color_fragment>
     #if defined(SHEET)||defined(BAY)
      {float here=liftNear(bayXZ);if(here>0.)here*=liftFree(wakeAt(bayXZ).w).x;
      #ifdef SHEET
       if(here<.02)discard;
      #else
       if(here>.03)discard;
      #endif
      }
     #endif
     vec2 uvBank=(bayXZ+vec2(1300.,930.))/vec2(2600.,1800.);
     vec3 bankData=texture2D(bankMap,uvBank).rgb;
     float shelf=bankData.r;
     // Away from surveyed geometry estimate depth from bank distance.
     float club=beachMask(bayXZ);
     float depthM=mix(4.6*pow(max(0.,1.-shelf),2.4),max(0.,bayXZ.y+378.16)*.19,club);
     // On a home bank the depth is that of the sloping bed under it.
     float out0=(1.-bankData.b)*24.,home=(1.-club)*smoothstep(.02,.1,bankData.b),away=max(0.,out0-15.2),bedM=.055*away+.0018*away*away+.03*pow(max(0.,away-4.),2.);
     // No bank is even: the water reaches in here and stands back there, in long bays with small ones along them.
     vec2 bend=vec2(sin(bayXZ.x*.21+1.7*sin(bayXZ.y*.13)),sin(bayXZ.y*.24+1.9*sin(bayXZ.x*.11)));
     float edge=.026+.012*(bend.x+bend.y)+.011*sin(bayXZ.x*1.13+bayXZ.y*.92+1.4*bend.x)+.007*sin(bayXZ.x*2.9-bayXZ.y*2.3)+.004*sin(bayXZ.x*6.1+bayXZ.y*5.3+2.*bend.y);
     bedM=max(0.,bedM-max(0.,edge));
     depthM=mix(depthM,mix(bedM,max(bedM,depthM),smoothstep(20.,24.,out0)),home);
     vec3 channel=vec3(.017,.053,.046);
     vec3 suspended=vec3(.066,.096,.056);
     vec3 shallows=vec3(.159,.156,.102);
     vec3 river=mix(shallows,suspended,smoothstep(.02,.74,depthM));
     diffuseColor.rgb=mix(river,channel,1.-exp(-.89*max(0.,depthM-.55)));
    `)
    .replace('#include <normal_fragment_maps>',`
     vec2 flow=vNormalMapUv-bayXZ/26.;
     vec2 ripple=texture2D(normalMap,vNormalMapUv).xy*2.-1.;
     vec2 chop=texture2D(normalMap,mat2(.8,.6,-.6,.8)*bayXZ/9.3-flow.yx*1.36).xy*2.-1.;
     float nearWater=1.-smoothstep(28.,175.,length(vViewPosition));
     vec2 slope=(ripple+chop*.56*nearWater)*normalScale*(1.-.28*shelf)*mix(.2,1.,windNow); // no wind: close to a mirror
     // Waves from boats, docks and footsteps lean the surface the light comes back from.
     vec4 sea=seaAt(bayXZ);
     slope-=sea.xy*2.6;
     // and so do the wind waves, everywhere there is room for them
     vec4 wake=wakeAt(bayXZ);wake.xyz*=smoothstep(.3,2.6,wake.w);
     slope-=wake.xy*1.5;
     diffuseColor.rgb*=clamp(1.-dot(wake.xy,vec2(.09,.99))*1.5+wake.z*.5,.5,1.7);
     if(liftAt.z>.5){float room=(1.-smoothstep(.2,.7,shelf))*(1.-smoothstep(70.,260.,length(vViewPosition)));if(room>0.)slope-=swell(bayXZ,liftAt.w).yz*2.6*room*windNow;}
     // Small rings running out from a swimmer, broken up by the ripples already there
     float stir=0.;vec2 swimTo=bayXZ-swimAt.xy;float swimD=length(swimTo);
     if(swimAt.z>.003&&swimD<7.){
       float fray=1.6*ripple.x+1.2*chop.y,fade=swimAt.z*exp(-swimD*.62)*smoothstep(.12,.5,swimD),
         ring=cos(swimD*9.-swimAt.w*7.+fray)+.6*cos(swimD*16.5-swimAt.w*10.7+fray*2.1+atan(swimTo.y,swimTo.x)*3.);
       slope+=swimTo/max(swimD,.05)*ring*fade*.30;stir=smoothstep(.6,1.,swimAt.z)*(1.-smoothstep(.25,.85+.35*chop.x,swimD));
       diffuseColor.rgb*=1.+ring*fade*.16;
     }
     // the side of a wave that faces the sun is brighter, and its far side darker
     diffuseColor.rgb*=clamp(1.-dot(sea.xy,vec2(.09,.99))*5.5+sea.z*1.6,.45,1.9);
     normal=normalize(tbn*vec3(slope,1.));
     // Club beach only. The layout polygon edge is inland of the visible
     // waterline. Use the sloped mesh rings here instead of the coarse bank map.
     float foam=0.;
     float breakUp=texture2D(normalMap,bayXZ*.84+flow.yx*1.7).x;
     if(club>0.){
       // The first submerged triangle falls 19 cm per metre. Keep the
       // translucent leading lip entirely over the submerged part of the bed.
       float x=bayXZ.x-420.;
       float run=bayXZ.y+378.16;
       float lap=.072*sin(1.9*x+flow.x*176.)+.04*sin(4.7*x-flow.y*275.);
       float front=beachReach(bayXZ.x)+lap+.05*chop.x;
       float d=run-front;
       float depth=.19*max(d,0.);
       float facing=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
       float reflection=.02+.98*pow(1.-facing,5.);
       float absorb=1.-exp(-depth*2.85/max(.54,facing));
       float coverage=smoothstep(-.08,.17,d);
       float opacity=mix(.18+.82*absorb,1.,reflection)*coverage;
       // Fade before the viewing ray passes the submerged slope's end.
       // At grazing angles a shallow fragment can see well past its own XZ.
       vec3 ray=-normalize(vViewPosition)*mat3(viewMatrix);
       float closing=max(.03,-ray.y-.19*max(ray.z,0.));
       float path=.19*max(0.,run)/closing;
       float bottom=run+max(ray.z,0.)*path;
       float murk=max(smoothstep(1.65,3.85,bottom),smoothstep(.35,1.35,path));
       diffuseColor.a*=mix(1.,mix(opacity,1.,murk),club);
       float lip=1.-smoothstep(.01,.105,abs(d-.085));
       foam=club*lip*smoothstep(.45,.68,breakUp+.17*chop.x+.08*sin(3.*x+flow.x*135.));
       vec3 silt=vec3(.134,.138,.095)+lip*.019;
       diffuseColor.rgb=mix(diffuseColor.rgb,silt,club*(1.-absorb));
     }
     float rockWash=smoothstep(.22,.82,bankData.g)*smoothstep(.53,.79,breakUp+.2*chop.y);
     foam=max(foam,.62*rockWash)*nearWater;
     if(stir>.01){float fizz=texture2D(normalMap,bayXZ*2.7-flow*3.1).y;foam=max(foam,.42*stir*smoothstep(.52,.80,.6*breakUp+.4*fizz+.15*chop.y));}
     foam=max(foam,.62*smoothstep(.1,.26,length(sea.xy))*smoothstep(.38,.66,breakUp+.15*chop.x));
     // a steep wave curls white along its top
     foam=max(foam,.7*smoothstep(.13,.24,length(wake.xy))*smoothstep(.02,.16,wake.z)*smoothstep(.42,.66,.6*texture2D(normalMap,bayXZ*.21-flow*.7).y+.4*texture2D(normalMap,bayXZ*.53+flow.yx).x));
     // White water behind a boat: solid where it was just churned, then holes open in it until only threads are left
     float froth=0.;
     {float k=liftNear(bayXZ);if(k>0.){float b=liftFoam(bayXZ);
      if(b>.01){float lace=texture2D(normalMap,bayXZ*.23+flow.yx*.6).x,fizz=texture2D(normalMap,bayXZ*.61-flow*.9).y,n=clamp(.5+(lace-.5)*1.5+(fizz-.5)*1.1+(breakUp-.5)*.35,0.,1.);
       froth=smoothstep(1.-b,1.5-b,n)*smoothstep(0.,.22,b);foam=max(foam,froth);}}}
     // Near the shore you see down to the bottom: wet sand with stones in it, shifted by the slant of the view and bent by the waves,
     // and lost in the green a couple of metres down. Looking along the surface it still mirrors the sky.
     float thin=(1.-club)*(1.-home)*exp(-.62*depthM)*(1.-smoothstep(1.5,3.1,depthM));
     if(thin>.01){
       float look=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
       vec3 down=-normalize(vViewPosition)*mat3(viewMatrix);
       vec2 bed=bayXZ+down.xz/max(.38,-down.y)*depthM*.7+slope*(.12+.5*min(1.,depthM));
       float fine=1.-smoothstep(14.,70.,length(vViewPosition));
       float drift=texture2D(normalMap,bed*.11).x,grit=mix(.5,texture2D(normalMap,bed*1.7).y,fine);
       float stone=smoothstep(.57,.69,texture2D(normalMap,bed*.83+.37).x)*fine;
       vec3 sand=vec3(.31,.235,.155)*(.5+.55*drift+.55*grit);
       sand=mix(sand,vec3(.17,.166,.155)*(.45+1.1*grit),stone*.75);
       // light gathered by the ripples, moving over the bottom
       float net=1.-abs(ripple.x+chop.y);sand*=1.+.34*pow(clamp(net,0.,1.),7.)*fine;
       diffuseColor.rgb=mix(diffuseColor.rgb,sand*exp(-vec3(1.05,.6,1.)*depthM),thin*smoothstep(.02,.27,look));
     }
     // The last hand's breadth of water is clear, and its edge creeps up and down the gravel with the ripples.
     // On home banks the gravel runs on under the water: bare and wet where a wave has just drawn back, greenish brown at the knee,
     // then too green to see through.
     float lapped=max(0.,bedM+.010*(ripple.x+chop.x)-.003),slant=clamp(dot(normal,normalize(vViewPosition)),.3,1.),bare=home*(1.-smoothstep(.0,.016,lapped));
     if(home>.01){
       vec3 dn=-normalize(vViewPosition)*mat3(viewMatrix);
       vec2 at=bayXZ+dn.xz/max(.45,-dn.y)*lapped*.7+slope*min(.5,lapped)*.55;
       vec3 floorC=mix(vec3(.12,.10,.07),bottom(at),shoreOn);
       float net=1.-abs(ripple.x+chop.y);floorC*=1.+.4*pow(clamp(net,0.,1.),7.)*smoothstep(.01,.12,lapped);
       vec3 murkC=mix(vec3(.092,.098,.046),diffuseColor.rgb,smoothstep(.2,1.1,bedM));
       vec3 through=exp(-vec3(4.4,3.0,4.9)*lapped/slant);
       diffuseColor.rgb=mix(diffuseColor.rgb,murkC*(1.-through)+floorC*through,home);
     }
     diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.63,.67,.59),vec3(.80,.84,.82),froth),foam*mix(.78,.92,froth));
     diffuseColor.a=mix(diffuseColor.a,1.,foam*.78);
     roughnessFactor=clamp(roughnessFactor+.035*shelf+.38*foam,.14,.62);roughnessFactor=mix(roughnessFactor,.7,bare);normal=normalize(mix(normal,tbn*vec3(0.,0.,1.),bare));
    `)
    .replace('#include <opaque_fragment>',drawGLSL+`
     vec3 viewRay=normalize(vViewPosition);
     float grazing=1.-clamp(dot(normal,viewRay),0.,1.);
     float distanceFade=smoothstep(25.,230.,length(vViewPosition));
     vec3 reflected=reflect(-viewRay,normal)*mat3(viewMatrix);
     reflected.y=max(.025,reflected.y);
     float skyWeight=(.018+.24*pow(grazing,3.)+.125*distanceFade)*(.36+.64*distanceFade);
     vec3 clouds=textureCube(riverSky,reflected).rgb*vec3(.86,1.,.88);
     outgoingLight=mix(outgoingLight,clouds,skyWeight*(1.-foam)*(1.-bare));
     if(!gl_FrontFacing){
       outgoingLight=dimK*mix(vec3(.07,.125,.104),vec3(.38,.49,.39),smoothstep(.58,.9,1.-grazing));
       diffuseColor.a=.97;
     }
     #include <opaque_fragment>`);
 };
 m.customProgramCacheKey=()=>'river-161';
}
