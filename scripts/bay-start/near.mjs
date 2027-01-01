// Which of many spots are within r of a place, without asking all of them
export const nearby=(L,at,r)=>{const M=new Map(),k=(a,b)=>a*65536+b;for(const o of L){const[x,z]=at(o),q=k(Math.floor(x/r),Math.floor(z/r));M.has(q)?M.get(q).push(o):M.set(q,[o])}
 return(x,z,f)=>{const a=Math.floor(x/r),b=Math.floor(z/r);for(let i=-1;i<2;i++)for(let j=-1;j<2;j++){const l=M.get(k(a+i,b+j));if(l)for(const o of l)if(f(o))return true}return false}};
// Is a place inside an outline of many corners. Only the sides at that height can matter, so they are kept in rows of 10 m
const ROWS=new WeakMap();
export const inside=(x,z,P)=>{let R=ROWS.get(P);if(!R||R.n!==P.length){R=new Map();R.n=P.length;for(let i=0,j=P.length-1;i<P.length;j=i++){const a=P[i],b=P[j];for(let k=Math.floor(Math.min(a.y,b.y)/10),e=Math.floor(Math.max(a.y,b.y)/10);k<=e;k++){R.has(k)||R.set(k,[]);R.get(k).push(a.x,a.y,b.x,b.y)}}ROWS.set(P,R)}
 const L=R.get(Math.floor(z/10));let c=false;if(L)for(let i=0;i<L.length;i+=4){const ay=L[i+1],by=L[i+3];if((ay>z)!==(by>z)&&x<(L[i+2]-L[i])*(z-ay)/(by-ay)+L[i])c=!c}return c};
