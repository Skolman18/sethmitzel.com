# Puts motions made with Ajian Motion (MIT, github.com/Ajian-Motion/ajian-motion, commit f2fcfed) on the bay's 24 joint people.
#   in the kit:  python motion.py --scene recipes/wave.json --out wave.bvh   (and look, shift)
#   then:        python moves.py <folder with the .bvh files> <people folder>     writes moves.bin
# Only motion is used. The kit's own character has other terms and is not here.
import sys,json,numpy as np
D,OUT=sys.argv[1:3];b=open(OUT+'/people.bin','rb').read();H=json.loads(b[4:4+int.from_bytes(b[:4],'little')])
NAMES=[x[0]for x in H['bones']];PAR=[x[1]for x in H['bones']];J0=np.array(H['who'][0]['J']);IX={n:i for i,n in enumerate(NAMES)}
def qm(a,b):
    w,x,y,z=np.moveaxis(a,-1,0);W,X,Y,Z=np.moveaxis(b,-1,0);return np.stack([w*W-x*X-y*Y-z*Z,w*X+x*W+y*Z-z*Y,w*Y-x*Z+y*W+z*X,w*Z+x*Y-y*X+z*W],-1)
def rot(q,v):
    p=np.concatenate([np.zeros(v.shape[:-1]+(1,)),v],-1);return qm(qm(q,np.broadcast_to(p,q.shape[:-1]+(4,))),q*np.array([1,-1,-1,-1.]))[...,1:]
def arc(a,b):
    a=a/np.linalg.norm(a);b=b/np.linalg.norm(b);q=np.array([1+a@b,*np.cross(a,b)]);return q/np.linalg.norm(q)
def slerp(a,b,t):
    d=(a*b).sum(-1,keepdims=True);b=np.where(d<0,-b,b);o=a*(1-t)+b*t;return o/np.linalg.norm(o,axis=-1,keepdims=True)
def bvh(p):
    L=open(p).read().split('\n');J=[];st=[];i=0;ch=0
    while'MOTION'not in L[i]:
        a=L[i].split();i+=1
        if not a:continue
        if a[0]in('ROOT','JOINT'):J.append(dict(n=a[1],p=st[-1]if st else-1));st.append(len(J)-1)
        elif a[0]=='End':st.append(-9)
        elif a[0]=='OFFSET'and st[-1]>=0:J[st[-1]]['o']=np.array([float(x)for x in a[1:4]])
        elif a[0]=='CHANNELS':J[st[-1]].update(c=a[2:],i=ch);ch+=int(a[1])
        elif a[0]=='}':st.pop()
    M=np.array([[float(x)for x in l.split()]for l in L[i+3:]if l.strip()]);G=[];R=[];root=None
    for j in J:
        q=np.zeros((len(M),4));q[:,0]=1;t=np.zeros((len(M),3))
        for k,c in enumerate(j['c']):
            v=M[:,j['i']+k];x='XYZ'.index(c[0])
            if c[1:]=='position':t[:,x]=v
            else:r=np.zeros((len(M),4));r[:,0]=np.cos(np.radians(v)/2);r[:,1+x]=np.sin(np.radians(v)/2);q=qm(q,r)
        if j['p']<0:root=t;G.append(q);R.append(np.zeros(3))
        else:G.append(qm(G[j['p']],q));R.append(R[j['p']]+j['o'])
    return[j['n']for j in J],np.stack(G,1),np.array(R),root
TO={'Hips':'hips','LowerBack':'spine','Spine':'spine','Spine1':'chest','Neck1':'neck','Head':'head'}
# the kit looks down +z like our people, but what it calls left is on the other side of the body
for S,s in(('Left','right'),('Right','left')):TO.update({S+a:s+b for a,b in(('Shoulder','Shoulder'),('Arm','UpperArm'),('ForeArm','LowerArm'),('Hand','Hand'),('FingerBase','MiddleProximal'),('UpLeg','UpperLeg'),('Leg','LowerLeg'),('Foot','Foot'),('ToeBase','Toes'))})
# which way the knuckles run, little finger to index, on our own hands at rest: the widest line across the palm, toward the thumb
def knuckles(S):
    o=4+int.from_bytes(b[:4],'little');v,_,p,_,_,x,w,*_=H['who'][0]['L'][0];V=np.frombuffer(b,'<i2',v*3,o+p).reshape(-1,3)/1e4;I=np.frombuffer(b,'u1',v*4,o+x).reshape(-1,4);W=np.frombuffer(b,'u1',v*4,o+w).reshape(-1,4)/255
    h,f=IX[S+'Hand'],IX[S+'FingerBase'];d=J0[f]-J0[h];l=np.linalg.norm(d);d=d/l;wt=(W*((I==h)|(I==f))).sum(1);q=V[wt>.9]-J0[h];t=q@d;q=q-t[:,None]*d
    near=q[(t>.85*l)&(t<1.15*l)];c=near.mean(0);ax=np.linalg.svd(near-c,full_matrices=False)[2][0]
    th=q[(t>.3*l)&(t<.9*l)];s=(th-c)@ax;return ax*(1 if abs(s.max())>abs(s.min())else-1)
def fingers(S): # from the knuckles to the middle of the fingers
    o=4+int.from_bytes(b[:4],'little');v,_,p,_,_,x,w,*_=H['who'][0]['L'][0];V=np.frombuffer(b,'<i2',v*3,o+p).reshape(-1,3)/1e4;I=np.frombuffer(b,'u1',v*4,o+x).reshape(-1,4);W=np.frombuffer(b,'u1',v*4,o+w).reshape(-1,4)/255
    f=IX[S+'FingerBase'];return V[(W*(I==f)).sum(1)>.9].mean(0)-J0[f]
KID={'Arm':'ForeArm','ForeArm':'Hand','Hand':'FingerBase','UpLeg':'Leg','Leg':'Foot'}
def load(f):
    n,G,R,h=bvh(f'{D}/{f}.bvh');k=[n.index(TO[x])for x in NAMES]
    q=G[:,k].copy();names=n;RA=R;R=R[k]
    for S in('Left','Right'):
        for a,c in KID.items():
            i,j=IX[S+a],IX[S+c];r=arc(J0[j]-J0[i],R[j]-R[i])
            if a=='Hand': # and turned about its own length until the knuckles run the same way
                s='right'if S=='Left'else'left';u=R[j]-R[i];u=u/np.linalg.norm(u);flat=lambda v:(lambda w:w/np.linalg.norm(w))(v-u*(v@u));A=flat(rot(r[None],knuckles(S)[None])[0]);B=flat(RA[names.index(s+'IndexProximal')]-RA[names.index(s+'LittleProximal')]);t=np.arctan2(np.cross(A,B)@u,A@B);print('  ',S,'hand twist',np.degrees(t).round());r=qm(np.array([np.cos(t/2),*u*np.sin(t/2)]),r)
            for t in([i,j]if a=='Hand'else[i]):q[:,t]=qm(q[:,t],np.broadcast_to(r,q[:,t].shape))
    return q,h*(np.linalg.norm(J0[IX['LeftLeg']]-J0[IX['LeftUpLeg']])/np.linalg.norm(R[IX['LeftLeg']]-R[IX['LeftUpLeg']]))
def fk(q):
    P=np.zeros((len(q),len(NAMES),3))
    for i in range(1,len(NAMES)):P[:,i]=P[:,PAR[i]]+rot(q[:,PAR[i]],J0[i]-J0[PAR[i]])
    return P
C=[];Q=[];HP=[]
def put(name,fps,loop):
    q,h=load(name);s=60//fps;q=q[:-1:s].copy();h=h[:-1:s].copy();h-=h[:1]
    if name=='wave': # our fingers are modeled half curled, as they hang. Open them for a greeting
        for S in('Left','Right'):
            i=IX[S+'FingerBase'];ax=knuckles(S);d=J0[i]-J0[IX[S+'Hand']];n=np.cross(ax,d);side=1 if fingers(S)@n<0 else-1;t=.62*side;q[:,i]=qm(q[:,i],np.broadcast_to(np.array([np.cos(t/2),*ax*np.sin(t/2)]),q[:,i].shape))
    if loop:
        t=(np.arange(8)+1)/9;t=t*t*(3-2*t);q[-8:]=slerp(q[-8:],np.repeat(q[:1],8,0),t[:,None,None]);h[-8:]*=1-t[:,None]
    P=fk(q);low=min_=np.minimum(P[:,[IX['LeftFoot'],IX['RightFoot']],1]-J0[IX['LeftFoot']][1],P[:,[IX['LeftToeBase'],IX['RightToeBase']],1]-J0[IX['LeftToeBase']][1]).min(1);h[:,1]=-low
    F=P[:,[IX['LeftFoot'],IX['RightFoot']]]+h[:,None];print(name,len(q),'hip',h[:,1].min().round(3),h[:,1].max().round(3),'feet drift',np.ptp(F,axis=0).max().round(3),'stance',abs(F[0,0,0]-F[0,1,0]).round(3),'hands',(P[:,[IX['LeftHand'],IX['RightHand']]]+h[:,None])[:,:,1].max(0).round(2),'x',P[len(q)//2,[IX['LeftHand'],IX['RightHand']],0].round(2))
    C.append([name,sum(map(len,Q)),len(q),fps]);Q.append(q);HP.append(h)
put('wave',20,0);put('look',10,1);put('shift',10,1)
Q=np.concatenate(Q);HP=np.concatenate(HP);h=json.dumps(dict(clips=C,n=len(Q)),separators=(',',':')).encode();h+=b' '*(-(len(h)+4)%4)
open(OUT+'/moves.bin','wb').write(len(h).to_bytes(4,'little')+h+np.round(Q*32767).astype('<i2').tobytes()+np.round(HP*10000).astype('<i2').tobytes())
