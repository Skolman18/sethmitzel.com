import {start} from '../viewer.js';
import {build,LAT,LON,H,W,C,ground} from './scene.js';
const g=(p,h)=>[p[0],H(p[0],p[1])+h,p[1]],w=(u,v,h)=>g(W(u,v),h);
start({HEIGHT:530,LAT,LON,build,sunAt:[0,0,-40],span:410,near:215,low:-25,
 views:{all:[-300,265,470,-5,0,-50],park:[...w(-10,14,46),...w(36,-112,0)],courts:[...w(-10,-122,16),...w(-50,-153,0)],street:[...w(-150,51,4.6),...w(-60,48,2.6)],duplex:[...w(100,-163,13),...w(66,-206,2.5)],school:[...w(150,-80,70),...w(-230,60,0)],top:[0,1010,10,0,0,-30]},
 tall:{all:[-190,420,640,10,0,-20]},
 tags:[['park','Central park',...g(C.pond,9)],['courts','Basketball',...g(C.hoops,9)],['courts','Tennis',...g(C.tennis,9)],['duplex','Duplexes',...w(90,-215,11)],['school','Sunrise Elementary (real)',-400,8,98]],
 shapes:T=>{const m=new T.Mesh(new T.BoxGeometry(715,60,722));m.position.set(2,-5,-36);m.field=(x,z)=>{const y=ground(x,z);return y==null?null:y-.75};return[m]},
 photo:[['far.jpg',-100.7650,46.8052857,-100.6630,46.8927143],['near.jpg',-100.7272,46.83591429,-100.7032,46.85648571]]});
