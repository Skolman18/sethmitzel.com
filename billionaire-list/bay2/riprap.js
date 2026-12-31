// Rock for the harbor and river banks: four granite boulders modelled in Blender (scripts/bay-shore/boulders.py),
// each with a light version for up close and a lighter one for far away. Every stone sits in the slope, and more are
// added until none of the slope shows.
//   rocks: where the scattered stones go (never drawn itself), tidy(from,soft): keeps stones off walks and out of decks
window.bayRiprap = function(T, root, rocks, bankMaterial, grade, tidy, shapes) {
  const PIC='/billionaire-list/bay2/real/boulders', phone=matchMedia('(max-width:760px)').matches;
  // What little lies between two stones is in deep shade
  bankMaterial.name='riprap bed';
  bankMaterial.color.setHex(0x23211e);
  bankMaterial.userData.sk=1;
  // but along the top, where the light gets in, it is the gray of the stone
  bankMaterial.customProgramCacheKey=()=>'shore-bed-5';
  bankMaterial.onBeforeCompile=shader=>{
    shader.vertexShader='varying float bedY;\n'+shader.vertexShader.replace('#include <project_vertex>','bedY=transformed.y;\n#include <project_vertex>');
    shader.fragmentShader='varying float bedY;\n'+shader.fragmentShader.replace('#include <map_fragment>',
      '#include <map_fragment>\n diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.33,.31,.28),smoothstep('+(grade-.45).toFixed(3)+','+(grade-.1).toFixed(3)+',bedY));');
  };
  const material=new T.MeshStandardMaterial({color:0x8c867d,roughness:.9,metalness:0,name:'rock'});
  material.userData.sk=1; // keep the generic concrete pass off these meshes
  const loader=new T.TextureLoader();
  for(const [slot,file] of [['map','c'],['normalMap','n']]) loader.load(PIC+'_'+file+'.webp?v=1',tex=>{
    if(slot==='map'){tex.colorSpace=T.SRGBColorSpace;material.color.setHex(0xffffff)}
    tex.anisotropy=8;
    material[slot]=tex;
    material.needsUpdate=true;
  },undefined,()=>{}); // plain lit stone if a picture is missing
  material.customProgramCacheKey=()=>'bay-riprap-5';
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
        // dark and glossy where the bay keeps it wet
        float damp=1.-smoothstep(.10,.62,bankHeight.x);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.42,.46,.47),damp);
      `).replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor=mix(roughnessFactor,.34,damp);
      `).replace('#include <aomap_fragment>',`
        #include <aomap_fragment>
        // little sky reaches down between the stones
        float contact=mix(.34,1.,smoothstep(-.5,.55,bankHeight.y));
        reflectedLight.indirectDiffuse*=contact;
        reflectedLight.indirectSpecular*=contact;
        reflectedLight.directDiffuse*=mix(.72,1.,smoothstep(-.45,.3,bankHeight.y));
      `);
  };

  // Sample the actual sloping bank triangles after dock and trail clearance.
  // Bins store only triangle offsets; discard the temporary grid after seating.
  const key=(x,z)=>x*8192+z;
  const terrain=new Map(),slopes=[],covered=new Set();
  // Only the squares with rock in them matter; the rest of the shore is left out
  const wanted=new Set(),spotsOf=rocks.instanceMatrix.array;
  for(let i=0;i<rocks.count;i++) wanted.add(key(Math.floor(spotsOf[i*16+12]/5),Math.floor(spotsOf[i*16+14]/5)));
  const grounds=root.children.slice().sort((a,b)=>(b.material===bankMaterial)-(a.material===bankMaterial));
  for(const obj of grounds) {
    if(!obj.isMesh||obj.isInstancedMesh||!(obj.material===bankMaterial||
        ['bank','shore'].includes(obj.material?.name))) continue;
    const p=obj.geometry.attributes.position,ix=obj.geometry.index,own=obj.material===bankMaterial;
    if(!ix) continue;
    for(let t=0;t<ix.count;t+=3) {
      const a=ix.getX(t),b=ix.getX(t+1),c=ix.getX(t+2);
      const x=p.getX(a),z=p.getZ(a),u=p.getX(b)-x,v=p.getZ(b)-z,
        w=p.getX(c)-x,q=p.getZ(c)-z,det=u*q-v*w;
      if(Math.abs(det)<1e-7) continue;
      const y=p.getY(a),dy=p.getY(b)-y,ey=p.getY(c)-y;
      const tri=[x,z,q/det,-w/det,-v/det,u/det,y,dy,ey];
      if(own) slopes.push([tri,u,v,w,q]);
      const endX=Math.floor((x+Math.max(0,u,w))/5),endZ=Math.floor((z+Math.max(0,v,q))/5);
      for(let i=Math.floor((x+Math.min(0,u,w))/5);i<=endX;i++)
        for(let j=Math.floor((z+Math.min(0,v,q))/5);j<=endZ;j++){
          const cell=key(i,j);
          if(own) wanted.add(cell);
          else if(!wanted.has(cell)) continue;
          if(!terrain.has(cell)) terrain.set(cell,[]);
          terrain.get(cell).push(tri);
          if(!own) covered.add(cell);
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

  const data=rocks.instanceMatrix.array, cells=new Map();
  let indexed=0,unsupported=0;
  for(let i=0;i<rocks.count;i++){
    const k=16*i,x=data[k+12],z=data[k+14],oldY=data[k+13];
    const a=Math.hypot(data[k],data[k+1],data[k+2]),b=Math.hypot(data[k+4],data[k+5],data[k+6]),
      c=Math.hypot(data[k+8],data[k+9],data[k+10]),size=Math.max(a,b,c);
    const surface=height(x,z);
    // Gaps between separate bank strips have no reliable support. Omit
    // those stones rather than leaving them hanging in the air.
    if(!Number.isFinite(surface)){unsupported++;continue}
    const y=Math.min(oldY,surface+Math.min(a,b,c)*.26);
    if(y+size<surface-.04 || y+size<-.65) continue;
    const dst=indexed*16;
    if(dst!==k) data.copyWithin(dst,k,k+16);
    data[dst+13]=y;
    indexed++;
  }
  const scattered=indexed;

  // Every spot on the slopes, a step apart. A spot is done once a stone stands over it.
  const step=phone?.42:.3,SX=[],SZ=[],SY=[],tiles=new Map();
  // spots are found through squares of 64 by 64
  let last=NaN,tile=null;
  const square=(i,j)=>{const k=((i>>6)+4096)*8192+(j>>6)+4096;if(k!==last){last=k;tile=tiles.get(k)}return tile};
  const spot=(i,j)=>{const t=square(i,j);return t?t[(i&63)*64+(j&63)]:0};
  for(const [t,u,v,w,q] of slopes){
    const x=t[0],z=t[1];
    for(let i=Math.ceil((x+Math.min(0,u,w))/step);i*step<=x+Math.max(0,u,w);i++)
      for(let j=Math.ceil((z+Math.min(0,v,q))/step);j*step<=z+Math.max(0,v,q);j++){
        const dx=i*step-x,dz=j*step-z,a=dx*t[2]+dz*t[3],b=dx*t[4]+dz*t[5];
        if(a<-.00001||b<-.00001||a+b>1.00001) continue;
        const y=t[6]+a*t[7]+b*t[8],n=spot(i,j)-1;
        if(n<0){
          if(!square(i,j)) tiles.set(last,tile=new Int32Array(4096));
          SX.push(i*step);SZ.push(j*step);SY.push(y);
          tile[(i&63)*64+(j&63)]=SX.length;
        }
        else if(y>SY[n]) SY[n]=y;
      }
  }
  // The level lip at the top runs in under the lawn and the paving, and sand hides the slope where it lies over it
  const done=new Uint8Array(SX.length);
  for(let n=0;n<done.length;n++) if(SY[n]>grade-.04) done[n]=1;
  // Mark what stone k stands over, going by a body a little smaller than the stone
  function cover(k){
    let a=0,b=0,c=0,d=0,e=0,f=0,r=0;
    for(let n=k;n<=k+8;n+=4){
      const u=data[n],v=data[n+1],w=data[n+2],l=u*u+v*v+w*w,i=1/(l*l);
      a+=u*u*i;b+=v*v*i;c+=w*w*i;d+=u*v*i;e+=v*w*i;f+=u*w*i;r=Math.max(r,l);
    }
    r=Math.sqrt(r)*.76;
    let gain=0;
    const x=data[k+12],y=data[k+13],z=data[k+14];
    for(let i=Math.ceil((x-r)/step);i*step<=x+r;i++) for(let j=Math.ceil((z-r)/step);j*step<=z+r;j++){
      const n=spot(i,j)-1;
      if(n<0||done[n]) continue;
      const X=i*step-x,Z=j*step-z,B=d*X+e*Z,C=a*X*X+c*Z*Z+2*f*X*Z-.578,D=B*B-b*C;
      if(D>0&&y+(Math.sqrt(D)-B)/b>SY[n]+.02){done[n]=1;gain++}
    }
    return gain;
  }
  // Largest first. A stone buried among its neighbors, over ground they already hide, is left out
  const span=i=>Math.hypot(data[i],data[i+1],data[i+2])+Math.hypot(data[i+4],data[i+5],data[i+6])+Math.hypot(data[i+8],data[i+9],data[i+10])+data[i+13]*.05;
  const kept=Array.from({length:indexed},(_,i)=>i*16).map(i=>[span(i),i]).sort((a,b)=>b[0]-a[0]).filter(q=>cover(q[1])>1).map(q=>q[1]).sort((a,b)=>a-b);
  kept.forEach((k,i)=>data.copyWithin(i*16,k,k+16));
  indexed=kept.length;
  for(let n=0;n<done.length;n++) if(!done[n]&&covered.has(key(Math.floor(SX[n]/5),Math.floor(SZ[n]/5)))&&height(SX[n],SZ[n])>SY[n]+.01) done[n]=1;
  // Fill in: stones the size of the others first, then smaller ones where those had to move aside for a walk or a deck
  let seed=40961;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const order=Array.from(SX.keys()),o=new T.Object3D(),left=[];
  for(let i=order.length-1;i>0;i--){const j=rand()*(i+1)|0;[order[i],order[j]]=[order[j],order[i]]}
  const most=rocks.instanceMatrix.count;
  for(const [size,soft] of phone?[[.95,0],[.7,0],[.45,1]]:[[.78,0],[.62,0],[.46,0],[.34,1],[.25,1]]){
    const from=indexed,was=done.slice(),open=order.filter(n=>!done[n]);
    left.push(open.length);
    for(const n of open){
      if(done[n]||indexed>=most) continue;
      const e=size*(.8+.4*rand()),k=indexed*16;
      o.scale.set(e*(.95+.35*rand()),e*(.75+.25*rand()),e);
      o.rotation.set(rand()*6.283,rand()*6.283,rand()*6.283);
      o.position.set(SX[n]+(rand()-.5)*.2,SY[n]+e*(.02+.16*rand()),SZ[n]+(rand()-.5)*.2);
      o.updateMatrix();
      o.matrix.toArray(data,k);
      indexed++;
      cover(k);
    }
    rocks.count=indexed;
    tidy(from,soft);
    // some were moved: count again what the new ones hide
    done.set(was);
    for(let i=from;i<indexed;i++) cover(i*16);
  }
  let bare=0;
  for(let n=0;n<done.length;n++) if(!done[n]) bare++;
  rocks.count=indexed;
  for(let i=0;i<indexed;i++){
    const k=i*16,x=data[k+12],z=data[k+14],radius=Math.max(Math.hypot(data[k],data[k+1],data[k+2]),
      Math.hypot(data[k+4],data[k+5],data[k+6]),Math.hypot(data[k+8],data[k+9],data[k+10]))*1.12+.19;
    for(let gx=Math.floor((x-radius)/2);gx<=Math.floor((x+radius)/2);gx++)
      for(let gz=Math.floor((z-radius)/2);gz<=Math.floor((z+radius)/2);gz++){
        const cell=key(gx,gz);
        if(!cells.has(cell)) cells.set(cell,[]);
        cells.get(cell).push(k);
      }
  }
  terrain.clear();
  rocks.userData.contact={scattered,unsupported,indexed,spots:SX.length,left,bare};

  // The stones share the four shapes between them
  const palette=[0xffffff,0xe2dfda,0xf6f0e4,0xcfd2d6,0xe9e2d8,0xd9d9d9,0xf2e6d6];
  const M=new T.Matrix4(),tint=new T.Color();
  shapes.forEach(({near,far},s)=>{
    const make=(d,uv)=>{
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(d.p.map(v=>v/1000),3));
      g.setAttribute('normal',new T.Float32BufferAttribute(d.n.map(v=>v/100),3));
      g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      g.setIndex(d.i);
      g.computeBoundingSphere();
      return g;
    };
    const uv=near.u.map(v=>v/8192),fp=[],fn=[],fu=[];
    // Each face of the far version carries on the picture from the near face it lies closest to
    const P=i=>new T.Vector3(near.p[i*3],near.p[i*3+1],near.p[i*3+2]),Q=i=>new T.Vector3(far.p[i*3],far.p[i*3+1],far.p[i*3+2]);
    const faces=[];
    for(let i=0;i<near.i.length;i+=3){
      const [a,b,c]=near.i.slice(i,i+3),A=P(a),u=P(b).sub(A),v=P(c).sub(A),up=u.clone().cross(v),area=up.length();
      if(area>300) faces.push({a,b,c,A,u,v,up:up.normalize(),mid:A.clone().add(u.clone().add(v).divideScalar(3))});
    }
    for(let i=0;i<far.i.length;i+=3){
      const ids=far.i.slice(i,i+3),q=ids.map(Q),mid=q[0].clone().add(q[1]).add(q[2]).divideScalar(3);
      const up=q[1].clone().sub(q[0]).cross(q[2].clone().sub(q[0])).normalize();
      let best=1e12,f=null;
      for(const g of faces){const d=mid.distanceTo(g.mid)+500*(1-up.dot(g.up));if(d<best){best=d;f=g}}
      const uu=f.u.dot(f.u),vv=f.v.dot(f.v),uv_=f.u.dot(f.v),D=uu*vv-uv_*uv_;
      q.forEach((p,j)=>{
        const w=p.clone().sub(f.A),m=w.dot(f.u),n=w.dot(f.v),s=(m*vv-n*uv_)/D,t=(n*uu-m*uv_)/D;
        for(let k=0;k<2;k++) fu.push(uv[f.a*2+k]+s*(uv[f.b*2+k]-uv[f.a*2+k])+t*(uv[f.c*2+k]-uv[f.a*2+k]));
        fp.push(p.x,p.y,p.z);
        fn.push(...far.n.slice(ids[j]*3,ids[j]*3+3));
      });
    }
    const n=Math.ceil((indexed-s)/shapes.length);
    if(n<1) return;
    const m=new T.InstancedMesh(make(near,uv),material,n);
    Object.assign(m.userData,{lo:make({p:fp,n:fn,i:fp.slice(0,fp.length/3).map((_,i)=>i)},fu),cell:60,far:340,hi:phone?14:26});
    for(let j=0;j<n;j++){
      const i=j*shapes.length+s;
      m.setMatrixAt(j,M.fromArray(data,i*16));
      m.setColorAt(j,tint.setHex(palette[(i*17+Math.floor(data[i*16+12]*29+data[i*16+14]*13)>>>0)%palette.length]));
    }
    m.castShadow=m.receiveShadow=true;
    root.add(m);
  });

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
