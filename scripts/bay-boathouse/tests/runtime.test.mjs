// Integration smoke test against the actual Three.js room/model/panel modules.
// Tests data, input handlers, load/placement and animation. Does not render WebGL.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';
const root=process.cwd(),deps=process.env.BAY_NODE_MODULES||path.join(root,'.agent/bay-tools/node_modules');
const require=createRequire(pathToFileURL(path.join(deps,'test.js')));
const esbuild=require('esbuild');
const dir=path.join(root,'billionaire-list/bay2/real/boathouse');
const server=createServer(async(req,res)=>{try{const name=path.basename(new URL(req.url,'http://localhost').pathname);assert.match(name,/^[a-z-]+\.glb$/);const bytes=await readFile(path.join(dir,name));res.writeHead(200,{'Content-Type':'model/gltf-binary','Content-Length':bytes.length});res.end(bytes)}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let reduced=false;
class Element{
 constructor(tag){this.tag=tag;this.children=[];this.hidden=false;this.disabled=false;this.width=1;this.height=1;this.textContent=''}
 append(...a){this.children.push(...a)} replaceChildren(...a){this.children=a}
 setAttribute(){} getContext(){return new Proxy({measureText:()=>({width:1})},{get:(t,k)=>t[k]??(()=>{}),set:(t,k,v)=>(t[k]=v,true)})}
}
globalThis.document={body:new Element('body'),head:new Element('head'),createElement:t=>new Element(t)};
globalThis.window={matchMedia:()=>({matches:reduced})};globalThis.self=globalThis;
globalThis.location=new URL('http://127.0.0.1:'+server.address().port+'/billionaire-list/bay2/');
globalThis.ProgressEvent=class{constructor(t,o){Object.assign(this,o);this.type=t}};
globalThis.createImageBitmap=async blob=>{const b=Buffer.from(await blob.arrayBuffer());assert(b.length>10);if(b.subarray(1,4).toString()==='PNG')return {width:b.readUInt32BE(16),height:b.readUInt32BE(20),close(){}};assert.equal(b.readUInt16BE(0),0xffd8);for(let p=2;p+9<b.length;){const tag=b[p+1],n=b.readUInt16BE(p+2);if([0xc0,0xc1,0xc2].includes(tag))return {width:b.readUInt16BE(p+7),height:b.readUInt16BE(p+5),close(){}};p+=2+n}throw Error('JPEG')};
try{
 const result=await esbuild.build({stdin:{contents:"export {buildGamingRoom,buildBartender} from './scripts/bay-boathouse/room.js'; export {makeGamingPanel} from './scripts/bay-boathouse/panel.js'; export * as T from 'three';",resolveDir:root,sourcefile:'runtime-smoke.js'},bundle:true,format:'esm',platform:'node',write:false,nodePaths:[deps],logLevel:'silent'});
 const {buildGamingRoom,buildBartender,makeGamingPanel,T}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'));
 const G=new T.Group(),hall=new T.Group(),r={seats:[]},blocks=[],staff=buildBartender({r:{W:36},G:hall});
 const room=buildGamingRoom({r,G,seat:(u,v,tu,tv,h,kind)=>r.seats.push({u,v,tu,tv,h,kind}),block:(...b)=>blocks.push(b)});
 const slot=r.seats.findIndex(s=>s.game?.kind==='slots');assert.equal(r.seats.filter(s=>s.game).length,8);assert.equal(blocks.length,10);assert.equal(room.ready,false);
 await room.load();await staff.load();
 assert.equal(room.ready,true);
 const bartender=hall.getObjectByName('Boathouse bartender');assert(bartender,'bartender loaded independently');
 assert(bartender.position.x<-10&&bartender.position.z===-6);
 const arm=bartender.getObjectByName('UpperArm_R'),old=arm.quaternion.clone();staff.tick(.7);assert(old.angleTo(arm.quaternion)>.01);
 reduced=true;const still=arm.quaternion.clone();staff.tick(1);assert(still.equals(arm.quaternion));
 const panel=makeGamingPanel(),ui=document.body.children.at(-1);
 const all=e=>[e,...e.children.flatMap(all)];const click=label=>{const b=all(ui).find(c=>c.tag==='button'&&c.textContent===label);assert(b,label);if(!b.disabled)b.onclick()};
 // No card pictures here, so the hand is played without them; cards.test.mjs covers the cards themselves
 panel.open(room,r.seats[0].game);assert(!ui.hidden);click('Deal');assert(all(ui).some(c=>c.textContent==='Hit'||c.textContent==='Deal'));if(all(ui).some(c=>c.textContent==='Stand'))click('Stand');assert(all(ui).some(c=>c.textContent==='Deal'));panel.close();assert(ui.hidden);
 panel.open(room,r.seats[slot].game);click('Spin');assert(ui.children.some(c=>c.className==='said'&&/match|win/i.test(c.textContent)));reduced=false;click('Spin');assert(ui.children.some(c=>c.textContent==='Spinning…'));for(let i=0;i<20;i++)room.tick(.1);assert(ui.children.some(c=>c.className==='said'&&/match|win/i.test(c.textContent)));panel.close();assert(ui.hidden);
 assert.equal(hall.children.filter(o=>o.name==='Boathouse bartender').length,1);
 console.log('Actual gaming room + bartender: 5 models loaded, eight game seats, ten obstacles; blackjack and slots UI actions passed; animation stopped for Reduce Motion.');
}finally{server.close()}
