import numpy as np,json,base64
from scipy.ndimage import gaussian_filter,maximum_filter,binary_closing,label,distance_transform_edt,map_coordinates
from scipy.spatial import cKDTree
from matplotlib.path import Path
D=494.52
REG=[(1220.5,-862),(1220.5,-575),(1337,-578),(1444,-600),(1530,-606),(1616,-580),(1668,-540),(1738,-496),(1808,-466),(1880,-431),(1952,-388),(2024,-345),(2098,-298),(2135,-252),(2190,-224),(2255,-203),(2369.9,-203),(2369.9,-862),(2284,-862),(2284,-1263),(2008.6,-1263),(2008.6,-1666),(1236,-1666),(1236,-862)]
pth=Path(REG)
Q=np.load('pts.npy',mmap_mode='r');m=(Q[:,0]>1215)&(Q[:,0]<2305)&(Q[:,1]>-1690)&(Q[:,1]<-190);Q=np.array(Q[m]).astype(np.float64);Q[:,2]-=D
# --- ground, 1 m, then every 3 m
X0,Z0,W,H=1215,-1690,1165,1500
g=Q[Q[:,3]==2];a=np.zeros((H,W));n=np.zeros((H,W));i=(g[:,0]-X0).astype(int);j=(g[:,1]-Z0).astype(int);np.add.at(a,(j,i),g[:,2]);np.add.at(n,(j,i),1)
r=np.where(n>0,a/np.maximum(n,1),np.nan);ix=distance_transform_edt(n==0,return_distances=False,return_indices=True);G=gaussian_filter(r[tuple(ix)],.9)
gnd=lambda x,z:map_coordinates(G,[np.asarray(z)-Z0-.5,np.asarray(x)-X0-.5],order=1,mode='nearest')
S=3;nx=379;nz=490;xs=1236+S*np.arange(nx);zs=-1667+S*np.arange(nz);T=gnd(*np.meshgrid(xs,zs));E_=np.array([[float(v)/20 for v in r.split(',')]for r in open('dem.txt').read().strip().split(';')]);gx,gz=np.meshgrid(xs,zs);dem=map_coordinates(E_,[(gz+870)/10,(gx-2270)/10],order=1,mode='nearest')
t_=np.clip((gx-2278)/10,0,1);SO=gz>-864;print('laser against the national grid where they meet',np.abs((T-dem)[SO&(gx>2270)&(gx<2282)]).mean());T=np.where(SO,T*(1-t_)+dem*t_,T);cm=np.round(T*100).astype(np.int16);print('terrain',T.min(),T.max(),zs[-1],xs[-1])
bil=lambda x,z:map_coordinates(cm/100,[(np.asarray(z)+1667)/S,(np.asarray(x)-1236)/S],order=1)
inr=pth.contains_points(g[:,:2])&(g[:,0]<2276)&(g[:,0]>1236);e=bil(g[inr,0],g[inr,1])-g[inr,2];print('grid vs every ground return: n',inr.sum(),'median',np.median(e).round(3),'rmse',np.sqrt((e**2).mean()).round(3),'95%',np.percentile(abs(e),95).round(3),'max',abs(e).max().round(2))
# --- buildings
b=Q[(Q[:,3]==6)&pth.contains_points(Q[:,:2],radius=3)];ok=np.zeros((H*2,W*2),bool);bi=((b[:,0]-X0)*2).astype(int);bj=((b[:,1]-Z0)*2).astype(int);ok[bj,bi]=1
lab,k=label(binary_closing(ok,iterations=3,structure=np.ones((3,3))),np.ones((3,3)));bl=lab[bj,bi];blds=[]
WINGS={(1938,-568):[(1937,-578,16,24,2),(1941,-553,15,11,1)],(2226,-334):[(2219,-333,13,14,50),(2233,-339,12,12,50)],
(2106,-428):[(2100,-425,24,11,38),(2111,-424,19,11,-53),(2121,-442,17,10,-53)],
(1305,-1041):[(1305.5,-1045.5,14.5,17,8),(1301.5,-1033,11.5,10,8)],
(1458,-1020):[(1448.5,-1020.5,11,26,1),(1461,-1026,20,16.5,1)],
(1304,-974):[(1306,-979,12,18,8),(1302,-965,11.5,12,8)],
(1444,-970):[(1441.5,-981,9,12,2),(1443,-967.5,18,16,2)],
(1424,-917):[(1417.5,-925.5,14,12,0),(1420.5,-916,8,9,0),(1426.5,-906.5,9.6,9,0)],
(1309,-915):[(1305,-924,13,12,2),(1308.5,-911,17,13,2)],
(1310,-1447):[(1291.5,-1453,18,23,10),(1308,-1454,19,21,42),(1326,-1444.5,17,21,38),(1318,-1435,12,8,38)],
(1452,-1358):[(1443.5,-1361.5,13.5,12,8),(1459,-1359,17,19,32),(1466,-1354,9,8,32)],
(1379,-1315):[(1378,-1327,15,12,43),(1382,-1314,23,18,43),(1375.5,-1307,11,10,43)],
(1591,-1206):[(1574,-1207.5,17,11.5,2),(1585.5,-1209,10,12,32),(1597.5,-1207,20,23,45)],
(1516,-1160):[(1509.5,-1163.5,16,16,30),(1523.5,-1157,13,15,30)],
(1654,-1040):[(1646.5,-1047,11,20,-17),(1658.5,-1035.5,18,16,45)],
(1608,-1087):[(1602.5,-1089.5,12,13,25),(1612.5,-1084.5,12,13,25)]}
def snap(xy,M):
    x0,z0=xy.min(0)-7;x1,z1=xy.max(0)+7;q=.5;o=np.zeros((int((z1-z0)/q)+1,int((x1-x0)/q)+1),bool);o[((xy[:,1]-z0)/q).astype(int),((xy[:,0]-x0)/q).astype(int)]=1
    o=binary_closing(o,iterations=3,structure=np.ones((3,3)));gz,gx=np.mgrid[:o.shape[0],:o.shape[1]];gx=x0+(gx+.5)*q;gz=z0+(gz+.5)*q
    def cov(w):
        t=np.radians(w[4]);dx,dz=gx-w[0],gz-w[1];return(abs(dx*np.cos(t)+dz*np.sin(t))<w[2]/2)&(abs(-dx*np.sin(t)+dz*np.cos(t))<w[3]/2)
    def score(M):
        n=sum(cov(w).astype(int) for w in M);return(o&(n>0)).sum()-1.15*(~o&(n>0)).sum()-.35*np.maximum(n-1,0).sum()
    best=max(((score([[w[0]+dx,w[1]+dz,*w[2:]]for w in M]),dx,dz)for dx in np.arange(-5,5.1,1)for dz in np.arange(-5,5.1,1)));M=[[w[0]+best[1],w[1]+best[2],*w[2:]]for w in M];s0=best[0]
    for st in(1.,.5,.5,.25):
        for _ in range(12):
            ch=False
            for w in M:
                for side in range(4):
                    for d in(st,-st):
                        t=np.radians(w[4]);old=w[:];k=2+side//2;sg=1 if side%2 else -1;w[k]+=d;e=np.array([np.cos(t),np.sin(t)])if k==2 else np.array([-np.sin(t),np.cos(t)]);w[0]+=sg*d/2*e[0];w[1]+=sg*d/2*e[1]
                        if w[k]<4:w[:]=old;continue
                        n=score(M)
                        if n>s0+1e-9:s0=n;ch=True
                        else:w[:]=old
                for d in(2,-2,1,-1):
                    old=w[4];w[4]+=d;n=score(M)
                    if n>s0+1e-9:s0=n;ch=True
                    else:w[4]=old
            if not ch:break
    print('snap',best[1:],'covered',round((o&(sum(cov(w)for w in M)>0)).sum()/o.sum(),3));return M
def one(u,v,h,U0,U1,V0,V1,cen,t,parts,deg):
        sel=(u>U0)&(u<U1)&(v>V0)&(v<V1);pu,pv,pz=u[sel],v[sel],h[sel]
        if sel.sum()<12:return
        # true edges from the returns themselves
        U0,U1=np.percentile(pu,[.7,99.3]);V0,V1=np.percentile(pv,[.7,99.3]);U0-=.15;U1+=.15;V0-=.15;V1+=.15;hu,hv=(U1-U0)/2,(V1-V0)/2;cu,cv=(U0+U1)/2,(V0+V1)/2;fit=[]
        for ax in(0,1):
            for hip in(0,1):
                p,q,hp,hq=(pv-cv,pu-cu,hv,hu)if ax==0 else(pu-cu,pv-cv,hu,hv)
                d=hp-abs(p)
                if hip:d=np.minimum(d,hq-abs(q))
                A=np.column_stack((np.ones_like(d),d));w=np.ones(len(d))
                for _ in range(6):
                    co=np.linalg.lstsq(A*w[:,None],pz*w,rcond=None)[0];rs=abs(A@co-pz);w=1/np.maximum(.15,rs)**.5
                fit.append((np.median(rs)+(0.02 if hip else 0),ax,hip,co[0],co[1],hp))
        f=min(fit);eave=float(np.clip(f[3],2.2,6.8));pitch=float(np.clip(f[4],.03,1.2));C=cen+cu*np.array([np.cos(t),np.sin(t)])+cv*np.array([-np.sin(t),np.cos(t)])
        parts.append(dict(x=round(C[0],2),z=round(C[1],2),w=round(2*hu,2),d=round(2*hv,2),a=float(deg),ax=f[1],hip=f[2],e=round(eave,2),p=round(pitch,3),err=round(f[0],2),n=int(sel.sum())))
def rects(o):
    # largest rectangle that is nearly full, again and again
    o=o.astype(int);left=o.copy();out=[];total=o.sum()
    I=lambda A:np.pad(A.cumsum(0).cumsum(1),((1,0),(1,0)))
    A=I(o);h,w=o.shape
    while left.sum()>.07*total and len(out)<7:
        L=I(left);best=None
        for t in range(h):
            for u in range(t+3,h+1):
                f=A[u]-A[t];l=L[u]-L[t]
                for s in range(w):
                    e=np.arange(s+3,w+1)
                    if not len(e):continue
                    ar=(u-t)*(e-s);full=(f[e]-f[s])/ar;new=l[e]-l[s];sc=np.where(full>.88,new-.12*(ar-new),-1);q=sc.argmax()
                    if sc[q]>0 and (best is None or sc[q]>best[0]):best=(sc[q],t,u,s,e[q],new[q])
        if best is None or best[5]<max(9,.05*total):break
        _,t,u,s,e,_=best;left[t:u,s:e]=0;out.append((t,u,s,e))
    return out
for c in range(1,k+1):
    P=b[bl==c]
    if len(P)<40:continue
    xy=P[:,:2];cen=xy.mean(0);bestA=None;A=[]
    from scipy.spatial import ConvexHull
    hull=xy[ConvexHull(xy).vertices]-cen;near=cKDTree(xy);edge=[]
    # outline points: those with an empty side
    for q in range(len(xy)):
        o=xy[near.query_ball_point(xy[q],2.6)]-xy[q];o=o[np.hypot(o[:,0],o[:,1])>.05]
        if len(o)<4:edge.append(q);continue
        w=np.sort(np.arctan2(o[:,1],o[:,0]));gap=np.diff(np.r_[w,w[0]+2*np.pi]).max()
        if gap>2.6:edge.append(q)
    ed=xy[edge]-cen
    for deg in np.arange(0,90,1.):
        t=np.radians(deg);u=ed@[np.cos(t),np.sin(t)];v=ed@[-np.sin(t),np.cos(t)];hu=hull@[np.cos(t),np.sin(t)];hv=hull@[-np.sin(t),np.cos(t)]
        box=np.ptp(hu)*np.ptp(hv)
        # walls: many outline points share one line. Smoothed, so the scanner's rows count for little
        f=lambda w:(np.convolve(np.histogram(w,np.arange(w.min()-1,w.max()+1.5,.25))[0],[1,2,3,2,1])**2).sum()/len(ed)**2
        sc=(f(u)+f(v))-.9*box/(len(xy)/2.2)*.02
        A.append((sc,deg,box))
    A=np.array(A);k0=np.convolve(np.r_[A[-3:,0],A[:,0],A[:3,0]],np.ones(5)/5,'same')[3:-3];bm=A[:,2].min();k0=k0-(A[:,2]/bm-1)*k0.max()*.8;bestA=(0,float(k0.argmax()))
    t=np.radians(bestA[1]);u=(xy-cen)@[np.cos(t),np.sin(t)];v=(xy-cen)@[-np.sin(t),np.cos(t)];u0,v0=u.min(),v.min();oc=np.zeros((int(np.ptp(v))+3,int(np.ptp(u))+3),bool);oc[(v-v0+1).astype(int),(u-u0+1).astype(int)]=1;oc=binary_closing(oc,structure=np.ones((3,3)))
    base=float(np.median(gnd(xy[:,0],xy[:,1])));parts=[]
    man=[w for k_,w in WINGS.items() if np.hypot(cen[0]-k_[0],cen[1]-k_[1])<9];man=man[0] if man else None
    if man:
        man=snap(xy,[list(w) for w in man])
        for(mx,mz,mw,md,ma)in man:
            t=np.radians(ma);ca,sa=np.cos(t),np.sin(t);u=(xy[:,0]-mx)*ca+(xy[:,1]-mz)*sa;v=-(xy[:,0]-mx)*sa+(xy[:,1]-mz)*ca;one(u,v,P[:,2]-base,-mw/2,mw/2,-md/2,md/2,np.array([mx,mz]),t,parts,ma)
        blds.append(dict(a=float(man[0][4]),y=round(base,2),x=round(cen[0],1),z=round(cen[1],1),area=int(oc.sum()),parts=parts));continue
    for(t0,t1,s0,s1)in rects(oc):
        U0,U1,V0,V1=s0-1+u0,s1-1+u0,t0-1+v0,t1-1+v0;one(u,v,P[:,2]-base,U0,U1,V0,V1,cen,t,parts,bestA[1])
    if len(P)>150 and parts:
        M=snap(xy,[[p['x'],p['z'],p['w'],p['d'],p['a']]for p in parts]);parts=[]
        for(mx,mz,mw,md,ma)in M:
            t=np.radians(ma);ca,sa=np.cos(t),np.sin(t);u=(xy[:,0]-mx)*ca+(xy[:,1]-mz)*sa;v=-(xy[:,0]-mx)*sa+(xy[:,1]-mz)*ca;one(u,v,P[:,2]-base,-mw/2,mw/2,-md/2,md/2,np.array([mx,mz]),t,parts,ma)
    if parts:blds.append(dict(a=float(bestA[1]),y=round(base,2),x=round(cen[0],1),z=round(cen[1],1),area=int(oc.sum()),parts=parts))
print(len(blds),'buildings');[print(q['x'],q['z'],q['a'],q['y'],q['area'],[tuple(float(p[k]) for k in('a','w','d','ax','hip','e','p','err'))for p in q['parts']])for q in blds]
# --- trees: tops of the crowns over the ground
v=Q[(Q[:,3]==1)&pth.contains_points(Q[:,:2])];hh=v[:,2]-gnd(v[:,0],v[:,1]);v=v[(hh>1.8)&(hh<32)];hh=hh[(hh>1.8)&(hh<32)]
C=np.zeros((H*2,W*2));np.maximum.at(C,(((v[:,1]-Z0)*2).astype(int),((v[:,0]-X0)*2).astype(int)),hh)
bd=distance_transform_edt(~binary_closing(ok,iterations=2))/2
M=gaussian_filter(maximum_filter(C,3),1.7);tr=[];used=np.zeros_like(M,bool)
for(jj,ii)in sorted(np.argwhere((M>2)&(maximum_filter(M,7)==M)).tolist(),key=lambda q:-M[q[0],q[1]]):
    hgt=C[max(0,jj-3):jj+4,max(0,ii-3):ii+4].max();rad=max(2,int(hgt*.17*2))
    if used[jj,ii]or bd[jj,ii]<1.6:continue
    y,x=np.ogrid[-rad:rad+1,-rad:rad+1];y1,y2,x1,x2=max(0,jj-rad),min(H*2,jj+rad+1),max(0,ii-rad),min(W*2,ii+rad+1);used[y1:y2,x1:x2]|=(y*y+x*x<=rad*rad)[y1-jj+rad:y2-jj+rad,x1-ii+rad:x2-ii+rad]
    tr.append((X0+ii/2+.25,Z0+jj/2+.25,hgt))
tr=np.array(tr);print('trees',len(tr),np.percentile(tr[:,2],[5,25,50,75,95,100]))
ROW=[(1741,-1362),(1735,-1380),(1744,-1408),(1761,-1434),(1783,-1451),(1810,-1455.5),(1842,-1448),(1877,-1436),(1932,-1416),(1982,-1397)]
cv=v[:, :2];rows=[];tk=cKDTree(cv);L=0
for a,c in zip(ROW,ROW[1:]):
    l=np.hypot(c[0]-a[0],c[1]-a[1]);q=np.arange(-L%3.4,l,3.4)
    for u in q:
        x,z=a[0]+(c[0]-a[0])*u/l,a[1]+(c[1]-a[1])*u/l;near=tk.query_ball_point((x,z),3.2)
        if near:
            p=v[near];hq=p[:,2]-gnd(p[:,0],p[:,1]);b_=hq.argmax();h_=float(hq.max())
            if 1<h_<7:rows.append((float(p[b_,0]),float(p[b_,1]),h_))
print('row',len(rows),np.median([r[2] for r in rows]) if rows else 0)
json.dump(rows,open('row.json','w'))
def pack(a):
    # each height as its step from the one before, in centimetres; -128 says that a full number follows
    f=a.ravel().astype(int);o=bytearray();p=0
    for v in f:
        k=v-p
        if -128<k<128:o+=int(k).to_bytes(1,'little',signed=True)
        else:o+=b'\x80'+int(v).to_bytes(2,'little',signed=True)
        p=v
    return base64.b64encode(bytes(o)).decode()
json.dump(dict(x0=1236,z0=-1667,s=S,nx=nx,nz=nz,g=pack(cm),b=blds,t=[[round(x,1),round(z,1),round(h,1)]for x,z,h in tr.tolist()],reg=REG),open('ext.json','w'))
np.save('G.npy',G)

