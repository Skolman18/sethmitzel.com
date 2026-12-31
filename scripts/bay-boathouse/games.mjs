// Simulation only: chips are memory-only and have no cash value.
// Original game rules module; reuses Sibley Bay owner's RNG and wallet utilities.
import {randomInt,shuffle} from './rng.mjs';
import {Wallet,MemoryBackend} from './wallet.mjs';
export const RANKS=['A','2','3','4','5','6','7','8','9','10','J','Q','K'], SUITS=['♠','♥','♦','♣'];
export const makeDeck=()=>SUITS.flatMap(suit=>RANKS.map(rank=>({rank,suit})));
export const cardValue=rank=>rank==='A'?11: ['J','Q','K'].includes(rank)?10:Number(rank);
export const value=cards=>{let total=0,aces=0;for(const c of cards){total+=cardValue(c.rank);if(c.rank==='A')aces++}while(total>21&&aces){total-=10;aces--}return {total,soft:aces>0,bust:total>21}};
const natural=h=>!h.split&&h.cards.length===2&&value(h.cards).total===21;
export const newWallet=()=>new Wallet(new MemoryBackend());
const validBet=(w,n)=>Number.isSafeInteger(n)&&n>=10&&n<=100&&n%2===0&&w.canAfford(n);
const safeCard=c=>c&&RANKS.includes(c.rank)&&SUITS.includes(c.suit);
export class Blackjack {
 constructor(wallet,{rand=randomInt,deckFactory=null}={}){this.wallet=wallet;this.rand=rand;this.deckFactory=deckFactory;this.phase='idle';this.dealer=[];this.hands=[];this.active=0;this.events=[];this.last=null;this.staked=0;this.deck=[]}
 get canStart(){return this.phase==='idle'||this.phase==='settled'}
 get hand(){return this.hands[this.active]}
 get actions(){const h=this.hand,p=this.phase==='player';return {deal:this.canStart,hit:p&&!h.done&&value(h.cards).total<21,stand:p&&!h.done,double:p&&!h.done&&h.cards.length===2&&!h.splitAces&&this.wallet.canAfford(h.bet),split:p&&!h.done&&!h.split&&this.hands.length===1&&h.cards.length===2&&h.cards[0].rank===h.cards[1].rank&&this.wallet.canAfford(h.bet)}}
 draw(to,index=0,faceDown=false){const c=this.deck.shift();if(!c)throw Error('Deck exhausted');(to==='dealer'?this.dealer:this.hands[index].cards).push(c);this.events.push({type:'card',to,index,card:faceDown?null:{...c},faceDown});return c}
 start(bet){if(!this.canStart||!validBet(this.wallet,bet))return false;const deck=this.deckFactory?this.deckFactory():shuffle(makeDeck(),this.rand);if(deck.length!==52||!deck.every(safeCard)||new Set(deck.map(c=>c.rank+c.suit)).size!==52)throw Error('Invalid deck');
  if(!this.wallet.wager('boathouse-blackjack',bet,'Practice round'))return false;
  this.phase='player';this.hands=[{cards:[],bet,split:false,done:false}];this.dealer=[];this.active=0;this.staked=bet;this.last=null;this.events=[];this.deck=deck.slice();
  this.draw('player');this.draw('dealer');this.draw('player');this.draw('dealer',0,true);
  if(natural(this.hands[0])||value(this.dealer).total===21){this.hands[0].done=true;this.finish(true)}return true
 }
 hit(){if(!this.actions.hit)return false;this.draw('player',this.active);if(value(this.hand.cards).total>=21){this.hand.done=true;this.advance()}return true}
 stand(){if(!this.actions.stand)return false;this.hand.done=true;this.advance();return true}
 double(){if(!this.actions.double)return false;let h=this.hand;if(!this.wallet.wager('boathouse-blackjack',h.bet,'Double down'))return false;this.staked+=h.bet;h.bet*=2;this.draw('player',this.active);h.done=true;this.advance();return true}
 split(){if(!this.actions.split)return false;const h=this.hand,n=h.bet,c=h.cards.pop();if(!this.wallet.wager('boathouse-blackjack',n,'Split hand')){h.cards.push(c);return false}
  this.staked+=n;const aces=c.rank==='A';h.split=true;h.splitAces=aces;this.hands.push({cards:[c],bet:n,split:true,splitAces:aces,done:false});this.events.push({type:'split'});
  this.draw('player',0);this.draw('player',1);for(const k of this.hands)if(aces||value(k.cards).total===21)k.done=true;
  if(h.done)this.advance();return true
 }
 advance(){if(this.phase!=='player')return;const n=this.hands.findIndex(h=>!h.done);if(n>=0){this.active=n;return}this.finish(false)}
 finish(initial){if(this.phase!=='player')return;this.phase='dealer';this.events.push({type:'reveal',card:{...this.dealer[1]}});const dn=this.dealer.length===2&&value(this.dealer).total===21;
  if(!dn&&!initial&&this.hands.some(h=>!value(h.cards).bust)){while(value(this.dealer).total<17)this.draw('dealer')};
  const d=value(this.dealer),results=[];let returned=0;
  for(const h of this.hands){const v=value(h.cards);let status='Loss',pay=0;
   if(v.bust)status='Bust';else if(dn){if(natural(h)){status='Push';pay=h.bet}}
   else if(natural(h)){status='Blackjack';pay=h.bet*2.5}
   else if(d.bust||v.total>d.total){status='Win';pay=h.bet*2}
   else if(v.total===d.total){status='Push';pay=h.bet}
   returned+=pay;results.push({status,total:v.total,returned:pay,bet:h.bet})
  }
  this.phase='settled';const net=this.wallet.settle('boathouse-blackjack',returned,this.staked,results.map(r=>r.status).join(', '));
  this.last={results,dealerTotal:d.total,returned,net};this.events.push({type:'settled',result:this.last})
 }
 view(){return {phase:this.phase,active:this.active,hands:this.hands.map(h=>({cards:h.cards.map(c=>({...c})),bet:h.bet,total:value(h.cards).total,done:h.done})),dealer:this.dealer.map((c,i)=>i===1&&this.phase==='player'?null:{...c}),dealerTotal:this.phase==='player'?(this.dealer[0]?value([this.dealer[0]]).total:0):value(this.dealer).total,last:this.last}}
 takeEvents(){const a=this.events;this.events=[];return a}
}
export const SYMBOLS=['anchor','fish','star','buoy','wave','boat'];
export const SLOT_PAY=Object.freeze({star:12,otherThree:6,twoMatch:1});
export const slotMultiplier=r=>{if(r.length!==3||!r.every(s=>SYMBOLS.includes(s)))throw Error('Invalid reel values');if(r[0]===r[1]&&r[1]===r[2])return r[0]==='star'?SLOT_PAY.star:SLOT_PAY.otherThree;return new Set(r).size===2?SLOT_PAY.twoMatch:0};
export class Slots {
 constructor(wallet,{rand=randomInt,id='1'}={}){this.wallet=wallet;this.rand=rand;this.id=id;this.result=null}
 spin(bet=20){if(!validBet(this.wallet,bet))return false;const reels=Array.from({length:3},()=>SYMBOLS[this.rand(SYMBOLS.length)]);const mul=slotMultiplier(reels);if(!this.wallet.wager('boathouse-slots',bet,'Practice spin '+this.id))return false;const returned=mul*bet,net=this.wallet.settle('boathouse-slots',returned,bet,mul?'Match':'No match');return this.result={reels,mul,returned,net,bet}}
}
