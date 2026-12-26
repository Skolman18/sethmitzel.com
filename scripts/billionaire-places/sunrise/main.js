import {start} from '../viewer.js';
import {build,LAT,LON,H,W,C,ground} from './scene.js';
const g=(p,h)=>[p[0],H(p[0],p[1])+h,p[1]],w=(u,v,h)=>g(W(u,v),h);
start({HEIGHT:530,LAT,LON,build,sunAt:[0,0,110],span:560,near:215,low:-25,
 views:{all:[-520,400,700,-20,0,75],park:[...w(-14,18,44),...w(6,-110,0)],courts:[...w(-16,-112,16),...w(-60,-144,0)],street:[...w(-190,73,5.2),...w(-90,70,2.6)],match:[-428,46,-60,-300,4,-130],duplex:[...w(62,-160,13),...w(20,-206,2.5)],joins:[-60,150,420,30,0,240],top:[0,1480,140,0,0,125]},
 tall:{all:[-330,560,1010,10,0,60]},
 tags:[['park','Central park',...g(C.pond,9)],['courts','Basketball',...g(C.hoops,9)],['courts','Tennis',...g(C.tennis,9)],['duplex','Duplexes',...w(20,-215,12)],['match','Sunrise Elementary (real)',-400,8,98]],
 shapes:T=>{const m=new T.Mesh(new T.BoxGeometry(715,60,1040));m.position.set(2,-5,121);m.field=(x,z)=>{const y=ground(x,z);return y==null?null:y-.75};return[m]},
 photo:[['far.jpg',-100.7650,46.8052857,-100.6630,46.8927143],['near.jpg',-100.7272,46.83591429,-100.7032,46.85648571]]});
