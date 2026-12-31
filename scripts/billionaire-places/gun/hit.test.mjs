import {test} from 'node:test';
import assert from 'node:assert/strict';
import {bodyEntry,withinMap} from './hit.mjs';
test('map stores x limits together before z limits',()=>{
 const map=[-1500,2840,-3210,800];
 assert(withinMap(map,1010,-681));assert(withinMap(map,1118,-750));
 assert(!withinMap(map,-1501,-681));assert(!withinMap(map,0,801));
});
test('near side of body must precede opaque cover',()=>{
 const fire=(far,y=1.18,x=0)=>bodyEntry({x,y,z:0},{x:0,y:0,z:1},far,0,0,5);
 assert.equal(fire(4.65),null);assert(Math.abs(fire(4.8)-4.71)<.001);
 assert.equal(fire(8,1.65,.25),null);assert(fire(8,1.65)>4);assert(fire(8,.45)>4);
 assert.equal(fire(8,2),null);assert.equal(fire(8,1.2,.43),null);
});
test('moving silhouettes, raised ground and steep views',()=>{
 const o={x:.31,y:6.33,z:0},d={x:0,y:0,z:1};
 assert.equal(bodyEntry(o,d,10,0,5.15,4),null);
 assert(bodyEntry(o,d,10,0,5.15,4,1,true)>3);
 assert(bodyEntry({x:0,y:5,z:0},{x:0,y:-1,z:0},10,0,0,0)>3);
});
