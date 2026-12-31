import test from 'node:test';import assert from 'node:assert/strict';import {POSTS,makePosts} from './posts.js';
const I=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],g=(x,y,z)=>({matrixWorld:{elements:[...I.slice(0,12),x,y,z,1]},updateMatrixWorld(){}});
test('he is put at the edge of a trunk or a person, and nowhere else',()=>{let away=false;const at=makePosts(g(0,-2,0));POSTS.push({par:g(100,-2,0),x:5,y:5,z:3,r:.5,h:9},{par:g(0,-2,0),x:0,y:5,z:0,r:.2,h:1.7,off:()=>away});
 const q=at(105.3,3,5);assert.ok(Math.abs(q[0]-105.7)<1e-9&&q[1]===3);assert.equal(at(106,3,5),null);assert.ok(at(0,0,5));assert.equal(at(0,0,6.6),null,'over their head');away=true;assert.equal(at(0,0,5),null,'gone')});
