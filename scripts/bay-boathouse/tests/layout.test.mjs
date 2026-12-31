import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DEN,DOOR,VIEW,TABLE,DEALER,SEATS,BLOCKS,CABINETS,LOUNGE} from '../layout.mjs';
const inside=(a,c,m=.55)=>Math.abs(a)<DEN.W/2-m&&Math.abs(c)<DEN.hd-m;
test('every game, seat and chair is inside the gambling room',()=>{
 for(const q of[...SEATS,DEALER,TABLE,...LOUNGE])assert(inside(q.a,q.c));
 for(const q of CABINETS)assert(Math.abs(q.a)<DEN.W/2-.6&&q.c-.45>-DEN.hd);
 assert.equal(SEATS.filter(s=>s.kind==='blackjack').length,3);assert.equal(SEATS.filter(s=>s.kind==='slots').length,CABINETS.length);
});
test('the room starts where the Boathouse ends, and the two doorways line up',()=>{
 assert.equal(DEN.u-DEN.W/2,18);assert(Math.abs(DOOR.v-(DEN.v+DOOR.c))<1e-9);assert(DEN.v+DEN.hd<=0,'clear of the outside stair');
 assert(DEN.u+VIEW.a0>21.55,'window clear of the outside stair');assert(VIEW.a1<DEN.W/2);
});
test('no seat is inside an obstacle and machines have elbow room',()=>{
 for(const s of SEATS)for(const[a,c,w,d]of BLOCKS)assert(!(Math.abs(s.a-a)<w/2+.22&&Math.abs(s.c-c)<d/2+.22),'seat inside obstacle');
 for(let i=1;i<CABINETS.length;i++)assert(CABINETS[i].a-CABINETS[i-1].a>1.4);
});
test('you can walk from the doorway to every seat',()=>{
 const solid=(a,c)=>!(inside(a,c)||a<-DEN.W/2+.56&&Math.abs(c-DOOR.c)<DOOR.half-.25)||BLOCKS.some(([x,z,w,d])=>Math.abs(a-x)<w/2+.22&&Math.abs(c-z)<d/2+.22);
 const seen=new Set(),q=[[-70,Math.round(DOOR.c*10)]];while(q.length){const[a,c]=q.pop(),k=a+','+c;if(seen.has(k)||a<-70||solid(a/10,c/10))continue;seen.add(k);q.push([a+1,c],[a-1,c],[a,c+1],[a,c-1])}
 for(const s of SEATS)assert([...seen].some(k=>{const[a,c]=k.split(',');return Math.hypot(a/10-s.a,c/10-s.c)<.6}),s.kind+' '+s.index);
});
