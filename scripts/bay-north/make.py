import numpy as np,json,base64,glob,random
from PIL import Image
from matplotlib.path import Path
from scipy.ndimage import gaussian_filter,map_coordinates
from rects import rects
random.seed(9);R=random.random;H=gaussian_filter(np.load('dem.npy'),.8)
# piles and holes of the building sites that the survey caught
Y,X=np.mgrid[:512,:205];x_=1030+2*X;z_=-3500+2*Y
raw=lambda x,z:(lambda o:float(o[0]) if np.ndim(x)==0 else o)(map_coordinates(H,[(np.atleast_1d(np.asarray(z,float))+3500)/2,(np.atleast_1d(np.asarray(x,float))-1030)/2],order=1,mode='nearest'))
site=(x_>1236)&(z_>-3275)&(z_<-3040)&((H>5.6)|(H<3.9));H=np.where(site,4.75,H);H=np.where(site|(gaussian_filter(site.astype(float),2)>.03),gaussian_filter(H,3),H)
S=4;x0,z0=1036,-3484;nx,nz=99,254;gx,gz=np.meshgrid(x0+S*np.arange(nx),z0+S*np.arange(nz));T=raw(gx.ravel(),gz.ravel()).reshape(gx.shape);cm=np.round(T*50).astype(int)
def pack(a):
    o=bytearray();p=0
    for v in a.ravel().tolist():
        k=v-p;o+=int(k).to_bytes(1,'little',signed=True) if -128<k<128 else b'\x80'+int(v).to_bytes(2,'little',signed=True);p=v
    return base64.b64encode(bytes(o)).decode()
def dec(s):
    o=[];x=z=0
    for q in s.split():a,b=map(int,q.split(','));x+=a;z+=b;o.append((x/10,z/10))
    return o
OSM=[dec(s) for s in open('osm.txt').read().split('|')]
NEW='1251 -3003 22 27 0|1251 -2970 22 27 0|1251 -2932 22 27 0|1251 -2895 22 27 0|1305 -2983 21 27 0|1305 -2954 21 27 0|1305 -2924 21 27 0|1305 -2895 21 27 0|1353 -2924 20 27 0|1353 -2895 20 27 0|1425 -2911 17 23 0|1407 -2911 17 23 0'
def poly(x,z,w,h,a):
    r=np.radians(a);c,s=np.cos(r),np.sin(r);return[(x+u*c-v*s,z+u*s+v*c) for u,v in((-w/2,-h/2),(w/2,-h/2),(w/2,h/2),(-w/2,h/2))]
V='/tmp/claude-tool-results/7cde4ed9-6ba4-59dd-96bc-69abe23d03f0/mcp-remote-devices-blob-';IM=[(np.asarray(Image.open(glob.glob(V+k+'*')[0]).convert('RGB')).astype(float),b) for k,b in(('1798753368866',-3900),('1798753370256',-3460),('1798753371877',-3020))]
def color(x,z):
    for im,b in IM:
        i,j=(x-1080)*1211/600,(z-b)*1211/600
        if 12<i<1199 and 12<j<896:
            c=im[int(j)-5:int(j)+6,int(i)-5:int(i)+6].reshape(-1,3);l=c.sum(1);c=c[(l>=np.percentile(l,45))&(l<=np.percentile(l,92))];m=np.median(c,0);g=m.mean();m=np.array([1.03,1,.95])*(g+(m-g)*np.array([.75,.75,.45]))*.9;return'#%02x%02x%02x'%tuple(int(v) for v in np.clip(m,40,215))
    return random.choice(['#4d5054','#6a6660','#5a5f63','#726a5e'])
def home(P):
    P=np.array(P);c=P.mean(0);e=np.roll(P,-1,0)-P;l=np.hypot(*e.T);a=np.degrees(np.arctan2(e[:,1],e[:,0]))%90;b=np.array([[(l*(np.minimum(abs(a-t),90-abs(a-t))<3)).sum(),t] for t in range(90)]);t=b[b[:,0].argmax(),1];w=(a-t+45)%90-45;m=abs(w)<4;t=t+(w[m]*l[m]).sum()/l[m].sum();ang=(t+45)%90-45
    r=np.radians(ang);ca,sa=np.cos(r),np.sin(r);U=(P-c)@np.array([[ca,-sa],[sa,ca]]);u0,v0=U.min(0);w,h=np.ptp(U,0);q=.5;ii,jj=np.meshgrid(np.arange(int(w/q)+1),np.arange(int(h/q)+1));o=Path(U).contains_points(np.c_[u0+(ii.ravel()+.5)*q,v0+(jj.ravel()+.5)*q]).reshape(ii.shape);k=2 if max(o.shape)>50 else 1;out=[]
    for t0,t1,s0,s1 in rects(o[::k,::k]):
        s=q*k;W,D=(s1-s0)*s,(t1-t0)*s;u,v=u0+(s0+s1)/2*s,v0+(t0+t1)/2*s
        if min(W,D)>=2.4:out.append([c[0]+u*ca-v*sa,c[1]+u*sa+v*ca,W,D,float(ang)])
    return sorted(out,key=lambda p:-p[2]*p[3])[:4]
ROAD=json.load(open('roads.json'));A=json.load(open('/home/claude/sethmitzel.com/scripts/billionaire-places/bay2/around.json'))['r']
RD=[(5,[q[:2] for q in p]) for _,p in ROAD]+[(5,[q[:2] for q in r['p']]) for r in A if r['n']!='S Washington St' and 'Burleigh' not in r['n']]
WASH=[(1219.5,-3484),(1218,-3277),(1218,-3144),(1216,-3012),(1216,-2937),(1213,-2746),(1213,-2577),(1212,-2490)]
def closest(x,z,L):
    b=(1e9,)
    for w,P in L:
        for a,c in zip(P,P[1:]):
            dx,dz=c[0]-a[0],c[1]-a[1];t=max(0,min(1,((x-a[0])*dx+(z-a[1])*dz)/((dx*dx+dz*dz)or 1)));X,Z=a[0]+dx*t,a[1]+dz*t;d=np.hypot(X-x,Z-z)
            if d<b[0]:b=(d,X,Z,w)
    return b
B=[];W=[]
def own(x,z):return 1236<x<1306 and z<-3298 or 1140<x<1194 and -2812<z<-2785  # the garages and long building, drawn by hand
for q in OSM+[poly(*map(float,s.split())) for s in NEW.split('|')]:
    P=home(q)
    if not P:continue
    x,z=P[0][:2]
    if not(1042<x<1424 and -3478<z<-2492) or own(x,z) or any(np.hypot(x-b['p'][0][0],z-b['p'][0][1])<7 for b in B):continue
    tot=sum(p[2]*p[3] for p in P);trailer=z<-3295 and x<1195;brown=x>1055 and x<1200 and -3262<z<-3150;two=brown or not trailer and tot>150 and R()<.4;g=[]
    for p in P:
        r=np.radians(p[4]);u,v=np.meshgrid(np.linspace(-.5,.5,5)*p[2],np.linspace(-.5,.5,5)*p[3]);g+=list(raw((p[0]+u*np.cos(r)-v*np.sin(r)).ravel(),(p[1]+u*np.sin(r)+v*np.cos(r)).ravel()))
    y=np.median(g)+.15;hip=not(trailer or brown) and R()<.3;pt=[]
    for i,p in enumerate(P):
        e=2.6 if trailer or tot<110 else 5.7 if two and(i==0 or brown) else 3.1;pt.append([round(p[0],1),round(p[1],1),round(p[2],1),round(p[3],1),round(p[4],1),0 if p[2]>=p[3] else 1,1 if hip and tot>110 else 0,e,round(min(.95 if brown else .5,(4.6 if brown else 4)/(min(p[2],p[3])/2))*(.5 if trailer else 1),2)])
    B.append(dict(y=round(float(y),2),c='#4b3d36' if brown else color(x,z),p=pt,**({'w':'#6f5a49'} if brown else {})))
    if tot<90:continue
    best=None
    for i,p in enumerate(P):
        r=np.radians(p[4])
        for u,v,w,nx_,nz_ in((0,p[3]/2,p[2],-np.sin(r),np.cos(r)),(0,-p[3]/2,p[2],np.sin(r),-np.cos(r)),(p[2]/2,0,p[3],np.cos(r),np.sin(r)),(-p[2]/2,0,p[3],-np.cos(r),-np.sin(r))):
            if w<5.4:continue
            X_=p[0]+u*np.cos(r)-v*np.sin(r);Z_=p[1]+u*np.sin(r)+v*np.cos(r)
            if any(abs((X_+nx_*1.5-o[0])*np.cos(r)+(Z_+nz_*1.5-o[1])*np.sin(r))<o[2]/2 and abs(-(X_+nx_*1.5-o[0])*np.sin(r)+(Z_+nz_*1.5-o[1])*np.cos(r))<o[3]/2 for k,o in enumerate(P) if k!=i):continue
            d=closest(X_,Z_,RD)
            if d[0]>48:continue
            sc=d[0]+26*(1-((d[1]-X_)*nx_+(d[2]-Z_)*nz_)/(d[0]or 1))
            if best is None or sc<best[0]:best=(sc,X_,Z_,nx_,nz_,d,w)
    if best is None:continue
    _,X_,Z_,nx_,nz_,d,w=best;f=max(0,d[0]-d[3]+.3)/(d[0]or 1);E=(X_+(d[1]-X_)*f,Z_+(d[2]-Z_)*f);l=np.hypot(E[0]-X_,E[1]-Z_)
    if l<2 or closest(*E,[(6,WASH)])[0]<9:continue
    q=[(X_-nx_*.3,Z_-nz_*.3),(X_+nx_*min(6,l*.35),Z_+nz_*min(6,l*.35)),E] if l>9 else [(X_-nx_*.3,Z_-nz_*.3),E];W.append(['pad',round(min(6.2,w-.6),1),[[round(a,1),round(b,1)] for a,b in q]])
bl=np.array([(p[0],p[1],p[2]/2,p[3]/2,np.radians(p[4])) for b in B for p in b['p']]);T_=[];pts=[]
HAND=[(1234,1311,-3268,-3188),(1234,1335,-3184,-3070),(1236,1306,-3480,-3298),(1140,1194,-2814,-2784)]
def tree(x,z,h,e,gap=3):
    c,s=np.cos(bl[:,4]),np.sin(bl[:,4]);u=abs((x-bl[:,0])*c+(z-bl[:,1])*s);v=abs(-(x-bl[:,0])*s+(z-bl[:,1])*c)
    if ((u<bl[:,2]+1.6)&(v<bl[:,3]+1.6)).any() or any(a<x<b and c_<z<d for a,b,c_,d in HAND) or closest(x,z,RD)[0]<9.2 or closest(x,z,[(6,WASH)])[0]<9 or any(np.hypot(x-p[0],z-p[1])<gap for p in pts):return
    pts.append((x,z));T_.extend([round(x*10),round((z+3500)*10),round(h*10)*(-1 if e else 1)])
def row(P,q,h,e):
    for a,b in zip(P,P[1:]):
        n=max(1,int(np.hypot(b[0]-a[0],b[1]-a[1])/q))
        for i in range(n+1):tree(a[0]+(b[0]-a[0])*i/n+R()-.5,a[1]+(b[1]-a[1])*i/n+R()-.5,h*(.8+.4*R()),e)
row([(1193,-2915),(1193,-2818)],4.2,8,1);row([(1191,-2700),(1191,-2598)],5.5,8.5,1);row([(1194,-3260),(1194,-3150)],8,10,1);row([(1194,-3010),(1194,-2925)],7,7,0)
for _ in range(420):
    x,z=1100+94*R(),-3480+185*R();tree(x,z,8+9*R(),R()<.25,6.5)
for b in B:
    q=b['p'][0]
    for _ in range(2):
        t=R()*6.28;r=11+8*R();tree(q[0]+np.cos(t)*r,q[1]+np.sin(t)*r,3.5+4*R(),R()<.35,4)
print(len(B),'homes',len(W),'ways',len(T_)//3,'trees',T.min(),T.max())
json.dump(dict(x0=x0,z0=z0,s=S,nx=nx,nz=nz,g=pack(cm),b=B,d=W,t=T_),open('/home/claude/sethmitzel.com/scripts/bay-north/survey.json','w'),separators=(',',':'))
