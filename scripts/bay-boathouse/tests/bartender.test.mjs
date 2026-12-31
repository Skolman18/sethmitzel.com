// The bartender's file: sound shapes on the shared bones, and light enough for the game.
import assert from 'node:assert/strict';import fs from 'node:fs';import test from 'node:test';
const read=n=>{const b=fs.readFileSync(new URL('../../../billionaire-list/bay2/real/people/'+n+'.bin',import.meta.url)),k=b.readUInt32LE(0);return{h:JSON.parse(b.subarray(4,4+k)),d:b.subarray(4+k)}};
test('bartender body',()=>{const{h,d}=read('bartender'),P=read('people').h;assert.equal(h.J.length,P.bones.length);for(const c of['till','idle1','idle2','talk0','talk1'])assert(P.clips.some(q=>q[0]===c),c);
 assert(h.L[0][1]/3<80000);assert(h.L[2][1]<h.L[1][1]&&h.L[1][1]<h.L[0][1]);
 for(const[v,i,,,,bones,weights,index]of h.L){assert(v<65536);let top=0;for(let k=0;k<i;k++)top=Math.max(top,d.readUInt16LE(index+k*2));assert(top<v);for(let k=0;k<v;k++){let s=0;for(let q=0;q<4;q++){assert(d[bones+k*4+q]<h.J.length);s+=d[weights+k*4+q]}assert(Math.abs(s-255)<=4,'weights '+s)}}});
