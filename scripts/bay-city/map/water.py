from common import *
import laspy,glob,cv2
from scipy import ndimage as nd
X0,Z0=-3400,-6000
air=np.load('air.npy').astype(int);dem=np.load('dem.npy')
t=pyproj.Transformer.from_crs(26914,4326,always_xy=True)
keep=[];wat=[]
for f in sorted(glob.glob('*.laz')):
    l=laspy.read(f);c=np.asarray(l.classification);print(f[-10:],dict(zip(*np.unique(c,return_counts=True))),np.asarray(l.gps_time)[:1])
    X,Y,Z=np.asarray(l.x),np.asarray(l.y),np.asarray(l.z)
    lo,la=t.transform(X[::1],Y);x,z=xz(lo,la);z=np.asarray(z)
    w=(c==9);wat.append(np.c_[x[w],z[w],Z[w]-D])
    m=(x>-1660)&(x<380)&(z>-5500)&(z<-3460)
    keep.append(np.c_[x[m],z[m],Z[m]-D,c[m],np.asarray(l.return_number)[m],np.asarray(l.number_of_returns)[m]])
K=np.concatenate(keep).astype(np.float32);np.save('pts.npy',K);W=np.concatenate(wat);print('pts',K.shape,'water pts',len(W))
for z in range(-6000,1400,400):
    s=(W[:,1]>z)&(W[:,1]<z+60)&(W[:,2]<4)
    i=(z+20-Z0)//2;r=dem[i,:].copy();print(z,'lidar9',s.sum(),np.percentile(W[s,2],[5,50,95]).round(2) if s.sum() else '', 'dem low',np.percentile(r,[.5,2,5]).round(2),'cols',(X0+2*np.array([np.argmin(r)])))
