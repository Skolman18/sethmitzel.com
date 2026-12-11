"""Render transparent orthographic game art with Blender 4.3.
Run from elf-defense: blender -b -t 2 -P tools/miniatures.py
"""
import math as m
import random
import subprocess
import sys
import tempfile
import bpy
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 24
scene.cycles.max_bounces = 3
scene.cycles.use_denoising = False
scene.render.film_transparent = True
scene.render.image_settings.file_format = 'WEBP'
scene.render.image_settings.color_mode = 'RGBA'
scene.render.image_settings.quality = 94
scene.render.resolution_percentage = 100
scene.world = bpy.data.worlds.new('Sky')
scene.world.color = (.56, .69, .96)
scene.view_settings.look = 'AgX - Medium High Contrast'
bpy.ops.object.camera_add()
camera = scene.camera = bpy.context.object
camera.data.type = 'ORTHO'
for xyz, power, color in [((-4,-5,8),1150,(1,.81,.61)), ((4,3,5),950,(.7,.82,1))]:
    bpy.ops.object.light_add(type='AREA', location=xyz)
    lamp = bpy.context.object
    lamp.data.energy = power
    lamp.data.color = color
    lamp.data.shape = 'DISK'
    lamp.data.size = 4
    lamp.rotation_euler = Vector(xyz).to_track_quat('Z','Y').to_euler()

snow, fir, red, gold, wood, coal = 'f6fbff','075046','ba1024','ffae28','71311e','172436'
glow = 'ffae41'
materials = {}
meshes = []
def finish(color, scale, rotation=(0,0,0)):
    obj = bpy.context.object
    obj.scale = scale
    obj.rotation_euler = rotation
    if color not in materials:
        mat = materials[color] = bpy.data.materials.new(color)
        mat.use_nodes = True
        p = mat.node_tree.nodes['Principled BSDF'].inputs
        rgba = [pow(x/255,2.2) for x in bytes.fromhex(color)] + [1]
        p['Base Color'].default_value = rgba
        if color == gold:
            p['Metallic'].default_value = .73
            p['Roughness'].default_value = .23
        if color == glow:
            p['Emission Color'].default_value = rgba
            p['Emission Strength'].default_value = 3
    obj.data.materials.append(materials[color])
    meshes.append(obj)
    return obj

def ball(x,y,z,r,c,rot=(0,0,0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=12, location=(x,y,z))
    ob = finish(c, (r,r,r) if isinstance(r,(float,int)) else r, rot)
    for p in ob.data.polygons: p.use_smooth = True
    return ob

def box(x,y,z,w,d,h,c,angle=0):
    bpy.ops.mesh.primitive_cube_add(location=(x,y,z))
    ob = finish(c, (w/2,d/2,h/2), (0,angle,0))
    bevel = ob.modifiers.new('Rounded edges','BEVEL')
    bevel.width, bevel.segments = .12, 3
    return ob

def rod(a,b,r,c,end=None):
    v = Vector(b)-Vector(a)
    bpy.ops.mesh.primitive_cone_add(vertices=24, radius1=r, radius2=r if end is None else end,
                                   depth=v.length, location=Vector(a)+v/2)
    return finish(c,(1,1,1),v.to_track_quat('Z','Y').to_euler())

def render(name, width, center, size, yaw=.34, pitch=.58):
    v = Vector((m.sin(yaw)*m.cos(pitch),-m.cos(yaw)*m.cos(pitch),m.sin(pitch)))
    camera.location = v*12+Vector((0,0,center))
    camera.rotation_euler = v.to_track_quat('Z','Y').to_euler()
    camera.data.ortho_scale = width
    scene.render.resolution_x = scene.render.resolution_y = size
    scene.render.filepath = name+'.webp'
    bpy.ops.render.render(write_still=True)

def clear():
    for obj in meshes: bpy.data.objects.remove(obj, do_unlink=True)
    meshes.clear()

def evergreen():
    random.seed(18)
    rod((0,0,0),(0,0,2.8),.16,wood,.055)
    for j in range(5):
        z = .45 + j*.48
        radius = 1.2-j*.2
        rod((0,0,z),(0,0,z+1.18),radius*.85,fir,0)
        for i in range(12):
            a = m.tau*(i+j*.5)/12
            length = radius*random.uniform(.88,1.06)
            x,y = length*m.cos(a),length*m.sin(a)
            tilt = .48+j*.13
            for dz,scale,col in [(0,1, fir if i%2 else '12614c'),(.16,.89,snow)]:
                ball(x*.62,y*.62,z+.13+dz,(length*.63*scale,.255-j*.031,.17),
                     col,(0,tilt,a))
    rod((0,0,2.69),(0,0,3.5),.38,snow,0)
    ball(0,0,3.48,.085,snow)
    render('art/fir',3.98,1.51,224)
    clear()

def cottage(large):
    color = red if large else 'a44120'
    box(0,0,.76,3,2,1.52,color)
    for i in range(10):
        box(0,0,.11+i*.15,3.05,2.04,.135,color)
    for side in [-1,1]:
        box(.8*side,0,2,2.16,2.55,.22,wood,.59*side)
        box(.8*side,0,2.14,2.24,2.6,.23,snow,.59*side)
        for i in range(10):
            x = side*(.1+i*.177)
            ball(x,-1.26,2.66-abs(x)*.665,(.14,.13,.135+.025*(i%3)),snow)
            if i%2: ball(x,-1.27,2.38-abs(x)*.665,.065,glow)
        for x,y in [(1.45*side,-1.035),(1.45*side,.96)]:
            for i in range(10):
                rod((x,y,i*.15),(x,y,(i+1)*.15),.089,snow if i%2 else red)
        x = side*.95
        for col,y,w,h in [(wood,-1.05,.72,.83),('ffdc86',-1.10,.61,.71),(glow,-1.12,.53,.63),(wood,-1.16,.055,.71),(wood,-1.16,.61,.065)]:
            box(x,y,.81,w,.08,h,col)
        ball(x,-1.15,.415,(.43,.1,.082),snow)
    for i in range(8):
        box(0,0,1.55+i*.135,2.88-i*.36,2,.15,color)
    for w,y,c in [(.88,-1.07,gold),(.75,-1.12,wood),(.62,-1.16,fir)]:
        box(0,y,.435,w,.1,.87,c)
        rod((0,y+.04,.87),(0,y-.06,.87),w/2,c)
    ball(.2,-1.27,.55,.06,gold)
    for i in range(14):
        a = m.tau*i/14
        ball(.31*m.cos(a),-1.14,1.8+.31*m.sin(a),.128,fir)
        if i%2: ball(.31*m.cos(a),-1.25,1.8+.31*m.sin(a),.06,red)
    rod((0,-1.02,1.8),(0,-1.12,1.8),.24,glow)
    box(.94,.3,2.29,.47,.46,1.25,wood)
    box(.94,.3,2.9,.6,.6,.18,red)
    box(.94,.3,3.01,.65,.64,.12,snow)
    for i in range(12):
        ball(-1.54+i*.28,-1.08,.015,(.28,.33,.105+.04*(i%3)),snow)
    if large:
        for i in range(3):
            box(0,-1.23-i*.21,.21-i*.08,1.14+.13*i,.26,.12,wood)
        for i in range(5):
            a = m.tau*i/5
            rod((0,-1.31,2.69),(.33*m.sin(a),-1.31,2.69+.33*m.cos(a)),.143,gold,0)
    render('art/north-pole' if large else 'art/cottage',4.75,1.28,448 if large else 256,.29,.51)
    clear()

# Joint origins are in model coordinates until the hierarchy is assembled.
def pivot(origin, parent=None):
    bone = bpy.data.objects.new('joint',None)
    scene.collection.objects.link(bone)
    bone.parent = parent
    bone.location = Vector(origin) - (parent.matrix_world.translation if parent else Vector())
    bpy.context.view_layer.update()
    return bone

def bind(bone):
    for ob in meshes:
        ob.parent = bone
        ob.location -= bone.matrix_world.translation
    meshes.clear()

def elf(ninja):
    skin, leaf, leather, hair = 'ffc18a','178345','602917','7b3319'
    if ninja: leaf = fir
    root = pivot((0,0,0))
    waist = pivot((0,0,.83),root)
    neck = pivot((0,0,1.68),waist)
    arms = [pivot((s*.4,0,1.43),waist) for s in (-1,1)]
    for s in [-1,1]:
        for j in range(6):
            def leg(t): return (s*(.49-.04*t),0,.21+t*.12)
            rod(leg(j),leg(j+1),.152,snow if j%2 else red)
        ball(s*.52,-.11,.185,(.23,.36,.19),leather)
        ball(s*.47,0,.33,(.23,.24,.11),wood)
        ball(s*.65,-.36,.23,(.15,.18,.14),wood)
        ball(s*.71,-.4,.36,.079,gold)
    bind(root)
    rod((0,0,.79),(0,0,1.53),.51,leaf,.37)
    for j in range(16):
        a = m.tau*j/16
        ball(.46*m.cos(a),.46*m.sin(a),.8,(.127,.12,.082),snow)
    rod((0,0,.97),(0,0,1.12),.505,leather,.48)
    box(0,-.49,1.045,.26,.065,.193,gold)
    box(0,-.535,1.045,.148,.02,.096,wood)
    for h in [1.24,1.41]: ball(0,-.435,h,.057,gold)
    ball(0,0,1.57,(.49,.48,.16),red)
    bind(waist)
    for s,arm in zip([-1,1],arms):
        start,end = Vector((s*.4,0,1.43)),Vector((s*.79,-.56,1.35))
        rod(start,start.lerp(end,.5),.194,leaf,.155)
        ball(*start,.185,leaf)
        for j in range(4):
            rod(start.lerp(end,.5+.125*j),start.lerp(end,.625+.125*j),.138,red if j%2 else snow)
        ball(*end,.17,skin)
        ball(*(end+Vector((-s*.115,-.046,.065))),.083,skin)
        if ninja:
            for i in range(5):
                a = m.tau*i/5
                rod((s*.85,-.71,1.32),(s*.85+.27*m.sin(a),-.71,1.32+.27*m.cos(a)),.108,gold,0)
        elif s<0:
            rod((-.79,-.56,1.05),(-.79,-.56,1.71),.039,wood)
            rod((-.79,-.56,1.59),(-.79,-.56,1.81),.053,gold,.14)
            rod((-.79,-.56,1.05),(-.79,-.56,.93),.063,'bcc4d1',0)
        else:
            ball(.79,-.73,1.41,(.07,.23,.065),skin)
        bind(arm)
    ball(0,0,2.14,(.68,.599,.626),skin)
    ball(0,.142,2.29,(.723,.59,.61),hair)
    for s in [-1,1]:
        rod((s*.55,0,2.08),(s*.94,.03,2.36),.195,skin,0)
        ball(s*.701,-.106,2.15,(.135,.04,.071),'ec8365',(0,-s*.6,0))
        ball(s*.54,-.247,2.4,(.175,.19,.26),hair)
        x=s*.257
        ball(x,-.55,2.158,(.164,.077,.202),snow)
        ball(x,-.612,2.165,(.102,.051,.143),'512612')
        ball(x,-.647,2.172,(.071,.041,.104),coal)
        ball(x-.028,-.685,2.218,.032,snow)
        ball(x,-.49,2.398,(.165,.04,.041),hair,(0,s*.17,0))
        ball(s*.416,-.465,1.976,(.102,.035,.054),'ef8164')
    ball(0,-.604,2.036,(.093,.083,.077),skin)
    for j in range(-4,4):
        def smile(q): return (q*.038,-.56,1.875+q*q*.0035)
        rod(smile(j),smile(j+1),.017,wood)
    for j in range(23):
        a = m.tau*j/23
        ball(.665*m.sin(a),.59*m.cos(a),2.545,(.143,.152,.147),snow)
    if ninja:
        ball(0,.11,2.44,(.728,.646,.697),fir)
        ball(0,-.11,1.933,(.69,.584,.293),fir)
        for s in (-1,1):
            ball(s*.22,.65,1.72,(.19,.56,.073),red,(.44,s*.15,s*.39))
        ball(0,.21,3.12,.17,snow)
        bind(neck)
        return root,waist,neck,arms
    rod((0,0,2.56),(-.05,.03,2.95),.745,leaf,.551)
    ball(-.14,.08,2.91,(.603,.542,.367),red)
    rod((-.33,.07,3.04),(-.94,.28,2.694),.29,red,.052)
    ball(-.945,.28,2.604,.155,gold)
    bind(neck)
    return root,waist,neck,arms

def poses(kind, folder):
    root,waist,neck,arms = elf(kind == 'ninja')
    scene.cycles.samples = 8
    scene.render.use_persistent_data = True
    # Ready, raised hand, wind-up, release and follow-through.
    for row,(body,head,throw,point) in enumerate([
            (0,-.09,.1,0),(-.06,-.17,.32,-.18),(-.21,-.17,1.36,.16),
            (.12,-.12,.26,-.27),(.22,-.01,-.72,-.44)]):
        waist.rotation_euler = (body,0,body*.85)
        neck.rotation_euler = (head-body*.62,0,-body*.65)
        arms[0].rotation_euler = (-throw,-.12*throw,-.38*throw)
        arms[1].rotation_euler = (point,0,-.28)
        for col in range(16):
            root.rotation_euler.z = m.tau*col/16
            render(folder+'/pose-%02d'%(row*16+col),4.22,1.52,112,0,.61)

    subprocess.run(['montage', *[f'{folder}/pose-{i:02}.webp' for i in range(80)],
                    '-background', 'none', '-tile', '16x5', '-geometry', '+0+0',
                    '-quality', '86', f'art/{kind}-poses.webp'], check=True)

def frost(folder):
    # One sheet for the two ice bosses. Arms swing from the shoulder sockets.
    for row,big in enumerate((False, True)):
        ice = '2460bc' if big else '4cb5ed'
        deep = '163475' if big else '216ca7'
        crystal = 'bcf8ff'
        ball(0,0,0,1,ice)
        for i in range(-3,4):
            x = i*.245
            rod((x,0,.62-abs(x)*.44),(x*1.25,0,1.46-abs(x)*.74),.234,crystal,0)
            ball(x,-.21,.86-abs(x)*.45,(.18,.18,.175),snow)
        for s in [-1,1]:
            ball(s*.354,-.89,.15,(.247,.093,.156),coal,(0,-s*.44,0))
            ball(s*.315,-.976,.15,(.09,.04,.10),glow if big else crystal)
            ball(s*.352,-.91,.339,(.337,.125,.08),deep,(0,-s*.435,0))
            for i in range(3):
                ball(s*(.55+.088*i),-.69,-.1+i*.1,.06,crystal)
        ball(0,-.922,-.269,(.433,.099,.19),coal)
        for i in range(-2,3):
            x=i*.146
            rod((x,-1,-.18),(x,-1,-.36+.02*(i%2)),.078,snow,0)
        body = meshes.copy()
        meshes.clear()
        arms = []
        for s in [-1,1]:
            arm = pivot((s*.84,0,.05))
            arms.append(arm)
            ball(s*1.07,0,-.122,(.417,.5,.512),deep)
            ball(s*1.04,0,.178,(.426,.51,.302),ice)
            for i in range(-1,2):
                x = s*1.07+.205*i
                rod((x,-.21,-.42),(x,-.364,-.88+.092*abs(i)),.138,crystal,0)
            bind(arm)
        for col in range(12):
            phase = m.tau*col/12
            for s,arm in zip([-1,1],arms):
                arm.rotation_euler = (-.54+s*.84*m.sin(phase),-s*.24,.15*m.cos(phase))
            render(f'{folder}/giant-{row}-{col:02}',3.44,.12,160,.17*m.cos(phase),.24)
        meshes.extend(body)
        for arm in arms: meshes.extend(arm.children)
        clear()
    subprocess.run(['montage', *[f'{folder}/giant-{r}-{i:02}.webp' for r in range(2) for i in range(12)],
                    '-background','none','-tile','12x2','-geometry','+0+0','-quality','90',
                    'art/frost-poses.webp'], check=True)

def snowman():
    ball(0,0,.69,.698,snow)
    ball(0,0,1.63,.548,snow)
    for s in [-1,1]:
        ball(s*.194,-.49,1.71,.065,coal)
        rod((s*.51,0,.86),(s*1.09,0,1.32),.062,wood,.031)
        rod((s*.91,0,1.17),(s*.94,0,1.44),.049,wood,.021)
    rod((0,-.51,1.62),(-.21,-.99,1.63),.102,'ff610a',0)
    for i in range(3):
        ball(0,-.686+.04*abs(i-1),.47+i*.228,.061,coal)
    ball(0,0,1.203,(.578,.551,.149),red)
    box(.312,-.609,.94,.22,.093,.667,red,.26)
    rod((0,0,1.96),(0,0,2.063),.646,coal)
    rod((0,0,2.063),(0,0,2.54),.404,coal,.446)
    rod((0,0,2.083),(0,0,2.21),.429,red)
    ball(0,0,2.537,(.459,.459,.078),snow)
    render('art/snowman',2.99,1.31,144,.32,.37)
    clear()

# Add "-- dart" or "-- ninja" for the animation sheets (requires ImageMagick).
if '--' in sys.argv:
    with tempfile.TemporaryDirectory() as folder:
        if sys.argv[-1] == 'frost':
            frost(folder)
        else:
            poses(sys.argv[-1],folder)
else:
    snowman()
    evergreen()
    cottage(False)
    cottage(True)
