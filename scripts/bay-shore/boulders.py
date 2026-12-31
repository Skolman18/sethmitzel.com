# Quarried granite boulders for the harbor banks, modelled in Blender and baked.
#   python boulders.py <output folder>     (python 3.11 with bpy, numpy, pillow)
# Four blocks: split faces, chipped edges, pitted skin. The fine version is baked onto a light one (about 440 faces) and one for far away (60).
# boulders_c.webp: colour with the shade in the cracks. boulders_n.webp: the lean of the fine surface. boulders.json: both light versions.
import os,sys,json,math,numpy as np,bpy,bmesh
from mathutils import noise,Vector,Matrix
from PIL import Image
OUT=sys.argv[-1];PX=2048;COL,ROW=2,2;N=4;R=np.random.default_rng(41)
bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene;col=sc.collection
sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=24
def only(*o):
    bpy.ops.object.select_all(action='DESELECT')
    for q in o:q.select_set(True)
    bpy.context.view_layer.objects.active=o[-1]
def block(i):
    # a rough block, split along flat planes that rarely meet at right angles
    bpy.ops.mesh.primitive_cube_add(size=2.6);o=bpy.context.object;bm=bmesh.new();bm.from_mesh(o.data)
    dirs=[]
    for k in range(11+i%3):
        for _ in range(60):
            n=Vector(R.normal(size=3)).normalized()
            if all(n.dot(d)<.72 for d in dirs):break
        dirs.append(n);d=R.uniform(.62,.93)*(1 if abs(n.y)<.6 else .86)
        bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=n*d,plane_no=n,clear_outer=True)
        e=[x for x in bm.edges if x.is_boundary]
        if e:bmesh.ops.holes_fill(bm,edges=e,sides=0)
    bmesh.ops.triangulate(bm,faces=bm.faces[:]);bm.to_mesh(o.data);bm.free()
    m=o.modifiers.new('b','BEVEL');m.width=.045;m.segments=2;m.limit_method='ANGLE';m.angle_limit=.3
    m=o.modifiers.new('r','REMESH');m.mode='VOXEL';m.voxel_size=.021
    bpy.ops.object.convert(target='MESH');o=bpy.context.object;me=o.data;s=Vector((i*7.3,i*2.9,i*5.1));nr=np.zeros(len(me.vertices)*3);me.vertices.foreach_get('normal',nr);nr=nr.reshape(-1,3)
    co=np.zeros(len(me.vertices)*3);me.vertices.foreach_get('co',co);co=co.reshape(-1,3)
    for j in range(len(co)):
        p=Vector(co[j]);big=noise.noise(p*1.3+s)*.055;mid=noise.fractal(p*4.2+s,.9,2.1,4)*.026
        # steps where the stone split along its grain, and chips knocked out of it
        t=(p.x*.5+p.y*.8+p.z*.33)*5.+noise.noise(p*1.7+s)*1.8;step=(abs((t%1)-.5)-.25)*.009
        chip=-max(0,.34-noise.voronoi(p*2.7+s)[0][0])*.075;pit=-max(0,noise.noise(p*19+s)-.32)*.028
        co[j]+=nr[j]*(big+mid+step+chip+pit+noise.noise(p*34+s)*.0035)
    me.vertices.foreach_set('co',co.ravel());me.update();o.data.polygons.foreach_set('use_smooth',[True]*len(me.polygons));return o
def light(o,faces):
    q=o.copy();q.data=o.data.copy();col.objects.link(q);only(q);m=q.modifiers.new('d','DECIMATE');m.ratio=faces/(2*len(q.data.polygons));m.use_collapse_triangulate=True;bpy.ops.object.convert(target='MESH');q=bpy.context.object;q.data.polygons.foreach_set('use_smooth',[True]*len(q.data.polygons));return q
# granite: grey and buff grains, dark mica, rust along old seams, paler on worn edges
mat=bpy.data.materials.new('granite');mat.use_nodes=True;nt=mat.node_tree;Nn=nt.nodes;L=nt.links;bs=Nn['Principled BSDF']
co=Nn.new('ShaderNodeTexCoord');inf=Nn.new('ShaderNodeObjectInfo')
def tex(kind,scale,**k):
    t=Nn.new(kind);t.inputs['Scale'].default_value=scale
    for a,b in k.items():t.inputs[a].default_value=b
    L.new(co.outputs['Object'],t.inputs['Vector']);return t
def ramp(src,stops):
    r=Nn.new('ShaderNodeValToRGB');cr=r.color_ramp
    for i,(p,c) in enumerate(stops):
        e=cr.elements[i] if i<2 else cr.elements.new(p);e.position=p;e.color=(*c,1)
    L.new(src,r.inputs[0]);return r.outputs[0]
def mix(kind,f,a,b):
    m=Nn.new('ShaderNodeMix');m.data_type='RGBA';m.blend_type=kind
    if hasattr(f,'node'):L.new(f,m.inputs[0])
    else:m.inputs[0].default_value=f
    for v,s in((a,6),(b,7)):
        if hasattr(v,'node'):L.new(v,m.inputs[s])
        else:m.inputs[s].default_value=(*v,1)
    return m.outputs[2]
c=ramp(tex('ShaderNodeTexNoise',1.6,Detail=7).outputs[0],[(.30,(.30,.295,.285)),(.46,(.43,.415,.39)),(.58,(.52,.49,.445)),(.74,(.40,.395,.385))])
grain=ramp(tex('ShaderNodeTexVoronoi',58).outputs['Color'],[(.12,(.45,.44,.44)),(.38,(.86,.85,.83)),(.62,(1.06,1.03,.99)),(.86,(1.32,1.29,1.24))]);c=mix('MULTIPLY',.75,c,grain)
mica=ramp(tex('ShaderNodeTexVoronoi',96).outputs['Distance'],[(.10,(1,1,1)),(.17,(0,0,0))]);sp=mix('MIX',mica,c,(.10,.10,.105));c=mix('MIX',.45,c,sp)
rust=ramp(tex('ShaderNodeTexNoise',3.1,Detail=9,Distortion=1.6).outputs[0],[(.55,(0,0,0)),(.85,(1,1,1))]);r2=mix('MULTIPLY',1.,c,(1.06,.80,.55));c=mix('MIX',rust,c,mix('MIX',.45,c,r2))
geo=Nn.new('ShaderNodeNewGeometry');edge=ramp(geo.outputs['Pointiness'],[(.44,(.55,.55,.56)),(.50,(1,1,1)),(.57,(1.28,1.27,1.25))]);c=mix('MULTIPLY',.85,c,edge)
L.new(c,bs.inputs['Base Color']);bs.inputs['Roughness'].default_value=.9
im={k:bpy.data.images.new(k,PX,PX,float_buffer=k=='n') for k in'cna'}
for k in'na':im[k].colorspace_settings.name='Non-Color'
low=bpy.data.materials.new('low');low.use_nodes=True;tn=low.node_tree.nodes.new('ShaderNodeTexImage');low.node_tree.nodes.active=tn
H=[];Q=[];F=[]
for i in range(N):
    h=block(i);h.data.materials.append(mat);q=light(h,440);f=light(h,60);f.hide_render=True
    for k in('camera','diffuse','glossy','transmission','volume_scatter','shadow'):setattr(q,'visible_'+k,False)
    only(q);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.smart_project(angle_limit=1.15,island_margin=.012);bpy.ops.uv.select_all(action='SELECT');bpy.ops.uv.pack_islands(rotate=True,margin=.008);bpy.ops.object.mode_set(mode='OBJECT')
    uv=q.data.uv_layers.active.data;cx,cy=i%COL,i//COL;m=.006
    for d in uv:d.uv=((cx+m+d.uv[0]*(1-2*m))/COL,(cy+m+d.uv[1]*(1-2*m))/ROW)
    q.data.materials.clear();q.data.materials.append(low);H.append(h);Q.append(q);F.append(f)
    for o in(h,q,f):o.location=(i*4,0,0)
def bake(kind,key,**k):
    tn.image=im[key]
    for i in range(N):
        only(H[i],Q[i]);bpy.ops.object.bake(type=kind,use_selected_to_active=True,cage_extrusion=.09,max_ray_distance=.24,margin=10,use_clear=i==0,**k);print('bake',kind,i,flush=True)
sc.render.bake.use_pass_direct=sc.render.bake.use_pass_indirect=False;sc.cycles.samples=6;bake('DIFFUSE','c',pass_filter={'COLOR'});bake('NORMAL','n');sc.cycles.samples=24;bake('AO','a')
def arr(k):a=np.zeros(PX*PX*4,np.float32);im[k].pixels.foreach_get(a);return a.reshape(PX,PX,4)[::-1,:,:3]
srgb=lambda x:np.where(x<=.0031308,x*12.92,1.055*np.clip(x,1e-6,1)**(1/2.4)-.055)
c,n,a=arr('c'),arr('n'),arr('a');lin=np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4);lin=np.clip(lin*(.34+.66*a),0,1)
on=c.sum(2)>.02;mean=lin[on].mean(0);lin[~on]=mean;print('mean linear colour',mean);Image.fromarray((srgb(lin)*255).round().clip(0,255).astype(np.uint8)).save(OUT+'/boulders_c.webp',quality=86,method=6);Image.fromarray((n*255).round().clip(0,255).astype(np.uint8)).save(OUT+'/boulders_n.webp',quality=88,method=6)
# corners split where the picture is cut, everything rounded to a few thousandths
def pack(o,uvs):
    me=o.data;me.calc_loop_triangles();key={};P=[];I=[];U=[];Nr=[]
    for t in me.loop_triangles:
        for l in t.loops:
            v=me.loops[l].vertex_index;p=me.vertices[v].co;nn=me.vertices[v].normal;u=me.uv_layers.active.data[l].uv if uvs else(0,0);k=(v,round(u[0],4),round(u[1],4))
            if k not in key:key[k]=len(P)//3;P.extend(round(x*1000) for x in(p.x,p.z,-p.y));Nr.extend(round(x*100) for x in(nn.x,nn.z,-nn.y));U.extend((round(u[0]*8192),round(u[1]*8192)))
            I.append(key[k])
    return dict(p=P,n=Nr,i=I,**({'u':U} if uvs else{}))
json.dump([dict(near=pack(Q[i],1),far=pack(F[i],0)) for i in range(N)],open(OUT+'/boulders.json','w'),separators=(',',':'));print('done',[len(q.data.polygons) for q in Q],flush=True)
