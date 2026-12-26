import {build,LAT,LON,ground,Q} from './scene.js';
export default {HEIGHT:472.15,LAT,LON,build,sunAt:[200,0,-90],span:950,near:260,low:1.5,
 views:{all:[-560,560,900,-90,0,-150],homes:[-330,120,-120,-610,0,-430],cove:[-470,9,-452,-700,3,-486],lodge:[60,48,-95,190,6,-232],docks:[-60,42,60,190,2,-90],ramp:[-40,42,-60,-150,2,-190],beach:[470,34,40,640,2,150],camp:[330,60,-250,560,2,-460],river:[-520,60,170,-60,0,40],top:[-80,2250,0,-80,0,-120]},
 tall:{all:[-420,1750,2050,-110,0,-60]},
 tags:[['homes','Waterfront homes',-600,20,-460],['lodge','Lodge',180,26,-232],['docks','400 slips',190,9,-40],['ramp','Boat ramp',-118,9,-150],['beach','Beach',690,10,150],['camp','Campground',575,11,-460]],
 shapes:T=>{const m=new T.Mesh(new T.BoxGeometry(1760,40,1480));m.position.set(-90,0,-135);m.field=ground;return[m]},
 photo:[['near.jpg',-100.8455,46.7269286,-100.7975,46.7680714],['near.jpg',-100.8455,46.7269286,-100.7975,46.7680714]]};
