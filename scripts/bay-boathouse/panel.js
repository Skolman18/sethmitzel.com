import {Blackjack,Slots,newWallet} from './games.mjs';
import {CABINETS} from './layout.mjs';
// Memory-only, independent of the existing player cash; no cashout, purchase or persistent balance.
const CSS=`#bay-game-panel{position:fixed;left:18px;bottom:calc(38px + env(safe-area-inset-bottom));z-index:15;width:min(340px,calc(100vw - 24px));box-sizing:border-box;padding:14px 16px;border-radius:6px;background:#0c0c0ef5;color:#f4ecda;border:1px solid #a57f3f;font:500 14px/1.4 system-ui;max-height:56vh;overflow:auto}
#bay-game-panel[hidden]{display:none}
#bay-game-panel header{display:flex;justify-content:space-between;align-items:baseline;gap:12px}
#bay-game-panel h2{font:600 19px Georgia,serif;margin:0;color:#f6c878}
#bay-game-panel p{margin:8px 0 0}
#bay-game-panel small{display:block;margin-top:9px;color:#b9b0a0;font-size:12px}
#bay-game-panel .hand{display:flex;align-items:center;gap:4px;flex-wrap:wrap}
#bay-game-panel .hand b{width:92px;font-weight:500;color:#d9cfbc}
#bay-game-panel .hand.on b{color:#f6c878}
#bay-game-panel .hand i{font:700 16px/30px Georgia,serif;min-width:30px;text-align:center;border-radius:3px;background:#f8f4e9;color:#15232a}
#bay-game-panel .hand i.red{color:#a92132}
#bay-game-panel .hand i.back{background:#2a4354;color:#d5c093}
#bay-game-panel .said{font-weight:700;color:#f6c878;min-height:20px}
#bay-game-panel .row{display:flex;gap:6px;flex-wrap:wrap;margin-top:10px}
#bay-game-panel button,#bay-game-panel select{min-height:38px;border:1px solid #6e5a38;border-radius:4px;padding:0 13px;background:#1d1c1e;color:#fff;font:600 14px system-ui;cursor:pointer}
#bay-game-panel button:not(:disabled):hover{background:#33291a}
#bay-game-panel button.main:not(:disabled){background:#c8933f;border-color:#c8933f;color:#140d04}
#bay-game-panel button:focus-visible,#bay-game-panel select:focus-visible{outline:2px solid #fff;outline-offset:1px}
#bay-game-panel button:disabled,#bay-game-panel select:disabled{opacity:.35;cursor:default}
@media(max-width:760px){#bay-game-panel{left:12px;right:12px;bottom:calc(10px + env(safe-area-inset-bottom));width:auto;padding:11px 13px}#bay-game-panel button,#bay-game-panel select{min-height:44px;flex:1 1 auto;padding:0 10px}body:has(#bay-game-panel:not([hidden])) #acts{bottom:auto;top:calc(76px + env(safe-area-inset-top))}}`;
export function makeGamingPanel(){
 const wallet=newWallet(),bj=new Blackjack(wallet),slots=CABINETS.map((_,id)=>new Slots(wallet,{id:String(id+1)}));
 let station,room,notice='',bet=20,turning=false;
 const panel=document.createElement('section');panel.id='bay-game-panel';panel.hidden=true;panel.setAttribute('aria-label','Boathouse practice games');document.body.append(panel);
 const css=document.createElement('style');css.textContent=CSS;document.head.append(css);
 function render(){
  if(!station)return;panel.hidden=false;panel.replaceChildren();
  const node=(tag,content,to=panel)=>{const n=document.createElement(tag);n.textContent=content;to.append(n);return n};
  const blackjack=station.kind==='blackjack',v=bj.view(),head=node('header','');node('h2',blackjack?'Blackjack':'River Reels '+(station.index+1),head);node('span',wallet.balance.toLocaleString()+' chips',head);
  if(blackjack&&v.dealer.length){const hand=(name,cards,on)=>{const p=node('p','');p.className=on?'hand on':'hand';node('b',name,p);for(const c of cards){const i=node('i',c?c.rank+c.suit:'?',p);i.className=c?(/[♥♦]/.test(c.suit)?'red':''):'back'}};
   hand('Dealer '+v.dealerTotal,v.dealer,false);v.hands.forEach((h,i)=>hand((v.hands.length>1?'Hand '+(i+1):'You')+' '+h.total,h.cards,v.phase==='player'&&v.active===i))}
  const slot=slots[station.index],said=node('p',turning?'Spinning…':notice||(blackjack?(bj.canStart?'Place your bet.':'Your move.'):'Match two to get your bet back, three to win.'));said.className='said';said.setAttribute('role','status');
  const row=node('div','');row.className='row';const button=(label,fn,enable,main)=>{const b=node('button',label,row);b.type='button';b.disabled=!enable;if(main)b.className='main';b.onclick=fn};
  const sel=node('select','',row);sel.setAttribute('aria-label','Bet');for(const n of[10,20,50,100]){const o=document.createElement('option');o.value=n;o.textContent='Bet '+n;sel.append(o)}sel.value=bet;sel.disabled=turning||blackjack&&!bj.canStart;sel.onchange=()=>{bet=Number(sel.value);render()};
  if(blackjack){
   const act=a=>{if(a==='deal'){if(!bj.start(bet))return}else if(!bj[a]())return;room.showCards(bj.view(),bj.takeEvents(),station.spot);const l=bj.phase==='settled'&&bj.last;notice=l?l.results.map(r=>r.status).join(' / ')+' · '+(l.net>0?'+':'')+l.net+' chips':'';render()};
   if(bj.canStart)button('Deal',()=>act('deal'),wallet.canAfford(bet),true);
   else for(const[a,label]of[['hit','Hit'],['stand','Stand'],['double','Double'],['split','Split']])if(a!=='split'||bj.actions.split)button(label,()=>act(a),bj.actions[a],a==='hit');
  }else button('Spin',()=>{if(turning)return;const at=station,result=slot.spin(bet);if(!result)return;turning=true;render();room.spin(at.index,result.reels,()=>{turning=false;notice=result.net>0?'You win! +'+result.net+' chips':result.net===0?'Two match. Bet returned.':'No match. '+result.net+' chips';render()})},!turning&&wallet.canAfford(bet),true);
  if(wallet.canRefill()&&(!blackjack||bj.canStart)&&!turning)button('Refill chips',()=>{wallet.refill();notice='';render()},true);
  node('small','Practice chips only, no money value.');
 }
 return{open(g,s){room=g;station=s;notice='';render()},close(){if(station?.kind==='blackjack'){while(bj.phase==='player')bj.stand();room?.clear();bj.takeEvents()}station=room=null;panel.hidden=true}};
}
