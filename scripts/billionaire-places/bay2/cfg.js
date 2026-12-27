import {build,LAT,LON,ground,top,roof} from './scene.js';
export default {top,roof,HEIGHT:472.15,LAT,LON,build,sunAt:[0,0,-250],span:1300,near:420,low:1.5,
 views:{bridge:[-1118,10,-212,-1167,2.5,-226],all:[-900,1150,1500,-10,0,-150],channels:[-330,130,-130,-190,0,-560],cove:[54,7,-372,46,4,-600],lake:[-840,75,-215,100,0,-255],harbor:[850,150,-270,1005,0,-560],docks:[915,46,-300,1035,0,-470],shore:[-108,17,-430,-150,1,-520],grill:[868,30,-560,950,1,-692],bar:[1012,26,-396,1098,2,-478],south:[600,150,-290,650,0,110],riverside:[250,85,840,470,0,520],yards:[395,26,628,500,2,545],street:[64,14,-862,64,2,-760],club:[430,42,-290,345,2,-425],beach:[-210,42,-10,-330,1,-120],top:[-10,2750,-120,-10,0,-170]},
 tall:{all:[-2450,2000,-150,-20,0,-160]},
 tags:[['bridge','Footbridge and flow tunnel',-1167,12,-226],['channels','North channels',-190,20,-560],['lake','Main lake',560,10,-240],['club','Clubhouse and beach',345,18,-425],['harbor','Harbor restaurants',1000,18,-660],['beach','Boat beach',-330,12,-125],['south','South channels',590,20,150],['riverside','River homes',500,20,535]],
 shapes:T=>{const m=new T.Mesh(new T.BoxGeometry(2540,40,1640));m.position.set(-30,0,-90);m.field=ground;return[m]},
 photo:[['near.jpg',-100.8455,46.7269286,-100.7975,46.7680714],['near.jpg',-100.8455,46.7269286,-100.7975,46.7680714]]};
