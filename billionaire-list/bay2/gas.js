// On the Run only. Preserve room coordinates, product instances and collision data.
window.detailGasStation = (T, root, room) => {
  if (room.id !== "gas" || !room.racks?.length) return;
  detailFixtures(T, root, room.racks);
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
