// Geometry and texture-container parsing in Node, not a browser rendering test.
// Image decoding is replaced by PNG-header validation because Node has no ImageBitmap API.
import {batch} from '../batch.mjs';
import fs from 'node:fs';import assert from 'node:assert/strict';import {pathToFileURL} from 'node:url';import path from 'node:path';
const deps=process.env.BAY_NODE_MODULES||path.resolve('node_modules');
globalThis.self=globalThis;
globalThis.createImageBitmap=async blob=>{const b=Buffer.from(await blob.arrayBuffer());if(b.subarray(1,4).toString()==='PNG')return {width:b.readUInt32BE(16),height:b.readUInt32BE(20),close(){}};assert.equal(b.readUInt16BE(0),0xffd8);for(let p=2;p+9<b.length;){assert.equal(b[p],255);const tag=b[p+1],n=b.readUInt16BE(p+2);if([0xc0,0xc1,0xc2].includes(tag))return {width:b.readUInt16BE(p+7),height:b.readUInt16BE(p+5),close(){}};p+=2+n}throw Error('JPEG dimensions unavailable')};
const {GLTFLoader}=await import(pathToFileURL(path.join(deps,'three/examples/jsm/loaders/GLTFLoader.js')));
const T=await import(pathToFileURL(path.join(deps,'three/build/three.module.js'))); const {Box3,Vector3}=T;
const {mergeGeometries}=await import(pathToFileURL(path.join(deps,'three/examples/jsm/utils/BufferGeometryUtils.js')));
for(const file of ['blackjack-table','slot-cabinet','gaming-stool','blackjack-dealer','bartender']){
 const b=fs.readFileSync(new URL('../../../billionaire-list/bay2/real/boathouse/'+file+'.glb',import.meta.url));
 const gltf=await new Promise((resolve,reject)=>new GLTFLoader().parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'',resolve,reject));
 let n=0;gltf.scene.traverse(x=>{if(x.isMesh)n++});let sz=new Box3().setFromObject(gltf.scene).getSize(new Vector3());assert.ok(n>0&&sz.y>0);
 if(file==='blackjack-dealer'||file==='bartender'){assert.equal(gltf.animations.length,file==='bartender'?6:3);const mixer=new T.AnimationMixer(gltf.scene);for(const c of gltf.animations){assert(c.duration>1&&c.tracks.length);mixer.clipAction(c).play()}const arm=gltf.scene.getObjectByName('UpperArm_R'),q=arm.quaternion.clone();mixer.update(.6);assert(arm.quaternion.angleTo(q)>(file==='bartender'?.01:.1));console.log(file+': animation clips play and change arm pose');continue}
 const grouped=batch(gltf.scene,T,mergeGeometries);let m=0;grouped.traverse(o=>{if(o.isMesh)m++});let after=new Box3().setFromObject(grouped).getSize(new Vector3());assert.ok(after.distanceTo(sz)<.0001);assert.ok(m<=n);console.log(file+': loaded '+n+' meshes, batched to '+m+'; bounding dimensions '+sz.toArray().map(x=>x.toFixed(2)).join(' × ')+' m (X/Y/Z).');
}
