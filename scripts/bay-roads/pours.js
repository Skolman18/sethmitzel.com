import * as T from 'three';
// Concrete with true edges: driveways, aprons, patios and walks, each poured at its real size in metres.
// uv is metres from the corner of the pour and `cut` is how far apart its joints are, so joints always run square to
// their own slab and meet its edges. A negative cut.y marks a driveway (faint wheel paths). The painted ground under
// a pour is drawn slightly small, so nothing shows past the edge.
export function pours(H){
 const v=[],uv=[],cut=[],col=[],ix=[],c=new T.Color();
 // P: four corners a b c d, going round. U: their metres
 const quad=(P,U,y,k,hex)=>{const n=v.length/3;c.set(hex);P.forEach((p,i)=>{v.push(p[0],H(p[1])+y,p[1]);uv.push(...U[i]);cut.push(...k);col.push(c.r,c.g,c.b)});
  const s=(P[1][0]-P[0][0])*(P[2][1]-P[0][1])-(P[1][1]-P[0][1])*(P[2][0]-P[0][0]);s<0?ix.push(n,n+1,n+2,n,n+2,n+3):ix.push(n,n+2,n+1,n,n+3,n+2)};
 const even=(l,s)=>l/Math.max(1,Math.round(l/s));
 return{
  // rectangle centred at u,v in a lot turned by a
  rect([x,z,a],u,w0,w,d,y,hex,s=3){const S=Math.sin(a),C=Math.cos(a),at=(p,q)=>[x+C*p+S*q,z-S*p+C*q];quad([at(u-w/2,w0-d/2),at(u+w/2,w0-d/2),at(u+w/2,w0+d/2),at(u-w/2,w0+d/2)],[[0,0],[w,0],[w,d],[0,d]],y,[even(w,s),even(d,s)],hex)},
  // a strip along a line, mitred at the bends
  strip(P,w,y,hex,s=3,drive=0){const n=P.length,D=[],L=[];for(let i=1;i<n;i++){const a=P[i][0]-P[i-1][0],b=P[i][1]-P[i-1][1],l=Math.hypot(a,b);D.push([a/l,b/l]);L.push(l)}
   const k=[even(w,s),even(L.reduce((a,b)=>a+b,0),s)*(drive?-1:1)],h=w/2,side=(i,q)=>{// tangent of half the turn at point i: how far the edge runs on past it
     if(!i||i===n-1)return 0;const a=D[i-1],b=D[i],t=Math.atan2(a[0]*b[1]-a[1]*b[0],a[0]*b[0]+a[1]*b[1]);return Math.tan(Math.max(-1.2,Math.min(1.2,t/2)))*h*q};
   // t(i,q) is measured forward along the strip: the inside of a bend is cut short, the outside runs on
   let m=0;for(let i=1;i<n;i++){const[a,b]=D[i-1],l=L[i-1],e=(j,q,o)=>[[P[j][0]-b*h*q+a*o,P[j][1]+a*h*q+b*o],[h+q*h,m+(j===i?l:0)+o]],
     A=e(i-1,-1,side(i-1,-1)),B=e(i-1,1,side(i-1,1)),C=e(i,1,-side(i,1)),E=e(i,-1,-side(i,-1));quad([A[0],B[0],C[0],E[0]],[A[1],B[1],C[1],E[1]],y,k,hex);m+=l}},
  mesh(m){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('normal',new T.Float32BufferAttribute(v.map((_,i)=>i%3===1?1:0),3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('cut',new T.Float32BufferAttribute(cut,2));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setIndex(ix);const o=new T.Mesh(g,m);o.receiveShadow=true;o.name='pours';return o}}}
