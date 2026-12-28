# ---- hair: strands in tapered strips, growing away from the crown and lying on the head
hv=np.unique(BT[(W0[BT][:,:,NI.index('Head')]>.5).all(1)]);hv=hv[hv<13380];hk_=cKDTree(V[hv]);hn=nb[hv]
def near(p):
    d,i=hk_.query(p,k=8);w=1/(d+.03)**2;w/=w.sum(-1,keepdims=True);q=(V[hv[i]]*w[...,None]).sum(-2);n=(hn[i]*w[...,None]).sum(-2);n/=np.linalg.norm(n,axis=-1,keepdims=True);return q,n
top=V[hv][:,1].max();cz_=V[hv][:,2].mean();fore=LM[10];ear=LM[127];earx=np.abs(LM[[127,356],0]).mean()
crown=near(np.array([.10,top+.2,fore[2]-1.25]))[0];print('crown',crown,'top',top,'forehead',fore,'ear',ear)
def zone(p):
    """is it scalp, and how long is the hair there"""
    x,y,z=p[:,0],p[:,1],p[:,2];back=np.clip((fore[2]-z)/1.6,0,1)
    line=np.where(z>ear[2]-.10,fore[1]+.02-.0*x,0);side=z<ear[2]-.02
    # forehead line, down in front of the ear, over the ear, down behind it, and the neck line
    zf_=ear[2]-z;low=np.interp(zf_,[-.62,-.30,-.12,-.02,.12,.42,.62,.85,1.6],[fore[1]+.03,fore[1]-.02,fore[1]-.22,ear[1]+.18,ear[1]+.36,ear[1]+.34,ear[1]+.02,ear[1]-.30,ear[1]-.36]);on=(y>low);return on,back
q=V[BT];ar=np.linalg.norm(np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0]),axis=1);ok=np.isin(BT,hv).all(1);cand=np.nonzero(ok)[0];pr=ar[cand]/ar[cand].sum();t=rng.choice(cand,60000,p=pr);r1,r2=np.sqrt(rng.random(60000)),rng.random(60000);S0=V[BT[t,0]]*(1-r1)[:,None]+V[BT[t,1]]*(r1*(1-r2))[:,None]+V[BT[t,2]]*(r1*r2)[:,None];on,back=zone(S0);S0=S0[on];back=back[on]
# spread them out evenly
keep=[];tr=cKDTree(S0);dead=np.zeros(len(S0),bool)
for i in range(len(S0)):
    if dead[i]:continue
    keep.append(i);dead[tr.query_ball_point(S0[i],.074)]=True
S0=S0[keep];back=back[keep];print('strips',len(S0));SEG=6
for pt,tint in((S0,0),):
    _,n0=near(pt);d=pt-crown;d-=(d*n0).sum(1)[:,None]*n0;dl=np.linalg.norm(d,axis=1,keepdims=True);a0=rng.normal(0,.30,len(pt))+.18*np.clip((pt[:,2]-crown[2])/1.,0,1);d=d/np.maximum(dl,1e-6);sw=np.clip(1-dl[:,0]/.6,0,1)
    # a little swirl at the crown, sideways sweep in the fringe
    d=d+np.cross(n0,d)*(a0+.8*sw)[:,None];down=np.clip((fore[1]+.25-pt[:,1])/.5,0,1);d[:,1]-=down*1.1;d/=np.linalg.norm(d,axis=1,keepdims=True)
    upz=np.clip((pt[:,1]-(fore[1]+.02))/.5,0,1);front=np.clip((pt[:,2]-(crown[2]+.1))/.9,0,1);L_=.17+.13*np.clip((pt[:,1]-ear[1]-.2)/.5,0,1)+.56*upz+.20*front*upz;L_*=rng.uniform(.72,1.18,len(pt));lift=.02+.17*upz+(.02+.07*upz)*rng.random(len(pt));wd=rng.uniform(.10,.17,len(pt))*(.75+.25*upz)
    cur=pt+n0*.0;path=[cur];nm=[n0];h=L_/SEG
    for i in range(1,SEG+1):
        f=i/SEG;g_=d.copy();g_[:,1]-=.10+.30*f*np.clip(1-n0[:,1],0,1);nx_=cur+g_/np.linalg.norm(g_,axis=1,keepdims=True)*h[:,None];qh,nh_=near(nx_);off=lift*np.sin(np.clip(f*1.35+.12,0,1)*np.pi*.62)*(1-.25*f)+.035;gap=((nx_-qh)*nh_).sum(1)
        # over the face the fringe hangs free, elsewhere it stays close
        free=(nx_[:,2]>fore[2]-.35)&(nx_[:,1]<fore[1]+.1);tg=np.where(free,np.maximum(off,.10),off);nx_=nx_+nh_*(tg-gap)[:,None];d=nx_-cur;d/=np.linalg.norm(d,axis=1,keepdims=True);cur=nx_;path.append(cur);nm.append(nh_)
    path=np.array(path);nm=np.array(nm);tn=np.gradient(path,axis=0);tn/=np.linalg.norm(tn,axis=2,keepdims=True);sdv=np.cross(tn,nm);sdv/=np.linalg.norm(sdv,axis=2,keepdims=True);tw=rng.normal(0,.35,len(pt))[None,:,None];sdv=sdv*np.cos(tw)+nm*np.sin(tw)
    cols=rng.integers(0,8,len(pt));PP=[];UU=[];TT=[];NN=[];WW=[]
    for i in range(len(pt)):
        o=len(PP)
        for j in range(SEG+1):
            f=j/SEG;w=wd[i]*(1-.45*f**2)
            for s in(-1,1):PP.append(path[j,i]+sdv[j,i]*w*s/2*1.);UU.append([(cols[i]+.03+.94*(s+1)/2)/8*.5,.5+.004+.492*f]);v=nm[j,i]*.9+sdv[j,i]*s*.16+tn[j,i]*0;NN.append(v/np.linalg.norm(v))
        for j in range(SEG):a=o+j*2;TT+=[[a,a+1,a+3],[a,a+3,a+2]]
    add(np.array(PP),np.array(TT),np.array(UU),one('Head',len(PP)),np.array(NN),name='hair')
