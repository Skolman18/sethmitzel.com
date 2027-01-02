"""python3 house.py out.npz : builds the house and hands over every surface as triangles. bake.c then lights it, pack.py packs it."""
import sys,numpy as np
from rooms import *
house();where[:]=['in'];kitchen();dining();living();entry();baths();upstairs();garage();fittings();outside();yard()
# the other half: the same outside, turned over, with its own front
n=len(parts['out']);keep=parts['out'];parts['out']=[];back=solid[:];outside(False);other=parts['out'];solid[:]=back;parts['out']=keep;parts['twin']=other
BIG={'wall','ceil','carpet','plank','navy','tile','gwall','conc','gceil','under','walk','stones','surround','sage','onyx','gfloor','pebv'}
def flat(o,mirror=False):
    bm=bmesh.new();bm.from_mesh(o.data);names=[m.name for m in o.data.materials];big=any(x in BIG for x in names) or len(bm.faces)<=6 and names[0] in('cab','bsteel','trim','esp','black','shelf') and sum(max(v.co[i] for v in bm.verts)-min(v.co[i] for v in bm.verts)>.3 for i in range(3))>1
    bmesh.ops.triangulate(bm,faces=bm.faces[:])
    if big:
        L=.24
        for _ in range(9):
            e=[q for q in bm.edges if q.calc_length()>L*1.5]
            if not e:break
            e.sort(key=lambda q:-q.calc_length());lim=e[0].calc_length()*.6;e=[q for q in e if q.calc_length()>lim];bmesh.ops.subdivide_edges(bm,edges=e,cuts=1);bmesh.ops.triangulate(bm,faces=[f for f in bm.faces if len(f.verts)>3])
    me=bpy.data.meshes.new('t');bm.to_mesh(me);bm.free()
    if any(p.use_smooth for p in me.polygons):me.set_sharp_from_angle(angle=math.radians(38))
    n=len(me.loops);v=np.empty(len(me.vertices)*3,'f4');me.vertices.foreach_get('co',v);li=np.empty(n,'i4');me.loops.foreach_get('vertex_index',li);P=v.reshape(-1,3)[li]
    N=np.array([c.vector[:] for c in me.corner_normals],'f4').reshape(-1,3);mi=np.empty(len(me.polygons),'i4');me.polygons.foreach_get('material_index',mi)
    return P.reshape(-1,3,3),N.reshape(-1,3,3),mi,names
T_=[];out={};NM=[]
for part,L in parts.items():
    P=[];N=[];M=[]
    for o in L:
        p,n,m,names=flat(o)
        ids=[]
        for x in names:
            if x not in NM:NM.append(x)
            ids.append(NM.index(x))
        P.append(p);N.append(n);M.append(np.array(ids,'i4')[m] if len(ids) else m)
    p,n,m=np.concatenate(P),np.concatenate(N),np.concatenate(M)
    if part=='twin':p=p*[-1,1,1];n=n*[-1,1,1];p=p[:,::-1];n=n[:,::-1]
    out[part+'_p']=p.astype('f4');out[part+'_n']=n.astype('f4');out[part+'_m']=m;print(part,len(p))
np.savez(sys.argv[1],**out);json.dump({'mats':NM,'solid':solid,'fence':fence,'lamps':[[round(q*F,3) for q in l[:3]]+[l[3]] for l in lamps if l[3]],'moving':moving},open(sys.argv[1]+'.json','w'));print(len(NM),'materials',len(solid),'solids',len(lamps),'lamps')
