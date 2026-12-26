import {build,LAT,LON,ground} from './scene.js';
export default {HEIGHT:472.15,LAT,LON,build,sunAt:[0,0,-250],span:1250,near:420,low:1.5,
 views:{mouth:[-330,150,440,-270,0,170],all:[-820,980,1080,-40,0,-230],homes:[60,150,-330,-110,0,-600],cove:[-95,8,-555,-20,4,-690],finger:[-380,120,-250,-680,0,-560],canal:[690,120,-560,560,2,-720],beach:[-210,42,-10,-330,1,-120],south:[560,190,-160,440,0,190],street:[64,11,-862,64,2,-775],club:[330,42,-300,250,2,-420],top:[-30,2300,-200,-30,0,-245]},
 tall:{all:[-2250,1650,-240,-60,0,-240]},
 tags:[['homes','Homes on the big cove',-60,22,-620],['finger','West cove',-660,18,-600],['canal','North coves',600,18,-690],['beach','Boat beach',-330,12,-125],['south','South coves',430,18,120],['club','Clubhouse and beach',290,16,-420]],
 shapes:T=>{const m=new T.Mesh(new T.BoxGeometry(2540,40,1320));m.position.set(-30,0,-245);m.field=ground;return[m]},
 photo:[['near.jpg',-100.8455,46.7269286,-100.7975,46.7680714],['near.jpg',-100.8455,46.7269286,-100.7975,46.7680714]]};
