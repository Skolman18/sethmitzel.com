import json,numpy as np,base64,sys
from PIL import Image
from scipy.ndimage import gaussian_filter,distance_transform_edt,maximum_filter
from scipy.sparse.csgraph import dijkstra
from scipy.sparse import coo_matrix
d=json.load(open('ext.json'));cm=np.load('cm.npy')/100
COL="6d7e84 6f7572 969382 535d62 3b4b5a 455052 898677 5b6466 596a76 7a807f 3b4a56 5c6f7b 465661 2f3b47 747a75 2f3a45 7d7b6f 50575b 2b3744 868377 485965 384853 cedee2 897667 637276 2f3d48 868376 2b3946 909185 3a4954 495a66 394853 868375 4e6260 707575 807d75 747567 42505a a5a08f 878473 5a5755 79827f 313842 576d83 817e71 666a6b 827f76 707675 918a7a 839596 6c7271 80655d 878474 97907c 8f8979 5f5a5a 8f8a7a 4c5e68 384451 7a7f7f 525254 616567 4c565b d4d5d0 777068 3d4b55 68797e 808278 555351 5e7689 5f6d74 6c6c68 5a5757 67767b 786f66 a6b4b2 6b655d 333339 4b575e 6a6f6e 9b9d92 a48c74 9c9b98 424444 6d7471 99aeb4 3c4c54 5e676b 535b5d 8499a1 7e8481 4f5558 5b6366 818989 4c555c a9b5b0 3a464f ccd7d8 808583 7f776e 9cb3bd 8d918e 737a77 7e8583 6f7c80 5b5553 586163 7d8481 938e83 b6c0c1 4b444a 7b8386 423e41 856e5b 607178 3f4c50 e1e5e7 67757f 666662 3f5755 415a57 5d6165 606567 9a826a 7a6856 36424e".split()
if len(COL)!=len(d['b']):print('COLORS',len(COL),len(d['b']))
# bare ground colors came back where the roof is newer than the aerial (greenish tan): give those a plain dark roof
def ok(c):
    r,g,b=[int(c[i:i+2],16) for i in(0,2,4)];return not(r>g>b and r-b>9 and r+g+b>360)
B=[]
for i,(b,c) in enumerate(zip(d['b'],COL)):
    P=[p for p in b['parts'] if min(p['w'],p['d'])>=2.7] or b['parts'][:1]
    if P[0]['w']*P[0]['d']<14:continue
    q=[]
    for p in P:
        r=np.radians(p['a']);u,v=np.meshgrid(np.linspace(-.5,.5,7)*p['w'],np.linspace(-.5,.5,7)*p['d']);x=p['x']+u*np.cos(r)-v*np.sin(r);z=p['z']+u*np.sin(r)+v*np.cos(r);ii=((z-d['z0'])/3).round().astype(int).clip(0,300);jj=((x-d['x0'])/3).round().astype(int).clip(0,381);q+=list(cm[ii,jj].ravel())
    up=min(max(0,max(q)-.3-b['y']),min(p['e'] for p in P)-2.3)
    if up>.05:b['y']=round(b['y']+up,2);[p.__setitem__('e',round(p['e']-up,2))for p in P]
    B.append(dict(y=b['y'],c='#'+(c if ok(c) else ['4d5054','5a5f63','6a6660','494c52'][i%4]),p=[[p['x'],p['z'],p['w'],p['d'],p['a'],p['ax'],p['hip'],p['e'],p['p']]for p in P]))
print(len(B),'buildings, roofs guessed',sum(not ok(c) for c in COL))
# evergreens, off the dot map of the aerial (1.1826 dots a metre, corner x 290, z -1755)
im=np.asarray(Image.open(sys.argv[1]).convert('L')).astype(float)/255;k=1211/1024;im=gaussian_filter(im,1.1)
def green(x,z):
    a=(np.asarray(x)-290)*k;b=(np.asarray(z)+1755)*k;j=np.clip(b.astype(int),0,907);i=np.clip(a.astype(int),0,1063);return maximum_filter(im,5)[j,i]
POND=[(297,-1681),(306,-1674),(315,-1670),(337,-1665),(375,-1662),(413,-1660),(421,-1656),(424,-1645),(424,-1632),(426,-1620),(423,-1612),(413,-1605),(390,-1602),(371,-1600),(352,-1595),(336,-1590),(327,-1585),(314,-1580),(297,-1576)]
from matplotlib.path import Path
pw=Path(POND)
t=np.array(d['t']);g=green(t[:,0],t[:,1]);lo=t[:,1]>-1090;ev=(t[:,2]<17)&(g>np.where(lo,.80,.52))&~pw.contains_points(t[:,:2],radius=6);T=[]
for (x,z,h),e in zip(t,ev):
    if pw.contains_points([(x,z)])[0]:continue
    T+=[round((x-0)*10),round((z+1800)*10),round(h*10)*(-1 if e else 1)]
print(len(T)//3,'trees',int(ev.sum()),'evergreen')
# driveways: the darkest way over the laser's picture of the ground from each home to a street
r_=np.load('ras.npz');I=gaussian_filter(r_['I'],.7);X0,Z0=278,-1802;a,b_=np.percentile(r_['I'],[2,98]);N=np.clip((I-a)/(b_-a),0,1);H,W=N.shape
AR=json.load(open('/home/claude/sethmitzel.com/scripts/billionaire-places/bay2/around.json'))['r']
LINES=json.load(open('lines.json'));RD=[(w,P) for w,P in LINES.values()]+[(3.8,[q[:2] for q in r['p']]) for r in AR]+[(6,[[1210,-1802],[1210,-860]])]
road=np.zeros((H,W),bool)
for w,P in RD:
    for p,q in zip(P,P[1:]):
        n=int(np.hypot(q[0]-p[0],q[1]-p[1]))+1
        for s in np.linspace(0,1,n+1):
            x,z=p[0]+(q[0]-p[0])*s-X0,p[1]+(q[1]-p[1])*s-Z0
            for u in range(-3,4):
                for v in range(-3,4):
                    if 0<=int(z)+v<H and 0<=int(x)+u<W and u*u+v*v<=10:road[int(z)+v,int(x)+u]=1
cost=.35+9*np.clip(N-.16,0,1)**1.3;cost[r_['h']>2.5]+=3;cost[road]=.02
idx=np.arange(H*W).reshape(H,W);E=[]
for dz,dx,l in((0,1,1),(1,0,1),(1,1,1.41),(1,-1,1.41)):
    s1=(slice(0,H-dz),slice(max(0,-dx),W-max(0,dx)));s2=(slice(dz,H),slice(max(0,dx),W+min(0,dx)));E.append((idx[s1].ravel(),idx[s2].ravel(),((cost[s1]+cost[s2])/2*l).ravel()))
M=coo_matrix((np.concatenate([e[2] for e in E]),(np.concatenate([e[0] for e in E]),np.concatenate([e[1] for e in E]))),shape=(H*W,H*W)).tocsr()
src=idx[road][::1];from_=src[:1];big=M;D0,pre,_=dijkstra(big,directed=False,indices=src[::7],return_predecessors=True,min_only=True)
WAY=[];used=np.zeros((H,W),bool);bd=[]
dark=distance_transform_edt(N<.42)
for b in B:
    P=b['p'];area=sum(p[2]*p[3] for p in P)
    if area<95:continue
    best=None
    for p in P:
        r=np.radians(p[4])
        for s in np.linspace(-.5,.5,9):
            for u,v in((s*p[2],-p[3]/2-1.6),(s*p[2],p[3]/2+1.6),(-p[2]/2-1.6,s*p[3]),(p[2]/2+1.6,s*p[3])):
                x=p[0]+u*np.cos(r)-v*np.sin(r);z=p[1]+u*np.sin(r)+v*np.cos(r);i,j=int(x-X0),int(z-Z0)
                if 0<=i<W and 0<=j<H and(best is None or D0[idx[j,i]]<best[0]):best=(D0[idx[j,i]],idx[j,i])
    k_=best[1];L=[]
    while k_>=0 and not road.ravel()[k_]:L.append((k_%W+X0+.5,k_//W+Z0+.5));k_=pre[k_]
    if len(L)<4:continue
    L=np.array(L);n=[N[int(z-Z0),int(x-X0)] for x,z in L];w=[dark[int(z-Z0),int(x-X0)] for x,z in L]
    # stop where another driveway already runs
    cut=next((i for i,(x,z) in enumerate(L) if used[int(z-Z0),int(x-X0)]),None);full=len(L)
    if cut is not None:
        if cut<3:continue
        L=L[:cut+2]
    for x,z in L:used[max(0,int(z-Z0)-2):int(z-Z0)+3,max(0,int(x-X0)-2):int(x-X0)+3]=1
    m=float(np.median(n));kind='tar' if m<.2 else 'pad' if P[0][0]<620 and P[0][1]<-1350 or full<45 else 'rock';W_=float(np.clip(2*np.median(w)+.6,3.4,7.5));S=np.array([[x,z] for x,z in L]);
    for _ in range(6):S[1:-1]=(S[:-2]+2*S[1:-1]+S[2:])/4
    if m>.72:kind='rock'
    keep=[0]
    for i in range(1,len(S)):
        if np.hypot(*(S[i]-S[keep[-1]]))>5 or i==len(S)-1:keep.append(i)
    S=S[keep];e=S[-1]-S[-2] if len(S)>1 else np.zeros(2);l=np.hypot(*e)or 1
    if cut is None:S=np.vstack([S,S[-1]+e/l*1.2])
    WAY.append([kind,round(W_,1),[[round(float(x),1),round(float(z),1)] for x,z in S]]);bd.append(m)
print(len(WAY),'driveways',{k:sum(w[0]==k for w in WAY) for k in('tar','pad','rock')},'length',round(sum(np.hypot(*(np.diff(np.array(w[2]),axis=0).T)).sum() for w in WAY)))
json.dump(dict(x0=d['x0'],z0=d['z0'],s=3,nx=d['nx'],nz=d['nz'],reg=d['reg'],g=d['g'],pond=POND,b=B,t=T,d=WAY),open('survey.json','w'),separators=(',',':'))
from PIL import ImageDraw
c=(N*255).astype(np.uint8);o=Image.fromarray(np.dstack([c]*3)).resize((W*2,H*2));dr=ImageDraw.Draw(o);f=lambda p:((p[0]-X0)*2,(p[1]-Z0)*2)
for (x,z,h),e in zip(t,ev):q=f((x,z));dr.ellipse([q[0]-2,q[1]-2,q[0]+2,q[1]+2],fill=(0,120,255) if e else (60,200,60))
for k,w,P in WAY:dr.line([f(p) for p in P],fill={'tar':(255,0,0),'pad':(255,160,0),'rock':(255,0,255)}[k],width=4)
for w,P in RD:dr.line([f(p) for p in P],fill=(255,255,0),width=2)
o.resize((W*3//2,H*3//2)).save('fin.jpg',quality=82)
