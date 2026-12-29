// Secondary detail for the original Bay lots. Keep the original building,
// terrain, lot boundaries and gameplay geometry as the source of truth.
window.bayHomes = function (T, root, lots, custom, grade) {
  const excluded = new Set(custom);
  const types = Array.from({length:12},()=>[]);
  lots.forEach((lot,i)=>{
    if (!excluded.has(i)) types[((i*5+Math.floor(i/7))%6)*2+(lot[4]>0?1:0)].push(lot);
  });
  const accent = new T.MeshStandardMaterial({vertexColors:true,roughness:.78});
  const cube = new T.BoxGeometry().toNonIndexed();
  const stone = new T.IcosahedronGeometry(1,0);
  const bud = new T.OctahedronGeometry(1,0);
  const color = new T.Color(), mat = new T.Matrix4(), obj = new T.Object3D();
  const greens = [0x364f2b,0x536829,0x537444,0x62773b,0x72853c];
  const trim = 0xe6e2d7, charcoal = 0x34383b, silver = 0x999b96;
  let seed=1973;
  const rand=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  const yards = yardFinish();
  const leaves = leafFinish();
  const approaches=[];
  lots.forEach(([x,z,angle,,side,length,endX,endZ],i)=>{
    if(excluded.has(i)) return;
    const co=Math.cos(angle),si=Math.sin(angle);
    const point=d=>[x+side*9.5*co+d*si,z-side*9.5*si+d*co];
    const bend=point(length-1);
    if(length>40.5) approaches.push([...point((length-1+39.5)/2),angle,length-40.5]);
    // Stop at the street edge. The last lot coordinate is the road center.
    const dx=endX-bend[0],dz=endZ-bend[1],run=Math.hypot(dx,dz);
    const start=Math.max(0,40.5-length), span=run-6.4-start;
    if(span>.35) {
      const mid=(start+span*.5)/run;
      approaches.push([bend[0]+dx*mid,bend[1]+dz*mid,Math.atan2(dx,dz),span]);
    }
  });
  approachFinish();
  types.forEach((list,id)=>{
    if (!list.length) return;
    const style=id>>1, side=id%2?1:-1, flat=style%3===0;
    const siding=style===3||style===2?charcoal:trim;
    const vertices=[],rgb=[],plants=[],coords=[];
    function part(base,x,y,z,w,h,d,tint,yaw=0,leaf=false) {
      const p=base.attributes.position;
      color.setHex(tint);
      const cos=Math.cos(yaw),sin=Math.sin(yaw);
      for(let i=0;i<p.count;i++) {
        let a=p.getX(i),b=p.getY(i),c=p.getZ(i);
        const v=leaf?1+.08*Math.sin(13*a+23*b+8*c):1;
        vertices.push(side*(x+v*(a*w*cos+c*d*sin)),y+b*h*v,z+v*(c*d*cos-a*w*sin));
        const light=leaf?.79+.41*b:1;
        rgb.push(color.r*light,color.g*light,color.b*light);
      }
    }
    const box=(...args)=>part(cube,...args);
    // Three existing openings, each with its own casing, weatherstrip,
    // recessed panels, transom lights, mullions and a pull.
    for (const center of [6.2,9.5,12.8]) {
      for(const s of [-1,1]) {
        box(center+s*1.398,1.36,35.345,.106,2.72,.14,siding);
        box(center+s*1.316,1.35,35.346,.034,2.56,.042,charcoal);
      }
      box(center,2.672,35.345,2.9,.13,.16,siding);
      box(center,.087,35.35,2.69,.066,.072,0x28292a);
      for(let j=0;j<4;j++) {
        const x=center+(j-1.5)*.619;
        box(x,2.242,35.35,.578,.355,.044,0x161d21);
        box(x,2.25,35.378,.507,.283,.024,0x526875);
        box(x,2.293,35.392,.496,.017,.01,silver);
        box(x,2.25,35.392,.018,.28,.01,silver);
      }
      for(let j=0;j<3;j++) {
        const y=.434+j*.603;
        for(const s of [-1,1]) {
          const x=center+s*.636;
          box(x,y,35.34,1.196,.477,.024,0x252629);
          box(x,y+.007,35.36,1.144,.417,.032,style%2?0x633f2a:0x44484b);
        }
      }
      box(center,.754,35.394,.216,.039,.073,0x171c1d);
    }
    for(const x of [4.63,7.85,11.15,14.34]) {
      box(x,2.23,35.335,.154,.48,.185,charcoal);
      box(x,2.23,35.424,.121,.306,.062,0xffe0a1);
      box(x,2.438,35.423,.205,.082,.155,charcoal);
    }
    // Edge flashing, downspouts, foundation course and exterior window trim.
    for(const x of [4.31,14.68]) {
      box(x,1.644,35.343,.086,3.25,.091,silver);
      box(x,.105,35.482,.103,.127,.36,silver);
    }
    box(9.5,3.346,35.345,10.55,.12,.21,siding);
    box(9.5,3.249,35.3,10.5,.038,.127,charcoal);
    box(9.5,.052,35.35,10.47,.085,.194,0x817e74);
    for(const x of [-.9,2]) for(const base of [1.1,4]) {
      box(x,base,30.627,2.12,.12,.21,trim);
      box(x,base+1.8,30.618,2.07,.088,.144,siding);
      for(const off of [-.957,.957]) box(x+off,base+.9,30.61,.077,1.8,.121,siding);
      box(x,base+.9,30.607,.046,1.8,.05,trim);
      box(x,base+1.39,30.607,1.92,.05,.051,trim);
    }
    if(flat) {
      for(const x of [-10.39,-3.61]) box(x,3.65,30.54,.12,6.35,.11,siding);
      for(let j=0;j<5;j++) box(1,3.43+j*.7,30.93,5.93,.026,.062,0x847b6e);
      box(-7,6.29,30.935,3.8,.145,.9,charcoal);
    }
    const edge=flat?35.81:36.06;
    const eave=flat?3.48:2.89;
    box(9.5,eave,edge,flat?11.6:12.12,.144,.124,siding);
    box(9.5,eave+.079,edge,flat?11.6:12.12,.028,.146,silver);
    const bayZ=flat?31.005:31.851,bayH=flat?5.4:2.6;
    for(const s of [-1,1]) {
      box(-7+s*1.59,.6+bayH/2,bayZ,.113,bayH+.14,.163,trim);
      box(-7+s*1.07,.6+bayH/2,bayZ-.028,.038,bayH,.078,charcoal);
    }
    box(-7,.575,bayZ,3.41,.139,.265,trim);
    box(-7,bayH+.64,bayZ,3.36,.133,.22,siding);
    // Battens follow the side wing; keep the glass and casing unobstructed.
    if(!flat) {
      const batten=style%2?0x886448:0xd3cabb;
      for(let i=-6;i<=6;i++){
        const x=-7+i*.58;
        if(Math.abs(i)>=3) box(x,3.49,31.72,.058,5.91,.063,batten);
        else box(x,4.94,31.72,.058,2.84,.063,batten);
      }
      box(-7,3.44,31.92,3.85,.14,.57,charcoal);
      box(-7,6.47,31.72,7.48,.11,.11,batten);
      // Painted bargeboards follow the existing gable pitch, including overhang.
      for(const sign of [-1,1]) {
        const slope=Math.atan2(4,3.75);

        const a=vertices.length;
        part(cube,-7+sign*2.275,8.222,32.521,1,1,.107,trim);
        const src=cube.attributes.position;
        for(let i=0;i<src.count;i++) {
          const x=src.getX(i)*6.67,y=src.getY(i)*.141;
          vertices[a+i*3]=side*(-7+sign*2.275+x*Math.cos(slope)+sign*y*Math.sin(slope));
          vertices[a+i*3+1]=8.222-sign*x*Math.sin(slope)+y*Math.cos(slope);
        }

      }
    }
    if (!flat) {
      box(5,11.623,25,1.65,.128,1.65,0x64615b);
      box(5,11.783,25,1.03,.214,.9,charcoal);
      box(5,11.928,25,1.27,.075,1.11,0x414141);
    }
    // Lake-side balcony and posts. Preserve the transparent railing.
    for(let j=0;j<=6;j++) box(-3.45+j*1.816,4.05,13.891,.054,1.06,.076,charcoal);
    box(2,4.573,13.89,11.09,.072,.106,charcoal);
    box(2,3.43,13.795,11.12,.2,.09,0x654932);
    for(const x of [-3,2,7]) {
      box(x,.22,14.1,.59,.44,.59,0x827b70);
      box(x,.455,14.1,.64,.074,.64,0xb1a99a);
    }
    // Foundation beds remain inside the lot, clear of the garage apron,
    // lake path, pool, and doors. Mirrored lots use mirrored plantings.
    function bed(x,z,w,d,count) {
      box(x,.022,z,w,.044,d,0x503724);
      for(let i=0;i<count;i++) {
        const a=x+w*((i+.5)/count-.5), b=z+(rand()-.5)*d*.34;
        const size=.36+rand()*.27;
        part(stone,a,size*.64,b,size*.79,size*.91,size*.79,greens[i%5],rand()*3,true);
        // Crossed sprays of individual leaves break up the silhouette.
        for(const angle of [.31,1.79,2.94]) {
          const dx=size*1.33*Math.cos(angle),dz=size*1.33*Math.sin(angle);
          for(const [u,v] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]) {
            plants.push(side*(a+(2*u-1)*dx),.024+v*size*1.94,b+(2*u-1)*dz);
            coords.push(u,v);
          }
        }
        for(let j=0;j<6;j++) {
          const px=a+(rand()-.5)*.61,pz=z+d*.33+(rand()-.5)*.125;
          part(bud,px,.115,pz,.092,.148,.095,greens[j%5],rand(),true);
          part(bud,px,.244+rand()*.038,pz,.059,.054,.058,[0xf5ebc2,0xd79b58,0xb081a6][style%3],rand());
        }
        for(let k=0;k<4;k++) {
          const r=.13+rand()*.20,angle=k*1.57+rand();
          part(stone,a+.31*Math.cos(angle),.17+rand()*.18,b+.27*Math.sin(angle),r,r*1.17,r,greens[(i+k+2)%5],angle,true);
        }
      }
      for(let i=0;i<Math.ceil(w/.32);i++)
        part(stone,x-w/2+.14+i*.32,.06,z+d*.49,.155+rand()*.044,.065+rand()*.052,.121,rand()>.5?0x92867a:0xb2a999,rand());
    }
    bed(.83,31.24,5.76,1.31,5);
    bed(-7,flat?31.71:32.48,4.52,1.15,4);
    bed(9.48,16.52,2.25,1.08,2);
    // Reverse winding for the reflected template, never the instance matrix.
    if(side<0) for(let i=0;i<vertices.length;i+=9) for(let k=0;k<3;k++){
      const a=i+k,b=a+3;
      [vertices[a],vertices[b]]=[vertices[b],vertices[a]];
      [rgb[a],rgb[b]]=[rgb[b],rgb[a]];
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    geo.computeVertexNormals();
    place(geo,accent,list,'Home trim '+id,102);
    const foliage=new T.BufferGeometry();
    foliage.setAttribute('position',new T.Float32BufferAttribute(plants,3));
    foliage.setAttribute('uv',new T.Float32BufferAttribute(coords,2));
    foliage.computeVertexNormals();
    place(foliage,leaves,list,'Planting '+id,68);
    const ground=new T.PlaneGeometry(29,29).rotateX(-Math.PI/2).translate(0,.012,25);
    if(side<0) {
      const uv=ground.attributes.uv;
      for(let i=0;i<uv.count;i++) uv.setX(i,1-uv.getX(i));
    }
    place(ground,yards,list,'Lawn and apron '+id,112);
  });
  function place(geometry,material,rows,name,far,stretch=false) {
    const mesh=new T.InstancedMesh(geometry,material,rows.length);
    mesh.name=name;
    rows.forEach(([x,z,yaw],i)=>{
      obj.rotation.y=yaw;
      obj.scale.z=stretch?rows[i][3]:1;
      obj.position.set(x,grade,z);
      obj.updateMatrix();
      mesh.setMatrixAt(i,mat.copy(obj.matrix));
    });
    mesh.receiveShadow=!material.transparent;
    mesh.castShadow=!material.transparent;
    Object.assign(mesh.userData,{cell:80,far,air:far,fwd:1});
    mesh.raycast=()=>{};
    root.add(mesh);
  }
  function leafFinish(){
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=192;
    const c=canvas.getContext('2d');
    for(let i=0;i<2300;i++){
      const a=rand()*Math.PI*2, r=Math.sqrt(rand());
      const x=Math.cos(a)*r, y=Math.sin(a)*r;
      const tone=21+rand()*19-y*11;
      c.fillStyle='hsl('+(77+rand()*33)+',39%,'+tone+'%)';
      c.beginPath();c.ellipse(96+x*87,104+y*84,2+rand()*4,1.7+rand()*1.5,a+rand(),0,Math.PI*2);c.fill();
    }
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
    return new T.MeshStandardMaterial({map,side:T.DoubleSide,alphaTest:.51,roughness:1});
  }
  function approachFinish(){
    if(!approaches.length) return;
    const canvas=document.createElement('canvas');
    canvas.width=256;canvas.height=512;
    const c=canvas.getContext('2d');
    for(let i=0;i<7600;i++){
      c.fillStyle=i%2?'#59493729':'#ffffff38';
      c.fillRect(rand()*256,rand()*512,1.4,1.3);
    }
    c.fillStyle='#554c405e';
    for(const y of [1,170,340]) c.fillRect(0,y,256,1.7);
    c.fillRect(127,0,1.35,512);
    for(const x of [66,190]) {
      const g=c.createLinearGradient(x-17,0,x+17,0);
      g.addColorStop(0,'#2b231800');g.addColorStop(.5,'#2b23181a');g.addColorStop(1,'#2b231800');
      c.fillStyle=g;c.fillRect(x-17,0,34,512);
    }
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    const geo=new T.PlaneGeometry(5.85,1).rotateX(-Math.PI/2).translate(0,.01,0);
    place(geo,new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,
      polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}),approaches,'Drive finish',100,true);
  }
  function yardFinish() {
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=1024;
    const c=canvas.getContext('2d');
    c.scale(1024/29,1024/29);c.translate(14.5,-10.5);
    // Low-contrast cut stripes stop short of the pavement on both sides.
    for(const [x,z,w,h] of [[-10.5,32.98,14.4,3.98],[-12,18,1,12],[9.4,12,3.3,4]]) {
      c.save();c.beginPath();c.rect(x,z,w,h);c.clip();
      for(let i=0;i<18;i++) {
        c.fillStyle=i%2?'rgba(40,58,18,.075)':'rgba(202,208,111,.065)';
        c.fillRect(x+i*1.04,z,1.04,h);
      }
      for(let i=0;i<1800;i++){
        c.fillStyle=i%2?'#36501f32':'#bbc37440';
        c.fillRect(x+rand()*w,z+rand()*h,.029,.065);
      }
      c.restore();
    }
    function shadow(x,z,w,h,a) {
      c.save();c.translate(x,z);c.scale(w,h);
      const g=c.createRadialGradient(0,0,0,0,0,1);
      g.addColorStop(0,'rgba(24,22,15,'+a+')');g.addColorStop(1,'rgba(24,22,15,0)');
      c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
    }
    for(let i=0;i<12;i++) shadow(-9+i,31.54,1.82,1.64,.35);
    for(const x of [-3,2,7]) shadow(x,14.1,.96,.86,.58);
    for(let i=0;i<11;i++) shadow(4.5+i,35.35,1.57,.85,.35);
    c.fillStyle='#57504177';
    for(const x of [7.85,11.15]) c.fillRect(x,35.54,.035,3.95);
    c.fillRect(4.72,37.86,9.56,.034);
    for(let i=0;i<4900;i++) {
      c.fillStyle=i%3?'#625e4d22':'#fffef73a';
      c.fillRect(4.72+rand()*9.5,35.55+rand()*3.92,.029,.035);
    }
    for(const x of [6.2,9.5,12.8]) for(const s of [-1,1])
      shadow(x+.83*s,36.6,.32,2.86,.14);
    const map=new T.CanvasTexture(canvas);
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    return new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,
      polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  }
};
