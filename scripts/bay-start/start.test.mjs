import test from 'node:test';import assert from 'node:assert/strict';import {existsSync,readFileSync} from 'node:fs';
import {DATA,DEEP,PICS} from './files.js';import {nearby} from './near.mjs';
const at=f=>new URL('../../billionaire-list/bay2/real/'+f.split('?')[0],import.meta.url),src=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
test('every file that is asked for early is there, once',()=>{const L=[...DATA,...PICS,...DEEP];assert.equal(new Set(L).size,L.length);for(const f of L)assert.ok(existsSync(at(f)),f)});
test('the addresses are the ones the parts use',()=>{const p=src('billionaire-places/bay2/look/people.js'),m=src('billionaire-places/bay2/look/models.js'),c=src('bay-vehicles/pilot.js');
 const v=p.match(/const V='(\?v=\d+)'/)[1];for(const f of[...DATA,...PICS].filter(f=>/^people\//.test(f)&&!/moves/.test(f)))assert.ok(f.endsWith(v),f);
 assert.ok(p.includes(DATA.find(f=>/moves/.test(f))));assert.ok(m.includes(DATA.find(f=>/^models/.test(f))));assert.ok(c.includes(DATA.find(f=>/pilot05/.test(f))))});
test('looking nearby finds the same as asking everyone',()=>{let s=7;const R=()=>(s=s*16807%2147483647)/2147483647,L=[...Array(300)].map(()=>[R()*900-450,R()*900-450]),f=nearby(L,a=>a,60);
 for(let i=0;i<400;i++){const x=R()*1000-500,z=R()*1000-500,t=a=>Math.hypot(a[0]-x,a[1]-z)<60;assert.equal(f(x,z,t),L.some(t))}});
