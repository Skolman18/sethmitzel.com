import {surveyed} from '../../bay-junction/crossing.js';
import {cars} from './look/models.js';
import {plant} from './look/plants.js';
import {inside as nw,drawn as nwDrawn,level,wet as pool} from '../../bay-northwest/ground.js';
import {tri as lakeTri,wet as lake,deck,inside as lakeIn} from '../../bay-southbay/ground.js';
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {homeTypes} from '../paradise/homes.js';
// The real streets west of Washington: South Meadows (Nina, Leighton, Stacy and the park), Glenwood, Ashlee and Sheehan, and 48th Avenue along the bay.
// Streets and buildings are placed from the state's 2023 aerial. Colors follow street photos where there were any, the rest are close guesses. No house numbers on purpose.
const MY=5.1,GY=3.1,AY=3.95; // South Meadows sits level with Washington Street, Glenwood is lower
export const MEADOW=[[807,-2484],[1184,-2484],[1184,-1702],[1080,-1690],[1034,-1692],[985,-1745],[925,-1815],[880,-1868],[835,-1905],[807,-1916]];
export const GLEN=[[700,-1690],[1134,-1690],[1134,-1589],[1185.4,-1589],[1185.4,-870],[700,-870]];
// name: [half width, points]
export const LINES={
 nina:[5.3,[[1209,-2146.2],[1078,-2146.5],[1050,-2141],[1022,-2127],[994,-2108],[961,-2082],[933,-2064],[904,-2055],[880,-2053],[813,-2053],[749,-2053]]],
 west:[5.3,[[875,-2468],[875,-2345],[872,-2322],[867,-2296],[862.5,-2268],[861,-2240],[861,-1985],[863,-1958],[870,-1937],[886,-1918],[912,-1899],[935,-1880],[947,-1868],[1004,-1801],[1048,-1750],[1058,-1740],[1068,-1734.5],[1079,-1736],[1108,-1754],[1138,-1776],[1158,-1787],[1172,-1789.5],[1209,-1788.5]]],
 leighton:[5.3,[[943,-2068],[952,-2024],[960,-2003],[971,-1987],[1003,-1957],[1037,-1926],[1060,-1899],[1080,-1880],[1102,-1854],[1124,-1822],[1134,-1800],[1141,-1778]]],
 stacy:[5.3,[[1022,-2127],[1031,-2119],[1041,-2099],[1047,-2070],[1057,-2047],[1079,-2025.5],[1102,-2004.5],[1124,-1979],[1135,-1961],[1138,-1946],[1133,-1932],[1118,-1918.5],[1099,-1906],[1071,-1887]]],
 lot:[3.4,[[1055,-2470],[1055,-2215],[1066,-2190],[1079,-2147]]],
 glenwood:[4,[[1209,-1363.5],[978,-1363.5],[958,-1368],[940,-1380],[924,-1398],[908,-1420],[893,-1437],[876,-1446],[855,-1449],[706,-1449],[662,-1449.5],[628,-1453],[596,-1463]]],
 ashlee:[3.6,[[1108,-1363.5],[1109,-1450],[1103,-1478],[1096,-1500],[1084,-1520],[1047,-1553],[1007,-1582],[967,-1616],[930,-1638],[890,-1647],[810,-1655],[790,-1663],[770,-1688]]],
 daniel:[3.8,[[690,-1629],[716,-1657],[747,-1682],[763,-1691]]],
 lane:[3.6,[[596,-1463],[575,-1433],[552,-1388],[528,-1339],[510,-1306],[499,-1281]]],
 kelly:[3.8,[[746,-1449],[746,-1200],[743,-1170],[733,-1120],[722,-1061]]],
 court:[3.8,[[746,-1201],[856,-1202]]],
 sheehan:[3.8,[[1209,-1076],[1120,-1077],[1060,-1075],[1000,-1070],[955,-1063],[910,-1058.5],[860,-1058],[722,-1061],[660,-1061],[596,-1063]]],
 ave48:[4.6,[[1209,-866],[-135,-866]]]};
export const TURN=[[856,-1202,8.6],[499,-1281,8.6],[597,-1063,7.5]];
const CITY=['nina','west','leighton','stacy'],RURAL=['glenwood','ashlee','daniel','lane','kelly','court','sheehan'];
const inP=(x,z,P)=>{let r=false;for(let i=0,j=P.length-1;i<P.length;j=i++)if((P[i][1]>z)!==(P[j][1]>z)&&x<(P[j][0]-P[i][0])*(z-P[i][1])/(P[j][1]-P[i][1])+P[i][0])r=!r;return r};
const near=(P,x,z)=>{let m=1e18,b;for(let i=1;i<P.length;i++){const a=P[i-1],c=P[i],dx=c[0]-a[0],dz=c[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz))),X=a[0]+dx*t,Z=a[1]+dz*t,d=(X-x)**2+(Z-z)**2;if(d<m){m=d;b=[X,Z]}}b[2]=Math.sqrt(m);return b};
// the three low streets climb a ramp to meet Washington, which was raised
const climb=(x,y)=>x>=1184?MY+.07:x>1154?y+(MY+.07-y)*(x-1154)/30:y;export const roadY=(n,x,z)=>n==='ave48'?climb(x,AY):RURAL.includes(n)?climb(x,level(Math.min(x,1165),z)+.02):MY+.05;
const strip48=(x,z)=>x>40&&x<1185.4&&z>=-884&&z<-856;
// height of the ground here, or undefined outside these areas
export const height=(x,z)=>{if(z>-884&&z<-856&&x>1185&&x<1206)return Math.abs(z+866)<6?MY+.07:undefined;if(x<-136||x>1186||z<-2484||z>-840||x<40&&z<-884)return;if(x>744&&x<824&&Math.abs(z+2053)<9.4)return MY;if(z<-1689&&inP(x,z,MEADOW))return flatAt(x,z)>.97?MY:undefined; // the rest of it lies as the land does (bay-southbay)
 // the streets themselves. The ground beside them is the survey's (bay-northwest)
 const s=z>-884;if(!s&&!inP(x,z,WILDW))return;let h;for(const n of z>-900?['ave48']:RURAL){const[w,P]=LINES[n],q=near(P,x,z);if(q[2]<w+.7)h=Math.max(h??-9,roadY(n,q[0],q[1])+.02);else if(s&&x>1092&&q[2]<w+6)h=roadY(n,q[0],q[1])-Math.max(0,q[2]-w-.8)*.5}for(const t of TURN)if(Math.hypot(x-t[0],z-t[1])<t[2])h=Math.max(h??-9,level(t[0],t[1])+.08);return h};
// the closest of these streets, for the ground to meet: metres to its middle, height, half its width, and the spot
export const lane=(x,z)=>{let b=null;for(const n of z>-900?['ave48',...RURAL]:RURAL){const[w,P]=LINES[n],q=near(P,x,z);if(!b||q[2]-w<b[0]-b[2])b=[q[2],roadY(n,q[0],q[1]),w,q[0],q[1]]}for(const t of TURN){const d=Math.hypot(x-t[0],z-t[1]);if(d-t[2]<b[0]-b[2])b=[Math.max(d,.01),level(t[0],t[1])+.06,t[2],t[0],t[1]]}return b};
const WILDW=[[290,-1760],[990,-1760],[1190,-1680],[1190,-870],[290,-870]];
// how far down to press the real ground's photo model
export const field=(x,z)=>{if(nwDrawn(x,z))return null;return null};
// 0 to 1: how much a spot is street, yard or lot, and so level. The basin behind the homes is 0
export const flatAt=(x,z)=>{let f=0;const e=(d,w,k)=>{f=Math.max(f,1-(d-w)/k)};for(const n of CITY){const q=near(LINES[n][1],x,z);e(q[2],LINES[n][0]+4.6,7)}for(const h of place)if(Math.abs(h.x-x)<24&&Math.abs(h.z-z)<24)e(Math.hypot(h.x-x,h.z-z),12.5*Math.min(1.15,h.s),7);const r=(a,b,c,d)=>e(Math.hypot(Math.max(a-x,0,x-b),Math.max(c-z,0,z-d)),1,8);r(866,917,-2102,-2062);r(1049,1186,-2458,-2190);r(1019,1050,-2438,-2254);f=Math.min(1,Math.max(0,f));return f*f*(3-2*f)};
/* homes: x, z, street they face, model, siding, size */
const g1='#55585c',g2='#7b7e80',br='#5c4f43',tan='#b9ab94',sl='#4c5a6b',nv='#333d4c',gr='#55624a',rd='#7c2f2c',wh='#d9d8d2',lg='#a4a8a8';
const col=(n,x,L)=>L.map(a=>[...a.slice(0,2),n,...a.slice(2)]);
const HOMES0=[
 ...col('west',0,[[849,-2432,0,sl],[849,-2410,0,tan],[848,-2388,0,g1],[848,-2365,0,gr],[846,-2340,0,lg],[841,-2316,2,sl],[837,-2296,0,br],[836,-2269,0,g2],[835,-2247,0,nv],[834,-2222,2,tan],[835,-2199,0,g1],[835,-2176,0,wh],[835,-2151,0,sl],[834,-2128,0,br],[834,-2078,0,g2],[832,-2025,0,gr],[833,-1998,0,g1],[832,-1976,0,sl],[838,-1950,2,nv],[846,-1928,0,lg],[861,-1908,0,br],[879,-1891,2,sl],[897,-1877,0,g2],[918,-1857,0,wh],[939,-1837,0,nv],[952,-1817,2,gr],[971,-1799,0,lg],[988,-1780,0,g1],[1004,-1762,0,sl],[1017,-1743,0,tan],[1033,-1725,0,br],[1055,-1707,0,lg]]),
 ...col('west',0,[[901,-2363,4,br],[901,-2338,4,g1],[896,-2315,4,nv],[890,-2291.6,4,g2],[888,-2267,4,br],[887,-2244,4,g1],[887,-2221,4,sl],[887,-2197,4,br],[887,-2175,4,g1],[887,-2152,4,g2],[887,-2128,4,br],[887,-2106,4,'#5d5044'],[887,-2079,4,'#4d4b49']]),
 ...col('west',0,[[885,-2026,0,rd],[885,-2003,0,sl],[885,-1982,0,br],[888,-1956,0,g1],[906,-1938,0,lg],[923,-1923,0,sl],[942,-1908,0,tan],[958,-1892,2,nv],[979,-1871,0,g2],[995,-1853,0,gr],[1011,-1836,0,sl],[1023,-1818,2,wh],[1038,-1802,0,g1],[1054,-1783,0,br],[1071,-1763,0,sl]]),
 ...col('nina',0,[[927,-2090,4,nv],[950,-2106,4,'#5f5247'],[969,-2121.5,4,g2],[989,-2137,4,'#3a3f45']]),
 ...col('leighton',0,[[929,-2029,0,lg],[937,-1998,0,sl],[946,-1977,0,tan],[962,-1959,0,g1],[978,-1944,2,br],[998,-1925,0,g2],[1017,-1904,0,sl],[1034,-1886,0,gr],[1047,-1871,2,nv],[1064,-1850,0,lg],[1076,-1830,0,g1],[1091,-1813,2,sl],[1107,-1793,0,br],[975,-2055,0,sl],[980,-2031,0,g1],[991,-2011,0,wh],[1006,-1992,2,nv],[1021,-1976,0,g2],[1042,-1959,0,lg],[1059,-1937,0,br],[1073,-1920,2,sl]]),
 ...col('stacy',0,[[1007,-2088,0,'#3f4347'],[1020,-2065,0,g2],[1028,-2039,0,sl],[1043,-2020,2,g1],[1061,-2003,0,lg],[1078,-1987,0,nv],[1094,-1968,0,br],[1110,-1949,0,g2]]),
 ...col('ashlee',0,[[1150,-1428,0,'#6f6a60',1.35],[1060,-1488,3,'#454e5c',1.7],[1112,-1552,0,'#8b9094',1.35],[1034,-1621,1,sl,1.2],[975,-1542,0,'#5f7284',1.5],[715,-1588,0,tan,1.2]]),
 ...col('glenwood',0,[[1121,-1332,0,'#4a4c50',1.45],[958,-1333,3,'#a9c6d6',1.45],[872,-1396,1,'#eef0ef',1.5],[811,-1411,2,tan,1.2],[858,-1494,3,'#c4b79f',1.6]]),
 ...col('kelly',0,[[706,-1398,0,wh,1.2],[788,-1317,0,'#8d9196',1.35]]),
 ...col('court',0,[[892,-1235,1,br,1.1],[791,-1163,3,sl,1.4],[877,-1165,0,g1,1.5]]),
 ...col('sheehan',0,[[1072,-1240,0,'#7f929c',1.3],[1135,-1214,0,wh,1.2],[1142,-1138,0,wh,1.3],[979,-1131,1,g2,1],[848,-1028,0,lg,1.3],[1005,-1030,1,sl,1.3],[1080,-1038,2,g1,1],[1160,-1031,0,wh,1.1],[760,-1020,0,tan,1.1],[962,-1212,0,wh,1]]),
 ...col('ave48',0,[[818,-901,0,g2,.9],[963,-906,0,tan,.9]])];
// barns and shops: x, z, width, depth, turn, wall height, siding, gable, roof
const BARNS=[[1139,-1455,11,14,Math.PI/2,4.6,'#6f6a60','#9c5230','#6a6058'],[925,-1551,10,13,.75,3.6,'#5f7284','#5f7284','#44505c'],[988,-1399,17,21,0,4.6,'#7d4438','#7d4438','#5b4640'],[833,-1408,11,10,0,3.2,tan,tan,'#3d4248'],[702,-1303,12,15,.7,4,br,br,'#4b433e'],[964,-1024,13,20,0,4.4,'#e6e6e2','#e6e6e2','#cfd2d2'],[832,-984,32,14,0,4.6,'#a8abac','#a8abac','#8d9396'],[740,-1001,11,24,0,4.4,'#a9a498','#a9a498','#8d9396'],[1126,-1231,11,9,0,3,wh,wh,'#8d9396'],[1057,-1243,9,12,0,3.2,'#8d8a84','#8d8a84','#5d6166'],[1055,-945,9,10,0,3.2,'#8b5a3f','#8b5a3f','#6a5d52'],[1053,-889,10,13,0,3,'#7d7468','#7d7468','#6a5d52']];
const LOG=[1018,-917],STONE=[1088,-908],APTS=[[1033,-2391.5,24,90],[1033,-2300,24,88]],CARPORT=[-2440,-2418,-2396,-2373.6,-2351.2,-2328.8,-2306.4,-2284,-2261.6,-2239.2,-2216.8];
const SIZE=[1.22,1.1,1.18,1.15,1.2],GAR=[[3.6,5.6],[3.4,5.6],[-3.2,5.8],[3.2,5.6]];
export const HOMES=HOMES0.filter(h=>h[1]<-1690);
const place0=HOMES0.map(h=>{const q=near(LINES[h[2]][1],h[0],h[1]),ry=Math.atan2(q[0]-h[0],q[1]-h[1]);return{x:h[0],z:h[1],n:h[2],t:h[3],c:h[4],s:h[5]||SIZE[h[3]],ry,d:q[2]}});
// the corner twin you can walk into is drawn by bay-home; this keeps its lot, and everything after it in the dice, as they were
const own=h=>h.x===887&&h.z===-2079;
const place=place0.filter(h=>h.z<-1690);
// solid things, in a coarse grid so lookups stay quick
const CELL={},put=(x,z,o)=>{for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const k=(Math.floor(x/40)+a)+','+(Math.floor(z/40)+b);(CELL[k]=CELL[k]||[]).push(o)}},block=(x,z,a,w,d)=>put(x,z,[x,z,Math.cos(a),Math.sin(a),w,d]);
for(const h of place0)if(!own(h))block(h.x-Math.sin(h.ry)*.6*h.s,h.z-Math.cos(h.ry)*.6*h.s,h.ry,(h.t===4?7.4:7)*h.s+.3,5.9*h.s+.3);for(const b of BARNS)block(b[0],b[1],b[4],b[2]/2+.4,b[3]/2+.4);block(...LOG,0,11.4,6);block(...STONE,0,13.4,6.4);
const WALLS=[];for(const[x,z,w,d]of APTS)WALLS.push([x-w/2-.4,x+w/2+.4,z-d/2-.4,z+d/2+.4]);for(const z of CARPORT)WALLS.push([z<-2430?1080:1066.6,1136.4,z-6.2,z+6.2]);
const VINYL=[[[1000,-2072],[994,-2090]],[[993,-2090],[1001,-2042],[1013,-2014],[1026,-2023]],[[1001,-2043],[1020,-2050]],[[896,-1990],[910,-1990],[910,-1968],[897,-1968]]],RAIL=[[[1114,-1474],[1114,-1437.5]],[[1114,-1419],[1114,-1372],[1184,-1372]],[[1116,-1475],[1184,-1498]]];
const TRUNK={},trunk=(x,z,r)=>{const k=Math.floor(x/8)+','+Math.floor(z/8);(TRUNK[k]=TRUNK[k]||[]).push([x,z,r])};
export const solid=(x,z)=>pool(x,z)&&!deck(x,z)||lake(x,z)||!nwDrawn(x,z)&&solid0(x,z);
const solid0=(x,z)=>{if(x<700||x>1185.5||z<-2484||z>-856)return false;for(const s of CELL[Math.floor(x/40)+','+Math.floor(z/40)]||[]){const X=x-s[0],Z=z-s[1];if(Math.abs(X*s[2]-Z*s[3])<s[4]&&Math.abs(X*s[3]+Z*s[2])<s[5])return true}for(const w of WALLS)if(x>w[0]&&x<w[1]&&z>w[2]&&z<w[3])return true;for(const F of z<-1690?VINYL:RAIL)if(near(F,x,z)[2]<.25)return true;const i=Math.floor(x/8),j=Math.floor(z/8);for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(const t of TRUNK[(i+a)+','+(j+b)]||[])if((t[0]-x)**2+(t[1]-z)**2<t[2])return true;return false};
export const roofAt=(x,z)=>{if(nwDrawn(x,z)||x<700||x>1185||z<-2484||z>-880)return 0;for(const w of WALLS)if(x>w[0]&&x<w[1]&&z>w[2]&&z<w[3])return w[1]-w[0]<30?20:9;for(const s of CELL[Math.floor(x/40)+','+Math.floor(z/40)]||[]){const X=x-s[0],Z=z-s[1];if(Math.abs(X*s[2]-Z*s[3])<s[4]&&Math.abs(X*s[3]+Z*s[2])<s[5])return z<-1690?16:14}return 0};
export const PARKED=[[1140,-2142.4,Math.PI/2],[1118,-2142.4,Math.PI/2],[1062,-2141,1.4],[864.8,-2170,0],[871.2,-2300,.2],[857.4,-2010,0],[1056,-1892,-.85],[1118,-1838,-2.4],[1052,-2064,2.75]];
export function buildMeadows({K,std,inst,mesh,M,R,rr,wood,lm,big,spruce,brush,small,sg,txt,stop,G}){
 const up=(v,uv,ix)=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('normal',new T.Float32BufferAttribute(v.map((_,i)=>i%3===1?1:0),3));g.setIndex(ix);return g};
 const flat=(P,m,y)=>{const g=new T.ShapeGeometry(new T.Shape(P.map(p=>new T.Vector2(p[0],-p[1]))));g.rotateX(-Math.PI/2);g.translate(0,y,0);const u=g.attributes.uv,p=g.attributes.position;for(let i=0;i<u.count;i++)u.setXY(i,p.getX(i)/5,p.getZ(i)/5);return mesh(g,m)},rect=(a,b,c,d)=>[[a,c],[b,c],[b,d],[a,d]],std2=(c,o)=>std(c,{roughness:1,side:2,...o});
 const dense=(P,q=3)=>{const o=[];for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/q));for(let j=0;j<n;j++)o.push([a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n])}o.push(P.at(-1));return o};
 // rounded centerlines, so corners bend like a real street
 const smooth=P=>{if(P.length<3)return dense(P);const o=[P[0]];for(let i=1;i<P.length-1;i++){const a=P[i-1],b=P[i],c=P[i+1],la=Math.hypot(b[0]-a[0],b[1]-a[1]),lc=Math.hypot(c[0]-b[0],c[1]-b[1]),r=Math.min(9,la*.45,lc*.45),p=[b[0]+(a[0]-b[0])*r/la,b[1]+(a[1]-b[1])*r/la],q=[b[0]+(c[0]-b[0])*r/lc,b[1]+(c[1]-b[1])*r/lc];for(let t=0;t<=1;t+=.25)o.push([(1-t)**2*p[0]+2*t*(1-t)*b[0]+t*t*q[0],(1-t)**2*p[1]+2*t*(1-t)*b[1]+t*t*q[1]])}o.push(P.at(-1));return dense(o)};
 const SM={};for(const n in LINES)SM[n]=smooth(LINES[n][1]);
 // a strip along a street from offset a to offset b
 const rib=(n,a,b,y,m,skip,ya)=>{const P=SM[n],v=[],uv=[],ix=[];let k=0,ok=false,D0=0;P.forEach((p,i)=>{if(i)D0+=Math.hypot(p[0]-P[i-1][0],p[1]-P[i-1][1]);if(skip&&skip(p,i)){ok=false;return}const s=P[Math.max(0,i-1)],e=P[Math.min(P.length-1,i+1)],l=Math.hypot(e[0]-s[0],e[1]-s[1])||1,nx=-(e[1]-s[1])/l,nz=(e[0]-s[0])/l,h=roadY(n,p[0],p[1]);for(const[o,q]of[[a,ya??y],[b,y]]){const x=p[0]+nx*o,z=p[1]+nz*o;v.push(x,h+q,z);uv.push(o,D0)}if(ok)ix.push(k-2,k-1,k,k,k-1,k+1);k+=2;ok=true});if(k>2){const g=up(v,uv,ix);const o=mesh(g,m);return o}};
 // keep curbs, walks and driveways clear of the streets that cross them
 const across=(n,pad)=>{const O=Object.keys(LINES).filter(q=>q!==n);return p=>O.some(q=>near(LINES[q][1],p[0],p[1])[2]<LINES[q][0]+pad)};
 const conc=std2('#cbc7bb',{name:'walk'}),curb=std2('#bdb8ab',{name:'curb'}),drive=std2('#d3cfc4',{name:'drive'}),slab=std2('#cbc7bb',{name:'slab'}),asph=std2('#fff',{map:M.tan.map,name:'asph'}),yel=std2('#c9973a',{name:'paint'}),wht=std2('#e2dfd2',{name:'paint'});
 const lawn=std2('#fbf7e6',{map:M.green.map,name:'grass'});lawn.userData.skin='yardgrass';
 // grass banks around the edges, so nothing hangs in the air
 {const bank=(P,y,drop)=>{const v=[],uv=[],ix=[],n=P.length,A=T.ShapeUtils.area(P.map(p=>new T.Vector2(...p)))>0?1:-1;P.forEach((p,i)=>{const a=P[(i+n-1)%n],b=P[(i+1)%n],q=(s,e)=>{const l=Math.hypot(e[0]-s[0],e[1]-s[1]);return[(e[1]-s[1])/l*A,-(e[0]-s[0])/l*A]},u=q(a,p),w=q(p,b),x=u[0]+w[0],z=u[1]+w[1],k=6/Math.max(.5,(x*x+z*z)/2);v.push(p[0],y,p[1],p[0]+x*k/1.4,y-drop,p[1]+z*k/1.4);uv.push(p[0]/5,p[1]/5,p[0]/5+1,p[1]/5+1);const j=(i+1)%n;ix.push(i*2,i*2+1,j*2,j*2,i*2+1,j*2+1)});mesh(up(v,uv,ix),M.green)};bank([...MEADOW.slice(2,6),[1100,-1745]],MY-.05,3.4);bank(rect(1135,1186,-1653.5,-1594.5),MY,2.4)}
 // open fields
 for(const n of CITY){const w=LINES[n][0],x=across(n,-.4),y=across(n,1.2);rib(n,-w,w,.02,asph);for(const s of[-1,1]){for(const[p,q,u,v]of[[w-.42,w,.026,.022],[w,w+.05,.022,.15],[w+.05,w+.19,.15,.155],[w+.19,w+.55,.155,.03]])rib(n,s*p,s*q,v,curb,x,u);rib(n,s*(w+2.4),s*(w+3.9),.035,conc,y)}}
 rib('lot',-3.4,3.4,.01,slab);flat(rect(1048,1153,-2450,-2196),slab,MY+.02);
 for(const n of[...RURAL,'ave48']){const w=LINES[n][0],x=across(n,.3);for(const s of[-1,1]){rib(n,s*w,s*(w+.8),-.02,M.dry,x,.01);rib(n,s*(w+.8),s*(w+6.8),-3.02,M.green,x,-.02)}rib(n,-w,w,.02,M.road)}
 for(const[x,z,r]of TURN)mesh(new T.CircleGeometry(r,28).rotateX(-Math.PI/2).translate(x,level(x,z)+.09,z),M.road);
 for(const s of[-1,1])rib('ave48',s*3.55,s*3.7,.045,wht);{const P=SM.ave48;const g=[];for(let i=4;i<P.length-2;i+=4){const x=P[i][0],p=new T.PlaneGeometry(3,.13).rotateX(-Math.PI/2);p.rotateZ(x>1154&&x<1184?Math.atan((MY+.07-AY)/30):0);p.translate(x,roadY('ave48',x)+.045,-866);g.push(p)}mesh(mergeGeometries(g),yel)}
 // driveways, from the garage to the street
 {const v=[],uv=[],ix=[];let k=0;const quad=(h,a,b,c,d,y)=>{const s=Math.sin(h.ry),q=Math.cos(h.ry);for(const[u,w]of[[a,c],[b,c],[b,d],[a,d]]){const x=h.x+u*q+w*s,z=h.z-u*s+w*q;v.push(x,y,z);uv.push(u,w)}ix.push(k,k+1,k+2,k,k+2,k+3);k+=4};
  for(const h of place){if(own(h)){const q=MY+.09;for(const[a,b,c,d]of[[-2088.3,-2069.7,867.2,880.2]]){v.push(c,q,a,c,q,b,d,q,b,d,q,a);uv.push(a,c,b,c,b,d,a,d);ix.push(k,k+1,k+2,k,k+2,k+3);k+=4}continue}const w=LINES[h.n][0],y=(h.z<-1690?MY:GY)+(h.z<-1690?.09:.035),e=Math.min(h.d-w+.2,60);if(h.n==='ave48'||h.d>75)continue;if(h.t===4)for(const o of[-1,1])quad(h,o*4.4*h.s-3.6,o*4.4*h.s+3.6,3.4*h.s,e,y);else{const[a,b]=GAR[h.t];quad(h,(a-b/2)*h.s,(a+b/2)*h.s,3*h.s,e,y)}quad(h,-2.4,2.4,-9.4*h.s,-6.2*h.s,y-.02)}mesh(up(v,uv,ix),drive)}
 // homes
 {const{types}=homeTypes(K),roofs=['#565b60','#5d6063','#4f5358','#625f5b'];types.forEach((g,t)=>{const L=place.filter(h=>h.t===t&&!own(h)),row=(c)=>L.map((h,i)=>[h.x,(h.z<-1690?MY:GY)+.05,h.z,h.ry,h.s,0,0,c(h,i)]),m=n=>std('#fff',{vertexColors:true,roughness:.92,name:n});inst(g[0],m('siding'),row(h=>h.c));inst(g[1],m('shingle'),row((h,i)=>h.c==='#eef0ef'?'#6b7075':roofs[i%4]));inst(g[2],m('detail'),row(()=>'#ffffff'))})}
 const B=(x,y,z,w,h,d)=>new T.BoxGeometry(w,h,d).translate(x,y+h/2,z),gab=(w,d,y,r,o)=>{const s=new T.Shape([[-w/2-o,-o*2*r/w],[0,r],[w/2+o,-o*2*r/w],[w/2+o,.25-o*2*r/w],[0,r+.28],[-w/2-o,.25-o*2*r/w]].map(a=>new T.Vector2(...a)));return new T.ExtrudeGeometry(s,{depth:d+2*o,bevelEnabled:false}).translate(0,y,-d/2-o)},tri=(w,d,y,r)=>new T.ExtrudeGeometry(new T.Shape([[-w/2,0],[0,r],[w/2,0]].map(a=>new T.Vector2(...a))),{depth:d,bevelEnabled:false}).translate(0,y,-d/2),white=std('#efeee9',{roughness:.9}),glass=std('#5b6b78',{roughness:.05,metalness:.55,name:'glassy'});
 const grp=(x,y,z,a=0)=>{const g=new T.Group();g.position.set(x,y,z);g.rotation.y=a;G.add(g);return g};
 // (the spruces that stood here are still drawn from the dice, trail.js leaves them out)
 for(const x of[1036,1042,1049,1056,1063,1071])spruce(x,-893-rr(0,3),.8,1.2,GY);for(const x of[1108,1114,1121])spruce(x,-894,.8,1.1,GY)
 // three-story apartments and the garages between them
 {const c='#c9c1ae',c2='#5f6a5f',ro=std('#3a4048',{roughness:.95,side:2,name:'shingle'});for(const[x,z,w,d]of APTS){const g=grp(x,MY,z);mesh(B(0,0,0,w,6.4,d),std(c,{roughness:1,name:'siding'}),g,1);mesh(B(0,6.4,0,w,3,d),std(c2,{roughness:1,name:'siding'}),g,1);mesh(gab(w,d,9.4,3.6,.7),ro,g,1);mesh(tri(w,d,9.4,3.6),std(c2),g,1);const win=[],ba=[];for(const s of[-1,1])for(let i=0;i<Math.floor(d/5);i++)for(let f=0;f<3;f++){const q=-d/2+3+i*5;win.push(B(s*(w/2+.03),1+f*3,q,.1,1.4,1.7));if(i%3===1&&f)ba.push(B(s*(w/2+.75),f*3+.1,q,1.5,.14,3),B(s*(w/2+1.45),f*3+.2,q,.06,1,3))}mesh(mergeGeometries(win),glass,g);mesh(mergeGeometries(ba),white,g,1)}
  const a=[],b=[],e=[];for(const z of CARPORT){const x0=z<-2430?1080:1066.6,L=1136.4-x0,x=(x0+1136.4)/2;a.push(B(x,MY,z,L,2.6,11.6));b.push(gab(12,L,0,1.5,.4).rotateY(Math.PI/2).translate(x,MY+2.6,z));for(let i=1.8;i<L-1;i+=3.3)for(const s of[-1,1])e.push(B(x0+i,MY,z+s*5.83,2.6,2.2,.08))}mesh(mergeGeometries(a),std('#b7ae9b',{roughness:1,name:'siding'}),G,1);mesh(mergeGeometries(b),ro,G,1);mesh(mergeGeometries(e),white)}
 // fences
 const wall=(L,h,c,rails)=>{const g=[];for(const P of L)for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]),r=-Math.atan2(b[1]-a[1],b[0]-a[0]),y=a[1]<-1690?MY:GY,mx=(a[0]+b[0])/2,mz=(a[1]+b[1])/2;if(rails)for(const q of[.35,.68,1.02])g.push(new T.BoxGeometry(l,.12,.05).rotateY(r).translate(mx,y+q,mz));else g.push(new T.BoxGeometry(l,h,.06).rotateY(r).translate(mx,y+h/2,mz));for(let d=0;d<=l;d+=rails?2.7:2.4)g.push(new T.BoxGeometry(.13,h+.12,.13).translate(a[0]+(b[0]-a[0])*d/l,y+h/2+.06,a[1]+(b[1]-a[1])*d/l))}mesh(mergeGeometries(g),std(c,{roughness:.85,name:rails?'rail':''}),G,1)};
 wall(VINYL,1.7,'#efeeea');
 // trees: young ones on the boulevards, tall cottonwoods and brush in the woods, spruces in the yards
 const T3=[[],[],[]],clear=(x,z,p)=>!solid0(x,z)&&!HOMES0.some(h=>Math.abs(h[0]-x)<p+9&&Math.abs(h[1]-z)<p+9)&&!BARNS.some(b=>Math.abs(b[0]-x)<b[2]/2+p&&Math.abs(b[1]-z)<b[3]/2+p)&&!Object.values(LINES).some(l=>near(l[1],x,z)[2]<l[0]+p),TC=['#ffffff','#d8f0c0','#c8e6b0','#fff0c0','#ffe2a0'];
 const old=(x,z)=>z>-1690?GY:inP(x,z,MEADOW)?lakeIn(x,z)?lakeTri(x,z):MY:height(x,z),add=(x,z,s)=>{const h=old(x,z);if(h==null)return;const k=R()*3|0,a=R()*6.3,c=TC[R()*5|0];if(surveyed(x,z)||z>-1690)return;T3[k].push([x,h-.06,z,a,s,0,0,c]);trunk(x,z,Math.max(.12,(.5*s)**2))};
 for(const h of place)if(h.z<-1690&&h.t!==4){const w=LINES[h.n][0]+1.4,s=Math.sin(h.ry),c=Math.cos(h.ry),u=(h.t===2?1:-1)*rr(5,8),q=h.d-w,x=h.x+u*c+q*s,z=h.z-u*s+q*c;if(!across(h.n,3)([x,z]))add(x,z,rr(.36,.5))}
 const woods=(x0,x1,z0,z1,n)=>{for(let i=0;i<n*(small?.5:1.5);i++){const x=rr(x0,x1),z=rr(z0,z1);if(clear(x,z,5.5))add(x,z,rr(.7,1.35))}};
 woods(860,1178,-1052,-892,120);woods(705,1178,-1195,-1085,95);woods(765,985,-1355,-1215,38);woods(905,1000,-1530,-1410,34);woods(1118,1178,-1520,-1465,20);woods(1020,1130,-1685,-1595,24);woods(705,835,-1650,-1560,20);woods(1112,1178,-1350,-1265,14);woods(935,1005,-2440,-2340,9);
 {const Y=[];T3.forEach((L,k)=>{const B=L.filter(a=>a[4]>=.6||(Y.push(a),0));plant('cotton',B.map(a=>[a[0],a[1],a[2],a[3],a[4]*2.15]),G)});plant('ash',Y.map(a=>[a[0],a[1],a[2],a[3],a[4]*1.75]),G)}
 {const L=[],b=(x0,x1,z0,z1,n)=>{for(let i=0;i<n/(small?2:1);i++){const x=rr(x0,x1),z=rr(z0,z1);if(clear(x,z,2.5)){R();rr(.6,1.4);R()}}};b(865,1176,-1050,-895,240);b(705,1176,-1192,-1090,170);
  for(const h of place)if(h.z<-1690){const s=Math.sin(h.ry),c=Math.cos(h.ry),o=h.t===2?1:-1;for(const u of h.t===4?[0]:[6.1,5.3,4.4,3.6])L.push([h.x+o*u*h.s*c+2.95*h.s*s,MY-.05,h.z-o*u*h.s*s+2.95*h.s*c,R()*6,rr(.32,.5)*(own(h)?0:1),0,0,['#a8d088','#b0c890','#c8a080'][R()*3|0]])}plant('shrub',L.filter(a=>a[4]).map(a=>[a[0],a[1],a[2],a[3],a[4]*1.25]),G)}
 const line=(P,q,a,b)=>{for(const p of dense(P,q)){if(p[0]===809&&Math.abs(p[1]+2053)<11)p[1]=p[1]<-2053?-2064.5:-2041.5; // Nina goes through here
  const h=old(...p);if(h!=null&&!solid0(...p)){spruce(p[0],p[1],a,b,h);if(p[1]<-1690)trunk(p[0],p[1],.5)}}};
 line([[1005,-1462],[1055,-1417],[1094,-1415],[1094,-1382]],9,.5,.7);line([[1112,-1584],[1176,-1575],[1176,-1532]],6,.5,.7);line([[944,-1168],[944,-1085]],6,.5,.75);line([[812,-1175],[812,-1140]],6,.5,.7);line([[1126,-1382],[1126,-1406]],8,1,1.3);line([[1020,-1250],[1018,-1195]],7,1,1.4);line([[934,-1050],[934,-1012]],8,.6,.8);line([[908,-1392],[916,-1384],[926,-1376]],6,1,1.4);line([[755,-1352],[755,-1385]],9,.6,.9);line([[950,-1408],[965,-1396]],7,1,1.3);line([[809,-2465],[809,-1922]],6,.7,1);line([[963,-2412],[963,-2392]],7,.9,1.2);line([[992,-2412],[990,-2385]],7,.9,1.2);
 // the farmhouse yard, street lamps, parked cars, signs
 {const g=grp(976,MY,-2391,.04);mesh(B(0,0,0,9,3.2,24),std('#8a7a72',{roughness:1,name:'siding'}),g,1);mesh(tri(9,24,3.2,2.2),std('#8a7a72',{name:'siding'}),g,1);mesh(gab(9,24,3.2,2.2,.5),std('#6b5a58',{side:2,roughness:.95,name:'shingle'}),g,1);block(976,-2391,.04,5,12.5)}
 {const L=[];for(const n of CITY){const P=SM[n];let d=20,s=1;for(let i=1;i<P.length;i++){d+=Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]);if(d<62||across(n,3)(P[i]))continue;d=0;s=-s;const a=P[i-1],b=P[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]),o=(LINES[n][0]+1.3)*s,x=b[0]-(b[1]-a[1])/l*o,z=b[1]+(b[0]-a[0])/l*o;if(x<1180&&!solid(x,z)){L.push([x,MY,z]);trunk(x,z,.05)}}}inst(mergeGeometries([new T.CylinderGeometry(.07,.12,4.2,8).translate(0,2.1,0),new T.CylinderGeometry(.2,.1,.2,8).translate(0,4.25,0)]),std('#2a2d31',{roughness:.7}),L);inst(mergeGeometries([new T.CylinderGeometry(.24,.17,.5,8).translate(0,4.6,0),new T.ConeGeometry(.24,.3,8).translate(0,5,0)]),std('#e9e6da',{roughness:.5}),L)}
 {const C=['#e9e9e6','#1f2327','#8d9398','#7f1d22','#22406b','#c9c4b6','#4a5a45'],L=PARKED.map(([x,z,a])=>[x,MY+.07,z,a,1,0,0,C[R()*7|0]]);for(const h of place0)if(h.d<60&&h.n!=='ave48'&&R()<.5){const a=(h.t===4?(R()<.5?-4.4:4.4):GAR[h.t][0])*h.s,q=8*h.s,s=Math.sin(h.ry),c=Math.cos(h.ry);const o=[h.x+a*c+q*s,MY+.09,h.z-a*s+q*c,h.ry+(R()<.7?0:Math.PI),1,0,0,C[R()*7|0]];if(h.z<-1690&&!own(h))L.push(o)}for(let i=0;i<26;i++)if(R()<.7)L.push([1050.4,MY+.05,-2430+i*8.6,Math.PI/2,1,0,0,C[R()*7|0]]);cars(L,G)}
 // street names and stop signs come from signs.js
 {const x=1125,z=-2131,g=grp(x,MY,z,Math.PI);mesh(mergeGeometries([B(-1.5,0,0,.16,1.9,.16),B(1.5,0,0,.16,1.9,.16)]),std('#7d7264'),g,1);const c=K.cv(512,150,(k,w,h)=>{k.fillStyle='#3f2c20';k.fillRect(0,0,w,h);k.fillStyle='#eee7d8';k.font='700 44px Arial';k.textAlign='center';k.textBaseline='middle';k.fillText('SOUTH MEADOWS',w/2,48);k.fillText('PARK',w/2,104)});for(const s of[0,Math.PI]){const o=mesh(new T.PlaneGeometry(3.1,.95),std('#fff',{map:c,roughness:.9}),g,1);o.rotation.y=s;o.position.set(0,1.35,s?-.1:.1)}}
}
