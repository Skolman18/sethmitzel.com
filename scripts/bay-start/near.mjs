// Which of many spots are within r of a place, without asking all of them
export const nearby=(L,at,r)=>{const M=new Map(),k=(a,b)=>a*65536+b;for(const o of L){const[x,z]=at(o),q=k(Math.floor(x/r),Math.floor(z/r));M.has(q)?M.get(q).push(o):M.set(q,[o])}
 return(x,z,f)=>{const a=Math.floor(x/r),b=Math.floor(z/r);for(let i=-1;i<2;i++)for(let j=-1;j<2;j++){const l=M.get(k(a+i,b+j));if(l)for(const o of l)if(f(o))return true}return false}};
