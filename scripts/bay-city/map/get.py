from common import *
import urllib.parse,urllib.request,json,sys
X0,X1,Z0,Z1=-3400,1400,-6000,1400
print(ll(X0,Z1),ll(X1,Z0),xz(-100.8160,46.7871))
def get(u,f=None):
    b=urllib.request.urlopen(u,timeout=180).read()
    if f:open(f,'wb').write(b)
    return b
# export straight into a grid centred on the bay: EPSG 26914 boxes, warped after
t=pyproj.Transformer.from_crs(4326,26914,always_xy=True)
c=[t.transform(*ll(x,z)) for x in(X0,X1) for z in(Z0,Z1)]
e0,e1=min(p[0] for p in c)-20,max(p[0] for p in c)+20;n0,n1=min(p[1] for p in c)-20,max(p[1] for p in c)+20
def exp(base,f,res,extra,box=None):
    a,b,cc,d=box or(e0,e1,n0,n1);w,h=int((b-a)/res),int((d-cc)/res)
    q=dict(bbox=f'{a},{cc},{b},{d}',bboxSR=26914,imageSR=26914,size=f'{w},{h}',f='image',**extra)
    r=get(base+'/exportImage?'+urllib.parse.urlencode(q),f);print(f,w,h,len(r),r[:60] if len(r)<2000 else '')
S='https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer'
mid=(n0+n1)/2
import time
for i in range(3):
  for j in range(5):
    a,b=e0+(e1-e0)*i/3,e0+(e1-e0)*(i+1)/3;cc,d=n0+(n1-n0)*j/5,n0+(n1-n0)*(j+1)/5
    for k in range(4):
      try:exp(S,f'dem_{i}{j}.tif',1.5,dict(format='tiff',pixelType='F32',interpolation='RSP_BilinearInterpolation'),(a,b,cc,d));break
      except Exception as x:print(x);time.sleep(3)
A='https://ndgishub.nd.gov/arcgis/rest/services/Imagery/AerialImage_BisMan_2023/ImageServer'
print(get(A+'?f=json')[:600])
exp(A,'air.tif',2,dict(format='tiff'))
w,s=ll(X0,Z1);e,n=ll(X1,Z0)
for l in(12,13,7):
    u=f'https://ndgishub.nd.gov/arcgis/rest/services/All_Transportation/MapServer/{l}/query?'+urllib.parse.urlencode(dict(where='1=1',geometry=f'{w},{s},{e},{n}',geometryType='esriGeometryEnvelope',inSR=4326,outSR=4326,outFields='*',returnGeometry='true',f='geojson'))
    j=json.loads(get(u,f'road{l}.json'));print(l,len(j.get('features',[])),j['features'][0]['properties'] if j.get('features') else str(j)[:200])
w,s=ll(-1500,-3900);e,n=ll(700,-5800)
j=json.loads(get('https://tnmaccess.nationalmap.gov/api/v1/products?'+urllib.parse.urlencode(dict(datasets='Lidar Point Cloud (LPC)',bbox=f'{w},{s},{e},{n}',max=60))))
for i in j['items']:print(i['title'],i['sizeInBytes']//1e6,i['publicationDate'],i['downloadURL'])
