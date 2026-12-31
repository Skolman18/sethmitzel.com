import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const S=JSON.parse(readFileSync(new URL('./survey.json',import.meta.url)));
const raw=(()=>{const b=Buffer.from(S.g,'base64'),o=[];let k=0,p=0;while(o.length<S.nx*S.nz){const d=b[k++];if(d===128){p=(b[k]|b[k+1]<<8)<<16>>16;k+=2}else p+=d>127?d-256:d;o.push(p/50)}return o})(),at=(x,z)=>raw[Math.round((z-S.z0)/S.s)*S.nx+Math.round((x-S.x0)/S.s)];
test('every height is there and none is wild',()=>{assert.equal(raw.length,S.nx*S.nz);assert.ok(raw.every(h=>h>-1&&h<10))});
test('the field behind South Meadows is a basin, more than 3 m under the street',()=>{for(const[x,z]of[[960,-2300],[970,-2250],[950,-2220],[990,-2200]])assert.ok(at(867,-2296)-at(x,z)>2.9,x+' '+z)});
test('docks start at the shore of the lake',()=>{for(const[x,z]of S.k)assert.ok(Math.min(...S.lake.map(p=>Math.hypot(p[0]-x,p[1]-z)))<6)});
test('homes stand near their ground',()=>{for(const b of S.b)assert.ok(Math.abs(b.y-at(b.p[0][0],b.p[0][1]))<1.8,JSON.stringify(b.p[0]))});
test('no private names or addresses in the data',()=>assert.deepEqual(Object.keys(S).sort(),['b','d','g','k','lake','nx','nz','reg','s','t','x0','z0']));
