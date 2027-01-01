// Exterior finishes for the bay's existing MeshStandardMaterials. The harbor
// shader supplies vBw (world position). Use the same metre scale across lots.
import {roadSurface,roadNormal} from '../bay-roads/surface.js';
const families = {
  paint:'paint',
  siding:'wall', white:'wall', barn:'wall', wood:'wood', log:'wood',
  red:'masonry', dkbrick:'masonry', tan:'masonry', cream:'masonry', stone:'masonry',
  shingle:'shingle', roof:'shingle',
  road:'asphalt', lot:'asphalt', asph:'asphalt', path:'asphalt',
  pour:'concrete', drive:'concrete', walk:'concrete', slab:'concrete', curb:'concrete', conc:'concrete', conc2:'concrete', dockc:'concrete',
  grass:'grass', lawn:'grass', bank:'grass', dry:'grass', hedge:'grass'
};
const family = name => families[name] || '';

const finishes = {
  // Pigment ages unevenly. Keep the existing siding, mortar and grain maps
  // aligned with their normals, including mirrored and rotated instances.
  wall: `
    float streak = texture2D(nz,vM*vec2(.85,.12)).g;
    diffuseColor.rgb *= mix(vec3(.89,.88,.85),vec3(1.05,1.06,1.07),streak);
    // rain streaks and dust, and laps whose lower edge has lost its paint
    float run = smoothstep(.52,.80,texture2D(nz,vM*vec2(1.9,.045)+.3).r*.7+texture2D(nz,vM/4.1).g*.3);
    diffuseColor.rgb = mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.72,.70,.64),run*.55);
    float rub = bayNear*smoothstep(.80,.97,bayTop)*smoothstep(.50,.68,texture2D(nz,vM*vec2(.6,2.3)).g);
    diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.42,.40,.36),rub*.45);
    roughnessFactor += .12*(1.-surfaceLight) + .08*(streak-.5) + .10*run;`,
  wood: `
    float grain = texture2D(nz,vM*vec2(.11,1.6)).r;
    diffuseColor.rgb *= mix(vec3(.83,.86,.9),vec3(1.16,1.11,1.04),grain);
    roughnessFactor += .14*(.55-surfaceLight);`,
  masonry: `
    float worn = smoothstep(.32,.72,texture2D(nz,vM/5.7).g);
    diffuseColor.rgb *= mix(vec3(.87,.89,.9),vec3(1.1,1.06,1.02),worn);
    // corners knocked pale, soot and lime in the low places
    float chip = bayNear*smoothstep(.72,.96,bayTop)*smoothstep(.46,.66,texture2D(nz,vM/1.3).g);
    diffuseColor.rgb = mix(diffuseColor.rgb,diffuseColor.rgb*1.35+.035,chip*.6);
    diffuseColor.rgb *= 1.-.22*smoothstep(.55,.78,texture2D(nz,vM*vec2(.9,.07)).r);
    roughnessFactor += .16*(.45-surfaceLight);`,
  shingle: `
    float course = floor(vM.y*6.);
    float batch = textureLod(nz,vec2(vM.x*.12,course*.071),2.).r;
    diffuseColor.rgb *= 1.+(batch-.5)*.36*nearFinish;
    // granules washed off in streaks down the slope
    diffuseColor.rgb *= 1.-.20*smoothstep(.5,.78,texture2D(nz,vM*vec2(.55,.05)+.6).r);
    roughnessFactor += .12*(.45-surfaceLight);`,
  asphalt: `
    vec4 pave = roadSkin(bayW,bayTint()*.74,length(vViewPosition));
    bayWear(bayW,length(vViewPosition),pave); diffuseColor.rgb = pave.rgb; roughnessFactor = pave.a; bayPave = 1.;`,
  // Road paint sits on the stones, kept fresh: only the deepest gaps between them show through.
  paint: `
    vec4 pave = roadSkin(bayW,vec3(.122,.118,.111),length(vViewPosition));
    float bare = dot(pave.rgb,vec3(.333))/.118, use = texture2D(nz,vBw.xz/3.1).g*.6+texture2D(nz,vBw.xz/.41).r*.4;
    float gone = (1.-smoothstep(.10,.36,bare))*.6;
    diffuseColor.rgb = mix(bayTint()*(.80+.16*bare)*(.96+.08*use),pave.rgb,gone);
    roughnessFactor = mix(.66,pave.a,gone); bayTilt *= mix(.55,1.,gone); bayPave = 1.;`,
  concrete: `
    float weather = bayWeather();
    // Keep the fine sand and drop the cloudy blotches: they read as stains.
    diffuseColor.rgb /= mix(vec3(1.),textureLod(map,vMapUv,5.).rgb*tK,.88*mc.z);
    // Fine grooves from the finishing broom fade before they become subpixel.
    float brush = vM.y*45.;
    float comb = sin(6.283185*brush)*(1.-smoothstep(.14,.48,fwidth(brush)));
    diffuseColor.rgb *= 1.+.03*comb;
    // weathered concrete is a middle grey, not cream
    diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb,vec3(.3,.6,.1))),diffuseColor.rgb,.72)*vec3(.845,.85,.86);
    diffuseColor.rgb *= mix(vec3(.975,.97,.96),vec3(1.015,1.017,1.02),weather);
    diffuseColor.rgb *= bayAge(vBw.xz);
    roughnessFactor = .87+.15*(.55-surfaceLight)+.09*(weather-.5);`,
  grass: `
    float weather = bayWeather();
    diffuseColor.rgb *= mix(vec3(.78,.91,1.01),vec3(1.21,1.05,.83),weather);
    { float w2=texture2D(nz,vBw.xz/71.+.4).g*.55+texture2D(nz,vBw.xz/5.3).r*.45; diffuseColor.rgb *= mix(vec3(.84,.90,.86),vec3(1.20,1.10,1.02),smoothstep(.28,.72,w2)); }
    roughnessFactor = .98-.09*surfaceLight;`
};

// Material selection is constant per draw. Share the program across finishes
// so a new facade doesn't require another shader compile on first approach.
const kinds = Object.keys(finishes);
const branches = kinds.map((kind,i) =>
  `if (bayKind == ${i+1}) { ${finishes[kind]} }`).join(' else ');

export function finishSkin(shader, name) {
  shader.uniforms.bayKind={value:kinds.indexOf(family(name))+1};
  shader.fragmentShader=shader.fragmentShader.replace('void main() {',`
    uniform int bayKind;${roadSurface}
    vec3 bayTint() {
      vec3 c=diffuse;
      #if defined(USE_COLOR) || defined(USE_INSTANCING_COLOR)
        c*=vColor.rgb;
      #endif
      return c;
    }
    float bayWeather() {
      return smoothstep(.23,.78,texture2D(nz,vBw.xz/18.+.17).r);
    }
    void main() {`).replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    if (bayKind != 0) {
      float surfaceLight = clamp(dot(sampledDiffuseColor.rgb*tK,vec3(.1063,.3576,.0361)),0.,1.);
      float nearFinish = 1.-smoothstep(18.,70.,length(vViewPosition));
      ${branches}
      roughnessFactor = clamp(roughnessFactor,.36,1.);
    }`).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    if(bayPave>.01)normal=nonPerturbedNormal;${roadNormal}`);
}

// The painted ground already distinguishes lawns, streets, sand and concrete.
// Carry those weights through lighting instead of giving all four a flat gloss.
export const terrainFinish = `
  float paving = (1.-gr)*(1.-as)*(1.-sM)*(1.-smoothstep(.20,.30,sat));
  float bayPatch = smoothstep(.26,.74,.62*a+.38*b);
  q *= mix(vec3(1.),mix(vec3(.78,.91,1.01),vec3(1.21,1.05,.83),bayPatch),gr);
  q *= mix(vec3(1.),mix(vec3(.975,.97,.96),vec3(1.015,1.017,1.02),bayPatch),paving);
  q *= mix(vec3(1.),vec3(.84,.845,.855)*bayAge(w),paving*(1.-harbor*.4));
  float grain = dot(q,vec3(.21,.72,.07));
  float relief = gr*.010 + paving*.0018;
  bayHeight = grain*relief*sF;
  bayRough = mix(bayRough,.95,gr);
  bayRough = mix(bayRough,pave.a,as); bayPave = as;
  bayRough = mix(bayRough,.86+.10*(bayPatch-.5),paving);
`;

// Perturb the lighting normal only. Screen derivatives follow the existing
// mipmapped grain, and the slope clamp protects mask boundaries and horizons.
export const terrainNormal = `
  {
    vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
    vec3 u=cross(dy,normal),v=cross(normal,dx);
    float det=dot(dx,u);
    vec3 grad=(dFdx(bayHeight)*u+dFdy(bayHeight)*v)*sign(det)/max(abs(det),1e-7);
    normal=normalize(normal-grad*min(1.,.18/max(length(grad),.0001)));
  }
`;

// Give different crowns subtle warm and cool tones. Instance positions remain
// fixed as the leaf cards sway, so the colour never flickers in the wind.
export const leafTone = `
  #ifdef USE_INSTANCING
    bayCrown=fract(dot(instanceMatrix[3].xz,vec2(.173,.117)));
  #else
    bayCrown=.5;
  #endif
`;

// Joints for poured slabs (bay-roads/pours.js). vM is metres across and along the slab.
export const pourVertex = s => s.replace('#include <common>','#include <common>\nattribute vec2 cut;varying vec2 vCut;').replace('#include <begin_vertex>','#include <begin_vertex>\n vCut=cut;');
export const pourJoints = s => s.replace('#include <common>','#include <common>\nvarying vec2 vCut;').replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
 {vec2 cu=abs(vCut),f=fwidth(vM);float l=max(bayJoint(vM.x,cu.x,.0045,f.x),bayJoint(vM.y,cu.y,.0045,f.y)),
   h=fract(sin(dot(floor(vM/cu)+floor(vBw.xz/40.),vec2(12.98,78.2)))*43758.5);
  diffuseColor.rgb*=(1.-.42*l)*(1.+.035*(h-.5));
  // where the tires go, only just darker
  if(vCut.y<0.){float t=abs(abs(vM.x-3.)-.8);diffuseColor.rgb*=1.-.035*(1.-smoothstep(.08,.34,t));}}`);
