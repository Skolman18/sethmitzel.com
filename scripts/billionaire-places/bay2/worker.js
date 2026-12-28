import {MeshoptSimplifier as S} from 'meshoptimizer';
// Heavy work done away from the picture, on another processor core: lighter copies of shapes, and unpacking the room lights.
// corners that share every value count as one corner
const weld=(pos,rest,N,idx)=>{const w=3+rest.reduce((a,r)=>a+r.s,0),K=new Int32Array(N*w);for(let i=0;i<N;i++){let q=i*w;for(let j=0;j<3;j++)K[q++]=Math.round(pos[i*3+j]*2000);for(const r of rest)for(let j=0;j<r.s;j++)K[q++]=Math.round(r.a[i*r.s+j]*r.k)}
 let cap=1;while(cap<N*2)cap*=2;const T=new Int32Array(cap).fill(-1),R=new Uint32Array(N);for(let i=0;i<N;i++){let h=0;for(let j=0;j<w;j++)h=Math.imul(h^K[i*w+j],0x9E3779B1)+(h>>>13)|0;h&=cap-1;for(;;){const t=T[h];if(t<0){T[h]=i;R[i]=i;break}let same=true;for(let j=0;j<w;j++)if(K[t*w+j]!==K[i*w+j]){same=false;break}if(same){R[i]=t;break}h=h+1&cap-1}}
 const n=idx?idx.length:N,I=new Uint32Array(n);for(let i=0;i<n;i++)I[i]=R[idx?idx[i]:i];return I};
const lod=async({pos,rest,al,N,idx})=>{await S.ready;S.useExperimentalFeatures=true;const I=weld(pos,rest,N,idx),t0=I.length/3,ext=S.getScale(pos,3),out=[],W=[.2,.2,.2,.2];let last=t0;
 for(const[ratio,max,fl]of[[.4,.02,['Prune']],[.12,.2,['Permissive','Prune']],[.03,.6,['Permissive','Prune']]]){const[J,e]=S.simplifyWithAttributes(I,pos,3,al,4,W,null,Math.max(12,Math.floor(t0*ratio))*3,max,fl);if(J.length/3>last*.75||J.length<24)continue;last=J.length/3;out.push([N<65536?new Uint16Array(J):J.slice(),Math.max(.0012,e*ext)])}
 return[out,out.map(o=>o[0].buffer)]};
const rooms=async({url,nx,nz})=>{const b=await createImageBitmap(await(await fetch(url)).blob(),{colorSpaceConversion:'none',premultiplyAlpha:'none'}),x=new OffscreenCanvas(b.width,b.height).getContext('2d',{willReadFrequently:true});x.drawImage(b,0,0);const D=new Uint32Array(x.getImageData(0,0,b.width,b.height).data.buffer),N=Math.round(b.width/nx),H=b.height/(nz*2)*N;
 const mk=o=>{const d=new Uint32Array(nx*nz*H);for(let k=0;k<H;k++){const cx=(k%N)*nx,cy=(k/N|0)*nz+o*b.height/2;for(let z=0;z<nz;z++){const s=(cy+z)*b.width+cx;d.set(D.subarray(s,s+nx),(k*nz+z)*nx)}}for(let i=0;i<d.length;i++)d[i]|=0xff000000;return new Uint8Array(d.buffer)},A=mk(0),B=mk(1);return[{A,B,H},[A.buffer,B.buffer]]};
onmessage=async({data:{id,job,arg}})=>{try{const[r,t]=await(job==='lod'?lod:rooms)(arg);postMessage({id,r},t)}catch(e){postMessage({id,e:String(e)})}};
