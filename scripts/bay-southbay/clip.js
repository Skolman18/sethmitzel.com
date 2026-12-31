// Where the ground is ours, Google's photo is left out altogether. Pressing it down is not enough: until its fine pieces arrive, one
// big piece can span the basin from rim to rim like a lid.
import * as T from 'three';
import {drawn as lake} from './ground.js';
import {drawn as nw} from '../bay-northwest/ground.js';
import {drawn as north,corner} from '../bay-north/ground.js';
const X0=-404,Z0=-3496,S=4,W=464,H=669;
// 1 inside our ground and a step or two away from its edge
export const maskOf=()=>{const a=new Uint8Array(W*H),o=new Uint8Array(W*H);for(let j=0;j<H;j++)for(let i=0;i<W;i++){const x=X0+i*S,z=Z0+j*S;a[j*W+i]=lake(x,z)||nw(x,z)||north(x,z)||corner(x,z)?1:0}
 for(let j=2;j<H-2;j++)for(let i=2;i<W-2;i++){let k=1;for(let b=-2;b<=2&&k;b++)for(let c=-2;c<=2;c++)if(!a[(j+b)*W+i+c]){k=0;break}o[j*W+i]=k*255}return o};
export const clip={value:1};let tex=null;
export function cut(s){if(!tex){tex=new T.DataTexture(maskOf(),W,H,T.RedFormat);tex.magFilter=tex.minFilter=T.LinearFilter;tex.unpackAlignment=1;tex.needsUpdate=true}
 s.uniforms.cutM={value:tex};s.uniforms.cutOn=clip;s.vertexShader='varying vec2 vCut;\n'+s.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>\n vCut=((modelMatrix*vec4(transformed,1.)).xz-vec2(${X0}.,${Z0}.))/vec2(${W*S}.,${H*S}.)+vec2(${.5/W},${.5/H});`);
 s.fragmentShader='varying vec2 vCut;uniform sampler2D cutM;uniform float cutOn;\n'+s.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\n if(cutOn>.5&&vCut.x>0.&&vCut.y>0.&&vCut.x<1.&&vCut.y<1.&&texture2D(cutM,vCut).r>.5)discard;')}
