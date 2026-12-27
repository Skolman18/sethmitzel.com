exec(open('trace.py').read().split("v=I.copy()")[0])
import math
from shapely.ops import unary_union
r2=lambda a:[round(float(t),1) for t in a]
M=lambda p:r2((X(p[0]),Z(p[1])))
def cx(p):return[M(q) for q in p]
site=[(222,181),(1605,181),(1583,235),(1577,1050),(1729,1048),(1773,1048),(1773,1098),(2075,1110),(2073,1250),(2265,1272),(2255,2305),(1566,2305),(1571,1604),(220,1598)]
site=cx(site);nx0,nx1,nz0,nz1=1219,1290,-2154,-2088
# keep the home that is already there
i=len(site);site+=[[1223,nz1],[nx1,nz1],[nx1,nz0],[1223,nz0]]
lake=cx([(735,628),(855,628),(868,645),(866,1360),(855,1382),(600,1380),(540,1360),(480,1310),(440,1280),(433,1250),(433,1060),(440,1040),(470,1000),(490,960),(500,956),(530,955),(543,965),(543,1205),(600,1262),(700,1262),(757,1205),(757,908),(750,740),(735,680),(718,645)])
park=cx([(1240,1130),(1285,1135),(1360,1220),(1440,1275),(1530,1310),(1546,1338),(1652,1338),(1668,1395),(1160,1395),(1160,1288),(1240,1286)]);green=cx([(1700,1374),(2265,1385),(2260,1845),(2172,1845),(2175,1398),(1702,1397)])
roads={k:cx(p) for k,p in RS.items()};cul=[M(c) for c in CUL]
P=LS=[LineString(p) for p in roads.values()]
def face(x,z,want=None):
    b=None
    for L in P:
        q=L.interpolate(L.project(Point(x,z)));d=math.hypot(q.x-x,q.y-z)
        if b is None or d<b[0]:b=(d,q.x,q.y)
    return b
homes=[];twins=[];big=[]
for k,x,y,bw,bh,an,a,poly in out:
    p=M((x,y))
    if k=='s' or k=='p':
        # face the way the footprint is turned, toward the closest street
        d,qx,qz=face(*p)
        for c in cul:
            dc=math.hypot(c[0]-p[0],c[1]-p[1])-9
            if dc<d and dc<42:d,qx,qz=dc+9,c[0],c[1]
        t=math.atan2(qx-p[0],qz-p[1]);(homes if k=='s' else twins).append(r2(p)+[round(t,3),round(d,1)])
    else:
        A=a*.5785*.5751;sol=a/(bw*bh)
        if sol>.86:
            pts=cv2.boxPoints(((x,y),(bw+2,bh+2),an))
        else:pts=np.array(poly,float)
        q=Polygon(cx(pts));q=q if q.exterior.is_ccw else Polygon(list(q.exterior.coords)[::-1])
        big.append([k,round(A),cx(pts) if 0 else [r2(c) for c in list(q.simplify(1.2).exterior.coords)[:-1]]])
# trees, where their map shows them
wh=((V>238)&(S<14)).astype(np.uint8)*255;wh[:222]=0;wh[:,:222]=0
wh=cv2.morphologyEx(wh,cv2.MORPH_OPEN,np.ones((5,5),np.uint8));n,_,s,c=cv2.connectedComponentsWithStats(wh)
SP=Polygon(site).buffer(-2);HB=unary_union([Point(h[0],h[1]).buffer(10.5) for h in homes+twins]+[Polygon(b[2]).buffer(3) for b in big]);RB=unary_union([L.buffer(7.2) for L in P]+[Point(c).buffer(16) for c in cul]);LK=Polygon(lake)
print('valid',Polygon(site).is_valid,Polygon(lake).is_valid,Polygon(site).area/4046.86,'lake ac',LK.area/4046.86,'park',Polygon(park).area/4046.86)
trees=[]
for i in range(1,n):
    if 40<s[i,4]<900:
        p=M(c[i]);q=Point(p)
        if SP.contains(q) and not HB.contains(q) and not RB.contains(q) and LK.distance(q)>2:trees.append(p+[round(min(1.5,.75+math.sqrt(s[i,4])/34),2)])
pp=lambda a:[M((1160+(x-24)*.409,1130+(y-155)*.409)) for x,y in a]
trail=[pp([(24,775),(110,780),(250,775),(430,750),(620,742),(800,758),(960,778),(1130,788),(1203,785)]),pp([(110,778),(180,700),(225,590),(245,480),(243,390),(238,340),(270,300),(320,290),(370,310),(420,380),(500,460),(600,530),(670,560),(780,585),(870,630),(930,700),(965,775)]),pp([(670,560),(600,650),(553,740)]),cx([(1690,1386),(1900,1386),(2150,1389),(2205,1400),(2218,1450),(2216,1830)])]
pk=dict(play=pp([(588,660)])[0],shelter=pp([(624,568)])[0],bench=pp([(286,290)])[0])
parcel={'c1':cx([(228,238),(600,502)]),'c2':cx([(228,535),(598,742)]),'m1':cx([(634,238),(1316,504)]),'m2':cx([(987,537),(1316,710)])}
json.dump(dict(site=site,lake=lake,park=park,green=green,roads=roads,cul=cul,homes=homes,twins=twins,big=big,trees=trees,trail=trail,pk=pk,parcel=parcel),open('../earth/pv/plan.json','w'),separators=(',',':'))
print(len(homes),len(twins),len(big),len(trees),'dist',min(h[3] for h in homes),max(h[3] for h in homes),min(h[3] for h in twins),max(h[3] for h in twins));print([(b[0],b[1],len(b[2])) for b in big]);print(pk,parcel)
print([h for h in homes+twins if h[3]>36])
