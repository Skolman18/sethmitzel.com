from base import *
import pickle
D=pickle.load(open('hero.pkl','rb'));XW,Y0,Y1,FR,BK=D['box'];hy=D['hy'];S=1024;rng=np.random.default_rng(2);A=np.zeros((2048,2048,4),np.uint8);A[...,3]=255
sk=cv2.imread('skin.png');A[:S,:S,:3]=cv2.resize(sk,(S,S),interpolation=cv2.INTER_AREA)
nz=lambda a,b=None,n=S:(lambda z:z/z.std())(cv2.GaussianBlur(rng.normal(0,1,(n,n)).astype(np.float32),(0,0),a,sigmaY=b or a))
# ---- clothes. heather: light and dark threads mixed
C=np.full((S,S),214.,np.float32);C+=nz(.6)*4+nz(.7,2.2)*4+nz(6)*2+nz(40)*2.5;NM=np.zeros((S,S,2),np.float32);h=np.zeros((S,S),np.float32)
FP,FT=D['FP'],D['FT'];fnn=normals(FP,FT)
for back,(a,b) in((0,FR),(1,BK)):
    y0,y1=int(a*S),int(b*S);H=y1-y0;W=S;P=FP.copy();x=P[:,0]*(-1 if back else 1);Q=np.c_[(x/(2*XW)+.5)*W,(.004*S)+(Y1-P[:,1])/(Y1-Y0)*(H-.008*S),P[:,2]*(-1 if back else 1)*80];it,bt_,z=ras(Q,FT,W,H);fz=np.zeros((H,W),np.float32);fz[it>=0]=np.abs((fnn[FT[it[it>=0]]][...,2]*bt_[it>=0]).sum(1));fz=cv2.GaussianBlur(fz,(0,0),4);m=z>-1e20;z=np.where(m,z,np.nan);zz=np.where(m,z,0).astype(np.float32);mm=m.astype(np.float32);ao=np.zeros((H,W),np.float32)
    for sg,k in((3,.9),(8,.8),(18,.6)):b_=cv2.GaussianBlur(zz,(0,0),sg)/np.maximum(cv2.GaussianBlur(mm,(0,0),sg),1e-3);ao+=k*np.clip((b_-zz)/(sg*1.1),-.35,1)*m
    C[y0:y1]*=1-.22*np.clip(ao,-.5,1.3)*np.clip((fz-.18)/.35,0,1)
    X_=lambda u:(u/(2*XW)+.5)*W;Y_=lambda v:y0+.004*S+(Y1-v)/(Y1-Y0)*(H-.008*S)
    # seams where the sleeves are set in: two rows of stitching
    for s in(1,-1):
        p=np.array([[X_(s*t),Y_(v)] for t,v in((1.42,7.75),(1.72,7.2),(1.88,6.5),(1.98,5.9))],np.float32);t=np.linspace(0,1,60);p=np.c_[np.interp(t,[0,.33,.66,1],p[:,0]),np.interp(t,[0,.33,.66,1],p[:,1])];cv2.polylines(h,[np.int32(p*16)],False,-1.6,2,cv2.LINE_AA,4)
        for o in(-3,3):cv2.polylines(h,[np.int32((p+[o,0])*16)],False,.5,1,cv2.LINE_AA,4)
r0,r1=int(.665*S),int(.716*S);xx=np.arange(S);C[r0:r1]=200+18*np.cos(xx*2*np.pi/8)[None]+nz(.7)[r0:r1]*4;h[r0:r1]=1.6*np.cos(xx*2*np.pi/8)[None]
# hood: darker down in the hollow, a seam round the edge
r0,r1=int(.722*S),int(.79*S);v=np.linspace(0,1,r1-r0)[:,None];C[r0:r1,:int(.79*S)]*=(1-.30*np.exp(-((v-.13)/.11)**2)-.12*np.exp(-((v-.80)/.16)**2));q=int(r0+.36*(r1-r0));h[q-1:q+1,:int(.79*S)]=-1.2
# pocket: stitched edge, dark hand openings
x0,x1=int(.80*S),int(.99*S);sub=C[r0:r1,x0:x1];vv,uu=np.mgrid[0:1:sub.shape[0]*1j,-1:1:sub.shape[1]*1j];ed=np.minimum(1-np.abs(uu),np.minimum(vv,1-vv)*1.0);C[r0:r1,x0:x1]=sub*(1-.42*np.exp(-(ed/.018)**2))*(1-.28*np.exp(-((1-np.abs(uu))/.035)**2)*(vv<.62));h[r0:r1,x0:x1]=np.where(np.abs(ed-.075)<.012,-1.5,h[r0:r1,x0:x1])
suit_=np.dstack([C*.985,C*.98,C*.975]);al=np.full((S,S),170,np.uint8)
suit_[int(.68*S):int(.72*S),int(.975*S):]=(26,24,24);al[int(.68*S):int(.72*S),int(.975*S):]=255
# jeans
sc,sn,sm=suit('male_casualsuit06',None,(.17,.21,.29,.9),1);j0=int(.80*S)-3;jh=S-j0;src=sc[int(.42*512):];j=cv2.resize(src,(int(S*.9),jh),interpolation=cv2.INTER_CUBIC).astype(np.float32);tw=nz(.6,1.6)[:jh,:j.shape[1]];wear=nz(26,60)[:jh,:j.shape[1]];lj=cv2.GaussianBlur(j,(0,0),1.5).mean(2);lj=np.clip(lj/np.median(lj[lj>8]),.55,1.35);j=np.dstack([160*lj**.15]*3)*np.array([1.0,.99,.985]);j=np.clip(j.astype(np.float32)*(1+.022*tw+.012*wear)[...,None]+tw[...,None]*1.2,0,255);suit_[j0:]=(158,156,155);suit_[j0:,:j.shape[1]]=j;al[j0:]=255
A[:S,S:]=np.dstack([np.clip(suit_,0,255).astype(np.uint8),al])
gx=cv2.Sobel(h,cv2.CV_32F,1,0,ksize=3)/4;gy=cv2.Sobel(h,cv2.CV_32F,0,1,ksize=3)/4;f=nz(.8)*.05;n=np.dstack([np.ones_like(gx),-gy*.8+f,-gx*.8+np.roll(f,9,1)]);jn_=cv2.resize(sn[int(.42*512):],(int(S*.9),jh)).astype(np.float32)/127.5-1;n[j0:,:int(S*.9)]=jn_;n/=np.linalg.norm(n,axis=2,keepdims=True);cv2.imwrite('hero_n.png',np.clip((n*.5+.5)*255,0,255).astype(np.uint8))
# ---- hair: 8 kinds of lock, each a bundle of strands that thins to points
SS=2;Hh=np.zeros((S*SS,S*SS),np.float32);Ha=np.zeros((S*SS,S*SS),np.uint8);cw=S*SS//8
for c in range(8):
    order=[]
    for i in range(300):
        x=rng.uniform(.05,.95);cl=.12+.76*(np.round((x-.1)/.8*3+rng.normal(0,.30))/3);ln=(rng.uniform(.70,1.0)-.10*abs(x-.5)) if c<6 else (rng.uniform(.5,1.0)-.22*abs(x-.5));order.append((rng.random(),x,cl,ln))
    order.sort()
    for d,x,cl,ln in order:
        t=np.linspace(0,1,26);px=x+(cl-x)*t**1.6*.75+.012*np.sin(t*6+x*20);y0_=rng.uniform(0,.05)*(x>.0);y=y0_+t*(ln-y0_);p=np.c_[(c+px)*cw,y*S*SS];v=.62+.36*d+rng.normal(0,.07)
        for i in range(25):
            th=max(1,int(round(((4.2 if c<6 else 9)*(1-t[i]**2.4)+1.1))));a=tuple(np.int32(p[i]*16));b=tuple(np.int32(p[i+1]*16));cv2.line(Ha,a,b,255,th,cv2.LINE_AA,4);cv2.line(Hh,a,b,float(v*(.72+.45*t[i])),max(1,th-1),cv2.LINE_AA,4)
Hh=cv2.resize(Hh,(S,S),interpolation=cv2.INTER_AREA);Ha=cv2.resize(Ha,(S,S),interpolation=cv2.INTER_AREA);hc=np.zeros((S,S,3),np.float32);
for c in range(8):hc[:,c*S//8:(c+1)*S//8]=[(39,47,58),(43,52,64),(47,57,70),(62,75,92),(70,84,103),(57,69,85),(62,84,118),(72,98,136)][c]
H4=np.dstack([np.clip(Hh[...,None]*hc*1.25,0,255).astype(np.uint8),Ha]);e=H4[...,:3].copy();e=np.where((Ha<40)[...,None],(hc*.75).astype(np.uint8),e);H4[...,:3]=e;A[S:,:S]=H4
# ---- shoes, eyes, lashes
f=[x for x in os.listdir(f"{MH}/proxies/clothes/shoes02/textures")if'diff'in x][0];A[S:S+512,S:S+512]=rgba(tone(cv2.resize(img(f"clothes/shoes02/textures/{f}")[...,:3],(512,512),interpolation=cv2.INTER_AREA),(.84,.84,.82),.9,ref=70));ey=cv2.resize(img("eyes/HighPolyEyes/textures/brown_eye.png")[...,:3],(512,512),interpolation=cv2.INTER_AREA);ef=ey.astype(np.float32);g_=ef.mean(2);sat=np.clip((ef.max(2)-ef.min(2))/np.maximum(ef.max(2),1)*2.2-.35,0,1)[...,None];iris=np.clip(g_[...,None]*np.array([.50,.80,1.25])*1.15,0,255);ey=np.clip(ef*(1-sat)+iris*sat,0,255).astype(np.uint8);A[S:S+512,S+512:,:3]=ey;cv2.imwrite('eye.png',np.hstack([ef.astype(np.uint8),ey]));l=cv2.resize(rgba(img('eyelashes/eyelashes02/textures/eyelashes02.png')),(512,512));l[...,:3]=26;l[...,3]=(l[...,3]*.72).astype(np.uint8);A[S+512:,S+512:]=l
cv2.imwrite('hero.png',A);print('painted')
