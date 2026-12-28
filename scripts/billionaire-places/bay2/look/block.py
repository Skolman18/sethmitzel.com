"""Stores the block's light (block.c) as one picture, block.webp: 12 floors of 100 x 128 points, color on top, direction below.
python3 block.py <in.tri from the page> <compiled block.c> <out.webp> [rays]"""
import sys,subprocess,os,numpy as np,cv2
TRI,EXE,OUT=sys.argv[1:4];RAYS=sys.argv[4]if len(sys.argv)>4 else'160';NX,NY,NZ,MAX=100,12,128,1.6
a=np.fromfile(TRI,'<f4').reshape(-1,13);P=a[:,:9].reshape(-1,3,3);hi=P[...,1].max(1)
# ground far bigger than the block came as two pieces with one color; cloth is told by its color name in the page (kind -2)
big=(P.max(1)-P.min(1)).max(1)>300;a[big,9:12]=(.50,.47,.42);a.tofile(TRI+'2')
subprocess.check_call([EXE,TRI+'2',TRI+'.out',RAYS]);g=np.fromfile(TRI+'.out','<f4').reshape(NY,NZ,NX,7);w=g[...,6:];g=g[...,:6]*w
for ax in(0,1,2):
    k=lambda q:np.take(q,np.r_[0,np.arange(q.shape[ax]-1)],ax)+4*q+np.take(q,np.r_[np.arange(1,q.shape[ax]),q.shape[ax]-1],ax)
    g=k(g)/6;w=k(w)/6
g=g/np.maximum(w,1e-4);print('open air',g[11,120,50,:3].round(3),'plaza',g[1,110,50,:3].round(3),'by the wall',g[1,87,50,:3].round(3));g[...,3:]/=g[...,:3].mean(-1,keepdims=True)+1e-5
S=np.zeros((NZ*6,NX*4,3),np.uint8)
for k in range(NY):
    y,x=k//4*NZ,k%4*NX;S[y:y+NZ,x:x+NX]=np.round(np.sqrt(np.clip(g[k,...,:3]/MAX,0,1))*255);S[NZ*3+y:NZ*4+y,x:x+NX]=np.round(np.clip(g[k,...,3:]*.25+.5,0,1)*255)
cv2.imwrite(OUT,S[...,::-1],[cv2.IMWRITE_WEBP_QUALITY,94]);print(S.shape,os.path.getsize(OUT))
