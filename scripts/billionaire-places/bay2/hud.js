import * as T from 'three';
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
#act{position:fixed;left:0;top:0;z-index:14;display:flex;flex-direction:column;align-items:flex-start;gap:7px;will-change:transform}
#act.low{align-items:center}
#act:empty,body:not(.walking) #act,.scoped #act,.shooting #act,body:has(dialog[open]) #act,body:has(#wbig:not([hidden])) #act{display:none}
#acts{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(46px + env(safe-area-inset-bottom));z-index:14;display:flex;gap:10px 24px;flex-wrap:wrap;justify-content:center;width:max-content;max-width:calc(100vw - 32px)}
body:not(.walking) #acts,.scoped #acts,.shooting #acts,body:has(dialog[open]) #acts,body:has(#wbig:not([hidden])) #acts{display:none}
#acts:not(:empty)~#wtip,body:has(#acts:not(:empty)) #wtip{display:none}
#said{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(86px + env(safe-area-inset-bottom));z-index:14;color:#fff;font:600 15px/1.3 "Instrument Sans",system-ui,sans-serif;text-shadow:0 1px 3px #000d,0 0 12px #0009;pointer-events:none;transition:opacity .25s;text-align:center;max-width:calc(100vw - 40px)}
#said:empty,body:not(.walking) #said{display:none}
/* lists of things to buy or order: folded away until you ask for them */
.walking #bay-store,.walking #wdeli,.walking #waiter,.walking #bank-panel{left:max(16px,env(safe-area-inset-left))!important;background:#0b1420d9!important;backdrop-filter:blur(10px);border:0!important;border-radius:10px!important;box-shadow:0 8px 30px #0005!important;color:#fff!important;padding:12px!important;width:min(290px,calc(100vw - 32px))!important}
.walking #bay-store,.walking #wdeli{bottom:calc(46px + env(safe-area-inset-bottom))!important}
.walking :is(#bay-store,#wdeli,#waiter,#bank-panel) button{background:#ffffff14!important;color:#fff!important;border-radius:6px!important;font-weight:600!important}
.walking :is(#bay-store,#wdeli,#waiter,#bank-panel) button:hover{background:#ffffff2e!important}
.walking :is(#bay-store .primary,#wdeli .go,#wdeli [aria-pressed=true]){background:#fff6e4!important;color:#17202c!important}
.walking :is(#bay-store,#wdeli,#waiter,#bank-panel) :is(small,p,b,.head){color:#d5dde8!important}
.fold-store #bay-store,.fold-deli #wdeli,.fold-waiter #waiter{visibility:hidden!important;pointer-events:none!important}
@media(hover:hover) and (pointer:fine){.act kbd,#wfbtn button[data-key]::before{display:inline-block}}
@media not all and (hover:hover) and (pointer:fine){.act,#wfbtn button{min-height:44px;padding:0 14px!important;border-radius:9px;background:#0b1420a8!important}#acts{bottom:calc(196px + env(safe-area-inset-bottom))}#wfish{bottom:calc(196px + env(safe-area-inset-bottom))!important}#said{bottom:calc(250px + env(safe-area-inset-bottom))}.driving #wbar #wmph{bottom:auto;top:calc(20px + env(safe-area-inset-top));right:auto;left:66px;font-size:24px!important}.driving #wbar #wcond:not([hidden]){bottom:auto;top:calc(56px + env(safe-area-inset-top));right:auto;left:66px}.walking :is(#bay-store,#wdeli){bottom:calc(196px + env(safe-area-inset-bottom))!important;max-height:40dvh!important}}
@media(max-width:760px){#wmapb,#wmap{width:92px}#wmap{height:92px}}
`;
const $=id=>document.getElementById(id),up=e=>!!e&&!e.hidden;
export function setupHud(){
 const css=document.createElement('style');css.textContent=CSS;document.body.append(css);
 const bar=$('wbar'),places=$('wspots'),body=document.body;
 // --- the menu
 const tools=document.createElement('div');tools.id='tools';bar.append(tools);
 const item=(id,text,key,run)=>{const b=document.createElement('button');b.id=id;b.textContent=text;if(key)b.dataset.key=key;b.onclick=run;return b};
 const go=item('toggle-wspots','Go to a place','',()=>{shut();places.hidden=false;places.scrollTop=0;menu.setAttribute('aria-expanded','true')});
 tools.append(go,item('hud-map','Map','M',()=>WLK.bigMap(true)),$('wstash'),$('wpack'),$('wcar'),$('wboat'),$('wview'),$('wauto'),$('wkeyb'),$('wx'),$('wpace'));
 $('wkeyb').textContent='All keys';$('wx').textContent='Fly over the bay';delete $('wx').dataset.key;$('wx').removeAttribute('aria-label');
 const menu=document.createElement('button');menu.id='hudmenu';menu.setAttribute('aria-label','Menu');menu.setAttribute('aria-controls','tools');menu.title='Menu (Esc)';
 menu.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';
 bar.prepend(menu);
 const isOpen=()=>!tools.classList.contains('closed')||!places.hidden,shut=()=>{tools.classList.add('closed');places.hidden=true;menu.setAttribute('aria-expanded','false')};
 const open=()=>{shut();tools.classList.remove('closed');menu.setAttribute('aria-expanded','true')};
 menu.onclick=()=>isOpen()?shut():open();shut();
 for(const q of[tools,places])q.addEventListener('click',e=>{const b=e.target.closest('button');if(b&&b!==go&&!b.closest('#wpace'))shut()});
 document.addEventListener('pointerdown',e=>{if(!bar.contains(e.target)&&!places.contains(e.target))shut()},true);
 // --- the prompts
 const at=document.createElement('div'),low=document.createElement('div'),said=document.createElement('div');at.id='act';low.id='acts';said.id='said';said.setAttribute('role','status');body.append(at,low,said);
 const v=new T.Vector3(),rc=new T.Raycaster(),mid=new T.Vector2(0,.05);
 let list=[],spot=null,sig='',asked='',lookAt='',msg='',msgT=0,rode=0,was=false;
 const real=()=>[...document.querySelectorAll('dialog')].every(d=>!d.open)&&$('wbig').hidden;
 const text=e=>e.textContent.replace(/\s+/g,' ').trim(),this_=s=>s.replace(/^Get in this /,'Drive ').replace(/^Get out and walk$/,'Get out');
 // everything within reach right now, nearest need first: [key, words, what it does, small print, where it is]
 const reach=()=>{const W=window.WLK,A=[];if(!W||!W.on||W.acting||body.classList.contains('shooting'))return A;
  const store=$('bay-store'),deli=$('wdeli'),waiter=$('waiter'),sit=$('sit'),seated=body.classList.contains('seated');
  if(W.driving){const b=W.ride===W.boat?$('wboat'):$('wcar');if(!was)rode=performance.now();was=true;
   if(up(waiter))asked='waiter';
   if(performance.now()-rode<6000||Math.abs(W.ride.v||0)<1)A.push(['E',this_(text(b)),()=>b.click()]);return A}was=false;
  if(up($('use-item'))){A.push(['R',text($('use-item')),()=>$('use-item').click()],['X','Put away',()=>$('stow-item').click()])}
  if(seated){A.push(['E','Stand up',()=>sit.click()]);const m=$('table-menu');if(up(m)&&!up($('use-item')))A.push(['R',text(m),()=>m.click()]);return A}
  if(up(deli)&&asked!=='deli')A.push(['E','Order a sub',()=>asked='deli']);
  if(up(waiter)&&asked!=='waiter')A.push(['E','Order',()=>asked='waiter']);
  if(up(store)&&asked!=='store'){const pay=[...store.querySelectorAll('.primary')].find(b=>/^Pay /.test(text(b)));
   if(pay)A.push(['E',text(pay),()=>pay.click()]);
   const q=!pay&&store.pick?.((rc.setFromCamera(mid,window.CAM),rc.ray));
   if(q)A.push(['E','Pick up '+q.name,q.take,q.price,q.at]);
   if(q||/CHECKOUT/.test(text(store)))A.push(['Tab',q?'See all':'Counter',()=>asked='store'])}
  if(up(sit))A.push(['E','Sit down',()=>sit.click()]);
  if(body.classList.contains('atcar')){const e=W.car.near(W.pos.x,W.pos.z,5.5,W.yaw);if(e)A.push([A.length?'C':'E','Drive '+W.car.say(e),()=>$('wcar').click(),'',v.clone().set(e.x,(e.y??W.pos.y)+1.05,e.z)])}
  if(W.boat){const e=W.boat.near(W.pos.x,W.pos.z,6);if(e)A.push([A.length?'B':'E','Drive '+W.boat.say(e),()=>$('wboat').click(),'',e.x===undefined?null:v.clone().set(e.x,1.5,e.z)])}
  const k=$('wpack');if(k.classList.contains('hot')&&up(k))A.push([A.length?'G':'E','Pick up backpack',()=>k.click()]);
  // one E at a time
  let e=0;return A.filter(a=>a[0]!=='E'||!e++).slice(0,3)};
 const draw=(box,L)=>box.replaceChildren(...L.map(a=>{const b=document.createElement('button'),k=document.createElement('kbd'),s=document.createElement('span');b.className='act';k.textContent=a[0];s.textContent=a[1];b.append(k,s);if(a[3]){const i=document.createElement('i');i.textContent=a[3];b.append(i)}b.onclick=()=>{fire(a[0]);$('c')?.focus({preventScroll:true})};return b}));
 const look=()=>{const store=$('bay-store'),t=up(store)?store.firstChild?.textContent||'':'';
  // a list closes by itself when you walk away from it
  if(asked==='store'&&(!up(store)||lookAt!==t.split('·')[0])||asked==='deli'&&!up($('wdeli'))||asked==='waiter'&&!up($('waiter')))asked='';if(asked!=='store')lookAt=t.split('·')[0];
  const seated=body.classList.contains('seated');
  body.classList.toggle('fold-store',asked!=='store');body.classList.toggle('fold-deli',asked!=='deli');body.classList.toggle('fold-waiter',asked!=='waiter'&&!seated&&!window.WLK?.driving);
  // what the store has to say, and the basket, as plain text
  const note=up(store)?store.querySelector('[role=status]'):null,m=note?text(note):'';if(m!==msg){msg=m;msgT=performance.now()}
  const basket=up(store)?[...store.querySelectorAll('button')].map(text).find(s=>/^Basket \([1-9]/.test(s)):'',line=msg&&performance.now()-msgT<2600?msg:basket||'';if(said.textContent!==line)said.textContent=line;
  list=reach();const n=JSON.stringify(list.map(a=>[a[0],a[1],a[3],!!a[4]]));spot=list.find(a=>a[4])||null;
  if(n!==sig){sig=n;draw(at,spot?[spot]:[]);draw(low,list.filter(a=>a!==spot))}};
 setInterval(()=>{if(body.classList.contains('walking'))look()},110);
 // the line stays beside the thing itself
 const follow=()=>{requestAnimationFrame(follow);if(!spot||!body.classList.contains('walking'))return;const c=window.CAM;v.copy(spot[4]);v.y+=window.WORLD?.root.position.y||0;v.project(c);const w=at.offsetWidth,h=at.offsetHeight,on=v.z<1;
  const x=on?(v.x+1)/2*innerWidth-w/2:innerWidth/2-w/2,y=on?(1-v.y)/2*innerHeight-h/2:innerHeight*.62;
  at.style.transform='translate('+Math.round(Math.max(16,Math.min(innerWidth-w-16,x)))+'px,'+Math.round(Math.max(70,Math.min(innerHeight-150,y)))+'px)'};follow();
 const fire=key=>{const a=list.find(a=>a[0]===key);if(!a)return false;a[2]();setTimeout(look,30);return true};
 // E uses what is in front of you. With nothing in reach it still turns, as before
 addEventListener('keydown',e=>{if(e.metaKey||e.ctrlKey||e.altKey||!body.classList.contains('walking')||!real())return;const stop=()=>{e.preventDefault();e.stopImmediatePropagation()};
  if(e.key==='Escape'&&!body.classList.contains('shooting')){stop();if(asked&&!body.classList.contains('driving')){asked='';look()}else isOpen()?shut():open();return}
  if(e.repeat)return;const k=e.key==='Tab'?'Tab':(e.key||'').toUpperCase();
  if(k==='TAB'||k==='Tab'){if(asked==='store'){stop();asked='';look();return}}
  if(k==='E'||k==='Tab'||k==='R'&&list.some(a=>a[0]==='R'&&a[1]!==text($('use-item'))))if(!(isOpen()&&k==='Tab')&&fire(k))stop()},true);
}
