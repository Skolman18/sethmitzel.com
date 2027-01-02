import * as T from 'three';
import {GFX,setGfx} from '../lite.js';
import {DAY,ORDER as TIMES,setDay} from './look/daytime.js';
// What is on the screen while you walk, drive and sail. One small menu button, and a short line of text beside
// whatever you can use: a key and what it does. The buttons the game already had stay in the page, unseen, and do the work,
// so every old shortcut still works.
const CSS=`
.walking #wbar{left:max(14px,env(safe-area-inset-left));top:max(14px,env(safe-area-inset-top));gap:0;z-index:16}
.walking #wbar>:not(#hudmenu):not(#tools):not(#wmph):not(#wcond){position:absolute;left:0;top:0;visibility:hidden!important;pointer-events:none}
.walking #wbar #tools.closed{display:none!important}
.walking #wbar #hudmenu{all:unset;box-sizing:border-box;width:40px;height:40px;display:grid;place-items:center;border-radius:9px;color:#fff;cursor:pointer;opacity:.82;filter:drop-shadow(0 1px 3px #000a)}
.walking #wbar #hudmenu:hover,.walking #wbar #hudmenu[aria-expanded=true]{opacity:1;background:#0b1420a8!important;color:#fff!important}
.walking #wbar #hudmenu:focus-visible{outline:2px solid #fff}
#hudmenu svg{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round}
.walking #wbar #tools:not(.closed),.walking #wspots{left:max(14px,env(safe-area-inset-left))!important;top:calc(60px + env(safe-area-inset-top))!important;gap:0;padding:6px;border:0;border-radius:10px;background:#0b1420e0!important;backdrop-filter:blur(10px);box-shadow:0 10px 34px #0006;max-height:calc(100dvh - 84px)}
.walking #wbar #tools:not(.closed){width:min(268px,calc(100vw - 28px))}
.walking #wbar #tools>button,.walking #wspots button{background:none!important;border:0;box-shadow:none;border-radius:6px;color:#fff!important;font-size:15px;font-weight:550;padding:9px 10px;min-height:42px;text-align:left}
.walking #wbar #tools>button:hover,.walking #wspots button:hover,.walking #wspots button:focus-visible{background:#ffffff1f!important;color:#fff!important}
.walking #wbar #tools #wstash::after{margin-left:auto}.atcar:not(.driving) #wbar #tools #wcar{display:none!important}
.walking #wbar #tools>button::after{border:0;background:#fff3;border-radius:4px;opacity:1}
.walking #wbar #tools #wpace{order:9;background:none;border-top:1px solid #fff2;border-radius:0;margin-top:4px;padding:6px 0 0}
.walking #wbar #tools #wpace button{color:#fff!important;background:none;border:0;box-shadow:none;width:auto;flex:1;font-size:13px;min-height:36px}
.walking #wbar #tools #wpace button[aria-pressed=true]{background:#fff!important;color:#101a28!important;border-radius:6px}
#hudgfx,#hudday{border-top:1px solid #fff2;margin-top:4px;padding:9px 10px 4px;color:#fff;font-size:15px;font-weight:550}
#hudgfx>div,#hudday>div{display:flex;gap:2px;margin:7px -4px 0;background:#ffffff1c;border-radius:9px;padding:3px}
.walking #wbar :is(#hudgfx,#hudday) button{all:unset;box-sizing:border-box;flex:1;text-align:center;font-size:13px;font-weight:600;color:#fff;min-height:34px;line-height:34px;border-radius:7px;cursor:pointer}
.walking #wbar :is(#hudgfx,#hudday) button:hover{background:#ffffff24!important;color:#fff!important}.walking #wbar :is(#hudgfx,#hudday) button:focus-visible{outline:2px solid #fff}
.walking #wbar :is(#hudgfx,#hudday) button[aria-pressed=true]{background:#fff!important;color:#101a28!important}
#hudfps{position:fixed;left:64px;top:calc(22px + env(safe-area-inset-top));z-index:14;color:#fff;font:600 14px/1.4 "Instrument Sans",system-ui,sans-serif;font-variant-numeric:tabular-nums;text-shadow:0 1px 3px #000d,0 0 10px #0009;pointer-events:none;white-space:pre}
body:not(.walking) #hudfps{display:none}@media(max-width:760px){#hudfps{left:16px;top:calc(62px + env(safe-area-inset-top))}}
#wmapb.wui{opacity:.94;box-shadow:0 2px 10px #0005;border-radius:8px}
#wmapb,#wmap{width:138px}#wmap{height:138px}
#wlabel{background:#0b1420b0!important;border:0!important;font-weight:550}
.driving #wbar #wmph{position:fixed;right:max(20px,env(safe-area-inset-right));bottom:calc(40px + env(safe-area-inset-bottom));background:none!important;border:0!important;box-shadow:none!important;padding:0;min-width:0;font-size:30px!important;font-weight:700;color:#fff;text-shadow:0 1px 3px #000c,0 0 14px #0007}
.driving #wbar #wcond:not([hidden]){position:fixed;right:max(20px,env(safe-area-inset-right));bottom:calc(80px + env(safe-area-inset-bottom));background:none;padding:0;min-height:0;font-size:15px;color:#ffb4a8;text-shadow:0 1px 3px #000c}
#wtip.wui,#wfsay,#wfish #wkit,#wfish #wlog{background:none!important;color:#fff!important;padding:0;font-weight:600;text-shadow:0 1px 3px #000d,0 0 12px #0009}
#wfsay{position:static!important;margin:0 auto!important;font-size:16px}
#wfish{bottom:calc(46px + env(safe-area-inset-bottom))!important;gap:6px}
.act,#wfbtn button{all:unset;box-sizing:border-box;display:inline-flex!important;align-items:center;gap:9px;color:#fff!important;background:none!important;font:600 17px/1.2 "Instrument Sans",system-ui,sans-serif!important;text-shadow:0 1px 3px #000d,0 0 12px #0009;cursor:pointer;white-space:nowrap;touch-action:manipulation}
#wfbtn{gap:8px 22px!important}
.act[hidden]{display:none!important}
.act kbd,#wfbtn button::before{display:none;content:attr(data-key);box-sizing:border-box;min-width:27px;height:27px;padding:0 7px;place-items:center;border-radius:5px;background:#fff6e4;color:#17202c;font:700 14px/27px "Instrument Sans",system-ui,sans-serif;text-align:center;text-shadow:none;box-shadow:0 1px 4px #0007}
#wfbtn button::after{display:none!important}
.act i{font-style:normal;font-weight:500;opacity:.86}
.act:hover span,#wfbtn button:hover{text-decoration:underline;text-underline-offset:4px}
#act{position:fixed;left:0;top:0;z-index:14;display:flex;will-change:transform,opacity;transition:opacity .14s}
#act.off{opacity:0;pointer-events:none}
#act .act{font-size:15px!important;gap:7px;text-shadow:0 1px 2px #000c,0 0 6px #0008}
#wfbtn [data-a=pole],#wfbtn [data-a=take],body:not(.atbait) #wfbtn :is([data-a=worm],[data-a=min]){display:none!important}
@media(prefers-reduced-motion:reduce){#act{transition:none}}
#act:empty,body:not(.walking) #act,.scoped #act,.shooting #act,body:has(dialog[open]) #act,body:has(#wbig:not([hidden])) #act{display:none}
#acts{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(46px + env(safe-area-inset-bottom));z-index:14;display:flex;gap:10px 24px;flex-wrap:wrap;justify-content:center;width:max-content;max-width:calc(100vw - 32px)}
body:not(.walking) #acts,.scoped #acts,.shooting #acts,body:has(dialog[open]) #acts,body:has(#wbig:not([hidden])) #acts{display:none}
#acts:not(:empty)~#wtip,body:has(#acts:not(:empty)) #wtip{display:none}
#said{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(86px + env(safe-area-inset-bottom));z-index:14;color:#fff;font:600 15px/1.3 "Instrument Sans",system-ui,sans-serif;text-shadow:0 1px 3px #000d,0 0 12px #0009;pointer-events:none;transition:opacity .25s;text-align:center;max-width:calc(100vw - 40px)}
#said:empty,body:not(.walking) #said{display:none}
/* lists of things to buy or order: folded away until you ask for them, then clear glass over the scene */
.walking :is(#bay-store,#wdeli,#waiter,#bank-panel){left:max(16px,env(safe-area-inset-left))!important;background:linear-gradient(#141c2852,#141c2870)!important;-webkit-backdrop-filter:blur(22px) saturate(1.35);backdrop-filter:blur(22px) saturate(1.35);border:1px solid #ffffff2e!important;border-radius:16px!important;box-shadow:0 12px 36px #0003,inset 0 1px 0 #ffffff24!important;color:#fff!important;padding:14px 8px 8px!important;width:min(320px,calc(100vw - 32px))!important;font-family:"Instrument Sans",system-ui,sans-serif!important;scrollbar-width:none}
.walking :is(#bay-store,#wdeli,#waiter,#bank-panel)::-webkit-scrollbar{display:none}
.walking #bay-store,.walking #wdeli{bottom:calc(46px + env(safe-area-inset-bottom))!important;max-height:min(56vh,460px)!important}
.walking :is(#bay-store,#wdeli,#waiter,#bank-panel) button{background:none!important;border:0!important;border-radius:9px!important;box-shadow:none!important;color:#fff!important;font:600 15px/1.25 "Instrument Sans",system-ui,sans-serif!important;min-height:44px;margin:0!important;padding:8px 10px!important;gap:10px;text-shadow:0 1px 2px #0006}
.walking :is(#bay-store,#wdeli,#waiter,#bank-panel) button:is(:hover,:focus-visible){background:#ffffff2b!important}
.walking #bay-store button strong{font-weight:600}
.walking #bay-store div>button+button{flex:none;width:40px!important;opacity:.65;font-size:12px!important;justify-content:center}
.walking #bay-store img{filter:drop-shadow(0 1px 3px #0005)}
.walking :is(#bay-store .primary,#wdeli .go,#wdeli [aria-pressed=true]){background:#ffffffe6!important;color:#17202c!important;text-shadow:none!important;margin-top:6px!important}
.walking :is(#bay-store,#wdeli,#waiter,#bank-panel) :is(small,p,b,.head){color:#ffffffd9!important;text-shadow:0 1px 2px #0006;margin:0!important;padding:0 10px 6px;font-weight:500}
.walking :is(#wdeli h2,#waiter strong,#bank-panel strong){padding:0 10px;font:600 18px/1.25 "Instrument Sans",system-ui,sans-serif!important;color:#fff}
.walking #wbar #tools:not(.closed),.walking #wspots{background:linear-gradient(#141c2852,#141c2878)!important;-webkit-backdrop-filter:blur(22px) saturate(1.35);backdrop-filter:blur(22px) saturate(1.35)!important;border:1px solid #ffffff2e!important;border-radius:16px!important}
.fold-store #bay-store,.fold-deli #wdeli,.fold-waiter #waiter{visibility:hidden!important;pointer-events:none!important}
@media(hover:hover) and (pointer:fine){.act kbd,#wfbtn button[data-key]::before{display:inline-block}}
@media not all and (hover:hover) and (pointer:fine){.act,#wfbtn button{min-height:44px;padding:0 14px!important;border-radius:9px;background:#0b1420a8!important}#acts{bottom:calc(196px + env(safe-area-inset-bottom))}#wfish{bottom:calc(196px + env(safe-area-inset-bottom))!important}#said{bottom:calc(250px + env(safe-area-inset-bottom))}.driving #wbar #wmph{bottom:auto;top:calc(20px + env(safe-area-inset-top));right:auto;left:66px;font-size:24px!important}.driving #wbar #wcond:not([hidden]){bottom:auto;top:calc(56px + env(safe-area-inset-top));right:auto;left:66px}.walking :is(#bay-store,#wdeli){bottom:calc(196px + env(safe-area-inset-bottom))!important;max-height:40dvh!important}}
@media(hover:hover) and (pointer:fine){.walking #wbar #tools>button{min-height:35px;padding:5px 10px}}
@media(max-width:760px){#wmapb,#wmap{width:92px}#wmap{height:92px}}
`;
// The view from the air: a small title card, one list of places, zoom, and quiet labels
const HOME=`
body:not(.walking) .top,.nav:not(#wspots),#ba,body:not(.walking) .pad button{background:linear-gradient(#ffffffa6,#ffffff80);-webkit-backdrop-filter:blur(20px) saturate(1.4);backdrop-filter:blur(20px) saturate(1.4);border:1px solid #ffffff8c;box-shadow:0 8px 28px #1220401f}
.top{padding:14px 16px 16px;border-radius:18px;width:250px}
.top a{font-size:14px;color:#26365c;padding:0}.top h1{font:600 24px/1.15 "Instrument Sans",system-ui,sans-serif;letter-spacing:-.02em;margin:4px 0 12px;color:#101a30}
.top button{display:block;width:100%;margin:0!important;min-height:42px;padding:0 12px;border:0;border-radius:10px;background:none!important;color:#18233d!important;font-size:15px!important;font-weight:600;text-align:left;cursor:pointer}
.top button:hover,.top button[aria-expanded=true]{background:#ffffffa8!important}
.top button:not(#wk),.top #rb{padding:0 12px!important;font-weight:600!important}.top button#rb{background:none!important;color:#18233d!important}.top button#rb:hover,.top button#rb[aria-pressed=true]{background:#ffffffa8!important}
.top #wk{background:#14203c!important;color:#fff!important;text-align:center;min-height:46px;margin-bottom:6px!important}.top #wk:hover{background:#24345c!important}
.nav:not(#wspots){left:calc(max(16px,env(safe-area-inset-left)) + 262px);right:auto;top:max(14px,env(safe-area-inset-top));bottom:auto;transform:none;display:grid;grid-template-columns:1fr 1fr;gap:0;width:380px;max-height:calc(100dvh - 60px);overflow:auto;padding:8px;border-radius:18px;z-index:12}
.nav:not(#wspots).shut{display:none}
.nav:not(#wspots) button{text-align:left;font-size:15px;min-height:38px;padding:0 12px;color:#18233d;border-radius:9px;overflow:hidden;text-overflow:ellipsis}
.nav:not(#wspots) button:hover{background:#ffffffa8}.nav:not(#wspots) [aria-pressed=true]{background:#14203c;color:#fff}
#ba{min-height:42px;padding:0 16px;border-radius:12px;font-size:15px;font-weight:600;color:#18233d}#ba:hover{background:#ffffffd0}
body:not(.picking) #tip{display:none}
body.picking #tip{background:#14203ccc!important;color:#fff!important;-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);bottom:calc(52px + env(safe-area-inset-bottom));border-radius:12px;font-weight:600}
#tags button{background:none;color:#fff;padding:3px 4px;font-size:13px;font-weight:650;text-shadow:0 0 3px #0a1428,0 1px 6px #0a1428d9,0 0 12px #0a142899}
#tags button::after{border:0;width:5px;height:5px;margin-left:-2.5px;border-radius:50%;background:#fff;box-shadow:0 0 4px #0a1428}
#tags button:hover{background:#14203ccc;border-radius:7px}
#load{top:auto;bottom:calc(44px + env(safe-area-inset-bottom));transform:translateX(-50%);background:#14203c99;-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);color:#fff;font-size:14px;padding:7px 14px;border-radius:99px}
body:not(.walking) .pad{top:auto;bottom:calc(46px + env(safe-area-inset-bottom));transform:none;gap:6px}
body:not(.walking) .pad button{width:42px;height:42px}
.at{background:linear-gradient(transparent,#0a142859);color:#fff;text-shadow:0 1px 2px #000a;padding-top:14px;pointer-events:none}.at b{color:#fff}
@media(hover:hover) and (pointer:fine){.pad:not(#wpad) button:nth-child(n+3){display:none}}
@media(max-width:760px){.top{width:200px;padding:12px;max-width:none}.top h1{font-size:20px;margin:2px 0 8px}.nav:not(#wspots){left:10px;right:10px;width:auto;top:auto;bottom:calc(40px + env(safe-area-inset-bottom));max-height:52dvh}}
`;
const $=id=>document.getElementById(id),up=e=>!!e&&!e.hidden;
export function setupHud(){
 const css=document.createElement('style');css.textContent=CSS+HOME;document.body.append(css);
 const bar=$('wbar'),places=$('wspots'),body=document.body;
 // --- the view from the air: every place in one list instead of a strip along the bottom
 {const nav=document.querySelector('.nav:not(#wspots)'),card=document.querySelector('.top');if(nav&&card){const b=document.createElement('button'),set=v=>{nav.classList.toggle('shut',!v);b.setAttribute('aria-expanded',v)};b.id='hud-places';b.type='button';b.textContent='Places';b.setAttribute('aria-controls','views');nav.id='views';b.onclick=()=>set(nav.classList.contains('shut'));set(false);
  card.insertBefore($('wk'),card.querySelector('button'));$('wk').after(b);b.after($('mg'));$('mg').after($('rb'));
  nav.addEventListener('click',e=>{if(e.target.closest('button'))set(false)});document.addEventListener('pointerdown',e=>{if(!nav.contains(e.target)&&!b.contains(e.target))set(false)},true);addEventListener('keydown',e=>{if(e.key==='Escape')set(false)})}}
 // --- the menu
 const tools=document.createElement('div');tools.id='tools';bar.append(tools);
 const item=(id,text,key,run)=>{const b=document.createElement('button');b.id=id;b.textContent=text;if(key)b.dataset.key=key;b.onclick=run;return b};
 const go=item('toggle-wspots','Go to a place','',()=>{shut();places.hidden=false;places.scrollTop=0;menu.setAttribute('aria-expanded','true')});
 const gfxRow=document.createElement('div');gfxRow.id='hudgfx';gfxRow.setAttribute('role','group');gfxRow.setAttribute('aria-label','Graphics');
 const cap=document.createElement('span'),row=document.createElement('div');cap.id='hudgfxn';gfxRow.append(cap,row);
 for(const[l,t]of[['auto','Auto'],['high','High'],['medium','Medium'],['low','Low']]){const b=document.createElement('button');b.type='button';b.textContent=t;b.dataset.gfx=l;b.onclick=()=>setGfx(l);row.append(b)}
 const showGfx=()=>{const now=GFX.auto?'auto':GFX.level;for(const b of row.children)b.setAttribute('aria-pressed',b.dataset.gfx===now);cap.textContent='Graphics'+(GFX.auto?': '+GFX.level[0].toUpperCase()+GFX.level.slice(1):'')};GFX.change.push(showGfx);showGfx();
 const dayRow=document.createElement('div'),days=document.createElement('div');dayRow.id='hudday';dayRow.setAttribute('role','group');dayRow.setAttribute('aria-label','Time of day');dayRow.append('Time of day',days);
 for(const[l,t]of TIMES){const b=document.createElement('button');b.type='button';b.textContent=t;b.dataset.day=l;b.onclick=()=>setDay(l);days.append(b)}
 const showDay=()=>{for(const b of days.children)b.setAttribute('aria-pressed',b.dataset.day===DAY.at)};DAY.change.push(showDay);showDay();
 // frames a second, averaged over the last second, and the slowest one in it
 const fps=document.createElement('div');fps.id='hudfps';fps.hidden=true;fps.setAttribute('aria-hidden','true');body.append(fps);
 const fpsBtn=item('hud-fps','Show frame rate','',()=>{fps.hidden=!fps.hidden;fpsBtn.textContent=fps.hidden?'Show frame rate':'Hide frame rate';if(!fps.hidden){let n=0,t0=performance.now(),last=t0,worst=0;fps.textContent='…';requestAnimationFrame(function f(t){if(fps.hidden)return;worst=Math.max(worst,t-last);last=t;n++;if(t-t0>=1000){fps.textContent=Math.round(n*1000/(t-t0))+' fps  ·  slowest '+Math.round(worst)+' ms  ·  '+GFX.level;n=0;t0=t;worst=0}requestAnimationFrame(f)})}});
 tools.append(go,item('hud-map','Map','M',()=>WLK.bigMap(true)),$('wstash'),$('wpack'),$('wcar'),$('wboat'),$('wview'),$('wauto'),$('wkeyb'),$('wx'),dayRow,gfxRow,fpsBtn,$('wpace'));
 $('wkeyb').textContent='All keys';$('wx').textContent='Fly over the bay';delete $('wx').dataset.key;$('wx').removeAttribute('aria-label');
 const menu=document.createElement('button');menu.id='hudmenu';menu.setAttribute('aria-label','Menu');menu.setAttribute('aria-controls','tools');menu.title='Menu (Esc)';
 menu.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';
 bar.prepend(menu);
 const isOpen=()=>!tools.classList.contains('closed')||!places.hidden,shut=()=>{tools.classList.add('closed');places.hidden=true;menu.setAttribute('aria-expanded','false')};
 const open=()=>{shut();tools.classList.remove('closed');menu.setAttribute('aria-expanded','true')};
 menu.onclick=()=>isOpen()?shut():open();shut();
 for(const q of[tools,places])q.addEventListener('click',e=>{const b=e.target.closest('button');if(b&&b!==go&&!b.closest('#wpace')&&!b.closest('#hudgfx,#hudday'))shut()});
 document.addEventListener('pointerdown',e=>{if(!bar.contains(e.target)&&!places.contains(e.target))shut()},true);
 // --- the prompts
 const at=document.createElement('div'),low=document.createElement('div'),said=document.createElement('div');at.id='act';low.id='acts';said.id='said';said.setAttribute('role','status');body.append(at,low,said);
 const v=new T.Vector3(),eye=new T.Vector3(),dir=new T.Vector3(),rc=new T.Raycaster(),mid=new T.Vector2(0,.05);
 let list=[],spot=null,sig='',asked='',lookAt='',msg='',msgT=0,rode=0,was=false,fade=0;
 const real=()=>[...document.querySelectorAll('dialog')].every(d=>!d.open)&&$('wbig').hidden;
 const text=e=>e.textContent.replace(/\s+/g,' ').trim(),this_=s=>s.replace(/^Get in this /,'Drive ').replace(/^Get out and walk$/,'Get out');
 // --- things in the world. Each is one exact object: which it is, its key (and older shortcut), the words, where it is now, and what it does to that object
 const lift=()=>window.WORLD?.root.position.y||0;
 const inView=(x,y,z)=>{v.set(x,y+lift(),z).project(window.CAM);return v.z<1&&Math.abs(v.x)<.94&&v.y<.9&&v.y>-.92};
 // solid all the way through something thicker than a post, between him and the thing (stop: how much of the end belongs to the thing itself)
 const walled=(x,z,y,stop)=>{const p=WLK.pos,d=Math.hypot(x-p.x,z-p.z),S=window.WORLD.walk.solid;let run=0;for(let t=.25;t<d-stop;t+=.12){run=S(p.x+(x-p.x)*t/d,p.z+(z-p.z)*t/d,y)?run+1:0;if(run>1)return true}return false};
 const things=W=>{const A=[],p=W.pos,ry=lift(),store=$('bay-store'),room=W.hero?.room(p.x,p.z);
  const add=(id,key,alt,words,at,run,o={})=>A.push({id,key,alt,words,at,run,...o});
  for(const d of store?.stationDoors?.()||[]){
   const q=d.at;add(d.id,'E','',d.label,()=>[q.x,q.y-ry,q.z],d.toggle);
  }
  if(up(store)){const pay=[...store.querySelectorAll('.primary')].find(b=>/^Pay /.test(text(b)));
   if(pay)store.till().forEach((q,i)=>add('till'+i,'E','',text(pay),()=>[q.x,q.y-ry,q.z],()=>[...store.querySelectorAll('.primary')].find(b=>/^Pay /.test(text(b)))?.click()));
   else{const q=store.pick?.((rc.setFromCamera(mid,window.CAM),rc.ray));if(q&&q.off<.2)add(q.unit,'E','',(q.verb||'Pick up ')+q.name,()=>[q.at.x,q.at.y-ry,q.at.z],q.take,{small:q.price,first:1})}}
  if(up($('wdeli'))&&room){const[x,z]=W.hero.world(room.r,room.r.deliU+.1,-4.1);add('deli','E','','Order a sub',()=>[x,p.y+1.45,z],()=>{asked='deli'})}
  if(up($('waiter')))(W.seating?.counter||[]).forEach((q,i)=>add('counter'+i,'E','','Order',()=>[q.x,p.y+1.4,q.z],()=>{asked='waiter'}));
  for(const s of W.seating?.within()||[])add(s,'E','J',s.game?(s.game.kind==='blackjack'?'Play blackjack':'Play slots'):'Sit down',()=>{const y=s.y+(s.h||.45)+.3;return[s.x,inView(s.x,y,s.z)?y:y+.32,s.z]},()=>W.seating.take(s),{stop:.7});
  // the letters are the ones they always were: C, B and G when something else is in reach too, otherwise E. Either works
  const held=up($('use-item')),keys=c=>A.length||held?[c,'E']:['E',c],kc=keys('C');
  if(W.car)for(const e of W.car.list){if(Math.abs(e.x-p.x)>5.5||Math.abs(e.z-p.z)>5.5||Math.hypot(e.x-p.x,e.z-p.z)>5.5||Math.abs((e.y??p.y)-p.y)>2.5)continue;
   // beside the driver's door; if only the rest of the car is in view, on the car
   add(e,...kc,'Drive '+W.car.say(e),()=>{const y=(e.y??p.y)+1.05,[x,z]=W.car.side(e,-e.k.w,e.k.dr[0]+.5);return inView(x,y,z)?[x,y,z]:[e.x,y,e.z]},()=>W.car.ok?W.enter(e):W.car.when(()=>W.enter(e)),{mid:()=>[e.x,(e.y??p.y)+1,e.z],stop:1.5})}
  const kb=keys('B');
  if(W.boat)for(const e of W.boat.list){if(e.rig&&W.boat.has&&e.rig===W.boat.rig)continue;const K=W.boat.size(e),X=p.x-e.x,Z=p.z-e.z;if(Math.hypot(X,Z)-K.l*.55>6||Math.abs((e.y||0)-p.y)>3)continue;
   // where he would step aboard: the point of the hull nearest to him
   add(e,...kb,'Drive '+W.boat.say(e),()=>{const c=Math.cos(e.yaw),s=Math.sin(e.yaw),x=W.pos.x-e.x,z=W.pos.z-e.z,a=Math.max(-K.w*.35,Math.min(K.w*.35,x*c-z*s)),b=Math.max(-K.l*.35,Math.min(K.l*.35,x*s+z*c));const q=[e.x+c*a+s*b,(e.y||0)+.95,e.z-s*a+c*b];return inView(...q)?q:[e.x,(e.y||0)+1.2,e.z]},()=>W.board(e),{stop:1.6})}
  for(const d of window.HOUSE?.reach?.(p)||[])add(d.id,'E','',d.words,()=>d.at,d.run,{stop:1.5});
  const b=W.hero?.away;if(b&&W.hero.packNear&&!$('wpack').hidden)add('pack',...keys('G'),'Pick up backpack',()=>[b.x,b.y+.35,b.z],()=>$('wpack').click());
  const F=W.fish,has=a=>document.querySelector('#wfbtn [data-a='+a+']');
  if(has('pole')&&room){const[x,z]=W.hero.world(room.r,-9.2,-6.8);add('poles','P','','Pick up a pole',()=>[x,p.y+1.3,z],()=>F.act('pole'))}
  if(has('take')&&F.down){const[x,z]=F.down;add('pole','O','','Pick up your pole',()=>[x,p.y+.2,z],()=>F.act('take'))}
  // worms and minnows are sold at the bait counter: their keys show while he faces it
  let bait=false;if((has('worm')||has('min'))&&room){const[x,z]=W.hero.world(room.r,-11.2,-4.2);bait=inView(x,p.y+1.5,z)}body.classList.toggle('atbait',bait);
  return A};
 // the one he is facing: in view, nothing solid between, nearest the middle of the screen. The one already shown keeps a small lead, so two close together do not flicker
 const choose=()=>{const W=window.WLK;if(!W?.on||W.acting||W.driving||W.hero?.scene||asked||isOpen()||!real()||body.classList.contains('seated')||body.classList.contains('shooting')||body.classList.contains('scoped'))return null;
  const c=window.CAM,L=[];eye.copy(c.position);c.getWorldDirection(dir);
  for(const t of things(W)){const a=t.at();if(!inView(...a))continue;const m=t.mid?t.mid():a,x=m[0]-eye.x,y=m[1]+lift()-eye.y,z=m[2]-eye.z,
    // left and right count in full, up and down less: a stool at his feet is as much in front of him as one across the room
    h=Math.hypot(x,z)||1,H=Math.hypot(dir.x,dir.z)||1e-6,off=Math.acos(Math.max(-1,Math.min(1,(x*dir.x+z*dir.z)/h/H)))+.25*Math.abs(Math.atan2(y,h)-Math.atan2(dir.y,H));
   L.push([(t.first?-1:off*2+Math.hypot(m[0]-W.pos.x,m[2]-W.pos.z)*.2)-(spot&&spot.id===t.id?.15:0),t,m])}
  L.sort((a,b)=>a[0]-b[0]);for(const[,t,m]of L)if(!t.stop||!walled(m[0],m[2],W.pos.y,t.stop))return t;return null};
 // what is not about a thing in the world, along the bottom: [key, words, run]
 const reach=()=>{const W=window.WLK,A=[];if(!W||!W.on||W.acting||body.classList.contains('shooting'))return A;
  const store=$('bay-store'),waiter=$('waiter'),sit=$('sit');
  if(W.driving){const b=W.ride===W.boat?$('wboat'):$('wcar');if(!was)rode=performance.now();was=true;
   if(up(waiter))asked='waiter';
   if(performance.now()-rode<6000||Math.abs(W.ride.v||0)<1)A.push(['E',this_(text(b)),()=>b.click()]);const g=b===$('wcar')&&window.HOUSE?.reach?.(W.pos,13).find(d=>d.n[0]==='g');if(g)A.push(['R',g.words,g.run]);return A}was=false;
  if(up($('use-item'))){A.push(['R',text($('use-item')),()=>$('use-item').click()],['X','Put away',()=>$('stow-item').click()])}
  if(body.classList.contains('seated')){A.push(['E',$('bay-game-panel')&&!$('bay-game-panel').hidden?'Leave':'Stand up',()=>sit.click()]);const m=$('table-menu');if(up(m)&&!up($('use-item')))A.push(['R',text(m),()=>m.click()]);return A}
  if(up(store)&&asked!=='store'){if(spot?.first||/CHECKOUT/.test(text(store)))A.push(['Tab',spot?.first?'See all':'Counter',()=>asked='store'])}
  return A};
 const draw=(box,L)=>box.replaceChildren(...L.map(a=>{const b=document.createElement('button'),k=document.createElement('kbd'),s=document.createElement('span');b.className='act';k.textContent=a[0];s.textContent=a[1];b.append(k,s);if(a[3]){const i=document.createElement('i');i.textContent=a[3];b.append(i)}b.onclick=()=>{fire(a[0]);$('c')?.focus({preventScroll:true})};return b}));
 const look=()=>{const store=$('bay-store'),t=up(store)?store.firstChild?.textContent||'':'';
  // a list closes by itself when you walk away from it
  if(asked==='store'&&(!up(store)||lookAt!==t.split('·')[0])||asked==='deli'&&!up($('wdeli'))||asked==='waiter'&&!up($('waiter')))asked='';if(asked!=='store')lookAt=t.split('·')[0];
  const seated=body.classList.contains('seated');
  body.classList.toggle('fold-store',asked!=='store');body.classList.toggle('fold-deli',asked!=='deli');body.classList.toggle('fold-waiter',asked!=='waiter'&&!seated&&!window.WLK?.driving);
  // what the store has to say, and the basket, as plain text
  const note=up(store)?store.querySelector('[role=status]'):null,m=note?text(note):'';if(m!==msg){msg=m;msgT=performance.now()}
  const basket=up(store)?[...store.querySelectorAll('button')].map(text).find(s=>/^Basket \([1-9]/.test(s)):'',line=msg&&performance.now()-msgT<2600?msg:basket||'';if(said.textContent!==line)said.textContent=line;
  show(choose());list=reach();const n=JSON.stringify(list.map(a=>[a[0],a[1],a[3]]));if(n!==sig){sig=n;draw(low,list)}};
 // put this thing's line up, or take the last one down
 let shown='';const show=t=>{const had=spot;spot=t;if(!t&&!had&&shown==='')return;clearTimeout(fade);if(!t){if(at.classList.contains('off')&&!at.childElementCount)return;at.classList.add('off');shown='';fade=setTimeout(()=>at.replaceChildren(),160);return}
  const n=JSON.stringify([t.key,t.words,t.small]);if(n!==shown){shown=n;draw(at,[[t.key,t.words,null,t.small]])}follow()};
 setInterval(()=>{if(body.classList.contains('walking'))look()},110);
 // the line stays beside the thing itself, and goes the moment the thing leaves the screen: it is never held at an edge
 const follow=()=>{if(!spot||!body.classList.contains('walking'))return;const a=spot.at();if(!inView(...a)||isOpen())return at.classList.add('off');
  const w=at.offsetWidth,h=at.offsetHeight,X=(v.x+1)/2*innerWidth,Y=(1-v.y)/2*innerHeight,x=X+12+w<innerWidth-8?X+12:Math.max(8,X-12-w);
  at.style.transform='translate('+Math.round(x)+'px,'+Math.round(Y-h/2)+'px)';at.classList.remove('off')};
 (function every(){requestAnimationFrame(every);follow();window.HOUSE?.mark?.(spot?.id)})();
 // act on exactly what the line names. If he has turned since it was drawn, nothing happens except that the line catches up
 const fire=key=>{if(spot&&(key===spot.key||key===spot.alt)){const old=spot,now=choose();if(!now){show(null);return key!=='E'}if(now.id!==old.id){show(now);return true}now.run();setTimeout(look,30);return true}
  const a=list.find(a=>a[0]===key);if(!a)return false;a[2]();setTimeout(look,30);return true};
 // E uses what is in front of you. With nothing in reach it still turns, as before
 addEventListener('keydown',e=>{if(e.metaKey||e.ctrlKey||e.altKey||!body.classList.contains('walking')||!real())return;const stop=()=>{e.preventDefault();e.stopImmediatePropagation()};
  if(e.key==='Escape'&&!body.classList.contains('shooting')){stop();if(asked&&!body.classList.contains('driving')){asked='';look()}else isOpen()?shut():open();return}
  if(e.repeat)return;const k=e.key==='Tab'?'Tab':(e.key||'').toUpperCase();
  if(k==='TAB'||k==='Tab'){if(asked==='store'){stop();asked='';look();return}}
  if(k==='E'||k==='Tab'||spot&&(k===spot.key||k===spot.alt)||k==='R'&&list.some(a=>a[0]==='R'&&a[1]!==text($('use-item'))))if(!(isOpen()&&k==='Tab')&&fire(k))stop()},true);
}
