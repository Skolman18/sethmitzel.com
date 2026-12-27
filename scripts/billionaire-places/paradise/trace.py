import cv2,numpy as np,json
from shapely.geometry import Polygon,Point,LineString
I=cv2.imread('plat.png');h,w=I.shape[:2]
B,G,R=[I[...,i].astype(int) for i in range(3)]
hsv=cv2.cvtColor(cv2.medianBlur(I,5),cv2.COLOR_BGR2HSV).astype(int);H,S,V=hsv[...,0],hsv[...,1],hsv[...,2]
X=lambda x:1213+(x-197)*.5785
Z=lambda y:-2472+(y-200)*.5751
def near(c,t):
    m=cv2.medianBlur(I,5).astype(int);return (np.abs(m-np.array(c[::-1])).max(2)<t).astype(np.uint8)
print({k:I[y,x][::-1].tolist() for k,(x,y) in dict(single=(900,1100+0),yel=(470,1560),twin=(690,600),multi=(700,250),com=(250,400),lake=(800,1000),park=(1300,1300),road=(970,1300),road2=(2100,1262),dark=(655,563),dcom=(500,310),dmul=(660,430),ds=(700,1000)).items()})
RD={'Rutland Drive':[(615,200),(615,620),(622,680),(645,735),(650,790),(650,1140)],'Fisher Lane':[(197,518),(1333,520),(1502,521)],
'Boston Drive':[(1333,200),(1333,930),(1348,1015),(1385,1095),(1466,1158),(1561,1208),(1636,1273),(1673,1368),(1689,1493),(1689,1816),(1683,2305)],
'Boston Loop':[(1333,324),(1480,324),(1498,330),(1502,346),(1502,1040),(1492,1100),(1466,1158)],'Hatteras Drive':[(971,848),(1502,851)],
'Paradise Drive':[(650,848),(445,848),(408,866),(392,910),(345,995),(330,1040),(327,1100),(327,1388)],'Balerud Drive':[(971,520),(971,1604)],'Biscayne Lane':[(1151,851),(1151,1493)],
'Mariner Avenue':[(197,1388),(345,1388),(405,1400),(480,1455),(545,1484),(620,1493),(1689,1496),(1820,1497),(1880,1515),(1908,1560),(1916,1640),(1916,2090),(1935,2140),(1980,2175),(2040,2187),(2254,2188)],
'Court':[(327,1388),(327,1523)],'X':[(1903,1537),(2031,1495)],'Y':[(1916,1730),(2058,1730)],'Z':[(1568,1955),(2146,1959)],
'Promise Drive':[(1640,1284),(1660,1270),(1700,1262),(2060,1262),(2265,1288)],'High Plains Road':[(1751,1048),(1751,1262)]}
CUL=[(650,1140),(2031,1495),(2058,1730),(2146,1959)]
rm=np.zeros((h,w),np.uint8)
def sm(p):
    p=np.array(p,float);q=[]
    for i in range(len(p)-1):
        a,b,c,d=p[max(0,i-1)],p[i],p[i+1],p[min(len(p)-1,i+2)];n=max(2,int(np.hypot(*(c-b))/9))
        la,lb=np.hypot(*(c-b)),1
        m1=(c-a)/2;m2=(d-b)/2
        if i==0 or np.hypot(*(b-a))>2.2*la or la>140:m1=(c-b)
        if i==len(p)-2 or np.hypot(*(d-c))>2.2*la or la>140:m2=(c-b)
        for t in np.linspace(0,1,n,endpoint=False):q.append((2*t**3-3*t**2+1)*b+(t**3-2*t**2+t)*m1+(-2*t**3+3*t**2)*c+(t**3-t**2)*m2)
    return q+[p[-1]]
RS={k:sm(v) for k,v in RD.items()}
for p in RS.values():cv2.polylines(rm,[np.int32(p)],False,255,34)
for c in CUL:cv2.circle(rm,c,32,255,-1)
dark=((V<128)&(rm==0)).astype(np.uint8)*255
dark[:, :215]=0;dark[:222]=0
dark=cv2.morphologyEx(dark,cv2.MORPH_OPEN,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(11,11)))
# zones
cls={'s':(243,240,199),'t':(251,229,180),'m':(235,226,217),'c':(229,178,175),'l':(161,198,204),'p':(200,217,185)}
rgb=cv2.medianBlur(I,9)[...,::-1].astype(int);zs={k:(np.abs(rgb-np.array(c)).sum(2)<(60 if k in'lp' else 34)).astype(np.uint8) for k,c in cls.items()}
bl={k:cv2.blur(z.astype(np.float32),(91,91)) for k,z in zs.items()}
n,lb,stt,ce=cv2.connectedComponentsWithStats(dark);out=[]
for i in range(1,n):
    a=stt[i,4]
    if a<330:continue
    m=(lb==i).astype(np.uint8);x,y=ce[i];k=max(bl,key=lambda q:bl[q][int(y),int(x)])
    if bl[k][int(y),int(x)]<.12:continue
    (cx,cy),(bw,bh),an=cv2.minAreaRect(cv2.findContours(m,0,2)[0][0]);cs=cv2.findContours(m,0,2)[0][0];poly=cv2.approxPolyDP(cs,4,True)[:,0].tolist()
    out.append([k,x,y,bw,bh,an,int(a),poly])
from collections import Counter
print(len(out),Counter(o[0] for o in out))
v=I.copy()
for p in RS.values():cv2.polylines(v,[np.int32(p)],False,(0,0,255),4)
CC={'s':(255,0,0),'t':(0,140,255),'m':(200,0,200),'c':(0,0,255),'l':(0,255,255),'p':(0,255,255)}
for o in out:cv2.polylines(v,[np.int32(o[7])],True,CC[o[0]],4)
cv2.imwrite('v.jpg',cv2.resize(v,None,fx=.8,fy=.8,interpolation=3));json.dump(out,open('b.json','w'))
