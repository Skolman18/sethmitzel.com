import * as T from 'three';
// Walk mode: a person's-eye view you steer with the arrow keys. The page hands in what you can stand on:
//   world.walk.at(x,z,y) -> height underfoot near y, null where a wall or water stops you, undefined where only the real ground is known
const $=i=>document.getElementById(i),EYE=1.68,PACE=[['Walk',2.3],['Jog',5],['Bike',10]];
export function makeWalk({cam,ctl,world,dom,land,real,shade,flyUp,onChange}){
 const W=world.walk,p=new T.Vector3(),k={},rc=new T.Raycaster(),dn=new T.Vector3(0,-1,0),E=new T.Euler(0,0,0,'YXZ');
 let on=false,yaw=0,pitch=0,pace=0,auto=null,goal=null,bob=0,v=0,seen=null,fov=42,tile=0,map=null,since=0,lab='';
 const R=W.route.points,RL=[0];for(let i=1;i<R.length;i++)RL.push(RL[i-1]+Math.hypot(R[i][0]-R[i-1][0],R[i][1]-R[i-1][1]));
 const along=s=>{const L=RL.at(-1);if(s>L)s=W.route.loop?RL[W.route.loop]+(s-L)%(L-RL[W.route.loop]):L;let i=1;while(i<R.length-1&&RL[i]<s)i++;const a=R[i-1],b=R[i],t=(s-RL[i-1])/(RL[i]-RL[i-1]||1);return[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]};
 const nearest=(x,z)=>{let m=1e9,s=0;for(let i=1;i<R.length;i++){const a=R[i-1],b=R[i],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1))),d=Math.hypot(a[0]+dx*t-x,a[1]+dz*t-z);if(d<m-.01){m=d;s=RL[i-1]+t*(RL[i]-RL[i-1])}}return[m,s]};
 // the real ground is a photo model, so look for it just above the feet and ignore tree tops
 const ground=(x,z,y)=>{const g=W.at(x,z,y);if(g!==undefined)return g;if(!real())return W.flat;rc.set(new T.Vector3(x,y+1.1,z),dn);rc.far=6;const h=rc.intersectObject(land,true)[0];return h&&h.point.y>y-3?h.point.y:null};
 const step=(x,z)=>{const g=ground(x,z,p.y);if(g==null)return false;p.x=x;p.z=z;p.gy=g;return true};
 const move=(dx,dz)=>{const L=Math.hypot(dx,dz),n=Math.max(1,Math.ceil(L/.3));for(let i=0;i<n;i++){const x=dx/n,z=dz/n;if(W.solid(p.x+x*2.2/Math.max(.01,L/n)*.25,p.z+z*2.2/Math.max(.01,L/n)*.25)||!step(p.x+x,p.z+z)){if(!(Math.abs(x)>1e-4&&!W.solid(p.x+x,p.z)&&step(p.x+x,p.z))&&!(Math.abs(z)>1e-4&&!W.solid(p.x,p.z+z)&&step(p.x,p.z+z)))return false}p.y+=(p.gy-p.y)*Math.min(1,.18*L/n*8)}return true};
 const place=(x,z,tx,tz,y)=>{const g=W.at(x,z,y??W.flat);p.set(x,g??y??W.flat,z);p.gy=p.y;if(tx!=null)yaw=Math.atan2(-(tx-x),-(tz-z));pitch=-.04;auto=goal=null;ui();since=9};
 const ui=()=>{$('wauto').setAttribute('aria-pressed',!!auto);$('wauto').textContent=auto?'Stop':'Walk it for me';document.querySelectorAll('#wpace button').forEach((b,i)=>b.setAttribute('aria-pressed',i===pace))};
 const start=(x,z,tx,tz,y)=>{if(!on){on=true;ctl.enabled=false;fov=cam.fov;cam.fov=62;cam.updateProjectionMatrix();document.body.classList.add('walking');W.detail&&W.detail(true);onChange(true)}place(x,z,tx,tz,y);dom.focus&&dom.focus({preventScroll:true})};
 const stop=()=>{if(!on)return;on=false;auto=goal=null;for(const q in k)k[q]=0;cam.fov=fov;cam.updateProjectionMatrix();document.body.classList.remove('walking');W.detail&&W.detail(false);shade(null);seen=null;onChange(false);flyUp(p.clone(),yaw)};
 const spot=n=>{const s=W.spots.find(a=>a[0]===n)||W.spots[0];start(s[1],s[2],s[3],s[4],s[5])};
 const KEY={ArrowUp:'f',w:'f',ArrowDown:'b',s:'b',ArrowLeft:'l',ArrowRight:'r',q:'l',e:'r',a:'sl',d:'sr',Shift:'run'};
 const key=(e,d)=>{const q=KEY[e.key]||KEY[(e.key||'').toLowerCase()];if(!on||!q||e.metaKey||e.ctrlKey||e.altKey||document.querySelector('dialog[open]'))return;if(/^Arrow/.test(e.key))e.preventDefault();k[q]=d;if(d&&!/^(run|l|r)$/.test(q)){auto=goal=null;ui()}};
 addEventListener('keydown',e=>{if(on&&e.key==='Escape'&&!document.querySelector('dialog[open]'))return stop();key(e,1)});addEventListener('keyup',e=>key(e,0));addEventListener('blur',()=>{for(const q in k)k[q]=0});
 document.querySelectorAll('[data-w]').forEach(b=>{const q=b.dataset.w,d=()=>{k[q]=1;if(q==='f'||q==='b'){auto=goal=null;ui()}},u=()=>k[q]=0;b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);d()};b.onpointerup=b.onpointercancel=b.onlostpointercapture=u;b.oncontextmenu=e=>e.preventDefault();b.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();d()}};b.onkeyup=u});
 // drag to look around, tap the ground to walk there
 let dr=null;dom.addEventListener('pointerdown',e=>{if(!on)return;dr={x:e.clientX,y:e.clientY,id:e.pointerId,m:0,t:performance.now()}});addEventListener('pointermove',e=>{if(!on||!dr||e.pointerId!==dr.id)return;const x=e.clientX-dr.x,y=e.clientY-dr.y;dr.m+=Math.abs(x)+Math.abs(y);dr.x=e.clientX;dr.y=e.clientY;yaw+=x*.0042;pitch=Math.max(-1.2,Math.min(1,pitch+y*.0036))});
 addEventListener('pointerup',e=>{if(!on||!dr||e.pointerId!==dr.id)return;const c=dr;dr=null;if(c.m>8||performance.now()-c.t>400)return;rc.setFromCamera(new T.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),cam);const d=rc.ray.direction;if(d.y>-.015)return;const t=Math.min(90,-EYE/d.y);auto=null;goal=[p.x+d.x*t,p.z+d.z*t,performance.now()];ui()});addEventListener('pointercancel',()=>dr=null);
 $('wauto').onclick=()=>{if(auto)auto=null;else{goal=null;const[d,s]=nearest(p.x,p.z);auto={s:d<60?s:0,join:d>3&&d<60};if(d>=60)place(R[0][0],R[0][1],R[1][0],R[1][1]),auto={s:0};if(pace===0)pace=1}ui()};
 $('wpace').innerHTML=PACE.map(a=>`<button>${a[0]}</button>`).join('');document.querySelectorAll('#wpace button').forEach((b,i)=>b.onclick=()=>{pace=i;ui()});
 $('wspots').innerHTML='';W.spots.forEach(s=>{const b=document.createElement('button');b.textContent=s[0];b.onclick=()=>start(s[1],s[2],s[3],s[4],s[5]);$('wspots').append(b)});$('wx').onclick=stop;
 /* small map: north is up, tap it to jump there */
 const c=$('wmap'),x2=c.getContext('2d'),Z=.2,B=W.bounds,span=760,S=c.width;
 const base=()=>{map=document.createElement('canvas');map.width=(B[1]-B[0])*Z;map.height=(B[3]-B[2])*Z;const g=map.getContext('2d');g.setTransform(Z,0,0,Z,-B[0]*Z,-B[2]*Z);W.map(g)};
 const drawMap=()=>{if(!map)base();const s=span*Z,q=S/s;x2.setTransform(1,0,0,1,0,0);x2.fillStyle='#b9bf9f';x2.fillRect(0,0,S,S);x2.drawImage(map,(p.x-B[0]-span/2)*Z,(p.z-B[2]-span/2)*Z,s,s,0,0,S,S);x2.translate(S/2,S/2);x2.rotate(-yaw);x2.fillStyle='#f2b632';x2.strokeStyle='#121e53';x2.lineWidth=4;x2.beginPath();x2.moveTo(0,-20);x2.lineTo(13,14);x2.lineTo(0,7);x2.lineTo(-13,14);x2.closePath();x2.stroke();x2.fill()};
 c.onclick=e=>{const r=c.getBoundingClientRect(),x=p.x+((e.clientX-r.left)/r.width-.5)*span,z=p.z+((e.clientY-r.top)/r.height-.5)*span;for(let d=0;d<60;d+=3)for(let a=0;a<6.28;a+=d?.6:7){const X=x+Math.cos(a)*d,Q=z+Math.sin(a)*d,g=W.at(X,Q,W.flat);if(g!=null&&!W.solid(X,Q)){place(X,Q);return}}};
 const label=()=>{let m=150,n='';for(const s of W.names){const d=Math.hypot(s[1]-p.x,s[2]-p.z);if(d<(s[3]||150)&&d<m){m=d;n=s[0]}}if(!n)n=p.z<-1800?'Paradise Valley':p.z<-835?'Washington Street trail':'Sibley Bay';if(n!==lab)$('wlabel').textContent=lab=n};
 return{get on(){return on},get pos(){return p},get yaw(){return yaw},start,stop,spot,place,set auto(a){a?$('wauto').click():0},
  step(dt){if(!on)return;yaw+=((k.l||0)-(k.r||0))*1.55*dt;let f=(k.f||0)-(k.b||0)*.7,s=(k.sr||0)-(k.sl||0),sp=PACE[pace][1]*(k.run?2.1:1);const x0=p.x,z0=p.z;
   if(auto){if(auto.join){const t=along(auto.s),dx=t[0]-p.x,dz=t[1]-p.z,d=Math.hypot(dx,dz);if(d<1)auto.join=0;else{const q=Math.min(1,sp*dt/d);p.x+=dx*q;p.z+=dz*q}}else{auto.s+=sp*dt;const t=along(auto.s);p.x=t[0];p.z=t[1]}const g=ground(p.x,p.z,p.y);if(g!=null)p.gy=g;p.y+=(p.gy-p.y)*Math.min(1,dt*7);const a=along(auto.s+4+sp*1.6),w=Math.atan2(-(a[0]-p.x),-(a[1]-p.z));if(!dr){let d=(w-yaw)%6.28318;if(d>Math.PI)d-=6.28318;if(d<-Math.PI)d+=6.28318;yaw+=d*Math.min(1,dt*1.5)}v+=(sp-v)*Math.min(1,dt*4)}
   else{if(goal){const dx=goal[0]-p.x,dz=goal[1]-p.z,d=Math.hypot(dx,dz),g=Math.max(sp,d*1.1);if(d<.6||performance.now()-goal[2]>9000)goal=null;else{const q=Math.min(d,g*dt);if(!move(dx/d*q,dz/d*q))goal=null}v=goal?1:0}
    else{const L=Math.hypot(f,s)||1,t=f||s?sp:0;v+=(t-v)*Math.min(1,dt*9);if(v>.02&&(f||s)){f/=Math.max(1,L);s/=Math.max(1,L);const a=Math.sin(yaw),b=Math.cos(yaw);move((-a*f+b*s)*v*dt,(-b*f-a*s)*v*dt)}}
    p.y+=(p.gy-p.y)*Math.min(1,dt*8)}
   const mv=Math.hypot(p.x-x0,p.z-z0);if(pace<2&&!matchMedia('(prefers-reduced-motion:reduce)').matches)bob+=mv*2.1;cam.position.set(p.x,p.y+EYE+Math.sin(bob)*.022+world.root.position.y,p.z);E.set(pitch,yaw,0);cam.quaternion.setFromEuler(E);if(cam.near!==.2){cam.near=.2;cam.updateProjectionMatrix()}cam.updateMatrixWorld();
   if(!seen||Math.hypot(seen.center.x-p.x,seen.center.z-p.z)>16){seen={center:{x:p.x,y:p.y,z:p.z},radius:85};shade(seen)}if((since+=dt)>.12){since=0;drawMap();label()}}}}
