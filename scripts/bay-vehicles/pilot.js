import * as T from 'three';

// Evaluated Blender triangles, indexed per split normal and crash panel.
// Two blocks, body and wheel. Positions are half millimetres. A wheel is
// normalized to the game's 405 mm rig radius before the suspension scales it.
export async function loadPilot(base) {
  const response = await fetch(base + 'pilot05.bin?v=1');
  if (!response.ok) throw Error('Pilot asset ' + response.status);
  const bytes = new DataView(await response.arrayBuffer());
  let offset = 0;
  function mesh() {
    const count=bytes.getUint32(offset,true), size=bytes.getUint32(offset+4,true);
    offset+=8;
    if(!count || count>65535 || size%3 || offset+count*13+size*2>bytes.byteLength)
      throw Error('Invalid Pilot geometry');
    const p=new Float32Array(count*3), n=new Float32Array(count*3);
    const c=new Float32Array(count*3), id=new Float32Array(count);
    const tint=new T.Color();
    for(let j=0;j<count;j++,offset+=13){
      for(let k=0;k<3;k++){
        p[3*j+k]=bytes.getInt16(offset+2*k,true)/2000;
        n[3*j+k]=bytes.getInt8(offset+6+k)/120;
      }
      tint.setRGB(bytes.getUint8(offset+9)/255,bytes.getUint8(offset+10)/255,
        bytes.getUint8(offset+11)/255,T.SRGBColorSpace).toArray(c,j*3);
      id[j]=bytes.getUint8(offset+12);
    }
    const faces=new Uint16Array(size);
    for(let j=0;j<size;j++,offset+=2){
      faces[j]=bytes.getUint16(offset,true);
      if(faces[j]>=count)throw Error('Invalid Pilot index');
    }
    const g=new T.BufferGeometry();
    for(const [key,a] of Object.entries({position:p,normal:n,color:c,id}))
      g.setAttribute(key,new T.BufferAttribute(a,key==='id'?1:3));
    g.setIndex(new T.BufferAttribute(faces,1));
    return g;
  }
  return {rig_honda:mesh(),wheel_honda:mesh()};
}
