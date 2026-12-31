import test from 'node:test';import assert from 'node:assert/strict';import {bakeNight,blocked} from './night.js';
const box={x0:929,y0:5.5,z0:-772,NX:100,NY:12,NZ:128,sy:.8,max:1.6},n=box.NX*box.NY*box.NZ*4,A=new Uint8Array(n).fill(120),B=new Uint8Array(n).fill(128);
const at=(a,x,y,z)=>{const o=((Math.round((y-5.5)/.8)*128+Math.floor(z+772))*100+Math.floor(x-929))*4;return a[o]+a[o+1]+a[o+2]};
test('the fish house blocks a lamp on its far side',()=>{assert.ok(blocked(979,6,-712,979,9,-675));assert.ok(!blocked(979,6,-680,979,9,-675));assert.ok(!blocked(940,6,-712,940,9,-675))});
test('a lamp lights the paving under it, not behind the building',()=>{const o={A,B,box,bounce:[.24,.23,.33],glow:[-.98,-.09,.13]},[l]=bakeNight({...o,lamps:[[979,9.5,-674]]}),[d]=bakeNight({...o,lamps:[]});assert.ok(at(l,979,5.5,-676)>at(d,979,5.5,-676)+40);assert.equal(at(l,979,5.5,-712),at(d,979,5.5,-712));assert.ok(at(d,979,5.5,-684)>at(d,979,5.5,-740)+20,'the windows light the walk')});
