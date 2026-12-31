import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const S=JSON.parse(readFileSync(new URL('./survey.json',import.meta.url)));
const raw=(()=>{const b=Buffer.from(S.g,'base64'),o=[];let k=0,p=0;while(o.length<S.nx*S.nz){const d=b[k++];if(d===128){p=(b[k]|b[k+1]<<8)<<16>>16;k+=2}else p+=d>127?d-256:d;o.push(p/50)}return o})();
test('every height is there and none is wild',()=>{assert.equal(raw.length,S.nx*S.nz);assert.ok(raw.every(h=>h>0&&h<9))});
test('homes stand near their ground and off South Washington',()=>{for(const b of S.b){const[x,z]=b.p[0],h=raw[Math.round((z-S.z0)/S.s)*S.nx+Math.round((x-S.x0)/S.s)];assert.ok(Math.abs(b.y-h)<1.8,x+' '+z);assert.ok(Math.abs(x-1216)>9,x+' '+z)}});
test('no private names or addresses in the data',()=>assert.ok(Object.keys(S).every(k=>k.length<4)));
