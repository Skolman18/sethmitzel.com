import {start} from '../viewer.js';
import {build,LAT,LON,UP,LO,at,LAND,Y,A} from './scene.js';
const u=(x,y,z)=>{const p=at(UP,x,z);return[p[0],y,p[1]]},l=(x,y,z)=>{const p=at(LO,x,z);return[p[0],y,p[1]]},a=(x,y,z)=>{const p=A(x,z);return[p[0],y,p[1]]};
start({HEIGHT:473.15,LAT,LON,build,sunAt:[-40,0,-20],span:330,near:190,low:2.2,
 views:{all:[-225,225,365,-32,0,8],building:[...u(-58,17,6),...u(10,5,-32)],board:[...u(2.6,6.6,-86),...u(6,2.6,-170)],docks:[...u(-34,24,-346),...u(-12,0,-190)],lower:[...l(74,40,190),...l(16,0,62)],dredge:[...a(-345,20,1130),...a(-55,3,1165)],river:[-470,95,430,-150,0,140],top:[-30,760,10,-30,0,0]},
 tall:{all:[-70,330,400,0,0,-60]},
 tags:[['building','Marina building',...u(12,16,-30)],['board','Boardwalk',...u(5,7,-200)],['docks','New docks',...u(-22,6,-130)],['lower','Lower docks',...l(20,6,80)],['dredge','Dredge',...a(-60,13,1160)]],
 shapes:T=>{const q=(s,x0,x1,z0,z1,y)=>{const g=new T.PlaneGeometry(x1-x0,z1-z0);g.rotateX(-Math.PI/2);g.translate((x0+x1)/2,y,(z0+z1)/2);const m=new T.Mesh(g);m.position.set(s.px,0,s.pz);m.rotation.y=s.rot;return m};return[q(UP,LAND.x0,LAND.x1,LAND.z0,LAND.z1,Y-.4),q(UP,-42,1.7,-333,5,-.45),q(UP,1.6,21,-5.2,3,Y-.4),q(LO,-2,54,-9,178,-.45)]},
 photo:[['far.jpg',-100.867,46.7597857,-100.765,46.8472143],['near.jpg',-100.8290,46.77342857,-100.8110,46.79028571]]});
