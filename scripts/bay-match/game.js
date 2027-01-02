import * as T from 'three';
import {makeActor} from '../billionaire-places/bay2/look/actor.js';
import {loadGuns} from '../billionaire-places/gun/models.js';
import {makeHold,MUZZLE} from '../billionaire-places/gun/hold.js';
import {bodyEntry} from '../billionaire-places/gun/hit.mjs';
import {AT,DECK,solid} from './arena.mjs';
import {Match,GUN,LIMIT,BACK,tidy} from './rules.mjs';
import {host,guest,newCode,cleanCode} from './net.js';
import {makeDeck} from './deck.js';
import {css,html} from './screen.js';
// What one player sees of a team deathmatch: the other players, the score, the menu. gun/ and shoot.js do the shooting, rules.mjs decides.
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),TEAM=['#3f86ff','#ff5a45'],SHIRT=['#1d4fb8','#c02a1c'],WORD=['Blue','Red'],KIND=['p0','p2'],mmss=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
const keep={get(k,d){try{return localStorage.getItem('bay-match-'+k)??d}catch{return d}},set(k,v){try{localStorage.setItem('bay-match-'+k,v)}catch{}}};
export function makeMatch({W,root,cam,p,HERO,G,badger}){
 document.head.append(Object.assign(document.createElement('style'),{textContent:css}));document.body.insertAdjacentHTML('beforeend',html);
 const $=i=>document.getElementById(i),dlg=$('tdm');let on=false,S=null,M=null,tick=null,deck=null,saved=null,me=0,ph='ready',left=0,sc=[0,0],who=new Map(),down=0,hp=100,sent=0,hurtT=0,code='',win=null,first=keep.get('view','1')==='1',swap=null;
 const mag=[0,12,5,30];let load=0,av=new Map(),lib=null,tags=[];
 const mine=()=>who.get(me),team=()=>mine()?.team??0;
 // --- the others
 const body=id=>{let a=av.get(id);if(a)return a;const w=who.get(id);if(!w)return null;const A=makeActor(KIND[id%2],SHIRT[w.team]),h=makeHold({HERO:{A,behind:true},cam,root});a={id,A,h,team:w.team,at:V(),yaw:0,pitch:0,v:0,gun:0,up:false,Q:[],flash:0};if(lib)arm(a);root.add(A.o);av.set(id,a);return a},
  arm=a=>{a.h.ready(lib);badger(m=>a.h.badger(m.clone()));a.gun=0},drop=id=>{const a=av.get(id);if(a){root.remove(a.A.o);a.A.mesh?.material.dispose();av.delete(id)}};
 const pose=(a,dt,now)=>{const Q=a.Q;while(Q.length>2&&Q[1].t<=now-110)Q.shift();if(Q.length){const q=Q[0],r=Q[1]||q,k=r===q?1:Math.max(0,Math.min(1,(now-110-q.t)/Math.max(1,r.t-q.t))),L=i=>q.a[i]+(r.a[i]-q.a[i])*k;if(a.fresh||Math.hypot(L(0)-a.at.x+AT[0],L(2)-a.at.z+AT[1])>4){a.fresh=false}a.at.set(AT[0]+L(0),DECK+L(1),AT[1]+L(2));a.yaw=q.a[3]+Math.atan2(Math.sin(r.a[3]-q.a[3]),Math.cos(r.a[3]-q.a[3]))*k;a.pitch=L(4);a.v+=(L(5)-a.v)*Math.min(1,dt*10)}
  const o=a.A.o;o.visible=a.up;if(!a.up)return;o.position.copy(a.at);o.rotation.set(0,a.yaw,0);if(lib&&a.want&&a.gun!==a.want){a.gun=a.want;a.h.arm(a.gun)}a.h.state.run=a.v;a.h.tick(dt);if(a.gun)a.h.pose(a.A,a.pitch);a.A.step(dt,a.v);if(a.A.shade)a.A.shade.visible=false};
 // --- the sky over one's head: names of your own team
 const TV=V();const label=()=>{let n=0;for(const a of av.values()){if(!a.up||a.team!==team()||a.id===me)continue;TV.copy(a.at).setY(a.at.y+2.02+root.position.y);const d=TV.distanceTo(cam.position);TV.project(cam);if(TV.z>1||Math.abs(TV.x)>1.05||Math.abs(TV.y)>1.05)continue;let e=tags[n];if(!e){e=document.createElement('i');$('tdtags').append(e);tags.push(e)}n++;const t=who.get(a.id)?.n||'';if(e.textContent!==t)e.textContent=t;e.hidden=false;e.style.transform=`translate(-50%,-100%) translate(${((TV.x*.5+.5)*innerWidth).toFixed(1)}px,${((.5-TV.y*.5)*innerHeight).toFixed(1)}px) scale(${Math.max(.72,Math.min(1,12/d)).toFixed(2)})`}for(;n<tags.length;n++)tags[n].hidden=true};
 const ammo=()=>{$('tdammo').textContent=load>0?'Reloading':G.arm?mag[G.arm]+' / '+GUN[G.arm].mag:''},
  score=()=>{$('tdb').textContent=sc[0];$('tdr').textContent=sc[1];$('tdt').textContent=ph==='live'?mmss(Math.max(0,left)):ph==='ready'?'0:0'+Math.max(0,left):'0:00';$('tdbar').dataset.team=team()},
  big=(a,b='')=>{$('tdbig').hidden=!a;$('tdbig').firstElementChild.textContent=a||'';$('tdbig').lastElementChild.textContent=b},
  board=()=>{const L=[...who.values()];for(const t of[0,1]){const box=$('tdl'+t);box.replaceChildren(...L.filter(q=>q.team===t).sort((a,b)=>b.k-a.k||a.d-b.d).map(q=>{const r=document.createElement('tr');if(q.id===me)r.className='me';for(const v of[q.n+(q.bot?' (bot)':''),q.k,q.d])r.append(Object.assign(document.createElement('td'),{textContent:v}));return r}))}},
  feed=(a,b,g,head)=>{const e=document.createElement('p'),s=(w,c)=>{const q=document.createElement('b');q.textContent=w?.n||'Someone';q.style.color=w?TEAM[w.team]:'';return q},m=document.createElement('span');m.textContent=GUN[g].name+(head?', headshot':'');e.append(s(a),m,s(b));if(a?.id===me||b?.id===me)e.className='me';$('tdfeed').prepend(e);while($('tdfeed').children.length>4)$('tdfeed').lastChild.remove();setTimeout(()=>e.remove(),6000)};
 const fallen=(id,by)=>{const a=av.get(id),w=who.get(id);const q=id===me?{x:p.x,y:p.y,z:p.z,yaw:HERO.face}:a?{x:a.at.x,y:a.at.y,z:a.at.z,yaw:a.yaw}:null;if(!q)return;const d=by?V(q.x-AT[0]-by[0],0,q.z-AT[1]-by[1]).normalize():V(0,0,1);G.drop(KIND[id%2],new T.Color(SHIRT[w?.team??0]),q.x,q.y,q.z,q.yaw,d)};
 // --- what the match tells this player
 const hear=m=>{if(!on)return;if(m.t==='hi'){me=m.id;code=m.code;$('tdcode').textContent=code}
  else if(m.t==='s'&&Array.isArray(m.P)){if(ph!==m.ph&&m.ph==='live')big('');ph=m.ph;left=m.left;sc=m.sc;const now=performance.now(),seen=new Set();for(const[id,x,y,z,yaw,pitch,v,gun,h,alive]of m.P){seen.add(id);if(id===me){if(!down)hp=h;continue}const a=body(id);if(!a)continue;a.want=gun;a.Q.push({t:now,a:[x,y,z,yaw,pitch,v]});if(a.Q.length>12)a.Q.shift();a.up=!!alive}for(const id of av.keys())if(!seen.has(id))drop(id);score()}
  else if(m.t==='who'){who=new Map(m.L.map(q=>[q.id,q]));sc=m.sc;for(const a of[...av.values()])if(who.get(a.id)?.team!==a.team)drop(a.id);score();board()}
  else if(m.t==='spawn'){const a=av.get(m.id);if(m.id===me)arrive(m);else if(a){a.Q.length=0;a.fresh=true}}
  else if(m.t==='shot'&&m.id!==me){const a=av.get(m.id);if(!a||!a.up||!a.gun||!lib)return;const f=a.h.at(MUZZLE[a.gun]||MUZZLE[3],V()),to=V(AT[0]+m.to[0],DECK+m.to[1],AT[1]+m.to[2]),d=to.clone().sub(f).normalize();a.h.fire(1);G.fx.muzzle(f,d,m.gun,V(),false);G.fx.tracer(f,to,m.gun);G.snd.shot(m.gun,false,f.distanceTo(p))}
  else if(m.t==='hurt'){hp=m.hp;hurtT=.9;const a=Math.atan2(AT[0]+m.x-p.x,AT[1]+m.z-p.z)-G.yaw()-Math.PI;$('tdhit').style.transform=`rotate(${(-a).toFixed(3)}rad)`}
  else if(m.t==='kill'){const a=who.get(m.by),b=who.get(m.id);feed(a,b,m.gun,m.head);fallen(m.id,[m.x,m.z]);const r=av.get(m.id);if(r)r.up=false;sc=m.sc;score();
   if(m.id===me){down=BACK;hp=0;swap=HERO.behind;HERO.behind=true;G.take(0);big('Taken out',a?'by '+a.n:'')}else if(m.by===me){const n=['','','Double','Triple','Four in a row','Five in a row'][m.run]||(m.run>5?m.run+' in a row':'');pop(n?'+1 '+n:'+1',b?.n)}}
  else if(m.t==='phase'){ph=m.ph;if(m.ph==='over'){win=m.win;const t=team();big(m.win<0?'Tie game':m.win===t?'Your team won':'Your team lost',sc[0]+' to '+sc[1]+'. Next round in a few seconds');$('tdboard').hidden=false;G.take(0)}else if(m.ph==='ready'){win=null;$('tdboard').hidden=true}else big('')}};
 let popT=0;const pop=(a,b)=>{$('tdpop').textContent=a+(b?' '+b:'');$('tdpop').style.opacity=1;popT=1.3};
 const arrive=m=>{down=0;hp=100;load=0;mag.splice(0,4,0,GUN[1].mag,GUN[2].mag,GUN[3].mag);p.set(AT[0]+m.x,DECK,AT[1]+m.z);G.begin(p.x,p.z,p.x-Math.sin(m.yaw),p.z-Math.cos(m.yaw),DECK);if(swap!=null){HERO.behind=swap;swap=null}G.take(G.arm||last);if(ph==='ready')big(WORD[team()]+' team','First to '+LIMIT);else big('');ammo()};let last=3;
 // --- getting in and out. The world's own floor and walls step aside for the barge while a match is on
 const enter=()=>{on=true;win=null;down=0;who.clear();deck=deck||makeDeck(root);deck.visible=true;saved={at:W.at,solid:W.solid,behind:HERO.behind};const on1=(x,z)=>Math.abs(x-AT[0])<33&&Math.abs(z-AT[1])<21;W.at=(x,z,y)=>on1(x,z)?DECK:saved.at(x,z,y);W.solid=(x,z,y)=>on1(x,z)?solid(x-AT[0],z-AT[1],y==null?undefined:y-DECK):saved.solid(x,z,y);
   document.body.classList.add('match');HERO.A.back.visible=false;G.open();HERO.behind=!first;if(!lib)loadGuns('real/').then(L=>{lib=L;for(const a of av.values())arm(a)}).catch(()=>{});window.SHADE?.();$('tdview').textContent=first?'Third person':'First person';dlg.open&&dlg.close()};
 const leave=why=>{if(!on)return;on=false;tick?.terminate();tick=null;const q=S;S=M=null;q?.close();for(const id of[...av.keys()])drop(id);deck.visible=false;W.at=saved.at;W.solid=saved.solid;HERO.behind=saved.behind;HERO.A.back.visible=true;swap=null;document.body.classList.remove('match');$('tdboard').hidden=true;big('');$('tdfeed').replaceChildren();for(const e of tags)e.hidden=true;G.close();window.SHADE?.();if(why)menu(why)};
 const start=()=>{name();const c=newCode(),ids=new Map(),H=host(c,{max:7,join(from){const q=M?.join(ids.get(from)||'Player');if(!q)return;ids.set(from,q.id);H.send(from,{t:'hi',id:q.id,code:c});M.list(q.id);H.send(from,{t:'spawn',id:q.id,x:q.x,z:q.z,yaw:q.yaw})},got(from,m){const id=ids.get(from);if(!M||id==null)return;if(m.t==='name'){const q=M.P.get(id);if(q){q.name=tidy(m.n);M.list()}}else M.hear(id,m)},left(from){M?.leave(ids.get(from));ids.delete(from)},state(ok){$('tdinv').textContent=ok?'Copy invite link':'Invites are not working right now'}});
  enter();const back=id=>{for(const[f,i]of ids)if(i===id)return f};M=new Match({bots:$('tdbots').checked,tell(to,m){if(to==null){H.send(null,m);later(m)}else if(to===me)later(m);else{const f=back(to);if(f!==undefined)H.send(f,m)}}});
  S={send:m=>M?.hear(me,m),close:()=>H.close()};const q=new Match({tell(){}}).next;me=q;hear({t:'hi',id:me,code:c});M.join($('tdname').value);
  // the host's clock keeps going when this tab is behind another one
  tick=new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),50)'])));let t0=performance.now();tick.onmessage=()=>{const t=performance.now(),dt=Math.min(1.5,(t-t0)/1000);t0=t;if(!M)return;for(let d=dt;d>1e-4;d-=.05)M.step(Math.min(.05,d));const s=M.look();H.send(null,s,true);hear(s)}},
  later=m=>queueMicrotask(()=>hear(m));
 let trying=null;const go=c=>{name();c=cleanCode(c);if(c.length!==6)return say('The code has 6 letters and numbers.');if(trying)return;busy(true);say('Joining '+c+'…');trying=guest(c,{open(){const q=trying;trying=null;busy(false);enter();S={send:(m,l)=>q.send(m,l),close:()=>q.close()};q.send({t:'name',n:$('tdname').value})},got:m=>hear(m),shut(why){trying=null;busy(false);if(on){S=null;leave(why||'')}else if(why)say(why)}})};
 // --- the menu
 const say=t=>{$('tdsay').textContent=t||''},busy=v=>{for(const i of['tdgo','tdjoin'])$(i).disabled=v},name=()=>{const n=$('tdname').value=tidy($('tdname').value);keep.set('name',n);keep.set('bots',$('tdbots').checked?'1':'0')},
  link=()=>{const u=new URL(location.href);u.search='?match='+code+(new URLSearchParams(location.search).get('board')==='local'?'&board=local':'');u.hash='';return u.href};
 const menu=why=>{dlg.dataset.in=on?'1':'';$('tdh').textContent=on?'Paused':'Team deathmatch';say(why||'');if(document.pointerLockElement)document.exitPointerLock();if(!dlg.open)dlg.showModal()};
 $('tdname').value=keep.get('name','');$('tdbots').checked=keep.get('bots','1')==='1';$('tdgo').onclick=start;$('tdjoin').onclick=()=>go($('tdin').value);$('tdin').onkeydown=e=>{if(e.key==='Enter')go($('tdin').value)};$('tdname').onkeydown=e=>{if(e.key==='Enter')cleanCode($('tdin').value).length===6?go($('tdin').value):start()};
 $('tdresume').onclick=()=>dlg.close();$('tdleave').onclick=()=>{dlg.close();leave('')};$('tdx').onclick=()=>{trying?.close();dlg.close()};$('tdm1').onclick=()=>menu();
 $('tdview').onclick=()=>{first=swap!=null?!first:HERO.behind;if(swap!=null)swap=!first;else HERO.behind=!first;keep.set('view',first?'1':'0');$('tdview').textContent=first?'Third person':'First person'};
 $('tdinv').onclick=async()=>{const u=link();try{await navigator.clipboard.writeText(u);say('Link copied. Send it to your friends.')}catch{say(u)}};
 for(const t of['keydown','keyup'])dlg.addEventListener(t,e=>{if(t==='keydown')e.stopPropagation()});
 dlg.addEventListener('close',()=>{G.still();if(!on)trying?.close();else G.focus()});
 document.addEventListener('pointerlockchange',()=>{if(on&&!document.pointerLockElement&&!down&&ph!=='over'&&!dlg.open&&document.hasFocus()&&G.arm)menu()});
 $('tdplay').onclick=()=>{$('games').close();menu()};
 // came in by a friend's link: once the bay has loaded, ask for a name
 const inv=cleanCode(new URLSearchParams(location.search).get('match'));if(inv.length===6){const t=setInterval(()=>{if(document.body.classList.contains('building'))return;clearInterval(t);$('tdin').value=inv;menu('You are invited. Enter your name, then press Join.')},400)}
 return{get on(){return on},get down(){return on&&(down>0||ph==='over')},get hold(){return on&&(down>0||ph!=='live')},leave,menu,hear,get match(){return M},get state(){return{me,ph,left,sc,hp,down,who:[...who.values()],av,code,mag}},
  speed:run=>(G.aim?2.5:run?6.3:4.4)*(GUN[G.arm]?.walk??1),
  // may this gun fire now
  can(g){if(ph!=='live'||down||load>0)return false;if(mag[g]<=0){this.reload();return false}mag[g]--;ammo();return true},
  reload(){const g=G.arm;if(!g||load>0||mag[g]>=GUN[g].mag)return;load=GUN[g].load;G.snd.draw(g);ammo()},get loading(){return load>0},
  take(g){if(g)last=g;load=0;ammo()},
  fired(g,to){S?.send({t:'shot',gun:g,to:[to.x-AT[0],to.y-DECK,to.z-AT[1]].map(v=>Math.round(v*100)/100)})},
  // who stands in the way of a bullet
  aim(o,d,far){let b=null,m=far;for(const a of av.values()){if(!a.up||a.team===team())continue;const t=bodyEntry(o,d,m,a.at.x,a.at.y+root.position.y,a.at.z,1,a.v>1);if(t!=null){m=t;b=a}}if(!b)return null;const head=o.y+d.y*m-root.position.y-b.at.y>1.47;return{d:m,go:()=>S?.send({t:'hit',id:b.id,gun:G.arm,head})}},
  tab(v){if(ph!=='over')$('tdboard').hidden=!v},
  step(dt){if(!on)return;const now=performance.now();if(load>0&&(load-=dt)<=0){load=0;if(G.arm)mag[G.arm]=GUN[G.arm].mag;ammo()}
   for(const a of av.values())pose(a,dt,now);label();if(popT>0){popT-=dt;$('tdpop').style.opacity=Math.min(1,popT*2.5)}
   hurtT=Math.max(0,hurtT-dt);$('tdhit').style.opacity=Math.min(1,hurtT*1.6);$('tdred').style.opacity=down?.75:Math.max(0,(70-hp)/75).toFixed(2);
   if(down>0){down=Math.max(.01,down-dt);HERO.A.o.visible=false;$('tdbig').lastElementChild.dataset.n=Math.ceil(down)}else delete $('tdbig').lastElementChild.dataset.n;
   if(ph==='over')HERO.A.o.visible=!down;
   if(!down&&(sent-=dt)<=0){sent=.05;const r=v=>Math.round(v*100)/100;S?.send({t:'me',p:[r(p.x-AT[0]),r(p.y-DECK),r(p.z-AT[1]),r(G.yaw()),r(G.pitch()),r(G.vel()),G.arm||last]},true)}}}}
