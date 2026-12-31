"""Original, unbranded leaf litter atlas. Blender 4.3+; no outside assets.
Four 1.4 m tiles in a 2.8 m square; empty tile margins allow rotated sampling.
Run: blender -b --python source/build_leaf_litter.py -- assets/leaf-litter.png
"""
import bpy, math, random, sys
from mathutils import Vector
from pathlib import Path
R=random.Random(7132)
out=Path(sys.argv[sys.argv.index('--')+1]).resolve()
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
def color_material(name, rgb):
    m=bpy.data.materials.new(name); m.use_nodes=True
    n=m.node_tree.nodes; n.clear()
    e=n.new('ShaderNodeEmission'); e.inputs[0].default_value=(*rgb,1)
    o=n.new('ShaderNodeOutputMaterial'); m.node_tree.links.new(e.outputs[0],o.inputs[0])
    return m
colors=[(.16,.075,.025),(.27,.135,.045),(.38,.22,.075),(.20,.12,.045),(.11,.055,.022),(.30,.155,.065),(.33,.23,.095)]
mats=[color_material('dry-leaf-%d'%i,c) for i,c in enumerate(colors)]
vein=color_material('vein',(.36,.235,.095))
stem=color_material('stem',(.15,.078,.028))
def curve(name,points,mat,r):
    c=bpy.data.curves.new(name,'CURVE');c.dimensions='3D';c.resolution_u=1;c.bevel_depth=r;c.bevel_resolution=0
    s=c.splines.new('POLY');s.points.add(len(points)-1)
    for p,xyz in zip(s.points,points): p.co=(*xyz,1)
    o=bpy.data.objects.new(name,c);bpy.context.collection.objects.link(o);o.data.materials.append(mat)
def leaf(cx,cy,L,W,angle,kind):
    # 3D asymmetric curved leaf with small edge irregularities and a divided central vein.
    ca,sa=math.cos(angle),math.sin(angle)
    curl=R.uniform(.002,.012)
    def tr(x,y,z):return (cx+x*ca-y*sa,cy+x*sa+y*ca,z+.012)
    rows=14; verts=[];faces=[]
    for i in range(rows+1):
        t=i/rows;x=(t-.5)*L
        shape=(max(.001, math.sin(math.pi*t)))**(.65 if kind==0 else .95)
        serr=1+R.uniform(-.16,.16)
        w=W*.5*shape*serr;shift=.08*W*math.sin(t*4+angle)*shape
        z=curl*(abs(t-.50)*1.9)**2
        verts.extend([tr(x,shift-w,z+.001*shape),tr(x,shift,z+.0035*shape),tr(x,shift+w*R.uniform(.83,1.13),z+.001*shape)])
    for i in range(rows):
        a=i*3
        faces.extend([(a,a+3,a+4,a+1),(a+1,a+4,a+5,a+2)])
    mesh=bpy.data.meshes.new('leaf');mesh.from_pydata(verts,[],faces);mesh.update()
    obj=bpy.data.objects.new('leaf',mesh);bpy.context.collection.objects.link(obj)
    chosen=R.randrange(len(mats));obj.data.materials.append(mats[chosen]);obj.data.materials.append(mats[max(0,chosen-1)])
    for p in mesh.polygons:p.material_index=int(R.random()<.24)
    curve('midrib',[Vector(verts[i*3+1])+Vector((0,0,.0005)) for i in range(rows+1)],vein,L*.005)
    for t in [.27,.41,.56,.69]:
        i=round(t*rows); j=min(rows,i+2); a=Vector(verts[3*i+1])+Vector((0,0,.00065))
        for side in [0,2]:
            b=Vector(verts[3*j+side]).lerp(Vector(verts[3*j+1]),.2)+Vector((0,0,.00065))
            curve('veinlet',[a,b],vein,L*.002)
    curve('petiole',[tr(-L*.70,0,.003),Vector(verts[0]).lerp(Vector(verts[1]),.5)],stem,L*.007)
for tile in range(4):
    ox=(-.7,.7)[tile%2];oy=(-.7,.7)[tile//2]
    # scatter several small irregular groups, never tile borders or one repeating pattern
    points=[(ox+R.uniform(-.48,.48),oy+R.uniform(-.48,.48)) for _ in range(3)]
    for i in range([13,19,11,16][tile]):
        x,y=points[i%3];x+=R.gauss(0,.11);y+=R.gauss(0,.11)
        x=min(ox+.55,max(ox-.55,x));y=min(oy+.55,max(oy-.55,y))
        L=R.uniform(.045,.115); W=L*R.uniform(.35,.67)
        leaf(x,y,L,W,R.uniform(0,math.tau),i%2)
    # twig fragments
    for i in range(3):
        x=ox+R.uniform(-.48,.48);y=oy+R.uniform(-.48,.48);a=R.uniform(0,math.tau);l=R.uniform(.05,.15)
        curve('twig',[(x,y,.011),(x+l*.5*math.cos(a),y+l*.5*math.sin(a),.014),(x+l*math.cos(a+.15),y+l*math.sin(a+.15),.013)],stem,.0017)
bpy.ops.object.camera_add(location=(0,0,4)); cam=bpy.context.object;cam.rotation_euler=(0,0,0);cam.data.type='ORTHO';cam.data.ortho_scale=2.8
scene=bpy.context.scene;scene.camera=cam;scene.render.engine='CYCLES';scene.cycles.samples=12;scene.cycles.use_denoising=False
scene.render.film_transparent=True;scene.render.resolution_x=1024;scene.render.resolution_y=1024;scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG';scene.render.image_settings.color_mode='RGBA';scene.view_settings.view_transform='Standard';scene.view_settings.look='None';scene.render.filepath=str(out)
bpy.ops.wm.save_as_mainfile(filepath=str(out.with_suffix('.blend')))
bpy.ops.render.render(write_still=True)
