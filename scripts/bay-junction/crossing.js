// East is +x, south is +z. 48th stays two-way and Washington has two lanes each way.
import * as T from 'three';
import model from './model.json';
import {plant} from '../billionaire-places/bay2/look/plants.js';
const X=1213.6,Z=-866,abs=Math.abs,clamp=t=>Math.max(0,Math.min(1,t));
const smooth=t=>clamp(t)**2*(3-2*clamp(t));
export const center=[[1187.6,Z],[X,Z],[1251,Z]];
export const corners=[[-1,-1],[-1,1],[1,-1],[1,1]].map(([a,b])=>[X+a*5,Z+b*2,6.5]);
export const surveyed=(x,z)=>x>X-110&&x<X+96&&z>Z-92&&z<Z+40&&(x>X||z<Z);
export function tieEast(P){
 for(const p of P){
  if(p[0]>1330)break;
  const s=smooth((p[0]-1251)/79);
  p[1]=Z+(p[1]-Z)*s;
  p[2]=5.175+(p[2]-5.175)*smooth((p[0]-1251)/61);
 }
}
function pavement(x,z){
 const a=abs(x),b=abs(z);
 if(x< -26||x>37.42||b>13.6)return false;
 return b<=4.6||a<=7||(a<16&&(16-a)**2+(13.6-b)**2>=81);
}
function extent(x,z){
 if(x< -114||x>100||z< -94||z>82)return false;
 if(z< -36&&x>42||z< -44&&x<-31&&x>-54&&z< -68)return false;
 return x>=26&&x<52&&z<82||z<12||x>=-29&&x<26||x>=0&&x<86&&z<40;
}
function verge(x,z){
 const a=abs(x),b=abs(z);
 const east=5.14-2.11*smooth((x-37.4)/55);
 const west=5.135-1.22*clamp((-29.6-x)/30);
 const field=x<0?3.1:3.18;
 const shoulder=5.112-1.95*smooth((a-(x>0?19:28))/10);
 const lane=x>0?east:west;
 const y=Math.max(field,shoulder,lane-(lane-field)*smooth((b-5)/8));
 // Let the surveyed roadway and its sloping driveway sit above the grass.
 if(x>26&&x<52&&z>4)return Math.min(y,Math.max(2.8,5.08-.039*(z-4)));
 if(x>34&&b<17)return y-.86*smooth((x-34)/9)*smooth((17-b)/6);

 // A shallow swale outside the gravel shoulder, keeping the existing trail clear.
 const depth=.32*smooth((a-8)/2)*smooth((13-a)/2)*smooth((b-11)/6);
 return y-depth+.018*Math.sin(.72*x+.29*z)*smooth((a-8)/6)*smooth((b-5)/5);
}
export function floorAt(x,z){
 x-=X;z-=Z;
 if(pavement(x,z))return abs(x)<7&&abs(z)>4.6?5.185:5.225;
 if(abs(x)<7.5&&abs(z)<81)return 5.185;
 if(x>26&&z>56||!extent(x,z)||x>37.4&&abs(z)<17||x< -26&&abs(z)<7)return;
 return verge(x,z);
}
export const sink=(x,z)=>extent(x-X,z-Z)?verge(x-X,z-Z)-.47:null;
const posts=[[-16.7,6.15],[13.4,-6.4]];
export function stops(S){
 for(let i=S.length-1;i>=0;i--)if(abs(S[i].x-X)<25&&abs(S[i].z-Z)<11)S.splice(i,1);
 for(const [u,v] of posts)S.push({x:X+u,z:Z+v,y:verge(u,v),d:[-Math.sign(u),0],bd:[0,1],kind:'stop',A:u<0?'48TH AVE SW':'48TH AVE SE',B:'S WASHINGTON ST',w:4.6});
}
const hard=[...posts,...model.poles,...model.trees];
export function blocked(x,z){
 if(abs(x-X)>116||abs(z-Z)>95)return false;
 for(const [u,v,h] of hard)if(abs(x-X-u)<.85&&Math.hypot(x-X-u,z-Z-v)<(h?.20+.013*h:.38))return true;
 return false;
}
export function buildCrossing(G,M,wh,ye,std){
 const mats={road:M.road,white:wh,yellow:ye,dry:M.dry,timber:std('#67503a',{side:2}),metal:std('#848383',{side:2}),porcelain:std('#ddd8b9',{side:2}),reflector:std('#f7b135',{side:2})};
 const put=(name,p,idx,m)=>{
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(idx);
  const uv=[];for(let i=0;i<p.length;i+=3)uv.push(p[i]/5,p[i+2]/5);
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();
  const o=new T.Mesh(g,m);o.receiveShadow=true;o.name='48th '+name;G.add(o);return o;
 };
 for(const [name,[pos,index]] of Object.entries(model.meshes)){
  const p=pos.map((v,i)=>i%3===0?v+X:i%3===2?v+Z:v);
  const o=put(name,p,index,mats[name]);
  if(['road','white','yellow','dry'].includes(name)){
   const n=o.geometry.attributes.normal;
   for(let j=0;j<n.count;j++)n.setXYZ(j,0,1,0);
  }else o.castShadow=true;
 }
 // Shared vertices across the ditch and banks. Turn the perimeter down to meet the underlying terrain.
 const p=[],idx=[],ids=new Map(),edges=new Map();
 function vertex(x,z){
  const id=x+','+z;
  if(!ids.has(id)){ids.set(id,p.length/3);p.push(X+x,verge(x,z),Z+z)}
  return ids.get(id);
 }
 for(let x=-116;x<102;x+=2)for(let z=-96;z<84;z+=2){
  if(!extent(x+1,z+1))continue;
  const a=vertex(x,z),b=vertex(x+2,z),c=vertex(x+2,z+2),d=vertex(x,z+2);
  idx.push(a,d,b,b,d,c);
  for(const [i,j] of [[a,b],[b,c],[c,d],[d,a]]){
   const key=Math.min(i,j)*65536+Math.max(i,j);
   if(edges.has(key))edges.delete(key);else edges.set(key,[i,j]);
  }
 }
 for(const [i,j] of edges.values()){
  const k=p.length/3;
  for(const a of [i,j])p.push(p[3*a],-1,p[3*a+2]);
  idx.push(i,j,k,j,k+1,k);
 }
 put('verges',p,idx,M.green);
 const wires=[];
 for(let i=1;i<model.poles.length;i++){
  const x=model.poles[i-1][0],end=model.poles[i][0];
  for(const [h,offset] of [[15.34,1.42],[15.34,-1.42],[13.94,.67],[13.94,-.67]])
   for(let j=0;j<16;j++)for(const t of [j/16,(j+1)/16])wires.push(X+x+t*(end-x),h-.023*(end-x)*4*t*(1-t),Z+11.9+offset);
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(wires,3));G.add(new T.LineSegments(g,new T.LineBasicMaterial({color:'#373532'})));
 const rows=model.trees.map(([x,z,h])=>[X+x,verge(x,z)-.12,Z+z,x*1.17+z,h/22*3.5]);
 plant('cotton',rows.filter(a=>a[4]>1.9),G);
 plant('ash',rows.filter(a=>a[4]<=1.9).map(([x,y,z,a,h])=>[x,y,z,a,h*1.01]),G);
 // Short seed heads at the ditch edges, kept out of the traffic and trail envelopes.
 const blades=[],colors=[];
 let seed=4857;const rand=()=>((seed=seed*16807%2147483647)/2147483647);
 for(let i=0;i<3200;i++){
  const x=rand()*190-105,z=(rand()>.5?1:-1)*(7.1+rand()*3.8+.5*Math.cos(x*.35));
  if(abs(x)<20||x>29||x< -29&&z>0)continue;
  const h=verge(x,z),c=new T.Color(rand()<.47?'#96773e':'#98a047');
  for(let k=0;k<4;k++){
   const u=x+X+rand()*.3,v=z+Z+rand()*.3;
   blades.push(u-.026,h-.044,v,u+.026,h-.044,v,u+rand()*.2-.07,h+.13+rand()*.39,v+.1);
   colors.push(c.r*.54,c.g*.54,c.b*.54,c.r*.56,c.g*.56,c.b*.56,c.r,c.g,c.b);
  }
 }
 const grass=new T.BufferGeometry();grass.setAttribute('position',new T.Float32BufferAttribute(blades,3));grass.setAttribute('color',new T.Float32BufferAttribute(colors,3));grass.computeVertexNormals();
 const bank=new T.Mesh(grass,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:1}));bank.receiveShadow=true;G.add(bank);
}
