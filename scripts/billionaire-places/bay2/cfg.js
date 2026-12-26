import {build,LAT,LON,ground,Q} from './scene.js';
export default {HEIGHT:472.15,LAT,LON,build,sunAt:[200,0,-90],span:640,near:260,low:1.5,
 views:{all:[-330,420,790,190,0,-60],lodge:[60,48,-95,190,6,-232],docks:[-60,42,60,190,2,-90],ramp:[-40,42,-60,-150,2,-190],beach:[470,34,40,640,2,150],camp:[330,60,-250,560,2,-460],river:[-520,60,170,-60,0,40],top:[200,1750,20,200,0,-20]},
 tall:{all:[-230,760,1260,190,0,-90]},
 tags:[['lodge','Lodge',180,26,-232],['docks','400 slips',190,9,-40],['ramp','Boat ramp',-118,9,-150],['beach','Beach',690,10,150],['camp','Campground',575,11,-460]],
 shapes:T=>{const m=new T.Mesh(new T.BoxGeometry(1160,40,1480));m.position.set(205,0,-135);m.field=ground;return[m]},
 photo:[['near.jpg',-100.8455,46.7269286,-100.7975,46.7680714],['near.jpg',-100.8455,46.7269286,-100.7975,46.7680714]]};
