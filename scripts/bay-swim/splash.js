import * as T from 'three';
// Drops of water thrown up by hands, feet and jumps. One small batch, drawn only while something is in the air
export function makeSplash(root){
 const N=140,at=new Float32Array(N*3).fill(-90),P=Array.from({length:N},()=>({x:0,y:-90,z:0,a:0,b:0,c:0,on:false})),g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(at,3));
 const c=document.createElement('canvas');c.width=c.height=32;const k=c.getContext('2d'),q=k.createRadialGradient(14,12,1,16,16,15);q.addColorStop(0,'#fff');q.addColorStop(.5,'rgba(236,246,248,.85)');q.addColorStop(1,'rgba(220,236,240,0)');k.fillStyle=q;k.fillRect(0,0,32,32);
 const m=new T.Points(g,new T.PointsMaterial({map:new T.CanvasTexture(c),size:.034,transparent:true,opacity:.85,depthWrite:false}));m.frustumCulled=false;m.renderOrder=5;m.visible=false;m.userData.move=m.userData.keep=1;root.add(m);let i=0,live=0;
 return{
  // n drops from a spot on the water, up to `up` metres a second
  throw(x,y,z,n,up,wide=.5){for(let j=0;j<n;j++){const o=P[i=(i+1)%N],a=Math.random()*6.283,r=Math.sqrt(Math.random()),s=up*(.35+.65*Math.random());if(!o.on)live++;Object.assign(o,{on:true,x:x+Math.cos(a)*r*wide*.4,y:y+.02,z:z+Math.sin(a)*r*wide*.4,a:Math.cos(a)*r*wide*s*.8,b:s,c:Math.sin(a)*r*wide*s*.8})}},
  step(dt,level){m.visible=live>0;if(!live)return;for(let j=0;j<N;j++){const o=P[j];if(!o.on)continue;o.b-=9.81*dt;o.x+=o.a*dt;o.y+=o.b*dt;o.z+=o.c*dt;if(o.y<level){o.on=false;live--;o.y=-90}at[j*3]=o.x;at[j*3+1]=o.y;at[j*3+2]=o.z}g.attributes.position.needsUpdate=true},
  clear(){for(const o of P)o.on=false;at.fill(-90);live=0;m.visible=false}}}
