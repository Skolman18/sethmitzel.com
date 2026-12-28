from base import *
import pickle,bpy,bmesh,time
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes
F=pickle.load(open('fit.pkl','rb'));V=F['V'];J=joints(V);NI=[b[0] for b in B];jn=lambda n:J[NI.index(n)]
n=normals(V,BT);ub=np.unique(BT);hem=jn('LeftUpLeg')[1]-.55;ny=jn('Neck1')[1]
h=.105;lo=np.array([-6.2,hem-.5,-2.2]);hi=np.array([6.2,8.6,3.4]);G=np.stack(np.meshgrid(*[np.arange(lo[i],hi[i],h) for i in range(3)],indexing='ij'),-1);sh=G.shape[:3];X=G.reshape(-1,3)
kd=cKDTree(V[ub]);d,i=kd.query(X,workers=2);i=ub[i];sg=np.einsum('ij,ij->i',X-V[i],n[i]);body_=np.where(sg>0,d,-d)
hand=np.zeros(len(X),bool)
smin=lambda a,b,k:-np.logaddexp(-a/k,-b/k)*k
# torso: rounded boxes stacked up; half width, half depth, middle in depth
tab=np.array([[hem-1,1.90,1.44,.18],[hem,1.92,1.46,.20],[3.2,1.98,1.50,.26],[4.6,2.04,1.56,.28],[5.9,2.10,1.56,.28],[6.6,1.95,1.38,.18],[7.1,1.5,1.05,.05],[7.6,1.05,.9,.0],[8.8,.9,.8,.05]])
a,b,z0=[np.interp(X[:,1],tab[:,0],tab[:,k]) for k in(1,2,3)];p=2.5;q=((np.abs(X[:,0])/a)**p+(np.abs(X[:,2]-z0)/b)**p)**(1/p);tor=(q-1)*np.minimum(a,b);tor=np.maximum(tor,X[:,1]-7.95)
f=smin(tor,body_-.13,.12)
arms=[]
for S_ in('Left','Right'):
    P=[jn(S_+'Arm')+np.array([0,-.10,0]),jn(S_+'ForeArm'),jn(S_+'Hand')];R_=[.94,.74,.55];o=np.full(len(X),9.)
    for k in(0,1):
        u=P[k+1]-P[k];L_=np.linalg.norm(u);t=np.clip((X-P[k])@u/L_**2,0,1 if k==0 else 1.4);r=R_[k]*(1-t)+R_[k+1]*t;o=smin(o,np.linalg.norm(X-P[k]-t[:,None]*u,axis=1)-r,.1)
    f=smin(f,o,.16);u=P[2]-P[1];u/=np.linalg.norm(u);arms.append((P[2]+u*.48,u))
v,t,_,_=marching_cubes(f.reshape(sh),0,spacing=(h,h,h));v+=lo;print('even mesh',len(v))
sc=bpy.context.scene
for o in list(sc.objects):bpy.data.objects.remove(o)
me=bpy.data.meshes.new('g');me.from_pydata(v.tolist(),[],t[:,::-1].tolist());ob=bpy.data.objects.new('g',me);sc.collection.objects.link(ob);bm=bmesh.new();bm.from_mesh(me)
def cut(co,no):bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=co,plane_no=no,clear_outer=True)
cut((0,hem,0),(0,-1,0));cut((0,ny-.12,.2),(0,.93,.36))
for P,u in arms:cut(tuple(P+u*.02),tuple(u))
bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=.03)
# only the garment itself
seen=set();parts=[]
for w in bm.verts:
    if w in seen:continue
    st=[w];seen.add(w);c=[]
    while st:
        x=st.pop();c.append(x)
        for e in x.link_edges:
            y=e.other_vert(x)
            if y not in seen:seen.add(y);st.append(y)
    parts.append(c)
parts.sort(key=len);bmesh.ops.delete(bm,geom=[x for c in parts[:-1] for x in c],context='VERTS');bmesh.ops.holes_fill(bm,edges=[e for e in bm.edges if e.is_boundary],sides=26);bmesh.ops.triangulate(bm,faces=bm.faces);bmesh.ops.smooth_vert(bm,verts=[x for x in bm.verts if not x.is_boundary],factor=.5,use_axis_x=True,use_axis_y=True,use_axis_z=True);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(me);bm.free();print('cloth points',len(me.vertices))
bd=bpy.data.meshes.new('b');mb=-np.ones(len(V),int);mb[ub]=np.arange(len(ub));bd.from_pydata(V[ub].tolist(),[],[[int(mb[a]) for a,_ in f] for f in F0]);bo=bpy.data.objects.new('b',bd);sc.collection.objects.link(bo);bo.modifiers.new('c','COLLISION');bo.collision.thickness_outer=.03;bo.collision.cloth_friction=20
X=np.array([v.co[:] for v in me.vertices]);pin=np.zeros(len(X));Y=X.copy()
q=X[:,1]<hem+.10;pin[q]=1;Y[q,1]+=.62;Y[q,0]*=.93;Y[q,2]=.22+(Y[q,2]-.22)*.93
q=(X@np.array([0,.93,.36]))>np.array([0,ny-.12,.2])@np.array([0,.93,.36])-.12;pin[q]=1
for P,u in arms:
    r=X-P;s=r@u;q=(s>-.12)&(np.linalg.norm(r-s[:,None]*u,axis=1)<1.1)&(np.abs(X[:,0])>3);pin[q]=1;c=P+s[q][:,None]*u;Y[q]=c+(X[q]-c)*.80-u*.62
vg=ob.vertex_groups.new(name='pin')
for i in np.nonzero(pin)[0]:vg.add([int(i)],1.,'REPLACE')
ob.shape_key_add(name='Basis');s2=ob.shape_key_add(name='up');s2.data.foreach_set('co',Y.ravel());s2.value=0;s2.keyframe_insert('value',frame=1);s2.value=1;s2.keyframe_insert('value',frame=30)
cl=ob.modifiers.new('cl','CLOTH');s=cl.settings;s.quality=7;s.mass=.4;s.tension_stiffness=18;s.compression_stiffness=14;s.shear_stiffness=6;s.bending_stiffness=3.5;s.tension_damping=8;s.compression_damping=8;s.bending_damping=.8;s.air_damping=2;s.vertex_group_mass='pin';s.pin_stiffness=20
c=cl.collision_settings;c.distance_min=.025;c.collision_quality=3;c.use_self_collision=True;c.self_distance_min=.025
sc.gravity=(0,-9.8,0);sc.frame_start=1;sc.frame_end=52;cl.point_cache.frame_end=52;t0=time.time()
for f in range(1,53):sc.frame_set(f)
print('drape s',round(time.time()-t0));d=bpy.context.evaluated_depsgraph_get();e=ob.evaluated_get(d).to_mesh();Q=np.array([v.co[:] for v in e.vertices]);PF=[list(p.vertices) for p in e.polygons];print('moved',np.linalg.norm(Q-X,axis=1).max());pickle.dump(dict(P=Q,F=PF,hem=hem,ny=ny,arms=arms),open('cloth.pkl','wb'))
