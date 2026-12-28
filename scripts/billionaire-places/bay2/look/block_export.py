"""Saves every triangle standing in the block, for block.py. python3 -m http.server 8765 from the site folder, then: python3 block_export.py <out.tri>"""
import asyncio,sys
from playwright.async_api import async_playwright
A=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']
async def page(b,w,h,**k):
    c=await b.new_context(reduced_motion='reduce',viewport={'width':w,'height':h},**k);pg=await c.new_page()
    pg.on('pageerror',lambda e:print('ERR',e))
    await pg.add_init_script("window.__raf=requestAnimationFrame.bind(window);window.requestAnimationFrame=f=>{window.__f=f;return 1}")
    await pg.route('**/*',lambda r:r.continue_() if 'localhost' in r.request.url or r.request.url.startswith(('blob','data')) else r.abort())
    await pg.goto('http://localhost:8765/billionaire-list/bay2/',wait_until='commit')
    await pg.wait_for_function('window.PROBE&&window.WLK',timeout=60000,polling=500);await pg.wait_for_timeout(2500)
    await pg.evaluate("window.run=(s,dt=1/60)=>{for(let i=0;i<s/dt;i++)WLK.step(dt)};WLK.quick=!window.SLOW;window.kd=(k,d)=>dispatchEvent(new KeyboardEvent(d?'keydown':'keyup',{key:k}))")
    return pg
import base64
JS=r'''async([X0,Z0,X1,Z1])=>{const R=WORLD.root,V=CAM.position.constructor,M=CAM.matrixWorld.constructor,out=[],a=new V,m=new M,q=new M,avg=new Map(),st={};R.updateMatrixWorld(true);const ry=R.position.y;
 const pix=t=>{if(!t||!t.image)return null;if(avg.has(t))return avg.get(t);let r=null;try{const S=Math.min(1024,t.image.width||1024),c=document.createElement('canvas');c.width=c.height=S;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(t.image,0,0,S,S);const d=x.getImageData(0,0,S,S).data;let v=[0,0,0],n=0;for(let k=0;k<d.length;k+=4*37){const w=d[k+3]/255;n+=w;for(let j=0;j<3;j++)v[j]+=w*Math.pow(d[k+j]/255,2.2)}r={d,S,v:v.map(e=>e/Math.max(n,.01)),fy:t.flipY}}catch(e){}avg.set(t,r);return r};
 const vis=o=>{for(;o&&o!==R;o=o.parent)if(!(o.userData.on??o.visible))return false;return true};
 R.traverse(o=>{if(!o.isMesh||!vis(o)||!CAM.layers.test(o.layers)||!o.geometry.attributes.position)return;const mt=[].concat(o.material)[0];if(!mt||mt.visible===false||mt.isShaderMaterial||/^(folk|person|water|deep)$/.test(mt.name)||o.userData.water||mt.isMeshBasicMaterial&&mt.transparent)return;const glass=mt.transparent&&mt.opacity<.75&&!mt.map||mt.transmission>0||/^glass/.test(mt.name);if(glass)return;
  const g=o.geometry,p=g.attributes.position,c=mt.vertexColors&&g.attributes.color,ix=g.index,n=ix?ix.count:p.count,uv=g.attributes.uv,T=pix(mt.map),leaf=mt.name==='leaf',cloth=/^(canvas|navy|green|subRed|subBlue|rust)$/.test(mt.name),big=o.isInstancedMesh?o.count:1,per=/ground/.test(mt.name)&&T&&uv,own=mt.userData.sk&&!leaf&&mt.name!=='bark',B0=T&&!own?T.v:[1,1,1],base=[mt.color.r,mt.color.g,mt.color.b].map((e,k)=>e*B0[k]);if(own&&base.every(e=>e>.98)&&T)T.v.forEach((e,k)=>base[k]=e);if(!g.boundingSphere)g.computeBoundingSphere();const s=g.boundingSphere;let kept=0;
  for(let b=0;b<big;b++){q.copy(o.matrixWorld);let I=[1,1,1];if(o.isInstancedMesh){const z=new M;o.getMatrixAt(b,z);if(!z.elements[5]&&!z.elements[0]&&!z.elements[1])continue;q.multiply(z);if(o.instanceColor&&!leaf){const e=o.instanceColor.array;I=[e[b*3],e[b*3+1],e[b*3+2]]}}a.copy(s.center).applyMatrix4(q);const e=q.elements,r=s.radius*Math.max(Math.hypot(e[0],e[1],e[2]),Math.hypot(e[4],e[5],e[6]),Math.hypot(e[8],e[9],e[10]));if(a.x+r<X0||a.x-r>X1||a.z+r<Z0||a.z-r>Z1)continue;
   const step=leaf?6:3;for(let k=0;k<n;k+=step){const P=[];let C=[0,0,0],ux=0,uy=0;let lo=1e9,hi=-1e9,l2=1e9,h2=-1e9;for(let j=0;j<3;j++){const v=ix?ix.getX(k+j):k+j;a.fromBufferAttribute(p,v).applyMatrix4(q);P.push(a.x,a.y-ry,a.z);lo=Math.min(lo,a.x);hi=Math.max(hi,a.x);l2=Math.min(l2,a.z);h2=Math.max(h2,a.z);if(c){C[0]+=c.getX(v)/3;C[1]+=c.getY(v)/3;C[2]+=c.getZ(v)/3}if(per){ux+=uv.getX(v)/3;uy+=uv.getY(v)/3}}if(hi<X0||lo>X1||h2<Z0||l2>Z1)continue;let F=c?C.map((e,j)=>e*base[j]):base;F=F.map((e,j)=>e*I[j]);if(per){const S=T.S,y=T.fy?1-uy:uy,i=(Math.min(S-1,Math.max(0,y*S|0))*S+Math.min(S-1,Math.max(0,ux*S|0)))*4;F=[0,1,2].map(j=>Math.pow(T.d[i+j]/255,2.2)*(c?C[j]:1))}out.push(...P,...F.map(e=>Math.min(.82,e)),leaf?-1:cloth?-2:mt.isMeshBasicMaterial?.6:0);kept++}}
  if(kept){const k=(mt.name||mt.type+'#'+mt.color.getHexString())+(per?' uv':'');st[k]=(st[k]||0)+kept}});
 const f=new Uint8Array(new Float32Array(out).buffer);window.OUT8=f;return[f.length,st]}'''
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=A);pg=await page(b,900,600)
    await pg.evaluate("async()=>{await LOOK.ready;LOOK.lock=1}");await pg.wait_for_timeout(2500)
    await pg.evaluate("()=>{WLK.spot('Harbor');run(.5);WLK.place(980,-690,980,-700);run(1)}");await pg.wait_for_timeout(6000);await pg.evaluate("()=>{run(.5);__f();__f()}")
    print(await pg.evaluate("()=>WORLD.walk.rooms.map(r=>[r.id,r.x,r.z,r.ry,r.W,r.H])"))
    0 and print(await pg.evaluate("()=>{const L=[];WORLD.root.traverse(o=>{if(o.isMesh&&o.geometry.attributes.position){const m=[].concat(o.material)[0];const n=o.geometry.attributes.position.count;if(o.isInstancedMesh&&o.count>8&&!/folk|leaf|bark|rock/.test(m.name))L.push([m.name,m.color&&m.color.getHexString(),o.count,n,o.parent.name,m.side,!!o.instanceColor])}});return JSON.stringify(L.slice(0,60))}"))
    n,st=await pg.evaluate(JS,[890,-810,1070,-600]);print(n/52,st)
    f=open(sys.argv[1],'wb')
    for i in range(0,n,30_000_000):f.write(base64.b64decode(await pg.evaluate("i=>{const f=OUT8.subarray(i,i+30000000);let s='';for(let k=0;k<f.length;k+=32766)s+=btoa(String.fromCharCode(...f.subarray(k,k+32766)));return s}",i)))
    await b.close()
asyncio.run(main())
