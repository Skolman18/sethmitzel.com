# Writes the squares the game loads: one height every 2 m, streets, boxes. Run after mask.py, bld.py and snap.py
from common import *
import json,gzip,os,struct,cv2,shutil
from scipy import ndimage as nd
REPO=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../..'));OUT=REPO+'/billionaire-list/bay2/city';os.makedirs(OUT,exist_ok=True);[os.remove(f'{OUT}/{f}') for f in os.listdir(OUT) if f.endswith('.bin')]
S=256;X0,X1,Z0,Z1=-3328,1280,-5888,1280 # whole squares
L=json.load(open(REPO+'/scripts/billionaire-places/bay2/layout.json'))
nx,nz=(X1-X0)//2+1,(Z1-Z0)//2+1;xs=X0+2*np.arange(nx);zs=Z0+2*np.arange(nz)
def samp(A,ax,az,st,o):return nd.map_coordinates(A.astype(np.float32),np.meshgrid((zs-az)/st-o,(xs-ax)/st-o,indexing='ij'),order=1,mode='nearest')
h=samp(np.load('dem.npy'),-3400,-6000,2,.5)
g1=np.load('g1.npy');mile=np.zeros((nz,nx),bool)
iz,ix=np.searchsorted(zs,-5376),np.searchsorted(xs,-1536);mile[iz:iz+897,ix:ix+897]=True
h=np.where(mile,samp(g1,-1640,-5480,1,.5),h)
PZ=[-5600,-5200,-4800,-4400,-4000,-3600,-3200,-2800,-2400,-2000,-1200,-900];PR=[.04,.03,.02,-.01,-.05,-.16,-.21,-.24,-.34,-.39,-.445,-.445]
rise=np.maximum(0,np.interp(zs,PZ,np.array(PR)+.445));lev=(.08+rise)[:,None]
wet=samp(np.load('wet.npy'),-3400,-6000,2,.5)>.5
poly=lambda P:cv2.fillPoly(np.zeros((nz,nx),np.uint8),[np.int32([[(x-X0)/2,(z-Z0)/2] for x,z in P])],1)>0
site,zone,out=poly(L['site']),poly(L['zone']),poly(L['out'])
XX,ZZ=np.meshgrid(xs,zs)
# the brown water along the west bank is the same river: flat in the survey, never bright like sand
dem0=h-(lev-.08-.445);a=np.load('air.npy').astype(np.float32);V=samp(nd.gaussian_filter(a.mean(0),1),-3400,-6000,2,.5)
lab,_=nd.label(wet);main=lab==lab[np.searchsorted(zs,-4400),np.searchsorted(xs,-1000)]
flat=(nd.gaussian_gradient_magnitude(h,1)<.02)&(abs(h-(lev-.08-.445))<.12)&(V<125)&(XX<-1500)
d=nd.distance_transform_edt(~main)*2
for _ in range(60):
    g=main|(nd.binary_dilation(main,iterations=1)&flat&(d<110))
    if (g==main).all():break
    main=g
main=nd.binary_closing(main,iterations=2)
# the bay's own mouth is Seth's design, so the last stretch to the real river is opened by hand
main|=out&(XX<100);mouth=(abs(XX+236)<34)&(ZZ>120)&(ZZ<330);main|=mouth
main=nd.binary_opening(main,iterations=1)
lab,_=nd.label(main);main=lab==lab[np.searchsorted(zs,-4400),np.searchsorted(xs,-1000)];print('mouth joined to the river',main[np.searchsorted(zs,200),np.searchsorted(xs,-236)])
wet|=main
di=nd.distance_transform_edt(wet)*2
# the shore is a smooth line through the 2 m squares, with a short even slope on both sides of it
f=nd.gaussian_filter(wet.astype(np.float32),1.4);wet=f>.5
bed=lev-(f-.5)*1.8-np.minimum(3.6,.17*np.maximum(0,di-3));land=np.clip(h,lev+np.minimum(.35,(.5-f)*1.8),np.where(f>.01,lev+(.5-f)*12,1e9))
H=np.where(wet,bed,land);H=np.where(site|zone,np.nan,H) # the bay keeps its own ground
# squares: the mile, and the river with its banks down to the footbridge
near=(nd.distance_transform_edt(~main)*2<170);keep={}
for i in range(X0//S,X1//S):
    for j in range(Z0//S,Z1//S):
        m=(-1536<=i*S<256)and(-5376<=j*S<-3584);a_,b_=(j*S-Z0)//2,(i*S-X0)//2;q=slice(a_,a_+129),slice(b_,b_+129)
        if m or(j*S>=-3584 and j*S<768 and i*S<0 and near[q].any()and np.isfinite(H[q]).sum()>400):keep[i,j]=m
# banks are seen from the water: one square's worth on each side is enough
R=json.load(open('roads2.json'));B=json.load(open('boxes.json'));hw=lambda r:6.2 if r['hw'] else 3.1 if r['s']=='Gravel' else 4.9 if r['fc']<=5 else 4.3
hgt=lambda x,z:nd.map_coordinates(np.nan_to_num(H),[(np.asarray(z)-Z0)/2,(np.asarray(x)-X0)/2],order=1)
segs={};lines=[];P2=[];W2=[]
def dens(p,st=4):
    p=np.array(p);s=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))];n=max(2,int(s[-1]/st)+1);t=np.linspace(0,s[-1],n);return np.c_[np.interp(t,s,p[:,0]),np.interp(t,s,p[:,1])]
use=[]
for r in R:
    p=dens(r['p']);sq=[(int(x//S),int(z//S)) for x,z in p];inm=np.array([keep.get(k,None) is True for k in sq]);old=(p[:,0]>-1480)&(p[:,1]>-3490)
    ok=np.array([k in keep for k in sq])&~old
    if ok.sum()<2:continue
    use.append((r,p,ok))
# level across each street, eased into the yards over 5 m
near_=np.full(H.shape,1e9);yy=np.zeros(H.shape)
for r,p,ok in use:
    y=hgt(p[:,0],p[:,1]);y=nd.gaussian_filter1d(y,3,mode='nearest');w=hw(r)
    bridge=hgt(p[:,0],p[:,1])<(.08+np.interp(p[:,1],zs,rise))-.1
    if bridge.any():
        gd=np.flatnonzero(~bridge);y=np.interp(np.arange(len(p)),gd,hgt(p[gd,0],p[gd,1])) if len(gd)>1 else y
    r['y']=y;r['b']=bridge
    for (x,z),v,br in zip(p,y,bridge):
        if br:continue
        i,j=int((x-X0)/2),int((z-Z0)/2);k=7;sl=slice(max(0,j-k),j+k+1),slice(max(0,i-k),i+k+1);dd=np.hypot(XX[sl]-x,ZZ[sl]-z)-w;m=dd<near_[sl];near_[sl]=np.where(m,dd,near_[sl]);yy[sl]=np.where(m,v,yy[sl])
k=np.clip(1-(near_-.8)/5,0,1);k=k*k*(3-2*k);k=np.where(wet,0,k);H=H*(1-k)+np.where(k>0,yy,0)*k
decks=[]
for r,p,ok in use:
    d_=np.gradient(p,axis=0);d_/=np.hypot(*d_.T)[:,None]+1e-9;N=np.c_[-d_[:,1],d_[:,0]]*hw(r);run=[]
    for a_ in range(len(p)-1):
        if not(ok[a_] and ok[a_+1]):
            if len(run)>2:lines.append(run)
            run=[];continue
        c=(p[a_]+p[a_+1])/2;q=(int(c[0]//S),int(c[1]//S))
        if not run:run=[p[a_].round(1).tolist()]
        run.append(p[a_+1].round(1).tolist())
        if r['b'][a_] or r['b'][a_+1]:decks.append([*(p[a_]-N[a_]).round(2),*(p[a_]+N[a_]).round(2),*(p[a_+1]-N[a_+1]).round(2),*(p[a_+1]+N[a_+1]).round(2),round(float(r['y'][a_]),2),round(float(r['y'][a_+1]),2)]);continue
        if q in keep:segs.setdefault(q,[]).append([*(p[a_]-N[a_]),*(p[a_]+N[a_]),*(p[a_+1]-N[a_+1]),*(p[a_+1]+N[a_+1])])
    if len(run)>2:lines.append(run)
    for e,dead in zip((0,-1),r.get('dead',[False,False])):
        if dead and ok[e] and r['t'] in('PL','CT','DR') and r['s']!='Gravel' and not r['hw'] and -1500<p[e][0]<230 and -5340<p[e][1]<-3620:
            for t in range(16):
                u,v=t*np.pi/8,(t+1)*np.pi/8;c=p[e];rr=9.5;q=(int(c[0]//S),int(c[1]//S));segs.setdefault(q,[]).append([*c,*c,c[0]+rr*np.cos(u),c[1]+rr*np.sin(u),c[0]+rr*np.cos(v),c[1]+rr*np.sin(v)])
bx={}
for b in B:bx.setdefault((int(b[0]//S),int(b[1]//S)),[]).append(b)
tot=0
for (i,j),m in keep.items():
    a_,b_=(j*S-Z0)//2,(i*S-X0)//2;q=H[a_:a_+129,b_:b_+129];c=np.where(np.isfinite(q),np.round(np.nan_to_num(q)*100),-32768).astype(np.int16)
    c2=c.copy();c2[:,1:]=c[:,1:]-c[:,:-1];sg=np.array(segs.get((i,j),[]),float).reshape(-1,8);sg=np.round((sg-np.tile([i*S,j*S],4))*100).astype(np.int16)
    b=np.array([[ (o[0]-i*S)*100,(o[1]-j*S)*100,o[2]*100,o[3]*100,o[4]*1e4,o[5]*100,o[6]*100] for o in (bx.get((i,j),[]) if m else [])],float).reshape(-1,7).round().astype(np.int16)
    raw=struct.pack('<4h',len(sg),len(b),0,0)+c2.tobytes()+sg.tobytes()+b.tobytes();z=gzip.compress(raw,9,mtime=0);open(f'{OUT}/{i}_{j}.bin','wb').write(z);tot+=len(z)
far=H[::16,::16];far=np.where(np.isfinite(far),np.round(np.nan_to_num(far)*100),-32768).astype(np.int16)
open(OUT+'/far.bin','wb').write(gzip.compress(far.tobytes(),9,mtime=0))
json.dump(dict(size=S,squares=[[i,j,int(m)] for (i,j),m in keep.items()],level=[[int(z),round(.08+float(np.interp(z,PZ,np.maximum(0,np.array(PR)+.445))),3)] for z in PZ],far=[X0,Z0,32,far.shape[1],far.shape[0]],lines=lines,decks=decks),open(OUT+'/index.json','w'),separators=(',',':'))
# the small map in the corner
s=4;mx,mz=(X1-X0)//s,(Z1-Z0)//s;im=np.zeros((mz,mx,4),np.uint8);w=wet[:-1:2,:-1:2];inn=np.zeros((mz,mx),bool)
for i,j in keep:inn[(j*S-Z0)//s:(j*S-Z0)//s+64,(i*S-X0)//s:(i*S-X0)//s+64]=1
inn&=np.isfinite(H[:-1:2,:-1:2]);im[inn]=(0xab,0xc4,0xc3,255);im[inn&w]=(0xc4,0x9c,0x5f,255);f=lambda x,z:(int((x-X0)/s*8),int((z-Z0)/s*8))
for l in lines:cv2.polylines(im,[np.int32([f(*p) for p in l])],False,(0x7c,0x79,0x77,255),2,cv2.LINE_AA,3)
for b in B:cv2.fillPoly(im,[np.int32(np.round(cv2.boxPoints((((b[0]-X0)/s,(b[1]-Z0)/s),(b[2]/s,b[3]/s),np.degrees(b[4])))))],(0xe8,0xf1,0xf4,255))
cv2.imwrite(OUT+'/map.png',im);print('squares',len(keep),'of them in the mile',sum(keep.values()),'KB',tot//1024,'lines',len(lines),'decks',len(decks),'boxes',len(B))
# ground check against every survey ground return in the mile
K=np.load('pts.npy');g=K[(K[:,3]==2)&(K[:,0]>-1530)&(K[:,0]<250)&(K[:,1]>-5370)&(K[:,1]<-3590)][::7];nr=nd.map_coordinates(near_,[(g[:,1]-Z0)/2,(g[:,0]-X0)/2],order=1);we=nd.map_coordinates(wet.astype(float),[(g[:,1]-Z0)/2,(g[:,0]-X0)/2],order=1);ok=(nr>6)&(we==0)&(g[:,2]>nd.map_coordinates(np.broadcast_to(lev,H.shape).copy(),[(g[:,1]-Z0)/2,(g[:,0]-X0)/2],order=1)+.5)
e=abs(hgt(g[ok,0],g[ok,1])-g[ok,2]);print('ground against survey: n',ok.sum(),'median',np.median(e).round(3),'within 10 cm',(e<.1).mean().round(3),'95%',np.percentile(e,95).round(3))
vis=np.zeros((nz,nx,3),np.uint8);vis[...]=(170,170,170);vis[wet]=(190,140,80);vis[main]=(220,150,60);vis[~np.isfinite(H)]=(90,160,90);cv2.imwrite('sq.png',cv2.resize(vis,None,fx=.3,fy=.3))
# a way through for the boat, to test with: open water, as far from the banks as it can keep
import heapq
fl=(H<lev-.2);cl=np.minimum(nd.distance_transform_edt(fl)*2,40)
def route(a,b):
    a=((a[1]-Z0)//2,(a[0]-X0)//2);b=((b[1]-Z0)//2,(b[0]-X0)//2);D={a:0};B={};Q=[(0,a)]
    while Q:
        d,p=heapq.heappop(Q)
        if p==b:break
        if d>D[p]:continue
        for u,v in((1,0),(-1,0),(0,1),(0,-1),(1,1),(1,-1),(-1,1),(-1,-1)):
            q=(p[0]+u,p[1]+v)
            if not(0<=q[0]<nz and 0<=q[1]<nx)or cl[q]<6:continue
            e=d+np.hypot(u,v)*(1+60/cl[q]);
            if e<D.get(q,1e18):D[q]=e;B[q]=p;heapq.heappush(Q,(e,q))
    r=[b]
    while r[-1]!=a:r.append(B[r[-1]])
    r=r[::-1];return[[X0+2*q[1],Z0+2*q[0]] for q in r],min(cl[q] for q in r)
r,c=route((-236,240),(-580,-4400));L_=sum(np.hypot(r[i+1][0]-r[i][0],r[i+1][1]-r[i][1]) for i in range(len(r)-1));print('boat route',round(L_),'m, tightest spot',c*2,'m wide');json.dump(r[::6],open('route.json','w'))
