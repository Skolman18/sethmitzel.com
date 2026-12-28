import * as T from 'three';
// What a bullet meets. The built-in search tests every triangle; this keeps a box round every 128 of them and only opens the boxes the bullet
// goes through, so a shot costs a few milliseconds instead of a frozen moment.
const N=128,boxes=new WeakMap(),I=new T.Matrix4(),IM=new T.Matrix4(),W=new T.Matrix4(),o=new T.Vector3(),d=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),n=new T.Vector3(),q=new T.Vector3(),S=new T.Sphere(),ray=new T.Ray();
const count=g=>(g.index?g.index.count:g.attributes.position.count)/3|0;
export const prepare=g=>{let B=boxes.get(g);if(B)return B;const P=g.attributes.position,X=g.index,t=count(g),m=Math.ceil(t/N);B=new Float32Array(m*6);const A=P.isInterleavedBufferAttribute||P.normalized?null:P.array,ix=X?X.array:null;for(let k=0;k<m;k++){let x0=1e9,y0=1e9,z0=1e9,x1=-1e9,y1=-1e9,z1=-1e9;for(let i=k*N*3,e=Math.min(t,(k+1)*N)*3;i<e;i++){const v=ix?ix[i]:i,x=A?A[v*3]:P.getX(v),y=A?A[v*3+1]:P.getY(v),z=A?A[v*3+2]:P.getZ(v);if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;if(z<z0)z0=z;if(z>z1)z1=z}B.set([x0,y0,z0,x1,y1,z1],k*6)}boxes.set(g,B);return B};
export const ready=g=>boxes.has(g);
const E=1e-6;
// org, dir: world. ok(point): false where an earlier shot already left a hole
export const cast=(L,org,dir,far,ok)=>{let best=null,D=far;ray.set(org,dir);
 const one=(m,g,M,id)=>{const s=g.boundingSphere||(g.computeBoundingSphere(),g.boundingSphere);S.copy(s).applyMatrix4(M);const cd=S.center.distanceTo(org);if(cd-S.radius>D||!ray.intersectsSphere(S))return;
  I.copy(M).invert();o.copy(org).applyMatrix4(I);d.copy(dir).transformDirection(I);const e=I.elements,k=Math.hypot(e[0]*dir.x+e[4]*dir.y+e[8]*dir.z,e[1]*dir.x+e[5]*dir.y+e[9]*dir.z,e[2]*dir.x+e[6]*dir.y+e[10]*dir.z);if(!(k>0)||!isFinite(k))return;
  const B=prepare(g),P=g.attributes.position,X=g.index,t=count(g),ma=m.material,arr=Array.isArray(ma),r0=g.drawRange.start/3,r1=Math.min(t,(g.drawRange.start+g.drawRange.count)/3),vx=1/d.x,vy=1/d.y,vz=1/d.z;
  for(let h=0;h<B.length;h+=6){const lim=D*k;let u=(B[h]-o.x)*vx,v=(B[h+3]-o.x)*vx,lo=Math.min(u,v),hi=Math.max(u,v);u=(B[h+1]-o.y)*vy;v=(B[h+4]-o.y)*vy;lo=Math.max(lo,Math.min(u,v));hi=Math.min(hi,Math.max(u,v));u=(B[h+2]-o.z)*vz;v=(B[h+5]-o.z)*vz;lo=Math.max(lo,Math.min(u,v));hi=Math.min(hi,Math.max(u,v));if(!(hi>=Math.max(lo,0)-1e-4)||lo>lim)continue;
   for(let f=Math.max(h/6*N,r0),z=Math.min((h/6+1)*N,r1);f<z;f++){const i0=X?X.getX(f*3):f*3,i1=X?X.getX(f*3+1):f*3+1,i2=X?X.getX(f*3+2):f*3+2;a.fromBufferAttribute(P,i0);b.fromBufferAttribute(P,i1).sub(a);c.fromBufferAttribute(P,i2).sub(a);
    q.crossVectors(d,c);const det=b.dot(q);if(det>-E*1e-3&&det<E*1e-3)continue;const inv=1/det;a.subVectors(o,a);const p=a.dot(q)*inv;if(p<0||p>1)continue;a.cross(b);const w=d.dot(a)*inv;if(w<0||p+w>1)continue;const l=c.dot(a)*inv/k;if(l<=.05||l>=D)continue;
    let mi=0;if(arr)for(const G of g.groups)if(f*3>=G.start&&f*3<G.start+G.count){mi=G.materialIndex;break}const mt=arr?ma[mi]:ma;if(!mt||mt.visible===false)continue;const flip=M.determinant()<0?-1:1;if(mt.side===T.FrontSide&&det*flip<0||mt.side===T.BackSide&&det*flip>0)continue;
    const pt=org.clone().addScaledVector(dir,l);if(!ok(pt))continue;D=l;n.crossVectors(b,c).normalize();best={distance:l,point:pt,object:m,face:{normal:n.clone(),materialIndex:mi},faceIndex:f,instanceId:id}}}};
 const other=new T.Raycaster(org,dir,.05,far),L2=[];
 for(const m of L){const g=m.geometry;if(!g||!g.attributes.position)continue;if(m.isBatchedMesh||g.morphAttributes.position){m.raycast(other,L2);continue}if(!m.isInstancedMesh){one(m,g,m.matrixWorld);continue}
  if(m.boundingSphere){S.copy(m.boundingSphere).applyMatrix4(m.matrixWorld);if(!ray.intersectsSphere(S))continue}for(let i=0;i<m.count;i++){m.getMatrixAt(i,IM);if(!IM.elements[0]&&!IM.elements[5]&&!IM.elements[10]&&!IM.elements[1]&&!IM.elements[2])continue;W.multiplyMatrices(m.matrixWorld,IM);one(m,g,W,i)}}
 for(const h of L2)if(h.face&&h.distance>.05&&h.distance<D&&ok(h.point)){D=h.distance;best=h}
 return best};
