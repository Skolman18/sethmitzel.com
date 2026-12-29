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
          vec2 uvP=vec2(.5+atan(ray.x,-ray.z)/6.2831853,.5+asin(clamp(ray.y,0.,1.))/3.14159265);
          float k=strength*(1.-.65*ray.y);
          light+=texture2D(panorama,uvP,3.).rgb*k;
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

  // Local-only Mundus preview. No model, external requests or uploaded photos.
  if (new URLSearchParams(location.search).get("mundus") !== "gas") return;
  const picker = document.createElement("input");
  picker.type = "file";
  picker.accept = "image/png";
  picker.setAttribute("aria-label", "Mundus gas station panorama.png");
  picker.style.cssText = "position:fixed;top:70px;left:12px;z-index:99999;background:white;color:black;padding:8px;max-width:75vw";
  document.body.append(picker);
  picker.onchange = async () => {
    const file = picker.files[0];
    if (!file) return;
    picker.disabled = true;
    try {
      const image = await createImageBitmap(file);
      try {
        if (image.width !== 2*image.height) throw Error("Expected 2:1 panorama");
        const small = document.createElement("canvas");
        small.width = 1024;
        small.height = 512;
        small.getContext("2d").drawImage(image,0,0,1024,512);
        const map = new T.CanvasTexture(small);
        map.colorSpace = T.SRGBColorSpace;
        map.wrapS = T.RepeatWrapping;
        uniforms.panorama.value = map;
        uniforms.strength.value = .22;
        picker.remove();
      } finally { image.close(); }
    } catch {
      picker.value = "";
      picker.disabled = false;
      picker.setCustomValidity("Select a readable 2:1 panorama.png");
      picker.reportValidity();
      picker.onclick = () => picker.setCustomValidity("");
    }
  };
};
