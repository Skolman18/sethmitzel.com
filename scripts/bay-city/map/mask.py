from common import *
import cv2
from scipy import ndimage as nd
X0,Z0=-3400,-6000
a=np.load('air.npy').astype(np.float32);dem=np.load('dem.npy')
zz=Z0+2*np.arange(dem.shape[0])+1;xx=X0+2*np.arange(dem.shape[1])+1
PZ=[-6000,-5600,-5200,-4800,-4400,-4000,-3600,-3200,-2800,-2400,-2000,-1200,-400,100]
PR=[.10,.04,.03,.02,-.01,-.05,-.16,-.21,-.24,-.34,-.39,-.44,-.49,-.51]
lev=.08+np.interp(zz,PZ,np.array(PR)+.51)[:,None]
R,G,B=[nd.gaussian_filter(c,1.) for c in a]
V=(R+G+B)/3
near=dem<lev+.9
w=near&(((B-R)>7)&(V<130)|(V<52)&(B>R-2)|((G-R)>12)&(V<135))
w=nd.binary_closing(nd.binary_opening(w,iterations=1),iterations=3)
lab,n=nd.label(w);s=nd.sum(w,lab,range(1,n+1))
i=int((-4000-Z0)/2);
main=lab[int((-4400-Z0)/2),int((-1000-X0)/2)];print('main',main,s[main-1]*4/1e6,'km2')
big=np.isin(lab,1+np.flatnonzero(s>400))   # 1600 m2
# fill dry specks
d,m=nd.label(~big);ds=nd.sum(~big,d,range(1,m+1));big|=np.isin(d,1+np.flatnonzero(ds<100))
np.save('wet.npy',big);np.save('lev.npy',lev)
im=cv2.cvtColor(np.ascontiguousarray(np.moveaxis(a,0,2).astype(np.uint8)),cv2.COLOR_RGB2BGR)
e=big^nd.binary_erosion(big,iterations=2);im[e]=(0,0,255)
main=nd.label(big)[0]==nd.label(big)[0][int((-4400-Z0)/2),int((-1000-X0)/2)]
ov=im.copy();ov[main]=(255,160,0);im=cv2.addWeighted(ov,.25,im,.75,0)
cv2.imwrite('m1.jpg',cv2.resize(im[:,:1900],None,fx=.45,fy=.45,interpolation=cv2.INTER_AREA))
