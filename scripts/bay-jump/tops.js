import * as T from 'three';
// How high the things around him are, so he can land on a table, a car, a boat or a wall and walk about on it.
// Every shape gets a small index of its level and sloping faces by where they lie, made once and a little at a time while he
// walks about. After that, a height is a look into one square of a few shapes nearby.
const NOT=/^(ground|grass|lawn|dry|bank|leaf|cotfloor|water|poolwater|pour|person|folk|foam|jet|deep|paint|sand|shore|road|lot|walk|curb|slab|farhome|bark)$/,BOOK=new WeakMap(),KEY=65536;
function book(g){let b=BOOK.get(g);if(b)return b;const p=g.attributes.position,I=g.index;if(!g.boundingBox)g.computeBoundingBox();const q=g.boundingBox,w=Math.max(q.max.x-q.min.x,q.max.z-q.min.z),n=(I?I.count:p.count)/3|0;
 b={g,p,I,n,i:0,s:w>60?1.5:Math.max(.25,w/24),bins:new Map(),wide:[],done:false};BOOK.set(g,b);return b}
// read up to `most` faces of a shape into its index
function read(b,most){const{p,I,s,bins}=b,end=Math.min(b.n,b.i+most),dr=b.g.drawRange;for(;b.i<end;b.i++){const t=b.i*3;if(t<dr.start||t>=dr.start+dr.count)continue;const a=I?I.getX(t):t,e=I?I.getX(t+1):t+1,c=I?I.getX(t+2):t+2,x0=p.getX(a),y0=p.getY(a),z0=p.getZ(a),x1=p.getX(e)-x0,y1=p.getY(e)-y0,z1=p.getZ(e)-z0,x2=p.getX(c)-x0,y2=p.getY(c)-y0,z2=p.getZ(c)-z0,D=x1*z2-z1*x2;
  // walls and slivers hold nobody
  const nx=y1*z2-z1*y2,nz=x1*y2-y1*x2;if(Math.abs(D)<1e-5||D*D<.16*(nx*nx+D*D+nz*nz))continue;const f=[x0,y0,z0,z2/D,-x2/D,-z1/D,x1/D,y1,y2];
  const l=Math.floor(Math.min(x0,x0+x1,x0+x2)/s),r=Math.floor(Math.max(x0,x0+x1,x0+x2)/s),u=Math.floor(Math.min(z0,z0+z1,z0+z2)/s),d=Math.floor(Math.max(z0,z0+z1,z0+z2)/s);if((r-l+1)*(d-u+1)>90){b.wide.push(f);continue}
  for(let j=u;j<=d;j++)for(let i=l;i<=r;i++){const k=(j+KEY/2)*KEY+i+KEY/2,L=bins.get(k);L?L.push(f):bins.set(k,[f])}}
 b.done=b.i>=b.n;return b.done}
const over=(L,x,z,y,low,best)=>{for(const f of L){const X=x-f[0],Z=z-f[2],a=X*f[3]+Z*f[4],c=X*f[5]+Z*f[6];if(a<-1e-4||c<-1e-4||a+c>1.0002)continue;const h=f[1]+a*f[7]+c*f[8];if(h<=y&&h>=low&&h>best)best=h}return best};
export function makeTops(root,skip){
 const c=new T.Vector3(),m=new T.Matrix4(),q=new T.Vector3();let L=[],X=1e9,Z=1e9,age=0;
 const add=(g,w,J)=>{const e=w.elements,up=e[5]/Math.hypot(e[4],e[5],e[6]);if(!(up>.985)||Math.abs(e[1])+Math.abs(e[9])>.2)return;const b=book(g);if(!b.done)J.todo.push(b);J.out.push([b,w.clone().invert(),e[5],e[13]])};
 // Going through everything there is takes a few milliseconds, so it is done in slices too. job: a look around that is under way
 let job=null;const begin=(x,z)=>{job={x,z,out:[],stack:[root],todo:[]}},look=(J,o)=>{if(!o.visible||o===skip)return;const M=o.material,reach=9,wx=J.x+root.position.x,wz=J.z+root.position.z;
   if(o.isMesh&&M&&!o.isSkinnedMesh&&(Array.isArray(M)||!NOT.test(M.name)&&!M.isMeshBasicMaterial&&M.isMeshStandardMaterial&&!(M.transparent&&!/glass|pane/i.test(M.name)))){const g=o.geometry;if(!g.attributes.position||g.isInstancedBufferGeometry)return;if(!g.boundingSphere)g.computeBoundingSphere();const s=g.boundingSphere,near=w=>{c.copy(s.center).applyMatrix4(w);const r=s.radius*w.getMaxScaleOnAxis()+reach;return(c.x-wx)**2+(c.z-wz)**2<r*r};
     if(o.isInstancedMesh){if(!o.boundingSphere)o.computeBoundingSphere();c.copy(o.boundingSphere.center).applyMatrix4(o.matrixWorld);const r=o.boundingSphere.radius+reach;if((c.x-wx)**2+(c.z-wz)**2<r*r)for(let i=0;i<o.count;i++){o.getMatrixAt(i,m);if(!m.elements[5])continue;m.premultiply(o.matrixWorld);if(near(m))add(g,m,J)}}
     else if(near(o.matrixWorld))add(g,o.matrixWorld,J)}
   for(const k of o.children)J.stack.push(k)};
 // ms: how long it may take. True when it is all there
 const work=ms=>{const J=job;if(!J)return true;const t=performance.now();while(J.stack.length){for(let i=0;i<40&&J.stack.length;i++)look(J,J.stack.pop());if(performance.now()-t>ms)return false}while(J.todo.length){if(read(J.todo[0],400))J.todo.shift();if(J.todo.length&&performance.now()-t>ms)return false}L=J.out;X=J.x;Z=J.z;age=performance.now();job=null;return true};
 return{
  // called every frame: get what is around him ready, a millisecond at a time
  ready(x,z){if(!job&&(Math.hypot(x-X,z-Z)>3||performance.now()-age>6000))begin(x,z);if(job)work(1)},
  // the highest level thing at x,z that is lower than y, down to `deep` below it. null where there is nothing
  at(x,z,y,deep=3){if(Math.hypot(x-X,z-Z)>7){if(!job||Math.hypot(x-job.x,z-job.z)>6)begin(x,z);work(1e9)}let best=-1e9;const wy=root.position.y;for(const[b,inv,sy,ty]of L){while(!b.done)read(b,1e5);q.set(x+root.position.x,y+wy,z+root.position.z).applyMatrix4(inv);const low=q.y-deep/sy;if(b.g.boundingBox.max.y<low||b.g.boundingBox.min.y>q.y)continue;const B=b.bins.get((Math.floor(q.z/b.s)+KEY/2)*KEY+Math.floor(q.x/b.s)+KEY/2);let h=-1e9;if(B)h=over(B,q.x,q.z,q.y,low,h);if(b.wide.length)h=over(b.wide,q.x,q.z,q.y,low,h);if(h>-1e8)best=Math.max(best,h*sy+ty-wy)}return best>-1e8?best:null}}}
