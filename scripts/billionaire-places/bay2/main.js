import {start} from '../viewer.js';
import cfg from './cfg.js';
import pv,{PV} from '../paradise/cfg.js';
// Sibley Bay and Paradise Valley share one map, so you can fly from one to the other
start({...cfg,build:r=>{const a=cfg.build(r),b=pv.build(r);a.root.add(b.root);const s=a.step;a.pv=b.info;a.step=(t,d)=>{s(t,d);b.step(t,d)};
  // shadows follow whichever neighborhood the camera is over
  a.focus=c=>c.position.z<-1190&&c.position.x>700?{center:{x:1813,y:0,z:-1875},radius:690}:null;return a},
 top:(x,z)=>cfg.top(x,z)??pv.top(x,z),roof:(x,z)=>cfg.roof(x,z)||pv.roof(x,z),
 views:{...cfg.views,both:[250,820,820,1150,0,-1080],...PV.views},tall:{...cfg.tall,both:[-300,2700,1500,900,0,-900]},tags:[...cfg.tags,['pv','Paradise Valley',1720,60,-1900],...PV.tags],shapes:T=>[...cfg.shapes(T),...PV.shapes(T)],
 photo:[['../southport/far.jpg',-100.867,46.7597857,-100.765,46.8472143],...cfg.photo]});
