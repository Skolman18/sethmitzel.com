import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {BRICK,WALK} from './brick.js';import {wornCurb} from './curb.js';
const src=n=>readFileSync(new URL('../billionaire-places/bay2/'+n,import.meta.url),'utf8');
test('trees cut into batches remember that they cast a shadow',()=>{const s=src('split.js');assert.ok(s.includes('m.userData.c=U.c'));assert.ok(s.includes('c:U.c??o.castShadow'))});
test('the brick walk stays in front of the fish house',()=>{assert.ok(WALK[0]>957&&WALK[1]<1001&&WALK[2]>=-686.1&&WALK[3]<-680);const n=k=>BRICK.split(k).length;assert.equal(n('{'),n('}'));assert.equal(n('('),n(')'))});
test('the curb program finds the places it writes to',()=>{const s={vertexShader:'#include <common>\n#include <uv_vertex>',fragmentShader:'#include <common>\n#include <color_fragment>'};wornCurb(s);assert.ok(s.vertexShader.includes('vCb=uv')&&s.fragmentShader.includes('chip'))});
