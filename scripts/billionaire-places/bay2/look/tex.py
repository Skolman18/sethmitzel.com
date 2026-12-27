# Surfaces for the realistic look. Everything is drawn here from noise and shapes, no outside images.
# In a scratch folder: copy ../realistic/textures.py, mkdir tex, python textures.py, then python tex.py <out folder>
import numpy as np,cv2,json,sys,os
src=open('textures.py').read().split('# brick: 2 m tile')[0];exec(src)
OUT=sys.argv[1];os.makedirs(OUT,exist_ok=True);MEAN={}
lin=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
def out(n,rgb,h=None,s=1,size=1024,q=80,a=None):
    rgb=np.clip(rgb,0,1).astype(np.float32);k=cv2.resize(rgb,(size,size),interpolation=cv2.INTER_AREA);MEAN[n]=[round(float(v),4) for v in lin(k).reshape(-1,3).mean(0)]
    b=(k[...,::-1]*255).astype(np.uint8);cv2.imwrite(f'{OUT}/{n}_c.webp',b,[cv2.IMWRITE_WEBP_QUALITY,q])
    if h is not None:cv2.imwrite(f'{OUT}/{n}_n.webp',(cv2.resize(normal(h.astype(np.float32),s).astype(np.float32),(size,size),interpolation=cv2.INTER_AREA)[...,::-1]*255).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,70])
rd=lambda n:cv2.imread(f'tex/{n}.png')[...,::-1].astype(np.float32)/255
one=np.ones((N,N,3))
# lap siding, 2 m tile, 12 boards, faint wood grain and butt joints
y=np.mgrid[0:N,0:N][0]/N*12;f=y%1;r=y.astype(int);sh=np.clip(1-f*9,0,1);gr=noise(b=.9,lo=4,ax=5)
jx=(np.array([137,612,890,388,45,702,233,955,501,310,799,160])[r]-np.mgrid[0:N,0:N][1])%N;jt=(jx<2.2).astype(float)*.35
out('siding',one*.86+(gr*.012+fine*.008)[...,None]-(sh**2*.42)[...,None]-jt[...,None]*.5,f*-3.4+gr*.09,1.15)
# architectural shingles, light so any roof color can tint them, 2.4 m tile
i,d=blocks(17,11,2,.43,rough_edges=.6);yy=np.mgrid[0:N,0:N][0]/N*17%1;v=rng.normal(0,.05,17*11);sd=np.clip(1-yy*6,0,1);sp=noise(b=.12,lo=90)
out('shingle',(one*.62+v[i][...,None]+(sp*.062+mid*.02)[...,None]+(rng.normal(0,.006,(187,3))[i]))*(1-.62*sd[...,None]),yy*2.8+rng.uniform(0,1.6,187)[i]+sp*.32,1.1)
# chip-seal asphalt, 2.5 m tile: many small stones in a dark binder, worn light on top
g=np.full((N,N),.33,np.float32);hh=np.zeros((N,N),np.float32);tn=np.zeros((N,N,3),np.float32)
for k in range(30000):
    x,y0=rng.uniform(0,N,2);r=rng.uniform(1.6,4.6);c=rng.uniform(.38,.8);w=rng.normal(0,.035);p=cv2.ellipse2Poly((0,0),(int(r*8),int(r*rng.uniform(.6,1)*8)),int(rng.uniform(0,180)),0,360,60)
    for ox in(0,-N,N):
        for oy in(0,-N,N):
            if -6<x+ox<N+6 and -6<y0+oy<N+6:q=p+np.int32([(x+ox)*8,(y0+oy)*8]);cv2.fillPoly(g,[q],float(c),cv2.LINE_AA,3);cv2.fillPoly(hh,[q],float(r*.3),cv2.LINE_AA,3);cv2.fillPoly(tn,[q],[w,w*.3,-w],cv2.LINE_AA,3)
g=cv2.GaussianBlur(g,(3,3),0);out('asph',one*g[...,None]+tn+(big*.02+fine*.02)[...,None],cv2.GaussianBlur(hh,(3,3),0),1.25,q=74)
# broom finished concrete with pores and faint stains, 3 m tile
br=noise(b=.35,lo=50,ax=.18);po=(noise(b=.2,lo=80)>2.7).astype(float);cb=one*np.array([.70,.685,.65])+(br*.014+fine*.018+big*.03+mid*.014)[...,None]-po[...,None]*.12
out('conc',cb,br*.22+fine*.12-po,1)
# sidewalk: 3 m along with a tooled joint every 1.5 m (v is along the street, u across)
yy,xx=np.mgrid[0:N,0:N];j=np.minimum(yy%(N//2),N//2-yy%(N//2));m=np.clip((j-2)/4,0,1);ed=np.clip(1-j/26,0,1)*.045
out('walk',(cb+ed[...,None])*(.45+.55*m[...,None])+np.where(yy[...,None]<N//2,.018,-.018),br*.22+m*3.2,1)
# mown lawn, 3 m tile, and a dry one
G=rd('grass_c');gn=cv2.imread('tex/grass_n.png');G=np.clip((G-.5)*1.12+.47,0,1);L=G.mean(2,keepdims=True);G=(G*.62+L*.38)*np.array([1.36,1.27,1.12])+.035;out('grass',G,q=74);cv2.imwrite(f'{OUT}/grass_n.webp',gn,[cv2.IMWRITE_WEBP_QUALITY,60])
for n,e in(('brick','brick'),('cedar','cedar'),('bark','bark')):out(n,rd(e+'_c'),size=1024 if n!='bark' else 512);cv2.imwrite(f'{OUT}/{n}_n.webp',cv2.resize(cv2.imread(f'tex/{e}_n.png'),(1024,1024) if n!='bark' else (512,512)),[cv2.IMWRITE_WEBP_QUALITY,68])
# stacked ledge stone like the veneer between garage doors here, 1.6 m tile
i,d=blocks(18,6,2,.41,rough_edges=1.4);m=np.clip((d-1.2)/3.2,0,1);base=pick(i,108,['#8b8378','#75706a','#9a9184','#68625b','#a39a8b','#7f7468','#8f8a84'],.045)+(fine*.03+mid*.045)[...,None]
out('stone',mix(col('#2f2b27'),base,m),m*3.2+rng.uniform(0,2.4,108)[i]*m+mid*.5+fine*.25,1.2)
# helper: red = slow drift, green = patches, blue = sealed cracks over 12 m
n1=noise(b=2.1,lo=1,hi=9);n2=noise(b=1.5,lo=5,hi=60);ck=np.zeros((N,N),np.float32)
def crack(x,y,a,L,w,wob=.35):
    P=[(x,y)]
    while L>0:a2=a+rng.normal(0,wob);x+=np.cos(a2)*14;y+=np.sin(a2)*14;L-=14;P.append((x,y))
    for ox in(0,-N,N):
        for oy in(0,-N,N):cv2.polylines(ck,[np.int32((np.array(P)+[ox,oy])*8)],False,1.,int(max(1,w)),cv2.LINE_AA,3)
for k in range(5):crack(rng.uniform(0,N),rng.uniform(0,N),rng.choice([0,1.57])+rng.normal(0,.1),rng.uniform(500,1100),rng.integers(4,8))
for k in range(9):crack(rng.uniform(0,N),rng.uniform(0,N),rng.uniform(0,6.28),rng.uniform(120,380),rng.integers(2,5),.5)
z=np.dstack([np.clip(n1*.16+.5,0,1),np.clip(n2*.16+.5,0,1),np.clip(cv2.GaussianBlur(ck,(3,3),0),0,1)]);cv2.imwrite(f'{OUT}/noise.webp',(z[...,::-1]*255).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,90])
# leaves, 2 x 2 sheet with see-through edges: summer ash, cottonwood, spruce bough, shrub
H=1024;A=np.zeros((2*H,2*H,4),np.float32)
def leaf(x,y,a,L,w,c,cell):
    t=np.linspace(0,1,9);pr=np.sin(np.pi*t**.8)*w/2;ca,sa=np.cos(a),np.sin(a);up=[(x+ca*L*q-sa*p,y+sa*L*q+ca*p) for q,p in zip(t,pr)];dn=[(x+ca*L*q+sa*p,y+sa*L*q-ca*p) for q,p in zip(t,pr)][::-1]
    P=lambda v:np.int32(np.array(v)*8);c=np.array(c);cv2.fillPoly(A,[P(up+dn)],[*(c).tolist(),1.],cv2.LINE_AA,3);cv2.fillPoly(A,[P(up+[(x+ca*L,y+sa*L),(x,y)])],[*(c*1.16).tolist(),1.],cv2.LINE_AA,3);cv2.line(A,tuple(P([(x,y)])[0]),tuple(P([(x+ca*L*.92,y+sa*L*.92)])[0]),[*(c*1.4).tolist(),1.],2,cv2.LINE_AA,3)
def spray(ox,oy,cols,nt,ln,L,W,sp):
    for k in range(nt):
        a0=k/nt*6.283+rng.normal(0,.3);R=rng.uniform(.55,1)*H*.47;x,y=ox+H/2,oy+H/2;P=[(x,y)];a=a0
        for q in range(9):a+=rng.normal(0,.12);x+=np.cos(a)*R/9;y+=np.sin(a)*R/9;P.append((x,y))
        cv2.polylines(A,[np.int32(np.array(P)*8)],False,[.24,.19,.14,1.],5,cv2.LINE_AA,3)
        for q in range(ln):
            t=rng.uniform(.1,1);i=min(8,int(t*9));px=P[i][0]+(P[i+1][0]-P[i][0])*(t*9-i);py=P[i][1]+(P[i+1][1]-P[i][1])*(t*9-i);b=a0+rng.choice([-1,1])*rng.uniform(.3,1.25);dep=q/ln;c=col(cols[rng.integers(len(cols))])*(.5+.62*dep)*rng.uniform(.85,1.12);leaf(px,py,b,rng.uniform(*L),rng.uniform(*W),c,0)
spray(0,0,['#5f7f33','#6b8d3a','#527030','#7a9a45','#47642a'],21,40,(58,92),(22,34),1)
spray(H,0,['#6f8a3c','#7d933f','#8d9c46','#5d7a34','#9c9c48'],19,30,(48,70),(42,60),1)
# spruce bough: a stem with side twigs, all in needles
def twig(x,y,a,L,s):
    n=int(L/5)
    for q in range(n):
        t=q/n;px,py=x+np.cos(a)*L*t,y+np.sin(a)*L*t+18*t*t*s
        for sg in(-1,1):
            b=a+sg*rng.uniform(.55,1.0);l=rng.uniform(18,27)*(1.1-.45*t);c=col(['#4d6f5c','#5c7f6d','#3d5a49','#6f927f','#46664f'][rng.integers(5)])*rng.uniform(.6,1.12);cv2.line(A,(int(px*8),int(py*8)),(int((px+np.cos(b)*l)*8),int((py+np.sin(b)*l)*8)),[*c.tolist(),1.],3,cv2.LINE_AA,3)
ox,oy=0,H;twigs=[]
for k in range(17):
    t=.06+k/17*.9
    for sg in(-1,1):twigs.append((ox+H*(.04+t*.9),oy+H*.5,sg*rng.uniform(.75,1.05),H*.46*(1.04-t)*rng.uniform(.85,1.1)))
for x,y,a,L in twigs:twig(x,y,a,max(36,L),0)
twig(ox+H*.03,oy+H*.5,0,H*.94,0)
spray(H,H,['#4f6b2e','#5d7a36','#6f8c42','#3f5826','#86954a'],24,44,(34,58),(18,28),1)
A=np.clip(A,0,1);al=A[...,3];rgb=A[...,:3].copy();m=(al>.5).astype(np.float32)
rgb*=m[...,None]
for s in(3,9,27,81,161):
    w=cv2.blur(m,(s,s));bl=cv2.blur(rgb,(s,s))/np.maximum(w,1e-5)[...,None];fill=(m<.5)&(w>1e-4);rgb[fill]=bl[fill];m=np.maximum(m,fill.astype(np.float32));rgb*=m[...,None]
im=(np.dstack([rgb[...,::-1],al])*255).astype(np.uint8);im=cv2.resize(im,(1536,1536),interpolation=cv2.INTER_AREA);cv2.imwrite(f'{OUT}/leaf_c.webp',im,[cv2.IMWRITE_WEBP_QUALITY,84])
json.dump(MEAN,open('means.json','w'));print(MEAN)
