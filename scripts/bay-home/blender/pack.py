"""python3 pack.py house.npz rays out.bin : joins equal corners, has bake light them, writes the file the game reads.
File: length of the header, header (json), then per piece: places (int16, steps of 1.25 mm), normals (int8), light (uint8: sky, lamps), corners (uint16 or uint32)."""
import sys,json,struct,subprocess,numpy as np
Z=np.load(sys.argv[1]);J=json.load(open(sys.argv[1]+'.json'));C=json.load(open('../mats.json'));NM=J['mats'];parts=[k[:-2] for k in Z.files if k.endswith('_p')]
lum=lambda h:float(np.dot([((int(h[i:i+2],16)/255+.055)/1.055)**2.4 for i in(1,3,5)],(.2126,.7152,.0722)))
al=np.array([-1 if n in('glass','pane','tube','glass2') else min(.86,lum(C[n][0])) for n in NM],'f4')
solidp=parts;import os
SEEN=np.load('/tmp/seen.npz') if os.path.exists('/tmp/seen.npz') else None # look_for.py leaves it
if SEEN is not None and any(len(SEEN[p])!=len(Z[p+'_p']) for p in SEEN.files):raise SystemExit('run look_for.py again: the house changed')
P=np.concatenate([Z[p+'_p'] for p in solidp]);A=np.concatenate([al[Z[p+'_m']] for p in solidp])
g=12.;G=np.array([[[-40,-40,-.1],[40,-40,-.1],[40,60,-.1]],[[-40,-40,-.1],[40,60,-.1],[-40,60,-.1]]],'f4');P=np.concatenate([P,G]);A=np.concatenate([A,np.array([.25,.25],'f4')])
L=np.array(J['lamps'],'f4');lit={}
def light(S,rays):
    with open('/tmp/b.in','wb') as f:f.write(struct.pack('3i',len(P),len(S),len(L)));f.write(P.astype('f4').tobytes());f.write(A.tobytes());f.write(S.astype('f4').tobytes());f.write(L.tobytes())
    subprocess.check_call(['/tmp/bake','/tmp/b.in','/tmp/b.out',str(rays)]);return np.fromfile('/tmp/b.out','f4').reshape(-1,3)
# first a rough look at the middle and near the corners of every triangle. What no light reaches is inside a wall and is left out.
# A sheet whose back is lit and front is not was made inside out, and is turned
Q=[];
for p in parts:
    q=Z[p+'_p'];g=np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0]);g/=np.maximum(np.linalg.norm(g,axis=1,keepdims=True),1e-9);c=q.mean(1);g=g*np.where((Z[p+'_n'].mean(1)*g).sum(1,keepdims=True)<0,-1,1)
    Q+=[np.concatenate([c+g*.006,g],1),np.concatenate([c-g*.006,-g],1)]+[np.concatenate([q[:,i]*.72+c*.28+g*.006,g],1) for i in range(3)]
R1=light(np.concatenate(Q),min(8,int(sys.argv[2])));o=0
for p in parts:
    n=len(Z[p+'_p']);a=R1[o:o+5*n].reshape(5,n,3);o+=5*n;s=a[:,:,:2].sum(2)*(a[:,:,2]<.6);front=s[[0,2,3,4]].max(0);turn=(front<1e-3)&(s[1]>.004)&~np.isin(Z[p+'_m'],[NM.index(x) for x in('sage','onyx','navy','shaked') if x in NM]);keep=(front>=1e-3)|turn
    # a big triangle can peek out in just one spot, so the big dark ones are looked at all over
    q=Z[p+'_p'];g=np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0]);ar=np.linalg.norm(g,axis=1)/2;c=np.flatnonzero(~keep&(ar>.008)) if SEEN is None or p not in SEEN.files else []
    if len(c):
        g=g[c]/(ar[c][:,None]*2);g*=np.where((Z[p+'_n'][c].mean(1)*g).sum(1,keepdims=True)<0,-1,1);W_=np.array([(i/8,j/8,1-(i+j)/8) for i in range(9) for j in range(9-i)]);W_=W_*.94+.02
        pt=np.einsum('wk,ckx->cwx',W_,q[c])+g[:,None]*.005;r=light(np.concatenate([pt.reshape(-1,3),np.repeat(g,len(W_),0)],1),4).reshape(len(c),-1,3);l_=r[:,:,:2].sum(2)*(r[:,:,2]<.6);k_=(l_>2e-3).any(1);keep[c[k_]]=True;w_=l_>2e-3
        a[0,c,:2]=np.where(k_[:,None],(r[:,:,:2]*w_[:,:,None]).sum(1)/np.maximum(w_.sum(1),1)[:,None],a[0,c,:2]);s[0]=a[0,:,:2].sum(1);print('  peeking out',int(k_.sum()),'of',len(c))
    # floors, walls and ceilings keep one more row all round, so no sliver is missing along a baseboard
    wide=np.isin(Z[p+'_m'],[NM.index(x) for x in('wall','ceil','carpet','plank','tile','gwall','gceil','conc','navy','walk','stones','lap','sage','onyx','gfloor','pebv') if x in NM]);_,iv=np.unique(np.round(Z[p+'_p'].reshape(-1,3)*1000).astype('i4'),axis=0,return_inverse=True);iv=iv.reshape(-1,3);on=np.zeros(iv.max()+1,bool);on[iv[keep&wide].ravel()]=True;keep=keep|(wide&on[iv].any(1))
    keep|=np.isin(Z[p+'_m'],[NM.index(x) for x in('sage','onyx','navy','shaked') if x in NM]) # a coat of paint stays whole
    if SEEN is not None and p in SEEN.files:keep|=SEEN[p]>0 # whatever the camera can see from inside stays
    q,nn=Z[p+'_p'].copy(),Z[p+'_n'].copy();q[turn]=q[turn][:,::-1];nn[turn]=-nn[turn][:,::-1];mid=a[0,:,:2].copy();w=s[[0,2,3,4]]>1e-3;mid=np.where(turn[:,None],a[1,:,:2],(a[[0,2,3,4]][:,:,:2]*w[:,:,None]).sum(0)/np.maximum(w.sum(0),1)[:,None])
    lit[p]=(q[keep],nn[keep],Z[p+'_m'][keep],mid[keep]);print(p,n,'kept',int(keep.sum()),'turned',int(turn.sum()),flush=True)
def join():
    out=[];S=[]
    for p in parts:
        q,n,m,mid=lit[p];area=np.linalg.norm(np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0]),axis=1);k=area>1e-8;q,n,m,mid=q[k],n[k],m[k],mid[k]
        for k in np.unique(m):
            t=m==k;a=q[t];b=n[t];c=a.mean(1,keepdims=True);d=c-a;l=np.linalg.norm(d,axis=2,keepdims=True);s=a+d/np.maximum(l,1e-6)*np.minimum(.03,l*.35)
            K=np.concatenate([np.round(a*1000).reshape(-1,3),np.round(b*60).reshape(-1,3)],1).astype('i4');u,i,inv=np.unique(K,axis=0,return_index=True,return_inverse=True);inv=inv.ravel()
            # the spot the light is taken at: a little in from the corner, averaged over the faces that meet there
            x=np.zeros((len(u),3));w=np.zeros(len(u));np.add.at(x,inv,s.reshape(-1,3));np.add.at(w,inv,1);x/=w[:,None];N=b.reshape(-1,3)[i];N=N/np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-6)
            out.append([p,NM[k],np.round(u[:,:3]*.8).astype('i2'),np.clip(np.round(N*127),-127,127).astype('i1'),inv.astype('u4'),mid[t]]);S.append(np.concatenate([x+N*.009,N],1).astype('f4'))
    return out,np.concatenate(S)
out,S=join();print(len(S),'corners to light',flush=True);O=light(S,sys.argv[2]);o=0;bad=O[:,2]>.3;bad|=O[:,:2].sum(1)<1e-4;O=O[:,:2].copy();print('inside something',int(bad.sum()))
SM={'wall','ceil','gwall','gceil','carpet','plank','conc','navy','under','walk','tile','sage','onyx','gfloor','pebv'}
for p,n,v,N,ix,mid in out:
    c=len(v);l=O[o:o+c];b=bad[o:o+c];t=ix.reshape(-1,3);e=np.concatenate([t[:,[0,1]],t[:,[1,2]],t[:,[2,0]]]);e=np.concatenate([e,e[:,::-1]])
    # a corner that sits inside another piece takes its light from the corners beside it, or else from the middle of its triangles
    for _ in range(4):
        g=~b[e[:,1]];x=np.zeros((c,2));w=np.zeros(c);np.add.at(x,e[g,0],l[e[g,1]]);np.add.at(w,e[g,0],1);f=b&(w>0);l[f]=x[f]/w[f][:,None];b=b&~f
        if not b.any():break
    if b.any():x=np.zeros((c,2));w=np.zeros(c);np.add.at(x,t.ravel(),np.repeat(mid,3,0));np.add.at(w,t.ravel(),1);l[b]=x[b]/np.maximum(w[b],1)[:,None]
    if n in SM or n in('curt','check','blind','white2','navyc','floral','tan','sheet','taupe','cream2','leather','plaid','shell','china'):
        for _ in range(2):x=l*2.;w=np.full(c,2.);np.add.at(x,e[:,0],l[e[:,1]]);np.add.at(w,e[:,0],1);l[:]=x/w[:,None]
    o+=c
if SEEN is not None:
    # pale things that show but came out black: a corner of theirs is buried in something
    o=0;D=[]
    for p,n,v,N,ix,mid in out:
        l=O[o:o+len(v)].sum(1);o+=len(v);t=ix.reshape(-1,3);k=(l[t].max(1)<.004)&(mid.sum(1)>.01);a=v[t][k].astype('f8')/.8/1000
        if k.any() and lum(C[n][0])>.15:
            ar=np.linalg.norm(np.cross(a[:,1]-a[:,0],a[:,2]-a[:,0]),axis=1)/2
            for i in np.argsort(-ar)[:3]:D.append((round(float(ar[i]),3),p,n,(a[i].mean(0)/.3048).round(1).tolist()))
    print('black but should not be',sorted(D,key=lambda q:-q[0])[:12])
print('light',O.mean(0),O.max(0),np.percentile(O,[50,90,99],axis=0));MAX=(1.,6.)
H={'step':.00125,'max':MAX,'mats':{n:C[n] for n in NM},'moving':J['moving'],'lamps':J['lamps'],'g':[]};B=[];at=0;o=0
def put(a):
    global at
    b=a.tobytes();b+=b'\0'*(-len(b)%4);B.append(b);r=at;at+=len(b);return r
import collections;cnt=collections.Counter()
for p,n,v,N,ix,_ in out:
    l=O[o:o+len(v)];o+=len(v);q=np.clip(np.round(np.sqrt(np.clip(l/np.array(MAX),0,1))*255),0,255).astype('u1');N4=np.concatenate([N,np.zeros((len(N),1),'i1')],1)
    # corners in the order they are used, so the file squeezes well
    f=ix.reshape(-1,3);first=np.full(len(v),1<<30);np.minimum.at(first,f.ravel(),np.arange(f.size));od=np.argsort(first);re=np.empty(len(v),'u4');re[od]=np.arange(len(v));ix=re[ix]
    big=len(v)>65535;v4=np.concatenate([v,np.zeros((len(v),1),'i2')],1)
    H['g'].append([p,n,len(v),len(ix),put(v4[od]),put(N4[od]),put(q[od]),put(ix.astype('u4' if big else 'u2')),int(big)]);cnt[p+':'+n]+=len(ix)//3
H['room']=[put(np.fromfile(sys.argv[4],'u1')),132,226,82] # where the camera fits, from space.py
h=json.dumps(H,separators=(',',':')).encode();h+=b' '*(-len(h)%4);open(sys.argv[3],'wb').write(struct.pack('I',len(h))+h+b''.join(B));open('../plan.js','w').write('// written by blender/pack.py: what is solid in the house, and the fence, in metres\nexport default '+json.dumps({'solid':J['solid'],'fence':J['fence']},separators=(',',':'))+';\n');print(sum(cnt.values()),'triangles',cnt.most_common(22))
