from base import *
import pickle,bmesh
from scipy.spatial import cKDTree
from layout import new_uv
rng=np.random.default_rng(5);F=pickle.load(open('fit.pkl','rb'));V=F['V'].copy();C=pickle.load(open('cloth.pkl','rb'));LM=np.load('LM.npy');NI=[b[0] for b in B];J=joints(V);jn=lambda n:J[NI.index(n)];hem=C['hem'];ny=C['ny'];U1,kind=new_uv()
bl=V.copy()
for s in('left','right'):tgt(bl,f'expression/units/caucasian/eye-{s}-closure',1.)
bl-=V;VB=V.copy()
for s,S_ in(('l','Left'),('r','Right')): # hands at rest
    q=lambda n:V[VG[n][0][0]:VG[n][0][1]+1].mean(0);k=np.zeros(len(V))
    for v,w in WT[S_+'HandFinger1']:k[v]=w
    ax=q(f'joint-{s}-finger-2-1')-q(f'joint-{s}-finger-5-1');ax/=np.linalg.norm(ax);tip=q(f'joint-{s}-finger-3-4')
    for a,part in((q(f'joint-{s}-finger-3-1'),0),(q(f'joint-{s}-finger-3-2'),1),(q(f'joint-{s}-finger-3-3'),1)):
        d=tip-q(f'joint-{s}-hand');d/=np.linalg.norm(d);t=(V-a)@d;m=k*(np.clip(t/.12+.5,0,1)if part else 1);n=np.cross(ax,d);sg=1 if n[1]<0 else-1;an=np.radians(58*.42)*sg*m;r=V-a;c0=np.cos(an)[:,None];s0=np.sin(an)[:,None];V=a+r*c0+np.cross(ax,r)*s0+ax*(r@ax)[:,None]*(1-c0);tip=q(f'joint-{s}-finger-3-4')
from scipy.sparse import coo_matrix
X=dict(P=[],N=[],UV=[],T=[],W=[],B=[]);cnt=0;PART=[]
def add(P,T,UV,W,N=None,Bl=None,name=''):
    global cnt;P=np.asarray(P,float);T=np.asarray(T,int);X['P'].append(P);X['T'].append(T+cnt);X['UV'].append(np.asarray(UV,float));X['W'].append(W);X['N'].append(normals(P,T) if N is None else N);X['B'].append(np.zeros_like(P) if Bl is None else Bl);cnt+=len(P);PART.append((name,len(P),len(T)))
def corners(F,ok=None):
    K={};a=[];b=[];T=[]
    for f in F:
        if ok is not None and not ok(f):continue
        q=[]
        for v,u in f:
            if(v,u)not in K:K[v,u]=len(a);a.append(v);b.append(u)
            q.append(K[v,u])
        for i in range(1,len(q)-1):T.append([q[0],q[i],q[i+1]])
    return np.array(a),np.array(b),np.array(T)
one=lambda n,k:np.eye(NB)[[NI.index(n)]*k]
# ---- skin: head, neck, hands
see=np.zeros(len(V),bool);see|=V[:,1]>ny-.75
for (P_,u),S_ in zip(C['arms'],('Left','Right')):see|=(((VB-P_)@u>-.75)&((VB[:,0]>0)==(P_[0]>0))&(np.abs(VB[:,0])>3))
nb=normals(V,BT);a,b,T=corners(F0,lambda f:all(see[v] for v,_ in f) and all(kind[u]>0 for _,u in f) and len(set(kind[u] for _,u in f))==1 and np.ptp([U1[u][0] for _,u in f])<.2);print('skin faces left out',sum(all(see[v] for v,_ in f) for f in F0)-0);_s=cv2.GaussianBlur(cv2.imread('skin.png').astype(np.float32).mean(2),(0,0),7);_u=np.clip((U1[b]*2048).astype(int),0,2047);_d=np.clip((104-_s[_u[:,1],_u[:,0]])/26,0,1)
# the beard stands off the face: 3 to 7 mm, most at the chin, none on the lips or up the nose
_v=V[a];_ok=(_v[:,1]<LM[2,1]-.03)&(_v[:,1]>LM[152,1]-.3)&(_v[:,2]>LM[127,2])&(kind[b]==1);_lp=np.clip((np.hypot((_v[:,0]-LM[13,0])/abs(LM[61,0]),(_v[:,1]-LM[[13,14],1].mean())/.13)-1)/.35,0,1);_am=_d*_ok*_lp*(.03+.04*np.clip(1-np.hypot(_v[:,0]/.5,(_v[:,1]-LM[152,1]-.05)/.4),0,1));_sum=np.zeros(len(V));_n=np.zeros(len(V));np.add.at(_sum,a,_am);np.add.at(_n,a,1);_sum/=np.maximum(_n,1);_Ab=coo_matrix((np.ones(len(BT)*6),(np.r_[BT[:,0],BT[:,1],BT[:,2],BT[:,1],BT[:,2],BT[:,0]],np.r_[BT[:,1],BT[:,2],BT[:,0],BT[:,0],BT[:,1],BT[:,2]])),(len(V),len(V))).tocsr();_dg=np.maximum(np.asarray(_Ab.sum(1)).ravel(),1)
for _ in range(3):_sum=.4*_sum+.6*(_Ab@_sum)/_dg
_VV=V+nb*_sum[:,None];add(_VV[a],T,U1[b]*.5,W0[a],normals(_VV,BT)[a],bl[a],'skin')
for pn,R_ in(('eyes/Low-Poly/Low-Poly',R['eye']),('eyelashes/eyelashes02/eyelashes02',R['lash'])):
    P,uv,f,W,_=piece(pn,V);a,b,T=corners(f);u=np.clip(uv[b],.002,.998);add(P[a],T,np.c_[R_[0]+u[:,0]*R_[2],R_[1]+(1-u[:,1])*R_[3]],W[a],name=pn[:6])
# ---- hoodie. places in the clothes picture: front, back, ribs, plain, black, jeans
sx=lambda u,v:np.c_[.5+np.clip(u,.002,.998)*.5,np.clip(v,.002,.998)*.5]
XW=6.3;Y0=hem-.4;Y1=8.7;FR=(.0,.33);BK=(.33,.66)
def flat(P,back):
    u=P[:,0]/(2*XW)+.5;v=(Y1-P[:,1])/(Y1-Y0);r=BK if back else FR;return sx(1-u if back else u,r[0]+.004+v*(r[1]-r[0]-.008))
CP=C['P'].copy();CT=np.array([[f[0],f[i],f[i+1]] for f in C['F'] for i in range(1,len(f)-1)])
from scipy.sparse import coo_matrix
def adj(T,n):
    e=np.r_[T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]];e=np.r_[e,e[:,::-1]];A=coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),(n,n)).tocsr();A.data[:]=1;return A
A_=adj(CT,len(CP));dg=np.asarray(A_.sum(1)).ravel()[:,None]
e=np.sort(np.r_[CT[:,[0,1]],CT[:,[1,2]],CT[:,[2,0]]],1);ue,ct=np.unique(e,axis=0,return_counts=True);edge=np.zeros(len(CP),bool);edge[ue[ct==1].ravel()]=True
for lam in(.6,-.62)*3:
    d=(A_@CP)/dg-CP;d[edge]=0;CP=CP+lam*d
def fewer(P,T,ratio):
    me=bpy.data.meshes.new('m');me.from_pydata(P.tolist(),[],T.tolist());o=bpy.data.objects.new('m',me);bpy.context.scene.collection.objects.link(o);m=o.modifiers.new('d','DECIMATE');m.ratio=ratio;m.use_collapse_triangulate=True;d=bpy.context.evaluated_depsgraph_get();e=o.evaluated_get(d).to_mesh();e.calc_loop_triangles();P=np.array([v.co[:] for v in e.vertices]);T=np.array([t.vertices[:] for t in e.loop_triangles]);bpy.data.objects.remove(o);return P,T
FP,FT=CP,CT;CP,CT=fewer(CP,CT,.58)
ub=np.unique(BT[(W0[BT][:,:,NI.index('Head')]<.5).all(1)]);kd=cKDTree(VB[ub]);WB=W0.copy()
for s in('Left','Right'):
    for x in('Leg','Foot','ToeBase'):WB[:,NI.index(s+x)]*=0
    WB[:,NI.index('Hips')]+=WB[:,NI.index(s+'UpLeg')]*.72;WB[:,NI.index(s+'UpLeg')]*=.28
    WB[:,NI.index(s+'ForeArm')]+=WB[:,NI.index(s+'Hand')]*.75+WB[:,NI.index(s+'FingerBase')];WB[:,NI.index(s+'Hand')]*=.25;WB[:,NI.index(s+'FingerBase')]=0
WB[:,NI.index('Spine1')]+=WB[:,NI.index('Neck1')]*.5+WB[:,NI.index('Head')];WB[:,NI.index('Neck1')]*=.5;WB[:,NI.index('Head')]=0
def hang(P):
    d,i=kd.query(P,k=14);w=1/(d+.08)**2;W=(WB[ub[i]]*w[...,None]).sum(1);return W/np.maximum(W.sum(1,keepdims=True),1e-9)
CW=hang(CP);A2=adj(CT,len(CP));d2=np.asarray(A2.sum(1)).ravel()[:,None]
for _ in range(10):CW=.4*CW+.6*(A2@CW)/d2
def split_fb(P,T,W):
    n=normals(P,T);Aq=adj(T,len(P));dq=np.asarray(Aq.sum(1)).ravel();nq=n[:,2].copy()
    for _ in range(40):nq=.3*nq+.7*(Aq@nq)/dq
    fn=nq[T].mean(1)<0
    # keep the cut between front and back in one line
    for back in(False,True):
        t=T[fn==back];ids,iv=np.unique(t,return_inverse=True);yield ids,iv.reshape(-1,3),n,back
for ids,t,n,back in split_fb(CP,CT,CW):add(CP[ids],t,flat(CP[ids],back),CW[ids],n[ids],name='hoodie')
def loft(R_,uv,W,name,close=True,flip=False,N=None):
    """rings of the same length into a sheet; every ring closed on itself with a doubled seam"""
    R_=np.array(R_);m,k=R_.shape[:2];T=[]
    for i in range(m-1):
        for j in range(k-1):a=i*k+j;b=a+1;c=a+k;d=c+1;T+=[[a,b,d],[a,d,c]] if not flip else [[a,d,b],[a,c,d]]
    P=R_.reshape(-1,3);T=np.array(T);add(P,T,uv,W if len(W)==len(P) else np.repeat(W,1,0),N,name=name);return P,T
def ribbed(uu,vv,m,k,reps):return sx(np.tile(np.linspace(0,reps,k),m),np.repeat(np.linspace(.668,.712,m),k))
# waistband
edgeP=FP[edge];lo=edgeP[edgeP[:,1]<hem+1.2];cz=(lo[:,2].max()+lo[:,2].min())/2;K_=73;th=np.linspace(0,2*np.pi,K_);ringr=lambda pts,cx,cz,th:np.array([np.sort(np.hypot(pts[:,0]-cx,pts[:,2]-cz)[np.argsort(np.abs((np.arctan2(pts[:,0]-cx,pts[:,2]-cz)-t+np.pi)%(2*np.pi)-np.pi))[:6]])[3] for t in th])
def smooth(a,n=6):
    a=a[:-1]
    for _ in range(n):a=(np.roll(a,1)+a*2+np.roll(a,-1))/4
    return np.r_[a,a[0]]
hy=np.median(lo[:,1]);r0=smooth(ringr(lo,0,cz,th));tq=BT[(BT<13380).all(1)];hb=np.concatenate([V[tq]@np.eye(3)]+[(V[tq[:,i]]+V[tq[:,(i+1)%3]])[:,None]/2 for i in range(3)],1).reshape(-1,3);hb=hb[(np.abs(hb[:,1]-(hem-.1))<.3)&(np.abs(hb[:,0])<2.4)];an=np.arctan2(hb[:,0],hb[:,2]-cz);ra=np.hypot(hb[:,0],hb[:,2]-cz);rb=smooth(np.array([(ra*np.clip(np.cos(an-t),0,1)**3).max() for t in th]))+.13;rm=np.maximum(np.minimum(r0,rb+.10),rb);print('hem',hy,hem,'r',r0.mean(),rb.mean())
R_=[np.c_[np.sin(th)*r,np.full(K_,y),cz+np.cos(th)*r] for r,y in((r0-.06,hy+.22),(rm+.05,hy+.06),(rm+.05,hy-.10),(rm+.03,hy-.28),(rm+.0,hy-.44),(rm-.05,hy-.50),(rm-.12,hy-.44))];Q=np.array(R_).reshape(-1,3);loft(R_,ribbed(0,0,7,K_,.9375),hang(Q),'band',flip=True)
# cuffs
for P_,u in C['arms']:
    e1=np.cross(u,[0,0,1.]);e1/=np.linalg.norm(e1);e2=np.cross(u,e1);k=33;t=np.linspace(0,2*np.pi,k);q=edgeP[(np.linalg.norm(edgeP-P_,axis=1)<2.)];s0=np.median((q-P_)@u);q_=q-P_;rr=np.linalg.norm(q_-(q_@u)[:,None]*u,axis=1).mean();cc=(q-((q-P_)@u)[:,None]*u).mean(0);w=VB[ub];w=w[(np.linalg.norm(w-P_,axis=1)<1.2)&(np.abs((w-P_)@u-(s0+.45))<.12)];wc=(w-((w-P_)@u)[:,None]*u).mean(0);wr=np.linalg.norm(w-((w-P_)@u)[:,None]*u-wc,axis=1).max();print('cuff',s0,rr,wr)
    ring=lambda s,r,m:(cc*(1-m)+wc*m)+u*s+(np.cos(t)[:,None]*e1+np.sin(t)[:,None]*e2)*r;r1=max(wr+.05,.36);R_=[ring(s0-.22,rr*.93,0),ring(s0-.05,rr*.99,.1),ring(s0+.08,r1+.09,.4),ring(s0+.30,r1+.05,.8),ring(s0+.52,r1+.03,1),ring(s0+.57,r1-.02,1),ring(s0+.50,r1-.07,1)];Q=np.array(R_).reshape(-1,3);loft(R_,ribbed(0,0,7,k,.42),hang(Q),'cuff',flip=np.dot(np.cross(e1,e2),u)>0)
# ---- hood, lying on his back: a thick roll that is narrow in front, wide and hollow behind
nk=edgeP[edgeP[:,1]>ny-1.2];nc=np.array([0,0,(nk[:,2].max()+nk[:,2].min())/2]);k=81;th=np.linspace(-np.pi,np.pi,k);nr=smooth(ringr(nk,0,nc[2],th),10);nh=smooth(np.array([nk[np.argmin(np.abs((np.arctan2(nk[:,0],nk[:,2]-nc[2])-t+np.pi)%(2*np.pi)-np.pi)),1] for t in th]),10)
bn=VB[(np.abs(VB[:,1]-(ny+.25))<.2)&(np.abs(VB[:,0])<1.2)&(np.arange(len(VB))<13380)];br=smooth(ringr(bn,0,nc[2],th),10);print('neck loop r',nr.min(),nr.max(),'h',nh.min(),nh.max(),'body',br.min(),br.max())
fr=(1+np.cos(th))/2;bk=1-fr;sd=np.sin(th)**2;m=29;ph=np.linspace(0,2*np.pi,m);RR=[]
for j in range(m):
    # j runs round the roll: up the inside, over the top, down the outside, under
    c0,s0=np.cos(ph[j]),np.sin(ph[j]);w=.17+.02*sd+.30*bk**2;h=.36+.10*sd+.26*bk**1.5
    x=-np.sign(c0)*abs(c0)**.85;y=np.sign(s0)*abs(s0)**.9;dn=np.clip(-y,0,1);dent=np.exp(-((ph[j]-np.pi/2)/.6)**2)*(.12+.75*bk**1.5)
    rad=nr*(.74+.20*fr**6)+.02+w*.6+.30*bk**2;yy=nh+.02+.10*sd-.10*bk**2-.34*fr**12
    wr=.020*np.sin(th*7+ph[j]*2+1)*(.3+bk)+.013*np.sin(th*15-ph[j]*3)+.02*np.sin(ph[j]*5+th*2)*bk
    # behind, the bag hangs down to a soft point
    r=rad+x*w+.10*bk**2*np.clip(y,0,1)+wr;yv=yy+y*h-dent*h-dn*(.85*bk**5)+wr*.6;r=r-dn*.10*bk**5;RR.append(np.c_[np.sin(th)*r,yv,nc[2]+np.cos(th)*r])
RR=np.array(RR);
def hw(P):
    W=hang(P);t=np.clip((P[:,1]-(ny-.2))/1.,0,1)[:,None]*.25;W=W*(1-t)+t*one('Neck1',len(P));return W
v_=np.repeat(np.linspace(.722,.79,m),k);loft(RR,sx(np.tile(np.linspace(.01,.78,k),m),v_),hw(RR.reshape(-1,3)),'hood',flip=False)
# ---- front depth of the cloth, for the pocket and the strings
G=700;g=G/8.;ij=lambda P:np.c_[(P[:,0]+4)*g,(8.6-P[:,1])*g,P[:,2]];QH=RR.reshape(-1,3);HT=np.array([[i*k+j,i*k+j+1,(i+1)*k+j+1] for i in range(m-1) for j in range(k-1)]+[[i*k+j,(i+1)*k+j+1,(i+1)*k+j] for i in range(m-1) for j in range(k-1)]);AP=np.r_[FP,QH];AT=np.r_[FT,HT+len(FP)]
_,_,zf=ras(ij(FP),FT,G,G);_,_,za=ras(ij(AP),AT,G,G);zf=np.where(zf<-1e20,0,zf);za=np.where(za<-1e20,0,za);zb=cv2.GaussianBlur(zf.astype(np.float32),(0,0),9);at=lambda Z,x,y:Z[np.clip(((8.6-y)*g).astype(int),0,G-1),np.clip(((x+4)*g).astype(int),0,G-1)]
# kangaroo pocket
nx,nyy=41,17;top=hy+1.72;bot=hy+.30;P=[]
for i in range(nyy):
    v=i/(nyy-1);y=top+(bot-top)*v;w=.78+.62*np.clip((v-.0)/.55,0,1)**.9
    for j in range(nx):
        q=(j/(nx-1)*2-1);x=q*w;e=min(1,(1-abs(q))/.06,v/.05+.0,(1-v)/.05+.3);P.append([x,y,0]);P[-1][2]=float(max(at(zb,np.array(x),np.array(y)),at(zf,np.array(x),np.array(y))-.01))+(-.03+.10*np.clip(e,0,1)+.045*np.sin(v*np.pi)*(1-q*q))
P=np.array(P);T=[]
for i in range(nyy-1):
    for j in range(nx-1):a=i*nx+j;T+=[[a,a+nx,a+nx+1],[a,a+nx+1,a+1]]
add(P,T,sx(.80+.19*np.tile(np.linspace(0,1,nx),nyy),.722+.068*np.repeat(np.linspace(0,1,nyy),nx)),hang(P),name='pocket')
# strings
for s in(1,-1):
    y=np.r_[np.linspace(6.95,4.0 if s>0 else 3.85,30)];y=y+(np.max(nh)-6.95 if 0 else 0);y0=nh[k//2]+.05;y=np.linspace(y0-.02,y0-2.75-(.15 if s<0 else 0),32);x=s*(.40+.10*np.linspace(0,1,32)**.7+.02*np.sin(np.linspace(0,7,32)+s));z=np.maximum(at(cv2.GaussianBlur(za.astype(np.float32),(0,0),2),x,y),at(za,x,y))+.045;z=np.convolve(np.r_[z[:1]]*3 if 0 else np.pad(z,2,'edge'),np.ones(5)/5,'valid');z=np.maximum(z,at(za,x,y)+.03);Pc=np.c_[x,y,z];tn=np.gradient(Pc,axis=0);tn/=np.linalg.norm(tn,axis=1,keepdims=True);e1=np.cross(tn,[0,0,1.]);e1/=np.linalg.norm(e1,axis=1,keepdims=True);e2=np.cross(tn,e1);t=np.linspace(0,2*np.pi,7);r=np.full(32,.034);r[-3:]=.045;r[-1]=.01;Q=[Pc[i]+(np.cos(t)[:,None]*e1[i]+np.sin(t)[:,None]*e2[i])*r[i] for i in range(32)];loft(Q,sx(np.full(32*7,.985),np.full(32*7,.70)),hang(np.array(Q).reshape(-1,3)),'string')
# ---- jeans and shoes
st='male_casualsuit06';P,uv,f,W,_=piece(f'clothes/{st}/{st}',V);a,b,T=corners(f,lambda f:np.mean([1-uv[u][1] for _,u in f])>.425 and max(P[v][1] for v,_ in f)<hy+.12)
JP=P.copy();leg=(JP[:,1]<J[0][1]-.6)
for s in(1,-1):
    for q0 in range(1):
        i=NI.index('LeftUpLeg' if s>0 else 'RightUpLeg');kn=J[i+1];an=J[i+2];hp=J[i];mm=leg&(JP[:,0]*s>0);t=np.clip((hp[1]-JP[mm][:,1])/(hp[1]-kn[1]),0,1)[:,None];t2=np.clip((kn[1]-JP[mm][:,1])/(kn[1]-an[1]),0,1)[:,None];c=(hp*(1-t)+kn*t)*(t2==0)+(kn*(1-t2)+an*t2)*(t2>0);kf=1+.14*np.minimum(t,1)+.20*t2*(1-2.3*np.clip((t2-.86)/.14,0,1));d=JP[mm]-c;d[:,1]=0;JP[mm]+=d*(kf-1)
JV=.735;add(JP[a],T,sx(uv[b][:,0]*.9+.0,.80+np.clip((1-uv[b][:,1]-.42)/.58,0,1)*.196),W[a],name='jeans')
P,uv,f,W,_=piece('clothes/shoes02/shoes02',V);a,b,T=corners(f);R_=R['shoe'];add(P[a],T,np.c_[R_[0]+np.clip(uv[b][:,0],.002,.998)*R_[2],R_[1]+np.clip(1-uv[b][:,1],.002,.998)*R_[3]],W[a],name='shoes')
exec(open('longhair.py').read())
P=np.concatenate(X['P'])/10;T=np.concatenate(X['T']);UV=np.concatenate(X['UV']);N=np.concatenate(X['N']);W=np.concatenate(X['W']);Bl=np.concatenate(X['B'])/10;Jn=J/10;y0=P[:,1].min();P[:,1]-=y0;Jn=Jn.copy();Jn[:,1]-=y0;H_=1.82;kk=H_/P[:,1].max();P*=kk;Jn*=kk;Bl*=kk
print(PART,'total',len(P),len(T));pickle.dump(dict(P=P,T=T,UV=UV,N=N,W=W,B=Bl,J=Jn,FP=FP,FT=FT,hy=hy,box=(XW,Y0,Y1,FR,BK),part=PART),open('hero.pkl','wb'))
