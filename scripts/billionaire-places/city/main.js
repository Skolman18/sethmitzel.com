import * as T from 'three';
import {Sky} from 'three/examples/jsm/objects/Sky.js';
import {DRACOLoader} from 'three/examples/jsm/loaders/DRACOLoader.js';
import {TilesRenderer,EnvironmentControls} from '3d-tiles-renderer';
import {GoogleCloudAuthPlugin,GLTFExtensionsPlugin,TileCompressionPlugin,ReorientationPlugin,TileFlatteningPlugin} from '3d-tiles-renderer/plugins';
import * as B from '../../billionaire-bay/scene.js';
import * as D from '../../billionaire-downtown/scene.js';
import southport from '../southport/cfg.js';
import sunrise from '../sunrise/cfg.js';
import bay2 from '../bay2/cfg.js';
import paradise from '../paradise/cfg.js';
import {topray} from '../topray.js';
const $=i=>document.getElementById(i),phone=matchMedia('(max-width:760px)').matches,calm=matchMedia('(prefers-reduced-motion:reduce)').matches,V3=T.Vector3;
/* one map frame for the whole city: x east, z south, y up, in metres */
const LAT=46.815,LON=-100.775,HEIGHT=478;
const bp=(x,y,h)=>{const p=B.P(x,y);return[p.x,h,p.y]};
const rect=(x0,x1,z0,z1,y)=>{const g=new T.PlaneGeometry(x1-x0,z1-z0);g.rotateX(-Math.PI/2);g.translate((x0+x1)/2,y,(z0+z1)/2);return new T.Mesh(g)};
const S={
 bay:{n:'Bismarck Bay',d:'A 37-acre bay with 200 boat slips, a beach and a marina building.',HEIGHT:473.3,LAT:B.LAT,LON:B.LON,build:B.build,sunAt:[10,0,20],span:380,pin:60,ph:['../bay/near.jpg',-100.8245,46.796214,-100.8075,46.810786],
  views:{all:[...bp(318,588,300),...bp(528,352,0)],marina:[...bp(508,350,42),...bp(604,298,6)],beach:[...bp(552,398,38),...bp(492,455,2)],river:[...bp(326,384,26),...bp(520,330,2)],top:[...bp(512,356,1080),...bp(512,348,0)]},
  spots:[['all','Whole bay'],['marina','Marina'],['beach','Beach'],['river','From the river']],tour:['all','marina'],
  tags:[['marina','Marina',...bp(605,302,30)],['beach','Beach',...bp(500,470,12)]],
  shapes:()=>[[B.PAD,.9],[B.CUT,-2.6]].map(([p,y])=>new T.Mesh(B.flat(p.filter((_,i)=>i%3===0),y)))},
 downtown:{n:'Downtown',d:'A hotel with a skywalk, Depot Square, restaurants and apartments.',HEIGHT:478.76,LAT:D.LAT,LON:D.LON,build:D.build,sunAt:[-150,0,-50],span:360,pin:75,ph:['../downtown/near.jpg',-100.793,46.7988,-100.781,46.80908571],
  views:{all:[-165,320,560,-112,0,38],hotel:[-105,62,330,45,18,200],skywalk:[-34,17,136,52,7,176],square:[-62,31,-166,-122,16,-222],street:[-156,17.5,-208,-161.5,14.5,-275],eats:[96,27,-84,116,14,-134],homes:[-330,44,-76,-392,18,-150]},
  spots:[['all','All of downtown'],['hotel','Hotel'],['skywalk','Skywalk'],['square','Depot Square'],['street','Fourth Street'],['eats','Restaurants'],['homes','Apartments']],tour:['hotel','square'],
  tags:[['hotel','Hotel',45,53,191],['square','Depot Square',-104,19,-218],['eats','Restaurant row',116,23,-143],['homes','Apartments',-396,36,-152]],
  shapes:()=>['hotel','square','eats','homes'].map(k=>{const q=D.SITES[k];return rect(q.x0,q.x1,q.z0,q.z1,q.y-.35)})},
 southport:{...southport,n:'Southport Marina',d:'New docks with 150 slips, a boardwalk and a new marina building.',pin:45,ph:['../southport/near.jpg',...southport.photo[1].slice(1)],spots:[['all','Whole marina'],['building','Marina building'],['board','Boardwalk'],['docks','New docks'],['lower','Lower docks'],['dredge','Dredge']],tour:['all','building']},
 sunrise:{...sunrise,n:'Homes by Sunrise',d:'383 houses and 6 duplexes around a park with courts and a pond.',pin:50,ph:['../sunrise/near.jpg',...sunrise.photo[1].slice(1)],spots:[['all','Whole neighborhood'],['match','Next to Sunrise'],['park','Park'],['courts','Courts'],['street','On the street'],['duplex','Duplexes']],tour:['all','park']},
 bay2:{...bay2,big:2,n:'Sibley Bay',d:'620 homes and 96 townhouses, with sandy shores, a no-motor swimming cove, a 4.2-mile walking loop, a park and a harbor with seven restaurants.',pin:60,ph:['../bay2/near.jpg',...bay2.photo[0].slice(1)],spots:[['all','Whole bay'],['channels','North channels'],['cove','On the water'],['shore','Sand shores'],['harbor','Harbor'],['grill','Restaurants'],['docks','Boat slips'],['riverside','River side'],['yards','Back yards'],['cul','Cul-de-sacs'],['twin','Twin homes'],['seawall','Seawall'],['fuel','Fuel dock'],['beachh','Beach house'],['pool','Club pool'],['loop','Footbridge'],['fresh','Fresh water'],['wash','Washington Street'],['high','High road out'],['swim','Swimming cove'],['park','Park'],['town','Townhouses'],['bridge','Bridge'],['beach','Boat beach'],['club','Clubhouse'],['street','Drive in']],tour:['all','harbor','riverside']},
 paradise:{...paradise,n:'Paradise Valley',d:'A real neighborhood being built. The streets, lake and park follow the developer\u2019s plan, and the building looks are a guess.',pin:60,ph:['../bay2/near.jpg',...bay2.photo[0].slice(1)],spots:[['all','Whole neighborhood'],['pvlake','Lake'],['pvhomes','Lake homes'],['pvpark','Park'],['old10','Old 10'],['pvshop','Shops'],['pvapt','Apartments'],['pvtwin','Twin homes'],['pveast','East homes']],tour:['all','pvlake']}};
// place each site exactly on the globe, then bring it into the map frame
const enu=(lat,lon,h)=>{const r=Math.PI/180,a=6378137,e=.00669437999014,sa=Math.sin(lat*r),ca=Math.cos(lat*r),so=Math.sin(lon*r),co=Math.cos(lon*r),N=a/Math.sqrt(1-e*sa*sa);return new T.Matrix4().makeBasis(new V3(-so,co,0),new V3(ca*co,ca*so,sa),new V3(sa*co,sa*so,-ca)).setPosition((N+h)*ca*co,(N+h)*ca*so,(N*(1-e)+h)*sa)};
const inv0=enu(LAT,LON,HEIGHT).invert();for(const k in S){const s=S[k];s.k=k;s.M=inv0.clone().multiply(enu(s.LAT,s.LON,s.HEIGHT));s.c=new V3(s.sunAt[0],0,s.sunAt[2]).applyMatrix4(s.M);s.g=new T.Group();s.g.matrixAutoUpdate=false;s.g.matrix.copy(s.M)}
const CITY=innerWidth<innerHeight?[-1500,16500,21000,300,0,2900]:[200,9300,16400,150,0,2500];

const r=new T.WebGLRenderer({canvas:$('c'),antialias:true});r.setPixelRatio(Math.min(devicePixelRatio||1,phone?1.5:2));r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=.78;
const sc=new T.Scene(),cam=new T.PerspectiveCamera(42,1,2,70000);sc.fog=new T.Fog('#c3d3e0',9000,42000);
const sun=new V3().setFromSphericalCoords(1,T.MathUtils.degToRad(46),T.MathUtils.degToRad(212));
const sky=new Sky();sky.scale.setScalar(60000);sky.material.uniforms.turbidity.value=3;sky.material.uniforms.rayleigh.value=1.1;sky.material.uniforms.mieCoefficient.value=.004;sky.material.uniforms.mieDirectionalG.value=.8;sky.material.uniforms.sunPosition.value.copy(sun);
const pm=new T.PMREMGenerator(r),es=new T.Scene();es.add(sky);sc.environment=pm.fromScene(es,0,1,70000).texture;sc.environmentIntensity=.55;sc.add(sky);
const dl=new T.DirectionalLight('#fff3df',3.1);dl.shadow.mapSize.setScalar(phone?2048:4096);dl.shadow.bias=-.0004;dl.shadow.normalBias=.35;dl.position.copy(sun).multiplyScalar(800);sc.add(dl,dl.target,new T.HemisphereLight('#cfe2f5','#77705a',.7));
const world=new T.Group(),land=new T.Group();sc.add(world,land);for(const k in S)world.add(S[k].g);

for(const k in S)if(S[k].top)land.add(topray(S[k].top,S[k].M,()=>on));
/* moving around */
const ctl=new EnvironmentControls(land,cam,r.domElement);Object.assign(ctl,{enableDamping:true,cameraRadius:3,minDistance:8,maxDistance:26000,maxAltitude:Math.PI*.495,adjustHeight:true});ctl.fallbackPlane.constant=0;
let fly=null,place='',spot='',tour=null,on=true,tiles=null,fl=null,seen=0,photo=null;
const ray=new T.Raycaster();ray.firstHitOnly=true;const down=new V3(0,-1,0);
const under=p=>{ray.set(new V3(p.x,p.y+3000,p.z),down);const h=ray.intersectObject(land,true)[0];return h?h.point.y:null};
const mark=()=>{document.querySelectorAll('[data-p]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.p===(place||'city')));$('spots').hidden=!place;if(place&&$('spots').dataset.k!==place){$('spots').dataset.k=place;$('spots').innerHTML='';S[place].spots.forEach(([v,n])=>{const b=document.createElement('button');b.textContent=n;b.dataset.s=v;b.onclick=()=>{stop();go(place,v)};$('spots').append(b)});$('spots').scrollLeft=0}document.querySelectorAll('[data-s]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.s===spot));for(const b of document.querySelectorAll('.bot [aria-pressed=true]')){const p=b.parentElement;p.scrollTo({left:b.offsetLeft-p.offsetLeft-(p.clientWidth-b.offsetWidth)/2,behavior:'smooth'})}};
const look=(k,v)=>{if(!k)return{p:new V3(...CITY.slice(0,3)),t:new V3(...CITY.slice(3))};const s=S[k],tall=cam.aspect<1,a=tall&&s.tall&&s.tall[v]||s.views[v],t=new V3(...a.slice(3)),p=new V3(...a.slice(0,3)).sub(t).multiplyScalar(tall?(s.tall&&s.tall[v]?1:v==='all'?1.7:1.35):Math.max(1,(v==='all'?1.5:1.25)/cam.aspect)).add(t);return{p:p.applyMatrix4(s.M),t:t.applyMatrix4(s.M)}};
const go=(k,v='all',now)=>{if(!now)$('tip').hidden=true;place=k;spot=k?v:'';mark();const f=()=>{const e=look(k,v),dir=cam.getWorldDirection(new V3()),D0=Math.max(60,Math.min(3000,cam.position.y>e.t.y?(cam.position.y-e.t.y)/Math.max(.12,-dir.y):400)),t0=cam.position.clone().addScaledVector(dir,D0);if(now||calm){cam.position.copy(e.p);cam.up.set(0,1,0);cam.lookAt(e.t);cam.updateMatrixWorld();ctl.resetState();fly=null;return}const d=cam.position.distanceTo(e.p);ctl.enabled=false;fly={p0:cam.position.clone(),t0,p:e.p,t:e.t,d,T:Math.min(6500,1500+d*.62),s:performance.now(),hop:Math.min(1100,d*.16)}};k&&!S[k].w?ensure(k,f):f()};
const cap=t=>{$('cap').hidden=!t;$('cap').innerHTML='';if(t){const b=document.createElement('b');b.textContent=t[0];$('cap').append(b,t[1])}};
const stop=()=>{if(!tour)return;clearTimeout(tour.h);tour=null;cap();$('tour').textContent='Take the tour';$('tour').setAttribute('aria-pressed',false);document.body.classList.remove('on')};
const TOUR=['bay2','paradise','southport','bay','downtown','sunrise'].flatMap(k=>S[k].tour.map(v=>[k,v]));
const next=()=>{if(!tour)return;const i=tour.i++;if(i>=TOUR.length){stop();go('');return}const[k,v]=TOUR[i];cap([S[k].n,S[k].d]);go(k,v);const t=()=>{if(!tour)return;if(fly){tour.h=setTimeout(t,200);tour.w=0;return}if(tiles&&tiles.loadProgress<.93&&(tour.w=(tour.w||0)+1)<34){tour.h=setTimeout(t,250);return}tour.h=setTimeout(next,4800)};tour.h=setTimeout(t,400)};
$('tour').onclick=()=>{if(tour){stop();return}tour={i:0};$('tour').textContent='Stop the tour';$('tour').setAttribute('aria-pressed',true);document.body.classList.add('on');next()};
document.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>{stop();go(b.dataset.p==='city'?'':b.dataset.p)});
const grab=()=>{stop();if(spot&&!fly){spot='';mark()}if(fly){fly=null;ctl.enabled=true}$('tip').hidden=true};r.domElement.addEventListener('pointerdown',grab,true);r.domElement.addEventListener('wheel',grab,{passive:true,capture:true});
// keys and the small button pad do the same things
const keys={},K={ArrowUp:'f',w:'f',ArrowDown:'b',s:'b',ArrowLeft:'l',a:'l',ArrowRight:'r',d:'r',q:'tl',e:'tr','+':'in','=':'in','-':'out'};
addEventListener('keydown',e=>{const k=K[e.key]||K[e.key.toLowerCase()];if(!k||e.metaKey||e.ctrlKey||e.altKey||(e.target.closest&&e.target.closest('button,a')&&/Arrow/.test(e.key)))return;keys[k]=1;grab();if(/Arrow/.test(e.key))e.preventDefault()});addEventListener('keyup',e=>{const k=K[e.key]||K[e.key.toLowerCase()];if(k)keys[k]=0});addEventListener('blur',()=>{for(const k in keys)keys[k]=0});
document.querySelectorAll('[data-m]').forEach(b=>{const k=b.dataset.m,d=()=>{grab();keys[k]=1},u=()=>keys[k]=0;b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);d()};b.onpointerup=b.onpointercancel=b.onlostpointercapture=u;b.oncontextmenu=e=>e.preventDefault();b.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();d()}};b.onkeyup=u});
let gy=0,gt=0;const drive=dt=>{if(!Object.values(keys).some(Boolean))return;const dir=cam.getWorldDirection(new V3()),fw=new V3(dir.x,0,dir.z);if(fw.lengthSq()<1e-4)fw.set(0,1,0).applyQuaternion(cam.quaternion).setY(0);fw.normalize();const rt=new V3(-fw.z,0,fw.x),h=Math.max(12,cam.position.y-gy),v=Math.min(2600,h*1.15+14)*dt,m=new V3();if(keys.f)m.add(fw);if(keys.b)m.sub(fw);if(keys.r)m.add(rt);if(keys.l)m.sub(rt);if(m.lengthSq())cam.position.addScaledVector(m.normalize(),v);
 if(keys.in||keys.out)cam.position.addScaledVector(dir,(keys.in?1:-1)*v*1.1);const w=(keys.tl?1:0)-(keys.tr?1:0);if(w){const L=Math.min(4000,h/Math.max(.15,-dir.y)),q=cam.position.clone().addScaledVector(dir,L),R=new T.Quaternion().setFromAxisAngle(new V3(0,1,0),w*dt*.9);cam.position.sub(q).applyQuaternion(R).add(q);cam.quaternion.premultiply(R)}
 cam.position.y=Math.min(14000,Math.max(cam.position.y,gy+3));cam.updateMatrixWorld();ctl.zoomPointSet=false};

/* build each place once */
const q=[];let busy=false;const pump=()=>{if(busy||!q.length)return;busy=true;const [k,f]=q.shift(),s=S[k];if(s.w){f&&f();busy=false;pump();return}$('add').textContent='Adding '+s.n;$('add').hidden=false;setTimeout(()=>{s.w=s.build(r);s.g.add(s.w.root);if(photo)flatten(s);shapes();$('add').hidden=true;f&&f();setTimeout(()=>{busy=false;pump()},60)},40)};
const ensure=(k,f)=>{f?q.unshift([k,f]):q.push([k]);pump()};
/* the real ground */
const shapes=()=>{if(!fl)return;fl.clearShapes();if(!on)return;const gw=tiles.group.matrixWorld.clone(),inv=gw.clone().invert(),dn=new V3(0,-1,0).transformDirection(inv);for(const k in S){const s=S[k];if(!s.w)continue;const Mi=s.M.clone().invert();s.shapes(T).forEach(m=>{m.updateMatrix();if(m.field){const f=m.field;m.clone=()=>m;m.raycast=(rc,out)=>{const o=rc.ray.origin.clone().applyMatrix4(gw),l=o.clone().setY(s.c.y).applyMatrix4(Mi),h=f(l.x,l.z);if(h!=null){const p=new V3(l.x,h,l.z).applyMatrix4(s.M);p.x=o.x;p.z=o.z;out.push({distance:p.distanceTo(o),point:p.applyMatrix4(inv),object:m})}}}m.applyMatrix4(s.M);m.applyMatrix4(inv);m.updateMatrixWorld(true);fl.addShape(m,dn,{threshold:200,thresholdMode:'flatten'})})}};
const TL=new T.TextureLoader(),plane=([u,w,s,e,n],la,lo,y)=>{const t=TL.load(u);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;const m=new T.Mesh(new T.PlaneGeometry((e-w)*76300,(n-s)*111168),new T.MeshBasicMaterial({map:t,toneMapped:false}));m.rotation.x=-Math.PI/2;m.position.set(((w+e)/2-lo)*76300,y,(la-(s+n)/2)*111168);return m};
const flatten=s=>{if(s.flat)return;s.flat=1;if(!s.ground){s.ground=new T.Group();s.ground.add(new T.Group(),plane(s.ph,s.LAT,s.LON,-.05));s.ground.matrixAutoUpdate=false;land.add(s.ground)}const p=new V3().setFromMatrixPosition(s.M);s.M=new T.Matrix4().makeTranslation(p.x,s.k==='sunrise'?9:0,p.z);s.g.matrix.copy(s.M);s.ground.matrix.copy(s.M);if(s.w&&s.w.level)s.w.level(s.ground);if(s.w&&s.w.blocks)s.ground.add(s.w.blocks())};
const aerial=why=>{if(photo)return;if(tiles){land.remove(tiles.group);tiles.dispose();tiles=null;fl=null}photo=1;{const m=new T.Mesh(new T.PlaneGeometry(90000,90000),new T.MeshBasicMaterial({color:'#86827c',toneMapped:false}));m.rotation.x=-Math.PI/2;m.position.y=-16;land.add(m)}land.add(plane(['../bay/far.jpg',-100.867,46.7597857,-100.765,46.8472143],LAT,LON,-1.5),plane(['../sunrise/far.jpg',-100.765,46.8052857,-100.663,46.8927143],LAT,LON,-1.5));for(const k in S)if(S[k].w)flatten(S[k]);$('gm').hidden=true;$('cr').textContent='Aerial photo: North Dakota GIS Hub, 95West Aerial Mapping, May 2023';$('load').hidden=true;console.log('aerial',why);if(!phone)for(const k in S)ensure(k)};
const google=key=>{tiles=new TilesRenderer();tiles.registerPlugin(new GoogleCloudAuthPlugin({apiToken:key,autoRefreshToken:false}));tiles.registerPlugin(new GLTFExtensionsPlugin({dracoLoader:new DRACOLoader().setDecoderPath('../bay/draco/')}));tiles.registerPlugin(new TileCompressionPlugin());tiles.registerPlugin(new ReorientationPlugin({lat:LAT*Math.PI/180,lon:LON*Math.PI/180,height:HEIGHT,azimuth:Math.PI}));fl=new TileFlatteningPlugin();tiles.registerPlugin(fl);
 tiles.errorTarget=phone?28:16;tiles.setCamera(cam);land.add(tiles.group);window.TILES=tiles;
 tiles.addEventListener('load-tile-set',()=>{if(!seen){seen=1;setTimeout(()=>{tiles.group.updateMatrixWorld(true);shapes()},0)}});
 tiles.addEventListener('load-model',({scene})=>{seen=2;scene.traverse(o=>{if(o.material)o.material.toneMapped=false})});
 tiles.addEventListener('load-error',e=>{if(seen<2)aerial('error '+(e.error&&e.error.message))});{const t0=performance.now(),w=setInterval(()=>{if(seen>1||photo)clearInterval(w);else if(performance.now()-t0>20000&&r.info.render.frame>240){clearInterval(w);aerial('timeout')}},1000)}};
$('ba').onclick=e=>{on=!on;world.visible=on;shapes();e.currentTarget.textContent=on?'Show it today':'Show the plans';e.currentTarget.setAttribute('aria-pressed',!on)};

/* name tags: one pin per place from far away, then the spots up close */
const tv=new V3(),tags=[];for(const k in S){const s=S[k],mk=(t,c,f)=>{const b=document.createElement('button');b.textContent=t;b.className=c;b.onclick=()=>{stop();f()};$('tags').append(b);return b};s.p=mk(s.n,'pin',()=>go(k));tags.push({b:s.p,s,l:new V3(s.sunAt[0],s.pin,s.sunAt[2]),far:1});s.tags.forEach(([v,n,x,y,z])=>tags.push({b:mk(n,'',()=>go(k,v)),s,l:new V3(x,y,z)}))}
const tagit=()=>{const used=[],W=innerWidth,Hh=innerHeight;for(const t of tags){const d=t.s.dist;let ok=!tour&&(t.far?d>1500*(t.s.big||1):on&&d<1500*(t.s.big||1)&&d>230);if(ok){tv.copy(t.l).applyMatrix4(t.s.M).project(cam);const x=(tv.x+1)/2*W,y=(1-tv.y)/2*Hh;ok=tv.z<1&&x>50&&x<W-50&&y>80&&y<Hh-150&&!(x<430&&y<190&&W>760)&&!used.some(u=>Math.abs(u[0]-x)<(t.far?130:120)&&Math.abs(u[1]-y)<42);if(ok){used.push([x,y]);t.b.style.transform=`translate(-50%,-100%) translate(${x|0}px,${y|0}px)`}}t.b.hidden=!ok}};

const size=()=>{const w=innerWidth,h=innerHeight;r.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();if(tiles)tiles.setResolutionFromRenderer(cam,r)};addEventListener('resize',size);size();
{const[k,v]=location.hash.slice(1).split('/');S[k]?go(k,S[k].views[v]?v:'all',1):go('','',1)}
const key=document.body.dataset.k;/sethmitzel\.com$/.test(location.hostname)&&!/photo/.test(location.search)?google(key):aerial('local');
const ck=new T.Clock();let el=0,cr=0,act=null,first=true,rough=14,rt=0;
const tick=()=>{const raw=Math.min(.15,ck.getDelta()),dt=Math.min(.05,raw);el+=dt;
 if(fly){const k=Math.min(1,(performance.now()-fly.s)/fly.T),e=k<.5?4*k*k*k:1-(-2*k+2)**3/2,p=fly.p0.clone().lerp(fly.p,e),t=fly.t0.clone().lerp(fly.t,Math.min(1,e*1.15));p.y+=Math.sin(e*Math.PI)*fly.hop;cam.position.copy(p);cam.up.set(0,1,0);cam.lookAt(t);if(k>=1){fly=null;ctl.enabled=true;ctl.resetState()}}
 else{if(tour&&!calm){const e=look(place,spot),R=new T.Quaternion().setFromAxisAngle(new V3(0,1,0),dt*.045);cam.position.sub(e.t).applyQuaternion(R).add(e.t);cam.lookAt(e.t)}else{drive(raw);ctl.update(dt)}}
 cam.updateMatrixWorld();if((gt+=dt)>.35){gt=0;const h=under(cam.position);if(h!=null)gy=h;if(phone&&!fly)for(const k in S)if(!S[k].w&&S[k].dist<2200&&!busy)ensure(k)}
 const hh=Math.max(4,cam.position.y-gy);cam.near=Math.min(30,Math.max(.6,hh*.03));cam.updateProjectionMatrix();
 if(tiles&&(rt+=raw)>.25){rt=0;let m=1e9;for(const t of tiles.visibleTiles){if(t.geometricError<m)m=t.geometricError}rough=m>1e8?14:Math.min(14,Math.max(0,m-10)*.35)}
 let best=null;for(const k in S){const s=S[k];s.dist=cam.position.distanceTo(s.c);s.g.visible=s.dist<(phone?4200:26000);if(tiles){const goal=Math.max(Math.min(70,Math.max(0,s.dist-1400)*.0075),s.dist<3200?rough:0),was=s.up||0,up=Math.abs(goal-was)<.03?goal:goal>was?goal:was+(goal-was)*Math.min(1,raw*2.5);if(up!==was){s.up=up;s.g.matrix.copy(s.M);s.g.matrix.elements[13]+=up;s.g.matrixWorldNeedsUpdate=true}}if(s.w&&s.dist<1700&&(!best||s.dist<best.dist))best=s;if(s.w&&!calm&&s.dist<3200)s.w.step(el,dt)}
 if(best!==act){act=best;dl.castShadow=!!act&&on;if(act){dl.target.position.copy(act.c);dl.position.copy(sun).multiplyScalar(900).add(act.c);const c=dl.shadow.camera,p=act.span;Object.assign(c,{left:-p,right:p,top:p,bottom:-p,near:50,far:1800});c.updateProjectionMatrix()}}
 if(!fly&&!tour){const n=Object.values(S).sort((a,b)=>a.dist-b.dist)[0],k=n.dist<1700*(n.big||1)?n.k:'';if(k!==place){place=k;spot='';mark()}}
 if(tiles){tiles.errorTarget=phone?(hh>2500?18:28):hh>1500?9:16;tiles.setResolutionFromRenderer(cam,r);tiles.update();const L=$('load');if(!L.hidden&&seen>1){const m=Math.min(...[...tiles.visibleTiles].map(t=>t.geometricError));if(el>40||tiles.loadProgress>.8&&m<Math.max(30,hh*.05)){L.hidden=true}}if(first&&L.hidden){first=false;setTimeout(()=>$('tip').hidden=true,phone?6000:12000);if(!phone)for(const k in S)ensure(k)}if((cr+=dt)>1){cr=0;const a=tiles.getAttributions().map(x=>typeof x.value==='string'?x.value:'').filter(Boolean).join('; ');if(a)$('cr').textContent=a}}
 tagit();r.render(sc,cam);requestAnimationFrame(tick)};tick();Object.assign(window,{CAM:cam,CTL:ctl,GO:go,S,READY:()=>Object.values(S).filter(s=>s.w).length});
