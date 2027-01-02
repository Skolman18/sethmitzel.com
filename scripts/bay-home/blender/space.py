"""python3 space.py house.npz grid.bin : where there is room to stand and where the camera fits, measured on the house itself,
so nobody walks into a wall and the camera never ends up inside one. Writes ../room.js (standing) and grid.bin (camera).
Feet, like the rest: u across, v back, h up. One bit for each quarter foot."""
import sys,json,base64,math,numpy as np
from scipy import ndimage as nd
F=.3048;Z=np.load(sys.argv[1]);J=json.load(open(sys.argv[1]+'.json'));Q=.25
O=np.array([-1.,-3.,-.5]);N=np.array([132,226,82]) # first corner, and how many cells each way
BODY,LENS=.74,.30   # half a body with its arms, and the space a lens needs. In house feet
def points(T,step=.1):
    """points all over the triangles, never further apart than a step"""
    T=T.astype('f8');out=[]
    L=np.stack([np.linalg.norm(T[:,i]-T[:,(i+1)%3],axis=1) for i in range(3)],1).max(1);n=np.maximum(1,np.ceil(L/step).astype(int))
    for k in np.unique(n):
        t=T[n==k];i,j=np.meshgrid(np.arange(k+1),np.arange(k+1),indexing='ij');q=i+j<=k;a,b=i[q]/k,j[q]/k;W=np.stack([a,b,1-a-b],1)
        for c in range(0,len(t),20000):out.append(np.einsum('wk,tkx->twx',W,t[c:c+20000]).reshape(-1,3))
    return np.concatenate(out)
def swing(p,a,at):
    """a door standing open: turned about its hinge (u,v)"""
    c,s=math.cos(a),math.sin(a);u,v=p[...,0]-at[0],p[...,1]-at[1];return np.stack([at[0]-v*s+u*c,at[1]+v*c+u*s,p[...,2]],-1)
def body():
    P=[Z['in_p']/F,Z['out_p']/F];mv=J['moving']
    for d in('front','side'):P.append(swing(Z['door-%s_p'%d]/F,-1.48 if d=='front' else 1.48,[q/F for q in mv[d]]))
    q=Z['door-patio_p']/F;q=q+np.array([mv['patio'][0]/F,0,0]);P.append(q);return np.concatenate(P)
def near(T):
    lo,hi=T.min(1),T.max(1);return T[((hi>O-1)&(lo<O+N*Q+1)).all(1)]
def ball(r):
    n=int(r/Q)+1;g=np.arange(-n,n+1)*Q;return g,n
def main():
    X=points(near(body()));I=np.floor((X-O)/Q).astype(int);k=((I>=0)&(I<N)).all(1);V=np.zeros(N,bool);V[tuple(I[k].T)]=True;print('cells with something in them',V.sum())
    # --- the camera: everything, and a little room round it
    d=nd.distance_transform_edt(~V,sampling=Q);cam=d<=LENS+.02
    # --- standing: what is between shin and crown, measured from the floor there
    u=O[0]+(np.arange(N[0])+.5)*Q;v=O[1]+(np.arange(N[1])+.5)*Q;U,W=np.meshgrid(u,v,indexing='ij')
    ground=np.where((U>.2)&(U<24.3)&(W<24.2),0.,np.where((U>=24.2)&(W<16.1),.14,np.where(W>51.8,.12,.5)));stair=np.where((U>4.5)&(U<17.8),np.minimum(10.6,.5+(17.5-U)*10.1/13),np.where(U<=4.5,10.6,.5))
    on=(U>8.9)&(U<17.8)&(W>24.3)&(W<28.1);ground=np.where(on,stair,ground)
    H=X[:,2];iu,iv=I[:,0],I[:,1]
    def level(fl,lo,hi):
        ok=k.copy();f=np.full(len(X),9e9);f[k]=fl[iu[k],iv[k]];l=lo+(.5*on[np.clip(I[:,0],0,N[0]-1),np.clip(I[:,1],0,N[1]-1)] if fl is ground else 0);q=ok&(H>f+l)&(H<f+hi);M=np.zeros(N[:2],bool);M[iu[q],iv[q]]=True;return nd.distance_transform_edt(~M,sampling=Q)<=BODY-.12
    maps=[level(ground,.62,5.0),level(stair,1.05,4.9),level(np.full(N[:2],10.6),.55,5.0)]
    enc=lambda m:base64.b64encode(np.packbits(m.ravel(),bitorder='little').tobytes()).decode()
    open('../room.js','w').write('// written by blender/space.py: where a body does not fit, on the ground floor, on the stairs and upstairs. One bit for each quarter foot\nexport default '+json.dumps({'o':O[:2].tolist(),'n':N[:2].tolist(),'q':Q,'m':[enc(m) for m in maps]},separators=(',',':'))+';\n')
    np.packbits(cam.ravel(),bitorder='little').tofile(sys.argv[2]);print('camera grid',cam.size//8,'bytes, filled',round(float(cam.mean()),2));np.savez('/tmp/space.npz',V=V,cam=cam,maps=np.array(maps));return maps
if __name__=='__main__':
    m=main()
    if len(sys.argv)>3:
        for i in(0,2):
            print('--',i)
            for b in range(N[1]-1,-1,-2):print('%5.1f '%(O[1]+(b+.5)*Q)+''.join('#' if m[i][a,b] else '.' for a in range(0,N[0],2)))
