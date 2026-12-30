import {wash} from './wash.js';
import * as T from 'three';

// Soft bank-distance tint from the existing polygon, not a navigable depth chart.
export function bankMap(points){
 const canvas=document.createElement('canvas');
 canvas.width=1024;canvas.height=768;
 const ctx=canvas.getContext('2d');
 ctx.fillStyle='black';ctx.fillRect(0,0,1024,768);
 ctx.scale(1024/2600,768/1800);ctx.translate(1300,930);
 ctx.beginPath();
 for(const p of points)ctx.lineTo(p.x,p.y);
 ctx.closePath();ctx.lineJoin='round';
 for(const width of [44,32,22,14,8,4]){
   ctx.lineWidth=width;ctx.strokeStyle='rgba(255,255,255,.24)';ctx.stroke();
 }
 const map=new T.CanvasTexture(canvas);
 map.flipY=false;
 return map;
}

export function surface(m,bank){
 m.normalScale.set(.22,.22);
 m.envMapIntensity=1.05;
 m.metalness=0;
 m.onBeforeCompile=shader=>{
   shader.uniforms.bankMap={value:bank};
   shader.vertexShader='varying vec2 bayXZ;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n bayXZ=position.xz;');
   shader.fragmentShader=wash+'uniform sampler2D bankMap; varying vec2 bayXZ;\n'+shader.fragmentShader
    .replace('#include <color_fragment>',`#include <color_fragment>
     vec2 uvBank=(bayXZ+vec2(1300.,930.))/vec2(2600.,1800.);
     float shelf=texture2D(bankMap,uvBank).r;
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.111,.175,.145),shelf*.73);
    `)
    .replace('#include <normal_fragment_maps>',`
     vec2 flow=vNormalMapUv-bayXZ/26.;
     vec2 ripple=texture2D(normalMap,vNormalMapUv).xy*2.-1.;
     vec2 chop=texture2D(normalMap,mat2(.8,.6,-.6,.8)*bayXZ/9.3-flow.yx*1.36).xy*2.-1.;
     float nearWater=1.-smoothstep(28.,175.,length(vViewPosition));
     vec2 slope=(ripple+chop*.56*nearWater)*normalScale*(1.-.28*shelf);
     normal=normalize(tbn*vec3(slope,1.));
     // Club beach only. The layout polygon edge is inland of the visible
     // waterline. Use the sloped mesh rings here instead of the coarse bank map.
     float club=beachMask(bayXZ);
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
       float absorb=1.-exp(-depth*2.3/max(.45,facing));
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
       vec3 silt=vec3(.092,.149,.117)+lip*(.035+.02*ripple.x);
       diffuseColor.rgb=mix(diffuseColor.rgb,silt,club*(1.-absorb));
     }
     roughnessFactor=clamp(roughnessFactor+.055*(1.-nearWater)+.035*shelf,.14,.43);
    `);
 };
 m.customProgramCacheKey=()=>'bay-wave-club-2';
}
