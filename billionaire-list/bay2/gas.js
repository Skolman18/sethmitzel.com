// Surface detail only. All coordinates are in the existing On the Run room.
window.detailGasStation = (T, root, room) => {
  if (room.id !== "gas" || !room.racks?.length) return;
  const width = room.W - .2, depth = 17.8;
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 656;
  const c = canvas.getContext("2d");
  c.translate(512, 328);
  c.scale(1024 / width, 656 / depth);
  // A single baked mask, including the penumbra under each shelf.
  function shade(x, z, w, d) {
    for (let i = 1; i <= 12; i++) {
      const r = .0028 * i * i;
      c.fillStyle = "rgba(0,0,0,.054)";
      c.beginPath();
      c.roundRect(x-w/2-r, z-d/2-r, w+2*r, d+2*r, r);
      c.fill();
    }
  }
  for (const [x,z,len,side,level] of room.racks)
    if (side === 1 && level === 0) shade(x,z,.66,len);
  shade(9.4,1.2,.75,7.4);
  for (const z of [-2.8,5.2]) shade(11.4,z,3.6,.75);
  shade(-12.95,3.2,.8,7.4);
  const mask = new T.CanvasTexture(canvas);
  const uniforms = {
    mask: {value:mask}, panorama: {value:mask}, strength: {value:0},
    lampHeight: {value:room.H-1.005}
  };
  const finish = new T.ShaderMaterial({
    uniforms, transparent:true, depthWrite:false,
    polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:-1,
    vertexShader:`
      varying vec2 st;
      varying vec3 pos, eye;
      void main(){
        st=uv;
        pos=position;
        eye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 st;
      varying vec3 pos, eye;
      uniform sampler2D mask, panorama;
      uniform float strength, lampHeight;
      void main(){
        float ao=texture2D(mask,st).a;
        vec3 ray=reflect(normalize(pos-eye),vec3(0.,1.,0.));
        vec2 p=pos.xz+ray.xz*lampHeight/max(.01,ray.y);
        // Project the existing seven columns of four pendant lamps.
        float dx=p.x-clamp(floor(p.x/4.+.5),-3.,3.)*4.;
        float dz=min(min(abs(p.y+6.),abs(p.y+1.)),min(abs(p.y-4.),abs(p.y-7.4)));
        float d=length(vec2(dx,dz));
        float glow=.19*exp(-9.*d*d)+.05*exp(-.72*d*d);
        vec3 light=vec3(1.,.95,.85)*glow;
        if(strength>0.){
          vec2 uvP=vec2(.5+atan(ray.x,-ray.z+0.000001)/6.2831853,.5+asin(clamp(ray.y,0.,1.))/3.14159265);
          float k=strength*(1.-.65*ray.y);
          light+=texture2D(panorama,uvP,1.5).rgb*k;
          glow+=k;
        }
        float alpha=ao+(1.-ao)*glow;
        gl_FragColor=vec4((light*(1.-ao)+vec3(.018,.014,.012)*ao)/max(alpha,.001),alpha);
        #include <colorspace_fragment>
      }`
  });
  const floor = new T.Mesh(new T.PlaneGeometry(width,depth).rotateX(-Math.PI/2),finish);
  floor.name = "On the Run • polished tile";
  floor.position.y = .012;
  floor.raycast = () => {};
  root.add(floor);

  // Mundus Fast, seed 7. Only the reflection map is served. Start loading
  // when the gas room first renders, leaving the procedural finish on failure.
  floor.onBeforeRender = () => {
    floor.onBeforeRender = () => {};
    loadAisleLighting();
    new T.TextureLoader().load("/billionaire-list/bay2/gas-light.webp", map => {
      map.colorSpace = T.SRGBColorSpace;
      map.wrapS = T.RepeatWrapping;
      uniforms.panorama.value = map;
      uniforms.strength.value = .19;
    }, undefined, () => {});
  };

  // The second Mundus Fast panorama (seed 21) is used only for light.
  // Preserve the stock meshes, price tags, door hinges and existing room shaders.
  function loadAisleLighting() {
    new T.TextureLoader().load("/billionaire-list/bay2/gas-aisle.webp", map => {
      map.colorSpace = T.SRGBColorSpace;
      map.wrapS = T.RepeatWrapping;
      const variants = new WeakMap();
      function finishFor(source, kind) {
        if (!source.isMeshStandardMaterial || !source.userData.room) return source;
        let versions = variants.get(source);
        if (!versions) variants.set(source, versions = new Map());
        if (versions.has(kind)) return versions.get(kind);
        const material = source.clone();
        const key = source.customProgramCacheKey();
        material.customProgramCacheKey = () => key + "/gas3/" + kind;
        material.onBeforeCompile = function(shader, renderer) {
          source.onBeforeCompile.call(this, shader, renderer);
          shader.uniforms.aisleLight = {value:map};
          shader.vertexShader = "varying vec3 gasPoint;\n" + shader.vertexShader.replace(
            "#include <project_vertex>", `
            gasPoint = transformed;
            #ifdef USE_INSTANCING
              gasPoint = (instanceMatrix * vec4(transformed,1.)).xyz;
            #endif
            #include <project_vertex>`);
          shader.fragmentShader = `uniform sampler2D aisleLight;
            varying vec3 gasPoint;
            #define GAS_${kind}
          ` + shader.fragmentShader.replace("#include <opaque_fragment>", `
            vec3 N = inverseTransformDirection(normal,viewMatrix);
            vec3 eyeDir = inverseTransformDirection(normalize(vViewPosition),viewMatrix);
            vec3 bounce = reflect(-eyeDir,N);
            #ifdef RL
              bounce = vRT*bounce;
            #endif
            float edge = pow(1.-clamp(dot(eyeDir,N),0.,1.),3.);
            vec2 sphere = vec2(.5+atan(bounce.x,-bounce.z+.00001)/6.2831853,
                               .5+asin(clamp(bounce.y,-1.,1.))/3.14159265);
            #ifdef GAS_GLASS
              vec3 roomLight = texture2D(aisleLight,sphere,.6).rgb;
              outgoingLight = roomLight*.84 + vec3(.021,.036,.048);
              diffuseColor.a = .135+.27*edge;
            #elif defined(GAS_STOCK)
              // Slight foil highlights and cooler case lighting, without tinting labels.
              bool chilled = gasPoint.z < -7.62;
              vec3 fill = chilled ? vec3(.28,.36,.43) : vec3(.21,.19,.16);
              vec3 sheen = texture2D(aisleLight,sphere,1.35).rgb;
              outgoingLight += diffuseColor.rgb * fill + sheen*(.044+.105*edge);
              if (chilled) {
                float row = fract((gasPoint.y-.206)/.303);
                float side = abs(fract(gasPoint.x+.5)-.5);
                outgoingLight *= .74+.26*smoothstep(0.,.14,row);
                outgoingLight += vec3(.07,.102,.13)*smoothstep(.27,.46,side)*diffuseColor.rgb;
              }
            #elif defined(GAS_METAL)
              vec3 sheen = texture2D(aisleLight,sphere,2.5).rgb;
              outgoingLight += sheen*(.042+.075*edge);
            #else
              // Shallow perforations on the six existing gondola back panels.
              vec3 p = gasPoint;
              vec3 tint = texture2D(aisleLight,sphere,3.).rgb;
              outgoingLight += diffuseColor.rgb*(.075+.12*tint);
              #ifdef USE_COLOR
                // Subtle quartz grain and polished highlights on the existing counters.
                bool counter = (abs(p.y-1.03)<.002 && p.x>8.89 && p.z> -3.3 && p.z<5.7)
                  || (abs(p.y-.97)<.002 && p.x< -12.4 && p.z>-.64 && p.z<7.04);
                if (counter && diffuseColor.r>.5) {
                  vec2 chip = floor(p.xz*185.);
                  vec3 seed = fract(chip.xyx*vec3(.1031,.103,.0973));
                  seed += dot(seed,seed.yzx+33.33);
                  float grain = fract((seed.x+seed.y)*seed.z);
                  float amount = 1.-smoothstep(.006,.021,length(fwidth(p.xz)));
                  outgoingLight *= 1.-amount*(.045*grain+.18*step(.94,grain));
                  outgoingLight += tint*(.045+.12*edge);
                }
                float rear = abs(mod(p.x+6.1,3.)-1.5);
                bool rack = (abs(p.z+3.2)<2.6 && abs(p.x+.1)<4.9 && rear<.36)
                  || (abs(p.z-3.4)<1.5 && abs(p.x-4.6)<.36)
                  || (abs(p.z-3.2)<1.5 && abs(p.x+3.4)<.36);
                if (rack && p.y>.13 && p.y<1.59) {
                  float h = mod(p.y-.2+.05,.36)-.05;
                  if (diffuseColor.r<.055) {
                    vec2 grid = p.zy*25.;
                    float fade = 1.-smoothstep(.32,.9,length(fwidth(grid)));
                    float hole = 1.-smoothstep(.07,.14,length(fract(grid)-.5));
                    outgoingLight += (.021+.026*tint)*(1.-.86*hole*fade);
                    outgoingLight *= .58+.42*smoothstep(.0,.09,abs(h));
                  } else if (h<.002) {
                    outgoingLight *= .74+.3*smoothstep(-.036,-.012,h);
                    outgoingLight += .18*tint*(1.-smoothstep(.001,.005,abs(h+.008)));
                  }
                }
              #endif
            #endif
            #include <opaque_fragment>`);
        };
        versions.set(kind, material);
        return material;
      }
      function light(mesh) {
        if (!mesh.isMesh || mesh.isSkinnedMesh) return;
        const door = mesh.parent?.userData.move && mesh.parent.position.z === -7.61;
        const kind = door ? (mesh.material.transparent ? "GLASS" : "METAL")
          : mesh.isInstancedMesh && mesh.userData.keep ? "STOCK"
          : mesh.parent === root && !mesh.isInstancedMesh ? "ROOM" : null;
        if (!kind) return;
        mesh.material = Array.isArray(mesh.material)
          ? mesh.material.map(m => finishFor(m,kind)) : finishFor(mesh.material,kind);
      }
      root.traverse(light);
      // The shop loads merchandise asynchronously and registers its room lighting
      // immediately after add(). Wait for that registration before decorating it.
      root.addEventListener("childadded", ({child}) => {
        if (child.isInstancedMesh && child.userData.keep)
          queueMicrotask(() => { if (child.parent === root) light(child); });
      });
    }, undefined, () => {});
  }
};
