import * as T from 'three';
import {extra,material,foot} from './people.js';
// The Boathouse bartender. One continuous body on the same bones as everyone else, moved by the same captured motion: he works
// behind the bar, and every so often looks up, talks or shifts his weight. Built by the scripts in look/bartender/.
const BUSY='till',ELSE=['idle1','talk0','idle2','talk1'],FADE=.9,REST=[7,5,9,6];
export async function makeBartender(){
 const o=new T.Group();o.name='Boathouse bartender';o.userData.move=1;
 const {w,C}=await extra('bartender'),pt={value:0},solo={value:new T.Vector4(0,0,C.idle1[1],C.idle1[2])},busy=C[BUSY],shirt=new T.Color('#3a3a40');
 const levels=w.g.map((g,l)=>{const m=material(w,{solo,inside:true,blink:!l}),base=m.onBeforeCompile;m.onBeforeCompile=(s,r)=>{base.call(m,s,r);s.uniforms.pt=pt;s.uniforms.clip.value[0].set(busy[1],busy[2],busy[3])};const key=m.customProgramCacheKey;m.customProgramCacheKey=()=>'bar'+key.call(m);m.userData.room=1;
  const i=new T.InstancedMesh(g,m,1);i.setMatrixAt(0,new T.Matrix4());i.setColorAt(0,shirt);i.receiveShadow=true;i.frustumCulled=false;i.visible=!l;i.userData.keep=i.userData.move=1;o.add(i);return i});
 const[g,f]=foot(),p=new T.Mesh(g,f);p.position.y=.014;p.renderOrder=1;p.userData.keep=1;o.add(p);
 // working, then something else for one turn of its clip, over and over. One fades into the other, so nothing jumps
 let n=0,t=0,on=false;const at=new T.Vector3();
 o.userData.step=(dt,eye)=>{dt=Math.min(dt,.1);pt.value+=dt;t+=dt;const c=C[ELSE[n%ELSE.length]],len=c[2]/c[3];
  if(!on&&t>REST[n%REST.length]){on=true;t=0;solo.value.z=c[1];solo.value.w=c[2]}
  if(on){solo.value.x=t*c[3];const a=Math.min(1,t/FADE,(len-t)/FADE);solo.value.y=a>0?a*a*(3-2*a):0;if(t>=len){on=false;t=0;n++;solo.value.y=0}}
  if(eye){const d=o.getWorldPosition(at).distanceTo(eye),l=d<8?0:d<20?1:2;levels.forEach((m,i)=>m.visible=i===l)}};
 o.userData.level=()=>levels.findIndex(m=>m.visible);return o}
