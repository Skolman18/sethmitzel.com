// Shorter ways to do what three.js does in a general way. The map is made of some hundred thousand little boxes, so each step counts.
// The results are the same to the last bit: scripts/bay-start/README.md says how that was checked.
import * as T from 'three';
// Corners of a shape taken apart into loose triangles: the same as three's own, without going number by number through untyped calls
const own=T.BufferGeometry.prototype.toNonIndexed;
T.BufferGeometry.prototype.toNonIndexed=function(){
 const ix=this.index;if(!ix||Object.keys(this.morphAttributes).length)return own.call(this);for(const k in this.attributes)if(this.attributes[k].isInterleavedBufferAttribute)return own.call(this);
 const I=ix.array,n=I.length,g=new T.BufferGeometry();
 for(const k in this.attributes){const a=this.attributes[k],s=a.itemSize,A=a.array,B=new A.constructor(n*s);
  if(s===3)for(let i=0,j=0;i<n;i++){const q=I[i]*3;B[j++]=A[q];B[j++]=A[q+1];B[j++]=A[q+2]}
  else if(s===2)for(let i=0,j=0;i<n;i++){const q=I[i]*2;B[j++]=A[q];B[j++]=A[q+1]}
  else for(let i=0,j=0;i<n;i++)for(let c=0,q=I[i]*s;c<s;c++)B[j++]=A[q+c];
  g.setAttribute(k,new T.BufferAttribute(B,s,a.normalized))}
 for(const q of this.groups)g.addGroup(q.start,q.count,q.materialIndex);return g};
// Move a shape: only additions
T.BufferGeometry.prototype.translate=function(x,y,z){const p=this.attributes.position;
 if(!p||p.isInterleavedBufferAttribute||!(p.array instanceof Float32Array)||p.itemSize!==3)return this.applyMatrix4(new T.Matrix4().makeTranslation(x,y,z));
 const A=p.array;for(let i=0;i<A.length;i+=3){A[i]+=x;A[i+1]+=y;A[i+2]+=z}p.needsUpdate=true;if(this.boundingBox!==null)this.computeBoundingBox();if(this.boundingSphere!==null)this.computeBoundingSphere();return this};
// one color for every corner
const C=new T.Color();
export const flat=(g,col)=>{C.set(col);const r=Math.fround(C.r),e=Math.fround(C.g),b=Math.fround(C.b),a=new Float32Array(g.attributes.position.count*3);for(let i=0;i<a.length;i+=3){a[i]=r;a[i+1]=e;a[i+2]=b}g.setAttribute('color',new T.BufferAttribute(a,3));return g};
// a loose box in one color, standing on y
let P0=null,N0;
export const crate=(col,x,y,z,w,h,d)=>{if(!P0){const g=new T.BoxGeometry(2,2,2).toNonIndexed();P0=g.attributes.position.array;N0=g.attributes.normal.array}
 const a=Math.fround(w/2),b=Math.fround(h/2),c=Math.fround(d/2),Y=y+h/2,p=new Float32Array(108);for(let i=0;i<108;i+=3){p[i]=P0[i]*a+x;p[i+1]=P0[i+1]*b+Y;p[i+2]=P0[i+2]*c+z}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('normal',new T.BufferAttribute(N0.slice(),3));return flat(g,col)};
export {nearby} from './near.mjs';
// how long each part of the start takes: performance.getEntriesByType('mark')
export const mark=n=>{try{performance.mark('bay '+n)}catch{}};
// The map is made in short turns. Between them the page can draw, answer and take in downloads. A turn ends at the first
// resting place after 40 ms, so a fast computer rests less often. Order and dice stay as they were: nothing else builds meanwhile
const CH=typeof MessageChannel==='function'?new MessageChannel():null,Qs=[];if(CH)CH.port1.onmessage=()=>Qs.shift()?.();
const TURNS=typeof location!=='undefined'&&/[?&]debug/.test(location.search)?window.TURNS=[]:null;
let turn=40;export const gentle=()=>{turn=8}; // once you can look around, each turn is short enough not to be seen
// lets one picture go by. A page that is out of sight draws next to none, so it doesn't wait for one longer than a tenth of a second
export const breathe=()=>new Promise(f=>{const t=setTimeout(f,100);requestAnimationFrame(()=>{clearTimeout(t);setTimeout(f,0)})});
let since=typeof performance==='object'?performance.now():0,show=null,far=0;export const onProgress=f=>{show=f};
export const pause=async(part,force)=>{if(part>far)far=part;const now=performance.now();if(TURNS)TURNS.push([part,Math.round(now)]);if(!force&&now-since<turn)return;show?.(far);await new Promise(f=>{if(turn<40)return breathe().then(f);if(CH){Qs.push(f);CH.port2.postMessage(0)}else setTimeout(f,0)});since=performance.now()};
