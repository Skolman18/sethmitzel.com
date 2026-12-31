import * as T from 'three';
import {denLight} from './denlight.js';
import {printFelt,SPOT,CARD} from './felt.js';
import {value} from './games.mjs';
import {TABLE,SEATS} from './layout.mjs';
// Blackjack as it happens on the table: cards slide out of the shoe and turn over, chips sit in the circle, and the count floats beside
// each hand. One table, so one of these. Everything is in the table's own frame: z toward the players.
const S=1.75,CW=CARD.w,CH=CARD.h,TOP=1.0035,RANK=['A','2','3','4','5','6','7','8','9','10','J','Q','K'],SUIT={'♠':0,'♥':1,'♦':2,'♣':3};
const SHOE=[.8,1.07,-.1],DISCARD=[-.84,1.06,-.25],TRAY=[0,1.09,-.36];
const paint=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t};
const ease=t=>1-(1-t)**3,smooth=t=>t*t*(3-2*t);
const CHIP={10:['#1d4c9e','#f2ead8'],50:['#b3202c','#f2ead8'],100:['#17181b','#e3c47c']},CR=.031,CT=.0058;
export const stackOf=n=>{const a=[];for(const v of[100,50,10])while(n>=v){a.push(v);n-=v}return a};
export function makeTable(){
 let G,felt,face,back,shade,deckMap,loading,dressed=false,labels,spot=0,open=false,last=0,done=null,shown=null,saved=null,staked=[];
 const cards=new Map(),leaving=[],chips=[],geo={},chipMat={};
 const outline=()=>{const r=.0045*S,w=CW/2,h=CH/2,s=new T.Shape();s.moveTo(-w+r,-h);s.lineTo(w-r,-h);s.quadraticCurveTo(w,-h,w,-h+r);s.lineTo(w,h-r);s.quadraticCurveTo(w,h,w-r,h);s.lineTo(-w+r,h);s.quadraticCurveTo(-w,h,-w,h-r);s.lineTo(-w,-h+r);s.quadraticCurveTo(-w,-h,-w+r,-h);return new T.ShapeGeometry(s,6)};
 // cell 0-51: a face, by suit then rank. 52: the back
 const cell=i=>geo[i]??=(()=>{const g=outline(),p=g.attributes.position,u=g.attributes.uv,c=i%9,r=i/9|0;for(let k=0;k<p.count;k++)u.setXY(k,(c+.004+(p.getX(k)/CW+.5)*.992)/9,1-(r+.996-(p.getY(k)/CH+.5)*.992)/6);return g})();
 const code=c=>c.rank+c.suit,index=c=>SUIT[c.suit]*13+RANK.indexOf(c.rank);
 function load(){return loading??=fetch(new URL('real/boathouse/deck.webp?v=1',location.href).href).then(r=>{if(!r.ok)throw Error('deck '+r.status);return r.blob()}).then(b=>createImageBitmap(b,{imageOrientation:'flipY'})).then(b=>{deckMap=new T.Texture(b);deckMap.flipY=false;deckMap.colorSpace=T.SRGBColorSpace;deckMap.anisotropy=16;deckMap.needsUpdate=true;face=denLight(new T.MeshStandardMaterial({map:deckMap,roughness:.42}));
   shade=new T.MeshBasicMaterial({map:paint(128,176,(x,w,h)=>{x.shadowColor='rgba(0,0,0,.95)';x.shadowBlur=15;x.shadowOffsetX=1000;x.fillStyle='#000';x.fillRect(20-1000,21,w-40,h-42)}),transparent:true,depthWrite:false,opacity:.62})}).catch(e=>{console.warn('Card faces:',e);loading=null})}
 function attach(room){G=room;felt=new T.Group();felt.name='Blackjack in play';felt.position.set(TABLE.a,0,TABLE.c);felt.rotation.y=TABLE.ry;G.add(felt)}
 // the table model arrives later: lay the printed cloth on it and put away its plain markings
 function dress(){let cloth;const plain=[];G.traverse(o=>{if(!o.isMesh)return;const n=o.material.name;if(n==='Deep forest felt')cloth=o;if(n==='Printed cream markings')plain.push(o)});if(cloth){printFelt(cloth);plain.forEach(o=>o.visible=false);dressed=true}}
 function makeCard(c){const o=new T.Group(),turn=new T.Group(),a=new T.Mesh(cell(c?index(c):52),face),b=new T.Mesh(cell(52),face),sh=new T.Mesh(new T.PlaneGeometry(CW*1.42,CH*1.30),shade.clone());a.rotation.x=-Math.PI/2;a.position.y=.0003;b.rotation.x=Math.PI/2;b.position.y=-.0003;sh.rotation.x=-Math.PI/2;sh.renderOrder=1;a.receiveShadow=b.receiveShadow=true;turn.add(a,b);o.add(turn,sh);felt.add(o);return{o,turn,a,sh,x:SHOE[0],y:SHOE[1],z:SHOE[2],ry:.35,flip:Math.PI,moves:[],up:false}}
 // a move: wait, then slide (rising a little) and turn over if asked
 const go=(k,to,wait=0,time=.36,lift=.05)=>k.moves.push({to:{...to},wait,time,lift,t:0});
 function move(k,dt){while(dt>0&&k.moves.length){const m=k.moves[0];if(m.wait>0){const w=Math.min(m.wait,dt);m.wait-=w;dt-=w;continue}m.from??={x:k.x,y:k.y,z:k.z,ry:k.ry,flip:k.flip};const w=Math.min(dt,m.time-m.t);m.t+=w;dt-=w;const p=Math.min(1,m.t/m.time),e=ease(p);for(const q of['x','y','z','ry'])if(m.to[q]!=null)k[q]=m.from[q]+(m.to[q]-m.from[q])*e;if(m.to.flip!=null)k.flip=m.from.flip+(m.to.flip-m.from.flip)*smooth(Math.max(0,Math.min(1,(p-.3)/.7)));k.rise=Math.sin(Math.PI*p)*m.lift;if(p>=1-1e-6){k.rise=0;k.moves.shift();k.up=k.flip<.1}}}
 const set=k=>{const h=Math.abs(Math.sin(k.flip))*CW*.5+(k.rise||0);k.o.position.set(k.x,k.y,k.z);k.o.rotation.y=k.ry;k.turn.position.y=h;k.turn.rotation.z=k.flip;if(k.sh){k.sh.position.set(.0015+h*.12,-.0004,.002+h*.15);k.sh.material.opacity=.62/(1+h*22);k.sh.scale.setScalar(1+h*2)}};
 const drop=k=>{felt.remove(k.o);k.sh?.geometry.dispose();k.sh?.material.dispose()};
 // where things go for the seat he is in. side: along the row, out: toward him
 const frame=()=>{const s=SEATS[spot],t=Math.atan2(-(s.a-TABLE.a),-(s.c-TABLE.c)),i=s.turn?1:0;return{t,at:(out,side=0)=>[Math.sin(t)*out+Math.cos(t)*side,Math.cos(t)*out-Math.sin(t)*side],cards:SPOT.cards[i],bet:SPOT.bet[i]}};
 // on a phone held upright the hands sit closer together
 const slim=()=>window.CAM?.aspect<1,lane=(j,n)=>n>1?(j?1:-1)*(slim()?.118:.19):0,step=(n,wide)=>Math.min(CW*1.08,(wide-CW)/Math.max(1,n-1));
 function spotFor(who,i,n,hands){if(who==='d'){const s=step(n,slim()?.38:.62);return{x:n<3?(i-.5)*CW*1.08:(i-(n-1)/2)*s,z:SPOT.dealer,ry:0}}const f=frame(),s=step(n,slim()?(hands>1?.215:.46):hands>1?.34:.56),[x,z]=f.at(f.cards,lane(who,hands)+(i-(n-1)/2)*s);return{x,z,ry:f.t}}
 // chips
 function chip(v){const[c,e]=CHIP[v];const m=chipMat[v]??=[denLight(new T.MeshStandardMaterial({roughness:.5,map:paint(512,32,(x,w,h)=>{x.fillStyle=c;x.fillRect(0,0,w,h);x.fillStyle=e;for(let i=0;i<8;i++)x.fillRect(i*64+18,0,28,h);x.fillStyle='rgba(0,0,0,.35)';x.fillRect(0,0,w,3);x.fillRect(0,h-3,w,3)})})),denLight(new T.MeshStandardMaterial({roughness:.5,map:paint(256,256,x=>{x.fillStyle=c;x.fillRect(0,0,256,256);x.translate(128,128);x.fillStyle=e;for(let i=0;i<8;i++){x.save();x.rotate(i*Math.PI/4);x.fillRect(-17,-130,34,38);x.restore()}x.strokeStyle=e;x.lineWidth=4;x.beginPath();x.arc(0,0,84,0,7);x.stroke();x.fillStyle='#f6f0e0';x.beginPath();x.arc(0,0,70,0,7);x.fill();x.fillStyle='#16181c';x.font='700 '+(v>99?58:70)+'px Georgia,serif';x.textAlign='center';x.textBaseline='middle';x.fillText(v,0,5)})}))];
  const o=new T.Group(),turn=new T.Group(),q=new T.Mesh(geo.chip??=new T.CylinderGeometry(CR,CR,CT,40),[m[0],m[1],m[1]]);q.rotation.y=Math.PI/2;q.receiveShadow=true;turn.add(q);o.add(turn);felt.add(o);return{o,turn,moves:[],flip:0}}
 function pile(n,x,z,ry,tag,from,wait=0){stackOf(n).forEach((v,i)=>{const k=chip(v),y=TOP+CT/2+i*(CT+.0002),j=i*2.4;Object.assign(k,{tag,x:from?from[0]:x,y:from?from[1]:y,z:from?from[2]:z,ry:ry+Math.sin(j)*.3});go(k,{x:x+Math.sin(j)*.0012,y,z:z+Math.cos(j)*.0012},wait+i*.03,from?.42:.01,from?.03:0);chips.push(k);set(k)})}
 const unpile=f=>{for(let i=chips.length;i--;)if(f(chips[i])){drop(chips[i]);chips.splice(i,1)}};
 const betAt=(j,n,over=0)=>{const f=frame();return f.at(f.bet+(n>1&&!slim()&&!SEATS[spot].turn?.045:0),(n>1&&!slim()?(j?.211:-.211):lane(j,n))+over)};
 function bet(n){if(!felt)return;unpile(()=>true);const f=frame(),[x,z]=betAt(0,1),[hx,hz]=f.at(f.cards+.2,.12);pile(n,x,z,f.t,'bet',[hx,TOP+.08,hz])}
 const wipe=()=>{for(const k of cards.values())drop(k);cards.clear();leaving.splice(0).forEach(drop)};
 // bring the table in line with the game, one card after another. then() runs when the last one is down
 function sync(view,then){
  if(!face||!felt){shown=view;then?.();return}
  let wait=0;const n=view.hands.length,want=[];
  const fresh=view.phase!=='idle'&&!view.hands.some(h=>h.cards.some(c=>cards.has(code(c))));
  if(fresh){for(const k of cards.values()){k.moves=[];go(k,{x:DISCARD[0],y:DISCARD[1],z:DISCARD[2],ry:0,flip:Math.PI},0,.34);leaving.push(k)}if(cards.size)wait=.3;cards.clear();unpile(()=>true);const f=frame(),[x,z]=betAt(0,1);pile(view.hands[0].bet,x,z,f.t,'bet0')}
  view.hands.forEach((h,j)=>h.cards.forEach((c,i)=>want.push({key:code(c),c,to:spotFor(j,i,h.cards.length,n),i,o:fresh?i*2:0})));
  view.dealer.forEach((c,i)=>want.push({key:c?code(c):'hole',c,to:spotFor('d',i,view.dealer.length),i,o:fresh?i*2+1:1,dealer:1}));
  want.sort((a,b)=>a.o-b.o);
  for(const w of want){let k=cards.get(w.key);const y=TOP+w.i*.0011;
   if(!k&&w.dealer&&w.i===1&&w.c&&cards.has('hole')){k=cards.get('hole');cards.delete('hole');cards.set(w.key,k);k.a.geometry=cell(index(w.c));k.c=w.c;go(k,{...w.to,y,flip:0},wait+.12,.5,.02);wait+=.62;continue}
   if(k){go(k,{...w.to,y},0,.25,0);continue}
   k=makeCard(w.c);k.c=w.c;k.who=w.dealer?'d':'p';cards.set(w.key,k);set(k);go(k,{...w.to,y,flip:w.c?0:Math.PI},wait,.46,.035);wait+=w.dealer&&!fresh?.6:.36}
  // chips: a split moves the first bet over and adds one, a double puts the same again beside it
  if(fresh)staked=[view.hands[0].bet];
  else{const f=frame(),q=f.at(f.cards+.2),hand=[q[0],TOP+.05,q[1]];if(n>staked.length){unpile(()=>true);pile(staked[0],...betAt(0,n),f.t,'bet0');pile(staked[0],...betAt(1,n),f.t,'bet1',hand);staked.push(staked[0])}
   view.hands.forEach((h,j)=>{if(h.bet>staked[j]){pile(h.bet-staked[j],...betAt(j,n,-.066),f.t,'bet'+j,hand);staked[j]=h.bet}})}
  shown=view;done=()=>{settle(view);then?.()};
 }
 function settle(view){if(view.phase!=='settled'||!view.last)return;const f=frame(),n=view.hands.length;view.last.results.forEach((r,j)=>{const net=r.returned-r.bet;if(net<0)for(const k of chips.filter(k=>k.tag==='bet'+j)){k.gone=true;go(k,{x:TRAY[0],y:TRAY[1],z:TRAY[2]},.25,.5,.04)}else if(net>0){const[x,z]=betAt(j,n,.07);pile(net,x,z,f.t,'won'+j,TRAY,.15)}})}
 // --- the counts and results, drawn by the page itself so they stay sharp however the picture is scaled
 const V=new T.Vector3(),pills=[];
 function pill(i,text,cls,x,z){labels??=(()=>{const d=document.createElement('div');d.id='bay-table';document.body.append(d);return d})();const p=pills[i]??=(()=>{const e=document.createElement('span');labels.append(e);return e})();if(p.textContent!==text)p.textContent=text;if(p.className!==cls)p.className=cls;p.hidden=!text;if(!text)return;felt.localToWorld(V.set(x,TOP,z)).project(window.CAM);p.style.left=((V.x+1)*50).toFixed(2)+'%';p.style.top=((1-V.y)*50).toFixed(2)+'%'}
 function count(){const v=shown,on=open&&v&&v.phase!=='idle'&&face,down=L=>L.filter(c=>c&&cards.get(code(c))?.up);let i=0;
  if(on){const d=down(v.dealer);if(d.length){const n=v.dealer.length,s=spotFor('d',n-1,n),over=slim()&&n>2;pill(i++,'Dealer '+value(d).total+(value(d).total>21?' bust':''),'',over?0:s.x+CW/2+.08,over?SPOT.dealer-CH/2-.03:SPOT.dealer)}
   const f=frame(),n=v.hands.length;v.hands.forEach((h,j)=>{const L=down(h.cards);if(!L.length)return;const t=value(L).total,r=!done&&v.phase==='settled'&&v.last?.results[j],net=r&&r.returned-r.bet,[x,z]=f.at(f.cards-CH/2-.026,lane(j,n));pill(i++,r?`${t}  ${r.status}${net>0?' +'+net:net<0?' −'+-net:''}`:String(t),r?net>0?'won':net<0?'lost':'even':!done&&n>1&&v.phase==='player'&&v.active===j?'on':'',x,z)})}
  while(i<pills.length)pill(i++,'','')}
 function tick(dt){if(!G)return;const now=performance.now();dt??=Math.min(.1,(now-last)/1000);last=now;if(!dressed)dress();if(!face&&!loading)load();
  let busy=false;for(const L of[cards.values(),chips,leaving])for(const k of L){if(!k.moves.length)continue;move(k,dt);set(k);if(L!==leaving&&!k.gone&&k.moves.length)busy=true}
  for(let i=leaving.length;i--;)if(!leaving[i].moves.length)drop(leaving.splice(i,1)[0]);unpile(k=>k.gone&&!k.moves.length);
  if(!busy&&done){const f=done;done=null;f()}count()}
 // --- his view: leaning over the rail and looking down at the felt
 const P=new T.Vector3(),Q=new T.Vector3();
 function camera(cam,yaw,pitch){const f=frame(),tall=cam.aspect<1,want=tall?52:41,far=SEATS[spot].turn?.05:0,[x,z]=f.at(f.cards+(tall?.3:.32)),[u,v]=f.at(f.cards-(tall?.1:.145)-far);felt.updateWorldMatrix(true,false);felt.localToWorld(P.set(x,1+(tall?1.02:.86)+far*2.4,z));felt.localToWorld(Q.set(u,1,v));cam.position.copy(P);cam.up.set(0,1,0);cam.rotation.order='YXZ';cam.lookAt(Q);cam.rotation.x=Math.max(-1.45,Math.min(.35,cam.rotation.x+pitch));cam.rotation.y+=Math.max(-1.1,Math.min(1.1,yaw));if(cam.fov!==want){saved??={};saved.fov??=cam.fov;cam.fov=want;cam.updateProjectionMatrix()}cam.updateMatrixWorld()}
 // Only the table is in view, so there is room to draw it sharper than the open world
 function sharp(on){const g=window.GFX,l=window.LOOK;if(!g||!l||innerWidth<760||window.LITE?.soft)return;if(on){saved??={};saved.g={px:g.px,samples:g.samples,s:l.s,lock:l.lock};Object.assign(g,{px:Math.max(g.px,2.2e6),samples:4});l.lock=true}else if(saved?.g){const{px,samples,lock}=saved.g;Object.assign(g,{px,samples});l.lock=lock}else return;for(const f of g.change)f();if(!on)l.s=saved.g.s,l.resize?.()}
 return{attach,load,tick,sync,bet,camera,get busy(){return!!done},get ready(){return!!face},
  enter(i){spot=i||0;open=true;shown=null;wipe();sharp(true);load()},
  leave(){if(!open)return;open=false;done=null;shown=null;wipe();unpile(()=>true);count();sharp(false);if(saved?.fov&&window.CAM){window.CAM.fov=saved.fov;window.CAM.updateProjectionMatrix()}saved=null}};
}
export const table=makeTable();
