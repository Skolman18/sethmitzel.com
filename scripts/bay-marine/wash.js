// Distance in metres along the existing club beach. Shared by the water
// and sand so the wet margin follows the same scallops as the wavelets.
export const wash = `
float beachReach(float x){
  float p=x-420.;
  return .42 + .15*sin(1.24*p+.65*sin(.78*p)) + .095*sin(3.73*p)
             + .048*sin(9.21*p+sin(2.7*p)) + .016*sin(23.4*p);
}
float beachMask(vec2 p){
  return (1.-smoothstep(23.,31.,abs(p.x-420.)))
        *(1.-smoothstep(5.,10.,abs(p.y+378.16)));
}`;

// Both near-photo layers at y=-.05 used to cut through the submerged
// slope. Hide just their pixels below the pilot. The far layer stays intact.
export function exposeBed(photo){
  for(const plane of photo.children){
    if(plane.position.y<-.1)continue;
    const m=plane.material;
    m.customProgramCacheKey=()=> 'club-photo-cutout';
    m.onBeforeCompile=s=>{
      s.vertexShader='varying vec2 photoXZ;\n'+s.vertexShader.replace(
        '#include <begin_vertex>',`#include <begin_vertex>
        photoXZ=(modelMatrix*vec4(transformed,1.)).xz;`);
      s.fragmentShader='varying vec2 photoXZ;\n'+s.fragmentShader.replace(
        '#include <map_fragment>',`
        if(abs(photoXZ.x-420.)<31. && photoXZ.y > -378.35 && photoXZ.y < -373.) discard;
        #include <map_fragment>`);
    };
  }
}
