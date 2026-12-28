# Turns captured motion (CMU Graphics Lab, free for any use) into short loops for the 21 bone people.
#   python clips.py <folder with .bvh files> <people out folder>
import sys,json,numpy as np
D,OUT=sys.argv[1:3];H=json.load(open(OUT+'/head.json'));NAMES=[b[0]for b in H['bones']];PAR=[b[1]for b in H['bones']];NB=len(NAMES)
def qm(a,b):
    w,x,y,z=np.moveaxis(a,-1,0);W,X,Y,Z=np.moveaxis(b,-1,0);return np.stack([w*W-x*X-y*Y-z*Z,w*X+x*W+y*Z-z*Y,w*Y-x*Z+y*W+z*X,w*Z+x*Y-y*X+z*W],-1)
qc=lambda q:q*np.array([1,-1,-1,-1.])
def rot(q,v):
    p=np.concatenate([np.zeros(v.shape[:-1]+(1,)),v],-1);return qm(qm(q,np.broadcast_to(p,q.shape[:-1]+(4,))),qc(q))[...,1:]
def arc(a,b):
    a=a/np.linalg.norm(a);b=b/np.linalg.norm(b);q=np.array([1+a@b,*np.cross(a,b)]);return q/np.linalg.norm(q)
def bvh(p):
    L=open(p).read().split('\n');J=[];st=[];i=0;ch=0
    while'MOTION'not in L[i]:
        a=L[i].split();i+=1
        if not a:continue
        if a[0]in('ROOT','JOINT'):J.append(dict(n=a[1],p=st[-1]if st else-1,o=None,c=[],i=0));st.append(len(J)-1)
        elif a[0]=='End':st.append(-9)
        elif a[0]=='OFFSET'and st[-1]>=0:J[st[-1]]['o']=np.array([float(x)for x in a[1:4]])
        elif a[0]=='OFFSET':J[st[-2]]['e']=np.array([float(x)for x in a[1:4]])
        elif a[0]=='CHANNELS':J[st[-1]]['c']=a[2:];J[st[-1]]['i']=ch;ch+=int(a[1])
        elif a[0]=='}':st.pop()
    M=np.array([[float(x)for x in l.split()]for l in L[i+3:]if l.strip()]);G=[];P=[]
    for j in J:
        q=np.zeros((len(M),4));q[:,0]=1;t=np.tile(j['o'],(len(M),1))
        for k,c in enumerate(j['c']):
            v=M[:,j['i']+k]
            if c[1:]=='position':t[:,'XYZ'.index(c[0])]=v if j['p']<0 else t[:,'XYZ'.index(c[0])]
            else:r=np.zeros((len(M),4));r[:,0]=np.cos(np.radians(v)/2);r[:,1+'XYZ'.index(c[0])]=np.sin(np.radians(v)/2);q=qm(q,r)
        if j['p']<0:G.append(q);P.append(t)
        else:G.append(qm(G[j['p']],q));P.append(P[j['p']]+rot(G[j['p']],t))
    return[j['n']for j in J],np.stack(G,1),np.stack(P,1),J
J0=np.array(H['who'][0]['J']);IX={n:i for i,n in enumerate(NAMES)}
KID={'Arm':'ForeArm','ForeArm':'Hand','Hand':'FingerBase','UpLeg':'Leg','Leg':'Foot'}
def load(f):
    n,G,P,J=bvh(f'{D}/{f}.bvh');k=[n.index({'Neck1':'Neck1','LeftFingerBase':'LeftFingerBase'}.get(b,b))for b in NAMES];q=qm(G[1:],qc(G[:1]))[:,k]
    # our arms rest lower than the capture's T pose: first bring each limb to where the capture's was
    for b in NAMES:
        for S in('Left','Right'):
            t=b[len(S):]if b.startswith(S)else''
            if t in KID:
                i=IX[b];c=IX[S+KID[t]];a=arc(J0[c]-J0[i],P[0,k[c]if t!='Hand'else n.index(S+'HandIndex1')]-P[0,k[i]]);q[:,i]=qm(q[:,i],np.broadcast_to(a,q[:,i].shape))
                if t=='Hand':q[:,c]=qm(q[:,c],np.broadcast_to(a,q[:,c].shape))
    # shoulders hang relaxed when the arms are down
    for S,x in(('Left',-1),('Right',1)):
        i=IX[S+'Shoulder'];d=np.clip(-rot(q[:,IX[S+'Arm']],J0[IX[S+'ForeArm']]-J0[IX[S+'Arm']])[:,1]/.28,0,1)*np.radians(11)*x;r=np.zeros((len(q),4));r[:,0]=np.cos(d/2);r[:,3]=np.sin(d/2);q[:,i]=qm(r,q[:,i])
    leg=lambda P,k:np.linalg.norm(P[k[IX['LeftUpLeg']]]-P[k[IX['LeftLeg']]])+np.linalg.norm(P[k[IX['LeftLeg']]]-P[k[IX['LeftFoot']]])
    s=leg(J0,range(NB))/leg(P[0],k);h=P[1:,k[0]]*s;f=P[1:][:,[k[IX[x]]for x in('LeftFoot','RightFoot','LeftToeBase','RightToeBase')]]*s
    return q,h,f
def fk(q,J=J0):
    P=np.zeros((len(q),NB,3))
    for i in range(1,NB):p=PAR[i];P[:,i]=P[:,p]+rot(q[:,p],J[i]-J[p])
    return P
def yaw(q):f=rot(q[:,0],np.array([0,0,1.]));return np.arctan2(f[:,0],f[:,2])
def turn(q,h,a):
    r=np.array([np.cos(-a/2),0,np.sin(-a/2),0]);return qm(np.broadcast_to(r,q.shape),q),rot(np.broadcast_to(r,h.shape[:-1]+(4,)),h)
def slerp(a,b,t):
    d=(a*b).sum(-1,keepdims=True);b=np.where(d<0,-b,b);o=a*(1-t)+b*t;return o/np.linalg.norm(o,axis=-1,keepdims=True)
OUTC=[];Q=[];HP=[]
def put(name,q,h,fps):
    # feet on the floor: the lowest of heels and toes sets the height
    P=fk(q);low=np.minimum(P[:,[IX['LeftFoot'],IX['RightFoot']]][...,1]-J0[IX['LeftFoot']][1],P[:,[IX['LeftToeBase'],IX['RightToeBase']]][...,1]-J0[IX['LeftToeBase']][1]).min(1);y=-low
    if name in('run',):y=h[:,1]-h[:,1].min()+y.min() if 0 else np.convolve(np.pad(y,2,'wrap'),np.ones(5)/5,'valid')
    r=np.stack([h[:,0],y,h[:,2]],-1);OUTC.append([name,sum(len(x)for x in Q),len(q),fps]);Q.append(q);HP.append(r);print(name,len(q),'frames',round(len(q)/fps,2),'s','sway',np.ptp(h[:,0]).round(3),np.ptp(h[:,2]).round(3),'y',y.min().round(3),y.max().round(3))
def loop(q,h,a,n,step,blend):
    """n steps from frame a, the last part easing back into the start"""
    i=a+np.arange(n)*step;A=q[i].copy();X=h[i].copy();b=blend
    j=a-b*step+np.arange(b)*step;t=(np.arange(b)+1)/(b+1);t=t*t*(3-2*t)
    A[-b:]=slerp(A[-b:],q[j],t[:,None,None]);X[-b:]=X[-b:]*(1-t[:,None])+h[j]*t[:,None];return A,X
if len(sys.argv)>3: # what is worth using: standing windows with the feet still and how high the hands go
    for f in sorted(x[:-4]for x in __import__('os').listdir(D)if x.endswith('.bvh')):
        q,h,ft=load(f);P=fk(q[::12]);hh=np.maximum(P[:,IX['LeftHand'],1],P[:,IX['RightHand'],1])
        for a in range(96,len(q)-840,240):
            w=ft[a:a+840:12,:,][...,[0,2]];mv=np.linalg.norm(np.ptp(w,axis=0),axis=1).max();lo=ft[a:a+840:12,:,1];z=hh[a//12:a//12+70]
            if mv<.09:print(f,a,'feet',mv.round(3),'hands',z.mean().round(2),z.max().round(2),'hip',np.ptp(h[a:a+840,[0,2]],axis=0).round(2),'head turn',np.ptp(np.unwrap(np.arctan2(*rot(q[a:a+840:12,IX['Head']],np.array([0,0,1.]))[:,[0,2]].T))).round(2))
    sys.exit()
def clip(name,f,a,secs,fps=10):
    q,h,_=load(f);A,X=loop(q,h,a,int(secs*fps),int(120/fps),8);X-=X.mean(0);y=np.arctan2(np.sin(yaw(A)).mean(),np.cos(yaw(A)).mean());A,X=turn(A,X,y);put(name,A,X,fps)
clip('idle0','18_08',336,7);clip('idle1','40_12',2976,9);clip('idle2','40_12',1776,8);clip('idle3','18_12',336,7);clip('talk0','18_08',1056,7);clip('talk1','19_08',576,7);clip('drink','13_09',110,6)
def cycle(f,name,n,run=0):
    q,h,ft=load(f);z=ft[:,0]-h;y=yaw(q);m=len(q)//2;best=None
    for a in range(m-60,m):
        for T in range(70 if run else 100,120 if run else 160):
            if a+T+6>=len(q)or a-6<0:continue
            d=1-np.abs((q[a]*q[a+T]).sum(-1)).mean()
            if best is None or d<best[0]:best=(d,a,T)
    d,a,T=best;t=a+np.arange(n)*T/n;i=t.astype(int);u=(t-i)[:,None,None];A=slerp(q[i],q[i+1],u);X=h[i]
    e=slerp(q[a:a+1],q[a+T:a+T+1],np.ones((1,1,1)));k=(np.arange(n)/n)[:,None,None];C=qm(np.broadcast_to(q[a],A.shape),qc(np.broadcast_to(e[0],A.shape)));I=np.zeros_like(C);I[...,0]=1;A=qm(slerp(I,C,k),A)
    v=np.linalg.norm((h[a+T]-h[a])[[0,2]])/(T/120);yy=np.arctan2(np.sin(yaw(A)).mean(),np.cos(yaw(A)).mean());X=np.zeros((n,3));A,X=turn(A,X,yy);print('  ',f,'cycle',round(T/120,2),'s speed',round(v,2),'m/s');put(name,A,X,round(n/(T/120),3));OUTC[-1].append(round(v,2))
cycle('07_01','walk',24);cycle('09_01','run',20,1)
# working at the till: a calm stance with both hands busy just above the counter
def reach(q,S,target):
    a,f,w=IX[S+'Arm'],IX[S+'ForeArm'],IX[S+'Hand'];g=IX[S+'FingerBase'];P=fk(q)
    for i in range(len(q)):
        s=P[i,a];t=P[i,3]*0+target[i]-s;l1=np.linalg.norm(J0[f]-J0[a]);l2=np.linalg.norm(J0[w]-J0[f]);d=min(np.linalg.norm(t),(l1+l2)*.985);u=t/np.linalg.norm(t);pole=np.array([(.45 if S=='Left'else-.45),-1,-.35]);pole-=u*(pole@u);pole/=np.linalg.norm(pole);c=(l1*l1+d*d-l2*l2)/(2*l1*d);e=u*l1*c+pole*l1*np.sqrt(max(0,1-c*c));h=u*d
        for b,v0,v1 in((a,J0[f]-J0[a],e),(f,J0[w]-J0[f],h-e)):
            q[i,b]=arc(v0,v1)
        # palm down, fingers forward and a little in
        x=1 if S=='Left'else-1;r=arc(J0[g]-J0[w],np.array([-.35*x,-.25,1.]));v=rot(r[None],np.array([[0,0,1.]]))[0]
        q[i,w]=r;q[i,g]=r
q0=np.concatenate([Q[0],Q[0][:10]]);h0=np.concatenate([HP[0],HP[0][:10]]);q0[-8:]=slerp(q0[-8:],np.repeat(q0[:1],8,0),(np.arange(8)+1)[:,None,None]/9.);t=np.arange(80)/80*2*np.pi;hip=J0[0]*0;P=fk(q0)
b=lambda c,w:np.exp(-(((t-c+np.pi)%(2*np.pi)-np.pi)/w)**2)
reach(q0,'Right',np.stack([-.13-.13*b(1.2,.35)+.10*b(2.4,.3)+.02*np.sin(6*t),.13+.05*b(1.2,.35)+.09*b(2.4,.3)+.012*np.sin(9*t),.40+.10*b(1.2,.35)-.03*b(2.4,.3)],-1))
reach(q0,'Left',np.stack([.15-.07*b(2.4,.4)+.06*b(4.2,.4),.12+.07*b(4.2,.4)+.01*np.sin(8*t),.38+.05*b(4.2,.4)],-1))
nod=.20+.10*b(1.2,.6)-.22*b(5.2,.7);R=np.stack([np.cos(nod/2),np.sin(nod/2),0*t,0*t],-1);q0[:,IX['Head']]=qm(R,q0[:,IX['Head']]);put('till',q0,h0,10)
Q=np.concatenate(Q);HP=np.concatenate(HP);b=open(OUT+'/body.bin','rb').read();b+=b'\0'*(-len(b)%4);o=len(b);b+=np.round(Q*32767).astype('<i2').tobytes();o2=len(b);b+=np.round(HP*10000).astype('<i2').tobytes()
H['clips']=OUTC;H['q']=o;H['hip']=o2;H['n']=len(Q);h=json.dumps(H,separators=(',',':')).encode();h+=b' '*(-(len(h)+4)%4);open(OUT+'/people.bin','wb').write(len(h).to_bytes(4,'little')+h+b);print('frames',len(Q),'bytes',len(b))
