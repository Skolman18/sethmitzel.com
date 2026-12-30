import * as T from 'three';
// Bake shelf hardware as two instance batches. Package IDs and stock remain
// under the store's existing purchase, hide and restock logic.
export function fixtures(G,put){
 const pins=[],cartons=[];
 const rail=(x,y,z,w,h,d,c)=>cartons.push([x,y,z,w,h,d,c]);
 function lane(id,x,y,z,side,depth,info,peg){
   const turn=side*Math.PI/2;
   const step=info.d+.009, n=Math.max(1,Math.min(5,Math.floor((depth-.05)/step)));
   if(peg){
     const top=y+.277;
     pins.push([x+side*(depth+.036)/2,top,z,depth-.034]);
     rail(x+side*.047,top-.008,z,.015,.063,.038,0x74797e);
     rail(x+side*(depth-.002),top+.012,z,.008,.032,.009,0xcaccce);
     for(let j=0;j<n;j++)put(id,x+side*(depth-.045-j*step),top-info.h+.012,z,turn);
   }else{
     const color=[0x92382e,0xd89d3b,0x285184,0xece1c9][id%4],span=info.w+.015;
     const mid=x+side*(depth+.043)/2;
     rail(mid,y+.003,z,depth-.043,.006,span,0xc9a57a);
     for(const s of [-1,1])rail(mid,y+.036,z+s*(span/2-.002),depth-.043,.069,.004,color);
     rail(x+side*(depth-.005),y+.015,z,.007,.029,span,color);
     rail(x+side*.052,y+.05,z,.006,.098,span,0xc3a77b);
     for(let j=0;j<n;j++)put(id,x+side*(depth-.015-info.d/2-j*step),y+.006,z,turn);
   }
 }
 function finish(){
   for(let j=0;j<4;j++)for(let row=0;row<3;row++)for(let i=0;i<9;i++){
     const id=[4,5,6,7,70,71,72,73,13,14,12,2][(j*3+row+Math.floor(i/3))%12];
     const z=-1.54+j*1.82+(i-4)*.19;
     put(id,8.79,.145+row*.275,z,-Math.PI/2);
     put(id,8.866,.145+row*.275,z,-Math.PI/2);
   }
   for(const [list,geo,label] of [
    [pins,new T.CylinderGeometry(.004,.004,1,7).rotateZ(Math.PI/2),'Steel candy hooks'],
    [cartons,new T.BoxGeometry(),'Open display cartons and peg clips']
   ]){
    const mesh=new T.InstancedMesh(geo,new T.MeshStandardMaterial({metalness:list===pins?.75:.04,roughness:list===pins?.28:.65}),list.length);
    const o=new T.Object3D();
    list.forEach(([x,y,z,w,h=1,d=1,col=0xbac0c7],i)=>{
      o.position.set(x,y,z);o.scale.set(w,h,d);o.updateMatrix();
      mesh.setMatrixAt(i,o.matrix);mesh.setColorAt(i,new T.Color(col));
    });
    mesh.name=label;mesh.userData.keep=1;mesh.receiveShadow=true;G.add(mesh);
   }
 }
 return {lane,finish};
}
