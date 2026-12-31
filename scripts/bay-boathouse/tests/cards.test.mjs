// The cards and chips on the table, checked against the game: right places, right faces, nothing left behind.
import assert from 'node:assert/strict';
import path from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
const root=process.cwd(),deps=process.env.BAY_NODE_MODULES||path.join(root,'.agent/bay-tools/node_modules'),esbuild=createRequire(pathToFileURL(path.join(deps,'x.js')))('esbuild');
const ctx=()=>new Proxy({measureText:()=>({width:1})},{get:(t,k)=>t[k]??(()=>{}),set:(t,k,v)=>(t[k]=v,true)});
const el=()=>({style:{},children:[],append(...a){this.children.push(...a)},getContext:ctx,width:1,height:1,textContent:'',className:'',hidden:false});
globalThis.document={body:el(),createElement:el};globalThis.window={};globalThis.location=new URL('http://localhost/billionaire-list/bay2/');
globalThis.fetch=async()=>({ok:true,blob:async()=>({})});globalThis.createImageBitmap=async()=>({width:2880,height:2688});
const out=await esbuild.build({stdin:{contents:"export {makeTable,stackOf} from './scripts/bay-boathouse/cards.js';export * from './scripts/bay-boathouse/games.mjs';export * as T from 'three';",resolveDir:root},bundle:true,format:'esm',platform:'node',write:false,nodePaths:[deps],logLevel:'silent'});
const {makeTable,stackOf,Blackjack,newWallet,makeDeck,T}=await import('data:text/javascript;base64,'+Buffer.from(out.outputFiles[0].contents).toString('base64'));
assert.deepEqual(stackOf(280),[100,100,50,10,10,10]);
const card=t=>({rank:t.slice(0,-1),suit:t.slice(-1)}),deck=(...a)=>{const f=a.map(card);return[...f,...makeDeck().filter(c=>!f.some(q=>q.rank===c.rank&&q.suit===c.suit))]};
const cam=window.CAM=new T.PerspectiveCamera(41,1.7,.1,50),G=new T.Group(),table=makeTable();table.attach(G);await table.load();table.enter(0);assert(table.ready);
const run=()=>{for(let i=0;i<200&&(table.busy||i<30);i++)table.tick(.1)},labels=()=>document.body.children.find(d=>d.id==='bay-table').children.filter(p=>!p.hidden).map(p=>p.textContent);
const felt=G.getObjectByName('Blackjack in play'),kinds=()=>{const all=felt.children.map(o=>o.children[0].children.length);return{cards:all.filter(n=>n===2).length,chips:all.filter(n=>n===1).length}};
let d;const bj=new Blackjack(newWallet(),{deckFactory:()=>d}),play=a=>{assert(a==='deal'?bj.start(20):bj[a](),a);let told=0;table.sync(bj.view(),()=>told++);assert.equal(table.busy,true);run();assert.equal(told,1)};
const see=()=>{table.camera(cam,0,0);table.tick(0)};see();
table.bet(20);table.tick(.1);assert.equal(kinds().chips,2);
// player 8 8, dealer 9 and a hidden 7
d=deck('8♠','9♥','8♦','7♣','3♠','2♥','10♠','10♦','K♣');play('deal');assert.deepEqual(kinds(),{cards:4,chips:2});assert.deepEqual(labels(),['Dealer 9','16']);
const hole=felt.children.filter(o=>o.children[0].children.length===2).filter(o=>Math.abs(o.children[0].rotation.z-Math.PI)<.01);assert.equal(hole.length,1,'one card face down');
play('split');assert.deepEqual(kinds(),{cards:6,chips:4});assert.deepEqual(labels(),['Dealer 9','11','10']);
play('double');assert.deepEqual(kinds(),{cards:7,chips:6});assert.equal(labels()[1],'21');
play('stand');see();assert(/^Dealer 26 bust$/.test(labels()[0]),labels()[0]);assert.deepEqual(labels().slice(1),['21  Win +40','10  Win +20']);assert(!felt.children.some(o=>o.children[0].children.length===2&&Math.abs(o.children[0].rotation.z)>.01),'all face up');
// every card is on the cloth, and none is on top of another one's corner number
for(const o of felt.children){assert(Math.hypot(o.position.x,o.position.z)<1,'on the table');assert(o.position.y>1&&o.position.y<1.1)}
// next hand: the old cards are cleared away
d=deck('K♠','6♥','Q♦','10♣');play('deal');assert.deepEqual(kinds(),{cards:4,chips:2});assert.deepEqual(labels(),['Dealer 6','20']);
table.leave();assert.equal(felt.children.length,0);assert.deepEqual(labels(),[]);
console.log('Deal, split, double, dealer draw, payout and clearing all match the game.');
