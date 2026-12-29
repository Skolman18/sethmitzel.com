// Exterior finishes for the bay's existing MeshStandardMaterials. The harbor
// shader supplies vBw (world position). Use the same metre scale across lots.
const families = {
  siding:'wall', white:'wall', barn:'wall', wood:'wood', log:'wood',
  red:'masonry', dkbrick:'masonry', tan:'masonry', cream:'masonry', stone:'masonry',
  shingle:'shingle', roof:'shingle',
  road:'asphalt', lot:'asphalt', asph:'asphalt', path:'asphalt',
  drive:'concrete', walk:'concrete', slab:'concrete', curb:'concrete',
  grass:'grass', lawn:'grass', bank:'grass', dry:'grass', hedge:'grass'
};
const family = name => families[name] || '';

const finishes = {
  // Pigment ages unevenly. Keep the existing siding, mortar and grain maps
  // aligned with their normals, including mirrored and rotated instances.
  wall: `
    float streak = texture2D(nz,vM*vec2(.85,.12)).g;
    diffuseColor.rgb *= mix(vec3(.89,.88,.85),vec3(1.05,1.06,1.07),streak);
    roughnessFactor += .12*(1.-surfaceLight) + .08*(streak-.5);`,
  wood: `
    float grain = texture2D(nz,vM*vec2(.11,1.6)).r;
    diffuseColor.rgb *= mix(vec3(.83,.86,.9),vec3(1.16,1.11,1.04),grain);
    roughnessFactor += .14*(.55-surfaceLight);`,
  masonry: `
    float worn = smoothstep(.32,.72,texture2D(nz,vM/5.7).g);
    diffuseColor.rgb *= mix(vec3(.87,.89,.9),vec3(1.1,1.06,1.02),worn);
    roughnessFactor += .16*(.45-surfaceLight);`,
  shingle: `
    float course = floor(vM.y*6.);
    float batch = textureLod(nz,vec2(vM.x*.12,course*.071),2.).r;
    diffuseColor.rgb *= 1.+(batch-.5)*.36*nearFinish;
    roughnessFactor += .12*(.45-surfaceLight);`,
  asphalt: `
    float weather = bayWeather();
    float aggregate = clamp((surfaceLight-.5)*2.,-.6,.6);
    diffuseColor.rgb *= vec3(.94,.96,.99)*(1.+.30*aggregate*nearFinish+.12*(weather-.5));
    roughnessFactor = clamp(.84-.16*aggregate+.10*(weather-.5),.68,.99);`,
  concrete: `
    float weather = bayWeather();
    // Fine grooves from the finishing broom fade before they become subpixel.
    float brush = vM.y*45.;
    float comb = sin(6.283185*brush)*(1.-smoothstep(.14,.48,fwidth(brush)));
    diffuseColor.rgb *= 1.+.035*comb+.16*(surfaceLight-.5);
    diffuseColor.rgb *= mix(vec3(.90,.88,.85),vec3(1.05,1.06,1.07),weather);
    roughnessFactor = .87+.15*(.55-surfaceLight)+.09*(weather-.5);`,
  grass: `
    float weather = bayWeather();
    diffuseColor.rgb *= mix(vec3(.78,.91,1.01),vec3(1.21,1.05,.83),weather);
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
    uniform int bayKind;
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
    }`);
}

// The painted ground already distinguishes lawns, streets, sand and concrete.
// Carry those weights through lighting instead of giving all four a flat gloss.
export const terrainFinish = `
  float paving = (1.-gr)*(1.-as)*(1.-sM)*(1.-smoothstep(.20,.30,sat));
  float bayPatch = smoothstep(.26,.74,.62*a+.38*b);
  q *= mix(vec3(1.),mix(vec3(.78,.91,1.01),vec3(1.21,1.05,.83),bayPatch),gr);
  q *= mix(vec3(1.),vec3(.94,.96,.99)*(.94+.12*bayPatch),as);
  q *= mix(vec3(1.),mix(vec3(.90,.88,.85),vec3(1.05,1.06,1.07),bayPatch),paving);
  float grain = dot(q,vec3(.21,.72,.07));
  float relief = gr*.010 + as*.0035 + paving*.0018;
  bayHeight = grain*relief*sF;
  bayRough = mix(bayRough,.95,gr);
  bayRough = mix(bayRough,clamp(.86+.10*(a-.5)-.4*(grain-.14),.71,.98),as);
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
