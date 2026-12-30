import {wash} from './wash.js';
import {seaAt,seaUniforms} from './sea.js';
import * as T from 'three';

// Soft bank-distance tint from the existing polygon, not a navigable depth chart.
export function bankMap(points,river){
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

export function surface(m,bank){
 m.normalScale.set(.22,.22);
 m.envMapIntensity=.92;
 m.side=T.DoubleSide;
 m.forceSinglePass=true;
 const sky=m.userData.riverSky={value:null};
 m.metalness=0;
 m.onBeforeCompile=shader=>{
   shader.uniforms.riverSky=sky;seaUniforms(shader);
   shader.uniforms.bankMap={value:bank};
   shader.vertexShader='varying vec2 bayXZ;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n bayXZ=position.xz;');
   shader.fragmentShader=seaAt+wash+'uniform samplerCube riverSky; uniform sampler2D bankMap; varying vec2 bayXZ;\n'+shader.fragmentShader
    .replace('#include <color_fragment>',`#include <color_fragment>
     vec2 uvBank=(bayXZ+vec2(1300.,930.))/vec2(2600.,1800.);
     vec2 bankData=texture2D(bankMap,uvBank).rg;
     float shelf=bankData.r;
     // Away from surveyed geometry estimate depth from bank distance.
     float club=beachMask(bayXZ);
     float depthM=mix(4.6*pow(max(0.,1.-shelf),2.4),max(0.,bayXZ.y+378.16)*.19,club);
     vec3 channel=vec3(.014,.044,.066);
     vec3 suspended=vec3(.076,.105,.084);
     vec3 shallows=vec3(.159,.156,.102);
     vec3 river=mix(shallows,suspended,smoothstep(.02,.74,depthM));
     diffuseColor.rgb=mix(river,channel,1.-exp(-.89*max(0.,depthM-.55)));
    `)
    .replace('#include <normal_fragment_maps>',`
     vec2 flow=vNormalMapUv-bayXZ/26.;
     vec2 ripple=texture2D(normalMap,vNormalMapUv).xy*2.-1.;
     vec2 chop=texture2D(normalMap,mat2(.8,.6,-.6,.8)*bayXZ/9.3-flow.yx*1.36).xy*2.-1.;
     float nearWater=1.-smoothstep(28.,175.,length(vViewPosition));
     vec2 slope=(ripple+chop*.56*nearWater)*normalScale*(1.-.28*shelf);
     // Waves from boats, docks and footsteps lean the surface the light comes back from.
     vec4 sea=seaAt(bayXZ);
     slope-=sea.xy*2.6;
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
     foam=max(foam,.62*smoothstep(.1,.26,length(sea.xy))*smoothstep(.38,.66,breakUp+.15*chop.x));
     // Near the shore you see down to the bottom: wet sand with stones in it, shifted by the slant of the view and bent by the waves,
     // and lost in the green a couple of metres down. Looking along the surface it still mirrors the sky.
     float thin=(1.-club)*exp(-.62*depthM)*(1.-smoothstep(1.5,3.1,depthM));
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
       diffuseColor.rgb=mix(diffuseColor.rgb,sand*exp(-vec3(.62,.3,.42)*depthM),thin*smoothstep(.02,.27,look));
     }
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.63,.67,.59),foam*.78);
     diffuseColor.a=mix(diffuseColor.a,1.,foam*.78);
     roughnessFactor=clamp(roughnessFactor+.035*shelf+.38*foam,.14,.62);
    `)
    .replace('#include <opaque_fragment>',`
     vec3 viewRay=normalize(vViewPosition);
     float grazing=1.-clamp(dot(normal,viewRay),0.,1.);
     float distanceFade=smoothstep(25.,230.,length(vViewPosition));
     vec3 reflected=reflect(-viewRay,normal)*mat3(viewMatrix);
     reflected.y=max(.025,reflected.y);
     float skyWeight=(.018+.24*pow(grazing,3.)+.125*distanceFade)*(.36+.64*distanceFade);
     vec3 clouds=textureCube(riverSky,reflected).rgb;
     outgoingLight=mix(outgoingLight,clouds,skyWeight*(1.-foam));
     if(!gl_FrontFacing){
       outgoingLight=mix(vec3(.07,.125,.104),vec3(.38,.49,.39),smoothstep(.58,.9,1.-grazing));
       diffuseColor.a=.97;
     }
     #include <opaque_fragment>`);
 };
 m.customProgramCacheKey=()=>'river-115';
}
