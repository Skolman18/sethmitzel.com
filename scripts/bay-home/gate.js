// The two garage doors. Their pieces are taken out of the finished house as it loads, and bent round the tracks as they roll up.
import * as T from 'three';
import {F,DOORS} from './where.js';
const H0=7.6,R=1,ROLL=9.2,Q=Math.PI/2;
export function gates(){
 const D=['gate0','gate1'].map(n=>({n,u0:DOORS[n][0],u1:DOORS[n][1],v:DOORS[n][2],V:[]}));
 // L: the groups of one part. A piece that belongs to a door is left out of the house and kept here
 const take=({k,L,p,no,l,c,m,ix,ft})=>{let a=0,b=0;for(const[,name,nv,ni]of L){const door=k==='out|'&&(name==='gdoor'||name==='gline'),rib=k==='in|'&&name==='zinc';
   if(door||rib)for(let i=b;i<b+ni;i+=3){const t=[ix[i],ix[i+1],ix[i+2]],P=t.map(q=>[p[q*4+2]*ft,p[q*4]*ft,p[q*4+1]*ft]),d=D.find(d=>P.every(q=>q[0]>d.u0-.03&&q[0]<d.u1+.03&&q[1]>d.v-.1&&q[1]<d.v+.2));
     if(!d||rib&&!P.every(q=>q[1]>d.v+.1&&Math.abs((q[2]-1.54+.8)%1.6-.8)<.06))continue;
     const V=t.map((q,j)=>[...P[j],no[q*4+2]/127,no[q*4]/127,no[q*4+1]/127,door?.72:l[q*2]/255,door?0:l[q*2+1]/255,/* the groove round each panel sits in its own shade */...[0,1,2,3].map(z=>c[q*4+z]/255*(name==='gdoor'&&z<3&&P[j][1]>d.v+.01&&P[j][1]<d.v+.06?.12:1)),...[0,1,2,3].map(z=>m[q*4+z]/255)]);ix[i+1]=ix[i+2]=ix[i];
     // tall pieces are cut up, so they can bend
     const cut=(A,B,C)=>{const E=[[A,B,C],[B,C,A],[C,A,B]].sort((x,y)=>Math.abs(y[0][2]-y[1][2])-Math.abs(x[0][2]-x[1][2]))[0];if(Math.abs(E[0][2]-E[1][2])<.5)return d.V.push(A,B,C);const M=E[0].map((x,i)=>(x+E[1][i])/2);cut(E[0],M,E[2]);cut(M,E[1],E[2])};cut(...V)}
   a+=nv;b+=ni}};
 const build=(G,mat,step)=>{for(const d of D){const n=d.V.length,g=new T.BufferGeometry(),arr=(s,i)=>{const o=new Float32Array(n*s);d.V.forEach((v,q)=>{for(let j=0;j<s;j++)o[q*s+j]=v[i+j]});return new T.BufferAttribute(o,s)};
   g.setAttribute('position',new T.BufferAttribute(new Float32Array(n*3),3));g.setAttribute('normal',new T.BufferAttribute(new Float32Array(n*3),3));g.setAttribute('aL',arr(2,6));g.setAttribute('aC',arr(4,8));g.setAttribute('aM',arr(4,12));
   d.o=new T.Mesh(g,mat);d.o.scale.setScalar(step);d.s=F/step;d.o.userData.keep=d.o.userData.move=1;d.o.frustumCulled=false;d.o.castShadow=d.o.receiveShadow=true;G.add(d.o);pose(d.n,0);
   // the sill, sides and top the door used to hide
   for(const[c,a,b,e,f,y0,y1]of[['#8b8780',d.u0-.1,d.u1+.1,-.3,.45,-.2,.02],['#cfccc5',d.u0-.06,d.u0+.015,-.1,.42,0,8.05],['#cfccc5',d.u1-.015,d.u1+.06,-.1,.42,0,8.05],['#cfccc5',d.u0,d.u1,-.1,.42,7.985,8.06]]){const o=new T.Mesh(new T.BoxGeometry((f-e)*F,(y1-y0)*F,(b-a)*F),new T.MeshStandardMaterial({color:c,roughness:.9,name:'sill'}));o.position.set((d.v+(e+f)/2)*F,(y0+y1)/2*F,(a+b)/2*F);o.userData.keep=1;o.receiveShadow=true;G.add(o)}}};
 const pose=(n,k)=>{const d=D.find(d=>d.n===n);if(!d?.o)return;const e=k*k*(3-2*k)*ROLL,P=d.o.geometry.attributes.position,N=d.o.geometry.attributes.normal;
  d.V.forEach((q,i)=>{const s=q[2]+e,a=Math.max(0,Math.min(Q,(s-H0)/R)),c=Math.cos(a),z=Math.sin(a),off=q[1]-d.v,v=R*(1-c)+Math.max(0,s-H0-R*Q)+off*c,h=Math.min(s,H0)+R*z-off*z;P.setXYZ(i,(d.v+v)*d.s,h*d.s,q[0]*d.s);N.setXYZ(i,q[4]*c+q[5]*z,q[5]*c-q[4]*z,q[3])});P.needsUpdate=N.needsUpdate=true};
 return{take,build,pose,D}}
