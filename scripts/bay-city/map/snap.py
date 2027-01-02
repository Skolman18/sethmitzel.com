import numpy as np,cv2,json
from scipy import ndimage as nd
MX0,MX1,MZ0,MZ1=-1536,256,-5376,-3584
o=np.load('fine.npy');rgb=np.ascontiguousarray(np.moveaxis(o,0,2));lab=cv2.cvtColor(rgb,cv2.COLOR_RGB2LAB).astype(np.float32)
ch=nd.gaussian_filter(np.hypot(lab[...,1]-128,lab[...,2]-128),1.2);L=nd.gaussian_filter(lab[...,0],1.2)
ex=nd.gaussian_filter(2*rgb[...,1].astype(np.float32)-rgb[...,0]-rgb[...,2],1.2) # greenness
pave=np.clip(1-np.maximum(ex-4,0)/14,0,1)*np.clip((L-70)/50,0,1)   # 1 pavement, 0 grass, trees and shade
R=json.load(open('roads.json'));mile=[r for r in R if 'p0' in r]
T=np.arange(-16,16.01,.5);OF=np.arange(-6,6.01,.5)
def line(p,step=8):
    S=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))];n=max(3,int(S[-1]/step)+1);s=np.linspace(0,S[-1],n);q=np.c_[np.interp(s,S,p[:,0]),np.interp(s,S,p[:,1])];d=np.gradient(q,axis=0);return q,d/(np.hypot(*d.T)[:,None]+1e-9)
def score(q,d):
    N=np.c_[-d[:,1],d[:,0]];A=np.zeros((len(q),len(T)))
    for k in(-3,-1,1,3):
        P=q[:,None]+N[:,None]*T[None,:,None]+d[:,None]*k;A+=nd.map_coordinates(pave,[(P[...,1]-MZ0)*2,(P[...,0]-MX0)*2],order=1,mode='constant',cval=.5)/4
    out=np.zeros((len(q),len(OF)))
    for i,f in enumerate(OF):
        t=T-f;out[:,i]=A[:,abs(t)<=3.6].mean(1)-.5*(A[:,(t>5.5)&(t<8)].mean(1)+A[:,(t<-5.5)&(t>-8)].mean(1))
    return out
off=[]
for r in mile:
    q,d=line(np.array(r['p0']));s=score(q,d);n=len(q);lam=1.1;D=abs(OF[:,None]-OF[None]);C=s[0].copy();B=[]
    for i in range(1,n):
        M=C[None]-lam*D**2;b=M.argmax(1);B.append(b);C=M.max(1)+s[i]
    k=C.argmax();path=[k]
    for b in B[::-1]:k=b[k];path.append(k)
    f=nd.gaussian_filter1d(OF[np.array(path[::-1])],2,mode='nearest');r['p']=(q+np.c_[-d[:,1],d[:,0]]*f[:,None]);r['f']=f
    off+=list(f)
print('moved by: typical',np.median(np.abs(off)).round(2),'most',np.max(np.abs(off)))
def near(p,P):
    b=(1e9,None)
    for a,c in zip(P[:-1],P[1:]):
        t=np.clip(((p-a)@(c-a))/((c-a)@(c-a)+1e-9),0,1);e=a+(c-a)*t;h=np.hypot(*(e-p));b=min(b,(h,tuple(e)))
    return b
def pull(P,k,to,reach=32):
    # carry an end over to where the streets meet, easing the change along the last stretch
    P=P if k==0 else P[::-1];S=np.r_[0,np.cumsum(np.hypot(*np.diff(P,axis=0).T))];w=np.clip(1-S/min(reach,S[-1]),0,1);w=w*w*(3-2*w);P=P+(np.array(to)-P[0])*w[:,None];return P if k==0 else P[::-1]
for r in mile:r['dead']=[True,True]
ends=[(r,k) for r in mile for k in(0,-1)];done=set()
for r,k in ends:
    if (id(r),k) in done:continue
    g=[(s,m) for s,m in ends if np.hypot(*(np.array(s['p0'][m])-np.array(r['p0'][k])))<1.5]
    if len(g)>1:
        c=np.mean([s['p'][m] for s,m in g],0)
        for s,m in g:s['p']=pull(s['p'],m,c);s['dead'][m]=False;done.add((id(s),m))
for r,k in ends:
    if (id(r),k) in done:continue
    e0=np.array(r['p0'][k]);b=None
    for s in mile:
        if s is not r and near(e0,np.array(s['p0']))[0]<1.5:
            h=near(r['p'][k],s['p']);b=h if b is None or h<b else b
    if b:r['p']=pull(r['p'],k,b[1]);r['dead'][k]=False
new=[(r['p'],r['dead']) for r in mile]
im=cv2.cvtColor(rgb,cv2.COLOR_RGB2BGR);im2=cv2.resize(im,None,fx=2,fy=2,interpolation=cv2.INTER_CUBIC);f=lambda x,z:((x+1536)*4,(z+5376)*4)
for r,(P,dead) in zip(mile,new):
    r['p']=np.round(P,2).tolist();r['dead']=dead;r.pop('f');r.pop('w',None);cv2.polylines(im2,[np.int32([f(*p) for p in r['p']])],False,(255,0,255),2)
json.dump(R,open('roads2.json','w'))
def crop(x,z,w=65,h=50):a,b=f(x-w/2,z-h/2);return im2[int(b):int(b+h*4),int(a):int(a+w*4)].copy()
S=[(-378,-4780),(-378,-4600),(-378,-4400),(-378,-4200),(-378,-4000),(-420,-3790),(-620,-3725),(-900,-3715),(-320,-5050),(-420,-5230),(-500,-4990),(-560,-4820),(-630,-4680),(-470,-4822),(-720,-4300),(-735,-4100),(-850,-4050),(-780,-3850),(-950,-3880),(-1300,-5208),(-1200,-5100),(-1090,-5130),(-1350,-4740),(-1380,-4480)]
cv2.imwrite('crops.jpg',np.vstack([np.hstack([cv2.copyMakeBorder(cv2.putText(crop(*s),str(k+i),(5,25),0,.8,(0,255,255),2),2,2,2,2,0) for i,s in enumerate(S[k:k+6])]) for k in range(0,24,6)]))
