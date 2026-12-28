from base import *
import pickle
D=pickle.load(open('hero.pkl','rb'));P,T,UV,N=D['P'],D['T'],D['UV'],D['N'];A=cv2.imread('hero.png',-1);NMAP=cv2.imread('hero_n.png')
def shot(a,cx,cy,s,W,H):
    a=np.radians(a);R_=np.array([[np.cos(a),0,-np.sin(a)],[0,1,0],[np.sin(a),0,np.cos(a)]]);p=P@R_.T;n=N@R_.T;k=H/s;Q=np.c_[(p[:,0]-cx)*k+W/2,H/2-(p[:,1]-cy)*k,p[:,2]*1000];im=np.full((H,W,3),(150,140,130),np.float32);T_=T.copy();left=np.ones((H,W),bool);done=np.full((H,W),-1e30)
    # peel see-through dots of the hair
    alive=np.arange(len(T));out=im;zfar=None
    mu_=UV[T].mean(1);solid=((mu_[:,0]>=.5)|(mu_[:,1]<.5))&~((mu_[:,0]>.75)&(mu_[:,1]>.75));best=np.full((H,W),-1e30,np.float32)
    hair=np.nonzero(~solid)[0];groups=[np.nonzero(solid)[0]]+[g for g in np.array_split(hair,40)] if len(hair) else [np.nonzero(solid)[0]]
    for g in groups:
        i,b,z=ras(Q,T[g],W,H);m=(i>=0)&(z>best);t=T[g][i[m]];uv=(UV[t]*b[m][...,None]).sum(1);c=A[np.clip((uv[:,1]*2048).astype(int),0,2047),np.clip((uv[:,0]*2048).astype(int),0,2047)].astype(np.float32);keep=~((c[:,3]<107)&(((uv[:,0]<.5)&(uv[:,1]>=.5))|(uv[:,0]>=.75)&(uv[:,1]>=.75)));nn=(n[t]*b[m][...,None]).sum(1);nn/=np.linalg.norm(nn,axis=1,keepdims=True)+1e-9;fl=nn[:,2]<0;nn[fl]*=-1;sh=.42+.72*np.clip(nn@np.array([.42,.58,.70]),0,1);shirt=(c[:,3]<220)&(uv[:,0]>=.5)&(uv[:,1]<.5);col=c[:,:3]*np.where(shirt[:,None],np.array([.47,.45,.44]),1.);col=col*sh[:,None];yy,xx=np.nonzero(m);yy,xx,col,zz=yy[keep],xx[keep],col[keep],z[m][keep];im[yy,xx]=col;best[yy,xx]=zz
    return np.clip(im,0,255).astype(np.uint8)
if __name__=='__main__':
    full=np.hstack([shot(a,0,.92,1.95,460,900) for a in(0,45,90,180)]);head=np.hstack([shot(a,0,1.63,.44,613,613) for a in(0,50,170)]);h2=np.zeros((613,1840,3),np.uint8);h2[:,:head.shape[1]]=head[:,:1840];cv2.imwrite('k.png',np.vstack([full,h2]))
