import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const S=JSON.parse(fs.readFileSync(new URL('./survey.json',import.meta.url)));
// each height is its step from the one before in centimetres, -128 says a full number follows
const g=(()=>{const b=Buffer.from(S.g,'base64'),o=[];let i=0,p=0;while(i<b.length){const d=b.readInt8(i++);if(d===-128){p=b.readInt16LE(i);i+=2}else p+=d;o.push(p)}return o})(),h=(x,z)=>g[Math.round((z-S.z0)/S.s)*S.nx+Math.round((x-S.x0)/S.s)]/100;
test('the ground covers the whole area, one height every 3 m, with no gaps or spikes',()=>{assert.equal(g.length,S.nx*S.nz);for(const[x,z]of S.reg)assert.ok(x>=S.x0-16&&z>=S.z0&&x<=S.x0+(S.nx-1)*S.s&&z<=S.z0+(S.nz-1)*S.s+12,`${x},${z}`);
 for(let j=0;j<S.nz;j++)for(let i=1;i<S.nx;i++){const a=g[j*S.nx+i]/100,b=g[j*S.nx+i-1]/100;assert.ok(a>0&&a<9&&Math.abs(a-b)<2.6,`${i},${j}`)}});
test('ground heights agree with the USGS point service, which was not used to make them',()=>{
 // x, z, height above the bay's datum here (NAVD88 less 494.52), read from epqs.nationalmap.gov on 2026-12-31
 const C=JSON.parse(fs.readFileSync(new URL('./check.json',import.meta.url))).points,d=C.map(([x,z,y])=>Math.abs(h(x,z)-y)).sort((a,b)=>a-b);assert.ok(C.length>=40);assert.ok(d[d.length>>1]<.12,'typical '+d[d.length>>1]);assert.ok(d.at(-1)<.7,'worst '+d.at(-1))});
test('no driveway or lane runs through a building, and every home stands on the ground',()=>{for(const b of S.b)for(const p of b.p){assert.ok(b.y-h(p[0],p[1])<2.6&&h(p[0],p[1])-b.y<.9,`${p[0]},${p[1]}`);assert.ok(p[2]>=2.5&&p[3]>=2.5&&p[7]>=2)}
 for(const[k,w,P]of S.d)for(let i=1;i<P.length-1;i++)for(const b of S.b)for(const p of b.p){const r=p[4]*Math.PI/180,X=P[i][0]-p[0],Z=P[i][1]-p[1],u=Math.abs(X*Math.cos(r)+Z*Math.sin(r)),v=Math.abs(-X*Math.sin(r)+Z*Math.cos(r));assert.ok(u>p[2]/2||v>p[3]/2,`${k} at ${P[i]}`)}});
