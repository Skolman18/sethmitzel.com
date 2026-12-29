// Rock Face by Greg Zaal, Poly Haven (CC0). Original 1K diffuse, OpenGL
// normal and roughness maps. https://polyhaven.com/a/rock_face
window.bayRiprap = function(T, root, mesh, bankMaterial, grade) {
  const material=mesh.material;
  material.userData.sk=1; // keep the generic concrete pass off these meshes
  bankMaterial.name="riprap bed";
  bankMaterial.color.setHex(0x716b61);
  bankMaterial.userData.sk=1;
  material.metalness=0;
  material.roughness=1;
  material.normalScale.set(.91,.91);
  // Chip exposed ridges. Identical positions get identical displacements,
  // including duplicates at face boundaries and UV seams.
  for (const geo of [mesh.geometry,mesh.userData.lo]) {
    const p=geo.attributes.position;
    for(let j=0;j<p.count;j++){
      const x=p.getX(j),y=p.getY(j),z=p.getZ(j);
      const s=.988+.029*Math.sin(21*x+16*y)*Math.cos(24*z-15*y);
      p.setXYZ(j,x*s,y*s,z*s);
    }
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
  }
  mesh.castShadow=mesh.receiveShadow=true;
  const loader=new T.TextureLoader();
  // Reuse the loaded images. Keep the plain lit bank if any map fails.
  function finishBank(bed) {
    if (!bed.map || !material.normalMap || !material.roughnessMap) return;
    const original = {
      normalMap: bed.normalMap, roughnessMap: bed.roughnessMap,
      normalScale: bed.normalScale, onBeforeCompile: bed.onBeforeCompile,
      customProgramCacheKey: bed.customProgramCacheKey
    };
    // Match the repeating diffuse UVs without changing rock sampler settings.
    function repeat(source) {
      const copy = source.clone();
      copy.wrapS = copy.wrapT = T.RepeatWrapping;
      copy.needsUpdate = true;
      return copy;
    }
    const finish = {
      normalMap: repeat(material.normalMap), roughnessMap: repeat(material.roughnessMap),
      normalScale: new T.Vector2(.58,.58),
      customProgramCacheKey: () => 'shore-bed-v1',
      onBeforeCompile(shader, renderer) {
        original.onBeforeCompile.call(this, shader, renderer);
        // Both bed vertices and seated rock centers use the bay's local Y.
        shader.vertexShader = 'varying float shoreY;\n' + shader.vertexShader.replace(
          '#include <project_vertex>', 'shoreY = transformed.y;\n#include <project_vertex>');
        shader.fragmentShader = 'varying float shoreY;\n' + shader.fragmentShader.replace(
          '#include <roughnessmap_fragment>', `
            #include <roughnessmap_fragment>
            float wetBed = 1.0 - smoothstep(.14, .94, shoreY);
            diffuseColor.rgb *= mix(vec3(1.), vec3(.47,.54,.58), wetBed);
            roughnessFactor = mix(clamp(.24 + .56 * roughnessFactor,.54,.89),
                                  .24 + .19 * roughnessFactor, wetBed);
          `);
      }
    };
    function show(enabled) {
      Object.assign(bed, enabled ? finish : original);
      bed.needsUpdate = true;
    }
    show(true);
    window.bayShoreCompare?.(show);
  }
  for(const [slot,file] of [['map','color'],['normalMap','normal'],['roughnessMap','rough']]){
    loader.load('/billionaire-list/bay2/rock-'+file+'.jpg',tex=>{
      if(slot==='map') tex.colorSpace=T.SRGBColorSpace;
      tex.anisotropy=4;
      if(slot==='map'){
        const base=tex.clone();
        base.wrapS=base.wrapT=T.RepeatWrapping;
        base.needsUpdate=true;
        bankMaterial.color.setHex(0xffffff);
        bankMaterial.map=base;
        bankMaterial.onBeforeCompile=s=>{
          s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',
            '#include <map_fragment>\n diffuseColor.rgb=vec3(dot(diffuseColor.rgb,vec3(.299,.587,.114)))*1.18;');
        };
        bankMaterial.needsUpdate=true;
      }
      material[slot]=tex;
      finishBank(bankMaterial);
      material.needsUpdate=true;
    },undefined,()=>{}); // retain lit stone if a map is unavailable
  }
  material.customProgramCacheKey=()=>'bay-riprap-1';
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 bankHeight;\n'+shader.vertexShader.replace(
      '#include <project_vertex>',`
        vec4 rp=vec4(transformed,1.);
        float localY=position.y;
        #ifdef USE_INSTANCING
          rp=instanceMatrix*rp;
          localY=(rp.y-instanceMatrix[3].y)/max(.01,length(vec3(instanceMatrix[0].y,instanceMatrix[1].y,instanceMatrix[2].y)));
        #endif
        bankHeight=vec2(rp.y,localY);
        #include <project_vertex>`);
    shader.fragmentShader='varying vec2 bankHeight;\n'+shader.fragmentShader.replace(
      '#include <map_fragment>',`
        #include <map_fragment>
        float damp=1.-smoothstep(.14,.94,bankHeight.x);
        #ifdef USE_MAP
          float value=dot(diffuseColor.rgb,vec3(.299,.587,.114));
          diffuseColor.rgb=mix(vec3(value),diffuseColor.rgb,.035)*vec3(10.45,10.9,11.6);
          diffuseColor.rgb=min(diffuseColor.rgb,vec3(.86));
        #endif
        diffuseColor.rgb*=mix(vec3(1.),vec3(.47,.54,.58),damp);
      `).replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor=mix(clamp(.24+.56*roughnessFactor,.54,.89),.24+.19*roughnessFactor,damp);
      `).replace('#include <aomap_fragment>',`
        #include <aomap_fragment>
        float contact=mix(.41,1.,smoothstep(-.58,.49,bankHeight.y));
        reflectedLight.indirectDiffuse*=contact;
        reflectedLight.indirectSpecular*=contact;
      `);
  };

  // Sample the actual sloping bank triangles after dock and trail clearance.
  // Bins store only triangle offsets; discard the temporary grid after seating.
  const key=(x,z)=>x*8192+z;
  const terrain=new Map();
  for(const obj of root.children) {
    if(!obj.isMesh||obj.isInstancedMesh||!(obj.material===bankMaterial||
        ['bank','shore'].includes(obj.material?.name))) continue;
    const p=obj.geometry.attributes.position,ix=obj.geometry.index;
    if(obj.material===bankMaterial && !obj.geometry.attributes.uv){
      const uv=new Float32Array(p.count*2);
      for(let j=0;j<p.count;j++){
        uv[j*2]=(p.getX(j)+p.getY(j)*.37)/4;
        uv[j*2+1]=(p.getZ(j)+p.getY(j)*.58)/4;
      }
      obj.geometry.setAttribute('uv',new T.BufferAttribute(uv,2));
    }
    if(!ix) continue;
    for(let t=0;t<ix.count;t+=3) {
      const a=ix.getX(t),b=ix.getX(t+1),c=ix.getX(t+2);
      const x=p.getX(a),z=p.getZ(a),u=p.getX(b)-x,v=p.getZ(b)-z,
        w=p.getX(c)-x,q=p.getZ(c)-z,det=u*q-v*w;
      if(Math.abs(det)<1e-7) continue;
      const y=p.getY(a),dy=p.getY(b)-y,ey=p.getY(c)-y;
      const tri=[x,z,q/det,-w/det,-v/det,u/det,y,dy,ey];
      const endX=Math.floor((x+Math.max(0,u,w))/5),endZ=Math.floor((z+Math.max(0,v,q))/5);
      for(let i=Math.floor((x+Math.min(0,u,w))/5);i<=endX;i++)
        for(let j=Math.floor((z+Math.min(0,v,q))/5);j<=endZ;j++){
          const cell=key(i,j);
          if(!terrain.has(cell)) terrain.set(cell,[]);
          terrain.get(cell).push(tri);
        }
    }
  }
  function height(x,z) {
    const tris=terrain.get(key(Math.floor(x/5),Math.floor(z/5)));
    let top=-Infinity;
    if(tris) for(const t of tris){
      const dx=x-t[0],dz=z-t[1],a=dx*t[2]+dz*t[3],b=dx*t[4]+dz*t[5];
      if(a>=-.00001 && b>=-.00001 && a+b<=1.00001) top=Math.max(top,t[6]+a*t[7]+b*t[8]);
    }
    return top;
  }

  const data=mesh.instanceMatrix.array, cells=new Map(), tint=new T.Color();
  const palette=[0xb0aba4,0x858480,0xbab6ad,0x777b80,0x9d9b94,0x979791];
  let seated=0,unsupported=0,indexed=0;
  for(let i=0;i<mesh.count;i++){
    const k=16*i,x=data[k+12],z=data[k+14],oldY=data[k+13];
    const a=Math.hypot(data[k],data[k+1],data[k+2]),b=Math.hypot(data[k+4],data[k+5],data[k+6]),
      c=Math.hypot(data[k+8],data[k+9],data[k+10]),size=Math.max(a,b,c);
    const surface=height(x,z);
    if(!Number.isFinite(surface)){
      // Gaps between separate bank strips have no reliable support. Omit
      // those instances rather than leaving suspended rocks or hidden walls.
      unsupported++;
      continue;
    }
    const y=Math.min(oldY,surface+Math.min(a,b,c)*.26);
    if(y<oldY-.001) seated++;
    if(y+size<surface-.04 || y+size<-.65) continue;
    const dst=indexed*16;
    if(dst!==k) data.copyWithin(dst,k,k+16);
    data[dst+13]=y;
    tint.setHex(palette[(i*17+Math.floor(x*29+z*13)>>>0)%palette.length]);
    mesh.setColorAt(indexed,tint);
    const radius=size*1.12+.19;
    for(let gx=Math.floor((x-radius)/2);gx<=Math.floor((x+radius)/2);gx++)
      for(let gz=Math.floor((z-radius)/2);gz<=Math.floor((z+radius)/2);gz++){
        const cell=key(gx,gz);
        if(!cells.has(cell)) cells.set(cell,[]);
        cells.get(cell).push(dst);
      }
    indexed++;
  }
  terrain.clear();
  mesh.count=indexed;
  mesh.instanceMatrix.needsUpdate=true;
  mesh.instanceColor.needsUpdate=true;
  mesh.computeBoundingSphere();
  mesh.userData.contact={seated,unsupported,indexed};

  // Closest point on the player's vertical body segment in each oriented
  // rock's local space. Use the final render matrices even when LOD changes.
  return function solid(x,z,feet){
    const bin=cells.get(key(Math.floor(x/2),Math.floor(z/2)));
    if(!bin) return false;
    const low=(Number.isFinite(feet)?feet:grade)+.065;
    for(const k of bin) {
      const dx=x-data[k+12],dz=z-data[k+14],dy=low-data[k+13];
      let A=0,B=0,C=0;
      for(let n=k;n<=k+8;n+=4) {
        const u=data[n],v=data[n+1],w=data[n+2],len2=u*u+v*v+w*w;
        const axis=Math.sqrt(len2),inv=1/(axis*(axis*1.07+.18));
        const d=(u*dx+v*dy+w*dz)*inv,s=v*inv;
        A+=s*s;B+=d*s;C+=d*d;
      }
      const t=Math.max(0,Math.min(1.63,-B/A));
      if(C+t*(2*B+t*A)<=1) return true;
    }
    return false;
  };
};
