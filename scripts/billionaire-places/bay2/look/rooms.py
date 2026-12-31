# Works out the light in every room you can walk into and stores it as one picture (rooms.webp).
#   python -m http.server 8765 (from the site folder), then: python rooms.py <compiled rooms.c> <out.webp> [rays]
import asyncio,sys,base64,struct,subprocess,os,numpy as np,cv2
from playwright.async_api import async_playwright
EXE,OUT=sys.argv[1:3];RAYS=sys.argv[3]if len(sys.argv)>3 else'160';NX,NY,NZ,MAX=96,13,48,3.2;TMP=os.environ.get('TMPDIR','/tmp')
JS='''async i=>{const r=WORLD.walk.rooms[i],G=(()=>{let g;WORLD.root.traverse(o=>{if(o.name==='room:'+r.id)g=o});return g})();if(!G||r.hd)return null;G.updateMatrixWorld(true);const T0=G.matrixWorld.clone().invert(),out=[],V=G.position.constructor,M=G.matrixWorld.constructor,a=new V,m=new M,q=new M,avg=new Map();
 const mean=t=>{if(!t||!t.image)return[1,1,1];if(avg.has(t))return avg.get(t);const c=document.createElement('canvas');c.width=c.height=8;const x=c.getContext('2d');let v=[.5,.5,.5];try{x.drawImage(t.image,0,0,8,8);const d=x.getImageData(0,0,8,8).data;v=[0,0,0];let n=0;for(let k=0;k<256;k+=4){const w=d[k+3]/255;n+=w;for(let j=0;j<3;j++)v[j]+=w*Math.pow(d[k+j]/255,2.2)}v=v.map(e=>e/Math.max(n,.01))}catch(e){}avg.set(t,v);return v};
 G.traverse(o=>{if(!o.isMesh)return;const mats=[].concat(o.material),mt=mats[0];if(!mt||mt.transparent&&!mt.map||mt.name==='folk'||mt.name==='person'||mt.colorWrite===false||mt.isMeshBasicMaterial&&mt.transparent)return;const g=o.geometry,p=g.attributes.position,c=mt.vertexColors&&g.attributes.color,ix=g.index,n=ix?ix.count:p.count,base=mean(mt.map).map((e,k)=>Math.min(.86,e*[mt.color.r,mt.color.g,mt.color.b][k]));let glow=mt.isMeshBasicMaterial?1.3:(mt.userData.lit||0)*.75;const big=o.isInstancedMesh?o.count:1;m.multiplyMatrices(T0,o.matrixWorld);
  let box=null;if(big>1){g.computeBoundingBox();const b=g.boundingBox;box=[];const P=[[b.min.x,b.max.x],[b.min.y,b.max.y],[b.min.z,b.max.z]];for(const ax of[0,1,2])for(const s of[0,1]){const u=(ax+1)%3,v=(ax+2)%3,k=(i,j)=>{const e=[0,0,0];e[ax]=P[ax][s];e[u]=P[u][i];e[v]=P[v][j];return e};box.push(k(0,0),k(1,0),k(1,1),k(0,0),k(1,1),k(0,1))}}
  for(let b=0;b<big;b++){q.copy(m);if(big>1){const z=new M;o.getMatrixAt(b,z);if(!z.elements[5]&&!z.elements[0])continue;q.multiply(z)}
   if(box){for(let k=0;k<box.length;k+=3){for(let j=0;j<3;j++){a.fromArray(box[k+j]).applyMatrix4(q);out.push(a.x,a.y,a.z)}out.push(...base,glow)}}
   else for(let k=0;k<n;k+=3){let C=[0,0,0];for(let j=0;j<3;j++){const v=ix?ix.getX(k+j):k+j;a.fromBufferAttribute(p,v).applyMatrix4(q);out.push(a.x,a.y,a.z);if(c){C[0]+=c.getX(v)/3;C[1]+=c.getY(v)/3;C[2]+=c.getZ(v)/3}}if(c)out.push(...C.map((e,j)=>Math.min(.86,e*base[j])),glow);else out.push(...base,glow)}}});
 const f=new Uint8Array(new Float32Array(out).buffer);let s='';for(let k=0;k<f.length;k+=32768)s+=String.fromCharCode(...f.subarray(k,k+32768));return{id:r.id,W:r.W,H:r.H,theme:r.theme,lamps:r.lamps||[],tris:btoa(s)}}'''
def load(f):
    a=np.fromfile(f,'<f4');n=NX*NY*NZ;i=a[:n*7].reshape(NY,NZ,NX,7);d=a[n*7:].reshape(NY,NZ,NX,6);w=i[...,6:7];g=i[...,:6]*w
    # bounced light is soft, so a little blur only takes out the speckle
    for _ in range(3):
        for ax in(0,1,2):
            k=lambda x:np.take(x,np.r_[0,np.arange(x.shape[ax]-1)],ax)+2*x+np.take(x,np.r_[np.arange(1,x.shape[ax]),x.shape[ax]-1],ax)
            g=k(g)/4;w=k(w)/4
    g=g/np.maximum(w,1e-4);g[...,:3]+=d[...,:3];g[...,3:]+=d[...,3:];return g
async def main():
  R=[]
  async with async_playwright()as p:
    b=await p.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'),args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']);pg=await b.new_page()
    await pg.add_init_script("window.requestAnimationFrame=f=>{window.__f=f;return 1}");await pg.route('**/*',lambda r:r.continue_()if'localhost'in r.request.url or r.request.url.startswith(('blob','data'))else r.abort())
    await pg.goto('http://localhost:8765/billionaire-list/bay2/',wait_until='commit');await pg.wait_for_function('window.WLK&&window.WORLD&&window.LOOK',timeout=90000,polling=500);await pg.wait_for_timeout(5000)
    await pg.evaluate("()=>{WLK.spot('On the Run');for(let i=0;i<8;i++){WLK.step(1/60);__f()}}");await pg.wait_for_timeout(9000);n=await pg.evaluate('WORLD.walk.rooms.length')
    ONLY=os.environ.get('ROOMS','').split(',')if os.environ.get('ROOMS')else None
    for i in range(n):
      rid=await pg.evaluate('i=>WORLD.walk.rooms[i].id',i);th=await pg.evaluate('i=>WORLD.walk.rooms[i].theme',i);cache=f'{TMP}/room_{rid}.out'
      if ONLY and rid not in ONLY and os.path.exists(cache):
        g=load(cache);W=await pg.evaluate('i=>WORLD.walk.rooms[i].W',i);w=int(W/2/.4)-1;R.append((g,g[2:5,6:-6,NX//2-w:NX//2+w,:3].mean(),th));continue
      d=await pg.evaluate(JS,i)
      if not d:print('no room',i);R.append(None);continue
      t=base64.b64decode(d['tris']);L=[]
      for l in d['lamps']:
        flat=l[4]<.01;long=l[3]>.4;k=max(1,int(l[3]/.7))if long else 1
        for j in range(k):
          x=l[0]+(l[3]*((j+.5)/k-.5)if long else 0);w=7.5 if flat else(.55*l[3]/k if long else 3.4*min(1.6,max(l[3],.12)/.2));L+=[x,l[1],l[2],w*1.0,w*.86,w*.68,0. if flat else 1.]
      f=f'{TMP}/room_{d["id"]}';open(f+'.in','wb').write(struct.pack('<iffi',len(t)//52,d['W'],d['H'],len(L)//7)+t+np.array(L,'<f4').tobytes())
      subprocess.check_call([EXE,f+'.in',f+'.out',RAYS]);g=load(f+'.out');w=int(d['W']/2/.4)-1;m=g[2:5,6:-6,NX//2-w:NX//2+w,:3].mean();print(d['id'],d['theme'],len(t)//52,'pieces',len(L)//7,'lamps','light at eye height',round(float(m),3),flush=True);R.append((g,m,d['theme']))
    await b.close()
  S=[]
  for r in R:
    if r is None:S.append(np.zeros((NY,NZ,NX,6),np.float32));continue
    g,m,t=r;k=np.clip((.66 if t!='tap'else .46)/m,.35,4.5);g=g*k;f=.07*g[2:5,6:-6].mean((0,1,2))[:3]*8;g[...,:3]+=f*.35;g[...,3:]/=g[...,:3].mean(-1,keepdims=True)+1e-5;S.append(g)
  G=np.concatenate(S);H=len(G);N=12;rows=-(-H//N);P=np.zeros((rows*NZ*2,N*NX,3),np.uint8)
  for k in range(H):
    y,x=k//N*NZ,k%N*NX;P[y:y+NZ,x:x+NX]=np.round(np.sqrt(np.clip(G[k,...,:3]/MAX,0,1))*255);P[rows*NZ+y:rows*NZ+y+NZ,x:x+NX]=np.round(np.clip(G[k,...,3:6]*.25+.5,0,1)*255)
  cv2.imwrite(OUT,P[...,::-1],[cv2.IMWRITE_WEBP_QUALITY,93]);print(P.shape,os.path.getsize(OUT))
asyncio.run(main())
