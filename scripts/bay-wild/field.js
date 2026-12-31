// Where the pasture grows wild, how tall, and how green. No drawing here, so the tests can read it.
import * as E from '../bay-glenwood/ground.js';
import * as NW from '../bay-northwest/ground.js';
import * as SB from '../bay-southbay/ground.js';
import * as NB from '../bay-north/ground.js';
import {sink} from '../bay-junction/crossing.js';
const DRY=[()=>0,()=>0,()=>0,()=>0],ROAD=[()=>null,()=>null,()=>null,()=>null],AREA=[NW,E,SB,NB],which=(x,z)=>NB.inside(x,z)?3:x>=1204?1:NW.inside(x,z)?0:SB.inside(x,z)?2:0;
export const setField=(i,d,r)=>{DRY[i]=d;ROAD[i]=r};
export const tri=(x,z)=>AREA[which(x,z)].tri(x,z);
const smooth=t=>(t=Math.min(1,Math.max(0,t)),t*t*(3-2*t));
export const hash=(i,j,k)=>{let h=Math.imul(i|0,374761393)^Math.imul(j|0,668265263)^Math.imul(k|0,1274126177);h=Math.imul(h^h>>>13,1274126177);return((h^h>>>16)>>>0)/4294967296};
// big drifts of thick and thin, so it never reads as one even carpet
export const drift=(x,z)=>.5+.28*Math.sin(x*.071+1.9*Math.sin(z*.043))+.22*Math.sin(z*.113+1.4*Math.sin(x*.087+2));
// 0 to 1: how wild a spot is. Mown lawns, streets, driveways, the plowed field, the sandy channel and the pond are 0
export const wild=(x,z)=>{const n=which(x,z),A=AREA[n],w=n!==1;if(!A.inside(x,z)||!w&&x<1242||sink(x,z)!=null)return 0;
 if(!n&&z>-884){const r=ROAD[0](x,z),o=r?r[0]-r[2]:9;return NW.offWay(x,z)<.5?0:smooth((o-1.8)/2.5)*.9} // the ditches along 48th are cut once a year
 let d=smooth((DRY[n](x,z)-.36)/.3);if(!d)return 0;if(w&&A.skip(x,z))return 0;const{offWay,sand,crop,POND,tri}=A;
 if(z<-862&&x>2060)d*=1-smooth(crop(x,z)*3);if(z>-690)d*=1-smooth(sand(x,z)*1.6);if(!d)return 0;
 if(POND&&x>POND[0]-3&&x<POND[1]+3&&z>POND[2]-3&&z<POND[3]+3&&tri(x,z)<POND[4]+.12)return 0;
 const f=offWay(x,z);if(f<.5)return 0;const r=ROAD[n](x,z);if(r&&r[0]<r[2]+1.6)return 0;return d*Math.min(1,.4+f*.3)};
// brush: loose groups in the wildest parts
export const brush=(x0,x1,z0,z1)=>{const o=[],s=11;for(let i=Math.floor(x0/s);i<x1/s;i++)for(let j=Math.floor(z0/s);j<z1/s;j++){const x=(i+.15+.7*hash(i,j,1))*s,z=(j+.15+.7*hash(i,j,2))*s;if(hash(i,j,3)>.10+.42*smooth((drift(x*.6+90,z*.6)-.5)*3)||wild(x,z)<.75)continue;o.push([x,z,hash(i,j,4)*6.283,.55+.75*hash(i,j,5)])}return o};
