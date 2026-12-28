# The people of the bay: MakeHuman bodies, skins, hair and clothes (all CC0) on a 21 bone skeleton.
# Motion comes from clips.py. Needs numpy, opencv and bpy (for the lighter copies).
#   python people.py <mpfb2 data folder> <makehuman-data package folder> <out folder>
import sys,json,gzip,os,random,numpy as np,cv2
MP,MH,OUT=sys.argv[1:4]
def obj(p):
    V=[];U=[];F=[];g=''
    for l in open(p):
        a=l.split()
        if not a:continue
        if a[0]=='v':V.append([float(x) for x in a[1:4]])
        elif a[0]=='vt':U.append([float(x) for x in a[1:3]])
        elif a[0]=='g':g=a[1]
        elif a[0]=='f'and g=='body':F.append([[int(q)-1 for q in x.split('/')[:2]] for x in a[1:]])
    return np.array(V),np.array(U),F
V0,U0,F0=obj(MP+'/3dobjs/base.obj')
TG=MP+'/targets/'
def tgt(V,path,w):
    if abs(w)<1e-3:return
    p=TG+path+'.target.gz'
    if not os.path.exists(p):print('missing',path);return
    for l in gzip.open(p,'rt'):
        a=l.split()
        if len(a)==4 and a[0][0]!='#':V[int(a[0])]+=w*np.array([float(a[1]),float(a[2]),float(a[3])])
def split(v,lo,hi):return[(lo,1-v),(hi,v)]
def body(g,age,mus,wt,ht,race,face):
    """g 1 man 0 woman; age 0 young 1 old; muscle, weight, height -1..1; race weights; face extra shapes"""
    V=V0.copy();G=[('female',1-g),('male',g)];A=[('young',1-age),('old',age)]
    ms=[('averagemuscle',1-abs(mus)),('maxmuscle'if mus>0 else'minmuscle',abs(mus))];ws=[('averageweight',1-abs(wt)),('maxweight'if wt>0 else'minweight',abs(wt))]
    for gn,gw in G:
        for an,aw in A:
            for r,rw in race.items():tgt(V,f'macrodetails/{r}-{gn}-{an}',gw*aw*rw)
            for mn,mw in ms:
                for wn,ww in ws:
                    k=gw*aw*mw*ww
                    tgt(V,f'macrodetails/universal-{gn}-{an}-{mn}-{wn}',k)
                    if ht:tgt(V,f'macrodetails/height/{gn}-{an}-{mn}-{wn}-{"max"if ht>0 else"min"}height',k*abs(ht))
                    tgt(V,f'macrodetails/proportions/{gn}-{an}-{mn}-{wn}-idealproportions',k*.55)
    for f,w in face.items():tgt(V,f,w)
    # an easy, friendly look instead of a blank stare
    for f,w in(('mouth-corner-puller',.42),('mouth-elevation',.12),('eyebrows-left-up',.12),('eyebrows-right-up',.12)):tgt(V,'expression/units/caucasian/'+f,w)
    return V
RIG=json.load(open(MP+'/rigs/standard/rig.cmu_mb.json'));WT=json.load(open(MP+'/rigs/standard/weights.cmu_mb.json'))['weights'];VG=json.load(open(MP+'/mesh_metadata/basemesh_vertex_groups.json'))
# 21 bones: name, parent, joint cube, the source bones folded into it
B=[('Hips',-1,'joint-pelvis',['Hips','LHipJoint','RHipJoint']),('LowerBack',0,'joint-spine-4',['LowerBack']),('Spine',1,'joint-spine-2',['Spine']),('Spine1',2,'joint-spine-1',['Spine1']),('Neck1',3,'joint-neck',['Neck','Neck1']),('Head',4,'joint-head',['Head'])]
for s,S in(('l','Left'),('r','Right')):
    n=len(B);B+=[(S+'Shoulder',3,f'joint-{s}-clavicle',[S+'Shoulder']),(S+'Arm',n,f'joint-{s}-shoulder',[S+'Arm']),(S+'ForeArm',n+1,f'joint-{s}-elbow',[S+'ForeArm']),(S+'Hand',n+2,f'joint-{s}-hand',[S+'Hand',S[0]+'Thumb']),(S+'FingerBase',n+3,f'joint-{s}-finger-3-1',[S+'FingerBase',S+'HandFinger1'])]
for s,S in(('l','Left'),('r','Right')):
    n=len(B);B+=[(S+'UpLeg',0,f'joint-{s}-upper-leg',[S+'UpLeg']),(S+'Leg',n,f'joint-{s}-knee',[S+'Leg']),(S+'Foot',n+1,f'joint-{s}-ankle',[S+'Foot','' ]),]
for s,S in(('l','Left'),('r','Right')):
    B.append((S+'ToeBase',[b[0]for b in B].index(S+'Foot'),f'joint-{s}-toe-3-1',[S+'ToeBase']))
NB=len(B);W0=np.zeros((len(V0),NB),np.float32)
for i,b in enumerate(B):
    for k in b[3]:
        for v,w in WT.get(k,[]):W0[v,i]+=w
W0/=np.maximum(W0.sum(1,keepdims=True),1e-6)
# spread the pull of the arm over the shoulder, so it rounds off instead of standing up when the arm hangs
def soften(times=26,reach=1.35):
    global W0;from collections import defaultdict
    a=[];b=[]
    for l in open(MP+'/3dobjs/base.obj'):
        if l[:2]=='f ':
            v=[int(q.split('/')[0])-1 for q in l.split()[1:]]
            for i in range(len(v)):a+=[v[i],v[i-1]];b+=[v[i-1],v[i]]
    a=np.array(a);b=np.array(b);N=np.bincount(a,minlength=len(V0))[:,None]
    m=np.zeros(len(V0))
    for s in('l','r'):
        c=V0[VG[f'joint-{s}-shoulder'][0][0]:VG[f'joint-{s}-shoulder'][0][1]+1].mean(0);m=np.maximum(m,np.clip((reach-np.linalg.norm(V0-c,axis=1))/.6,0,1))
    m=m[:,None]
    for _ in range(times):
        S=np.zeros_like(W0);np.add.at(S,a,W0[b]);W0=W0*(1-m)+m*S/np.maximum(N,1)
soften()
def joints(V):return np.array([V[VG[b[2]][0][0]:VG[b[2]][0][1]+1].mean(0) for b in B])
# a clothing piece: every point hangs on a triangle of the body
def piece(path,V):
    d=json.load(open(MH+'/proxies/'+path+'.json'));r=np.array(d['ref_vIdxs']);w=np.array(d['weights']);o=np.array(d['offsets'])
    P=(V[r]*w[...,None]).sum(1)+o;S=(W0[r]*w[...,None]).sum(1);S=np.maximum(S,0);S/=S.sum(1,keepdims=True)
    uv=np.array(d['uvs'][0]).reshape(-1,2);f=d['faces'];i=0;F=[]
    while i<len(f): # three.js model format 3
        t=f[i];i+=1;n=4 if t&1 else 3;v=f[i:i+n];i+=n
        if t&2:i+=1
        if t&4:i+=1
        q=None
        if t&8:q=f[i:i+n];i+=n
        if t&16:i+=1
        if t&32:i+=n
        if t&64:i+=1
        if t&128:i+=n
        F.append([[a,b]for a,b in zip(v,q)])
    D=d['metadata'].get('deleteVerts')or[];return P,uv,F,S,np.array([bool(x) for x in D]) if len(D)==len(V0) else None
class Mesh:
    def __init__(s):s.P=[];s.UV=[];s.T=[];s.W=[];s.B=[];s.key={}
    def add(s,P,uv,F,W,rect,bl=None,keep=None):
        """rect: x,y,w,h of its place in the picture"""
        K={}
        for f in F:
            if keep is not None and not all(keep[a[0]]for a in f):continue
            q=[]
            for a,b in f:
                if(a,b)not in K:
                    K[a,b]=len(s.P);s.P.append(P[a]);u=uv[b];u=np.clip(u,.002,.998);s.UV.append([rect[0]+u[0]*rect[2],rect[1]+(1-u[1])*rect[3]]);s.W.append(W[a]);s.B.append(bl[a]if bl is not None else(0,0,0))
                q.append(K[a,b])
            for i in range(1,len(q)-1):s.T.append([q[0],q[i],q[i+1]])
# cut trouser legs off at a height, straight across, and let the hem stand off the leg a little
def shorts(P,uv,F,W,y,knee):
    P=[*map(np.array,P)];uv=[*map(np.array,uv)];W=[*map(np.array,W)];E={};EU={};O=[]
    for f in F:
        ys=[P[a][1]-y for a,_ in f];
        if max(ys)<=0 or abs(np.mean([P[a][0]for a,_ in f]))>3.2 and 0:continue
        if min(ys)>=0:O.append(f);continue
        n=[]
        for i in range(len(f)):
            a,b=f[i],f[(i+1)%len(f)];ya,yb=ys[i],ys[(i+1)%len(f)]
            if ya>=0:n.append(a)
            if ya*yb<0:
                k=(min(a[0],b[0]),max(a[0],b[0]));t=ya/(ya-yb)
                if k not in E:
                    q,r=(a,b)if a[0]==k[0]else(b,a);h=(P[q[0]][1]-y)/(P[q[0]][1]-P[r[0]][1]);E[k]=len(P);P.append(P[q[0]]*(1-h)+P[r[0]]*h);W.append(W[q[0]]*(1-h)+W[r[0]]*h)
                uv.append(uv[a[1]]*(1-t)+uv[b[1]]*t);n.append([E[k],len(uv)-1])
        if len(n)>2:O.append(n)
    P=np.array(P)
    for s in(1,-1): # loosen
        m=(P[:,0]*s>0)&(P[:,1]<y+3.2)&(np.abs(P[:,0])<3);c=np.array([P[m][:,0].mean(),P[m][:,2].mean()])
        k=1+.13*np.clip((y+3.2-P[m][:,1])/3.2,0,1);P[m,0]=c[0]+(P[m][:,0]-c[0])*k;P[m,2]=c[1]+(P[m][:,2]-c[1])*k
    return P,np.array(uv),O,np.array(W)
def img(p):return cv2.imread(MH+'/proxies/'+p,cv2.IMREAD_UNCHANGED)
def fit(i,s):return i if i.shape[0]==s else cv2.resize(i,(s,s),interpolation=cv2.INTER_AREA)
def rgba(i):return i if i.shape[2]==4 else np.dstack([i,np.full(i.shape[:2],255,np.uint8)])
def tone(i,c,k=1.,ref=None):
    """repaint to a color but keep light and dark; c is r,g,b 0..1 (screen values)"""
    a=i[...,3:]if i.shape[2]==4 else None;l=i[...,:3].astype(np.float32).mean(2);m=(a[...,0]>60)if a is not None else l>0
    l=l/max(1,(ref or np.median(l[m])));l=1+(l-1)*k;o=np.clip(l[...,None]*np.array(c[::-1])*255,0,255).astype(np.uint8);return np.dstack([o,a])if a is not None else o
def bleed(i):
    """push color out under the see-through edge, so no dark rim shows"""
    a=(i[...,3]<30).astype(np.uint8);c=i[...,:3].copy();e=c.copy();m=1-a
    for _ in range(5):
        k=np.ones((5,5),np.float32);w=cv2.filter2D(m.astype(np.float32),-1,k);q=cv2.filter2D(e.astype(np.float32)*m[...,None],-1,k)/np.maximum(w,1e-3)[...,None];n=(m==0)&(w>0);e[n]=q[n];m=(m|(w>0)).astype(np.uint8)
    return np.dstack([e,i[...,3]])
def suit(name,shirt,pants,g):
    """returns color (shirt left near white so every person can get their own) and normal"""
    d=img(f'clothes/{name}/textures/{name}_diffuse.png')[...,:3].copy();ao=img(f'clothes/{name}/textures/{name}_ao.png');ao=(ao[...,:3].mean(2)if ao.ndim==3 else ao)/255.;n=img(f'clothes/{name}/textures/{name}_normal.png')[...,:3]
    h=cv2.cvtColor(d,cv2.COLOR_BGR2HSV)
    P=np.zeros(d.shape[:2],bool)
    if name.startswith('male'):P[215:]=True
    elif name.endswith('01'):P[215:]=True;P[285:,372:]=False
    else:P[205:]=True;P[285:,372:]=False;P[205:240,410:440]=False
    S=~P;l=d.astype(np.float32).mean(2)
    # prints, seams and badges come off the shirt: only the weave stays
    s=np.full(l.shape,1.);yy,xx=np.mgrid[0:512,0:512];rng=np.random.default_rng(3);w=rng.normal(0,1,(512,512)).astype(np.float32);w=cv2.GaussianBlur(w,(0,0),.7)*1.2+cv2.GaussianBlur(w,(0,0),5)*4
    # folds: long soft ridges that hang down the shirt, stronger toward the waist and sides
    def folds(seed,sx,sy):
        r=np.random.default_rng(seed);a=np.zeros((512,512),np.float32)
        for k,(x,y,g)in enumerate(((sx,sy,1.),(sx*.55,sy*.6,.55),(sx*1.7,sy*.8,.9))):
            z=cv2.GaussianBlur(r.normal(0,1,(512,512)).astype(np.float32),(0,0),sigmaX=x,sigmaY=y);z/=z.std();a+=g*(1-np.abs(z)*1.1)
        return a
    up=not name.startswith('female');H=folds(7,5,26)if up else folds(7,26,5);ang=folds(9,13,9)
    H=H*.7+ang*.45;H=cv2.GaussianBlur(H,(0,0),1.4);t=(yy/190. if up else xx/210.) if up else 1-((xx%256)/256.);t=np.clip(t,0,1);H*=.35+.9*t
    gx=cv2.Sobel(H,cv2.CV_32F,1,0,ksize=5)/18;gy=cv2.Sobel(H,cv2.CV_32F,0,1,ksize=5)/18;nn=np.dstack([np.ones_like(gx),gy*.30,-gx*.30]);nn/=np.linalg.norm(nn,axis=2,keepdims=True);n=n.copy();n[S]=np.clip((nn[S]*.5+.5)*255,0,255).astype(np.uint8)
    H-=H.mean();s=.90+w*.012+np.clip(H,-2,1.2)*.016
    o=np.zeros_like(d,np.float32);o[S]=(s[S]*225)[:,None]
    q=l/np.median(l[P&(l>20)&(l<205)]);dn=1+(q-1)*pants[3]
    o[P]=(dn[...,None]*np.array(pants[:3][::-1])*255)[P]
    o*=(.45+.55*np.clip(ao,0,1))[...,None];return np.clip(o,0,255).astype(np.uint8),n,np.where(S,170,255).astype(np.uint8)
SK={'yl':'young_caucasian_male/textures/young_lightskinned_male_diffuse','yl2':'young_caucasian_male/textures/young_lightskinned_male_diffuse2','ml':'middleage_caucasian_male/textures/middleage_lightskinned_male_diffuse','ol':'old_caucasian_male/textures/old_lightskinned_male_diffuse','ya':'young_asian_male/textures/young_lightskinned_male_diffuse3','fl':'young_caucasian_female/textures/young_lightskinned_female_diffuse','fl2':'young_caucasian_female/textures/young_lightskinned_female_diffuse2'}
def skin(k,tan,hair):
    i=cv2.imread(f'{MH}/skins/{SK[k]}.png')[...,:3].astype(np.float32);i*=np.array(tan[::-1])
    # the cap under the hair takes the hair's color
    return np.clip(i,0,255).astype(np.uint8)
# picture layout, 1024 square: skin, clothes / hair, then shoes, eyes, brows, lashes
R=dict(skin=(0,0,.5,.5),suit=(.5,0,.5,.5),hair=(0,.5,.5,.5),shoe=(.5,.5,.25,.25),eye=(.75,.5,.25,.25),brow=(.5,.75,.25,.25),lash=(.75,.75,.25,.25))
from people_cast import CAST
import bpy
def lighter(P,N,UV,T,W,ratio):
    me=bpy.data.meshes.new('m');me.from_pydata(P.tolist(),[],T.tolist());u=me.uv_layers.new();li=np.zeros(len(me.loops),np.int32);me.loops.foreach_get('vertex_index',li);u.data.foreach_set('uv',UV[li].astype(np.float32).ravel())
    o=bpy.data.objects.new('m',me);bpy.context.scene.collection.objects.link(o)
    for b in range(W.shape[1]):
        g=o.vertex_groups.new(name=str(b))
        for v in np.nonzero(W[:,b]>.004)[0]:g.add([int(v)],float(W[v,b]),'REPLACE')
    # weld, so seams do not open when it gets simpler
    import bmesh;bm=bmesh.new();bm.from_mesh(me);bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-5);bm.to_mesh(me);bm.free()
    m=o.modifiers.new('d','DECIMATE');m.ratio=ratio;m.use_collapse_triangulate=True;d=bpy.context.evaluated_depsgraph_get();e=bpy.data.meshes.new_from_object(o.evaluated_get(d),preserve_all_data_layers=True,depsgraph=d);e.calc_loop_triangles()
    uv=e.uv_layers[0].data;K={};PP=[];UU=[];WW=[];TT=[];NN=[]
    for t in e.loop_triangles:
        q=[]
        for l in t.loops:
            v=e.loops[l].vertex_index;x=tuple(round(a,4)for a in uv[l].uv);k=(v,x)
            if k not in K:
                K[k]=len(PP);PP.append(list(e.vertices[v].co));NN.append(list(e.vertices[v].normal));UU.append(x);w=np.zeros(W.shape[1])
                for g in e.vertices[v].groups:w[g.group]=g.weight
                WW.append(w)
            q.append(K[k])
        TT.append(q)
    bpy.data.objects.remove(o);return np.array(PP),np.array(NN),np.array(UU),np.array(TT),np.array(WW)
def normals(P,T,weld=True):
    k=np.round(P*2000).astype(np.int64);_,ix=np.unique(k,axis=0,return_inverse=True);ix=ix.ravel();n=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]);A=np.zeros((ix.max()+1,3))
    for c in range(3):np.add.at(A,ix[T[:,c]],n)
    A/=np.maximum(np.linalg.norm(A,axis=1,keepdims=True),1e-12);return A[ix]
hd=dict(bones=[[b[0],b[1]]for b in B],who=[]);blob=b''
def put(a):
    global blob;blob+=b'\0'*(-len(blob)%4);o=len(blob);blob+=a.tobytes();return o
def store(P,N,UV,T,W,Bl):
    ix=np.argsort(-W,axis=1)[:,:4];w=np.take_along_axis(W,ix,1);w/=np.maximum(w.sum(1,keepdims=True),1e-9);w=np.round(w*255).astype(int);w[:,0]+=255-w.sum(1);assert len(P)<65536
    r=[len(P),T.size,put(np.round(P*10000).astype('<i2')),put(np.round(N*127).astype(np.int8)),put(np.round(UV*65535).astype('<u2')),put(ix.astype(np.uint8)),put(w.astype(np.uint8)),put(T.astype('<u2'))]
    if Bl is not None:r.append(put(np.clip(np.round(Bl*8000),-127,127).astype(np.int8)))
    return r
os.makedirs(OUT,exist_ok=True)
for c in CAST:
    V=body(c['g'],c['age'],c['mus'],c['wt'],c['ht'],c['race'],c['face']);bl=V.copy()
    for s in('left','right'):tgt(bl,f'expression/units/caucasian/eye-{s}-closure',1.)
    bl-=V
    # hands: fingers curl the way they do at rest, or around a cup
    for s,S in(('l','Left'),('r','Right')):
        q=lambda n:V[VG[n][0][0]:VG[n][0][1]+1].mean(0)
        k=np.zeros(len(V))
        for v,w in WT[S+'HandFinger1']:k[v]=w
        ax=q(f'joint-{s}-finger-2-1')-q(f'joint-{s}-finger-5-1');ax/=np.linalg.norm(ax);tip=q(f'joint-{s}-finger-3-4');g=1. if s=='r'and c.get('cup')else .42
        for a,part in((q(f'joint-{s}-finger-3-1'),0),(q(f'joint-{s}-finger-3-2'),1),(q(f'joint-{s}-finger-3-3'),1)):
            d=(tip-q(f'joint-{s}-hand'));d/=np.linalg.norm(d);t=(V-a)@d;m=k*(np.clip(t/.12+.5,0,1)if part else 1);n=np.cross(ax,d);sg=1 if n[1]<0 else-1;an=np.radians(58*g)*sg*m
            r=V-a;c0=np.cos(an)[:,None];s0=np.sin(an)[:,None];V=a+r*c0+np.cross(ax,r)*s0+ax*(r@ax)[:,None]*(1-c0);tip=q(f'joint-{s}-finger-3-4')
    M=Mesh();J=joints(V);hide=np.zeros(len(V),bool);st='male_casualsuit06'if c['g']else c.get('suit','female_casualsuit02')
    P,uv,F,W,D=piece(f'clothes/{st}/{st}',V);knee=J[[b[0]for b in B].index('LeftLeg')][1]
    if c['short']and c['g']:
        y=knee+.75;P,uv,F,W=shorts(P,uv,F,W,y,knee);D=D&~((V[:,1]<y+.45)&(np.abs(V[:,0])<3.4)&(V[:,1]<J[0][1]))
    hide|=D;sh=[(P,uv,F,W)];P2,u2,F2,W2,D2=piece('clothes/%s/%s'%(c['shoe'],c['shoe']),V);hide|=D2
    M.add(V,U0,F0,W0,R['skin'],bl,~hide);M.add(P,uv,F,W,R['suit']);M.add(P2,u2,F2,W2,R['shoe'])
    q=piece('hair/%s/%s'%(c['hair'],c['hair']),V);M.add(q[0],q[1],q[2],q[3],R['hair']);q=piece('eyes/Low-Poly/Low-Poly',V);M.add(*q[:4],R['eye']);q=piece('eyebrows/%s/%s'%(c['brow'],c['brow']),V);M.add(*q[:4],R['brow']);q=piece('eyelashes/eyelashes02/eyelashes02',V);M.add(*q[:4],R['lash'],bl[0:1].repeat(len(q[0]),0)*0)
    if c.get('cup'): # a paper cup in the right hand
        i=[b[0]for b in B].index('RightHand');a=V[VG['joint-r-hand-3'][0][0]:VG['joint-r-hand-3'][0][1]+1].mean(0);w=J[i];d=(a-w)/np.linalg.norm(a-w);o=a+d*.35+np.array([0,0,1.])*0;pn=np.cross(d,V[VG['joint-r-finger-2-1'][0][0]]-V[VG['joint-r-finger-5-1'][0][0]]);pn/=np.linalg.norm(pn);pn*=np.sign(pn[1])*-1;ax=np.cross(pn,d);ax/=np.linalg.norm(ax);o=o+pn*.42;CP=[];CU=[];CF=[];n=16
        ax*=np.sign(ax[2]+1e-6)
        for h,r,u in((-.55,.30,.02),(.55,.40,.02),(.55,.42,.06),(.62,.42,.06),(.64,.36,.06),(.60,.0,.06),(-.55,0,.02)):
            for k in range(n):t=k/n*2*np.pi;CP.append(o+ax*h+(d*np.cos(t)+pn*np.sin(t))*r);CU.append([u,.02])
        for q in range(5):
            for k in range(n):CF.append([[q*n+k,q*n+k],[q*n+(k+1)%n,q*n+(k+1)%n],[(q+1)*n+(k+1)%n,(q+1)*n+(k+1)%n],[(q+1)*n+k,(q+1)*n+k]])
        CW=np.zeros((len(CP),NB));CW[:,i]=1;M.add(np.array(CP),np.array(CU),CF,CW,R['brow'])
    P=np.array(M.P)/10;UV=np.array(M.UV);T=np.array(M.T);W=np.array(M.W);Bl=np.array(M.B)/10;y0=P[:,1].min();P[:,1]-=y0;J=J/10;J[:,1]-=y0;k=c['h']/P[:,1].max();P*=k;J*=k;Bl*=k;N=normals(P,T)
    # the picture
    A=np.zeros((1024,1024,4),np.uint8);A[:512,:512]=rgba(skin(c['skin'],c['tan'],c['hcol']));sc,sn,sm=suit(st,None,c['pants'],c['g']);A[:512,512:]=np.dstack([sc,sm])
    h=fit(rgba(img('hair/%s/textures/%s_diffuse.png'%(c['hair'],c['hair']))),512);A[512:,:512]=bleed(tone(h,c['hcol'],c.get('hk',1.)))
    f=[x for x in os.listdir(f"{MH}/proxies/clothes/{c['shoe']}/textures")if'diff'in x][0];s=fit(img(f"clothes/{c['shoe']}/textures/{f}"),256)[...,:3];A[512:768,512:768]=rgba(s if not c.get('scol')else tone(s,c['scol'],.8,ref=70))
    A[512:768,768:]=rgba(fit(img(f"eyes/HighPolyEyes/textures/{c['eye']}_eye.png"),256));A[512:768,768:,3]=255
    b=fit(rgba(img(f"eyebrows/{c['brow']}/textures/{c['brow']}.png")),256);b[...,:3]=np.array(c['hcol'][::-1])*255*.7;A[768:,512:768]=b;A[1000:1024,512:522]=(232,236,238,255);A[1000:1024,522:540]=(40,42,46,255);l=fit(rgba(img('eyelashes/eyelashes02/textures/eyelashes02.png')),256);l[...,:3]=18;A[768:,768:]=l
    cv2.imwrite(f"{OUT}/{c['n']}.webp",A,[cv2.IMWRITE_WEBP_QUALITY,84]);nn=fit(sn,512);cv2.imwrite(f"{OUT}/{c['n']}_n.webp",nn,[cv2.IMWRITE_WEBP_QUALITY,80])
    L=[store(P,N,UV,T,W,Bl)]
    for ratio in(.24,.07):
        a=lighter(P,N,UV,T,W,ratio);L.append(store(a[0],a[1],a[2],a[3],a[4],None))
    hd['who'].append(dict(n=c['n'],h=round(float(P[:,1].max()),3),J=np.round(J,4).tolist(),L=L));print(c['n'],'h',P[:,1].max().round(3),[(l[0],l[1]//3)for l in L],flush=True)
json.dump(hd,open(OUT+'/head.json','w'));open(OUT+'/body.bin','wb').write(blob);print(len(blob))
