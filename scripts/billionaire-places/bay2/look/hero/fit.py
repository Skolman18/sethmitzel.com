from base import *
from lm import marks
from scipy.optimize import lsq_linear
import glob,gzip,pickle
g=1;age=.10;mus=.35;wt=.38;ht=.3;race=dict(asian=.8,caucasian=.2)
V=body(g,age,mus,wt,ht,race,{});SKN=skin('ya',(1,1,1),None)
# eyes in, so the finder sees a face
hj=V[VG['joint-head'][0][0]:VG['joint-head'][0][1]+1].mean(0);print('head joint',hj,V[:,1].max())
top=V[np.unique(BT)][:,1].max();c=(0,top-1.25);s=3.4
def look(V):
    N=700;im,i,b,Q=front(V,SKN,c,s,N)
    E=piece('eyes/Low-Poly/Low-Poly',V);k=N/s;QE=np.c_[(E[0][:,0]-c[0])*k+N/2,N/2-(E[0][:,1]-c[1])*k,E[0][:,2]];T=[];U=[]
    for f in E[2]:
        for j in range(1,len(f)-1):T.append([f[0][0],f[j][0],f[j+1][0]]);U.append([f[0][1],f[j][1],f[j+1][1]])
    T=np.array(T);U=np.array(U);ii,bb,_=ras(np.r_[Q,QE],np.r_[BT,T+len(Q)],N,N);m=ii>=len(BT);t=ii[m]-len(BT);uv=(E[1][U[t]]*bb[m][...,None]).sum(1);et=img('eyes/HighPolyEyes/textures/brown_eye.png');h,w=et.shape[:2];im[m]=et[np.clip(((1-uv[:,1])*h).astype(int),0,h-1),np.clip((uv[:,0]*w).astype(int),0,w-1),:3]*.9
    return im,i,b
PH=np.load('lmA.npy').copy()
# the picture's mouth is a little open: close it. The jaw follows part of the way
UP=[78,191,80,81,82,13,312,311,310,415,308];LO=[78,95,88,178,87,14,317,402,318,324,308]
gap=(PH[14,1]-PH[13,1]);print('mouth gap px',gap)
C=PH.copy();mid=.35
for u,l in zip(UP,LO):
    y=PH[u,1]*(1-mid)+PH[l,1]*mid;C[u,1]=C[l,1]=y
my=PH[14,1];chin=PH[152,1];lipb=PH[17,1]
for i in range(468):
    if i in UP or i in LO:continue
    y=PH[i,1]
    if y>PH[13,1]+gap*.5 and i not in(61,291,146,375,57,287,43,273,106,335,204,424):
        t=np.clip((y-my)/(chin-my),0,1);C[i,1]-=gap*(1-mid)*(1-.62*t)*np.clip(1-abs(PH[i,0]-PH[14,0])/75,0,1)
np.save('lmClosed.npy',C)
def attach(V):
    im,i,b=look(V);P,sc=marks(im,(350,300),520);k=700/s;R=[]
    for p in P:
        x,y=np.clip(p[:2],0,699).astype(int);best=None
        for r in range(0,30):
            ys,xs=np.mgrid[max(0,y-r):min(700,y+r+1),max(0,x-r):min(700,x+r+1)];w=i[ys,xs]>=0
            if w.any():
                j=np.argmin(((ys-y)**2+(xs-x)**2)+(~w)*1e9);best=(ys.ravel()[j],xs.ravel()[j]);break
        t=i[best];R.append((t,b[best]))
    return im,P,sc,R
im,P,sc,R=attach(V);print('score',sc)
v=im.copy();[cv2.circle(v,(int(p[0]),int(p[1])),1,(0,255,0),-1) for p in P];cv2.imwrite('head0.png',v)
at=lambda V:np.array([(V[BT[t]]*b[:,None]).sum(0) for t,b in R])
def align(A,B,w):
    """turn, size and move A onto B"""
    w=w/w.sum();a=(A*w[:,None]).sum(0);b=(B*w[:,None]).sum(0);X=A-a;Y=B-b;U_,S_,Vt=np.linalg.svd((X*w[:,None]).T@Y);d=np.sign(np.linalg.det(Vt.T@U_.T));D=np.diag([1,1,d]);Rm=Vt.T@D@U_.T;k=(S_*np.diag(D)).sum()/((X**2).sum(1)*w).sum();return k*(X@Rm.T)+b,k,Rm
A=C*np.array([1,-1,-1])
mir=np.argmin(((P[:,None,:2]-np.c_[700-P[:,0],P[:,1]][None])**2).sum(2)+((P[:,None,2]-P[None,:,2])**2)*.2,axis=1)
def even(Q,k=.8):
    m=Q[mir]*np.array([-1,1,1]);return Q*(1-k/2)+m*k/2
oval=[10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109]
w=np.ones(468);w[oval]=.8
names=[]
for d in('head','eyes','nose','mouth','chin','cheek','forehead','eyebrows'):
    for f in sorted(glob.glob(f'{TG}{d}/*.target.gz')):
        n=os.path.basename(f)[:-10]
        if re_skip(n) if 're_skip' in globals() else any(x in n for x in('head-age','trans-in','head-trans','back-scale','laugh','dimples','mouth-angles','angle-','chin-bones')) and d!='eyes':continue
        names.append(d+'/'+n)
def delta(n):
    o=np.zeros_like(V0)
    for l in gzip.open(TG+n+'.target.gz','rt'):
        a=l.split()
        if len(a)==4 and a[0][0]!='#':o[int(a[0])]=[float(q) for q in a[1:]]
    return o
D=[delta(n) for n in names];print(len(names),'controls')
ax=np.array([1,1,.32]);tot=np.zeros(len(names));base=V.copy()
for it in range(5):
    M=at(V);Q,k,Rm=align(A,M,w);Q=even(Q);r=(Q-M);print(it,'off by mm',np.round(np.abs(r).mean(0)*100,2))
    Bm=np.stack([(at(d)*ax*w[:,None]).ravel() for d in D],1);y=((Q-at(base))*ax*w[:,None]).ravel();lam=.05
    q=lsq_linear(np.r_[Bm,lam*np.eye(len(D))],np.r_[y,np.zeros(len(D))],bounds=(0,1.0));tot=q.x;V=base+sum(t*d for t,d in zip(tot,D) if t>1e-3)
    if it==2:im,P,sc,R=attach(V);print('score',sc)
M=at(V);Q,k,Rm=align(A,M,w);Q=even(Q);print('after controls mm',np.round(np.abs(Q-M).mean(0)*100,2));print({n:round(float(t),2) for n,t in zip(names,tot) if t>.15})
# the last bit: bend the head so every point lands exactly
H=np.unique(BT);H=H[V[H][:,1]>hj[1]-1.2];res=(Q-M)*np.array([1,1,.45]);an=[];hv=V[H];zf=M[:,2].min()
far=hv[(hv[:,2]<zf-.35)|(hv[:,1]<M[152,1]-.45)|(hv[:,1]>M[10,1]+.55)];an=far[::7]
X=np.r_[M,an];Y=np.r_[res,np.zeros_like(an)]
def phi(d):return d
dd=np.linalg.norm(X[:,None]-X[None],axis=2);n=len(X);K=np.block([[phi(dd)-np.eye(n)*.03,np.c_[np.ones(n),X]],[np.c_[np.ones(n),X].T,np.zeros((4,4))]]);cf=np.linalg.solve(K,np.r_[Y,np.zeros((4,3))])
allv=np.where(V[:,1]>hj[1]-1.6)[0]
Z=V[allv];U_=phi(np.linalg.norm(Z[:,None]-X[None],axis=2))@cf[:n]+np.c_[np.ones(len(Z)),Z]@cf[n:]
fade=np.clip((Z[:,1]-(M[152,1]-.75))/.35,0,1);V[allv]+=U_*fade[:,None]
print('final mm',np.round(np.abs(Q-at(V)).mean(0)*100,2))
im,_,_=look(V);cv2.imwrite('head1.png',im);pickle.dump(dict(V=V,R=R,C=C,c=c,s=s,hj=hj),open('fit.pkl','wb'))
