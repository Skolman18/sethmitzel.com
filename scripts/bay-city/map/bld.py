from common import *
import cv2,json,urllib.parse,urllib.request,rasterio,os
from scipy import ndimage as nd
from rasterio.warp import reproject,Resampling
from rasterio.transform import from_origin
MX0,MX1,MZ0,MZ1=-1536,256,-5376,-3584
K=np.load('pts.npy')
# ---- ground from every class 2 return, 1 m
S=1.;ox,oz=-1640,-5480;W,H=2000,2000
def ras(p,f='mean'):
    i=((p[:,0]-ox)/S).astype(int);j=((p[:,1]-oz)/S).astype(int);o=(i>=0)&(j>=0)&(i<W)&(j<H);i,j,v=i[o],j[o],p[o,2]
    n=np.zeros((H,W));a=np.zeros((H,W));np.add.at(n,(j,i),1);np.add.at(a,(j,i),v);return a/np.maximum(n,1),n
g=K[K[:,3]==2];a,n=ras(g);ix=nd.distance_transform_edt(n==0,return_distances=False,return_indices=True);G=nd.gaussian_filter(a[tuple(ix)],.8);np.save('g1.npy',G.astype(np.float32))
# ---- buildings: class 6, half-metre squares
b=K[K[:,3]==6];q=.5;bw,bh=4000,4000
i=((b[:,0]-ox)/q).astype(int);j=((b[:,1]-oz)/q).astype(int);o=(i>=0)&(j>=0)&(i<bw)&(j<bh);i,j,bz=i[o],j[o],b[o,2]
m=np.zeros((bh,bw),bool);m[j,i]=1;m=nd.binary_opening(nd.binary_closing(m,iterations=2),iterations=2)
# some neighbourhoods' roofs were never labelled in the survey: single returns that lie on a smooth slope above the ground
u=K[(K[:,3]==1)&(K[:,5]==1)];ui=((u[:,0]-ox)/q).astype(int);uj=((u[:,1]-oz)/q).astype(int);o_=(ui>=0)&(uj>=0)&(ui<bw)&(uj<bh);u,ui,uj=u[o_],ui[o_],uj[o_]
hg=u[:,2]-G[(uj//2).clip(0,H-1),(ui//2).clip(0,W-1)];o_=(hg>2.2)&(hg<14);u,ui,uj,hg=u[o_],ui[o_],uj[o_],hg[o_]
cn=np.zeros((bh,bw));cs_=np.zeros((bh,bw));np.add.at(cn,(uj,ui),1);np.add.at(cs_,(uj,ui),hg)
bx=lambda A_,n_=5:nd.uniform_filter(A_,n_)
N_=bx(cn);yy,xx_=np.mgrid[-2:3,-2:3];M0=cs_/np.maximum(cn,1);has=(cn>0).astype(float);n_=nd.convolve(has,np.ones((5,5)));m1=nd.convolve(has*M0,np.ones((5,5)))/np.maximum(n_,1);m2=nd.convolve(has*M0**2,np.ones((5,5)))/np.maximum(n_,1)
gxx=nd.convolve(has*M0,xx_[::-1,::-1].astype(float))/np.maximum(n_,1);gyy=nd.convolve(has*M0,yy[::-1,::-1].astype(float))/np.maximum(n_,1);res=np.sqrt(np.maximum(m2-m1**2-(gxx**2+gyy**2)/2,0))
al=np.zeros((bh,bw));am=K[(K[:,3]==1)&(K[:,5]>1)];ai=((am[:,0]-ox)/q).astype(int);aj=((am[:,1]-oz)/q).astype(int);oo=(ai>=0)&(aj>=0)&(ai<bw)&(aj<bh);np.add.at(al,(aj[oo],ai[oo]),1)
roof=(n_>=8)&(res<.22)&(bx(al,7)<.25*bx(cn,7));roof=nd.binary_opening(nd.binary_closing(roof,iterations=2),iterations=4);roof&=~nd.binary_dilation(m,iterations=4)
rl,rk=nd.label(roof);ra=nd.sum(roof,rl,range(1,rk+1))*q*q;ok_=np.zeros(rk+1,bool)
for c_,sl_ in enumerate(nd.find_objects(rl),1):
    if ra[c_-1]<45:continue
    y_,x_=np.nonzero(rl[sl_]==c_);(_,_),(w_,h_),_=cv2.minAreaRect(np.c_[x_,y_].astype(np.float32));ok_[c_]=ra[c_-1]/((w_+1)*(h_+1)*q*q)>.6
extra=ok_[rl];print('roofs found in unlabelled returns',ok_.sum());m|=extra
e_=extra[uj,ui];i=np.concatenate([i,ui[e_]]);j=np.concatenate([j,uj[e_]]);bz=np.concatenate([bz,u[e_,2]])
lab,k=nd.label(m);objs=nd.find_objects(lab);order=np.argsort(lab[j,i]);L=lab[j,i][order];st=np.searchsorted(L,np.arange(k+2))
def rect(px):
    r=cv2.minAreaRect(px.astype(np.float32));(cx,cy),(w,h),t=r;return cx,cy,max(w,q)+q,max(h,q)+q,np.radians(t)
def split(px,d=0):
    cx,cy,w,h,t=rect(px);A=len(px)*q*q;f=A/(w*h)
    if f>.86 or d>=3 or A<40:return[(cx,cy,w,h,t,px)]
    c,s=np.cos(t),np.sin(t);u=(px[:,0]-cx)*c+(px[:,1]-cy)*s;v=-(px[:,0]-cx)*s+(px[:,1]-cy)*c;best=(w*h*.93,None)
    for ax,e in((u,w),(v,h)):
        for z in np.arange(-e/2+3,e/2-3,1.):
            a=ax<z
            if a.sum()<50 or (~a).sum()<50:continue
            ar=sum((np.ptp(u[z_])+q)*(np.ptp(v[z_])+q) for z_ in(a,~a))
            if ar<best[0]:best=(ar,a)
    if best[1] is None:return[(cx,cy,w,h,t,px)]
    return split(px[best[1]],d+1)+split(px[~best[1]],d+1)
out=[];nb=0;cover=np.zeros((bh,bw),np.uint8)
for c in range(1,k+1):
    sl=objs[c-1];jj,ii=np.nonzero(lab[sl]==c)
    if len(jj)*q*q<18:continue
    px=np.c_[ox+(ii+sl[1].start+.5)*q,oz+(jj+sl[0].start+.5)*q];cx,cz=px.mean(0)
    if not(MX0<=cx<MX1 and MZ0<=cz<MZ1):continue
    zs=bz[order[st[c]:st[c+1]]]
    gr=G[((px[:,1]-oz)/S).astype(int).clip(0,H-1),((px[:,0]-ox)/S).astype(int).clip(0,W-1)];base=np.percentile(gr,20)
    top=np.percentile(zs,60)
    if top-base<1.9:continue
    nb+=1
    for r in split(px):
        r=list(r);px_=r.pop();cs,sn=np.cos(r[4]),np.sin(r[4])
        u=(px_[:,0]-r[0])*cs+(px_[:,1]-r[1])*sn;v=-(px_[:,0]-r[0])*sn+(px_[:,1]-r[1])*cs
        lim=[-r[2]/2,r[2]/2,-r[3]/2,r[3]/2];inn=lambda l:((u>l[0])&(u<l[1])&(v>l[2])&(v<l[3])).sum()*q*q
        sc=lambda l:(2.1*inn(l)-(l[1]-l[0])*(l[3]-l[2])) if l[1]-l[0]>2.5 and l[3]-l[2]>2.5 else -1e9
        go=True
        while go:
            go=False
            for e in range(4):
                for dd in(.5,-.5,1.5,-1.5):
                    l=lim[:];l[e]+=dd
                    if sc(l)>sc(lim)+.05:lim=l;go=True
        cu,cv_=(lim[0]+lim[1])/2,(lim[2]+lim[3])/2;r=[r[0]+cu*cs-cv_*sn,r[1]+cu*sn+cv_*cs,lim[1]-lim[0],lim[3]-lim[2],r[4]]
        if r[2]*r[3]<12:continue
        out.append([*map(float,r),float(base),float(top-base),nb])
print('buildings',nb,'boxes',len(out),'heights',np.percentile([o[6] for o in out],[5,50,95]).round(1))
for r in out:
    p=cv2.boxPoints(((r[0]-ox)/q,(r[1]-oz)/q) and (((r[0]-ox)/q,(r[1]-oz)/q),(r[2]/q,r[3]/q),np.degrees(r[4])));cv2.fillPoly(cover,[np.int32(np.round(p))],1)
sel=np.zeros((bh,bw),bool);sel[int((MZ0-oz)/q):int((MZ1-oz)/q),int((MX0-ox)/q):int((MX1-ox)/q)]=1
I=(cover>0)&m&sel;U=((cover>0)|m)&sel;print('overlap of boxes with lidar roofs (IoU)',(I.sum()/U.sum()).round(3),'area ratio',((cover>0)&sel).sum()/(m&sel).sum())
json.dump(out,open('boxes.json','w'))
# ---- the 2023 aerial at 0.5 m, to check against
crs=rasterio.crs.CRS.from_proj4(P.srs)
if not os.path.exists('fine.npy'):
    t=pyproj.Transformer.from_crs(4326,26914,always_xy=True);c=[t.transform(*ll(x,z)) for x in(MX0,MX1) for z in(MZ0,MZ1)]
    e0,e1,n0,n1=min(p[0] for p in c)-5,max(p[0] for p in c)+5,min(p[1] for p in c)-5,max(p[1] for p in c)+5
    A='https://ndgishub.nd.gov/arcgis/rest/services/Imagery/AerialImage_ND_2023/ImageServer/exportImage?'
    Q_=1
    if 0:open('fine.tif','wb').write(urllib.request.urlopen(A+urllib.parse.urlencode(dict(bbox=f'{e0},{n0},{e1},{n1}',bboxSR=26914,imageSR=26914,size=f'{int((e1-e0)*2)},{int((n1-n0)*2)}',format='tiff',f='image')),timeout=300).read())
    o=np.zeros((3,3584,3584),np.uint8)
    for u in range(3):
      for w in range(3):
        aa,bb_,cc,dd=e0+(e1-e0)*u/3,e0+(e1-e0)*(u+1)/3+4,n0+(n1-n0)*w/3,n0+(n1-n0)*(w+1)/3+4
        open('ft.jpg','wb').write(urllib.request.urlopen(A+urllib.parse.urlencode(dict(bbox=f'{aa},{cc},{bb_},{dd}',bboxSR=26914,imageSR=26914,size=f'{int((bb_-aa)*2)},{int((dd-cc)*2)}',format='jpg',f='image')),timeout=300).read())
        pic=cv2.cvtColor(cv2.imread('ft.jpg'),cv2.COLOR_BGR2RGB);tr=from_origin(aa,dd,(bb_-aa)/pic.shape[1],(dd-cc)/pic.shape[0])
        for bb in range(3):
            t_=np.zeros((3584,3584),np.uint8);reproject(pic[...,bb].copy(),t_,src_transform=tr,src_crs=rasterio.crs.CRS.from_epsg(26914),dst_transform=from_origin(MX0,-MZ0,.5,.5),dst_crs=crs,resampling=Resampling.bilinear);o[bb]=np.maximum(o[bb],t_)
    print('aerial mean',o.mean())
    np.save('fine.npy',o)
o=np.load('fine.npy');im=cv2.cvtColor(np.ascontiguousarray(np.moveaxis(o,0,2)),cv2.COLOR_RGB2BGR);f=lambda x,z:((x-MX0)*2,(z-MZ0)*2)
for r in out:cv2.polylines(im,[np.int32(cv2.boxPoints((f(r[0],r[1]),(r[2]*2,r[3]*2),np.degrees(r[4]))))],True,(0,230,255),2)
# ---- streets
R=[]
for l in(12,13):
    for F in json.load(open(f'road{l}.json'))['features']:
        g=F['geometry'];p=F['properties']
        for c in([g['coordinates']] if g['type']=='LineString' else g['coordinates']):
            x,z=xz(*np.array(c)[:,:2].T);R.append(dict(n=(p.get('RTE_ID') or 'HWY 810'),t=p.get('STR_TYP') or '',s=p.get('SURFACE_TYPE') or 'Paved',fc=p.get('FUNCTIONAL_CLASS') or 3,hw=l==12,p=np.c_[x,z].round(2).tolist()))
hsv=cv2.cvtColor(np.ascontiguousarray(np.moveaxis(o,0,2)),cv2.COLOR_RGB2HSV).astype(np.float32);lum=cv2.GaussianBlur(hsv[...,1]+0*hsv[...,2],(0,0),1.5)
from collections import Counter;mile=[r for r in R if any(MX0<x<MX1 and MZ0<z<MZ1 for x,z in r['p'])]
print('streets in the mile',len(mile),Counter((r['s'],r['fc']) for r in mile));print(sorted({r['n']+' '+r['t'] for r in mile}))
lab_=cv2.cvtColor(np.ascontiguousarray(np.moveaxis(o,0,2)),cv2.COLOR_RGB2LAB).astype(np.float32);chroma=nd.gaussian_filter(np.hypot(lab_[...,1]-128,lab_[...,2]-128),1);Lm=nd.gaussian_filter(lab_[...,0],1)
off=[];wid=[]
for r in mile:
    p=np.array(r['p'])
    for a_,b_ in zip(p[:-1],p[1:]):
        l_=np.hypot(*(b_-a_))
        for s_ in np.arange(6,l_-5,12):
            c_=a_+(b_-a_)*s_/l_;d_=(b_-a_)/l_;nn=np.array([-d_[1],d_[0]]);tt=np.arange(-14,14.01,.5)
            P_=c_+nn*tt[:,None];C=np.array([nd.map_coordinates(chroma,[(P_[:,1]+d_[1]*k_-MZ0)*2,(P_[:,0]+d_[0]*k_-MX0)*2],order=1,mode='nearest') for k_ in(-3,0,3)]).mean(0)
            mid_=C[24:33].min();th=(mid_+np.percentile(C,85))/2
            if np.percentile(C,85)-mid_<3:continue
            on=C<th;k0=28
            if not on[k0]:
                near_=np.flatnonzero(on);k0=near_[abs(near_-28).argmin()]
            lo=hi=k0
            while lo>0 and on[lo-1]:lo-=1
            while hi<len(tt)-1 and on[hi+1]:hi+=1
            w_=tt[hi]-tt[lo]
            if 4<w_<14:off.append((tt[hi]+tt[lo])/2);wid.append((w_,r['fc'],r['n']))
off=np.array(off);print('street centre against aerial pavement: n',len(off),'typical',np.median(abs(off)).round(2),'95%',np.percentile(abs(off),95).round(2));W_={}
for w_,f_,n_ in wid:W_.setdefault(n_,[]).append(w_)
print({k_:(round(float(np.median(v_)),1),len(v_)) for k_,v_ in W_.items()})
for r in mile:r['p0']=r['p']
json.dump(R,open('roads.json','w'))
