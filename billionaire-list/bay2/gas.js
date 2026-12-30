// On the Run only. Preserve room coordinates, product instances and collision data.
window.detailGasStation = (T, root, room) => {
  if (room.id !== "gas" || !room.racks?.length) return;
  detailFixtures(T, root, room.racks);
  if (room.x===1113 && room.z===-750) stationExterior(T,root.parent,root.position.y-.1);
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
  shade(-8.65,2.78,1.54,3.5);
  shade(9.4,1.2,.75,7.4);
  for (const z of [-2.8,5.2]) shade(11.4,z,3.6,.75);
  shade(-12.95,3.2,.8,7.4);
  const mask = new T.CanvasTexture(canvas);
  const uniforms = {
    mask: {value:mask}, panorama: {value:mask}, strength: {value:0},
    lampHeight: {value:room.H-1.005},
    tileGrid: {value:new T.Vector2(room.W/1.2,18/.6)}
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
      uniform vec2 tileGrid;
      void main(){
        float ao=texture2D(mask,st).a;
        vec3 ray=reflect(normalize(pos-eye),vec3(0.,1.,0.));
        vec2 p=pos.xz+ray.xz*lampHeight/max(.01,ray.y);
        // Project the existing seven columns of four pendant lamps.
        float dx=p.x-clamp(floor(p.x/4.+.5),-3.,3.)*4.;
        float dz=min(min(abs(p.y+6.),abs(p.y+1.)),min(abs(p.y-4.),abs(p.y-7.4)));
        float d=length(vec2(dx,dz));
        float glow=.32*exp(-10.*d*d)+.074*exp(-.72*d*d);
        vec3 light=vec3(1.,.95,.85)*glow;
        if(strength>0.){
          vec2 uvP=vec2(.5+atan(ray.x,-ray.z+0.000001)/6.2831853,.5+asin(clamp(ray.y,0.,1.))/3.14159265);
          float k=strength*(1.-.65*ray.y);
          light+=texture2D(panorama,uvP,1.5).rgb*k;
          glow+=k;
        }
        // Match the half-offset tile pattern used by the underlying room floor.
        // Grout is matte. Keep shelf contact shadows independent of the polish.
        vec2 tile=st*tileGrid;
        vec2 span=max(fwidth(tile),vec2(.0001));
        tile.x-=.5*mod(floor(tile.y),2.);
        vec2 joint=.5-abs(fract(tile)-.5);
        vec2 polish=smoothstep(vec2(0.),vec2(.006,.012)+span*.5,joint);
        float gloss=1.-.74*(1.-min(polish.x,polish.y))*
          (1.-smoothstep(.055,.23,max(span.x,span.y)));
        ao+=.19*(1.-gloss)*(1.-ao);
        // Spill from the glass cases falls off into the cross aisle.
        float cool=exp(-1.85*abs(pos.z+7.57))*(1.-smoothstep(8.35,8.67,abs(pos.x+1.)));
        light+=vec3(.06,.085,.105)*cool;
        glow+=.078*cool;
        vec2 tileId=floor(tile);
        gloss*=.91+.09*fract(dot(tileId,vec2(.75488,.56984)));
        light*=gloss;
        glow*=gloss;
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
      function finishFor(source, kind, form) {
        if (!source.isMeshStandardMaterial || !source.userData.room) return source;
        let versions = variants.get(source);
        if (!versions) variants.set(source, versions = new Map());
        const variant = kind + "/" + form;
        if (versions.has(variant)) return versions.get(variant);
        const material = source.clone();
        const key = source.customProgramCacheKey();
        material.customProgramCacheKey = () => key + "/gas4/" + kind;
        material.onBeforeCompile = function(shader, renderer) {
          source.onBeforeCompile.call(this, shader, renderer);
          shader.uniforms.aisleLight = {value:map};
          // A scalar per material keeps the same stock shader and label UVs.
          shader.uniforms.gasFinish = {value:form};
          shader.vertexShader = "varying vec3 gasPoint;\n" + shader.vertexShader.replace(
            "#include <project_vertex>", `
            gasPoint = transformed;
            #ifdef USE_INSTANCING
              gasPoint = (instanceMatrix * vec4(transformed,1.)).xyz;
            #endif
            #include <project_vertex>`);
          shader.fragmentShader = `uniform sampler2D aisleLight; uniform float gasFinish;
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
              // Glass coordinates are relative to the pane, so the cold rim
              // stays on the moving door. Preserve visibility through its center.
              vec2 seal = vec2(.46,1.11)-abs(gasPoint.xy);
              float rim = 1.-smoothstep(.0,.065,min(seal.x,seal.y));
              float frost = rim*(1.-smoothstep(2.,7.,length(vViewPosition)));
              // Condensate follows the cold perimeter. Fade below one pixel.
              vec2 bead=gasPoint.xy*vec2(190.,142.);
              vec2 cell=floor(bead);
              float grain=fract(dot(cell,vec2(.75488,.56984)));
              vec2 q=fract(bead)-.5+vec2(grain-.5,fract(grain*19.)-.5)*.45;
              float drop=(1.-smoothstep(.085,.22,length(q)))*step(.59,grain);
              frost*=.72+drop*2.1*(1.-smoothstep(.3,1.,length(fwidth(bead))));
              outgoingLight += vec3(.032,.048,.055)*frost;
              diffuseColor.a = .115+.29*edge+.07*frost;
            #elif defined(GAS_STOCK)
              // Slight foil highlights and cooler case lighting, without tinting labels.
              bool chilled = gasPoint.z < -7.62;
              vec3 fill = chilled ? vec3(.28,.36,.43) : vec3(.21,.19,.16);
              vec3 sheen = texture2D(aisleLight,sphere,1.35).rgb;
              // Foil catches thin creases, while curved bottles reflect a wider strip.
              float foil = max(0.,-gasFinish);
              float bottle = max(0.,gasFinish);
              float glint = foil*edge*edge*.12 + bottle*.065*smoothstep(.12,.76,edge);
              // Darken contact under each row and the upper recess beneath the next shelf.
              if(!chilled && gasPoint.y>.19 && gasPoint.y<1.62){
                float lift=mod(gasPoint.y-.204,.36);
                float visibility=.74+.26*smoothstep(0.,.047,lift);
                visibility*=1.-.19*smoothstep(.242,.345,lift);
                outgoingLight*=visibility;
                fill*=visibility;
              }
              outgoingLight += diffuseColor.rgb * fill + sheen*(.044+.105*edge+glint);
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
        versions.set(variant, material);
        return material;
      }
      function light(mesh) {
        if (!mesh.isMesh || mesh.isSkinnedMesh || mesh.userData.stationTrim) return;
        const shape = mesh.geometry.userData.sculpted;
        const form = shape==="foil" ? -1 : shape==="drink" ? 1 : 0;
        const door = mesh.parent?.userData.move && mesh.parent.position.z === -7.61;
        const kind = door ? (mesh.material.transparent ? "GLASS" : "METAL")
          : mesh.isInstancedMesh && mesh.userData.keep ? "STOCK"
          : mesh.parent === root && !mesh.isInstancedMesh ? "ROOM" : null;
        if (!kind) return;
        mesh.material = Array.isArray(mesh.material)
          ? mesh.material.map(m => finishFor(m,kind,form)) : finishFor(mesh.material,kind,form);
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

// Instance colors already identify the hardware finishes. Keep the shelf and
// pump batches intact, including the room-light hook installed after assembly.
function stationTrim(mesh) {
  mesh.userData.stationTrim = true;
  const mat = mesh.material;
  mat.customProgramCacheKey = () => "station-trim-1";
  mat.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <metalnessmap_fragment>", `
      #include <metalnessmap_fragment>
      #ifdef USE_COLOR
        // Neutral silver trim, dark enamel and rubber get distinct reflections.
        float bright = min(vColor.r,min(vColor.g,vColor.b));
        float silver = smoothstep(.12,.32,bright);
        float rubber = 1.-smoothstep(.008,.017,bright);
        metalnessFactor = mix(.09,.76,silver)*(1.-rubber);
        roughnessFactor = mix(mix(.48,.31,silver),.87,rubber);
      #endif`);
  };
}

// Static details share one draw. Leave all six gondolas and the refrigerated
// cases at their original anchors. The price tags sit proud of the rails.
function detailFixtures(T, root, racks) {
  const parts = [];
  function box(x,y,z,w,h,d,color) { parts.push([x,y,z,w,h,d,color]); }
  const steel = 0x9aa5af, lip = 0xc5cdd1, dark = 0x25313c;
  for (const [x,z,length,side,level,y,depth] of racks) {
    const edge = x+side*depth;
    for (const dy of [-.041,.006])
      box(edge,y+dy,z,.005,.006,length,dy<0?dark:lip);
    const sections = Math.round(length/1.04);
    for (let i=0;i<=sections;i++) {
      const along = z+(length-.04)*(i/sections-.5);
      if (level===0) {
        box(x+side*.049,.87,along,.022,1.45,.032,dark);
        box(x+side*.063,.87,along,.006,1.45,.014,steel);
        box(x+side*.18,.096,along,.31,.155,.038,dark);
      }
      box(x+side*(depth+.06)/2,y-.046,along,depth-.06,.025,.014,steel);
    }
    if (level===0) {
      box(x+side*.314,.09,z,.026,.145,length,dark);
      box(x+side*.329,.046,z,.006,.013,length,steel);
      box(x+side*.052,1.586,z,.026,.018,length,steel);
    }
  }
  for(let x=-9;x<=7;x++) {
    box(x,.086,-7.606,.955,.139,.008,dark);
    for(let k=-5;k<=5;k++) box(x+k*.08,.079,-7.592,.007,.12,.013,steel);
    for(const side of [-1,1]) {
      box(x+side*.464,1.27,-7.714,.012,2.19,.054,steel);
      box(x+side*.447,1.27,-7.714,.007,2.19,.025,lip);
    }
    for(let k=0;k<7;k++) {
      const y=.193+.303*k;
      box(x,y+.009,-7.687,.94,.006,.009,lip);
      box(x,y-.034,-7.687,.94,.004,.009,steel);
      for(const dx of [-.305,0,.305])
        box(x+dx,y+.038,-8.02,.004,.045,.59,steel);
    }
  }
  const batch = new T.InstancedMesh(new T.BoxGeometry(),
    new T.MeshStandardMaterial({roughness:.36,metalness:.38}),parts.length);
  const matrix = new T.Matrix4(), color = new T.Color();
  parts.forEach(([x,y,z,w,h,d,c],i)=>{
    batch.setMatrixAt(i,matrix.makeScale(w,h,d).setPosition(x,y,z));
    batch.setColorAt(i,color.setHex(c));
  });
  stationTrim(batch);
  batch.name="On the Run • shelf hardware";
  batch.userData.keep=1;
  batch.raycast=()=>{};
  root.add(batch);
  for (const hinge of root.children) {
    if (!hinge.userData.move || hinge.position.z!==-7.61) continue;
    const frame=hinge.children.find(m=>m.isMesh && m.geometry.attributes.color);
    if (frame) roundGrip(T,frame);
  }
  // Stock appears after the product images decode. Keep the same meshes,
  // material slots, UV islands and instance indices used by the checkout.
  root.addEventListener("childadded",({child})=>{
    if(child.isInstancedMesh && child.userData.keep && child.name)
      sculptStock(T,child);
  });
}

// Add contoured grips and brushed mounting collars to the moving frame's
// existing triangle buffer, avoiding a separate draw for each fitting.
function roundGrip(T,frame) {
  const old=frame.geometry;
  if(old.index || Object.keys(old.attributes).length!==3) return;
  const pos=Array.from(old.attributes.position.array);
  const normals=Array.from(old.attributes.normal.array);
  const colors=Array.from(old.attributes.color.array);
  const profile=[[.831,.023],[.837,.028],[.848,.028],[.852,.025],
    [.874,.025],[.886,.025],[1.594,.025],[1.606,.025],[1.628,.025],
    [1.632,.028],[1.643,.028],[1.649,.023]];
  const grip=new T.LatheGeometry(profile.map(([y,r])=>new T.Vector2(r,y)),16)
    .translate(.874,0,.083).toNonIndexed();
  pos.push(...grip.attributes.position.array);
  normals.push(...grip.attributes.normal.array);
  const c=new T.Color();
  for(let i=0;i<grip.attributes.position.count;i++) {
    const y=grip.attributes.position.getY(i);
    c.setHex(y<.88 || y>1.60 ? 0xb7c0c9 : 0x394451);
    colors.push(c.r,c.g,c.b);
  }
  const next=new T.BufferGeometry();
  for(const [name,values] of Object.entries({position:pos,normal:normals,color:colors}))
    next.setAttribute(name,new T.Float32BufferAttribute(values,3));
  frame.geometry=next;
  grip.dispose();
}

// The shop's paired front/back grids use 11 columns on wrappers and 10
// on drinks. Reject unrelated or changed geometry instead of guessing.
function sculptStock(T,mesh) {
  const geo=mesh.geometry, {position:p,uv}=geo.attributes;
  if (!geo.index || !uv || !geo.groups.length || !Array.isArray(mesh.material) ||
      !mesh.material[0]?.emissiveMap) return;
  const bag=p.count===286, cols=bag?11:10, rows=p.count/(2*cols);
  if(!Number.isInteger(rows) || rows<10 || rows>40 ||
     geo.index.count!==12*(cols-1)*(rows-1)+(bag?120:0)) return;
  const middle=Math.floor(cols/2);
  const height=p.getY((rows-1)*cols+middle);
  const bar=bag && height<.1;
  const pos=[],tex=[],index=[],groups=[];
  const profile=[];
  for(let row=0;row<rows;row++) {
    profile.push([row,0,1]);
    if(row===rows-1) break;
    if(bag && !bar && (row===0 || row===rows-2)) {
      // Narrow pressed seams before the foil billows out.
      profile.push([row,row===0?.43:.57,.055]);
    } else if (!bag) {
      const y=p.getY(row*cols)/height, top=p.getY((row+1)*cols)/height;
      if(y>.94 && top-y>.025) profile.push([row,.16,1.025],[row,.84,1.025]);
      if(y<.45 && top-y>.14) profile.push([row,.30,.987],[row,.34,1]);
    }
  }
  const width=bar?cols+2:cols;
  for(let face=0;face<2;face++) {
    const start=index.length;
    for(let j=0;j<profile.length;j++) for(let i=0;i<width;i++) {
      const [row,t,scale]=profile[j];
      const u=bar ? (i===0?0:i===width-1?10:i===1?.38:i===width-2?9.62:i-1) : i;
      const a=(face*rows+row)*cols+Math.floor(u), b=u%1?a+1:a;
      const off=t?cols:0;
      function sample(attr,k) {
        const read=n=>attr.array[n*attr.itemSize+k];
        const lo=read(a)+(read(b)-read(a))*(u%1);
        return t?lo*(1-t)+(read(a+off)+(read(b+off)-read(a+off))*(u%1))*t:lo;
      }
      let x=sample(p,0)*scale,y=sample(p,1),z=sample(p,2)*scale;
      if(bag) {
        const edge=bar?Math.min(i,width-1-i):Math.min(j,profile.length-1-j);
        const ridge=(bar?j:i)%2?1:-1;
        if(edge===1 && bar) z*=.07;
        if(edge===0) {
          if(bar) x*=1+ridge*.006;
          else if(j>0) y+=ridge*.00065;
        }
        if(edge>1) z*=1+.055*Math.sin(i*3.7+j*.76)*Math.cos(j*.81);
      }
      const v=pos.length/3;
      pos.push(x,y,z);
      tex.push(sample(uv,0),sample(uv,1));
      if(i && j) index.push(v-width-1,v-width,v,v-width-1,v,v-1);
    }
    groups.push([start,index.length-start,Math.min(face,mesh.material.length-1)]);
  }
  if(bag) {
    const split=width*profile.length;
    for(const y of [0,profile.length-1]) for(let i=0;i<width-1;i++) {
      const a=y*width+i,b=split+y*width+width-1-i;
      if(y) index.push(a,a+1,b,b,a+1,b-1);
      else index.push(a,b,a+1,b,b-1,a+1);
    }
    // Front artwork also wraps over the pressed edge.
    const seals=index.splice(groups[1][0]+groups[1][1]);
    index.splice(groups[1][0],0,...seals);
    groups[0][1]+=seals.length;
    groups[1][0]+=seals.length;
  }
  const next=new T.BufferGeometry();
  next.setAttribute("position",new T.Float32BufferAttribute(pos,3));
  next.setAttribute("uv",new T.Float32BufferAttribute(tex,2));
  next.setIndex(index);
  if(mesh.material.length===1) next.addGroup(0,index.length,0);
  else for(const group of groups) next.addGroup(...group);
  next.computeVertexNormals();
  next.userData.sculpted=bag?"foil":"drink";
  mesh.geometry=next;
}

// Exterior uses the existing forecourt footprint and the same elevation as
// the site. No walk, traffic, parking, pump or landscaping anchors are added.
function stationExterior(T, world, grade) {
  const lod = new T.LOD();
  lod.name = "On the Run • forecourt";
  lod.position.set(1148,grade,-750);
  const group = new T.Group();
  group.position.set(-1148,0,750);
  lod.addLevel(group,0);
  lod.addLevel(new T.Group(),185);
  let seed = 831;
  const random = () => (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
  function add(mesh,name) {
    mesh.name = name;
    mesh.userData.keep = 1;
    mesh.raycast = () => {};
    group.add(mesh);
    return mesh;
  }
  const steel=0xa1a7aa, graphite=0x303538, aluminum=0xe2e3df, rubber=0x171a1b;
  const pieces=[];
  const box=(x,y,z,w,h,d,col)=>pieces.push([x,y,z,w,h,d,col]);

  // Flashing, panel joints, fascia reveals, soffit slats and vented ice chest.
  for(let i=0;i<=13;i++) {
    const z=-763.6+i*2.1;
    box(1123.066,5.61,z,.014,.664,.024,0x817e75);
    box(1123.26,3.104,z,2.82,.02,.045,graphite);
  }
  for(let i=0;i<8;i++) {
    const z=-764.7+i*1.21;
    if(z<-762.5 || z>-757.7) box(1123.308,5.86,z,.017,4.81,.017,0xd9a412);
  }
  for(const z of [-763,-737]) {
    for(let j=1;j<8;j++) box(1122.67,j*.407,z,.024,.016,1.99,0x858179);
    box(1122.68,.104,z,.05,.18,2,graphite);
  }
  // Folded drip cap and door reveals on the existing forecourt ice cabinet.
  box(1123.757,1.824,-756.4,.108,.027,2.015,steel);
  box(1123.762,1.232,-756.4,.012,.922,.017,graphite);
  for(let j=0;j<6;j++) box(1123.755,.77+j*.021,-756.4,.024,.011,1.91,graphite);
  for(const z of [-756.87,-755.93]) {
    box(1123.79,1.24,z+.3,.06,.215,.025,graphite);
    for(const dy of [-.09,.09]) box(1123.766,1.24+dy,z+.3,.069,.024,.038,steel);
  }
  for(const z of [-757.06,-742.94]) {
    box(1160,5.81,z,30.12,.066,.054,steel);
    box(1160,4.978,z,30.12,.046,.058,graphite);
    for(let i=1;i<15;i++) box(1145+i*2,5.38,z,.019,.41,.015,0xcd930b);
  }
  for(let i=0;i<25;i++) box(1145.55+i*1.2,4.991,-750,.027,.024,13.94,steel);
  for(const x of [1150,1160,1170]) {
    box(x,.229,-750,.87,.097,.87,graphite);
    for(const y of [1.36,4.89]) box(x,y,-750,.82,.075,.82,steel);
    for(const s of [-1,1]) {
      box(x+s*.87,.127,-750,.018,.066,7.97,0xb2a17d);
      const z=-750+s*2.3;
      // Cap the existing square guard and give it a weathered foot plate.
      box(x,.214,z+s*1.21,.236,.065,.236,graphite);
      box(x,1.103,z+s*1.21,.146,.018,.146,steel);
      box(x,1.014,z+s*1.21,.144,.06,.144,0xf2c636);
      box(x,.245,z,.805,.127,1.21,rubber);
      box(x,2.265,z,.826,.024,1.239,aluminum);
      box(x,2.014,z,.783,.04,1.2,graphite);
      for(const face of [-1,1]) {
        // Hardware surrounds the existing LCD, octane buttons and curved hose.
        const edge=x+face*.455;
        for(const dz of [-.425,.425]) box(edge,1.5,z+dz,.032,1.015,.021,steel);
        for(const y of [.99,2.004]) box(edge,y,z,.039,.018,.865,steel);
        for(let j=0;j<5;j++) box(x+face*.385,.357+.031*j,z,.026,.013,.794,graphite);
        for(const dz of [-.547,.547]) box(x+face*.38,.627,z+dz,.026,.737,.023,steel);
        for(const y of [1.03,1.95]) for(const dz of [-.39,.39])
          box(edge+face*.007,y,z+dz,.009,.016,.016,aluminum);
        // Boot, trigger guard and nozzle coupling, on the original hose side.
        box(x+face*.37,2.062,z+face*.635,.12,.11,.136,graphite);
        box(x+face*.443,2.062,z+face*.659,.045,.073,.076,steel);
        const dock=z+face*.50;
        box(x+face*.448,1.23,dock,.092,.38,.162,graphite);
        box(x+face*.55,1.323,dock,.075,.045,.096,steel);
        box(x+face*.55,1.142,dock+.037,.019,.078,.015,aluminum);
        box(x+face*.55,1.008,dock-.04,.049,.042,.047,rubber);
      }
    }
  }
  const hardware=add(new T.InstancedMesh(new T.BoxGeometry(),
    new T.MeshStandardMaterial({metalness:.21,roughness:.53}),pieces.length),"Forecourt trim");
  const matrix=new T.Matrix4(), color=new T.Color();
  pieces.forEach(([x,y,z,w,h,d,tint],i)=>{
    hardware.setMatrixAt(i,matrix.makeScale(w,h,d).setPosition(x,y,z));
    hardware.setColorAt(i,color.setHex(tint));
  });
  stationTrim(hardware);
  hardware.receiveShadow=true;

  // Keep the painted parking lines and site texture visible through this
  // transparent weathering layer. Bake once, only when approached.
  const surface = add(new T.Mesh(new T.PlaneGeometry(102,45).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false,
      polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})), "Forecourt wear");
  surface.position.set(1149,.004,-749.5);
  surface.onBeforeRender=()=>{
    surface.onBeforeRender=()=>{};
    const image=document.createElement("canvas");
    image.width=1536; image.height=672;
    const c=image.getContext("2d");
    c.scale(image.width/102,image.height/45);
    c.translate(-1098,772);
    function stain(x,z,w,d,a) {
      c.save(); c.translate(x,z); c.scale(w,d);
      const grad=c.createRadialGradient(0,0,0,0,0,1);
      grad.addColorStop(0,"rgba(32,27,22,"+a+")");grad.addColorStop(1,"rgba(32,27,22,0)");
      c.fillStyle=grad;c.fillRect(-1,-1,2,2);c.restore();
    }
    for(let i=0;i<560;i++) stain(1098+102*random(),-772+45*random(),.4+random()*3,.4+random()*3,.055);
    for(let i=0;i<31000;i++) {
      c.fillStyle=i%3?"rgba(29,23,17,.13)":"rgba(255,251,236,.16)";
      c.fillRect(1098+102*random(),-772+45*random(),.045+random()*.06,.062);
    }
    c.fillStyle="rgba(45,41,38,.25)";
    for(let x=1104;x<1200;x+=6) c.fillRect(x,-772,.055,45);
    for(let z=-769;z<-727;z+=6) c.fillRect(1098,z,102,.055);
    // Diffuse occlusion under the roof and in the recessed strip at the shop.
    for(let i=0;i<10;i++) {
      const pad=i*.29;
      c.fillStyle="rgba(40,34,30,.019)";
      c.fillRect(1146.4-pad,-755.5-pad,27.2+pad*2,11+pad*2);
    }
    for(let i=0;i<26;i++) stain(1122.5,-763+i,1.6,1.8,.21);
    for(const x of [1150,1160,1170]) {
      for(let j=-4;j<=4;j++) stain(x,-750+j,2.1,1.8,.34);
      for(const s of [-1,1]) {
        const lane=x+s*2.86;
        for(const offset of [-.83,.83]) {
          for(let j=-13;j<=13;j++) stain(lane+offset+random()*.1,-750+j,.42,3.3,.047*(1-Math.abs(j)/16));
        }
        for(let j=0;j<26;j++) stain(lane+random()-.5,-754+random()*8,.08+random()*.36,.13+random()*.42,.1+random()*.23);
      }
    }
    for(let i=0;i<9;i++) stain(1127,-761.1+i*2.75,2.2,.95,.18);
    const map=new T.CanvasTexture(image);
    map.colorSpace=T.SRGBColorSpace;
    map.anisotropy=4;
    Object.assign(surface.material,{map,opacity:.91,needsUpdate:true});
  };

  // Low prairie grasses and seed heads inside the existing rounded lawn,
  // concentrated at the bases of the plaza trees, away from the path.
  const verts=[],tints=[];
  const patch=document.createElement("canvas");
  patch.width=1024;patch.height=128;
  const soil=patch.getContext("2d");
  soil.scale(20,20);soil.translate(-1103,722);
  function tuftShadow(x,z,size) {
    const g=soil.createRadialGradient(x,z,0,x,z,size);
    g.addColorStop(0,"rgba(38,43,15,.59)");g.addColorStop(1,"rgba(50,50,18,0)");
    soil.fillStyle=g;soil.fillRect(x-size,z-size,2*size,2*size);
  }
  function blade(x,z,h,bend,w,angle,base,tip) {
    const dx=Math.cos(angle)*w,dz=Math.sin(angle)*w;
    const mx=x+Math.sin(angle)*bend*.26,mz=z-Math.cos(angle)*bend*.26;
    const tx=x+Math.sin(angle)*bend,tz=z-Math.cos(angle)*bend;
    verts.push(x-dx,.006,z-dz,x+dx,.006,z+dz,mx-dx*.63,h*.46,mz-dz*.63,
      mx-dx*.63,h*.46,mz-dz*.63,x+dx,.006,z+dz,tx,h,tz);
    color.setHex(base);tints.push(color.r,color.g,color.b,color.r,color.g,color.b);
    color.lerp(new T.Color(tip),.52);
    for(let i=0;i<3;i++) tints.push(color.r,color.g,color.b);
    color.setHex(tip);tints.push(color.r,color.g,color.b);
  }
  for(const [x,z] of [[1107,-719],[1139,-718],[1155,-719]]) {
    tuftShadow(x,z,2.6);
    for(let i=0;i<190;i++) {
      const a=random()*6.283,r=.38+random()*1.72;
      const px=x+r*Math.cos(a),pz=z+r*Math.sin(a),h=.1+.39*random();
      tuftShadow(px,pz,.2+h*.61);
      for(let j=0;j<8;j++) blade(px,pz,h*(.62+.38*random()),.06+random()*.25,.018,random()*6.283,0x344423,j%3?0x91a44a:0xb0ac62);
      if(i%3===0) blade(px,pz,h+.18,.095,.012,a,0x65572d,0xe3c688);
    }
  }
  const mulch=new T.CanvasTexture(patch);
  mulch.colorSpace=T.SRGBColorSpace;
  const bed=add(new T.Mesh(new T.PlaneGeometry(51.2,6.4).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({map:mulch,transparent:true,depthWrite:false,
      polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})),"Planting shadows");
  bed.position.set(1128.6,.006,-718.8);
  const geo=new T.BufferGeometry();
  geo.setAttribute("position",new T.Float32BufferAttribute(verts,3));
  geo.setAttribute("color",new T.Float32BufferAttribute(tints,3));
  geo.computeVertexNormals();
  const meadow=add(new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,
    side:T.DoubleSide,roughness:1})),"Plaza planting");
  meadow.receiveShadow=true;

  // The existing Mundus aisle view is visible only from outside at a distance.
  // Fade it out before approaching the entrance so real merchandise takes over.
  const glazing=new T.ShaderMaterial({transparent:true,depthWrite:false,
    uniforms:{aisle:{value:null},ready:{value:0}},
    vertexShader:`varying vec3 ray;
      void main(){vec4 w=modelMatrix*vec4(position,1.);ray=w.xyz-cameraPosition;
        gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader:`varying vec3 ray;uniform sampler2D aisle;uniform float ready;
      void main(){
        vec3 d=normalize(ray);
        vec2 tc=vec2(.5+atan(-d.z,-d.x)/6.2831853,.5+asin(clamp(d.y,-1.,1.))/3.14159265);
        vec3 interior=texture2D(aisle,tc).rgb;
        gl_FragColor=vec4(interior*.68,ready*smoothstep(10.,27.,length(ray))*.54);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`});
  for(const sign of [-1,1]) {
    const pane=add(new T.Mesh(new T.PlaneGeometry(10.45,2.7),glazing),"Shopfront glazing");
    pane.rotation.y=Math.PI/2;
    pane.position.set(1121.884,1.95,-750+sign*6.775);
    pane.renderOrder=2;
  }
  const first=hardware.onBeforeRender;
  hardware.onBeforeRender=()=>{
    hardware.onBeforeRender=first;
    new T.TextureLoader().load("/billionaire-list/bay2/gas-aisle.webp",map=>{
      map.colorSpace=T.SRGBColorSpace;
      glazing.uniforms.aisle.value=map;
      glazing.uniforms.ready.value=1;
    },undefined,()=>{});
  };
  world.add(lod);
}
