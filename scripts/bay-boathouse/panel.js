import {Blackjack,Slots,newWallet} from './games.mjs';
import {CABINETS} from './layout.mjs';
import {table} from './cards.js';
// The buttons under the game. The game itself is on the table and on the reels, so this is one slim row at the bottom.
// Memory-only, independent of the existing player cash; no cashout, purchase or persistent balance.
const CSS=`#bay-game-panel{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(36px + env(safe-area-inset-bottom));z-index:15;display:flex;align-items:center;gap:8px;max-width:calc(100vw - 20px);box-sizing:border-box;padding:8px 10px 8px 16px;border-radius:8px;background:#0c0c0ee6;color:#f4ecda;font:600 15px/1.2 system-ui}
#bay-game-panel[hidden]{display:none}
#bay-game-panel .bank{margin-right:8px;white-space:nowrap;font-variant-numeric:tabular-nums}
#bay-game-panel .bank small{display:block;font-weight:500;font-size:12px;color:#b9b0a0}
#bay-game-panel .said{min-width:150px;color:#f6c878}
#bay-game-panel button{min-height:42px;border:0;border-radius:6px;padding:0 14px;background:#2b2a2d;color:#fff;font:inherit;cursor:pointer;white-space:nowrap}
#bay-game-panel button:not(:disabled):hover{background:#43392a}
#bay-game-panel button.main{background:#d09a43;color:#140d04}
#bay-game-panel button.main:not(:disabled):hover{background:#e3b05b}
#bay-game-panel button.chip{width:46px;height:46px;padding:0;border-radius:50%;border:5px dashed #f2ead8;background:var(--c);font-size:14px}
#bay-game-panel button.chip:not(:disabled):hover{background:var(--c)}
#bay-game-panel button.chip[aria-pressed=true]{outline:3px solid #f6c878;outline-offset:2px}
#bay-game-panel button:focus-visible{outline:2px solid #fff;outline-offset:2px}
#bay-game-panel button:disabled{opacity:.38;cursor:default}
#bay-game-panel kbd{font:inherit;font-weight:500;opacity:.62;margin-left:8px}
body:has(#bay-game-panel:not([hidden])) #acts{left:auto;right:24px;transform:none;bottom:calc(46px + env(safe-area-inset-bottom))}
body:has(#bay-game-panel:not([hidden])) #wmapb{visibility:hidden}
#bay-table{position:fixed;inset:0;z-index:5;pointer-events:none}
#bay-table span{position:absolute;transform:translate(-50%,-50%);padding:4px 11px;border-radius:5px;background:#08130eeb;color:#fff;font:700 17px/1.25 system-ui;white-space:pre;font-variant-numeric:tabular-nums}
#bay-table span[hidden]{display:none}
#bay-table .on{background:#f6c878;color:#1a1206}#bay-table .won{background:#f6c878;color:#1a1206;font-size:21px}#bay-table .lost{background:#5c1420;font-size:19px}#bay-table .even{font-size:19px}
@media not all and (hover:hover) and (pointer:fine){#bay-game-panel kbd{display:none}}
@media(max-width:1000px){body:has(#bay-game-panel:not([hidden])) #acts{right:auto;left:62px;bottom:auto;top:calc(12px + env(safe-area-inset-top))}}
@media(max-width:760px){#bay-game-panel{left:10px;right:10px;transform:none;flex-wrap:wrap;justify-content:center;padding:10px;bottom:calc(10px + env(safe-area-inset-bottom))}#bay-game-panel .bank{flex:1 0 100%;margin:0;text-align:center}#bay-game-panel .bank small{display:inline;margin-left:6px}#bay-game-panel .said{flex:1 0 100%;text-align:center}#bay-game-panel button:not(.chip){flex:1 1 auto;min-height:48px}#bay-game-panel button:disabled:not(.chip){display:none}}`;
const BETS=[[10,'#1d4c9e'],[20,'#1d4c9e'],[50,'#b3202c'],[100,'#17181b']];
export function makeGamingPanel(){
 const wallet=newWallet(),bj=new Blackjack(wallet),slots=CABINETS.map((_,id)=>new Slots(wallet,{id:String(id+1)}));
 let station,room,notice='',bet=20,turning=false,keys={},bank=wallet.balance;
 const panel=document.createElement('section');panel.id='bay-game-panel';panel.hidden=true;panel.setAttribute('aria-label','Boathouse practice games');document.body.append(panel);
 const css=document.createElement('style');css.textContent=CSS;document.head.append(css);
 function render(){
  if(!station)return;panel.hidden=false;panel.replaceChildren();keys={};
  const node=(tag,content,to=panel)=>{const n=document.createElement(tag);n.textContent=content;to.append(n);return n};
  const blackjack=station.kind==='blackjack',busy=turning||table.busy;
  // the balance waits for the cards and the reels, so it does not give the result away
  if(!busy)bank=wallet.balance;
  const b=node('div',bank.toLocaleString());b.className='bank';node('small','practice chips',b);
  const button=(label,key,fn,enable,main)=>{const n=node('button',label);n.type='button';n.disabled=!enable;if(main)n.className='main';if(key)node('kbd',key==='space'?'Space':key.toUpperCase(),n);n.onclick=fn;if(enable&&key)keys[key]=fn};
  const wager=()=>{for(const[n,c]of BETS){const k=node('button',String(n));k.type='button';k.className='chip';k.setAttribute('style','--c:'+c);k.setAttribute('aria-label','Bet '+n);k.setAttribute('aria-pressed',String(n===bet));k.disabled=busy||!wallet.canAfford(n);k.onclick=()=>{bet=n;if(blackjack)table.bet(n);render()}}};
  if(blackjack){
   const act=a=>{if(table.busy)return;if(a==='deal'){if(!bj.start(bet))return}else if(!bj[a]())return;const e=bj.takeEvents();room.showCards({dealer:[],hands:[]},e);table.sync(bj.view(),render);render()};
   if(bj.canStart&&!busy){wager();button('Deal','space',()=>act('deal'),wallet.canAfford(bet),true)}
   else for(const[a,label,key]of[['hit','Hit','h'],['stand','Stand','s'],['double','Double','d'],['split','Split','p']])if(a!=='split'||bj.actions.split)button(label,key,()=>act(a),!busy&&bj.actions[a],a==='hit');
  }else{const said=node('div',turning?'Spinning…':notice||'Match two or three');said.className='said';said.setAttribute('role','status');wager();
   button('Spin','space',()=>{if(turning)return;const at=station,result=slots[at.index].spin(bet);if(!result)return;turning=true;render();room.spin(at.index,result.reels,()=>{turning=false;notice=result.net>0?'You win +'+result.net:result.net===0?'Two match, bet back':'No match −'+-result.net;render()})},!busy&&wallet.canAfford(bet),true)}
  if(wallet.canRefill()&&(!blackjack||bj.canStart)&&!busy)button('Refill','',()=>{wallet.refill();notice='';render()},true);
 }
 // H, S, D and P play the hand and Space deals or spins. Taken before the walking keys see them
 window.addEventListener?.('keydown',e=>{if(!station||e.ctrlKey||e.metaKey||e.altKey)return;const k=e.key===' '?'space':e.key.toLowerCase();if(!/^(space|h|s|d|p)$/.test(k))return;e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)keys[k]?.()},true);
 return{open(g,s){room=g;station=s;notice='';if(s.kind==='blackjack'){table.enter(s.spot);table.bet(bet)}render()},close(){if(station?.kind==='blackjack'){while(bj.phase==='player')bj.stand();room?.clear();bj.takeEvents();table.leave()}station=room=null;panel.hidden=true}};
}
