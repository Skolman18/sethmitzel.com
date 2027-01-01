import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {nearby} from '../bay-start/near.mjs';
const s=readFileSync(new URL('./scatter.js',import.meta.url),'utf8'),body=s.slice(s.indexOf('export function places'),s.indexOf('export function buildLife')).replace('export ','');
const places=new Function('nearby',body+';return places')(nearby);
const home={x:0,z:20,f:[0,-1],front:6,back:-6,lo:-7,hi:7,all:[[[-7,14],[7,14],[7,26],[-7,26]]]},road=(x,z)=>Math.abs(z)-4,free=(x,z)=>!(Math.abs(x)<7.3&&z>13.7&&z<26.3)&&Math.abs(z)>4.3;
const run=()=>places({homes:[home,{...home,x:30,all:[home.all[0].map(([x,z])=>[x+30,z])]}],streets:[[[[-60,0],[90,0]],4]],road,free});
test('the same things stand in the same places every time',()=>assert.deepEqual(run(),run()));
test('nothing stands in the street or inside a home',()=>{const{O,bush}=run();for(const a of[...Object.values(O).flat(),...bush]){assert.ok(road(a[0],a[1])>.2,a.join());assert.ok(free(a[0],a[1]),a.join())}assert.ok(bush.length>3&&O.mail.length)});
test('mailboxes keep their distance',()=>{const{O}=run();for(const a of O.mail)for(const b of O.mail)assert.ok(a===b||Math.hypot(a[0]-b[0],a[1]-b[1])>8)});
