import sys,os,ctypes,numpy as np,cv2
L='/home/claude/sethmitzel.com/scripts/billionaire-places/bay2/look/'
sys.path.insert(0,L);sys.path.insert(0,'/home/claude/h')
ARGV=sys.argv;sys.argv=['x','/home/claude/assets/mpfb2/src/mpfb/data','/home/claude/assets/npm/mh/package/public/data','/home/claude/h/out']
S=open(L+'people.py').read();exec(S[:S.index('hd=dict(bones')])
_r=ctypes.CDLL('/home/claude/h/ras.so')
def ras(P,T,W,H,cull=0):
    P=np.ascontiguousarray(P,np.float64);T=np.ascontiguousarray(T,np.int32);i=np.empty(W*H,np.int32);b=np.zeros(W*H*3,np.float32);z=np.empty(W*H,np.float32)
    p=lambda a:a.ctypes.data_as(ctypes.c_void_p);_r.ras(p(P),p(T),len(T),W,H,p(i),p(b),p(z),cull);return i.reshape(H,W),b.reshape(H,W,3),z.reshape(H,W)
# body triangles, with place and picture corners
BT=[];BU=[]
for f in F0:
    for i in range(1,len(f)-1):BT.append([f[0][0],f[i][0],f[i+1][0]]);BU.append([f[0][1],f[i][1],f[i+1][1]])
BT=np.array(BT);BU=np.array(BU)
def front(V,tex,c,s,N=700,extra=()):
    """picture of the head from the front, flat. c: middle x,y; s: height shown"""
    k=N/s;Q=np.c_[(V[:,0]-c[0])*k+N/2,N/2-(V[:,1]-c[1])*k,V[:,2]];i,b,z=ras(Q,BT,N,N);n=normals(V,BT);o=np.full((N,N,3),90,np.uint8);m=i>=0;t=i[m]
    uv=(U0[BU[t]]*b[m][...,None]).sum(1);h,w=tex.shape[:2];col=tex[np.clip(((1-uv[:,1])*h).astype(int),0,h-1),np.clip((uv[:,0]*w).astype(int),0,w-1),:3].astype(float);nn=(n[BT[t]]*b[m][...,None]).sum(1);sh=.45+.6*np.clip(nn@np.array([.15,.35,.92]),0,1);o[m]=np.clip(col*sh[:,None],0,255);return o,i,b,Q
