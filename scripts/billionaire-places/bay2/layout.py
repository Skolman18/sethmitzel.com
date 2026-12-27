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
TAPER=lambda x:(lambda t:t*t*(3-2*t))(min(1,max(0,(x-110)/150)));INL=18
_q=_o+_n*(71+INL*np.array([TAPER(p[0]) for p in _o]))[:,None]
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
# peninsula ends: a rounded point with a real cul-de-sac, four homes fanned around the turn, two of them on the tip
CUL=14;TIPS=[(762,-387,1,51),(586,-387,1,51)]+[(130-MOD*k,-387,1,51) for k in range(6)]+[(1023.5-MS*k,-88,-1,54.7) for k in range(6)]+[(-118,-88,-1,46)]
for x,z,q,h in TIPS:
    f=lambda u,v:(x+dx(z+q*v)+u,z+q*v);se=lambda t:(math.copysign(abs(math.cos(t))**(2/2.5)*h,math.cos(t)),math.sin(t)**(2/2.5)*62)
    cap=Polygon([f(-h,-6),f(-h,0)]+[f(*se(math.pi*(1-i/60))) for i in range(1,60)]+[f(h,0),f(h,-6)]).buffer(0)
    w=w.union(Polygon([f(-h-1,0)]+[f(-h-1,v) for v in range(4,74,4)]+[f(h+1,v) for v in range(72,-1,-4)]).buffer(0)).difference(cap)
w=max(getattr(w,'geoms',[w]),key=lambda g:g.area).buffer(-3).buffer(6).buffer(-3);w=Polygon(max(getattr(w,'geoms',[w]),key=lambda g:g.area).exterior)
w=Polygon(smooth(w.exterior,5,4)).buffer(0);w00=lake.area
REG=Polygon([(-1210,-170),(-1210,-560),(-1118,-780),(-1040,-845),(-800,-862),(-790,-858),(-600,-808),(-430,-836),(-400,-842),(1203,-842),(1203,640),(1100,560),(991,545),(843,524),(673,567),(376,567),(143,503),(15,429),(-69,302),(-204,186),(-192,60),(-186,-60),(-180,-152),(-300,-190)])
REG=REG.union(Polygon([(1203,300),(1203,800),(-204,800),(-204,186),(-192,60),(0,60)])).difference(Polygon([(-400,131)]+list(BANK.coords)+[(1300,686),(1300,1000),(-400,1000)]).buffer(0).union(BANK.buffer(15)))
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
CLUB=unary_union([box(255,-494,480,-380),R1.buffer(7.5),box(858,-775,1206,-672),box(1119,-775,1206,-318)])
lots=[];homes=[]
def rect(p,n,W,D):
    t=(n[1],-n[0]);q=lambda u,v:(p[0]+t[0]*u+n[0]*v,p[1]+t[1]*u+n[1]*v);return Polygon([q(-W/2,0),q(W/2,0),q(W/2,D),q(-W/2,D)]),q
def free(r):return all(not r.intersects(o) or r.intersection(o).area<4 for o in homes)
drives=[];ROAD=S.buffer(4.6)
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
        if any(db.intersects(o) and db.intersection(o).difference(ROAD).area>12 for o in drives):continue
        if any(r.intersects(o) and r.intersection(o).area>3 for o in drives):continue
        homes.append(r.buffer(-.05));drives.append(db);lots.append([round(p[0],1),round(p[1],1),round(math.atan2(n[0],n[1]),4),1 if front else 0,s,round(D,1),round(t.x,1),round(t.y,1)]);return True
    return False
# tip homes first
E=w.exterior;tips=[];bod=lambda q,g:unary_union([Polygon([q(-g*2-11,17.4),q(-g*2+11,17.4),q(-g*2+11,30.6),q(-g*2-11,30.6)]),Polygon([q(g*9.5-5.3,27.7),q(g*9.5+5.3,27.7),q(g*9.5+5.3,35.4),q(g*9.5-5.3,35.4)])])
for x,z,q,h in TIPS:
    c=(x+dx(z),z);t=18/105*math.cos(z/105);L=math.hypot(t,1);ax=(t*q/L,q/L);best=None
    AN=(-80,-27,27,80) if h>50 else (-80,-27,27)
    for g in[(a,b,c_,d) for a in(1,-1) for b in(1,-1) for c_ in(1,-1) for d in(1,-1)][::1 if h>50 else 2]:
        cand=[]
        for a,gs in zip(AN,g):
            a=math.radians(a);d=(ax[0]*math.cos(a)-ax[1]*math.sin(a),ax[0]*math.sin(a)+ax[1]*math.cos(a));r=LineString([c,(c[0]+d[0]*95,c[1]+d[1]*95)]).intersection(w);r=Point(c).distance(r);D=r-CUL;sh=min(5,max(0,44.5-D));D+=sh;r+=sh
            p=(c[0]+d[0]*r,c[1]+d[1]*r);n=(-d[0],-d[1]);t_=(n[1],-n[0]);qq=lambda u,v,p=p,n=n,t_=t_:(p[0]+t_[0]*u+n[0]*v,p[1]+t_[1]*u+n[1]*v)
            cand.append((p,n,D,gs,bod(qq,gs),Polygon([qq(-18,0),qq(18,0),qq(14.5,30),qq(8,D),qq(-8,D),qq(-14.5,30)]),(c[0]+d[0]*9,c[1]+d[1]*9)))
        gap=min(cand[i][4].distance(cand[j][4]) for i in range(len(cand)) for j in range(i));best=max(best or (-1,),(gap,g,cand),key=lambda b:b[0])
    tips.append(round(best[0],1))
    for p,n,D,gs,b,pie,to in best[2]:
        if p[0]<-165 and p[1]<-60 and False:continue
        homes.append(pie);drives.append(Point(c).buffer(CUL));lots.append([round(p[0],1),round(p[1],1),round(math.atan2(n[0],n[1]),4),1,gs,round(D,1),round(to[0],1),round(to[1],1)])
NT=len(lots);sp=[E.project(Point(l[0],l[1])) for l in lots];print('gap between houses at each tip, m',tips)
# waterfront lots
s=0;W=32
while s<E.length:
    a=E.interpolate((s-15)%E.length);b=E.interpolate((s+15)%E.length);m=E.interpolate(s%E.length);d=(b.x-a.x,b.y-a.y);L=math.hypot(*d);n=(d[1]/L,-d[0]/L)
    if w.contains(Point(m.x+n[0]*8,m.y+n[1]*8)):n=(-n[0],-n[1])
    off=max(0,max((( E.interpolate((s+k)%E.length).x-m.x)*n[0]+(E.interpolate((s+k)%E.length).y-m.y)*n[1]) for k in range(-17,18,2)))
    _ok=tryadd((m.x+n[0]*min(off,3),m.y+n[1]*min(off,3)),n,W,43,True)
    if _ok:sp.append(s%E.length)
    s+=W if _ok else 1
# slide neighbors apart so the leftover space is shared instead of leaving a hole at the end of a row
def at(s):
    a=E.interpolate((s-15)%E.length);b=E.interpolate((s+15)%E.length);m=E.interpolate(s%E.length);d=(b.x-a.x,b.y-a.y);L=math.hypot(*d);n=(d[1]/L,-d[0]/L)
    if w.contains(Point(m.x+n[0]*8,m.y+n[1]*8)):n=(-n[0],-n[1])
    off=max(0,max((( E.interpolate((s+k)%E.length).x-m.x)*n[0]+(E.interpolate((s+k)%E.length).y-m.y)*n[1]) for k in range(-17,18,2)));return (m.x+n[0]*min(off,3),m.y+n[1]*min(off,3)),n
def fill():
    n0=len(lots)
    for q in range(0,int(E.length),2):
        if min(min(abs(q-t),E.length-abs(q-t)) for t in sp)<30:continue
        p,n=at(q)
        if tryadd(p,n,W,43,True):sp.append(q)
    return len(lots)-n0
print('extra waterfront lots',fill(),end=' ')
for it in range(30):
    od=sorted(range(len(lots)),key=lambda i:sp[i]);mv=0
    for k,i in enumerate(od):
        if i<NT:continue
        a=sp[od[k-1]];b=sp[od[(k+1)%len(od)]];a-=E.length if a>sp[i] else 0;b+=E.length if b<sp[i] else 0
        if b-a>104:continue
        t=(a+b)/2
        if abs(t-sp[i])<.7:continue
        old=(homes[i],drives[i],lots[i]);homes[i]=Point(9e5,9e5);drives[i]=Point(9e5,9e5);n0=len(lots);p,n=at(t)
        if tryadd(p,n,W,43,True):homes[i],drives[i],lots[i]=homes.pop(),drives.pop(),lots.pop();sp[i]=t%E.length;mv+=1
        else:homes[i],drives[i],lots[i]=old
    if it%6==5:print(fill(),end=' ')
    if not mv and it%6!=5 and it>6:break
print();nf=len(lots)
# second row, across the street, 36 by 44
for l in st:
  for side in(1,-1):
    s=26 if l.coords[0][1]<-855 else 8
    W=38 if l is SBOT else 32
    while s<l.length-8:
        a=l.interpolate(max(0,s-12));b=l.interpolate(min(l.length,s+12));m=l.interpolate(s);d=(b.x-a.x,b.y-a.y);L=math.hypot(*d);o=(d[1]/L*side,-d[0]/L*side)
        s+=W if tryadd((m.x+o[0]*(8.6+44),m.y+o[1]*(8.6+44)),(-o[0],-o[1]),W,44,False) else 3
# the open strip west of the clubhouse: four homes facing the west street, 37 m apart, a little less deep than the rest
CW=[];l=st[6]
s=40
while s<l.length-60 and len(CW)<4:
    a=l.interpolate(s-12);b=l.interpolate(s+12);m=l.interpolate(s);d=(b.x-a.x,b.y-a.y);L=math.hypot(*d);o=(d[1]/L,-d[0]/L);o=o if o[0]>0 else(-o[0],-o[1])
    if any(try1((m.x+o[0]*(g+D),m.y+o[1]*(g+D)),(-o[0],-o[1]),32,D,False) for g,D in((8.6,40),(7,40),(7,39))):CW.append(round(m.y));s+=37
    else:s+=1
print('club strip homes',CW)
# the open ground between the last bay and the river street: homes set back on long private drives, with cottonwoods around them
LONG=[];_reg=box(-20,95,100,345)
for i in range(len(lots)-1,nf-1,-1):
    if Polygon([(0,130),(84,130),(84,345),(66,345),(-8,215)]).contains(homes[i].centroid) and SBOT.interpolate(SBOT.project(homes[i].centroid)).x<homes[i].centroid.x:del homes[i],drives[i],lots[i]
for _k in range(2):
    best=None
    for x in range(-10,100,4):
        for z in range(110,340,4):
            for a in range(0,360,15):
                n=(math.sin(math.radians(a)),math.cos(math.radians(a)));r,q=rect((x,z),n,31,40)
                if not _reg.contains(r) or r.intersects(w.buffer(6)) or r.intersection(SB.buffer(3)).area>0 or any(r.intersects(o) and r.intersection(o).area>2 for o in homes) or any(r.intersects(o) and r.intersection(o).area>2 for o in drives):continue
                for g in(1,-1):
                    e=q(g*9.5,39);
                    for st_ in (SBOT,st[7+11] if len(st)>18 else SBOT)+tuple(st[13:20]):
                        for f in (0,15,-15,30,-30):
                            t=st_.interpolate(max(0,min(st_.length,st_.project(Point(e))+f)));dd=LineString([e,(t.x,t.y)]);L=dd.length
                            if not 34<L<120 or ((t.x-e[0])*n[0]+(t.y-e[1])*n[1])/L<.35:continue
                            db=dd.buffer(2.6,cap_style=2)
                            if db.intersects(w) or any(db.intersects(o) and db.intersection(o).area>2 for o in homes) or db.intersection(r).area>16:continue
                            sc=-min([r.distance(o) for o in homes if o.distance(r)<60]+[60])*.3+min(L,60)*.25-abs(z-190)*.03
                            if best is None or sc>best[0]:best=(sc,(x,z),n,g,r,db,(t.x,t.y),L)
    if best is None:break
    _,p,n,g,r,db,t,L=best;homes.append(r);drives.append(db);LONG.append(round(L*3.28));lots.append([round(p[0],1),round(p[1],1),round(math.atan2(n[0],n[1]),4),0,g,40,round(t[0],1),round(t[1],1)])
_n=len(lots)
for l in (SBOT,st[18]):
  for side in(1,-1):
    s=8
    while s<l.length-8:
        a=l.interpolate(max(0,s-12));b=l.interpolate(min(l.length,s+12));m=l.interpolate(s);d=(b.x-a.x,b.y-a.y);L=math.hypot(*d);o=(d[1]/L*side,-d[0]/L*side)
        s+=32 if _reg.contains(m) and tryadd((m.x+o[0]*52.6,m.y+o[1]*52.6),(-o[0],-o[1]),32,44,False) else 2
print('long private drives, ft',LONG,'plus on the street',len(lots)-_n)
# every lot that backs onto the water gets a dock; k is how far its back line sits from the shore
for l,h in zip(lots,homes):
    n=(math.sin(l[2]),math.cos(l[2]));t=(n[1],-n[0]);u=-l[4]*2;o=(l[0]+t[0]*u+n[0]*4,l[1]+t[1]*u+n[1]*4);r=LineString([o,(o[0]-n[0]*34,o[1]-n[1]*34)]).intersection(w)
    k=99 if r.is_empty else Point(o).distance(r)-4
    side=[LineString([(l[0]+t[0]*q+n[0]*4,l[1]+t[1]*q+n[1]*4),(l[0]+t[0]*q-n[0]*30,l[1]+t[1]*q-n[1]*30)]).intersects(w) for q in(-12,12)]
    l[3]=1 if k<24 and all(side) else 0;l.append(round(k,1) if l[3] else 0)
nfs=sum(l[3] for l in lots);print('south',sum(1 for l in lots if l[1]>-150 and l[0]>-400),'sfront',sum(l[3] for l in lots if l[1]>-150 and l[0]>-400))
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
# luxury twin homes on the river side of the park road, in the character of Bayview Court in Southport
TW=[];tw=[];q=R2.length-1
q=40
while q<R2.length-20:
    a=R2.interpolate(q-12);b=R2.interpolate(q+12);m=R2.interpolate(q);d=(b.x-a.x,b.y-a.y);L=math.hypot(*d);o=(d[1]/L,-d[0]/L);o=o if o[1]>0 else(-o[0],-o[1]);ok=False
    for DD in(35,33,31.5):
        p=(m.x+o[0]*(DD+4),m.y+o[1]*(DD+4));rr,qq=rect(p,(-o[0],-o[1]),30,DD);bb=Polygon([qq(-13,3),qq(13,3),qq(13,DD-7),qq(-13,DD-7)])
        if INS.buffer(-13).contains(bb) and all(rr.intersection(z).area<3 for z in tr+tw):ok=True;break
    if ok:tw.append(rr);TW.append([round(p[0],1),round(p[1],1),round(math.atan2(-o[0],-o[1]),4),0,1,DD,round(m.x,1),round(m.y,1)]);q+=33
    else:q+=2
print('twin homes',len(TW),[(t[0],t[1],t[5]) for t in TW])
print('townhouse buildings',len(TH),'on water',sum(t[3] for t in TH),'condo buildings',len(CP),'lots hit by island road',sum(1 for h in homes if h.intersects(R1.buffer(5))))
YX=[]
for i,(l,h) in enumerate(zip(lots,homes)):
    e=0
    if not l[3] and i>=nf and l[1]>380 and l[0]>100:
        n=(math.sin(l[2]),math.cos(l[2]));t=(n[1],-n[0]);b=LineString(BANK.coords).distance(Point(l[0],l[1]));
        if b<48 and SBOT.interpolate(SBOT.project(Point(l[0],l[1]))).y<l[1]:
            e=round(INL*TAPER(l[0]),1);q=lambda u,v:(l[0]+t[0]*u+n[0]*v,l[1]+t[1]*u+n[1]*v);YX.append(Polygon([q(-16,2),q(16,2),q(16,-e-2),q(-16,-e-2)]).buffer(4))
    YL=globals().setdefault('YL',[]);YL.append(e)
site=unary_union([WEST,IS,R1.buffer(12),w.buffer(15),SB.buffer(2),CLUB]+[h.buffer(5) for h in homes]+YX+[t.buffer(2) for t in tw]+[d.buffer(3) for d in drives]).buffer(30).buffer(-30)
site=site
site=site if site.geom_type=='Polygon' else max(site.geoms,key=lambda g:g.area);site=Polygon(site.exterior).intersection(INS.buffer(-12));site=max(getattr(site,'geoms',[site]),key=lambda g:g.area);_mouth=LineString([(-246,60),(-252,260)]).buffer(48,cap_style=2);site=site.difference(_mouth.intersection(box(-400,128,-190,300)));site=max(getattr(site,'geoms',[site]),key=lambda g:g.area)
site=Polygon(site.exterior).buffer(-7).buffer(7);site=max(getattr(site,'geoms',[site]),key=lambda g:g.area);site=Polygon(site.exterior).simplify(.4);inn=site.buffer(-14);inn=[g for g in getattr(inn,'geoms',[inn])]
bank=np.array([BANK.interpolate(i*4).coords[0] for i in range(int(BANK.length/4)+1)])
cl=box(-172,40,1228,760);zp=Polygon(list(BANK.coords)+[(1228,300),(900,150),(0,100),(-150,60)]).buffer(0).union(BANK.buffer(8)).difference(site.buffer(-5)).intersection(cl);zp=max(getattr(zp,'geoms',[zp]),key=lambda g:g.area)
_rl=[p for p in SHL.coords if -345<p[0]<-170];RL=LineString(chaik(_rl+[p for p in BANK.coords if p[0]>-120],1));ob=LineString(list(RL.coords)+[(1250,712)]);out=ob.buffer(46,cap_style=2).difference(zp).difference(Polygon(list(ob.coords)+[(1250,300),(-100,60)]).buffer(0)).difference(site);out=max(getattr(out,'geoms',[out]),key=lambda g:g.area)
rw=BANK.buffer(20,cap_style=2).intersection(zp.buffer(5));rw=max(getattr(rw,'geoms',[rw]),key=lambda g:g.area)
# cottonwoods that stay: wooded ground on the aerial photo, one tree about every 9 m
import cv2
wd=np.load('plan/wood.npy');wd[800:1000,890:1350]=cv2.morphologyEx(wd[800:1000,890:1350],cv2.MORPH_CLOSE,np.ones((31,31)))
isw=lambda x,z:0<=(z+1497.6)/2.12122<wd.shape[0] and wd[int((z+1497.6)/2.12122),int((x+1978.4)/2.12122)]>0
# river beaches: one carved cove every 300 m, 160 m long, with rock banks between
def cove(s):
    return 0 # no beaches on the river: rock all the way
    t=(s-70)%300;e=lambda q:q*q*(3-2*q);return 0 if s<70 or s>BANK.length-150+80 else e(max(0,min(1,min(t,160-t)/34)))
cv=[round(cove(i*4),2) for i in range(len(bank))]
clear=unary_union([Point(*bank[i]).buffer(11) for i in range(len(bank))])
land=zp.difference(BANK.buffer(14)).difference(site.buffer(4));cell={};cw=[]
from shapely.prepared import prep
pl=prep(land)
for _ in range(60000):
    x,z=random.uniform(-170,1196),random.uniform(60,640)
    if not isw(x,z):continue
    k=(int(x//9),int(z//9))
    if any((x-a)**2+(z-b)**2<400 for i in(-3,-2,-1,0,1,2,3) for j in(-3,-2,-1,0,1,2,3) for a,b in cell.get((k[0]+i,k[1]+j),[])) or not pl.contains(Point(x,z)):continue
    cell.setdefault(k,[]).append((x,z));cw.append([round(x),round(z)])
A2=2.12122**2/4046.86;gm=np.zeros(wd.shape,np.uint8);px=lambda c:np.int32([[(x+1978.4)/2.12122,(z+1497.6)/2.12122] for x,z in c]);cv2.fillPoly(gm,[px(site.exterior.coords)],1);win=np.zeros_like(gm);win[790:1000,870:1360]=1;cv2.fillPoly(gm,[px(g.exterior.coords) for g in getattr(clear,'geoms',[clear])],1);tot=(wd&win).sum()*A2;old=np.zeros_like(gm);cv2.fillPoly(old,[px(json.load(open('plan/layout7.json'))['site'])],1);print('kept in live plan',round((wd&win&(1-old)).sum()*A2,1));print('forest acres',round(tot,1),'kept',round((wd&win&(1-gm)).sum()*A2,1),'trees drawn',len(cw))
R=lambda c:[[round(x,1),round(y,1)] for x,y in c]
_q=R1.project(Point(-1050,-236));_u=R1.interpolate(_q-6);_v=R1.interpolate(_q+6);_c=R1.interpolate(_q);_rr=math.atan2(_v.x-_u.x,_v.y-_u.y);FB=[round(_c.x,1),round(_c.y,1),round(_rr,4)];_cs,_sn=math.cos(_rr),math.sin(_rr);_lw=lambda X,Z:(_c.x+_cs*X+_sn*Z,_c.y-_sn*X+_cs*Z)
if not w.contains(Point(_lw(26,0))):print('bridge side check');
FLOW=Polygon([_lw(28,-3),_lw(28,3),_lw(-20,3),_lw(-25,4.5),_lw(-25,-4.5),_lw(-20,-3)]);W2=w.union(FLOW).union(Polygon([(-296,95),(-196,120),(-192,190),(-304,150)]));W2=Polygon(W2.exterior)
for l,h in zip(lots,homes):
    q=np.zeros(wd.shape,np.uint8);cv2.fillPoly(q,[px(h.exterior.coords)],1);l.append(1 if (q&wd).sum()>.45*max(1,q.sum()) else 0)
print('lots on wooded ground',sum(l[-1] for l in lots),'yard trees by the river',len(cw))
for i,l in enumerate(lots):l.append(1 if i<NT else 0);l.append(YL[i])
json.dump(dict(twin=TW,cul=[[round(x+dx(z),1),z] for x,z,_,_ in TIPS],road1=R(R1.simplify(.4).coords),town=TH,condo=CP,bpark=PK,acres=round(w.area/4046.86),water=R(smooth(W2.exterior,4.5,0)),bank=R(bank),cove=cv,zone=R(zp.simplify(.6).exterior.coords[:-1]),river=R([RL.interpolate(i*4).coords[0] for i in range(int(RL.length/4)+1)]),fb=FB,line=R(SHL.simplify(1.5).coords),out=R(out.simplify(.6).exterior.coords[:-1]),cw=cw,site=R(site.exterior.coords[:-1]),inn=[R(g.exterior.coords) for g in inn],streets=[R(l.simplify(.4).coords) for l in st],lots=lots),open('layout-base.json','w'),separators=(',',':'))
_all=unary_union([site]+homes+tr+[R1.buffer(6),R2.buffer(5),SB]);print('PAST THE LINE m2:',round(_all.difference(INS).area),'closest building to line m',round(min(h.distance(SHL) for h in homes+tr),1),'closest site edge',round(site.distance(SHL),1),'bank rock',round(BANK.distance(SHL),1));print('open',w00/4046.86,'acres',w.area/4046.86,'homes',len(lots),'front',nfs,'street km',S.length/1000,'site',site.bounds,site.area/4046.86,'shore',E.length)
import cv2
A=cv2.imread('/mnt/user-data/attachments/f11ecf5d-e347-5f71-aad2-8d7e0943513f/3b6d1e26-image.png');g=lambda c:np.int32([[(x+1978.4)/2.12122,(y+1497.6)/2.12122] for x,y in c])
cv2.polylines(A,[g(site.exterior.coords)],1,(0,255,0),2)
cv2.fillPoly(A,[g(w.exterior.coords)],(150,90,30))
for l in st:cv2.polylines(A,[g(l.coords)],0,(90,90,90),4)
for h,l in zip(homes,lots):cv2.fillPoly(A,[g(h.exterior.coords)],(120,220,250) if l[3] else (150,170,240));cv2.polylines(A,[g(h.exterior.coords)],1,(0,0,0),1)
cv2.polylines(A,[g(SHL.coords)],0,(0,0,255),3)
for q in tr:cv2.fillPoly(A,[g(q.exterior.coords)],(200,120,220))
cv2.imwrite('plan/lay.jpg',A[270:1040,330:1530])
