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
MOD=176;HW=37;WX=1211;MS=191.5;HS=41;dx=lambda z:18*math.sin(z/105)
vert=lambda x,a,b:LineString([(x+dx(z),z) for z in np.linspace(a,b,max(2,int(abs(b-a)/8)))])
NTOP=LineString([(WX,-784),(-430,-784),(-520,-772),(-600,-752),(-700,-770),(-800,-790),(-930,-790),(-1030,-745),(-1085,-660)])
def chaik(c,n=3):
    c=np.array(c,float)
    for _ in range(n):c=np.vstack([c[:1]]+[np.array([.75*a+.25*b,.25*a+.75*b]) for a,b in zip(c[:-1],c[1:])]+[c[-1:]])
    return c
_b=[(-158,131),(-104,205),(-62,312),(-10,385),(40,432),(90,462),(140,490),(190,514),(240,530),(290,550),(340,564),(390,574),(440,588),(490,596),(540,598),(590,588),(640,576),(690,568),(740,558),(790,555),(840,556),(890,568),(940,584),(990,598),(1040,618),(1090,640),(1140,662),(1192,686),(1228,702)]
_l=json.load(open('shoreline.json'));_g=[_l[0]]
for p in _l[1:]:
    if math.hypot(p[0]-_g[-1][0],p[1]-_g[-1][1])>32:_g.append(p)
_g=[p for i,p in enumerate(_g) if i==0 or p[1]>_g[i-1][1]-60]
SHL=LineString(chaik(_g,3)) # the black line he drew along the real shore
INS=Polygon(list(SHL.coords)+[(1400,760),(1400,-1400),(-1000,-1400)]).buffer(0);INS=max(getattr(INS,'geoms',[INS]),key=lambda g:g.area)
_in=INS.buffer(-7);BANK=LineString(chaik(_b))
BANK=LineString([p if _in.contains(Point(p)) else nearest_points(Point(p),_in)[1].coords[0] for p in BANK.coords]).simplify(1)
BANK=LineString(chaik([BANK.interpolate(i*22).coords[0] for i in range(int(BANK.length/22)+1)]+[BANK.coords[-1]],2))
# the river street follows the bank 71 m back: 8 m of street, a 44 m lot, then about 19 m more yard down to the rock
_o=np.array([[p.x,p.y] for p in [BANK.interpolate(i*25) for i in range(int(BANK.length/25)+1)]])
_t=np.gradient(_o,axis=0);_n=np.stack([_t[:,1],-_t[:,0]],1);_n/=np.linalg.norm(_n,axis=1)[:,None];_n[_n[:,1]>0]*=-1
_q=_o+_n*71
for _ in range(6):_q[1:-1]=(_q[:-2]+2*_q[1:-1]+_q[2:])/4
_q=[tuple(p) for p in _q if -45<p[0]<1185][::-1]
_z0=_q[0][1]
SBOT=LineString(chaik([(WX,_z0)]+_q+[(-108,130),(-122,40)],2))
zat=lambda L,x:LineString([(x,-900),(x,600)]).intersection(L)
def zc(L,x):
    g=zat(L,x);return g.y if g.geom_type=='Point' else max(p.y for p in g.geoms)
LN,LS=-325,-150
north=[674,498]+[218-MOD*k for k in range(6)]
south=[1119-MS*k for k in range(7)]
cz=lambda x:LineString([(x+(0 if x>1100 else dx(z)),z) for z in (LS-20,)]*2) # the last channel runs straight beside Washington Street
nst=[1114,762,586,410,306]+[130-MOD*k for k in range(6)]
sst=[1023.5-MS*k for k in range(6)]+[-118]
lake=Polygon([(1119,LN),(1140,-270),(1157,-205),(1160,LS),(-172,LS),(-178,-60),(-184,60),(-200,180),(-292,180),(-282,60),(-268,-60),(-290,-110)]+[F(740,633),F(660,625),F(520,615),F(378,632),F(362,597),(-1120,-262),(-1050,-300),(-1000,LN)])
# the harbor in the northeast corner, with restaurants on its north and east sides
harbor=Polygon([(813+dx(z),z) for z in range(-672,-300,12)]+[(813,-300),(1119,-300),(1119,-672)])
COVE=Polygon([(-1051+dx(z),z) for z in range(-780,-300,10)]+[(-801+dx(z),z) for z in range(-310,-780,-10)]).difference(NTOP.buffer(52)).difference(LineString([(-1096,-900),(-1096,-392)]).buffer(51))
COVE=max(getattr(COVE,'geoms',[COVE]),key=lambda g:g.area).buffer(-40).buffer(40).union(box(-1040,-420,-815,-300))
can=[lake,harbor,COVE,box(228,-395,500,LN+5)]
for x in north:can.append(vert(x,zc(NTOP,x)+51+HW,LN+20).buffer(HW))
for x in south:
    _e=min(zc(SBOT,x),zc(SBOT,x+30),zc(SBOT,x-30))-51-HS;can.append(Polygon([(1078+dx(z),z) for z in range(LS-40,int(_e)+30,6)]+[(1160,_e+30),(1160,LS-40)]).buffer(-28).buffer(28) if x>1100 else vert(x,LS-20,_e).buffer(HS))
can=[c.intersection(INS.buffer(-37).union(box(-860,-900,2000,900))) for c in can] # the west end closes behind the shoreline, with room for a bank and the road
w=unary_union(can).buffer(16).buffer(-16);w=w.buffer(-12).buffer(12);w=max(getattr(w,'geoms',[w]),key=lambda g:g.area)
w=Polygon(smooth(w.exterior,5,4)).buffer(0);w00=lake.area
REG=Polygon([(-1210,-170),(-1210,-560),(-1118,-780),(-1040,-845),(-800,-862),(-790,-858),(-600,-808),(-430,-836),(-400,-842),(1203,-842),(1203,640),(1100,560),(991,545),(843,524),(673,567),(376,567),(143,503),(15,429),(-69,302),(-204,186),(-184,60),(-176,-60),(-168,-152),(-300,-190)])
REG=REG.union(Polygon([(1203,300),(1203,800),(-204,800),(-204,186),(-184,60),(0,60)])).difference(Polygon([(-400,131)]+list(BANK.coords)+[(1300,686),(1300,1000),(-400,1000)]).buffer(0).union(BANK.buffer(15)))
st=[NTOP,SBOT]
for x in nst:
    if x==1114:
        c=[(WX,-862),(WX,-300),(WX,_z0)] # Washington Street, where it really is
        st.append(LineString(c));continue
    end=-450 if x in(410,306) else LN-62
    st.append(vert(x,zc(NTOP,x),end))
for x in sst:
    st.append(vert(x,LS+62,zc(SBOT,x)) if x!=-118 else LineString([(-118+dx(LS+62),LS+62),(-122,40)]))
st.append(LineString([(-1085,-660),(-1096,-560),(-1096,-392)]))
st.append(LineString([(282,-450),(306+dx(-450),-450),(410+dx(-450),-450)]))
R1=LineString(chaik([(-1096,-392),(-1102,-352),(-1101,-314),(-1088,-277),(-1050,-236),(-1006,-192),(-955,-164),(-896,-141),(-850,-138),(-760,-129),(-660,-121),(-560,-114),(-470,-104),(-400,-92),(-352,-62),(-334,-12),(-338,40),(-358,72)],2))
R2=LineString(chaik([(-358,72),(-400,46),(-460,6),(-530,-25),(-600,-42),(-660,-68),(-705,-94),(-722,-125)],2))
_i=[SHL.interpolate(i*12) for i in range(int(SHL.length/12))];_i=[p for p in _i if -1000<p.x<-322 and p.y>-260]
ISB=LineString(chaik([nearest_points(p,INS.buffer(-13).exterior)[1].coords[0] for p in _i],1))
for x in(-419,64,270,743):st.append(LineString([(x,-862),(x,zc(NTOP,x))]))
S=unary_union(st);allr=S;SB=S.buffer(8)
st+=[R1,R2]
CLUB=unary_union([box(255,-494,480,-380),R1.buffer(7.5),box(828,-775,1206,-672),box(1119,-775,1206,-318)])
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
WEST=Polygon()
IS=Polygon(list(ISB.coords)+[(-296,112),(-262,60),(-255,-60),(-262,-100),(-560,-190),(-900,-215)]).buffer(0)
IS=IS.union(w).buffer(1).buffer(-1).difference(w);IS=max(getattr(IS,'geoms',[IS]),key=lambda g:g.area)
RB=unary_union([R1,R2]).buffer(5.5);TH=[];tr=[]
def th(line,D,lo,hi,dock,ok):
    q=lo
    while q<hi:
        a=line.interpolate(q-14);b=line.interpolate(q+14);m=line.interpolate(q);d=(b.x-a.x,b.y-a.y);L=math.hypot(*d);n=(d[1]/L,-d[0]/L)
        if not IS.contains(Point(m.x+n[0]*12,m.y+n[1]*12)):n=(-n[0],-n[1])
        rr,qq=rect((m.x,m.y),n,42,D)
        if ok(m) and rr.intersection(w).area<90 and not rr.intersects(RB) and all(rr.intersection(o).area<6 for o in tr) and IS.buffer(3).contains(rr.buffer(-3)):
            g=Point(qq(0,D));t=nearest_points(g,unary_union([R1,R2]))[1];tr.append(rr);TH.append([round(m.x,1),round(m.y,1),round(math.atan2(n[0],n[1]),4),dock,1,D,round(t.x,1),round(t.y,1),0]);q+=42
        else:q+=2
CP=[]
def cp(x):
    a=R1.interpolate(R1.project(Point(x,-100))-10);b=R1.interpolate(R1.project(Point(x,-100))+10);d=(b.x-a.x,b.y-a.y);L=math.hypot(*d);n=(-d[1]/L,d[0]/L);n=n if n[1]>0 else (-n[0],-n[1]);c=((a.x+b.x)/2+n[0]*8,(a.y+b.y)/2+n[1]*8);rr,qq=rect(c,n,62,44);return rr,qq,n
E0=w.exterior
th(E0,44,0,E0.length,1,lambda m:(-870<m.x<-572 and -215<m.y<-150) or (-300<m.x<-255 and -58<m.y<120))
th(ISB,30.5,20,ISB.length-10,0,lambda m:-860<m.x<-330)
_c=R1.project(Point(-468,-104));_a=R1.interpolate(_c-8);_d=R1.interpolate(_c+8);_m=R1.interpolate(_c);PK=[round(_m.x,1),round(_m.y,1),round(math.atan2(_d.y-_a.y,_d.x-_a.x),4)]
print('townhouse buildings',len(TH),'on water',sum(t[3] for t in TH),'condo buildings',len(CP),'lots hit by island road',sum(1 for h in homes if h.intersects(R1.buffer(5))))
site=unary_union([WEST,IS,R1.buffer(12),w.buffer(15),SB.buffer(2),CLUB]+[h.buffer(5) for h in homes]+[d.buffer(3) for d in drives]).buffer(30).buffer(-30)
site=site
site=site if site.geom_type=='Polygon' else max(site.geoms,key=lambda g:g.area);site=Polygon(site.exterior).intersection(INS.buffer(-12));site=max(getattr(site,'geoms',[site]),key=lambda g:g.area);_mouth=LineString([(-246,60),(-252,260)]).buffer(48,cap_style=2);site=site.difference(_mouth.intersection(box(-400,128,-190,300)));site=max(getattr(site,'geoms',[site]),key=lambda g:g.area)
site=Polygon(site.exterior).buffer(-7).buffer(7);site=max(getattr(site,'geoms',[site]),key=lambda g:g.area);site=Polygon(site.exterior).simplify(.4);inn=site.buffer(-14);inn=[g for g in getattr(inn,'geoms',[inn])]
bank=np.array([BANK.interpolate(i*4).coords[0] for i in range(int(BANK.length/4)+1)])
cl=box(-172,40,1228,760);zp=Polygon(list(BANK.coords)+[(1228,300),(900,150),(0,100),(-150,60)]).buffer(0).union(BANK.buffer(8)).difference(site.buffer(-5)).intersection(cl);zp=max(getattr(zp,'geoms',[zp]),key=lambda g:g.area)
_rl=[p for p in SHL.coords if -345<p[0]<-170];RL=LineString(chaik(_rl+[p for p in BANK.coords if p[0]>-120],1));ob=LineString(list(RL.coords)+[(1250,712)]);out=ob.buffer(46,cap_style=2).difference(zp).difference(Polygon(list(ob.coords)+[(1250,300),(-100,60)]).buffer(0)).difference(site);out=max(getattr(out,'geoms',[out]),key=lambda g:g.area)
rw=BANK.buffer(20,cap_style=2).intersection(zp.buffer(5));rw=max(getattr(rw,'geoms',[rw]),key=lambda g:g.area)
# cottonwoods that stay: wooded ground on the aerial photo, one tree about every 9 m
