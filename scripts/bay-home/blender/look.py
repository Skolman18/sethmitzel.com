"""python3 look.py name w h fov  eye-u eye-v eye-h  at-u at-v at-h [name ...]: a quick picture to check against"""
import sys;A=sys.argv[1:];sys.argv=['x','/tmp/p.npz']
exec(open('house.py').read().split("# the other half")[0].split('import sys,numpy as np')[1])
keep=parts['out'];back=solid[:];parts['out']=[];outside(False);tw=parts['out'];parts['out']=keep
for o in tw:o.matrix_world=Matrix.Diagonal((-1,1,1,1))
C=json.load(open('../mats.json'));miss=[n for n in mats if n not in C];print('no color:',miss)
def lin(h):return[((int(h[i:i+2],16)/255+.055)/1.055)**2.4 for i in(1,3,5)]
for n,m in mats.items():
    c=C.get(n,['#ff00ff',.5]);m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF'];b.inputs['Base Color'].default_value=(*lin(c[0]),1);b.inputs['Roughness'].default_value=c[1]
    if len(c)>2 and c[2]:b.inputs['Emission Color'].default_value=(*lin(c[0]),1);b.inputs['Emission Strength'].default_value=c[2]*2
    if len(c)>3:b.inputs['Metallic'].default_value=c[3]
    if n=='glass':b.inputs['Alpha'].default_value=.08
S=bpy.context.scene;S.render.engine='CYCLES';S.cycles.samples=int(__import__('os').environ.get('SPP','40'));S.cycles.use_denoising=True;S.cycles.max_bounces=6;S.view_settings.view_transform='AgX'
w=bpy.data.worlds.new('w');S.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.55,.7,1,1);w.node_tree.nodes['Background'].inputs[1].default_value=1.1
s=bpy.data.lights.new('s','SUN');s.energy=3.2;s.angle=.01;so=bpy.data.objects.new('s',s);so.rotation_euler=(math.radians(-38),math.radians(-28),0);S.collection.objects.link(so)
for l in lamps:
    if l[3]:d=bpy.data.lights.new('l','POINT');d.energy=7*abs(l[3]);d.color=(1,.86,.68);d.shadow_soft_size=.06;o=bpy.data.objects.new('l',d);o.location=Vector(l[:3])*F;S.collection.objects.link(o)
g=bpy.data.meshes.new('g');g.from_pydata([(-40,-40,-.06),(40,-40,-.06),(40,60,-.06),(-40,60,-.06)],[],[(0,1,2,3)]);gm=bpy.data.materials.new('gr');gm.use_nodes=True;gm.node_tree.nodes['Principled BSDF'].inputs[0].default_value=(.06,.11,.03,1);g.materials.append(gm);S.collection.objects.link(bpy.data.objects.new('g',g))
cam=bpy.data.cameras.new('c');co=bpy.data.objects.new('c',cam);S.collection.objects.link(co);S.camera=co
for i in range(0,len(A),10):
    n,W_,H_,fv,*q=A[i:i+10];q=[float(x) for x in q];S.render.resolution_x=int(W_);S.render.resolution_y=int(H_);cam.angle=math.radians(float(fv));cam.clip_start=.02;e=Vector(q[:3])*F;t=Vector(q[3:])*F;co.location=e;co.rotation_euler=(t-e).to_track_quat('-Z','Y').to_euler();S.render.filepath=f'/tmp/v_{n}.png';S.render.image_settings.file_format='PNG';bpy.ops.render.render(write_still=True)
