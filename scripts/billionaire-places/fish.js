import * as T from 'three';
// Fishing for walk mode: buy bait and a pole at the market, stand anywhere near open water, cast, wait for a bite, and reel it in.
//   W.water = {wet, y}, W.shop = [x,z] the bait counter
const $=i=>document.getElementById(i);
import {loadFish,makeBody,swim,flop} from './fishbody.js';
import {makeTackle} from './tackle.js';
import {stash,setupStash,refresh,addFish} from './stash.js';
// name, how often it takes worms or minnows, length in inches, pounds at the longest, fight 0 to 1, how much it likes to jump
const KIND={
 bluegill:{n:'Bluegill',worm:38,min:6,len:[5,10.5],lb:1.3,pw:.15,j:.1},
 largemouth:{n:'Largemouth bass',worm:14,min:22,len:[10,23],lb:8.5,pw:.55,j:.85},
 smallmouth:{n:'Smallmouth bass',worm:15,min:22,len:[9,21],lb:6,pw:.6,j:.95},
 walleye:{n:'Walleye',worm:12,min:28,len:[12,29],lb:9.5,pw:.45,j:.12},
 pike:{n:'Northern pike',worm:6,min:20,len:[18,42],lb:21,pw:.8,j:.5},
 carp:{n:'Carp',worm:18,min:4,len:[15,36],lb:24,pw:.7,j:.15}};
const pick=b=>{const L=Object.keys(KIND),t=L.reduce((a,k)=>a+KIND[k][b],0);let r=Math.random()*t;for(const k of L)if((r-=KIND[k][b])<=0)return k;return'bluegill'};
export function makeFish({W,root,cam,busy}){
 const N=W.water,G=new T.Group();G.userData.move=1;G.userData.boat=1;root.add(G);G.visible=false;
 let pole=false,packed=false,worm=0,min=0,bait='worm',st='idle',t=0,T0=0,nib=0,far=0,ten=0,run=0,hook=null,hold=false,wet=false,sub=0,aim=0,rest=-2,slack=0,msg='',msgT=0,shopNear=false,can=null,key='',cx=0,cz=0,ph=0,last=null;
 let down=null,downNear=false;const gear={reach:()=>true},KEYS={go:'F',reel:'F',pole:'P',pack:'P',unpack:'P',drop:'O',take:'O',swap:'N'};const log=stash.log;stash.tackle=()=>({pole:pole||packed,packed,down:!!down,worm,min});setupStash(KIND);
 // the pole in your hands
 const TK=makeTackle(),rod=TK.rod,line=TK.line,LEAD=1.02;G.add(rod,line);
 // the pole when you set it down: it lies on its side where you left it
 const lay=rod.clone(true);lay.visible=false;lay.userData.move=1;root.add(lay);
 const bob=new T.Group();bob.add(new T.Mesh(new T.SphereGeometry(.075,18,9,0,6.3,0,1.57),new T.MeshStandardMaterial({color:'#d5281f',roughness:.3,emissive:'#5a0a06'})),new T.Mesh(new T.SphereGeometry(.075,18,9,0,6.3,1.57,1.57),new T.MeshStandardMaterial({color:'#f6f4ee',roughness:.3})));{const s=new T.Mesh(new T.CylinderGeometry(.008,.008,.13,6),new T.MeshStandardMaterial({color:'#f2cf3a'}));s.position.y=.12;bob.add(s)}G.add(bob);
 // under the bobber: a short leader, a split shot, the hook and the bait
 const bait3=new T.Group();bob.add(bait3);{const a=(g,c,y,o={})=>{const m=new T.Mesh(g,new T.MeshStandardMaterial({color:c,roughness:.5,...o}));m.position.y=y;bait3.add(m);return m};a(new T.CylinderGeometry(.0012,.0012,.3,5),'#e8eeee',-.2);a(new T.SphereGeometry(.009,10,8),'#6f767b',-.24,{metalness:.6});const h=new T.CatmullRomCurve3([[0,.045,0],[0,0,0],[.006,-.018,0],[.02,-.02,0],[.026,-.006,0],[.024,.008,0]].map(q=>new T.Vector3(...q)));a(new T.TubeGeometry(h,18,.0016,6),'#c4cacd',-.38,{metalness:.85,roughness:.25});
  bait3.worm=a(new T.TubeGeometry(new T.CatmullRomCurve3([[-.01,.03,0],[.004,.012,.004],[0,-.012,-.004],[.014,-.024,.003],[.022,-.045,0],[.012,-.068,.006]].map(q=>new T.Vector3(...q))),26,.0045,7),'#9a4a3c',-.375);bait3.min=a(new T.SphereGeometry(1,14,10).scale(.008,.034,.013),'#b9c6bd',-.4,{metalness:.5,roughness:.25})}
 const rings=[0,1,2,3].map(()=>{const m=new T.Mesh(new T.RingGeometry(.86,1,40).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:'#e9f4f7',transparent:true,opacity:0,depthWrite:false}));m.renderOrder=5;m.a=9;G.add(m);return m});let ri=0;const ring=(x,z,s=1)=>{const m=rings[ri=(ri+1)%4];m.a=0;m.s=s;m.position.set(x,N.y+.05,z)};
 const drops=new T.Points(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(new Float32Array(60*3).fill(-50),3)),new T.PointsMaterial({color:'#f1f8fa',size:.05,transparent:true,opacity:.85,depthWrite:false}));drops.frustumCulled=false;G.add(drops);const DP=Array.from({length:60},()=>[0,-50,0,0,0,0]);let di=0;const splash=(x,z,n,s)=>{ring(x,z,s);for(let i=0;i<n;i++){const a=Math.random()*6.3,r=Math.random()*s;DP[di=(di+1)%60]=[x,N.y+.05,z,Math.cos(a)*r,1+Math.random()*1.8*s,Math.sin(a)*r]}};
 const show=new T.Group();G.add(show);let shapes=null,F=null;const bodies={},ready=()=>loadFish().then(s=>shapes=s),fetchFish=k=>{if(!shapes)return null;return bodies[k]=bodies[k]||makeBody(k,shapes)},put=(k,L)=>{show.clear();F=fetchFish(k);if(F){F.scale.setScalar(L);show.add(F)}show.visible=!!F},qa=new T.Quaternion(),qb=new T.Quaternion(),eu=new T.Euler();let leap=9,jumpY=0,rp=0,ps=0,pv=0,rel=false;const v3=new T.Vector3(),fw=new T.Vector3(),b0=new T.Vector3(),lp=new T.Vector3(),cr=new T.Vector3(),d3=new T.Vector3(),UP=new T.Vector3(0,1,0);
 const say=(m,s=4)=>{msg=m;msgT=s;ui()},stock=()=>bait==='worm'?worm:min,other=()=>{if(!stock())bait=bait==='worm'&&min?'min':worm?'worm':bait};
 // farthest open water along where you look
 const reach=(p,yaw,m=15)=>{const s=-Math.sin(yaw),c=-Math.cos(yaw);let b=0,gap=0;for(let d=2;d<=m;d+=.75){if(N.wet(p.x+s*d,p.z+c*d)&&!W.solid(p.x+s*d,p.z+c*d)&&W.at(p.x+s*d,p.z+c*d,.66)==null)b=d;else if(b&&++gap>8)break}return b};
 const ui=()=>{const B=[],in_=st!=='idle';refresh();if(shopNear&&!in_){if(!pole&&!packed)B.push(['pole','Pick up a pole']);if(!W.onWormSale)B.push(['worm','Buy 12 worms']);B.push(['min','Buy 12 minnows'])}else if(!pole&&down&&downNear&&!in_)B.push(['take','Pick up your pole']);else if(packed&&wet&&!in_&&gear.reach())B.push(['unpack','Get your pole out']);else if(pole){if(st==='idle'){if(can)B.push(['go','Cast']);if(can&&worm&&min)B.push(['swap',bait==='worm'?'Switch to minnows':'Switch to worms']);if(gear.reach())B.push(['pack','Put the pole on your backpack']);B.push(['drop','Put the pole down'])}else if(st==='wait'||st==='fly')B.push(['go','Reel in']);else if(st==='bite')B.push(['go','Pull up!']);else if(st==='fight')B.push(['reel','Hold to reel']);else if(st==='held')B.push(['go','Let it go'])}
  const n=JSON.stringify([B,msg,pole,worm,min,bait,st==='held'&&last]);if(n===key)return;key=n;const box=$('wfish');box.hidden=!(B.length||msg);const say_=$('wfsay');say_.textContent=msg;say_.hidden=!msg;const row=$('wfbtn');row.innerHTML='';for(const[a,l]of B){const b=document.createElement('button');b.textContent=l;b.dataset.a=a;if(KEYS[a])b.dataset.key=KEYS[a];if(/^(go|reel|pole|sub|take)$/.test(a))b.className='hot';if(a==='reel'){b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);hold=true};b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>hold=false;b.oncontextmenu=e=>e.preventDefault()}else b.onclick=()=>act(a);row.append(b)}
  $('wkit').hidden=!pole;$('wkit').textContent=worm+' worms, '+min+' minnows';};
 const home=()=>{if(st==='held'){TK.len=LEAD;TK.drop()}st='idle';hook=null;hold=false;show.visible=false;F=null;$('wten').hidden=true};
 const act=a=>{if(/^(pole|worm|min)$/.test(a))ready();if(a==='pole'){pole=true;down=null;lay.visible=false;say(worm||min?'You have a pole. Walk down to any water and cast.':'You have a pole. Grab some worms or minnows too.',7)}
  else if(a==='worm'||a==='min'){a==='worm'?worm+=12:min+=12;bait=a;say(pole?'Good to go. Walk down to any water and cast.':'Now pick up a pole.',6)}
  else if(a==='pack'&&pole&&st==='idle'){pole=false;packed=true;can=null;G.visible=false;TK.reset();say('Your pole is on your backpack. Get it out again by any water.',5)}
  else if(a==='unpack'&&packed&&gear.reach()){packed=false;pole=true;say('')}
  else if(a==='drop'&&pole&&st==='idle'){let x,z,y=null;for(const d of[1.9,1.5,1.1,.8]){x=pos.x-Math.sin(yaw)*d;z=pos.z-Math.cos(yaw)*d;y=W.solid(x,z)?null:W.at(x,z,pos.y)??null;if(y!=null&&Math.abs(y-pos.y)<.4)break;y=null}if(y==null){x=pos.x;z=pos.z;y=pos.y}pole=false;can=null;TK.reset();TK.bend(0,0);down=[x,z];downNear=true;G.visible=false;lay.visible=true;lay.position.set(x-Math.cos(yaw)*.9,y+.045,z+Math.sin(yaw)*.9);lay.rotation.set(0,yaw-Math.PI/2,1.45,'YXZ');window.SHADE&&SHADE();say('Your pole stays right here until you come back for it. It is marked on the map.',5)}
  else if(a==='take'&&down){pole=true;down=null;lay.visible=false;say('You have your pole back.',3)}
  else if(a==='swap'){bait=bait==='worm'?'min':'worm';say(bait==='worm'?'Worms: good for bluegill, carp and bass.':'Minnows: good for walleye, pike and bass.',5)}
  else if(a==='go'){if(st==='idle')cast();else if(st==='wait'||st==='fly'){home();say(nib?'Too soon. It let go.':'Reeled in.',2.5)}else if(st==='bite')set();else if(st==='held'){splash(cx,cz,14,1);home();say('')}}ui()};
 let pos=null,yaw=0;const from=new T.Vector3();
 const cast=()=>{if(!pole||!can)return;other();if(!stock())return say('Out of bait. The market by the harbor has more.',6);const d=Math.max(3,can-(can>8?1.5+Math.random()*2.5:.5));const Y=yaw+aim;cx=pos.x-Math.sin(Y)*d;cz=pos.z-Math.cos(Y)*d;if(!N.wet(cx,cz)){cx=pos.x-Math.sin(Y)*can;cz=pos.z-Math.cos(Y)*can}from.copy(pos);st='fly';t=0;nib=0;say('')};
 const wait=()=>{st='wait';t=0;nib=0;T0=5+Math.random()*11;splash(cx,cz,10,.8)};
 const set=()=>{const k=pick(bait),f=KIND[k],q=Math.random()**1.7,i=f.len[0]+(f.len[1]-f.len[0])*q,lb=Math.max(.2,f.lb*(i/f.len[1])**3.05*(.9+Math.random()*.2));bait==='worm'?worm--:min--;hook={k,i:Math.round(i*2)/2,lb,pw:Math.min(1,f.pw*(.6+.6*q))};st='fight';t=0;far=1;ten=.35;run=0;rest=-2;slack=0;splash(cx,cz,16,1.2);leap=9;put(k,i*.0254*1.5);show.visible=false;say('Fish on! Hold to reel, and ease off when the bar turns red.',5);$('wten').hidden=false};
 const land=()=>{const f=KIND[hook.k],o=addFish(hook.k,hook.i,+hook.lb.toFixed(1)),big=hook.i>o.i;st='held';t=0;hold=false;$('wten').hidden=true;put(hook.k,hook.i*.0254*1.12);show.userData.from=bob.position.clone();splash(bob.position.x,bob.position.z,26,1.5);last=hook.k+hook.i;say(`${f.n}, ${hook.i} inches, ${hook.lb<10?hook.lb.toFixed(1):Math.round(hook.lb)} pounds.${big?(o.c?' Your biggest yet!':' Your first one!'):''}`,999)};
 const lost=m=>{home();say(m,4)};
 W.onWormSale?.(count=>{ready();worm+=count;bait='worm';say(count+' worms added to your fishing kit.',5)});
 // keys. p: pole in hand or on the backpack, o: set it down or pick it up, n: other bait
 const keys=q=>{if(st!=='idle')return;const far='Your pole is where you left it. It is marked on the map.';if(q==='n'){if(pole&&worm&&min)act('swap');return}
  if(down){if(downNear)act('take');else say(far,4);return}
  if(!pole&&!packed){if(shopNear)act('pole');else say('You do not have a pole yet. The bait counter at On the Run has them.',5);return}
  if(packed){if(!gear.reach())return say('Your pole is on your backpack, and your backpack is marked on the map.',5);act('unpack');if(q==='o')act('drop');return}
  if(q==='p'&&gear.reach())act('pack');else act('drop')};
 ui();return{gear,keys,say,refresh:ui,get down(){return down},get pole(){return pole},get packed(){return packed},clone:()=>{const c=lay.clone(true);c.traverse(o=>o.visible=true);return c},get dbg(){return{leap,down,lay,TK,bob}},get active(){return st!=='idle'},get state(){return st},get kit(){return{pole,worm,min,bait,can,log,hook,ten,far}},act,
  press(d){if(st==='fight'){hold=!!d;return true}if(!d)return st!=='idle';if(st!=='idle'){act('go');return true}if(can&&pole){act('go');return true}return false},
  tap(){if(st==='fight')return true;if(st==='bite'||st==='held'){act('go');return true}return st!=='idle'},
  hide(){if(st!=='idle')home();G.visible=false;can=null;shopNear=false;msg='';ui()},
  step(dt,p,y,moving){pos=p;yaw=y;t+=dt;if(msgT>0&&msgT<900&&(msgT-=dt)<=0){msg='';ui()}
   const sn=!!W.shop&&Math.hypot(p.x-W.shop[0],p.z-W.shop[1])<2.6;if(sn!==shopNear){shopNear=sn;ui()}
   const wn=!!down&&Math.hypot(p.x-down[0],p.z-down[1])<2.4&&Math.abs(lay.position.y-p.y)<1.5;if(wn!==downNear){downNear=wn;ui()}
   if(packed&&(ph+=dt)>.4){ph=0;const n=p.y<9&&reach(p,y,12)>2.5;if(n!==wet){wet=n;ui()}}
   G.visible=pole;if(!pole)return;
   if((ph+=dt)>.15&&st==='idle'){ph=0;let r=0;aim=0;for(const o of[0,.22,-.22,.45,-.45,.7,-.7,.95,-.95]){const q=reach(p,y+o);if(q>r+(r?2.5:0)){r=q;aim=o}if(r>7)break}const c=r>=2.5&&p.y<9?r:null;if((c==null)!==(can==null)){can=c;if(c&&!worm&&!min)say('Out of bait. The market by the harbor has more.',4);ui()}can=c}
   if(st!=='idle'&&Math.hypot(p.x-from.x,p.z-from.z)>4&&st!=='held'){lost('You walked off, so you reeled in.')}
   if(st==='held'&&moving&&t>.6){home();say('')}
   // hold the pole low and to the right. It swings on the cast and bends with a fish
   // rest: tip up and out. Cast: back over the shoulder, then forward. Fight: lift against the fish. Held: tip high
   const ease=x=>x*x*(3-2*x),sw=st==='fly'?(t<.26?ease(t/.26)*1.05:t<.44?1.05-1.32*ease((t-.26)/.18):-.27*(1-ease(Math.min(1,(t-.44)/.6)))):0,P0=st==='fight'?.3+.1*ten+.03*Math.sin(t*1.7):st==='bite'?.05:st==='held'?.42*ease(Math.min(1,t/.6)):0;
   rp+=(P0-rp)*Math.min(1,dt*6);rod.position.set(.24,-.3,-.42).applyQuaternion(cam.quaternion).add(cam.position);rod.position.y-=root.position.y;rod.quaternion.copy(cam.quaternion).multiply(qa.setFromEuler(eu.set(.3+sw+rp,-.07,0,'XYZ')));const reeling=(st==='fight'&&hold)||(st==='idle'&&TK.len>LEAD+.05);if(reeling)TK.spin(dt*14);
   const sv=(sw-ps)/Math.max(.004,dt),sa=(sv-pv)/Math.max(.004,dt);ps=sw;pv=sv;bob.scale.setScalar(st==='wait'||st==='bite'||st==='fight'?Math.max(1,bob.position.distanceTo(p)/7):.55);bait3.worm.visible=bait==='worm'&&worm>0;bait3.min.visible=bait==='min'&&min>0;
   if(st==='fly'){if(t<.36)rel=false;else{if(!rel){rel=true;b0.copy(TK.end)}const q=Math.min(1,(t-.36)/1.05);bob.position.set(b0.x+(cx-b0.x)*q,b0.y+(N.y-b0.y)*q+Math.sin(q*Math.PI)*2.1,b0.z+(cz-b0.z)*q);if(q>=1){wait();ui()}}}
   else if(st==='wait'){let d=.012*Math.sin(t*2.1)+.008*Math.sin(t*3.7);const n=T0-t; // a nibble or two, then the real thing
    if(n<3.4){const b=Math.max(0,Math.sin(n*4.4))**6;d-=b*.055;if(b>.9&&nib<9&&Math.floor(n*.7)!==nib-1){nib=Math.floor(n*.7)+1;ring(cx,cz,.45);if(!msg)say('Something is nibbling. Wait for it.',2.6)}}bob.position.set(cx,N.y+.02+d,cz);bob.rotation.set(.12*Math.sin(t*1.7),0,.1*Math.sin(t*1.3));if(t>T0){st='bite';t=0;splash(cx,cz,12,1);say('It went under! Pull up now!',2.4)}}
   else if(st==='bite'){bob.position.set(cx+.08*Math.sin(t*14),N.y-.13-.05*Math.sin(t*9),cz);if(t>2.3){bait==='worm'?worm--:min--;lost('It got away with your bait.')}}
   else if(st==='fight'){run-=dt;if(run<rest){run=.45+hook.pw*1.1;if(leap>1.4&&far>.25&&Math.random()<KIND[hook.k].j){leap=0;jumpY=.35+hook.i*.0254*(.7+.5*Math.random());splash(bob.position.x,bob.position.z,22,1.4);if(!msg||msgT<3)say('It jumped! Keep the line tight.',1.8)}rest=-1.6-Math.random()*2.4}const r=run>0?1:0;ten+=(hold?.3+hook.pw*.2+r*(.3+hook.pw*.45):-.85+r*.35)*dt;ten=Math.max(0,Math.min(1.05,ten));far+=((hold?-(.3-.15*hook.pw):.012)+(r?.05+.07*hook.pw:0)*(hold?.4:1))*dt;far=Math.min(1.25,far);
    const a=Math.atan2(cx-p.x,cz-p.z)+Math.sin(t*1.3)*.16*far,L=Math.hypot(cx-p.x,cz-p.z)*Math.max(.12,far);let X=p.x+Math.sin(a)*L,Q=p.z+Math.cos(a)*L;if(N.wet(X,Q))bob.position.set(X,N.y-.03+.05*Math.sin(t*13),Q);if((ph+=dt)>.3){ph=0;splash(bob.position.x,bob.position.z,r?7:3,r?.9:.5)}
    const e=$('wtenb');e.style.width=Math.min(100,ten*100)+'%';e.style.background=ten>.8?'#d5281f':ten>.6?'#f2b632':'#2f9e5b';if(ten>=1)lost('Snap! The line broke. Ease off when the bar turns red.');else if(ten<=0&&!hold&&(slack+=dt)>7)lost('It shook the hook.');else if(far<=.12)land()}
   // the fish itself: leaping, thrashing at the top, then swung up out of the water and held in front of you
   if(st==='fight'&&F){leap+=dt;const q=leap/.95,x=bob.position.x,z=bob.position.z,a=Math.atan2(x-p.x,z-p.z)+1.2*Math.sin(t*.9);if(q<1){show.visible=true;const vy=1-2*q;show.position.set(x+Math.sin(a)*(q-.5)*1.1,N.y-.1+jumpY*4*q*(1-q),z+Math.cos(a)*(q-.5)*1.1);show.quaternion.setFromEuler(eu.set(.5*Math.sin(t*9),a+1.571,-vy*1.05,'YXZ'));F.pose(flop(t,15,.95),1,t);if(q>.93&&!show.userData.in){show.userData.in=1;splash(show.position.x,show.position.z,30,1.6)}}else{show.userData.in=0;const top=far<.5||run>0;show.visible=top;if(top){show.position.set(x,N.y-hook.i*.0254*.1+.025*Math.sin(t*7),z);show.quaternion.setFromEuler(eu.set(.75+.35*Math.sin(t*3.1),a+1.571+.4*Math.sin(t*2.3),.06*Math.sin(t*5),'YXZ'));F.pose(swim(t,run>0?16:10,run>0?.8:.5),1,t)}}}
   if(st==='held'&&F){const L=hook?hook.i*.0254:.3,u=Math.min(1,t/1.15),e=u*u*(3-2*u);fw.set(cam.low?-.06:0,.035+.01*Math.sin(t*1.6)-(cam.low?.24:0),cam.low?-.56:-.62-L*.46).applyQuaternion(cam.quaternion).add(cam.position);fw.y-=root.position.y;const o=show.userData.from||fw;show.position.lerpVectors(o,fw,e);show.position.y+=Math.sin(e*Math.PI)*.35;
    // hanging nose up from the line at first, then level in your hands, turning a little so you see around it
    qa.copy(cam.quaternion).multiply(qb.setFromEuler(eu.set(.25*Math.sin(t*6),.5*Math.sin(t*4),-1.45,'XYZ')));qb.copy(cam.quaternion).multiply(new T.Quaternion().setFromEuler(eu.set(.1*Math.sin(t*.7),.34*Math.sin(t*.62),.04*Math.sin(t*1.1),'XYZ')));const k=Math.min(1,Math.max(0,(t-.75)/.7)),K=k*k*(3-2*k);show.quaternion.copy(qa).slerp(qb,K);
    // it kicks hard, tires, then kicks again every few seconds
    const c=(t%3.4)/3.4,kick=t<2?1-t*.25:c>.62?Math.sin((c-.62)/.38*Math.PI):0,A=swim(t,3.1,.26),B=flop(t,17,.85*kick*(1-.35*L));F.pose(s=>A(s)+B(s)+.55*Math.sin(t*.9),.6+kick,t)}
   // where the far end of the line is: loose under the tip, on the bobber, or in the fish's mouth
   {let end=null;const mouth=()=>v3.set(-.47*F.scale.x,-.005,0).applyQuaternion(show.quaternion).add(show.position);
    if((st==='fight'&&show.visible||st==='held')&&F)end=mouth();else if(st==='wait'||st==='bite'||st==='fight'||st==='fly'&&rel)end=v3.copy(bob.position).setY(bob.position.y+(st==='fly'?.05:.17*bob.scale.x));
    const D=end?end.distanceTo(TK.X[0]):0;if(st==='fly'&&rel)TK.len=Math.max(LEAD,D*1.03);else if(st==='wait')TK.len+=(D*(1.005+.014*Math.exp(-t*.5))-TK.len)*Math.min(1,dt*3);else if(st==='bite')TK.len+=(D*1.001-TK.len)*Math.min(1,dt*8);else if(st==='fight')TK.len=D*(1+.007*Math.max(0,.4-ten));else if(st==='held')TK.len=Math.max(D*1.004,Math.min(TK.len,D*1.05));else if(TK.len>LEAD)TK.len=Math.max(LEAD,TK.len-dt*Math.max(6,TK.len*2.2));
    cr.copy(p).sub(lp);const mv=cr.length();lp.copy(p);const w=hook?hook.lb:0,pull=st==='fight'?.3+ten*1.25+.06*Math.sin(t*7)*(run>0?1:.3):st==='bite'?.2+.16*Math.max(0,Math.sin(t*11)):st==='held'?Math.min(1.1,.12+w*.055)*(t<1.5?1:.35):st==='wait'?.045+.05*Math.max(0,N.y+.02-bob.position.y)*8:.05;
    TK.step(dt,t+cx*.1,root.position.y,end,{pull,water:st==='idle'&&TK.len<LEAD+.3||st==='held'?null:N.y,carry:!end&&mv>0&&mv<3?cr.multiplyScalar(.9):null,sy:Math.max(-.7,Math.min(.7,-sa*.006))});
    if(!end){bob.position.copy(TK.end);d3.copy(TK.X[TK.X.length-3]).sub(TK.end).normalize();bob.quaternion.setFromUnitVectors(UP,d3);bob.position.addScaledVector(d3,-.1)}else if(st==='fly')bob.rotation.set(t*3,0,t*2);
    bob.visible=st!=='held'&&!(st==='fight'&&show.visible);line.visible=true}
   for(const m of rings){m.a+=dt;const q=m.a/1.6;m.material.opacity=q<1?.5*(1-q):0;m.visible=q<1;m.scale.setScalar(.12+q*1.5*(m.s||1))}
   const D=drops.geometry.attributes.position;DP.forEach((d,i)=>{d[4]-=9*dt;d[0]+=d[3]*dt;d[1]+=d[4]*dt;d[2]+=d[5]*dt;if(d[1]<N.y)d[1]=-50;D.setXYZ(i,d[0],d[1],d[2])});D.needsUpdate=true}}}
