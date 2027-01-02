// The match itself. It runs in one browser only, the one that started it, and everyone else hears from it. No screen, no network: just rules.
import {STARTS,HALF,clear,EYE} from './arena.mjs';
import {Bot} from './bots.mjs';
// pain: of 100. head: times more. far: from here on it does less. mag: rounds, load: seconds to reload
export const GUN=[null,{name:'Handgun',pain:34,head:1.6,gap:.17,mag:12,load:1.3,far:18,walk:1},{name:'Sniper rifle',pain:100,head:2,gap:.95,mag:5,load:2.4,far:200,walk:.9},{name:'Honey Badger',pain:26,head:1.45,gap:.135,mag:30,load:1.9,far:26,walk:.96}];
export const LIMIT=30, MINUTES=6, BACK=3, SAFE=1.5, MOST=8, FULL=6;
const NAMES=['Walleye','Pike','Perch','Sauger','Bluegill','Crappie','Sturgeon','Goldeye'];
export const tidy=s=>String(s??'').replace(/[^\p{L}\p{N} _.\-]/gu,'').replace(/\s+/g,' ').trim().slice(0,14)||'Player';
const num=(v,a,b)=>typeof v==='number'&&Number.isFinite(v)?Math.min(b,Math.max(a,v)):null;
export class Match{
 // tell(to,message): to one player by id, or to everyone with null
 constructor({tell,bots=true,rand=Math.random}){this.tell=tell;this.fill=bots;this.rand=rand;this.P=new Map();this.next=1;this.t=0;this.phase='ready';this.left=4;this.score=[0,0]}
 get people(){return[...this.P.values()]}
 foes(p){return this.people.filter(q=>q.team!==p.team&&q.alive)}
 size(team,human){return this.people.filter(q=>q.team===team&&(!human||!q.bot)).length}
 join(name,bot=false){if(!bot&&this.people.filter(q=>!q.bot).length>=MOST)return null;const h=[this.size(0,!bot),this.size(1,!bot)],team=h[0]===h[1]?(this.size(0)<=this.size(1)?0:1):h[0]<h[1]?0:1,id=this.next++;
  const p={id,name:tidy(name),team,bot:null,x:0,y:0,z:0,yaw:0,pitch:0,v:0,gun:3,hp:100,alive:false,wait:0,safe:0,hurt:-9,shot:-9,k:0,d:0,run:0};if(bot)p.bot=new Bot(p,this);this.P.set(id,p);if(!bot)this.even();this.spawn(p);this.list();return p}
 leave(id){if(!this.P.delete(id))return;this.even();this.list()}
 // computer players make up the numbers and step aside for people
 even(){const go=(t,d)=>{const b=this.people.filter(q=>q.bot&&q.team===t);if(d<0)this.P.delete(b.at(-1)?.id);else{const used=new Set(this.people.map(q=>q.name)),n=NAMES.find(q=>!used.has(q))||'Minnow',id=this.next++,p={id,name:n,team:t,bot:null,x:0,y:0,z:0,yaw:0,pitch:0,v:0,gun:3,hp:100,alive:false,wait:0,safe:0,hurt:-9,shot:-9,k:0,d:0,run:0};p.bot=new Bot(p,this);this.P.set(id,p);this.spawn(p)}};
  const want=this.fill?Math.max(FULL/2,this.size(0,true),this.size(1,true)):0;for(const t of[0,1]){for(let i=0;i<9&&this.size(t)<want;i++)go(t,1);for(let i=0;i<9&&this.size(t)>want&&this.people.some(q=>q.bot&&q.team===t);i++)go(t,-1)}}
 list(to=null){this.tell(to,{t:'who',L:this.people.map(p=>({id:p.id,n:p.name,team:p.team,bot:!!p.bot,k:p.k,d:p.d})),sc:this.score})}
 // as far from the other team as can be, out of their sight, and not on top of anyone
 spawn(p){const F=this.foes(p),all=this.people.filter(q=>q!==p&&q.alive);let best=null,top=-1e9;const fresh=this.phase==='ready';for(const[x,z]of STARTS){let s=this.rand()*4;if(fresh)s+=(p.team?x:-x)*3;let d=40;for(const q of F){d=Math.min(d,Math.hypot(q.x-x,q.z-z));if(clear([x,EYE,z],[q.x,q.y+EYE,q.z]))s-=14}s+=d;for(const q of all)if(Math.hypot(q.x-x,q.z-z)<1.6)s-=60;if(s>top){top=s;best=[x,z]}}
  Object.assign(p,{x:best[0],y:0,z:best[1],yaw:Math.atan2(best[0],best[1]),pitch:0,v:0,hp:100,alive:true,safe:this.t+SAFE,wait:0,run:0});p.bot?.fresh();this.tell(null,{t:'spawn',id:p.id,x:p.x,z:p.z,yaw:p.yaw})}
 // what one player's browser says about himself. Nothing it sends is taken on trust
 hear(id,m){const p=this.P.get(id);if(!p||p.bot||!m||typeof m!=='object')return;
  if(m.t==='me'&&Array.isArray(m.p)){if(!p.alive)return;const[x,y,z,yaw,pitch,v,gun]=m.p,a=[num(x,-HALF[0],HALF[0]),num(y,-1,9),num(z,-HALF[1],HALF[1]),num(yaw,-1e4,1e4),num(pitch,-1.5,1.5),num(v,0,12)];if(a.includes(null))return;[p.x,p.y,p.z,p.yaw,p.pitch,p.v]=a;if(GUN[gun])p.gun=gun}
  else if(m.t==='shot'&&p.alive&&GUN[m.gun]&&Array.isArray(m.to)){const to=m.to.slice(0,3).map(q=>num(q,-2000,2000));if(to.length<3||to.includes(null))return;this.tell(null,{t:'shot',id,gun:m.gun,to})}
  else if(m.t==='hit'&&GUN[m.gun]){const q=this.P.get(m.id),g=GUN[m.gun];if(!q||!p.alive||this.t-p.shot<g.gap*.55)return;p.shot=this.t;this.harm(p,q,m.gun,!!m.head)}}
 harm(p,q,gun,head){if(this.phase!=='live'||!q.alive||q.team===p.team||this.t<q.safe)return false;const g=GUN[gun],d=Math.hypot(p.x-q.x,p.z-q.z),n=g.pain*(head?g.head:1)*(d>g.far?.7:1);p.safe=0;q.hp-=n;q.hurt=this.t;this.tell(q.id,{t:'hurt',hp:Math.max(0,Math.round(q.hp)),x:p.x,z:p.z});
  if(q.hp>0)return false;q.hp=0;q.alive=false;q.wait=BACK;q.d++;q.run=0;p.k++;p.run++;this.score[p.team]++;this.tell(null,{t:'kill',by:p.id,id:q.id,gun,head,run:p.run,x:p.x,z:p.z,sc:this.score});this.list();if(this.score[p.team]>=LIMIT)this.over();return true}
 over(){if(this.phase!=='live')return;this.phase='over';this.left=12;const[a,b]=this.score;this.tell(null,{t:'phase',ph:'over',win:a===b?-1:a>b?0:1})}
 begin(){this.score=[0,0];for(const p of this.P.values()){p.k=p.d=p.run=0;p.alive=false}this.phase='ready';this.left=4;this.even();for(const p of this.P.values())this.spawn(p);this.list();this.tell(null,{t:'phase',ph:'ready'})}
 step(dt){this.t+=dt;this.left-=dt;if(this.left<=0){if(this.phase==='ready'){this.phase='live';this.left=MINUTES*60;this.tell(null,{t:'phase',ph:'live'})}else if(this.phase==='live')this.over();else this.begin()}
  for(const p of this.P.values()){if(!p.alive){if(this.phase==='live'&&(p.wait-=dt)<=0)this.spawn(p);continue}if(p.hp<100&&this.t-p.hurt>4.5)p.hp=Math.min(100,p.hp+45*dt);if(p.bot&&this.phase==='live')p.bot.step(dt);else if(p.bot)p.v=0}}
 // where everyone is, small enough to send twenty times a second
 look(){const r=v=>Math.round(v*100)/100;return{t:'s',ph:this.phase,left:Math.ceil(this.left),sc:this.score,P:this.people.map(p=>[p.id,r(p.x),r(p.y),r(p.z),r(p.yaw),r(p.pitch),r(p.v),p.gun,Math.round(p.hp),p.alive?1:0])}}
}
