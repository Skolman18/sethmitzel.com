from common import *
import rasterio,glob,cv2,json
from rasterio.warp import reproject,Resampling
from rasterio.transform import from_origin
from rasterio.merge import merge
X0,X1,Z0,Z1=-3400,1400,-6000,1400
crs=rasterio.crs.CRS.from_proj4(P.srs)
fs=[rasterio.open(f) for f in sorted(glob.glob('dem_*.tif'))];m,t=merge(fs)
g=np.zeros(((Z1-Z0)//2,(X1-X0)//2),np.float32)
T=from_origin(X0,-Z0,2,2)
reproject(m[0],g,src_transform=t,src_crs=fs[0].crs,dst_transform=T,dst_crs=crs,resampling=Resampling.bilinear)
g-=D;np.save('dem.npy',g);print(g.shape,np.percentile(g,[0,1,5,25,50,75,99]))
a=rasterio.open('air.tif');o=np.zeros((3,)+g.shape,np.uint8)
for b in range(3):reproject(a.read(b+1),o[b],src_transform=a.transform,src_crs=a.crs,dst_transform=T,dst_crs=crs,resampling=Resampling.bilinear)
np.save('air.npy',o)
im=cv2.cvtColor(np.ascontiguousarray(np.moveaxis(o,0,2)),cv2.COLOR_RGB2BGR)
L=json.load(open(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'../../billionaire-places/bay2/layout.json')))
q=lambda p:np.int32([[(x-X0)/2,(z-Z0)/2] for x,z in p])
for k,c in(('site',(0,255,255)),('river',(0,0,255)),('zone',(0,255,0)),('out',(255,255,0))):cv2.polylines(im,[q(L[k])],False,c,3)
for p in L['water']:cv2.circle(im,tuple(int(v) for v in q([p])[0]),2,(255,0,0),-1)
for l in(12,13):
    for f in json.load(open(f'road{l}.json'))['features']:
        G=f['geometry'];
        for c in([G['coordinates']] if G['type']=='LineString' else G['coordinates']):
            x,z=xz(*np.array(c)[:,:2].T);cv2.polylines(im,[q(zip(x,z))],False,(255,0,255),2)
cv2.imwrite('over.jpg',cv2.resize(im,None,fx=.42,fy=.42,interpolation=cv2.INTER_AREA))
