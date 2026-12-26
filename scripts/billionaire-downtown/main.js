import * as T from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {Sky} from 'three/examples/jsm/objects/Sky.js';
import {DRACOLoader} from 'three/examples/jsm/loaders/DRACOLoader.js';
import {TilesRenderer} from '3d-tiles-renderer';
import {GoogleCloudAuthPlugin,GLTFExtensionsPlugin,TileCompressionPlugin,ReorientationPlugin,TileFlatteningPlugin} from '3d-tiles-renderer/plugins';
import {build,SITES,LAT,LON,X,Z} from './scene.js';
const $=i=>document.getElementById(i),phone=matchMedia('(max-width:760px)').matches,calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const HEIGHT=478.76; // the hotel lot, in metres above Google's reference ellipsoid
const r=new T.WebGLRenderer({canvas:$('c'),antialias:true});r.setPixelRatio(Math.min(devicePixelRatio||1,phone?1.6:2));r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=.78;
const sc=new T.Scene(),cam=new T.PerspectiveCamera(42,1,2,60000);sc.fog=new T.Fog('#c3d3e0',2500,16000);
const sun=new T.Vector3().setFromSphericalCoords(1,T.MathUtils.degToRad(46),T.MathUtils.degToRad(212));
const sky=new Sky();sky.scale.setScalar(50000);Object.assign(sky.material.uniforms.turbidity,{value:3});sky.material.uniforms.rayleigh.value=1.1;sky.material.uniforms.mieCoefficient.value=.004;sky.material.uniforms.mieDirectionalG.value=.8;sky.material.uniforms.sunPosition.value.copy(sun);
const pm=new T.PMREMGenerator(r),es=new T.Scene();es.add(sky);sc.environment=pm.fromScene(es,0,1,60000).texture;sc.environmentIntensity=.55;sc.add(sky);
const dl=new T.DirectionalLight('#fff3df',3.1);dl.position.copy(sun).multiplyScalar(800).add(new T.Vector3(-150,0,-50));dl.target.position.set(-150,0,-50);dl.castShadow=true;dl.shadow.mapSize.setScalar(phone?2048:4096);Object.assign(dl.shadow.camera,{left:-360,right:360,top:360,bottom:-360,near:50,far:1600});dl.shadow.bias=-.0004;dl.shadow.normalBias=.35;sc.add(dl,dl.target,new T.HemisphereLight('#cfe2f5','#77705a',.7));
const world=build(r);sc.add(world.root);window.TOWN=world;
const ctl=new OrbitControls(cam,r.domElement);Object.assign(ctl,{enableDamping:true,dampingFactor:.08,maxPolarAngle:1.5,minDistance:40,maxDistance:4200,zoomToCursor:true});ctl.listenToKeyEvents(window);
const V={all:[-165,320,560,-112,0,38],hotel:[-105,62,330,45,18,200],skywalk:[-34,17,136,52,7,176],roof:[92,58,228,34,40,180],square:[-62,31,-166,-122,16,-222],street:[-156,17.5,-208,-161.5,14.5,-275],eats:[96,27,-84,116,14,-134],homes:[-330,44,-76,-392,18,-150],top:[-120,1000,38,-120,0,30]};
let fly=null;const go=(k,now)=>{const tall=cam.aspect<1,v=tall&&k==='all'?[125,390,700,-2,0,10]:V[k],k2=tall?(k==='all'?1:k==='top'?1.7:1.35):1,t=new T.Vector3(v[3],v[4],v[5]),p=new T.Vector3(v[0],v[1],v[2]).sub(t).multiplyScalar(k2).add(t);document.querySelectorAll('[data-v]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===k));if(now||calm){cam.position.copy(p);ctl.target.copy(t);fly=null}else fly={p0:cam.position.clone(),t0:ctl.target.clone(),p,t,s:performance.now()}};
document.querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>go(b.dataset.v));r.domElement.addEventListener('pointerdown',()=>fly=null);r.domElement.addEventListener('wheel',()=>fly=null,{passive:true});
/* name tags */
const tags=[['hotel','Hotel',45,52,191,'hotel'],['skywalk','Skywalk',57,12,163,'hotel'],['hotel','Parking ramp',127,21,197,'hotel'],['square','Depot Square',-104,9,-218,'square'],['street','Fourth Street',-161,13,-290,'street'],['eats','Restaurant row',116,13,-143,'eats'],['homes','Apartments over shops',-396,26,-152,'homes']].map(([v,n,x,y,z,s])=>{const b=document.createElement('button');b.textContent=n;b.onclick=()=>go(v);$('tags').append(b);return{b,p:new T.Vector3(x,y,z),s}}),tv=new T.Vector3();
const place=()=>{const far=cam.position.distanceTo(ctl.target)>(cam.aspect<1?330:210);const used=[];for(const t of tags){tv.copy(t.p);tv.y+=world.groups[t.s].position.y;tv.project(cam);const x=(tv.x+1)/2*innerWidth,y=(1-tv.y)/2*innerHeight,ok=on&&far&&tv.z<1&&x>60&&x<innerWidth-60&&y>90&&y<innerHeight-120&&!(x<430&&y<215&&innerWidth>760)&&!used.some(u=>Math.abs(u[0]-x)<120&&Math.abs(u[1]-y)<40);t.b.hidden=!ok;if(ok){used.push([x,y]);t.b.style.transform=`translate(-50%,-100%) translate(${x|0}px,${y|0}px)`}}};
/* the real ground */
let tiles=null,fl=null,seen=0,photo=null,on=true;
const shapes=()=>{if(!fl)return;fl.clearShapes();if(!on)return;const inv=tiles.group.matrixWorld.clone().invert(),dn=new T.Vector3(0,-1,0).transformDirection(inv);['hotel','square','eats','homes'].forEach(id=>{const q=SITES[id],g=new T.PlaneGeometry(q.x1-q.x0,q.z1-q.z0,1,1);g.rotateX(-Math.PI/2);g.translate((q.x0+q.x1)/2,q.y-.35,(q.z0+q.z1)/2);const m=new T.Mesh(g);m.applyMatrix4(inv);m.updateMatrixWorld(true);fl.addShape(m,dn,{threshold:60,thresholdMode:'flatten'})})};
const aerial=why=>{if(photo)return;if(tiles){sc.remove(tiles.group);tiles.dispose();tiles=null;fl=null}photo=new T.Group();const L=new T.TextureLoader(),pl=(u,w,h,x,z,y)=>{const t=L.load(u);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:t,toneMapped:false}));m.rotation.x=-Math.PI/2;m.position.set(x,y,z);m.renderOrder=y;photo.add(m)};
 pl('far.jpg',.102*76339,.0874286*111168,(-100.787-LON)*76339,(LAT-46.8039343)*111168,-1.2);pl('near.jpg',916.07,1143.43,(-100.787-LON)*76339,(LAT-46.803942855)*111168,-.05);world.level();photo.add(world.blocks());sc.add(photo);$('gm').hidden=true;$('cr').textContent='Aerial photo: North Dakota GIS Hub, 95West Aerial Mapping, May 2023';$('load').hidden=true;console.log('aerial',why)};
const google=key=>{tiles=new TilesRenderer();tiles.registerPlugin(new GoogleCloudAuthPlugin({apiToken:key,autoRefreshToken:false}));tiles.registerPlugin(new GLTFExtensionsPlugin({dracoLoader:new DRACOLoader().setDecoderPath('../bay/draco/')}));tiles.registerPlugin(new TileCompressionPlugin());tiles.registerPlugin(new ReorientationPlugin({lat:LAT*Math.PI/180,lon:LON*Math.PI/180,height:HEIGHT,azimuth:Math.PI}));fl=new TileFlatteningPlugin();tiles.registerPlugin(fl);
 tiles.errorTarget=phone?28:16;tiles.setCamera(cam);sc.add(tiles.group);window.TILES=tiles;
 tiles.addEventListener('load-tile-set',()=>{if(!seen){seen=1;setTimeout(()=>{tiles.group.updateMatrixWorld(true);shapes()},0)}});
 tiles.addEventListener('load-model',({scene})=>{seen=2;scene.traverse(o=>{if(o.material){o.material.toneMapped=false}})});
 tiles.addEventListener('load-error',e=>{if(seen<2)aerial('error '+(e.error&&e.error.message))});setTimeout(()=>{if(seen<2)aerial('timeout')},20000)};
const key=document.body.dataset.k;/sethmitzel\.com$/.test(location.hostname)&&!/photo/.test(location.hash)?google(key):aerial('local');
$('ba').onclick=e=>{on=!on;world.root.visible=on;shapes();if(photo)photo.position.y=0;e.currentTarget.textContent=on?'Show it today':'Show the plan';e.currentTarget.setAttribute('aria-pressed',!on)};
const size=()=>{const w=innerWidth,h=innerHeight;r.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();if(tiles)tiles.setResolutionFromRenderer(cam,r)};addEventListener('resize',size);size();go(V[location.hash.slice(1)]?location.hash.slice(1):'all',1);
const ck=new T.Clock();let el=0,cr=0;
const tick=()=>{const dt=Math.min(.05,ck.getDelta());el+=dt;if(fly){const q=Math.min(1,(performance.now()-fly.s)/1800),e=q<.5?4*q*q*q:1-(-2*q+2)**3/2;cam.position.lerpVectors(fly.p0,fly.p,e);cam.position.y+=Math.sin(e*Math.PI)*40;ctl.target.lerpVectors(fly.t0,fly.t,e);if(q>=1)fly=null}
 ctl.update();if(cam.position.y<3)cam.position.y=3;cam.updateMatrixWorld();if(!calm)world.step(el);if(tiles){tiles.setResolutionFromRenderer(cam,r);tiles.update();if(!$('load').hidden&&seen>1&&(el>40||tiles.loadProgress>.8&&[...tiles.visibleTiles].some(t=>t.geometricError<30)))$('load').hidden=true;if((cr+=dt)>1){cr=0;const a=tiles.getAttributions().map(x=>typeof x.value==='string'?x.value:'').filter(Boolean).join('; ');if(a)$('cr').textContent=a}}
 place();r.render(sc,cam);requestAnimationFrame(tick)};tick();window.CAM=cam;window.CTL=ctl;window.GO=go;
// ground height check, used when setting the heights in scene.js
window.PROBE=(x,z)=>{const R=new T.Raycaster(new T.Vector3(x,2000,z),new T.Vector3(0,-1,0));const h=R.intersectObject(tiles.group,true)[0];return h?+h.point.y.toFixed(2):null};
