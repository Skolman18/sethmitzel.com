# ---- shoulder-length hair: strips that leave a parting, lie on the scalp, then hang and rest on neck, shoulders and hood
hv=np.unique(BT[(W0[BT][:,:,NI.index('Head')]>.5).all(1)]);hv=hv[hv<13380];top=V[hv][:,1].max();fore=LM[10].copy();chin=LM[152];face=fore[1]-chin[1];fore[1]+=.155*face;ear=LM[127];earx=np.abs(LM[[127,356],0]).mean()
bod=np.unique(BT);bod=bod[bod<13380];bod=bod[V[bod][:,1]>ny-.8]
CPT=np.r_[V[bod],FP,QH];qn=normals(QH,HT);qc=QH.reshape(m,k,3).mean(0);qc=np.tile(qc,(m,1));sgn=np.sign(((QH-qc)*qn).sum(1));CNN=np.r_[nb[bod],normals(FP,FT),qn*sgn[:,None]];up=(CPT[:,1]>ny-2.2);CPT=CPT[up];CNN=CNN[up];ck=cKDTree(CPT);hk_=cKDTree(V[hv]);hn=nb[hv]
def near(p,K=ck,P_=CPT,N_=CNN):
    d,i=K.query(p,k=6);w=1/(d+.03)**2;w/=w.sum(-1,keepdims=True);q=(P_[i]*w[...,None]).sum(-2);n=(N_[i]*w[...,None]).sum(-2);n/=np.linalg.norm(n,axis=-1,keepdims=True)+1e-9;return q,n
sk_=(np.arange(len(CPT))<up[:len(bod)].sum())&(CPT[:,1]>chin[1]+.05);ks=cKDTree(CPT[sk_]);
def touchy(p,back):
    a=near(p);b=near(p,ks,CPT[sk_],CNN[sk_]);w=back[:,None];return np.where(w,b[0],a[0]),np.where(w,b[1],a[1])
scalp=lambda p:near(p,hk_,V[hv],hn)
crown=scalp(np.array([.08,top+.2,LM[10,2]-1.25]))[0]
q=V[BT];ar=np.linalg.norm(np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0]),axis=1);cand=np.nonzero(np.isin(BT,hv).all(1))[0];t=rng.choice(cand,60000,p=ar[cand]/ar[cand].sum());r1,r2=np.sqrt(rng.random(60000)),rng.random(60000);S0=V[BT[t,0]]*(1-r1)[:,None]+V[BT[t,1]]*(r1*(1-r2))[:,None]+V[BT[t,2]]*(r1*r2)[:,None]
def zone(p):
    x,y,z=p.T;zf=ear[2]-z
    # high forehead; the line falls down the temple to just in front of the ear, goes round it and across the nape
    tem=np.clip((np.abs(x)-.38)/.35,0,1);low=np.interp(zf,[-.75,-.42,-.18,-.02,.12,.42,.62,.85,1.6],[fore[1]+.02,fore[1]-.10,fore[1]-.45,ear[1]+.22,ear[1]+.34,ear[1]+.32,ear[1]+.0,ear[1]-.35,ear[1]-.42]);return y>low
S0=S0[zone(S0)];_sh=S0.copy();_sh[:,1]-=.13;_shz=S0.copy();_shz[:,2]+=.10;_shz[:,1]-=.05;edge_=(~zone(_sh)|~zone(_shz))&(S0[:,2]>ear[2]+.02);Se=S0[edge_];ke=[];te=cKDTree(Se);de=np.zeros(len(Se),bool)
for i in range(len(Se)):
    if not de[i]:ke.append(i);de[te.query_ball_point(Se[i],.040)]=True
Se=Se[ke];S0=S0[~edge_];keep=[];tr=cKDTree(S0);dead=np.zeros(len(S0),bool)
for i in range(len(S0)):
    if not dead[i]:keep.append(i);dead[tr.query_ball_point(S0[i],.070)]=True
fine=np.r_[np.zeros(len(keep),bool),np.ones(len(Se),bool)];pt=np.r_[S0[keep],Se];M_=len(pt);print('fine',fine.sum())
part=.40-.30*np.clip((LM[10,2]-pt[:,2])/1.3,0,1);side=np.where(pt[:,0]>part,1.,-1.);bk=np.clip((crown[2]+.05-pt[:,2])/.45,0,1)
_,n0=scalp(pt);d=np.c_[side*(1-.75*bk),-.15-.6*bk,-.42*(1-bk)-.25*bk]+rng.normal(0,.10,(M_,3));lay=np.where(fine,rng.random(M_)*.45,rng.random(M_))
d-=(d*n0).sum(1)[:,None]*n0;d/=np.linalg.norm(d,axis=1,keepdims=True);cur=pt.copy();path=[cur];ST=.12;neckz=jn('Neck1')[2]*.5+jn('Head')[2]*.5;tipy=chin[1]-.52+rng.normal(0,.17,M_)+.10*(1-lay);ph_=rng.uniform(0,6.28,M_);cl_=np.floor((np.arctan2(pt[:,0],pt[:,2])+np.pi)*3.2)*1.7;tuck=np.ones(M_,bool);run=np.zeros(M_);rest=np.zeros(M_)
for it in range(70):
    live=(cur[:,1]>tipy)&(tuck|(rest<.12+.2*lay));q_,n_=touchy(cur,tuck);sd=((cur-q_)*n_).sum(1);onh=(cur[:,1]>ear[1]+.25);g_=np.clip(.10+.35*np.clip(.75-n_[:,1],0,1),0,.42)
    d=d*(1-g_)[:,None]+np.array([0,-1,0])*g_[:,None]
    # loose waves further down, neighbours together
    low=np.clip((ear[1]+.1-cur[:,1])/1.1,0,1);d[:,0]+=low*.17*np.sin(run*3.6+cl_+ph_*.18)+low*.05*np.sign(cur[:,0])*(np.abs(cur[:,0])<1.35);d[:,2]+=low*.13*np.cos(run*3.1+cl_*1.3+ph_*.2)
    d/=np.linalg.norm(d,axis=1,keepdims=True);nx_=cur+d*ST*live[:,None]
    q_,n_=touchy(nx_,tuck);sd=((nx_-q_)*n_).sum(1);off=.045+lay*(.10+.05*np.clip(run/.6,0,1))+low*lay*.24
    under=tuck&(nx_[:,1]<chin[1]+.38);pushed=np.where(under,0,np.maximum(off-sd,0));pull=np.where(onh,np.clip(sd-off,0,.08)*.8,0);nx_=nx_+n_*(pushed-pull)[:,None]
    # keep the face clear: in front of the ears the hair stays outside the cheeks
    f_=np.clip((nx_[:,2]-(ear[2]+.10))/.3,0,1)*(nx_[:,1]<fore[1]-.15);w_=(earx+.04+lay*.12);s_=np.sign(nx_[:,0]);nx_[:,0]=np.where(f_>0,s_*np.maximum(np.abs(nx_[:,0]),np.abs(nx_[:,0])*(1-f_)+w_*f_),nx_[:,0]);nx_[:,2]-=f_*np.clip(nx_[:,2]-(ear[2]+.34),0,1)*.35
    rr_=np.hypot(nx_[:,0],nx_[:,2]-neckz)+1e-6;kr=np.where(under,np.maximum(rr_,.66+.22*lay)/rr_,1);nx_[:,0]*=kr;nx_[:,2]=neckz+(nx_[:,2]-neckz)*kr
    lim=1.22+.22*lay;nx_[:,0]=np.clip(nx_[:,0],-lim,lim);nx_[:,2]=np.maximum(nx_[:,2],ear[2]-1.55)
    nx_=np.where(live[:,None],nx_,cur);dd=nx_-cur;l_=np.linalg.norm(dd,axis=1);d=np.where((l_>1e-5)[:,None],dd/np.maximum(l_,1e-6)[:,None],d);run+=l_;touch=(cur[:,1]<chin[1]+.45)&(sd<off+.05)&(n_[:,1]>.25);rest+=l_*touch;cur=nx_;path.append(cur)
path=np.array(path);ln=np.r_[np.zeros((1,M_)),np.cumsum(np.linalg.norm(np.diff(path,axis=0),axis=2),0)];print('strips',M_,'length cm',np.percentile(ln[-1]*10,[5,50,95]))
SEG=13;pp=np.zeros((SEG+1,M_,3))
for i in range(M_):
    a=ln[:,i]
    sm=path[:,i].copy()
    for _ in range(2):sm[1:-1]=(sm[:-2]+2*sm[1:-1]+sm[2:])/4
    for c_ in range(3):pp[:,i,c_]=np.interp(np.linspace(0,a[-1],SEG+1),a+np.arange(len(a))*1e-9,sm[:,c_])
_f=np.linspace(0,1,SEG+1)[:,None];_dn=np.clip((ear[1]+.35-pp[...,1])/1.3,0,1)**1.2;_g=np.round(np.arctan2(pp[-1,:,0],pp[-1,:,2])*4.2);_gr=np.random.default_rng(8);_ph=_gr.uniform(0,6.28,40)[(_g+20).astype(int)]+_gr.normal(0,.35,M_);_am=_gr.uniform(.6,1.25,40)[(_g+20).astype(int)]*_gr.uniform(.8,1.2,M_)
_dp=ear[1]-pp[...,1];_o=pp.copy();_o[...,1]=0;_o[...,2]-=neckz;_o/=np.linalg.norm(_o,axis=2,keepdims=True)+1e-9;_t=np.stack([_o[...,2],np.zeros_like(_dp),-_o[...,0]],-1);_w=_dn*_am
pp=pp+_t*(.115*_w*np.sin(_dp*5.6+_ph))[...,None]+_o*(.075*_w*np.maximum(np.cos(_dp*5.0+_ph*1.3),-.3)+.05*_dn)[...,None]
def strips(pp,nm,wd,cols,wgt,taper,name,SEG,root=.22):
    M_=pp.shape[1];tn=np.gradient(pp,axis=0);tn/=np.linalg.norm(tn,axis=2,keepdims=True)+1e-9;sdv=np.cross(tn,nm);sdv/=np.linalg.norm(sdv,axis=2,keepdims=True)+1e-9
    f=np.linspace(0,1,SEG+1);tw=rng.normal(0,.30,M_)[None,:,None]*(.3+f)[:,None,None];sdv=sdv*np.cos(tw)+nm*np.sin(tw);P2=np.zeros((M_,SEG+1,2,3));N2=P2.copy();U2=np.zeros((M_,SEG+1,2,2))
    for a,s in((0,-1),(1,1)):
        P2[:,:,a]=(pp+sdv*(wd[None]*(1-taper*f[:,None]**2)*np.interp(f,[0,.09,.2],[root,.75,1])[:,None])[...,None]*s/2).transpose(1,0,2);v=nm*.9+sdv*s*.2;N2[:,:,a]=(v/np.linalg.norm(v,axis=2,keepdims=True)).transpose(1,0,2);U2[:,:,a,0]=((cols+.03+.94*a)/8*.5)[:,None];U2[:,:,a,1]=.504+.49*f
    b=np.arange(M_)[:,None]*(SEG+1)*2+np.arange(SEG)*2;b=b.ravel();T=np.r_[np.c_[b,b+1,b+3],np.c_[b,b+3,b+2]];P3=P2.reshape(-1,3);add(P3,T,U2.reshape(-1,2),wgt(P3),N2.reshape(-1,3),name=name)
nm=np.stack([near(pp[j])[1] for j in range(SEG+1)]);ax_=np.array([0,0,V[hv][:,2].mean()]);rd=pp-ax_;rd[...,1]=0;rd/=np.linalg.norm(rd,axis=2,keepdims=True);w=np.clip((ear[1]+.2-pp[...,1])/.5,0,1)[...,None]*.8;nm=nm*(1-w)+rd*w
for _ in range(2):nm[1:-1]=(nm[:-2]+2*nm[1:-1]+nm[2:])/4
nm/=np.linalg.norm(nm,axis=2,keepdims=True)
def wh(P):
    t=np.clip((chin[1]+.15-P[:,1])/.8,0,1)[:,None]*.55;return one('Head',len(P))*(1-t)+one('Spine1',len(P))*t
cols=np.where(lay<.42,rng.integers(0,3,M_),rng.integers(3,6,M_));strips(pp,nm,np.where(fine,rng.uniform(.06,.11,M_),rng.uniform(.15,.25,M_)),cols,wh,.35,'hair',SEG)
