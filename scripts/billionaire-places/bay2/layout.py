import json,math,random,numpy as np
from shapely.geometry import *
from shapely.ops import unary_union,linemerge,nearest_points,substring
random.seed(4)
F=lambda x,y:(2.12122*x-1978.4,2.12122*y-1497.6)
P=lambda L:Polygon([F(*p) for p in L])
def smooth(ls,step,k):
    n=int(ls.length/step);a=np.array([ls.interpolate(i*ls.length/n).coords[0] for i in range(n)])
    for _ in range(k):a=(np.roll(a,1,0)+2*a+np.roll(a,-1,0))/4
    return a
# One long lake with boat channels off both sides. Channel 74 m (13 m of that is sand on each side), lot 43 m, street strip 16 m, lot 43 m: 176 m repeats.
MOD=176;HW=37;dx=lambda z:18*math.sin(z/105)
vert=lambda x,a,b:LineString([(x+dx(z),z) for z in np.linspace(a,b,max(2,int(abs(b-a)/8)))])
NTOP=LineString([(1172,-784),(-430,-784),(-520,-772),(-600,-752),(-700,-770),(-800,-790),(-930,-790),(-1030,-745),(-1085,-660)])
def chaik(c,n=3):
    c=np.array(c,float)
    for _ in range(n):c=np.vstack([c[:1]]+[np.array([.75*a+.25*b,.25*a+.75*b]) for a,b in zip(c[:-1],c[1:])]+[c[-1:]])
    return c
BANK=LineString(chaik([F(*p) for p in[(858,768),(885,800),(904,858),(937,906),(985,939),(1028,965),(1094,984),(1161,996),(1209,990),(1275,974),(1332,963),(1390,970),(1447,990),(1494,1012)]]))
# the river street follows the bank 71 m back: 8 m of street, a 44 m lot, then about 19 m more yard down to the rock
_o=np.array([[p.x,p.y] for p in [BANK.interpolate(i*25) for i in range(int(BANK.length/25)+1)]])
_t=np.gradient(_o,axis=0);_n=np.stack([_t[:,1],-_t[:,0]],1);_n/=np.linalg.norm(_n,axis=1)[:,None];_n[_n[:,1]>0]*=-1
_q=_o+_n*71
for _ in range(6):_q[1:-1]=(_q[:-2]+2*_q[1:-1]+_q[2:])/4
_q=[tuple(p) for p in _q if -45<p[0]<1100][::-1]
SBOT=LineString(chaik([(1114,_q[0][1])]+_q+[(-108,130),(-122,40)],2))
zat=lambda L,x:LineString([(x,-900),(x,600)]).intersection(L)
def zc(L,x):
    g=zat(L,x);return g.y if g.geom_type=='Point' else max(p.y for p in g.geoms)
LN,LS=-325,-150
north=[674,498]+[218-MOD*k for k in range(8)]
south=[1026-MOD*k for k in range(7)]
nst=[1114,762,586,410,306]+[130-MOD*k for k in range(7)]
sst=[938-MOD*k for k in range(6)]+[-118]
lake=Polygon([(1080,LN),(1068,-270),(1050,-205),(1060+dx(LS),LS),(-172,LS),(-178,-60),(-184,60),(-200,180),(-292,180),(-282,60),(-268,-60),(-290,-110)]+[F(740,633),F(660,625),F(520,615),F(378,632),F(362,597),(-1120,-262),(-1050,-300),(-1000,LN)])
# the harbor in the northeast corner, with restaurants on its north and east sides
harbor=Polygon([(813+dx(z),z) for z in range(-672,-300,12)]+[(813,-300),(1080,-300),(1080,-672)])
can=[lake,harbor,box(228,-395,500,LN+5)]
for x in north:can.append(vert(x,zc(NTOP,x)+51+HW,LN+20).buffer(HW))
for x in south:can.append(vert(x,LS-20,min(zc(SBOT,x),zc(SBOT,x+30),zc(SBOT,x-30))-51-HW).buffer(HW))
can=[c.intersection(box(-1150,-900,2000,900)) for c in can] # the west end is closed with a bank
w=unary_union(can).buffer(16).buffer(-16);w=w.buffer(-12).buffer(12);w=max(getattr(w,'geoms',[w]),key=lambda g:g.area)
w=Polygon(smooth(w.exterior,5,4)).buffer(0);w00=lake.area
REG=Polygon([(-1210,-170),(-1210,-560),(-1118,-780),(-1040,-845),(-800,-862),(-790,-858),(-600,-808),(-430,-836),(-400,-842),(1190,-842),(1190,620),(1100,560),(991,545),(843,524),(673,567),(376,567),(143,503),(15,429),(-69,302),(-204,186),(-184,60),(-176,-60),(-168,-152),(-300,-190)])
REG=REG.union(Polygon([(1190,300),(1190,700),(-204,700),(-204,186),(-184,60),(0,60)])).difference(Polygon([(-400,131)]+list(BANK.coords)+[(1300,649),(1300,900),(-400,900)]).buffer(0).union(BANK.buffer(15)))
st=[NTOP,SBOT]
for x in nst:
    if x==1114:
        c=np.array([(1172,-862),(1172,-600),(1172,-370),(1166,-318),(1142,-262),(1114,-212)]+list(vert(1114,-170,462).coords))
        for _ in range(3):c=np.vstack([c[:1]]+[np.array([.75*a+.25*b,.25*a+.75*b]) for a,b in zip(c[:-1],c[1:])]+[c[-1:]])
        st.append(LineString(c));continue
    end=-450 if x in(410,306) else LN-62
    st.append(vert(x,zc(NTOP,x),end))
for x in sst:
    st.append(vert(x,LS+62,zc(SBOT,x)) if x!=-118 else LineString([(-118+dx(LS+62),LS+62),(-122,40)]))
st.append(LineString([(-1085,-660),(-1096,-560),(-1096,-392)]))
st.append(LineString([(282,-450),(306+dx(-450),-450),(410+dx(-450),-450)]))
for x in(-419,64,270,743):st.append(LineString([(x,-862),(x,zc(NTOP,x))]))
S=unary_union(st);allr=S;SB=S.buffer(8)
CLUB=unary_union([box(255,-494,480,-380),box(828,-775,1167,-672),box(1080,-775,1167,-318)])
lots=[];homes=[]
def rect(p,n,W,D):
    t=(n[1],-n[0]);q=lambda u,v:(p[0]+t[0]*u+n[0]*v,p[1]+t[1]*u+n[1]*v);return Polygon([q(-W/2,0),q(W/2,0),q(W/2,D),q(-W/2,D)]),q
def free(r):return all(not r.intersects(o) or r.intersection(o).area<4 for o in homes)
drives=[]
def tryadd(p,n,W,D,front):
    if front:return any(try1(p,n,W,d,True) for d in(43,40))
    return any(try1((p[0]+n[0]*(D-d),p[1]+n[1]*(D-d)),n,W,d,False) for d in(44,42.6))
def try1(p,n,W,D,front):
    r,q=rect(p,n,W,D)
    if not REG.contains(r) or r.intersects(CLUB) or r.intersection(SB).area>6 or r.intersection(w).area>(70 if front else 0) or not free(r):return False
    s=random.choice([-1,1])
    for s in(s,-s):
        g=Point(q(s*9.5,D-9 if not front else 35));t=nearest_points(g,S)[1]
        if g.distance(t)>82:continue
        d=LineString([g,t]);dn=(t.x-g.x,t.y-g.y);L=math.hypot(*dn)
        if L<1 or (dn[0]*n[0]+dn[1]*n[1])/L<.55:continue
        db=d.buffer(2.6,cap_style=2)
        if any(db.intersects(o) and db.intersection(o).area>3 for o in homes+[]) or db.intersects(w):continue
        if any(db.intersects(o) and db.intersection(o).area>25 for o in drives):continue
        if any(r.intersects(o) and r.intersection(o).area>3 for o in drives):continue
        homes.append(r.buffer(-.05));drives.append(db);lots.append([round(p[0],1),round(p[1],1),round(math.atan2(n[0],n[1]),4),1 if front else 0,s,round(D,1),round(t.x,1),round(t.y,1)]);return True
    return False
# waterfront lots, 36 m wide
E=w.exterior;s=0;W=32
while s<E.length:
    a=E.interpolate((s-15)%E.length);b=E.interpolate((s+15)%E.length);m=E.interpolate(s%E.length);d=(b.x-a.x,b.y-a.y);L=math.hypot(*d);n=(d[1]/L,-d[0]/L)
    if w.contains(Point(m.x+n[0]*8,m.y+n[1]*8)):n=(-n[0],-n[1])
    off=max(0,max((( E.interpolate((s+k)%E.length).x-m.x)*n[0]+(E.interpolate((s+k)%E.length).y-m.y)*n[1]) for k in range(-17,18,2)))
    s+=W if tryadd((m.x+n[0]*min(off,3),m.y+n[1]*min(off,3)),n,W,43,True) else 1
nf=len(lots)
# second row, across the street, 36 by 44
for l in st:
  for side in(1,-1):
    s=26 if l.coords[0][1]<-855 else 8
    W=38 if l is SBOT else 32
    while s<l.length-8:
        a=l.interpolate(max(0,s-12));b=l.interpolate(min(l.length,s+12));m=l.interpolate(s);d=(b.x-a.x,b.y-a.y);L=math.hypot(*d);o=(d[1]/L*side,-d[0]/L*side)
        s+=W if tryadd((m.x+o[0]*(8.6+44),m.y+o[1]*(8.6+44)),(-o[0],-o[1]),W,44,False) else 3
# every lot that backs onto the water gets a dock; k is how far its back line sits from the shore
for l,h in zip(lots,homes):
    n=(math.sin(l[2]),math.cos(l[2]));t=(n[1],-n[0]);u=-l[4]*2;o=(l[0]+t[0]*u+n[0]*4,l[1]+t[1]*u+n[1]*4);r=LineString([o,(o[0]-n[0]*34,o[1]-n[1]*34)]).intersection(w)
    k=99 if r.is_empty else Point(o).distance(r)-4
    side=[LineString([(l[0]+t[0]*q+n[0]*4,l[1]+t[1]*q+n[1]*4),(l[0]+t[0]*q-n[0]*30,l[1]+t[1]*q-n[1]*30)]).intersects(w) for q in(-12,12)]
    l[3]=1 if k<24 and all(side) else 0;l.append(round(k,1) if l[3] else 0)
nf=sum(l[3] for l in lots);print('south',sum(1 for l in lots if l[1]>-150 and l[0]>-400),'sfront',sum(l[3] for l in lots if l[1]>-150 and l[0]>-400))
WEST=Polygon([(-1184,-268),(-1140,-300),(-1120,-150),(-1184,-150)])
PATH=[(-1096,-396),(-1108,-372),(-1128,-332),(-1152,-296),(-1167,-262),(-1167,-226),(-1167,-186)]
_r=w.buffer(8).exterior;_p=[_r.interpolate(i*6) for i in range(int(_r.length/6))];_s=[(p.x,p.y) for p in _p if p.y>-186 and -1160<p.x<-330 and p.y<40 and p.y>-0.0-190];_s=sorted(_s);PATH+= [q for q in _s if not (q[0]>-1150 and q[1]<-178 and False)]
PL=LineString(PATH).simplify(.5)
print('path hits lots',sum(1 for h in homes if h.intersects(PL.buffer(2))))
site=unary_union([WEST,PL.buffer(7),w.buffer(15),SB.buffer(2),CLUB]+[h.buffer(5) for h in homes]+[d.buffer(3) for d in drives]).buffer(30).buffer(-30)
site=site.difference(box(-330,184,-198,280))
site=site if site.geom_type=='Polygon' else max(site.geoms,key=lambda g:g.area);site=Polygon(site.exterior).buffer(-7).buffer(7);site=max(getattr(site,'geoms',[site]),key=lambda g:g.area);site=Polygon(site.exterior).simplify(.4);inn=site.buffer(-14);inn=[g for g in getattr(inn,'geoms',[inn])]
bank=np.array([BANK.interpolate(i*4).coords[0] for i in range(int(BANK.length/4)+1)])
cl=box(-172,40,1188,700);zp=Polygon(list(BANK.coords)+[(1188,300),(900,150),(0,100),(-150,60)]).buffer(0).union(BANK.buffer(14)).difference(site.buffer(-5)).intersection(cl);zp=max(getattr(zp,'geoms',[zp]),key=lambda g:g.area)
rw=BANK.buffer(34,cap_style=2).intersection(zp.buffer(1));rw=max(getattr(rw,'geoms',[rw]),key=lambda g:g.area)
# cottonwoods that stay: wooded ground on the aerial photo, one tree about every 9 m
