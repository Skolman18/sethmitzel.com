// What stands on its own and stops him: tree trunks and people. Each is an upright post he slides around.
// Where something is planted it is put on this list, once; walking looks only at the few nearby.
//   par: the group it stands in. x, y, z: its place there. r: how thick. h: how tall. off(): true while it is not there
export const POSTS=[];
const S=8,HIM=.2;
export function makePosts(root){
 const bins=new Map();let done=0;
 const read=()=>{if(done===POSTS.length)return;root.updateMatrixWorld(true);const o=root.matrixWorld.elements;
  for(;done<POSTS.length;done++){const q=POSTS[done],e=q.par.matrixWorld.elements;q.X=e[0]*q.x+e[4]*q.y+e[8]*q.z+e[12]-o[12];q.Y=e[1]*q.x+e[5]*q.y+e[9]*q.z+e[13]-o[13];q.Z=e[2]*q.x+e[6]*q.y+e[10]*q.z+e[14]-o[14];
   const k=Math.floor(q.X/S)+','+Math.floor(q.Z/S);bins.has(k)?bins.get(k).push(q):bins.set(k,[q])}};
 // where he ends up when he would stand inside one: at its edge. null when nothing is in the way
 return(x,z,y)=>{read();for(let i=Math.floor((x-1.6)/S);i<=Math.floor((x+1.6)/S);i++)for(let j=Math.floor((z-1.6)/S);j<=Math.floor((z+1.6)/S);j++)for(const q of bins.get(i+','+j)||[]){
   if(y>q.Y+q.h-.3||y<q.Y-1.5||q.off?.())continue;const a=x-q.X,b=z-q.Z,r=q.r+HIM,d=Math.hypot(a,b);if(d<r)return d>1e-4?[q.X+a/d*r,q.Z+b/d*r]:[q.X+r,q.Z]}
  return null}}
