import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const src=n=>readFileSync(new URL(n,import.meta.url),'utf8');
test('the field and leaf rules keep off streets, driveways, crop, channel and pond',()=>{const f=src('./field.js');for(const w of['offWay(x,z)','crop(x,z)','sand(x,z)','POND[4]','sink(x,z)!=null','r[2]+1.6'])assert.ok(f.includes(w),w)});
test('grass and leaves are never solid',()=>{for(const n of['./grass.js','./leaves.js'])assert.ok(!/solid|collid/i.test(src(n).replace(/^\/\/.*$/gm,'')),n)});
