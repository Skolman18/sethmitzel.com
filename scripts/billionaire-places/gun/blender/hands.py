"""Closes the player's hands around a grip. Reads people/hero.bin, bends each finger at its three joints, writes hands.bin: which points move, where to.
Run: python3 hands.py <real folder>"""
import json,struct,sys,heapq,numpy as np
from collections import defaultdict
D=sys.argv[1];a=open(D+'/people/hero.bin','rb').read();n=struct.unpack('<I',a[:4])[0];w=json.loads(a[4:4+n]);o=4+n
v,ni,p,no,u,x,ww,ix=w['L'][0][:8];P=np.frombuffer(a,'<i2',v*3,o+p).reshape(-1,3)/1e4;N=np.frombuffer(a,'i1',v*3,o+no).reshape(-1,3)/127;BI=np.frombuffer(a,'u1',v*4,o+x).reshape(-1,4);BW=np.frombuffer(a,'u1',v*4,o+ww).reshape(-1,4)/255;I=np.frombuffer(a,'<u2',ni,o+ix).reshape(-1,3);J=np.array(w['J'])
key={};weld=np.empty(v,int)
for i,q in enumerate(map(tuple,np.round(P*1e4).astype(int))):weld[i]=key.setdefault(q,i)
nb=defaultdict(set)
for t in weld[I]:
    for k in range(3):nb[t[k]].add(t[k-1]);nb[t[k-1]].add(t[k])
def geo(s,lim):
    d={s:0};h=[(0,s)]
    while h:
        c,i=heapq.heappop(h)
        if c>d[i]:continue
        for j in nb[i]:
            e=c+np.linalg.norm(P[i]-P[j])
            if e<lim and e<d.get(j,9):d[j]=e;heapq.heappush(h,(e,j))
    return d
nrm=lambda q:q/np.linalg.norm(q)
def rot(ax,an):
    ax=nrm(ax);K=np.array([[0,-ax[2],ax[1]],[ax[2],0,-ax[0]],[-ax[1],ax[0],0]]);return np.eye(3)+np.sin(an)*K+(1-np.cos(an))*K@K
ss=lambda e0,e1,q:(lambda t:t*t*(3-2*t))(np.clip((q-e0)/(e1-e0),0,1))
def hand(side):
    s=-1 if side=='R' else 1;hb,fb=(14,15) if side=='R' else (9,10);wr=J[hb];H=np.where((((BI==hb)|(BI==fb))*BW).sum(1)>.5)[0];H=np.array(sorted(set(weld[H])))
    TIP=[(.4655,1.077,.340),(.506,1.041,.351),(.521,1.018,.315),(.540,.987,.293),(.561,.999,.265)];out=[] # thumb, index, middle, ring, little
    for t in TIP:
        i=H[np.argmin(np.linalg.norm(P[H]-np.array(t)*[s,1,1],axis=1))];out.append(geo(i,.16))
    return s,wr,H,out
MCP=[.078,.080,.080,.080,.062];PIP=[.042,.048,.048,.048,.038];DIP=[.018,.022,.024,.024,.019]
def frame(side):
    """the open hand: where the wrist is, up along the row of knuckles, out of the palm, and ahead"""
    s,wr,H,G=hand(side);kn=[]
    for g,m in zip(G,MCP):
        i=np.array(list(g));d=np.array([g[k] for k in i]);kn.append(P[i[abs(d-m)<.004]].mean(0))
    U=nrm(kn[1]-kn[4]);f=(kn[2]+kn[3])/2-wr;f=nrm(f-U*(f@U));n=np.cross(U,f);n*=np.sign(n[0]*-s);return s,wr,H,G,kn,U,n,f
def curl(side,B,thumb):
    """B: per finger (knuckle, middle, tip) in degrees. thumb: (toward the palm, down, tip)"""
    s,wr,H,G,kn,U,n,f=frame(side);Q=P.copy();M=N.copy();own=np.full(v,-1);best=np.full(v,9.);S=np.full(v,9.)
    for k,g in enumerate(G):
        for i,d in g.items():
            if d/MCP[k]<best[i]:best[i]=d/MCP[k];own[i]=k;S[i]=d
    for k in range(5):
        i=np.where(own==k)[0];d=S[i];J3=[]
        for m in(DIP[k],PIP[k],MCP[k]):J3.append(P[i[abs(d-m)<.004]].mean(0))
        if k:
            t=nrm(J3[0]-J3[2]);ax=nrm(U-t*(U@t))
            if (rot(ax,.3)@t-t)@n<0:ax=-ax
            R=[(J3[j],ax,np.radians(B[k-1][2-j])) for j in range(3)]
        else:
            t=nrm(J3[0]-J3[2]);a1=np.cross(t,n);R=[(J3[0],a1,np.radians(thumb[2])),(J3[2],np.cross(t,-U),np.radians(thumb[1])),(J3[2],a1,np.radians(thumb[0]))]
        for j,(c,ax,an) in enumerate(R):
            m=(DIP[k],PIP[k],MCP[k])[j] if k else (DIP[0],MCP[0],MCP[0])[j];wt=1-ss(m-.011,m+.011,d)
            for z in range(len(i)):
                if wt[z]>0:R_=rot(ax,an*wt[z]);Q[i[z]]=c+R_@(Q[i[z]]-c);M[i[z]]=R_@M[i[z]]
    Q=Q[weld];ch=np.where(np.linalg.norm(Q-P,axis=1)>1e-4)[0]
    # smooth the skin a little where it was bent, then take fresh normals there
    A=np.zeros((v,3));t=weld[I];fn=np.cross(Q[t[:,1]]-Q[t[:,0]],Q[t[:,2]]-Q[t[:,0]])
    for j in range(3):np.add.at(A,t[:,j],fn)
    A/=np.linalg.norm(A,axis=1)[:,None]+1e-12;A=A[weld];g0=np.sign((A[ch]*M[weld][ch]).sum(1).mean());return ch,Q,A*g0,(s,wr,H,kn,U,n,f)
def place(fr,gu,gn,at,back=.022,off=.0125):
    """turn that puts the knuckle row along gu and the palm facing gn, and where the wrist goes so the palm touches `at`"""
    s,wr,H,kn,U,n,f=fr;gu=nrm(np.array(gu,float));gn=np.array(gn,float);gn=nrm(gn-gu*(gn@gu));gf=np.cross(gu,gn)*np.sign(np.cross(U,n)@f);R=np.stack([gu,gn,gf],1)@np.stack([U,n,f],1).T;c=(kn[2]+kn[3])/2+n*off-f*back;return R,np.array(at)-R@(c-wr)
POSE={'pistolR':('R',[(12,34,22),(48,62,40),(50,64,42),(56,62,40)],(18,10,8)),'left':('L',[(44,52,36),(46,54,38),(48,56,38),(52,56,36)],(14,10,8))}
sn,cs=np.sin(np.radians(17)),np.cos(np.radians(17));Gp=lambda u,q:(-.004+u*cs+q*sn,-.004+q*cs-u*sn)
FIT={}
z,y=Gp(-.006,-.036);FIT['pistolR']=('pistolR',(0,cs,sn),(.86,0,.50),(-.0165,y,z))
z,y=Gp(.004,-.044);FIT['pistolL']=('left',(.0,cs*.9,sn+.25),(-.80,0,-.45),(.0200,y,z+.010))
FIT['rifleR']=('pistolR',(0,.97,.24),(.86,0,.50),(-.0175,-.036,-.046))
FIT['rifleL']=('left',(-.35,.0,.94),(-.30,1,0),(.006,.001,.232))
if __name__=='__main__':
    C={};out={}
    for k,(sd,B,th) in POSE.items():C[k]=curl(sd,B,th)
    for k,(ps,gu,gn,at) in FIT.items():R,wp=place(C[ps][3],gu,gn,at);out[k]=(R,wp)
    if len(sys.argv)>2:np.save('/tmp/hands.npy',{'C':C,'out':out,'I':I,'BI':BI,'BW':BW,'P':P},allow_pickle=True)
    h={'pose':{},'fit':{}};b=b''
    for k,(ch,Q,A,fr) in C.items():
        rec=[len(ch)]
        for z in(ch.astype('<u2'),np.round(Q[ch]*10000).astype('<i2'),np.round(A[ch]*127).astype('i1')):b+=b'\0'*(-len(b)%4);rec.append(len(b));b+=z.tobytes()
        h['pose'][k]=rec
    import bpy
    from mathutils import Matrix
    for k,(R,wp) in out.items():q=Matrix(R.tolist()).to_quaternion();h['fit'][k]=[round(float(z),5) for z in(q.x,q.y,q.z,q.w,*wp)]
    j=json.dumps(h).encode();j+=b' '*(-len(j)%4);open(D+'/hands.bin','wb').write(len(j).to_bytes(4,'little')+j+b);print(len(b),h['fit'])
