import * as T from 'three';
// Lighter copies of anything that is repeated, worked out on another processor core (worker.js) while you are already looking
// around. A copy shares the corners of the original and only lists fewer triangles. It knows how far its surface strays from the
// original (err, in metres), so it is used once that is smaller than a dot on the screen.
let W=null,id=0;const wait=new Map();
export const away=(job,arg,give)=>new Promise((ok,no)=>{if(!W){W=new Worker('work.js?v=139');W.onmessage=({data:{id,r,e}})=>{const q=wait.get(id);wait.delete(id);if(q)e?q[1](e):q[0](r)};W.onerror=e=>{for(const q of wait.values())q[1](e.message);wait.clear()}}wait.set(++id,[ok,no]);W.postMessage({id,job,arg},give||[])});
export const tris=g=>(g.index?g.index.count:g.attributes.position.count)/3;
const known=new WeakMap(),jobs=[];let busy=0;
const flat=(a,n=a.itemSize)=>{const N=a.count,o=new Float32Array(N*n);for(let i=0;i<N;i++)for(let j=0;j<n;j++)o[i*n+j]=a.getComponent(i,j);return o};
const next=()=>{while(busy<2&&jobs.length){const g=jobs.shift(),P=g.attributes.position,N=P.count,C=g.attributes.color,D=g.attributes.id||g.attributes.mt,pos=flat(P,3),rest=[],al=new Float32Array(N*4);for(const k in g.attributes)if(!/^(position|cab)$/.test(k)&&g.attributes[k].count===N&&!/^skin/.test(k))rest.push({a:flat(g.attributes[k]),s:g.attributes[k].itemSize,k:k==='uv'?2000:60});
  for(let i=0;i<N;i++){if(C){al[i*4]=C.getX(i);al[i*4+1]=C.getY(i);al[i*4+2]=C.getZ(i)}if(D)al[i*4+3]=D.getX(i)%16/4}
  busy++;away('lod',{pos,rest,al,N,idx:g.index?g.index.array.slice():null},[pos.buffer,al.buffer,...rest.map(r=>r.a.buffer)]).then(L=>{const out=L.map(([I,err])=>{const q=new T.BufferGeometry();for(const k in g.attributes)q.setAttribute(k,g.attributes[k]);q.setIndex(new T.BufferAttribute(I,1));if(g.groups.length)q.addGroup(0,I.length,g.groups[0].materialIndex);if(!g.boundingSphere)g.computeBoundingSphere();q.boundingSphere=g.boundingSphere;q.boundingBox=g.boundingBox;known.set(q,null);return{geo:q,err}});const f=known.get(g);known.set(g,out.length?out:null);if(out.length)for(const c of f)c(out)},e=>{console.log('light copy',e);known.set(g,null)}).finally(()=>{busy--;setTimeout(next,0)})}};
// calls back with the lighter copies, best first, once there are any. A shape that is light already never calls
export const lods=(g,f)=>{const q=known.get(g);if(q===null)return;if(Array.isArray(q)&&q.length&&q[0].geo){f(q);return}if(q){q.push(f);return}if(tris(g)<70||g.morphAttributes.position||g.isInstancedBufferGeometry||g.groups.length>1||g.drawRange.count!==Infinity||g.attributes.position.count>70000){known.set(g,null);return}known.set(g,[f]);jobs.push(g);next()};
window.LODS={get left(){return jobs.length+busy},tris};
