import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {lightAll} from '../billionaire-places/bay2/look/roomlight.js';
import {TABLE,CABINETS,DEALER,SEATS,BLOCKS,bartenderAt} from './layout.mjs';
import {batch} from './batch.mjs';
const glyph={anchor:'⚓',fish:'◆',star:'★',buoy:'●',wave:'≈',boat:'▲'};
const canvas=(w,h,paint)=>{const c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d'),w,h);const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;return map};
const text=(ctx,t,x,y,size,color='#e5d5b8')=>{ctx.fillStyle=color;ctx.font='bold '+size+'px system-ui';ctx.textAlign='center';ctx.fillText(t,x,y)};
function reelPaint(ctx,w,h,reels){ctx.fillStyle='#162a32';ctx.fillRect(0,0,w,h);text(ctx,'RIVER REELS',w/2,37,24);for(let i=0;i<3;i++){ctx.fillStyle='#e5dbc6';ctx.fillRect(13+i*124,62,110,146);text(ctx,glyph[reels[i]],68+i*124,145,58,'#31565c');text(ctx,reels[i].toUpperCase(),68+i*124,188,16,'#31565c')}text(ctx,'PRACTICE PLAY',w/2,249,17)}
function cardMap(c){return canvas(128,180,(x,w,h)=>{x.fillStyle=c?'#f8f4e9':'#2a4354';x.beginPath();x.roundRect(1,1,w-2,h-2,8);x.fill();x.strokeStyle=c?'#c9bfa9':'#b8a37c';x.lineWidth=3;x.stroke();if(c){const color=/[♥♦]/.test(c.suit)?'#a92132':'#15232a';text(x,c.rank,24,28,24,color);text(x,c.suit,64,114,63,color);text(x,c.rank,105,162,24,color)}else{for(let i=12;i<120;i+=14)for(let j=14;j<170;j+=14)text(x,'◇',i,j,12,'#d5c093')}})}
export function buildGamingRoom({r,G,seat,block}){
 const group=new T.Group();group.name='Boathouse practice gaming';G.add(group);
 for(const s of SEATS){seat(s.u,s.v,s.tu,s.tv,.62,'stool');r.seats.at(-1).game={kind:s.kind,index:s.index}}
 for(const b of BLOCKS)block(...b);
 let loading,barLoading,ready=false,mixer,barMixer,barActions=[],actions=[],screens=[],cards=[],pending=[],elapsed=0;
 const motion=()=>!window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 const loader=new GLTFLoader(),load=name=>loader.loadAsync(new URL('real/boathouse/'+name+'.glb',location.href).href);
 function place(o,u,v,ry=0){const c=o.clone(true);c.position.set(u,0,v);c.rotation.y=ry;c.traverse(n=>{if(n.isMesh){n.castShadow=true;n.receiveShadow=true}});lightAll(c);group.add(c);return c}
 function plane(w,h,map){return new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,side:T.DoubleSide}))}
 function setReels(i,reels){const t=screens[i];if(t){reelPaint(t.image.getContext('2d'),384,278,reels);t.needsUpdate=true}}
 function clear(){pending=[];for(const c of cards){group.remove(c);c.geometry.dispose();c.material.map.dispose();c.material.dispose()}cards=[]}
 function showCards(view,events=[]){
  clear();const targets=[...view.dealer.map((c,i)=>({c,u:TABLE.u-.23+i*.079,v:TABLE.v-.1})),...view.hands.flatMap((h,j)=>h.cards.map((c,i)=>({c,u:TABLE.u+(view.hands.length>1?(j===0?-.42:.42):0)-.15+i*.079,v:TABLE.v+.41})))];
  const animate=motion()&&events.some(e=>e.type==='card');
  targets.forEach(({c,u,v},i)=>{const m=plane(.071,.099,cardMap(c));m.rotation.x=-Math.PI/2;m.position.set(animate?TABLE.u+.65:u,1.012,animate?TABLE.v-.28:v);group.add(m);cards.push(m);if(animate)pending.push({m,u,v,start:i*.13})});elapsed=0;
  if(animate)for(const a of actions){a.reset();a.setLoop(T.LoopOnce,1);a.clampWhenFinished=true;a.play()}
 }
 function loadBartender(){if(barLoading)return barLoading;barLoading=load('bartender').then(asset=>{const {u,v}=bartenderAt(r.W);const actor=place(asset.scene,u,v);actor.name='Boathouse bartender';barMixer=new T.AnimationMixer(actor);barActions=asset.animations.map(c=>barMixer.clipAction(c));for(const a of barActions)a.play();if(!motion())barMixer.setTime(0);return actor}).catch(e=>{console.warn('Boathouse bartender:',e)}) ;return barLoading}
 return {get ready(){return ready},load(){loadBartender();if(loading)return loading;loading=Promise.all(['blackjack-table','slot-cabinet','gaming-stool','blackjack-dealer'].map(load)).then(([table,cab,stool,dealer])=>{
   const models=[table,cab,stool].map(m=>batch(m.scene,T,mergeGeometries));place(models[0],TABLE.u,TABLE.v);const person=place(dealer.scene,DEALER.u,DEALER.v);mixer=new T.AnimationMixer(person);actions=dealer.animations.map(a=>mixer.clipAction(a));for(const s of SEATS)place(models[2],s.u,s.v,s.ry);
   CABINETS.forEach(({u,v},i)=>{place(models[1],u,v,-Math.PI/2);const map=canvas(384,278,(x,w,h)=>reelPaint(x,w,h,['fish','anchor','wave']));screens.push(map);const mesh=plane(.60,.43,map);mesh.rotation.y=-Math.PI/2;mesh.position.set(u-.332,1.48,v);group.add(mesh)});ready=true
  }).catch(e=>{console.warn('Boathouse gaming assets:',e);loading=null});return loading},tick(dt){if(motion())barMixer?.update(dt);if(!ready)return;mixer?.update(dt);elapsed+=dt;pending=pending.filter(p=>{const k=Math.min(1,Math.max(0,(elapsed-p.start)/.28));p.m.position.set(T.MathUtils.lerp(TABLE.u+.65,p.u,k),1.012+Math.sin(k*Math.PI)*.04,T.MathUtils.lerp(TABLE.v-.28,p.v,k));return k<1})},showCards,setReels,clear}
}
