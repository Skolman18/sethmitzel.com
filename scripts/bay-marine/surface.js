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
   shader.fragmentShader='uniform sampler2D bankMap; varying vec2 bayXZ;\n'+shader.fragmentShader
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
     roughnessFactor=clamp(roughnessFactor+.055*(1.-nearWater)+.035*shelf,.14,.43);
    `);
 };
 m.customProgramCacheKey=()=>'bay-wave-104';
}
