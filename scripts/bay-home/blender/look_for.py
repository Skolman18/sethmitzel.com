"""python3 look_for.py house.npz [spots] [rays] : looks round the inside from everywhere the camera can be. Says where you could see out through a crack,
where two surfaces flicker against each other and what hangs in the air. Leaves /tmp/seen.npz, the pieces that must not be left out."""
import sys,json,struct,subprocess,collections,numpy as np
from scipy import ndimage as nd
import space as S
F=S.F;Z=S.Z;NM=S.J['mats'];G=np.load('/tmp/space.npz');V,cam,maps=G['V'],G['cam'],G['maps'];O,Q,N=S.O,S.Q,S.N
parts=['in','out','door-front','door-side','door-patio','door-pantry'];T=np.concatenate([Z[p+'_p'] for p in parts]);who=np.concatenate([np.full(len(Z[p+'_p']),i) for i,p in enumerate(parts)]);mat=np.concatenate([Z[p+'_m'] for p in parts])
c=lambda a,i:O[i]+(np.arange(a)+.5)*Q
u,v,h=np.meshgrid(c(N[0],0),c(N[1],1),c(N[2],2),indexing='ij')
hall=(u>.35)&(u<29.95)&(v>24.3)&(v<50.5);low=(h>.6)&(h<9.3)&(hall|(u>24.4)&(u<29.95)&(v>16.5)&(v<=24.3)|(u>.4)&(u<24)&(v>.3)&(v<=23.9)&(h<9));up=(h>10.7)&(h<19.6)&(hall|(u>.4)&(u<14.5)&(v>8.5)&(v<=24.3)|(u>15.2)&(u<29.95)&(v>16.5)&(v<=24.3));well=(u>4.6)&(u<17.6)&(v>24.6)&(v<27.8)&(h>.6)&(h<18.5)
free=(low|up|well)&~cam;L,n=nd.label(free)
ids=set()
for k,z in((0,4.5),(2,14.6)):
    a=L[:,:,int((z-O[2])/Q)];ids|=set(np.unique(a[(a>0)&~maps[k]]))
size=np.bincount(L.ravel());ids={i for i in ids if size[i]>150};P=np.argwhere(np.isin(L,list(ids)));print('spots for the camera',len(P),'in',len(ids),'spaces')
R=np.random.default_rng(3);ne=int(sys.argv[2]) if len(sys.argv)>2 else 40000;E=(O+(P[R.integers(0,len(P),ne)]+R.random((ne,3)))*Q)*F
# and from the yard and the street, so no board is left out of the siding
no_=ne;side=R.integers(0,3,no_);d=.6+18*R.random(no_)**1.6;a,b=R.random(no_),R.random(no_);z=1.5+np.where(R.random(no_)<.6,6,24)*R.random(no_)
U=np.where(side==0,-2+36*a,np.where(side==1,30.9+d,-2+36*a));W_=np.where(side==0,-3.4-d,np.where(side==1,-6+62*b,51.8+d));nin=ne;E=np.concatenate([E,np.stack([U,W_,z],1)*F]).astype('f8');ne=len(E)
with open('/tmp/s.in','wb') as f:f.write(struct.pack('2i',len(T),ne));f.write(T.astype('f4').tobytes());f.write(E.astype('f4').tobytes())
subprocess.check_call(['/tmp/see','/tmp/s.in','/tmp/s.out',sys.argv[3] if len(sys.argv)>3 else '250'])
b=open('/tmp/s.out','rb').read();K=np.frombuffer(b,'i4',len(T)).copy();o=len(T)*4;no=struct.unpack_from('i',b,o)[0];X=np.frombuffer(b,'f4',no*6,o+4).reshape(-1,6);o+=4+no*24;np_=struct.unpack_from('i',b,o)[0];Y=np.frombuffer(b,'i4',np_*2,o+4).reshape(-1,2)
Fr=np.frombuffer(b,'i4',len(T),o+4+np_*8)
np.savez('/tmp/seen.npz',**{p:np.frombuffer(b,'i4',len(T),o+4+np_*8+len(T)*4)[who==i] for i,p in enumerate(parts)})
def places(A,m=12):
    for q,k in collections.Counter(map(tuple,np.round(A/F).astype(int).tolist())).most_common(m):print('    ',q,k)
print('rays that met nothing',no)
if no:
    # where they left the house
    s=X[:,:3];d=X[:,3:];lo=np.array([.0,0,0]);hi=np.array([W_ for W_ in(30.3,51.1,19.8)])*F;lo=np.array([-.05,-2.,-.1])*F;t=np.maximum((lo-s)/d,(hi-s)/d).min(1);places(s+d*t[:,None],25)
out=(K>0)&(who==1);gl=np.array([NM[i] in('glass','pane') for i in range(len(NM))]);odd=(K>0)&np.isin(mat,[NM.index(x) for x in('wrap','lap','shake','shaked','shingle','soffit','found','fascia','slab') if x in NM]);print('outside things seen from inside',int(K[odd].sum()),'of',int(K.sum()))
for m,k in collections.Counter({NM[i]:int(K[odd&(mat==i)].sum()) for i in np.unique(mat[odd])}).most_common():print('  ',m,k);places(np.repeat(T[odd&(mat==NM.index(m))].mean(1),np.minimum(K[odd&(mat==NM.index(m))],50),0),8);print('   from');places(E[Fr[odd&(mat==NM.index(m))]],6)
y=Y[mat[Y[:,0]]!=mat[Y[:,1]]];print('flicker',len(y))
for (a,b_),k in collections.Counter(map(tuple,np.sort(mat[y],1).tolist())).most_common(25):
    w=(np.sort(mat[y],1)==[a,b_]).all(1);print('  ',NM[a],NM[b_],k);places(T[y[w][:,0]].mean(1),3)
# what touches nothing
l,n=nd.label(V,np.ones((3,3,3)));big=np.bincount(l.ravel());big[0]=0;main_=big.argmax()
for i in np.argsort(-big)[1:40]:
    if big[i]:p=np.argwhere(l==i);print('   in the air',(O+p.mean(0)*Q).round(1),'cells',big[i])
