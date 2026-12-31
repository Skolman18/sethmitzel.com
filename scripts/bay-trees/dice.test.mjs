import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {oldDraws} from './dice.mjs';
// the way the old trees were built, with the shapes left out: only what it drew
const old=(k,small)=>{let n=0;const R=()=>(n++,.5),rr=()=>R();const grow=lv=>{if(lv<=2)for(let i=0;i<(lv>1?12:lv?10:15)*(small?.3:1);i++){rr();R();R();rr();rr();rr()}if(!lv)return;const c=lv>2?2+k%2:3;for(let i=0;i<c;i++){R();rr();if(lv<=2)rr();rr();rr();grow(lv-1)}};grow(3);return n};
test('trees placed after the old ones keep their places',()=>{for(const k of[0,1,2])for(const small of[false,true])assert.equal(oldDraws(k,small),old(k,small))});
test('every cottonwood picture the page asks for is there, and no reference photo is',()=>{const d=new URL('../../billionaire-list/bay2/real/tex/',import.meta.url);for(const f of['cotbark_c','cotbark_n','cotbark_h','cotfloor_c','cotfloor_n','leaf2_c'])assert.ok(existsSync(new URL(f+'.webp',d)),f);const g=readFileSync(new URL('./cotton.py',import.meta.url),'utf8');assert.ok(!/references|01-roots|02-crown|03-under/.test(g))});
