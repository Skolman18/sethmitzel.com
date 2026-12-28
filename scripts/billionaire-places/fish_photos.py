"""Cut the fish out of public-domain U.S. Fish & Wildlife Service photos and straighten them for the 3D fish in fish.js.
usage: python3 fish_photos.py <folder with the photos> <output folder>
Photos (Wikimedia Commons, public domain, USFWS Mountain-Prairie, Sam Stukel): Bluegill 51759565204, Walleye (1), Northern Pike 52880431867,
Common Carp (2) 51222524751, Largemouth Bass 53118787625, Smallmouth Bass sam stukel. Points below are traced on 1527 px wide copies."""
import sys,json,numpy as np,cv2
from scipy.ndimage import gaussian_filter1d as gf
src,out=sys.argv[1:3]
F=dict(
 bluegill=([(1190,520),(1180,478),(1146,410),(1130,330),(1085,262),(1005,200),(900,165),(800,160),(715,186),(640,240),(560,248),(500,236),(474,232)],[(1190,540),(1150,595),(1095,632),(1086,680),(1010,714),(930,724),(850,702),(760,645),(670,598),(605,530),(560,430),(520,385),(490,366),(462,364)],[]),
 walleye=([(160,533),(200,490),(300,418),(400,362),(530,318),(650,303),(850,297),(930,291),(1050,310),(1130,334),(1200,334),(1258,300)],[(161,545),(215,570),(360,582),(480,591),(575,586),(700,572),(850,552),(960,505),(1040,470),(1130,437),(1210,417),(1268,421)],[(0,588,572,789),(738,560,985,789),(985,592,1527,789),(100,572,470,789)]),
 pike=([(1407,668),(1383,632),(1300,580),(1230,522),(1150,470),(1080,428),(950,350),(800,285),(650,232),(505,195),(400,190),(330,198),(265,180),(226,164)],[(1407,686),(1340,690),(1280,680),(1200,658),(1080,630),(1030,592),(970,562),(850,515),(740,462),(640,415),(520,376),(400,342),(330,290),(270,264),(208,258)],[]),
 carp=([(1438,468),(1400,425),(1370,375),(1290,300),(1215,220),(1100,165),(1000,135),(900,122),(780,122),(650,128),(500,145),(400,172),(300,200),(210,212),(176,218)],[(1438,492),(1405,543),(1340,543),(1240,533),(1140,546),(1040,537),(900,522),(800,503),(650,470),(500,428),(400,390),(330,372),(240,370),(182,345)],[(380,500,630,789),(630,536,890,789),(890,551,1340,789)]),
 largemouth=([(198,528),(217,506),(270,440),(340,370),(430,315),(520,277),(580,255),(700,232),(850,213),(950,221),(1040,252),(1130,262),(1210,250),(1276,214)],[(199,550),(260,587),(340,602),(430,612),(520,620),(610,607),(740,560),(860,540),(960,513),(1060,460),(1150,405),(1230,378),(1304,366)],[]),
 smallmouth=([(1361,384),(1335,344),(1260,304),(1160,262),(1060,232),(950,219),(880,223),(790,237),(670,265),(560,330),(480,385),(400,410),(345,416),(284,398)],[(1361,400),(1330,442),(1270,485),(1200,520),(1120,550),(1000,594),(850,607),(700,616),(620,613),(540,588),(470,566),(360,553),(310,562),(262,574)],[(596,612,795,789),(300,627,596,789),(900,627,1400,789),(0,600,300,789),(700,646,1100,789)]))
W,H=1024,512;meta={}
for k,(top,bot,cuts) in F.items():
 im=cv2.imread(f'{src}/{k}.jpg').astype(np.float32)/255
 top,bot=np.array(top,float),np.array(bot,float);nose=(top[0]+bot[0])/2;base=(top[-1]+bot[-1])/2
 body=np.zeros(im.shape[:2],np.uint8);cv2.fillPoly(body,[np.vstack([top,bot[::-1]]).astype(np.int32)],1)
 # how far from the white background each spot is. Fins are thin, so they stay partly see-through
 d=1-im.min(2);a=np.clip((d-.035)/.24,0,1);a=a*a*(3-2*a)
 for x0,y0,x1,y1 in cuts:a[y0:y1,x0:x1]*=0
 hsv=cv2.cvtColor(im,cv2.COLOR_BGR2HSV);keep=((a>.12)|(body>0)).astype(np.uint8);keep=cv2.morphologyEx(keep,cv2.MORPH_CLOSE,np.ones((5,5)));n,lab,st,_=cv2.connectedComponentsWithStats(keep);main=lab[int(nose[1]*.5+base[1]*.5),int(nose[0]*.5+base[0]*.5)];a*=cv2.GaussianBlur((lab==main).astype(np.float32),(0,0),1);a[:14]=a[775:]=0
 if k=='bluegill':a[:, :272]=a[:,1254:]=0
 # white that touches the outside is background, even where the traced outline ran a little wide
 wh=(d<(.14 if k=='walleye' else .075)).astype(np.uint8);wh[:14]=wh[775:]=1;_,wl=cv2.connectedComponents(wh,connectivity=4);outer=(wl==wl[20,int(im.shape[1]/2)])&(wh>0);outer|=(wl==wl[770,int(im.shape[1]/2)])&(wh>0);deep=cv2.erode(body,np.ones((61,61)) if k!='pike' else np.ones((41,41)))
 edge=(outer&(deep==0)).astype(np.uint8);edge=cv2.dilate(edge,np.ones((3,3)));body[edge>0]=0;body=cv2.morphologyEx(body,cv2.MORPH_OPEN,np.ones((7,7)));a[(edge>0)]*=.3
 in_=cv2.erode(body,np.ones((3,3)));a=np.maximum(a,cv2.GaussianBlur(in_.astype(np.float32),(0,0),1))
 # the clear skin between the fin rays
 mem=cv2.GaussianBlur(cv2.morphologyEx(a,cv2.MORPH_CLOSE,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(67,67) if k=='largemouth' else (23,23))),(0,0),1.5);a=np.maximum(a,mem*np.where(body>0,1,.72 if k=='largemouth' else .52))
 A=np.maximum(a,.08)[...,None];c=np.clip((im-(1-A))/A,0,1)*(1-body[...,None])+im*body[...,None]
 # fins keep some body of their own color
 fin=(body==0)&(a>.05);c[fin]=c[fin]*.8+im[fin]*.2
 if k=='largemouth': # this one was photographed young and pale: give the back the olive green of a grown fish
  h=cv2.cvtColor(np.clip(c,0,1).astype(np.float32),cv2.COLOR_BGR2LAB);yy,xx=np.mgrid[:im.shape[0],:im.shape[1]];e=(base-nose)/np.hypot(*(base-nose));v=((xx-nose[0])*-e[1]+(yy-nose[1])*e[0]);w=np.clip((30-v)/150,0,1)*np.clip(h[...,0]/60,0,1);h[...,1]=h[...,1]*(1-w)+(-7)*w;h[...,2]=h[...,2]*(1-w*.9)+26*w*.9;h[...,0]*=1-.16*w;low=1-w;h[...,1]=h[...,1]*(1-.6*low);h[...,2]+=5*low;c=np.clip(cv2.cvtColor(h.astype(np.float32),cv2.COLOR_LAB2BGR),0,1)
 if k=='pike': # lit very brightly in the studio, so bring back the green of the back and sides
  yy,xx=np.mgrid[:im.shape[0],:im.shape[1]];e=(base-nose)/np.hypot(*(base-nose));v=-((xx-nose[0])*-e[1]+(yy-nose[1])*e[0]);w=np.clip((v+62)/85,0,1)[...,None]*(body>0)[...,None];c=np.where((body>0)[...,None],c**1.55*(1-w*(1-np.array([.62,.86,.78]))),c).astype(np.float32)
 if k=='largemouth':
  q=(body==0)[...,None];ray=np.clip((d-.05)/.4,0,1)[...,None];c=np.where(q,np.array([.36,.47,.46])*(1-.62*ray),c).astype(np.float32)
 L=np.hypot(*(base-nose));e=(base-nose)/L;f=1 if e[0]>0 else -1;nrm=np.array([-e[1],e[0]])*f # e runs nose to tail, nrm points down
 uv=lambda P:np.stack([(P-nose)@e,(P-nose)@nrm],1);T,B=uv(top),uv(bot);U=np.linspace(0,L,200);ord_=lambda P:P[np.argsort(P[:,0])];t=np.interp(U,*ord_(T).T);b=np.interp(U,*ord_(B).T);mid=gf((t+b)/2,14)
 # picture is laid out nose left, with the backbone on the middle line
 ys,xs=np.where(a>.2);q=np.stack([xs,ys],1).astype(float);q=uv(q);u1=q[:,0].max()+6;u0=-14;sc=W/(u1-u0);uo=np.arange(W)/sc+u0
 sh=np.interp(uo,U,mid);sl=(mid[-1]-mid[-18])/(U[-1]-U[-18]);tail=uo>L;sh[tail]=mid[-1]+sl*(uo[tail]-L)*.7
 half=max(abs(q[:,1]-np.interp(q[:,0],uo,sh)))+4;ho=int(np.ceil(half*sc))*2;vo=(np.arange(ho)-ho/2)/sc
 gu,gv=np.meshgrid(uo,vo);gv=gv+sh[None];mx=(nose[0]+gu*e[0]+gv*nrm[0]).astype(np.float32);my=(nose[1]+gu*e[1]+gv*nrm[1]).astype(np.float32)
 # bleed color outward so no white halo shows at the edges
 am=(a>.5).astype(np.float32)[...,None];bl=c.copy();
 for s in(3,9,25):
  num=cv2.GaussianBlur(c*am,(0,0),s);den=cv2.GaussianBlur(am,(0,0),s)
  den=den if den.ndim==3 else den[...,None];m=((a<.1)|((body==0)&(d<.12)&(k!='largemouth')))[...,None]&(den>.002);bl=np.where(m,num/np.maximum(den,1e-4),bl)
 C=cv2.remap(bl.astype(np.float32),mx,my,cv2.INTER_CUBIC);Aw=cv2.remap(a.astype(np.float32),mx,my,cv2.INTER_LINEAR)
 o=np.dstack([np.clip(C,0,1),np.clip(Aw,0,1)]);o=(o*255).astype(np.uint8);cv2.imwrite(f'{out}/{k}.webp',o,[cv2.IMWRITE_WEBP_QUALITY,86])
 S=np.linspace(0,1,41);u=S*L;meta[k]=dict(w=W,h=ho,x0=round(float(-u0*sc/W),4),x1=round(float((L-u0)*sc/W),4),top=[round(float((np.interp(x,U,t)-np.interp(x,U,mid))*sc/W),4) for x in u],bot=[round(float((np.interp(x,U,b)-np.interp(x,U,mid))*sc/W),4) for x in u])
json.dump(meta,open(f'{out}/shape.json','w'),separators=(',',':'))
