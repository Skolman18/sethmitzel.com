"""Exterior-only Honey Badger game prop. Coordinates match the existing hand rig."""
from pathlib import Path
# Reuse the studio's bevel, profile and surface primitives.
exec(Path(__file__).with_name('guns.py').read_text().split('# ================= handgun')[0])
part('Badger')
tan,iron,edge,pad,glass,sand,ink,red,black=range(9)
palette=[('Cerakote','a18c6d',.46,.36),('Graphite','383639',.4,.65),('Titanium','857c70',.32,.75),('Rubber','222123',.82,0),('Amber','624137',.16,.4),('Desert','c5ac84',.58,.16),('Marking','dfd5bd',.55,.1),('Radium','ff4820',.25,.12),('Recess','100f10',.67,.15)]
for i,m in enumerate(MATS):
 name,h,r,k=palette[i%9];m.name=name+(' satin' if i>=9 else '')
 m.use_nodes=True;p=m.node_tree.nodes.get('Principled BSDF').inputs
 p['Base Color'].default_value=[min(1,(int(h[j:j+2],16)/255)**2.2*(1.22 if i>=9 else 1)) for j in (0,2,4)]+[1]
 p['Roughness'].default_value=r;p['Metallic'].default_value=k
def box(z,y,l,h,w,m,x=0,b=.001,angle=0):
 obj(bbox(x,y,z,w,h,l,rx=angle),m,b,2)
def tube(z,y,l,r,m,x=0,n=24):
 obj(blathe([(z-l/2,r),(z+l/2,r)],n,x,y),m,.00055,1)
def panel(p,w,m,x=0,b=.0015):obj(bprof(p,w,x),m,b)
# Chamfered silhouette, flared magazine well and curved ribbed shell
panel([(-.054,.068),(.126,.068),(.14,.043),(.127,-.02),(.06,-.013),(.05,.003),(-.014,.003),(-.035,.024),(-.054,.026)],.036,tan,b=.003)
tube(.036,.055,.186,.021,tan)
box(.038,.071,.19,.014,.034,tan)
box(.095,-.014,.072,.009,.041,sand,angle=.09)
panel([(.064,-.01),(.124,-.015),(.131,-.074),(.152,-.146),(.095,-.165),(.074,-.106)],.031,iron,b=.003)
box(.123,-.156,.066,.009,.036,pad,angle=-.3)
panel([(-.016,.011),(.012,.006),(.006,-.032),(-.009,-.089),(-.042,-.085),(-.028,-.047)],.03,pad,b=.005)
box(.026,-.024,.058,.006,.015,tan)
box(.052,-.011,.007,.029,.016,tan,angle=.2)
panel([(.019,.008),(.026,.005),(.021,-.011),(.026,-.018),(.018,-.015),(.015,-.009)],.007,iron)
for s in (-1,1):
 for j in range(3):
  box(.08+j*.016,-.063,.007,.09,.002,black,s*.0157,angle=-.14)
  box(.091+j*.016,-.127,.007,.043,.002,black,s*.0157,angle=-.31)
 for j in range(12):box(-.011-j*.00165,-.024-j*.0048,.022,.0014,.0017,iron,s*.015,b=.0004)
 for z,y in [(-.021,.023),(.015,.015),(.046,.023),(.115,.024),(.145,.061),(.145,.04)]:screw(.0185*s,y,z,.004,s)
 box(.006,.023,.023,.006,.006,iron,.02*s,angle=.32)
 box(-.043,.067,.012,.009,.027,iron,.018*s)
 for i in range(4):box(-.047+i*.0026,.067,.001,.007,.003,edge,.031*s,b=.0003)
box(.066,.054,.078,.019,.003,black,-.021)
box(.067,.054,.068,.014,.004,edge,-.021)
box(.056,.039,.08,.013,.004,iron,-.021,angle=.03)
box(.075,.02,.019,.009,.004,iron,-.02)
for i in range(5):box(.068+i*.0034,.02,.001,.008,.001,edge,-.022,b=.0003)
# Twin stock bars and patterned butt pad
tube(-.1,.051,.115,.019,iron)
for s in (-1,1):
 tube(-.12,.042,.223,.004,iron,s*.023)
 box(-.188,.048,.089,.024,.011,tan,s*.023,b=.004)
panel([(-.237,.079),(-.194,.073),(-.187,.023),(-.21,.005),(-.22,-.045),(-.236,-.045)],.051,tan,b=.005)
box(-.24,.015,.013,.128,.054,pad,b=.005)
for j in range(18):box(-.247,-.039+j*.0063,.002,.003,.044,iron,b=.0006)
# Perforated forend, dark inset vents and fluted finish
tube(.242,.051,.213,.030,sand,n=12)
for side in (-1,1):
 for row in (-1,0,1):
  for j in range(6):
   z=.162+.032*j;y=.051+row*.015;x=side*(.0291 if not row else .0248)
   box(z,y,.024,.009,.0016,edge,x,b=.0007)
   box(z,y,.021,.006,.0018,black,x+side*.0005,b=.0007)
 for j in range(3):screw(.029*side,.05,.136+.098*j,.0032,side)
tube(.434,.051,.185,.023,iron,n=48)
for z in [.353,.357,.361,.365,.487,.49,.493,.518]:tube(z,.051,.0018,.0236,edge if z==.353 else black,n=40)
tube(.527,.051,.004,.019,pad);tube(.529,.051,.002,.008,black)
rib(.077,-.046,.346,mat=tan)
# Unobstructed reflex window, ridged controls and front index
box(.045,.091,.065,.016,.039,iron)
for s in [-1,1]:
 box(.041,.112,.038,.039,.005,iron,s*.019,b=.002)
 box(.041,.131,.038,.005,.014,iron,s*.015,b=.001,angle=0)
 screw(.021*s,.092,.041,.005,s)
 for j in range(2):screw(.021*s,.106,.032+j*.014,.004,s,pad)
box(.041,.133,.038,.005,.027,iron)
box(.326,.092,.015,.02,.015,iron)
box(.326,.107,.005,.014,.003,iron)
box(.324,.114,.002,.002,.002,red,b=.0003)
for s in (-1,1):
 box(.325,.101,.012,.026,.004,iron,s*.011)
 box(.091,.024,.039,.001,.001,ink,s*.0184,b=0)
 for i in range(10):box(.074+i*.003,.019,.0018,.003,.001,ink,s*.0184,b=0)
# Consolidate into a single static mesh, local +Z forward after glTF conversion.
bm=bmesh.new()
for e in cur:bm.from_mesh(e)
bmesh.ops.transform(bm,matrix=Matrix.Rotation(pi/2,4,'X'),verts=bm.verts)
me=bpy.data.meshes.new('Exterior');bm.to_mesh(me);bm.free()
for m in MATS:me.materials.append(m)
me.set_sharp_from_angle(angle=.65)
o=bpy.data.objects.new('AAC Honey Badger',me);sc.collection.objects.link(o)
bpy.context.view_layer.objects.active=o;o.select_set(True)
bpy.ops.wm.save_as_mainfile(filepath=str(Path(OUT)/'Honey-Badger.blend'))
bpy.ops.export_scene.gltf(filepath=str(Path(OUT)/'badger.glb'),export_format='GLB',export_yup=True,export_animations=False)
