import {build,LAT,LON,ground,top,roof,C} from './scene.js';
export const PV={
 views:{old10:[1237,14,-2395,1300,4,-2421],pv:[1190,420,-1250,1760,0,-1950],pvlake:[1470,60,-1690,1478,0,-1920],pvhomes:[1395,13,-1868,1290,3,-1950],pvtwin:[1905,40,-2180,1985,2,-2290],pvapt:[1560,85,-2180,1660,3,-2375],pvshop:[1175,55,-2210,1330,2,-2350],pvpark:[1850,34,-1745,1895,3,-1850],pveast:[2060,140,-1230,2190,0,-1560],pvin:[1196,7,-1770,1262,5,-1818]},
 tags:[['old10','Old 10 (spring 2028)',1300,17,-2423],['pvlake','Paradise Valley lake',1560,12,-1980],['pvshop','Shops',1345,18,-2270],['pvapt','Apartments',1660,22,-2370],['pvpark','Paradise Valley park',1880,14,-1850],['pvtwin','Twin homes',1965,16,-2260],['pveast','East homes',2200,18,-1500]],
 shapes:T=>{const m=new T.Mesh(new T.BoxGeometry(1214,40,1242));m.position.set(1813,0,-1875);m.field=ground;return[m]}};
export default {top,roof,HEIGHT:472.15,LAT,LON,build,sunAt:C,span:700,near:420,low:1.5,...PV,views:{...PV.views,all:PV.views.pv},photo:[['../southport/far.jpg',-100.867,46.7597857,-100.765,46.8472143]]};
