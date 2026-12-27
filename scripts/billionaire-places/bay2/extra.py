# second step after layout.py: walking loop, footbridge, fresh water, sand trap, swim cove, high road out
import json,math,heapq,numpy as np,sys
from shapely.geometry import *
from shapely.ops import unary_union,substring
L=json.load(open(sys.argv[1]));w=Polygon(L['water']).buffer(0)
# full road, path and shoulder all the way across the west end: the lake starts 10 m from the road's middle, and only the tunnel goes under
_r=LineString(L['streets'][26]);_w=_r.intersection(box(-1200,-352,-862,0)).buffer(10,cap_style=2);_f=L['fb'];_c,_s=math.cos(_f[2]),math.sin(_f[2]);_lw=lambda X,Z:(_f[0]+_c*X+_s*Z,_f[1]-_s*X+_c*Z)
w=w.difference(_w);w=max(getattr(w,'geoms',[w]),key=lambda g:g.area).buffer(-3).buffer(3)
w=w.union(Polygon([_lw(30,-3),_lw(30,3),_lw(-20,3),_lw(-26,4.2),_lw(-26,-4.2),_lw(-20,-3)]));w=Polygon(max(getattr(w,'geoms',[w]),key=lambda g:g.area).exterior)
_n=int(w.length/3);L['water']=[[round(q.x,1),round(q.y,1)] for q in [w.exterior.interpolate(i*w.length/_n) for i in range(_n)]]
S=Polygon(L['site']).buffer(0);SHL=LineString(L['line'])
L['lots']=[l for l in L['lots'] if not(l[0]<-170 and 78<l[1]<130)] # one lot becomes the east landing of the footbridge
R=lambda c:[[round(x,1),round(y,1)] for x,y in c]
def off(c,d): # same side everywhere: opposite the street lamps
    c=np.array(c,float);l=LineString(c);n=int(l.length/8)+1;p=np.array([l.interpolate(i*l.length/n).coords[0] for i in range(n+1)]);t=np.gradient(p,axis=0);t/=np.linalg.norm(t,axis=1)[:,None]
    return [tuple(q) for q in p+np.stack([t[:,1],-t[:,0]],1)*d]
# the two homes on the bay end share the last stretch of their private lane
_a=[l for l in L['lots'] if l[3] and abs(l[0]-18)<14 and abs(l[1]-125)<16];_b=[l for l in L['lots'] if not l[3] and 0<l[0]<60 and 130<l[1]<190]
if _a and _b:_b[0][6],_b[0][7]=_a[0][6],_a[0][7]
s=L['streets'];nt=off(s[0],6);we=off(s[20],6);r1=off(s[26],5.7);sb=off(s[1],6);ea=off([(1211,-784),(1211,s[2][-1][1])],-6.2)
WL,EL=(-303,101),(-181,99)
# the trail crosses the road at the left-hand bend, then follows the inside of the river-side road around to the footbridge
def smooth(c,n=70):
    c=np.array(c,float);d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(c,axis=0),axis=1))]
    t=np.linspace(0,d[-1],n);q=np.stack([np.interp(t,d,c[:,k]) for k in(0,1)],1)
    for _ in range(14):q[1:-1]=(q[:-2]+2*q[1:-1]+q[2:])/4
    return [tuple(p) for p in q]
r1=[p for p in r1 if p[0]<-699];ri=[p for p in off(s[27],-9.2)[::-1] if -692<p[0]<-376]
ri=smooth([(-694,-129),(-694,-112),(-693,-104)]+ri+[(-366,51),(-361,60)],240)
L['cross']=[[-694,-123.4,round(math.pi/2,3)],[-355,68,round(math.atan2(18,14),3)]]
fin=smooth([(-361,60),(-349,77),(-337,91),(-322,99),(-312,101),WL],40)
paths=[ea,[p for p in sb if not(p[0]<-60 and p[1]<104)]+[(-140,96),EL],fin,r1+ri,we,nt]
L['walk']=[R(fin)]
# more twin homes on the river side of the park road: two by the bridge end, and three evenly spaced where there was one
R2=LineString(s[27]);INT=Polygon(list(SHL.coords)+[(1400,760),(1400,-1400),(-1000,-1400)]).buffer(0);pr=lambda p:R2.project(Point(p));tw=L['twin']
XT=[]
def twin(q,DD=31.5,k=1):
    a=R2.interpolate(q-12);b=R2.interpolate(q+12);m=R2.interpolate(q);d=(b.x-a.x,b.y-a.y);n=math.hypot(*d);o=(d[1]/n,-d[0]/n);o=o if o[1]>0 else(-o[0],-o[1])
    p=(m.x+o[0]*(DD+4),m.y+o[1]*(DD+4));u=(-o[1],o[0]);V0=3*k+25.25*(1-k);B=Polygon([(p[0]+u[0]*k-o[0]*v,p[1]+u[1]*k-o[1]*v) for k,v in[(-13,V0),(13,V0),(13,25),(-13,25)]])
    if k<1:XT.append(Polygon([(p[0]+u[0]*e-o[0]*v,p[1]+u[1]*e-o[1]*v) for e,v in[(-16.5,V0-3),(16.5,V0-3),(16.5,25),(-16.5,25)]]))
    print('twin at',[round(c) for c in p],'inside line m',round(SHL.distance(B),1) if INT.contains(B) else 'OUT','to site edge',round(S.exterior.distance(B),1),S.contains(B))
    return [round(p[0],1),round(p[1],1),round(math.atan2(-o[0],-o[1]),4),0,1,DD,round(m.x,1),round(m.y,1),k]
q0,q3,qT=pr(tw[0][6:8]),pr(tw[3][6:8]),pr((-676.7,-77.6));lo,hi=q3+15.4,qT-20.6;g=(hi-lo-3*30)/4;print('twin gaps',round(g,1),'q',q0,q3,qT)
L['twin']=[twin(q0-62.5,k=.72),twin(q0-31.5,k=.85)]+tw[:4]+[twin(lo+g*(k+1)+30*k+15,k=[.75,.75,1][k]) for k in range(3)]
S=S.union(unary_union(XT)).buffer(9).buffer(-9);S=Polygon(S.exterior)
for x in XT:print('yard to line m',round(SHL.distance(x),1),'inside',S.contains(x))
L['loop']=[R(LineString(p).simplify(.25).coords) for p in paths];L['foot']=[list(WL),list(EL)]
tot=sum(LineString(p).length for p in paths)+math.dist(WL,EL)
L['spur']=[R(p) for p in [[(862,-778),(862,-664)],smooth([(-368,-20),(-358,-2),(-354.5,18),(-356,40),(-362,56)],30)]]
L['miles']=round(tot/1609.34,1)
# the corner by the boat entrance: build it out to a rock bank so raw ground does not poke up there
INS=Polygon(list(SHL.coords)+[(1400,760),(1400,-1400),(-1000,-1400)]).buffer(0);Z=Polygon(L['zone']).buffer(0);O=Polygon(L['out']).buffer(0)
wd=Polygon([(-197,118),(-150,115),(-120,120),(-92,160),(-84,205),(-120,215),(-160,200),(-197,178)])
add=wd.intersection(INS.buffer(-12)).difference(w.buffer(1)).difference(Z.buffer(-6));add=add.buffer(-2).buffer(2)
S2=S.union(add).buffer(2).buffer(-2);S2=Polygon(max(getattr(S2,'geoms',[S2]),key=lambda g:g.area).exterior)
S2=S2.difference(w.intersection(box(-215,128,-180,200)).buffer(.5));S2=max(getattr(S2,'geoms',[S2]),key=lambda g:g.area);S=Polygon(S2.exterior).simplify(.4)
O=O.union(wd.difference(S).difference(Z).buffer(.8)).buffer(1).buffer(-1);O=max(getattr(O,'geoms',[O]),key=lambda g:g.area)
L['site']=R(S.exterior.coords[:-1]);L['out']=R(O.exterior.coords[:-1]);_i=S.buffer(-14);L['inn']=[R(g.exterior.coords) for g in getattr(_i,'geoms',[_i])];print('corner added m2',round(add.area),'site past line',round(S.difference(INS).area))
# fresh water
dx=lambda z:18*math.sin(z/105);bub=[]
for x in [674,498]+[218-176*k for k in range(6)]:
    z=[z for z in range(-800,-330,2) if w.contains(Point(x+dx(z),z))]
    if z:bub.append([round(x+dx(z[0]+34)),z[0]+34])
for x in [1119-191.5*k for k in range(7)]:
    z=[z for z in range(-140,520,2) if w.contains(Point(x+(0 if x>1100 else dx(z)),z))]
    if z:bub.append([round(x+(0 if x>1100 else dx(z[-1]-36))),z[-1]-36])
L['bub']=bub;OUT=[bub[8],[858,-560],bub[0]];L['outlet']=OUT
g5=5;x0,z0,x1,z1=w.bounds;import cv2
W=int((x1-x0)/g5)+4;H=int((z1-z0)/g5)+4;g=np.zeros((H,W),np.uint8);cv2.fillPoly(g,[np.int32([[(x-x0)/g5+1,(z-z0)/g5+1] for x,z in w.exterior.coords])],1);g[0]=g[-1]=0;g[:,0]=g[:,-1]=0
def D(P):
    d=np.full((H,W),1e9);q=[];ys,xs=np.nonzero(g)
    for x,z in P:
        i=np.argmin((ys-(z-z0)/g5-1)**2+(xs-(x-x0)/g5-1)**2);d[ys[i],xs[i]]=0;q.append((0,ys[i],xs[i]))
    while q:
        c,y,x=heapq.heappop(q)
        if c>d[y,x]:continue
        for a in(-1,0,1):
            for b in(-1,0,1):
                if (a or b) and g[y+a,x+b]:
                    n=c+g5*math.hypot(a,b)
                    if n<d[y+a,x+b]-1e-6:d[y+a,x+b]=n;heapq.heappush(q,(n,y+a,x+b))
    v=d[(g>0)&(d<1e8)];return v.max(),(v>1000).mean()
M=[(-240,150),L['fb'][:2]];print('before',D(M),'after',D(M+OUT))
from itertools import combinations
c=[(D(M+[[858,-560],bub[8]]+list(q))[0],q) for q in combinations(bub[9:]+bub[:4],2)];c.sort(key=lambda a:a[0]);OUT=[[858,-560],bub[8]]+[list(b) for b in c[0][1]]
L['outlet']=OUT;AF=D(M+OUT);print('final',AF,OUT)
# pump house on the river side of the street, in the gap between lots
hm=[]
for l in L['lots']:
    n=(math.sin(l[2]),math.cos(l[2]));t=(n[1],-n[0]);q=lambda u,v:(l[0]+t[0]*u+n[0]*v,l[1]+t[1]*u+n[1]*v);hm.append(Polygon([q(-16,0),q(16,0),q(16,l[5]),q(-16,l[5])]))
U=unary_union(hm);SB=LineString(s[1]);best=None
for x in range(700,1100,3):
    for z in range(420,640,3):
        c=Point(x,z);r=box(x-9,z-7,x+9,z+7)
        if S.buffer(-3).contains(r) and r.distance(U)>3 and SB.distance(r)>5 and SB.distance(r)<16 and z>SB.interpolate(SB.project(c)).y:
            k=c.distance(LineString(L['bank']));best=min(best or (9e9,),(k,x,z))

if not best:
    for x in range(860,960,3):
        c=SB.interpolate(SB.project(Point(x,500)));r=box(c.x-8,c.y+9,c.x+8,c.y+21)
        if r.distance(U)>6 and r.distance(SHL)>25:best=min(best or (9e9,),(-r.distance(U),c.x,c.y+15))
print('pump',best,S.contains(Point(best[1:])),'to line',SHL.distance(Point(best[1:])));print('road clear of water m',round(LineString(L['streets'][26]).difference(Point(L['fb'][:2]).buffer(6)).distance(w),1));L['pump']=[best[1],best[2]]
wx=[x for x in range(-1090,-780,2) if w.contains(Point(x,-345))];L['rope']=[wx[0]+3,wx[-1]-3,-345]
L['cw']=[c for c in L['cw'] if math.dist(c,L['pump'])>34]
LP=unary_union([LineString(p).buffer(1.5) for p in L['loop']]);print('trail on road m2',round(unary_union([LineString(ri[14:-4]).buffer(1.7)]).intersection(unary_union([LineString(s[26]),LineString(s[27])]).buffer(4.2)).area));print('loop miles',tot/1609.34,'outside site m2',round(LP.difference(S).area),'in water',round(LP.intersection(w).area),'on lots',round(LP.intersection(U).area),'past line',round(LP.difference(Polygon(list(SHL.coords)+[(1400,760),(1400,-1400),(-1000,-1400)]).buffer(0)).area),'bridge to line',round(LineString([WL,EL]).distance(SHL),1))
bad=LP.difference(S);print('out at',[ [round(c) for c in q.centroid.coords[0]]+[round(q.area)] for q in getattr(bad,'geoms',[bad]) if q.area>1]);ww=LP.intersection(w);print('water at',[[round(c) for c in q.centroid.coords[0]]+[round(q.area)] for q in getattr(ww,'geoms',[ww]) if q.area>1]);bl=LP.intersection(U);print('lots at',[[round(c) for c in q.centroid.coords[0]]+[round(q.area)] for q in getattr(bl,'geoms',[bl]) if q.area>2][:20])
print('homes',len(L['lots']),'front',sum(l[3] for l in L['lots']),'cove',sum(1 for l in L['lots'] if l[3] and l[0]<-770 and l[1]<-345),'dead ends',len(bub),bub,'rope',L['rope'])
# cottonwoods kept around the bay end and the footbridge corner, wherever the aerial photo shows woods and nothing is built
import random;random.seed(9);wd=np.load(sys.argv[3] if len(sys.argv)>3 else 'plan/wood.npy');NO=unary_union([U.buffer(2),w.buffer(18),LP.buffer(5)]+[LineString(r).buffer(10) for r in s]+[LineString([(l[0]+(math.cos(l[2])*l[4]*9.5+math.sin(l[2])*(l[5]-1)),l[1]+(-math.sin(l[2])*l[4]*9.5+math.cos(l[2])*(l[5]-1))),(l[6],l[7])]).buffer(5) for l in L['lots']])
big=[]
for _ in range(9000):
    x,z=random.uniform(-190,110),random.uniform(60,360);i,j=int((z+1497.6)/2.12122),int((x+1978.4)/2.12122);p=Point(x,z)
    if len(big)>=26 or not S.buffer(-3).contains(p) or NO.contains(p) or any(math.dist(b,(x,z))<11 for b in big):continue
    if wd[i,j]>0 or random.random()<.03:big.append([round(x),round(z)])
L['big']=big;print('cottonwoods kept',len(big))
json.dump(L,open(sys.argv[2],'w'),separators=(',',':'))
