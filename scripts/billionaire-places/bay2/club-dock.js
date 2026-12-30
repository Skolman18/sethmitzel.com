// Weathered composite, limited to the two existing club piers. Retain
// the original deck UVs, screw heads, seams and bump map.
export function weatherDeck(m){
  m.customProgramCacheKey=()=> 'club-deck-weather-1';
  m.onBeforeCompile=s=>{
    s.vertexShader='varying vec2 deckXZ;\n'+s.vertexShader.replace(
      '#include <project_vertex>',`
      vec4 deckPos=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        deckPos=instanceMatrix*deckPos;
      #endif
      deckXZ=(modelMatrix*deckPos).xz;
      #include <project_vertex>`);
    s.fragmentShader='varying vec2 deckXZ;\n'+s.fragmentShader
      .replace('#include <map_fragment>',`
        #include <map_fragment>
        float span=min(abs(deckXZ.x-318.),abs(deckXZ.x-356.));
        float wear=0.;
        if(span<10.3 && deckXZ.y > -381.1 && deckXZ.y < -280.8){
          float board=floor(vMapUv.y*8.);
          float segment=floor((deckXZ.y+381.)/7.142857);
          float id=fract(sin(board*13.51+segment*5.2)*435.241);
          float t=vMapUv.x+id*8.;
          float f=fract(vMapUv.y*8.);
          float groove=1.-smoothstep(.014,.09,min(f,1.-f));
          float fibers=sin(104.*f+sin(t*15.+sin(t*3.))*1.9+id*16.);
          float foot=(1.-smoothstep(.12,.86,span))*.12;
          float grain=1.-smoothstep(3.,12.,length(vViewPosition));
          wear=clamp(.24+.43*id+foot-.22*groove,0.,1.);
          vec3 boardTint=mix(vec3(.59,.52,.46),vec3(.91,.94,.99),wear);
          diffuseColor.rgb*=boardTint*(1.+grain*(.053*fibers-.25*groove));
        }`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor-=.16*wear;`);
  };
}

// The thin galvanized splice plates sit flush at the edges of the deck.
// Merge with the existing high-detail batch so distant docks stay cheap.
export function splicePlates(D,put,w){
  for(const side of [-1,1])for(const z of [-3.38,3.38]){
    const x=side*(w/2-.087);
    put('dkgalv',D.at(D.B(.105,.007,.185),x,.004,z));
    for(const dz of [-.056,.056]){
      put('dkblack',D.at(D.B(.029,.003,.029),x,.009,z+dz));
      put('dkalu',D.at(D.B(.018,.008,.018),x,.014,z+dz));
    }
  }
}

// Recessed marine receptacles, rain shields and hose valves on both sides
// of the existing service pedestal. Local offsets are in metres.
export function servicePanel(D,put,x,z){
  const box=(name,w,h,d,dx,y,dz)=>put(name,D.at(D.B(w,h,d),x+dx,y,z+dz));
  for(const side of [-1,1]){
    box('dkgalv',.021,.194,.156,.133*side,.62,0);
    box('dkblack',.012,.141,.116,.147*side,.614,0);
    box('dkcap',.064,.016,.173,.153*side,.717,0);
    box('dkgalv',.019,.052,.096,.161*side,.63,0);
    box('dkblack',.015,.012,.061,.174*side,.636,0);
    box('dkblack',.026,.032,.044,.17*side,.549,0);
    box('dkalu',.041,.072,.04,.18*side,.282,0);
    box('dkblack',.018,.037,.019,.18*side,.335,0);
    box('dkgalv',.033,.012,.09,.18*side,.358,0);
  }
  for(const side of [-1,1]){
    box('dkgalv',.215,.026,.016,0,.845,.106*side);
    box('dkblack',.133,.086,.011,0,.661,.107*side);
    for(const y of [.641,.662,.683])box('dkgalv',.116,.008,.018,0,y,.115*side);
  }
}
