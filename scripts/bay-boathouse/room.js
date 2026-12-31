import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {lightAll} from '../billionaire-places/bay2/look/roomlight.js';
import {TABLE,CABINETS,DEALER,SEATS,BLOCKS,bartenderAt} from './layout.mjs';
import {buildDen} from './den.js';
import {denLightAll} from './denlight.js';
import {SYMBOLS} from './games.mjs';
import {batch} from './batch.mjs';
const glyph={anchor:'⚓',fish:'◆',star:'★',buoy:'●',wave:'≈',boat:'▲'};
const canvas=(w,h,paint)=>{const c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d'),w,h);const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;return map};
const text=(ctx,t,x,y,size,color='#e5d5b8')=>{ctx.fillStyle=color;ctx.font='bold '+size+'px system-ui';ctx.textAlign='center';ctx.fillText(t,x,y)};
function reelPaint(ctx,w,h,reels){ctx.fillStyle='#162a32';ctx.fillRect(0,0,w,h);text(ctx,'RIVER REELS',w/2,37,24);for(let i=0;i<3;i++){ctx.fillStyle='#e5dbc6';ctx.fillRect(13+i*124,62,110,146);text(ctx,glyph[reels[i]],68+i*124,145,58,'#31565c');text(ctx,reels[i].toUpperCase(),68+i*124,188,16,'#31565c')}text(ctx,'PRACTICE PLAY',w/2,249,17)}
function cardMap(c){return canvas(128,180,(x,w,h)=>{x.fillStyle=c?'#f8f4e9':'#2a4354';x.beginPath();x.roundRect(1,1,w-2,h-2,8);x.fill();x.strokeStyle=c?'#c9bfa9':'#b8a37c';x.lineWidth=3;x.stroke();if(c){const color=/[♥♦]/.test(c.suit)?'#a92132':'#15232a';text(x,c.rank,24,28,24,color);text(x,c.suit,64,114,63,color);text(x,c.rank,105,162,24,color)}else{for(let i=12;i<120;i+=14)for(let j=14;j<170;j+=14)text(x,'◇',i,j,12,'#d5c093')}})}
const motion=()=>!window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const loader=new GLTFLoader(),fetchModel=name=>loader.loadAsync(new URL('real/boathouse/'+name+'.glb',location.href).href);
const shadows=o=>o.traverse(n=>{if(n.isMesh){n.castShadow=true;n.receiveShadow=true}});
// The man behind the Boathouse counter. He stays in the dining room.
export function buildBartender({r,G}){
 let loading,mixer;
 return{load(){return loading??=fetchModel('bartender').then(asset=>{const{u,v}=bartenderAt(r.W),o=asset.scene;o.position.set(u,0,v);shadows(o);lightAll(o);o.name='Boathouse bartender';G.add(o);mixer=new T.AnimationMixer(o);for(const c of asset.animations)mixer.clipAction(c).play();if(!motion())mixer.setTime(0)}).catch(e=>{console.warn('Boathouse bartender:',e);loading=null})},tick(dt){if(motion())mixer?.update(dt)}}
}
const CARD=1.4,SPIN=[.75,1.05,1.4];
export function buildGamingRoom({r,G,seat,block}){
 const group=new T.Group();group.name='Boathouse practice gaming';G.add(group);
 for(const s of SEATS){seat(s.a,s.c,s.ta,s.tc,.62,'stool');r.seats.at(-1).game={kind:s.kind,index:s.index,spot:s.spot||0}}
 for(const b of BLOCKS)block(...b);
 const den=buildDen({G,seat});
 let loading,ready=false,mixer,actions=[],screens=[],cards=[],pending=[],elapsed=0;const spins=new Map();
 function place(o,a,c,ry=0){const q=o.clone(true);q.position.set(a,0,c);q.rotation.y=ry;shadows(q);denLightAll(q);group.add(q);return q}
 const plane=(w,h,map)=>new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,side:T.DoubleSide}));
 // the table's own frame: +z is the players' side, so the cards turn with the table
 const felt=new T.Group();felt.position.set(TABLE.a,0,TABLE.c);felt.rotation.y=TABLE.ry;group.add(felt);
 function setReels(i,reels){const t=screens[i];if(t){reelPaint(t.image.getContext('2d'),384,278,reels);t.needsUpdate=true}}
 // the reels turn and stop one after another, then done() tells the panel what came up
 function spin(i,reels,done){if(!motion()||!screens[i]){setReels(i,reels);done();return}spins.set(i,{t:0,next:0,reels,done})}
 function clear(){pending=[];for(const c of cards){felt.remove(c);c.geometry.dispose();c.material.map.dispose();c.material.dispose()}cards=[]}
 function showCards(view,events=[],spot=0){
  clear();const step=.079*CARD,row=(L,x,z,turn)=>L.map((c,i)=>{const o=(i-(L.length-1)/2)*step;return{c,x:x+Math.cos(turn)*o,z:z-Math.sin(turn)*o,turn}}),s=SEATS[spot],turn=Math.atan2(-(s.a-TABLE.a),-(s.c-TABLE.c)),n=view.hands.length;
  const targets=[...row(view.dealer,0,-.13,0),...view.hands.flatMap((h,j)=>{const side=n>1?(j?.24:-.24):0,x=Math.sin(turn)*.72,z=.05+Math.cos(turn)*.42;return row(h.cards,x+Math.cos(turn)*side,z-Math.sin(turn)*side,turn)})];
  const fresh=events.filter(e=>e.type==='card').length,animate=motion()&&fresh>0;let k=0;
  targets.forEach(({c,x,z,turn},i)=>{const m=plane(.071*CARD,.099*CARD,cardMap(c));m.rotation.set(-Math.PI/2,0,turn);m.position.set(x,1.012+i*.0004,z);felt.add(m);cards.push(m);if(animate&&fresh>=targets.length){m.position.set(.65,1.012,-.28);pending.push({m,x,z,start:k++*.13})}});elapsed=0;
  if(animate)for(const a of actions){a.reset();a.setLoop(T.LoopOnce,1);a.clampWhenFinished=true;a.play()}
 }
 return{get ready(){return ready},load(){return loading??=Promise.all(['blackjack-table','slot-cabinet','gaming-stool','blackjack-dealer'].map(fetchModel)).then(([table,cab,stool,dealer])=>{
   const models=[table,cab,stool].map(m=>batch(m.scene,T,mergeGeometries));place(models[0],TABLE.a,TABLE.c,TABLE.ry);const person=place(dealer.scene,DEALER.a,DEALER.c,DEALER.ry);mixer=new T.AnimationMixer(person);actions=dealer.animations.map(a=>mixer.clipAction(a));for(const s of SEATS)place(models[2],s.a,s.c,s.ry);
   const marquee=canvas(512,110,(x,w,h)=>{x.fillStyle='#5a1218';x.fillRect(0,0,w,h);x.strokeStyle='#e9b45c';x.lineWidth=6;x.strokeRect(8,8,w-16,h-16);x.font='700 58px Georgia,serif';x.textAlign='center';x.fillStyle='#ffdf9e';x.fillText('RIVER REELS',w/2,h*.69)});
   CABINETS.forEach(({a,c,ry})=>{place(models[1],a,c,ry);const map=canvas(384,278,(x,w,h)=>reelPaint(x,w,h,['fish','anchor','wave']));screens.push(map);const m=plane(.60,.43,map);m.rotation.y=ry;m.position.set(a,1.48,c+.332);group.add(m);const top=plane(.725,.155,marquee);top.position.set(a,1.936,c+.301);group.add(top)});ready=true
  }).catch(e=>{console.warn('Boathouse gaming assets:',e);loading=null})},
  tick(dt){den.tick();if(!ready)return;mixer?.update(dt);elapsed+=dt;
   for(const[i,s]of spins){s.t+=dt;if(s.t>=SPIN[2]){spins.delete(i);setReels(i,s.reels);s.done()}else if(s.t>=s.next){s.next=s.t+.07;setReels(i,s.reels.map((q,j)=>s.t>=SPIN[j]?q:SYMBOLS[Math.random()*SYMBOLS.length|0]))}}
   pending=pending.filter(p=>{const k=Math.min(1,Math.max(0,(elapsed-p.start)/.28));p.m.position.set(T.MathUtils.lerp(.65,p.x,k),1.012+Math.sin(k*Math.PI)*.04,T.MathUtils.lerp(-.28,p.z,k));return k<1})},showCards,setReels,spin,clear}
}
