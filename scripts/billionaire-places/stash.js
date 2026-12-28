// Your stash: everything you have picked up in this game, in one place you can open and close. The fish you kept, your pole and
// bait, and the food and drinks you bought. It starts empty every time the page opens; nothing is saved.
const $=i=>document.getElementById(i);
// food: what you carry. left: what stayed in the backpack where you set it down. pack(): null, or {near, place}
export const stash={cash:10000,log:{},fish:[],food:[],left:[],pack:()=>null,tackle:()=>({pole:false,down:false,worm:0,min:0})};
let KIND={},tab='fish',view='all';
const lbs=v=>(v<10?v.toFixed(1):Math.round(v))+' lb',el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
// q: {name, img (an address, or a function that makes the picture), note}
export const addFood=q=>{const o=stash.food.find(f=>f.name===q.name);o?o.n++:stash.food.push({...q,n:1});refresh();return o||stash.food.at(-1)};
export const addFish=(k,i,lb)=>{const o=stash.log[k]||{c:0,i:0,lb:0};stash.log[k]={c:o.c+1,i:Math.max(o.i,i),lb:Math.max(o.lb,lb)};stash.fish.unshift({k,i,lb,d:Date.now()});refresh();return o};
export const leavePack=()=>{stash.left=stash.food;stash.food=[];refresh()};
export const takePack=()=>{for(const q of stash.food){const o=stash.left.find(f=>f.name===q.name&&!f.open&&!q.open&&f.remaining===f.pack&&q.remaining===q.pack);o?o.n+=q.n:stash.left.push(q)}stash.food=stash.left;stash.left=[];refresh()};
const count=()=>{const t=stash.tackle();return stash.fish.length+[...stash.food,...stash.left].reduce((a,f)=>a+f.n,0)+(t.pole||t.down?1:0)+(t.worm?1:0)+(t.min?1:0)};
export const refresh=()=>{const b=$('wstash');if(!b)return;const n=count();b.hidden=!n;$('wstashn').textContent=n;if($('wwell').open)draw()};
const row=(img,name,note)=>{const r=el('div','sti');if(typeof img==='function'){const w=el('i','stp');w.append(img());r.append(w)}else if(img){const m=new Image();m.src=img;m.alt='';r.append(m)}r.append(el('b','',name),el('span','',note));return r};
// little drawings for the tackle
const pic=s=>'data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" fill="none" stroke-linecap="round" stroke-linejoin="round">'+s+'</svg>');
const ART={pole:pic('<path d="M5 43 39 7" stroke="#e8d3a6" stroke-width="3"/><path d="M5 43l8-8.500" stroke="#b98a55" stroke-width="6"/><circle cx="17" cy="35" r="4" fill="#dfe6ea"/><path d="M39 7c5 8 4 17 1 25" stroke="#fff" stroke-width="1.200"/><circle cx="40" cy="35" r="3" fill="#e5483b"/>'),worm:pic('<path d="M10 20h28l-3 21H13z" fill="#f3efe4"/><rect x="8" y="14" width="32" height="7" rx="3" fill="#4f9a5b"/><path d="M17 31c3-5 5 4 8 0s5-3 6 1" stroke="#b4604c" stroke-width="3"/>'),min:pic('<path d="M9 16h30l-3 26H12z" fill="#8cc3dd"/><path d="M12 15C14 4 34 4 36 15" stroke="#e7edf0" stroke-width="2"/><path d="M15 28c4-4 10-4 13 0l4-3v6l-4-3c-3 4-9 4-13 0z" fill="#eef4f1"/>')};
const draw=()=>{const t=stash.tackle(),box=$('wwl'),tape=$('wwt'),K=Object.keys(KIND),fish=tab==='fish',pk=stash.pack(),eats=pk&&pk.near?[...stash.food,...stash.left]:stash.food,nf=eats.reduce((a,f)=>a+f.n,0);
 for(const q of['fish','bait','food'])$('ww'+q).setAttribute('aria-pressed',tab===q);
 $('wwfishn').textContent=stash.fish.length;$('wwbaitn').textContent=(t.pole||t.down?1:0)+t.worm+t.min;$('wwfoodn').textContent=nf;
 box.innerHTML='';tape.innerHTML='';tape.hidden=!fish||!stash.fish.length;$('wwv').hidden=!fish||stash.fish.length<2;$('wwv').textContent=view==='all'?'Show best of each':'Show every catch';box.classList.toggle('rule',!tape.hidden);box.classList.toggle('grid',!fish);
 if(fish){const L=view==='all'?stash.fish:K.filter(k=>stash.log[k]).map(k=>({...stash.fish.filter(f=>f.k===k).sort((a,b)=>b.i-a.i)[0],c:stash.log[k].c})).sort((a,b)=>b.i-a.i),S=Math.max(12,Math.ceil((L.reduce((a,f)=>Math.max(a,f.i),0)+1)/6)*6);box.style.setProperty('--n',S/6);
  for(const f of L){const r=el('div','wwf'),m=new Image();m.src='real/fish/'+f.k+'.webp';m.alt='';m.style.width=f.i/S*100+'%';const p=el('p');p.append(el('b','',KIND[f.k].n),el('span','',[f.i+' in',lbs(f.lb),f.c?(f.c===1?'1 caught':f.c+' caught'):''].filter(Boolean).join(', ')));r.append(m,p);box.append(r)}
  if(!L.length)box.append(el('p','wwe','No fish yet. Grab a pole and bait at On the Run and cast anywhere there is open water.'));
  tape.style.setProperty('--s',S);if(L.length)for(let i=6;i<=S;i+=6){const e=el('i','',i+(i===S?' in':''));e.style.left=i/S*100+'%';tape.append(e)}}
 else if(tab==='bait'){if(t.pole||t.down)box.append(row(ART.pole,'Fishing pole',t.packed?(pk&&!pk.near?'On your backpack, at '+pk.place:'On your backpack'):t.pole?'In your hands':'Lying where you set it down'));if(t.worm)box.append(row(ART.worm,'Night crawlers',t.worm+' left'));if(t.min)box.append(row(ART.min,'Minnows',t.min+' left'));if(!box.children.length)box.append(el('p','wwe','No bait yet. The tackle counter is in the back left corner of On the Run.'))}
 else{if(pk&&!pk.near&&stash.left.length)box.append(el('p','wwe','Your backpack is sitting at '+pk.place+' with '+stash.left.reduce((a,f)=>a+f.n,0)+' of your things in it. It is marked on the map.'));for(const f of eats){
 const r=row(f.img,f.name,(f.n>1?f.n+' of them. ':'')+(f.progress?.(f)||f.note||''));
 if(f.hold){const b=el('button','hold-unit','Hold');b.setAttribute('aria-label','Hold '+f.name);b.onclick=()=>{if(f.hold(f))$('wwell').close();else b.textContent='Finish current action first'};r.append(b)}
 box.append(r)}if(!nf&&!stash.left.length)box.append(el('p','wwe','No food or drinks yet. Pick something up at On the Run and pay at the counter.'))}};
export const openStash=t=>{const d=$('wwell');if(!d||d.open)return;dispatchEvent(new Event('blur'));tab=t||tab;draw();d.showModal();$('wwl').scrollTop=0};
export const setupStash=kinds=>{KIND=kinds;const d=$('wwell'),b=$('wstash');if(!d||!b)return;b.onclick=()=>openStash();$('wwx').onclick=()=>d.close();$('wwv').onclick=()=>{view=view==='all'?'best':'all';draw()};for(const t of['fish','bait','food'])$('ww'+t).onclick=()=>{tab=t;draw();$('wwl').scrollTop=0};
 d.addEventListener('click',e=>{if(e.target===d)d.close()});d.addEventListener('keydown',e=>{if(/^[iI]$/.test(e.key))d.close();e.stopPropagation()});d.addEventListener('keyup',e=>e.stopPropagation());d.addEventListener('close',()=>{const c=$('c');c.focus&&c.focus({preventScroll:true})});
 try{localStorage.removeItem('bayfish');localStorage.removeItem('baycatch')}catch(e){}refresh()};
