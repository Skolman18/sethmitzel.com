from base import *
import pickle
from scipy.ndimage import distance_transform_edt as edt
sys.path.insert(0,'/home/claude/h/mp/mediapipe/python/solutions')
F=pickle.load(open('fit.pkl','rb'));V=F['V'];R=F['R'];c=F['c'];s=F['s'];LM=np.array([(V[BT[t]]*b[:,None]).sum(0) for t,b in R]);PH=np.load('lmA.npy')
import face_mesh_connections as fc
E=set(frozenset(e) for e in fc.FACEMESH_TESSELATION);adj={}
for e in E:
    a,b=tuple(e);adj.setdefault(a,set()).add(b);adj.setdefault(b,set()).add(a)
TR=[(a,b,d) for a in adj for b in adj[a] if b>a for d in adj[a]&adj[b] if d>b];TR=np.array(TR);print(len(TR),'pieces')
im=cv2.imread('src.png').astype(np.float32)
SS=4;big=cv2.resize(im,None,fx=SS,fy=SS,interpolation=cv2.INTER_CUBIC);bl_=cv2.GaussianBlur(big,(0,0),3.2);big=np.clip(big+(big-bl_)*.55,0,255)
# skin only: above the brows the fringe hangs over the forehead
lum=im.mean(2);hsv=cv2.cvtColor(im.astype(np.uint8),cv2.COLOR_BGR2HSV)
brow=min(PH[[105,107,336,334,66,296],1]);yy,xx=np.mgrid[0:im.shape[0],0:im.shape[1]]
sk0=np.median(np.array([im[int(PH[q,1])-8:int(PH[q,1])+8,int(PH[q,0])-8:int(PH[q,0])+8].reshape(-1,3) for q in(50,280)]).reshape(-1,3),0);hair=((lum<sk0.mean()*.74)&(yy<brow-14)).astype(np.uint8);hair=cv2.dilate(hair,np.ones((7,7),np.uint8));
# even out the light of the restaurant
oval=np.zeros(im.shape[:2],np.uint8);cv2.fillConvexPoly(oval,cv2.convexHull(PH[:,:2].astype(np.int32)),1);ok=((oval>0)&(hair==0)&(lum>125)).astype(np.float32)
def blur(a,sg):return cv2.GaussianBlur(a,(0,0),sg)
low=blur(im*ok[...,None],34)/np.maximum(blur(ok,34),1e-3)[...,None];mean=np.array([np.average(im[...,k],weights=ok) for k in range(3)]);print('sk0',sk0[::-1]);print('skin in picture rgb',mean[::-1])
want=mean*np.array([.90,.90,.93],np.float32) # b g r
flat=np.clip(mean/np.maximum(low,1),.6,1.7)**.45;flat=cv2.resize(flat.astype(np.float32),(big.shape[1],big.shape[0]));face=np.clip(big*flat*(want/mean),0,255)
N=1500;k=N/s;pj=lambda P:np.c_[(P[:,0]-c[0])*k+N/2,N/2-(P[:,1]-c[1])*k,P[:,2]]
i,b,z=ras(pj(LM),TR,N,N);m=i>=0;mp_=np.zeros((N,N,2),np.float32);mp_[m]=(PH[TR[i[m]]][...,:2]*b[m][...,None]).sum(1)
# eyes and mouth line: carry the nearest skin across
_,ix=edt(~m,return_indices=True);hull=np.zeros((N,N),np.uint8);cv2.fillConvexPoly(hull,cv2.convexHull(pj(LM)[:,:2].astype(np.int32)),1);fill=mp_[ix[0],ix[1]];mp_=np.where(m[...,None],mp_,fill)
inside=edt(cv2.morphologyEx(m.astype(np.uint8),cv2.MORPH_CLOSE,np.ones((91,91),np.uint8)))
col=cv2.remap(face.astype(np.float32),mp_[...,0]*SS,mp_[...,1]*SS,cv2.INTER_LINEAR);hh=cv2.remap(hair.astype(np.float32),mp_[...,0],mp_[...,1],cv2.INTER_LINEAR)
wt_=np.clip(inside/70,0,1);wt_=wt_*wt_*(3-2*wt_)*(1-cv2.GaussianBlur(np.clip(hh*1.3,0,1),(0,0),9));cv2.imwrite('warp.png',np.hstack([col,col*wt_[...,None]])[::2,::2])
# onto the skin picture. Only his head, neck and hands show, so they get all of it: the head fills most, the hands a strip below
from layout import new_uv
S=2048;U1,kind=new_uv();old=cv2.imread(f"{MH}/skins/{SK['ya']}.png")[...,:3];oh,ow=old.shape[:2]
UV=np.c_[U1[:,0]*S,U1[:,1]*S,np.zeros(len(U1))];okf=(kind[BU]>0).all(1)&(np.ptp(kind[BU],axis=1)==0)&(np.ptp(U1[BU][:,:,0],axis=1)<.2);BUk=BU[okf];BTk=BT[okf];iu,bu,_=ras(UV,BUk,S,S);mu=iu>=0
ouv=np.zeros((S,S,2),np.float32);ouv[mu]=(U0[BUk[iu[mu]]]*bu[mu][...,None]).sum(1);base=cv2.remap(old,ouv[...,0]*ow,(1-ouv[...,1])*oh,cv2.INTER_CUBIC).astype(np.float32)
pos=np.zeros((S,S,3));pos[mu]=(V[BTk[iu[mu]]]*bu[mu][...,None]).sum(1);n=normals(V,BT);nz=np.zeros((S,S));nz[mu]=(n[BTk[iu[mu]]][...,2]*bu[mu]).sum(1)
isbody=np.zeros(len(V),bool)
q=pj(pos.reshape(-1,3)).reshape(S,S,3).astype(np.float32);cu=cv2.remap(col,q[...,0],q[...,1],cv2.INTER_LINEAR);wu=cv2.remap(wt_.astype(np.float32),q[...,0],q[...,1],cv2.INTER_LINEAR,borderValue=0)
_,_,zf=ras(pj(V),BT,N,N);zz=cv2.remap(zf,q[...,0],q[...,1],cv2.INTER_NEAREST);wu*=np.clip((nz-.12)/.3,0,1)*(pos[...,2]>zz-.12)*mu
wu=cv2.GaussianBlur(wu.astype(np.float32),(0,0),3)*(wu>0)
# the rest of the skin takes the same tone
head=(pos[...,1]>LM[152,1]-.1)&mu;ref=np.array([np.median(base[...,j][(wu>.8)]) for j in range(3)]);cm=np.array([np.median(cu[...,j][(wu>.8)]) for j in range(3)]);print('tone',ref[::-1],cm[::-1]);base=np.clip(base*(cm/ref),0,255);a=wu[...,None];out=base*(1-a)+cu*a
# beard along the jaw, where the front picture does not reach
rngb=np.random.default_rng(4);jaw=LM[[234,93,132,58,172,136,150,149,176,148,152,377,400,378,379,365,397,288,361,323,454]];jj=np.concatenate([jaw[k]+(jaw[k+1]-jaw[k])*np.linspace(0,1,12)[:,None] for k in range(len(jaw)-1)]);side_=np.abs(np.linspace(-1,1,len(jj)))
from scipy.spatial import cKDTree
pm=pos[mu];dj,ij_=cKDTree(jj).query(pm);wd=np.interp(side_[ij_],[0,.45,.75,1],[.42,.30,.17,.08]);den=np.interp(side_[ij_],[0,.5,.8,1],[1,.95,.75,.35]);bm=np.zeros((S,S),np.float32);bm[mu]=np.clip((wd-dj)/.12+.5,0,1)*den*(pm[:,1]>LM[152,1]-.42)
st=cv2.GaussianBlur(rngb.normal(0,1,(S,S)).astype(np.float32),(0,0),3.2,sigmaY=.8);st/=st.std();bm=cv2.GaussianBlur(bm,(0,0),5);bm=np.clip(bm*(1+.22*st),0,1)*(1-.75*np.clip(wu*1.2,0,1))
beard=np.array([42,57,82],np.float32);out=out*(1-bm[...,None]*.88)+beard*(1+.22*st[...,None])*bm[...,None]*.88;np.save('bm.npy',bm)
# scalp under the hair
hx=LM[10].copy();hx[1]+=.155*(LM[10,1]-LM[152,1]);scalp=np.clip((pos[...,1]-(hx[1]-.03))/.15,0,1)*mu;side=np.clip(((LM[127,2]-.05)-pos[...,2])/.12,0,1)*np.clip((pos[...,1]-(LM[127,1]-.02))/.15,0,1);nape=np.clip((LM[10,2]-1.35-pos[...,2])/.2,0,1)*np.clip((pos[...,1]-(LM[2,1]-.05))/.15,0,1)
ear=np.abs(pos[...,0])>np.abs(LM[[127,356],0]).mean()+.09;sc_=np.clip(np.maximum(scalp,np.maximum(side,nape)),0,1)*(~ear)*head;sc_=(cv2.GaussianBlur(sc_.astype(np.float32),(0,0),6)/np.maximum(cv2.GaussianBlur((mu*1.).astype(np.float32),(0,0),6),.05)).clip(0,1)[...,None];rng=np.random.default_rng(1);nn_=cv2.GaussianBlur(rng.normal(0,1,(S,S)).astype(np.float32),(0,0),1)
out=out*(1-sc_*.93)+np.array([36,45,57])*(1+.25*nn_[...,None])*sc_*.93
# the line between the lips is shade, not wet pink
mo=LM[[13,14]].mean(0);dm=np.exp(-((pos[...,1]-np.interp(pos[...,0],[LM[61,0],mo[0],LM[291,0]],[LM[61,1],mo[1],LM[291,1]]))/.022)**2)*(np.abs(pos[...,0]-mo[0])<abs(LM[61,0]-LM[291,0])*.47)*(pos[...,2]>LM[61,2]-.12)*mu;deep=(np.abs(pos[...,0]-mo[0])<.3)*(np.abs(pos[...,1]-mo[1])<.35)*(pos[...,2]<mo[2]-.10)*(pos[...,2]>mo[2]-1.2)*mu*(nz<.35);out=out*(1-.62*np.maximum(dm,deep*1.)[...,None])
# spread colour a little past the edges of the picture's islands
_,ix=edt(~mu,return_indices=True);d_=edt(~mu);out=np.where((d_<14)[...,None],out[ix[0],ix[1]],out)
out=np.clip(out,0,255).astype(np.uint8);out[-24:,-24:]=(22,20,52);cv2.imwrite('skin.png',out);np.save('LM.npy',LM);np.save('tone.npy',cm);print('ok')
