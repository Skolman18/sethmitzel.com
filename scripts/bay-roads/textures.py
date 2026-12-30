"""Road pictures, made from numbers (original work, no outside pictures). Needs numpy, scipy, opencv-python.
road-stone.webp: 1.5 m tile. Red: how light the stone or binder is. Green, blue: slope of the surface.
road-wear.webp: 32 m tile. Red: distance to a tar-sealed crack (0.25 m = white). Green: distance to a hairline crack. Blue: oil and tire marks.
Run: python3 textures.py ../../billionaire-list/bay2/real/tex"""
import sys,numpy as np,cv2
from scipy.spatial import cKDTree
out=sys.argv[1];R=np.random.default_rng(26)
def noise(n,f,o=5):
    a=np.zeros((n,n),np.float32);w=1
    for i in range(o):
        k=f*2**i
        if k>n:break
        g=R.random((k,k),np.float32);g=np.pad(g,2,mode='wrap');s=n//k
        b=cv2.resize(g,None,fx=s,fy=s,interpolation=cv2.INTER_CUBIC)[2*s:2*s+n,2*s:2*s+n];a+=w*(b-.5);w*=.55
    return a
# --- stones: a dense graded mix, 3 to 13 mm, some worn flat on top, set in dark binder
N=1024;yy,xx=np.mgrid[0:N,0:N];P=np.stack([xx.ravel(),yy.ravel()],1)+.5
pts=[];rad=[];cell=np.zeros((N,N),bool)
for r,tries in((4.4,2600),(3.1,9000),(2.0,26000),(1.3,42000)):
    for x,y in R.random((tries,2))*N:
        q=r*R.uniform(.8,1.2);k=int(q*.8);ix=np.arange(int(x)-k,int(x)+k+1)%N;iy=np.arange(int(y)-k,int(y)+k+1)%N
        if cell[np.ix_(iy,ix)].any():continue
        cell[np.ix_(iy,ix)]=True;pts.append((x,y));rad.append(q)
pts=np.array(pts);rad=np.array(rad);T=cKDTree(pts,boxsize=N);w1=noise(N,64,4)*3;w2=noise(N,64,4)*3
Q=np.stack([(xx+.5+w1).ravel()%N,(yy+.5+w2).ravel()%N],1);d,i=T.query(Q,k=3)
e=d/rad[i];j=e.argmin(1);n=np.arange(len(j));near=e[n,j].reshape(N,N);sid=i[n,j].reshape(N,N)
tone=R.choice([.20,.27,.33,.40,.50,.62],len(pts),p=[.14,.25,.27,.19,.10,.05])+R.normal(0,.02,len(pts));bare=R.random(len(pts))
tilt=R.normal(0,.22,(len(pts),2));dx=(xx+w1-pts[sid,0]+N/2)%N-N/2;dy=(yy+w2-pts[sid,1]+N/2)%N-N/2
top=np.clip(1.25-near,0,.42)/.42;stone=np.clip((1.12-near)*4,0,1)
fine=noise(N,256,3);h=top*(.8+.35*bare[sid])+stone*(tilt[sid,0]*dx+tilt[sid,1]*dy)/rad[sid]*.5+fine*.16*(1-stone)+noise(N,8,3)*.25
show=stone*np.clip(bare[sid]*1.5-.15,0,1) # many stones still wear a film of binder
col=.155+fine*.05+(tone[sid]-.155+fine*.04)*show;col*=.80+.2*np.clip(top+.2,0,1)
h=cv2.GaussianBlur(np.tile(h,(3,3)),(0,0),.7)[N:2*N,N:2*N];gx=(np.roll(h,-1,1)-np.roll(h,1,1));gy=(np.roll(h,-1,0)-np.roll(h,1,0))
im=np.stack([np.clip(.5+gy*.42,0,1),np.clip(.5+gx*.42,0,1),np.clip(col*1.5,0,1)],2)
cv2.imwrite(out+'/road-stone.webp',(im*255).round().astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,84]);print('stone mean',float((np.clip(col*1.5,0,1)).mean()),len(pts))
# --- wear: cracks wander, branch and stop. Drawn at twice the size, kept as distances so the edges stay sharp up close
M=2048;S=M/32
def wander(im,x,y,a,L,w,turn,branch=0):
    p=[(x,y)];b=a
    for k in range(int(L/.18)):
        b+=R.normal(0,turn);b+=(a-b)*.16;x+=np.cos(b)*.18;y+=np.sin(b)*.18;p.append((x,y))
        if branch and R.random()<branch:wander(im,x,y,b+R.choice([-1,1])*R.uniform(.5,1.2),L*R.uniform(.12,.35),max(1,w-1),turn*1.3)
    q=np.array(p)*S
    for ox in(-M,0,M):
        for oy in(-M,0,M):cv2.polylines(im,[np.int32((q+[ox,oy])*8)],False,255,w,cv2.LINE_AA,3)
tar=np.zeros((M,M),np.uint8);hair=tar.copy()
for k in range(15):wander(tar,*(R.random(2)*32),R.choice([0,np.pi/2])+R.normal(0,.1),R.uniform(4,13),2,.34,.012)
for k in range(46):wander(hair,*(R.random(2)*32),R.random()*6.28,R.uniform(1.5,7),1,.5,.05)
for k in range(5): # small nets of cracks
    cx,cy=R.random(2)*32
    for z in range(26):wander(hair,cx+R.normal(0,.55),cy+R.normal(0,.55),R.random()*6.28,R.uniform(.4,1.1),1,.55)
def dist(im,span):
    a=np.tile(im,(3,3))[M//2:M//2+2*M,M//2:M//2+2*M];q=cv2.distanceTransform((a<110).astype(np.uint8),cv2.DIST_L2,5)[M//2:M//2+M,M//2:M//2+M];return np.clip(q/S/span,0,1)
oil=np.zeros((M,M),np.float32)
for k in range(150):
    x,y=R.random(2)*M;r=abs(R.normal(.10,.13))*S+2;a=R.uniform(.25,1)
    for ox in(-M,0,M):
        for oy in(-M,0,M):
            c=np.zeros(1)
            if -99<x+ox<M+99 and -99<y+oy<M+99:
                g=np.zeros((M,M),np.float32);cv2.ellipse(g,(int(x+ox),int(y+oy)),(int(r),int(r*R.uniform(.6,1))),R.uniform(0,180),0,360,float(a),-1);oil=np.maximum(oil,g)
oil=cv2.GaussianBlur(oil,(0,0),2.2)*np.clip(.75+noise(M,64,4),0,1.2)
im=np.stack([np.clip(oil,0,1),dist(hair,.12),dist(tar,.25)],2);im=cv2.resize(im.astype(np.float32),(1024,1024),interpolation=cv2.INTER_AREA)
cv2.imwrite(out+'/road-wear.webp',(im*255).round().astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,88])
