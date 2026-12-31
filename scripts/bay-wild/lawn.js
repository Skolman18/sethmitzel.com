// Grass without a pattern. One picture of grass 3 m wide, laid side by side, shows as rows of squares from a height. Here two sizes of it, turned
// against each other, take turns in soft patches; the fine detail fades to its own average with distance, and the light and dark drifts use sizes that never line up.
import * as T from 'three';
export const noSquares=s=>{const put=(a,b)=>{if(!s.fragmentShader.includes(a))throw new Error('grass '+a);s.fragmentShader=s.fragmentShader.replace(a,b)};
 put('{vec3 k=sampledDiffuseColor.rgb*tK;',`float farG=smoothstep(.005,.030,max(length(dFdx(vMapUv)),length(dFdy(vMapUv))));
 {vec2 gu=mat2(.8,.6,-.6,.8)*vMapUv;float turn=smoothstep(.40,.60,.6*texture2D(nz,vM/23.7).r+.4*texture2D(nz,gu/3.1+.4).g);vec3 k=mix(sampledDiffuseColor.rgb,texture2D(map,gu*.41+.27).rgb,turn)*tK;k=mix(k,vec3(1.),farG*.94);`);
 put('float a=texture2D(nz,vM/47.).r,b=texture2D(nz,vM/9.+.31).g;',`vec2 gv=mat2(.8,.6,-.6,.8)*vM,gw=mat2(.28,.96,-.96,.28)*vM;
  float a=.40*texture2D(nz,vM/61.3).r+.34*texture2D(nz,gv/149.+.2).r+.26*texture2D(nz,gw/383.+.6).g,wide=smoothstep(.15,.9,length(fwidth(vM)));a=mix(a,.30*texture2D(nz,gv/197.+.2).r+.36*texture2D(nz,gw/523.+.6).g+.34*texture2D(nz,vM/1361.+.1).r,wide*.9);a=mix(a,.6*a+.2,wide);float b=mix(.5*texture2D(nz,vM/9.1+.31).g+.5*texture2D(nz,gv/14.7).g,.5,farG);`);
 s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_maps>',T.ShaderChunk.normal_fragment_maps.replace('mapN.xy *= normalScale;','mapN.xy *= normalScale*(1.-.97*farG);'))};
