import numpy as np,json,base64,glob,re,random
from PIL import Image
from matplotlib.path import Path
from scipy.ndimage import gaussian_filter,map_coordinates
from rects import rects
random.seed(5);D=np.load('dem.npz');H,Sd=gaussian_filter(D['H'],.9),gaussian_filter(D['S'],.9)
def raw(x,z):
    sc=np.ndim(x)==0;x=np.atleast_1d(np.asarray(x,float));z=np.atleast_1d(np.asarray(z,float));a=map_coordinates(H,[(z+2580)/2,(x+420)/2],order=1,mode='nearest');b=map_coordinates(Sd,[(z+1286)/2,(x+404)/2],order=1,mode='nearest');k=np.clip((z+1280)/20,0,1);o=a*(1-k)+b*k;return float(o[0]) if sc else o
REG=[(-395,-2412),(-384,-2437)]
SRC='../billionaire-places/bay2/';A=json.load(open(SRC+'around.json'))
bur=[r for r in A['r'] if r['n']=='W Burleigh Ave'][0]['p'];bur=sorted((p[0],p[1]) for p in bur);print('burleigh',bur[0],bur[len(bur)//2],bur[-1])
REG+=[p for p in bur if -380<p[0]<1180][::3]+[(1184,bur[-1][1]),(1184,-1702),(1080,-1690),(1034,-1692),(985,-1738),(297,-1738),(297,-884),(-133,-884),(-133,-866),(-395,-866)]
S=4;x0,z0=-400,-2560;nx=(1188-x0)//S+1;nz=(-864-z0)//S+1;gx,gz=np.meshgrid(x0+S*np.arange(nx),z0+S*np.arange(nz));T=raw(gx,gz)
NW=Path([(300,-1734),(1190,-1734),(1190,-860),(300,-860)]);REGP=Path(REG)
off=~REGP.contains_points(np.c_[gx.ravel(),gz.ravel()],radius=0).reshape(gx.shape)
from scipy.ndimage import distance_transform_edt as E
d,ii=E(off,return_indices=True);far=E(off)>3.5;cm=np.round(T*50).astype(int);cm[far]=0  # 2 cm steps
def pack(a):
    o=bytearray();p=0
    for v in a.ravel().tolist():
        k=v-p;o+=int(k).to_bytes(1,'little',signed=True) if -128<k<128 else b'\x80'+int(v).to_bytes(2,'little',signed=True);p=v
    return base64.b64encode(bytes(o)).decode()
txt=open('all.txt').read().split('\n')
def dec(s):
    o=[];x=z=0
    for q in s.split():a,b=map(int,q.split(','));x+=a;z+=b;o.append((x/10,z/10))
    return o
OSM=[dec(s) for s in txt[0].split('|')]
# newer homes, read off the 2023 aerial by eye: x, z, wide, deep, turned
EYE='''176.6 -2434.6 20 17 0|169.6 -2403 27 32 0|178.7 -2345.5 36 10 -20|211.5 -2177.5 32 21 0|250 -2176 32 21 0|286 -2176 32 21 0|-308 -2032.6 18 24 10|-204.5 -2000 24 28 35|-103 -2031 21 24 10|-10 -2029 27 20 20|-3.7 -1995 27 20 25|185.7 -2029 22 25 20|196.5 -1993.4 25 21 15|389.4 -2392 24 20 5|447.4 -2324 22 23 -15|452.7 -2299.3 30 21 -30|479.6 -2279.5 25 19 25|514.5 -2282 19 26 -30|545.6 -2290 19 27 15|454.3 -2384 27 19 30|386.7 -2304.7 25 16 -20|387.2 -2273 27 16 0|391 -2220.4 20 16 -5|392 -2187 22 18 -15|390.5 -2153.3 23 18 0|390.5 -2125.4 23 19 0|358.8 -2084.6 17 18 0|715.7 -2113 21 21 0|551 -2210.8 27 23 -20|533.2 -2087.9 25 23 30|424.3 -2031 17 26 -25|259.5 -2027 27 23 35|290 -2034 23 19 30|255.8 -1995 23 23 15|521.4 -1992.3 20 22 35|-185.7 -1903.4 28 16 40|44 -1902.3 25 23 30|191 -1926.5 21 27 -15|241.8 -1898 16 25 10|-331 -1808.4 20 22 -20|12.9 -1754 27 23 0|153.5 -1753 25 19 40|156 -1713 25 17 40|-139 -1693 18 23 0|69.3 -1696.8 21 24 0|94.5 -1699.4 25 24 -15|46.2 -1680.7 25 20 30|48.9 -1643 24 19 20|54.2 -1612.5 27 20 25|48.9 -1581.4 21 22 0|54.2 -1546 26 19 20|48 -1517 22 22 -30|50 -1486 22 18 8|261 -1925 21 21 30|503.7 -1966.7 27 20 35|464.5 -1922 22 26 -20|304 -1755.8 24 22 -45|419 -1757.4 25 24 0|678 -1820 26 32 -8|-331.3 -1209 20 17 40|-253 -1250 14 10 0|-264.6 -1214 22 16 0|-324.5 -1165 25 19 40|-190.6 -1200.6 20 23 0|-108 -1257.5 14 11 0|-90.8 -1224.5 21 15 40|-11 -1248.4 13 11 0|11.7 -1218.8 20 13 0|3 -1196.6 27 18 5|-338.7 -1078 19 24 0|-246.4 -1106.6 25 20 0|-263.5 -1087 11 11 -10|-96.5 -1083.8 21 21 0|-35.6 -1114 12 10 0|3.2 -1092.3 19 30 40|110.3 -1122.5 19 16 -20|84.6 -1086 17 11 0|225.4 -1173.8 23 20 40|175.8 -1139 13 9 -10|225.4 -1079.8 19 21 15|-260 -971.5 17 30 0|-179 -947 23 20 0|-95.4 -932.8 21 19 30|6 -1004 19 26 20|10.6 -924 14 30 5|205.4 -1000 25 17 -30|208.3 -934 19 25 0|28.8 -1354.4 25 16 0|69.8 -1354.4 20 17 0|100.6 -1354 26 17 0|133 -1351.6 25 18 0|165.6 -1351 23 18 -15|198 -1361 23 20 -30|227 -1387.5 26 20 -35|283.5 -1368.7 25 23 -35|49 -1427 24 22 40|73 -1413 25 22 35|137 -1411 20 22 0|166 -1423 24 23 35|191 -1439 25 21 -30|212 -1459 26 18 -25|222 -1486 24 24 -5|290 -1436 25 24 -25|250 -1405 27 22 -30|-204.8 -1327.6 9 7 0|-149.7 -1678 9 9 0'''
EY=[tuple(map(float,q.split())) for q in EYE.split('|')]
def poly(x,z,w,h,a):
    r=np.radians(a);c,s=np.cos(r),np.sin(r);return[(x+u*c-v*s,z+u*s+v*c) for u,v in((-w/2,-h/2),(w/2,-h/2),(w/2,h/2),(-w/2,h/2))]
MEAD=Path([(822,-2484),(1184,-2484),(1184,-1690),(985,-1745),(925,-1815),(880,-1868),(835,-1905),(822,-1916)])
inR=lambda x,z:REGP.contains_point((x,z)) and not MEAD.contains_point((x,z))
V='aerial/' # six pictures of the 2023 aerial, looked at for roof colors only, not kept here
VW=[('1798750526576',-410,-2470,650),('1798750528238',230,-2470,650),('1798750529770',-410,-2000,650),('1798750531264',230,-2000,650),('1798750585817',-390,-1400,690),('1798750674180',-20,-1720,650)]
IM=[(np.asarray(Image.open(glob.glob(V+k+'*')[0]).convert('RGB')).astype(float),a,b,w/1211) for k,a,b,w in VW]
def color(x,z,P):
    for im,a,b,k in IM:
        i,j=(x-a)/k,(z-b)/k
        if 12<i<1199 and 12<j<896:
            c=im[int(j)-7:int(j)+8,int(i)-7:int(i)+8].reshape(-1,3);l=c.sum(1);c=c[(l>=np.percentile(l,45))&(l<=np.percentile(l,92))];m=np.median(c,0);g_=m.mean();m=np.array([1.03,1.,.95])*(g_+(m-g_)*np.array([.75,.75,.45]))*.9;
            return '#%02x%02x%02x'%tuple(int(v) for v in np.clip(m*.92,40,215))
    return '#4d5054'
def home(P,ang=None):
    P=np.array(P);c=P.mean(0)
    if ang is None:
        e=np.roll(P,-1,0)-P;l=np.hypot(*e.T);a=np.degrees(np.arctan2(e[:,1],e[:,0]))%90;b=np.array([[(l*(np.minimum(abs(a-t),90-abs(a-t))<3)).sum(),t] for t in range(90)]);t=b[b[:,0].argmax(),1];w_=(a-t+45)%90-45;m_=abs(w_)<4;t=t+(w_[m_]*l[m_]).sum()/l[m_].sum();t=(t+45)%90-45;ang=t
    r=np.radians(ang);ca,sa=np.cos(r),np.sin(r);U=(P-c)@np.array([[ca,-sa],[sa,ca]]);u0,v0=U.min(0);w,h=np.ptp(U,0);q=.5;ii,jj=np.meshgrid(np.arange(int(w/q)+1),np.arange(int(h/q)+1));o=Path(U).contains_points(np.c_[u0+(ii.ravel()+.5)*q,v0+(jj.ravel()+.5)*q]).reshape(ii.shape)
    k=2 if max(o.shape)>50 else 1;oo=o[::k,::k];R=rects(oo);out=[]
    for(t0,t1,s0,s1) in R:
        s=q*k;W,Dp=(s1-s0)*s,(t1-t0)*s;u,v=u0+(s0+s1)/2*s,v0+(t0+t1)/2*s
        if min(W,Dp)<2.6:continue
        out.append([c[0]+u*ca-v*sa,c[1]+u*sa+v*ca,W,Dp,float(ang)])
    return sorted(out,key=lambda p:-p[2]*p[3])[:4]
RD=[(5 if (np.mean([q[1] for q in r['p']])<-2480 or(np.mean([q[1] for q in r['p']])<-1690 and np.mean([q[0] for q in r['p']])<800)) else 3.8,r['n'],[q[:2] for q in r['p']]) for r in A['r'] if 'Burleigh' not in r['n'] and '48th' not in r['n'] and 'Washington' not in r['n']]
RD.append((3.8,'',[(-139,-1262),(-139,-1156),(-140,-866)]))
def closest(x,z,rd=None):
    rd=rd or RD
    b=(1e9,)
    for w,n,P in rd:
        for a,c in zip(P,P[1:]):
            dx,dz=c[0]-a[0],c[1]-a[1];t=max(0,min(1,((x-a[0])*dx+(z-a[1])*dz)/((dx*dx+dz*dz)or 1)));X,Z=a[0]+dx*t,a[1]+dz*t;d=np.hypot(X-x,Z-z)
            if d<b[0]:b=(d,X,Z,w,n)
    return b
B=[];WAY=[];CEN=[]
for src,L in(('o',OSM),('e',EY)):
    for q in L:
        P=home(q) if src=='o' else None
        if src=='e':
            x,z,w,h,a=q;ang=((a+45)%90)-45;sw=round((a-ang)/90)%2;w,h=(h,w) if sw else(w,h)
            if w*h>330 and w*h<520:  # an L: a garage wing set forward
                f=.62;r=np.radians(ang);sg=random.choice((-1,1));P=[[x,z,w,h*f,ang]];d=closest(x,z);v=(d[1]-x)*-np.sin(r)+(d[2]-z)*np.cos(r);sv=1 if v>0 else -1;P[0][0]+=np.sin(r)*sv*h*.17;P[0][1]-=np.cos(r)*sv*h*.17;u,vv=sg*w*.26,sv*h*.28;P.append([x+u*np.cos(r)-vv*np.sin(r),z+u*np.sin(r)+vv*np.cos(r),w*.44,h*.44,ang])
            else:P=[[x,z,w,h,ang]]
        if not P:continue
        x,z=P[0][:2]
        if not inR(x,z) or any(np.hypot(x-c[0],z-c[1])<min(9,c[2]) for c in CEN):continue
        tot=sum(p[2]*p[3] for p in P);CEN.append((x,z,.4*tot**.5))
        plex=tot>480 and x>120 and x<365 and z<-2110 and z>-2300;two=not plex and tot>150 and random.random()<.38;hip=random.random()<.4
        g=[]
        for p in P:
            r=np.radians(p[4]);u,v=np.meshgrid(np.linspace(-.5,.5,7)*p[2],np.linspace(-.5,.5,7)*p[3]);g+=list(raw(p[0]+u*np.cos(r)-v*np.sin(r),p[1]+u*np.sin(r)+v*np.cos(r)).ravel())
        y=max(np.median(g),max(g)-.55)+.12;pt=[]
        for i,p in enumerate(P):
            small=p[2]*p[3]<75;e=2.7 if tot<110 else 3.2 if plex else 5.7 if two and i==0 else 3.1;ax=1 if p[2]>p[3] else 0;span=min(p[2],p[3]);pit=min(.55,4.2/(span/2));pt.append([round(p[0],1),round(p[1],1),round(p[2],1),round(p[3],1),round(p[4],1),0 if p[2]>=p[3] else 1,1 if (hip or plex) and tot>110 else 0,e,round(pit,2)])
        B.append(dict(y=round(float(y),2),c=color(x,z,P),p=pt))
        if tot<105:continue
        # the way out: from the front closest to the street, straight to it
        best=None;fr=[]
        for i,p in enumerate(P):
            r=np.radians(p[4])
            for u,v,w,nx_,nz_ in((0,p[3]/2,p[2],-np.sin(r),np.cos(r)),(0,-p[3]/2,p[2],np.sin(r),-np.cos(r)),(p[2]/2,0,p[3],np.cos(r),np.sin(r)),(-p[2]/2,0,p[3],-np.cos(r),-np.sin(r))):
                if w<5.4:continue
                X=p[0]+u*np.cos(r)-v*np.sin(r);Z=p[1]+u*np.sin(r)+v*np.cos(r)
                if any(abs((X+nx_*1.5-o_[0])*np.cos(r)+(Z+nz_*1.5-o_[1])*np.sin(r))<o_[2]/2 and abs(-(X+nx_*1.5-o_[0])*np.sin(r)+(Z+nz_*1.5-o_[1])*np.cos(r))<o_[3]/2 for k_,o_ in enumerate(P) if k_!=i):continue
                d=closest(X,Z);
                if d[0]>140:continue
                c=((d[1]-X)*nx_+(d[2]-Z)*nz_)/(d[0]or 1);sc=d[0]+26*(1-c)+(0 if w<10 else 3)
                if best is None or sc<best[0]:best=(sc,X,Z,nx_,nz_,d,w)
        if best is None:continue
        _,X,Z,nx_,nz_,d,w=best;f=max(0,d[0]-d[3]+.3)/(d[0]or 1);E1=(X+(d[1]-X)*f,Z+(d[2]-Z)*f);l=np.hypot(E1[0]-X,E1[1]-Z)
        if l<2:continue
        pts=[(X-nx_*.3,Z-nz_*.3),(X+nx_*min(6,l*.35),Z+nz_*min(6,l*.35)),E1] if l>9 else [(X-nx_*.3,Z-nz_*.3),E1]
        WAY.append(['pad' if l<48 or random.random()<.35 else 'rock',round(min(11 if plex else 6.2,w-.6),1) if l<48 else 3.8,[[round(a,1),round(b,1)] for a,b in pts]])
print(len(B),'homes',sum(len(b['p']) for b in B),'parts',len(WAY),'ways')
# the lake: where the ground meets the water
import matplotlib;matplotlib.use('Agg');import matplotlib.pyplot as plt
Hs=gaussian_filter(np.where(np.isnan(H),9,H),1);cs=plt.contour(-420+2*np.arange(815),-2580+2*np.arange(665),Hs,[.62]);seg=max((s for s in cs.allsegs[0]),key=lambda s:0.5*abs(np.dot(s[:-1,0],s[1:,1])-np.dot(s[1:,0],s[:-1,1])));P=[seg[0]]
for p in seg[1:]:
    if np.hypot(*(p-P[-1]))>5:P.append(p)
P=np.array(P)
for _ in range(2):P=(np.roll(P,1,0)+2*P+np.roll(P,-1,0))/4
A2=.5*np.sum(P[:,0]*np.roll(P[:,1],-1)-np.roll(P[:,0],-1)*P[:,1]);P=P if A2>0 else P[::-1];print('lake',len(P),abs(A2)/1e4,'ha',P.min(0),P.max(0));LK=Path(P)
# docks: where their outer ends show in the aerial
DK=dict(a=(230,-2470,'530,193 570,180 601,185 663,190 712,190 771,185 820,212 843,233 840,270 492,263 489,220 712,335 838,378 826,497 818,562 818,608 826,710 835,748 825,840 815,892 647,540 540,555 507,547 486,568 483,603 488,630 503,640 522,640 620,637 175,888'),b=(-410,-2000,'230,37 213,77 295,85 206,187 228,328 247,370 285,377 333,382 392,380 502,375 562,362 628,362 721,375 801,382 880,378 583,60 591,96 591,143 666,91 768,243 865,253 950,38 962,95 1040,92 1053,188 1060,38 1046,360 1102,585 940,637 938,731'),c=(230,-2000,'140,92 222,110 238,185 132,180 653,37 560,125 825,15 824,193 830,230 825,262 792,275 705,295 632,313 543,340 483,357 389,375 303,362 260,340 157,333 68,420 133,600 227,628 321,635 350,642 342,735'),d=(-20,-1720,'375,65 215,117 212,209 340,465 305,490'))
dk=[];mid=(P+np.roll(P,-1,0))/2;tn=np.roll(P,-1,0)-P;tn/=np.hypot(*tn.T)[:,None];nn=np.c_[-tn[:,1],tn[:,0]]
for a,b,s in DK.values():
    for q in s.split():
        i,j=map(int,q.split(','));x,z=a+i*650/1211,b+j*650/1211;k=np.hypot(mid[:,0]-x,mid[:,1]-z).argmin();m,n=mid[k],nn[k]
        if not LK.contains_point(m+n*3):n=-n
        l=float(np.clip((np.array([x,z])-m)@n+1.5,6.5,12));
        if any(np.hypot(m[0]-e[0],m[1]-e[1])<7 for e in dk):continue
        dk.append([round(m[0],1),round(m[1],1),round(float(np.degrees(np.arctan2(n[0],n[1])))),round(l,1)])
print(len(dk),'docks')
# trees
ev=[tuple(map(int,q.split(','))) for q in txt[2].split()] if len(txt)>2 else [];ev=[p for p in ev if len(p)==2]
bl=np.array([(p[0],p[1],p[2]/2,p[3]/2,np.radians(p[4])) for b in B for p in b['p']])
def free(x,z,pad=1.5):
    c,s=np.cos(bl[:,4]),np.sin(bl[:,4]);u=abs((x-bl[:,0])*c+(z-bl[:,1])*s);v=abs(-(x-bl[:,0])*s+(z-bl[:,1])*c);return not((u<bl[:,2]+pad)&(v<bl[:,3]+pad)).any()
T_=[];occ={}
def tree(x,z,h,e,gap=2.6,pad=1.6):
    if abs(z+2053)<10 and 735<x<835:return
    if not inR(x,z) or LK.contains_point((x,z)) or not free(x,z,pad) or raw(x,z)<.9 and z<-1500 and x>-300:return
    k=(int(x//6),int(z//6))
    for a in(-1,0,1):
        for b in(-1,0,1):
            for q in occ.get((k[0]+a,k[1]+b),()):
                if np.hypot(q[0]-x,q[1]-z)<gap:return
    occ.setdefault(k,[]).append((x,z));T_.extend([round(x*10),round((z+2600)*10),round(h*10)*(-1 if e else 1)])
R=random.random
for x,z in ev:
    near=np.hypot(bl[:,0]-x,bl[:,1]-z).min();tree(x,z,(5+4*R()) if near>22 else 2.6+2.2*R(),1,3.2)
def row(P,q,h,e):
    for a,b in zip(P,P[1:]):
        n=int(np.hypot(b[0]-a[0],b[1]-a[1])/q)
        for i in range(n+1):tree(a[0]+(b[0]-a[0])*i/n+R()*.8-.4,a[1]+(b[1]-a[1])*i/n+R()*.8-.4,h*(.85+.3*R()),e,2)
row([(800,-2458),(800,-1862)],4.2,6.2,1);row([(364,-2440),(364,-2108)],4.6,5.5,1);row([(131,-2293),(360,-2293)],6.5,3.6,1);row([(128,-2268),(128,-2095)],5,5,1);row([(-383,-2400),(-383,-2085)],4.5,7,1);row([(-378,-2082),(-95,-2084)],4.4,7,1);row([(-376,-2035),(-376,-1765)],13,4,1);row([(-378,-1666),(4,-1668)],6.5,8.5,0)
row([(133,-1420),(296,-1330)],9,4,1)
for x,z in((-225,-1645),(-219,-1641),(-70,-1640),(-62,-1636),(-76,-1634),(-225,-1583),(-170,-1585),(-135,-1583),(-130,-1590)):tree(x,z,13+4*R(),0)
W=[([(-365,-2400),(-300,-2395),(-170,-2260),(-190,-2195),(-250,-2255),(-355,-2325)],90),([(-125,-2355),(-60,-2345),(35,-2235),(125,-2205),(125,-2085),(-40,-2078),(-140,-2130),(-115,-2230)],430),([(-60,-2445),(20,-2450),(15,-2370),(-50,-2400)],40),([(-388,-1500),(4,-1500),(4,-1330),(255,-1318),(262,-1230),(262,-890),(-388,-890)],1500),([(300,-1),(301,-1),(301,0)],0)]
for P_,n in W:
    pp=Path(P_);a,b=np.min(P_,0),np.max(P_,0);c=0;i=0
    while c<n and i<n*9:
        i+=1;x,z=a[0]+(b[0]-a[0])*R(),a[1]+(b[1]-a[1])*R()
        if not pp.contains_point((x,z)):continue
        dn=.5+.5*np.sin(x*.031+1.7*np.sin(z*.023))*np.cos(z*.027);
        if R()>.35+.65*dn or closest(x,z)[0]<7 or np.hypot(bl[:,0]-x,bl[:,1]-z).min()<(17 if R()<.8 else 11):continue
        m=len(T_);tree(x,z,9+9*R(),0,4.2);c+=len(T_)>m
for b in B:
    if sum(p[2]*p[3] for p in b['p'])<110:continue
    for _ in range(2):
        t=R()*6.28;q=b['p'][0];r=13+9*R();x,z=q[0]+np.cos(t)*r,q[1]+np.sin(t)*r
        if closest(x,z)[0]>8:tree(x,z,3.2+3.4*R(),R()<.3,4)
print(len(T_)//3,'trees',sum(1 for i in range(2,len(T_),3) if T_[i]<0),'evergreen')
J=dict(x0=x0,z0=z0,s=S,nx=nx,nz=nz,reg=[[round(a,1),round(b,1)] for a,b in REG],g=pack(cm),b=B,d=WAY,t=T_,lake=[[round(float(a),1),round(float(b),1)] for a,b in P],k=dk)
json.dump(J,open('../bay-southbay/survey.json','w'),separators=(',',':'))
from PIL import ImageDraw
k=1.0;o=Image.new('RGB',(1600,1710),(30,40,30));dr=ImageDraw.Draw(o);f=lambda x,z:((x+400)*k,(z+2570)*k);hs=np.clip((T-0)/6*200,0,255).astype(np.uint8);o.paste(Image.fromarray(hs).resize((nx*4,nz*4)).convert('RGB'),(0,10))
dr.polygon([f(*p) for p in P],fill=(20,50,110))
for w,n,q in RD:dr.line([f(*p) for p in q],fill=(230,230,90),width=int(2*w))
for a,w,q in WAY:dr.line([f(*p) for p in q],fill=(255,140,0),width=4)
for b in B:
    for p in b['p']:dr.polygon([f(*c) for c in poly(*p[:5])],fill=b['c'],outline=(255,60,60))
for i in range(0,len(T_),3):x,z=f(T_[i]/10,T_[i+1]/10-2600);dr.ellipse([x-2,z-2,x+2,z+2],fill=(0,160,255) if T_[i+2]<0 else (60,220,60))
for x,z,a,l in dk:r=np.radians(a);dr.line([f(x,z),f(x+np.sin(r)*l,z+np.cos(r)*l)],fill=(255,255,255),width=3)
dr.line([f(*p) for p in REG+[REG[0]]],fill=(255,0,255),width=2);o.save('sb.jpg',quality=80)
