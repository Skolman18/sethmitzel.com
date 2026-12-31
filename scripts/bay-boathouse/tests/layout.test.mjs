import {test} from 'node:test';
import assert from 'node:assert/strict';
import {TABLE,DEALER,SEATS,BLOCKS,CABINETS} from '../layout.mjs';
test('four game player seats are inside the existing unused Boathouse area',()=>{
 assert.equal(SEATS.length,4);
 for(const q of [...SEATS,DEALER,TABLE,...CABINETS]){assert(q.u>13.2&&q.u<17.45);assert(Math.abs(q.v)<8.45)}
 for(const s of SEATS)for(const [u,v,w,d] of BLOCKS)assert(!(Math.abs(s.u-u)<w/2+.22&&Math.abs(s.v-v)<d/2+.22),'seat inside obstacle')
});
test('gaming furnishings do not enter existing dining tables or main gateway',()=>{
 for(const [u,v,w,d] of BLOCKS){assert(u-w/2-.22>13.2,'dining zone');assert(u+w/2+.22<17.85,'wall boundary');assert(Math.abs(v)+d/2+.22<8.45,'front/back walls')}
 for(let i=1;i<CABINETS.length;i++)assert(CABINETS[i].v-CABINETS[i-1].v>1.9)
});
