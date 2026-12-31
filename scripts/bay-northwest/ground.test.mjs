import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const S=JSON.parse(readFileSync(new URL('./survey.json',import.meta.url)));
const raw=(()=>{const b=Buffer.from(S.g,'base64'),o=[];let k=0,p=0;while(o.length<S.nx*S.nz){const d=b[k++];if(d===128){p=(b[k]|b[k+1]<<8)<<16>>16;k+=2}else p+=d>127?d-256:d;o.push(p/100)}return o})(),at=(x,z)=>raw[Math.round((z-S.z0)/3)*S.nx+Math.round((x-S.x0)/3)];
test('every height is there and none is wild',()=>{assert.equal(raw.length,S.nx*S.nz);assert.ok(Math.min(...raw.slice(0,60000))>-1&&raw.every(h=>h>-1&&h<9))});
test('48th has a ditch on its south side the whole way',()=>{for(let x=320;x<1080;x+=40)assert.ok(at(x,-866)-Math.min(at(x,-851),at(x,-848),at(x,-845))>1.2,'x '+x)});
test('homes stand near their ground and driveways are lines',()=>{for(const b of S.b)assert.ok(Math.abs(b.y-at(b.p[0][0],b.p[0][1]))<1.6,JSON.stringify(b.p[0]));for(const[k,w,P]of S.d)assert.ok(['tar','pad','rock'].includes(k)&&w>3&&w<8&&P.length>1)});
test('no private names or addresses in the data',()=>assert.deepEqual(Object.keys(S).sort(),['b','d','g','nx','nz','pond','reg','s','t','x0','z0']));
