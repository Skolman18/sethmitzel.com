"""The two guns, modelled from nothing. Generic shapes, no real make. Gun space: z along the barrel, y up, x to the shooter's left, metres.
The origin is where the web of the right hand meets the grip. Writes guns.bin: header (json) and per part: place, normal, surface, wear, shade."""
import bpy,bmesh,sys,math,json,numpy as np
from mathutils import Vector,Matrix
from mathutils.bvhtree import BVHTree
OUT=sys.argv[-1];pi=math.pi
POLY,STEEL,BRIGHT,RUBBER,GLASS,PAINT,WHITE,RED,DARK=range(9)
sc=bpy.context.scene
for o in list(bpy.data.objects):bpy.data.objects.remove(o)
MATS=[bpy.data.materials.new(f'm{i}') for i in range(18)] # 0-8 the surface, 9-17 its worn edge
parts={};cur=None
def part(n):
    global cur;cur=parts.setdefault(n,[])
def obj(bm,mat,bev=.0012,seg=2,cuts=(),smooth=35,keep=True):
    me=bpy.data.meshes.new('g');bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(me);bm.free();o=bpy.data.objects.new('g',me);sc.collection.objects.link(o)
    for m in MATS:me.materials.append(m)
    me.polygons.foreach_set('material_index',[mat]*len(me.polygons))
    for c in cuts:
        for m in MATS:c.data.materials.append(m)
        c.data.polygons.foreach_set('material_index',[mat]*len(c.data.polygons));m=o.modifiers.new('b','BOOLEAN');m.operation='DIFFERENCE';m.solver='EXACT';m.object=c;c.hide_render=True
    if bev:
        m=o.modifiers.new('v','BEVEL');m.width=bev;m.segments=seg;m.limit_method='ANGLE';m.angle_limit=math.radians(28);m.material=mat+9;m.use_clamp_overlap=True;m.harden_normals=False
    d=bpy.context.evaluated_depsgraph_get();e=bpy.data.meshes.new_from_object(o.evaluated_get(d));bpy.data.objects.remove(o)
    for c in cuts:bpy.data.objects.remove(c)
    e.polygons.foreach_set('use_smooth',[True]*len(e.polygons));e.set_sharp_from_angle(angle=math.radians(smooth))
    if keep:cur.append(e)
    return e
def raw(bm):
    me=bpy.data.meshes.new('c');bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(me);bm.free();o=bpy.data.objects.new('c',me);sc.collection.objects.link(o);return o
def bprof(pts,w,x=0,taper=None):
    """pts: outline as (z,y). w: thickness across x"""
    bm=bmesh.new();a=[bm.verts.new((x-w/2,y,z)) for z,y in pts];b=[bm.verts.new((x+w/2,y,z)) for z,y in pts];n=len(pts);bm.faces.new(a);bm.faces.new(b[::-1])
    for i in range(n):bm.faces.new((a[i],b[i],b[(i+1)%n],a[(i+1)%n]))
    return bm
def bbox(x,y,z,w,h,l,rx=0,ry=0,rz=0):
    bm=bmesh.new();bmesh.ops.create_cube(bm,size=1);bmesh.ops.transform(bm,matrix=Matrix.Translation((x,y,z))@Matrix.Rotation(ry,4,'Y')@Matrix.Rotation(rz,4,'Z')@Matrix.Rotation(rx,4,'X')@Matrix.Diagonal((w,h,l,1)),verts=bm.verts);return bm
def blathe(P,n=40,x=0,y=0,axis='z',cap=True,lob=None):
    """P: (along, radius) from back to front. lob(k)->radius factor round the ring"""
    bm=bmesh.new();R=[]
    for t,r in P:
        ring=[]
        for k in range(n):
            a=k/n*2*pi;q=r*(lob(k) if lob else 1);u,v=math.cos(a)*q,math.sin(a)*q;ring.append(bm.verts.new((x+u,y+v,t) if axis=='z' else (x+u,t,y+v) if axis=='y' else (t,x+u,y+v)))
        R.append(ring)
    for i in range(len(R)-1):
        for k in range(n):bm.faces.new((R[i][k],R[i][(k+1)%n],R[i+1][(k+1)%n],R[i+1][k]))
    if cap:bm.faces.new(R[0]);bm.faces.new(R[-1][::-1])
    return bm
def arc(cx,cy,r,a0,a1,n):return[(cx+math.cos(math.radians(a0+(a1-a0)*i/n))*r,cy+math.sin(math.radians(a0+(a1-a0)*i/n))*r) for i in range(n+1)]
def rib(y,z0,z1,step=.0100,w=.0212,mat=STEEL):
    """a sight rail: base and teeth"""
    obj(bprof([(z0,y),(z1,y),(z1,y+.004),(z0,y+.004)],w*.74),mat,.0004,1)
    z=z0+.001
    while z+.0055<z1:
        bm=bmesh.new();c=[(-w/2,.0055),(-w/2+.0022,.0038),(w/2-.0022,.0038),(w/2,.0055),(w/2-.0022,.0082),(-w/2+.0022,.0082)];a=[bm.verts.new((u,y+v,z)) for u,v in c];b=[bm.verts.new((u,y+v,z+.0052)) for u,v in c];bm.faces.new(a);bm.faces.new(b[::-1])
        for i in range(6):bm.faces.new((a[i],b[i],b[(i+1)%6],a[(i+1)%6]))
        obj(bm,mat,.0004,1);z+=step
def screw(x,y,z,r,side,mat=STEEL):
    s=side;obj(blathe([(x,r),(x+s*.0014,r),(x+s*.0014,r*.55),(x+s*.0002,r*.5)],18,y,z,'x'),mat,.0003,1)
# ================= handgun
part('pistol')
# frame: dust cover, guard, grip in one outline
g=math.radians(17);ca,sa=math.cos(g),math.sin(g);G=lambda u,v:(-.004+u*ca+v*sa,-.004+v*ca-u*sa) # u ahead, v up along the grip
fr=[(.137,.0075),(.137,.0265),(-.040,.0265),(-.046,.0225),(-.0415,.0165),(-.036,.0125)]+[G(-.0235,-.022),G(-.0265,-.044),G(-.0262,-.066),G(-.0275,-.094),G(-.030,-.1045),G(.0255,-.1045),G(.0225,-.094),G(.0205,-.070),G(.0225,-.050),G(.0215,-.030)]+[(.0215,-.0215),(.030,-.0268)]+[(.060,-.0268)]+arc(.0665,-.0175,.0098,-85,10,6)+[(.0745,.0015),(.086,.0075)]
fr2=[(.0285,-.0005),(.0275,-.0165),(.0335,-.0215),(.0600,-.0215)]+arc(.0645,-.0155,.0062,-80,5,4)+[(.0680,-.0010),(.0620,.0035),(.036,.0035)]
cut=[raw(bprof(fr2,.05))]+[raw(bbox(s*.0148,.0135,.112,.004,.0032,.05)) for s in(-1,1)]+[raw(bbox(0,.0082,z,.05,.0042,.0042)) for z in(.104,.116,.128)]
obj(bprof(fr,.0282),POLY,.0034,4,cut,50)
# palm swells and grip panels with a coarse grain
for s in(-1,1):
    pn=[G(-.0185,-.030),G(-.0205,-.060),G(-.0215,-.095),G(.0170,-.095),G(.0150,-.066),G(.0170,-.040),G(.0125,-.026)];obj(bprof(pn,.0036,s*.0148),RUBBER,.0014,3)
obj(bprof([G(-.031,-.1045),G(.028,-.1045),G(.0330,-.1125),G(-.033,-.1125)],.0300),POLY,.0018,3)
part('pistol_trigger');obj(bprof([(.0455,.006),(.0515,.006),(.0500,-.003),(.0475,-.0105),(.0500,-.0165),(.0470,-.0175),(.0430,-.0110),(.0435,-.002)],.0078),STEEL,.0010,2);part('pistol')
obj(bprof([(.012,.0175),(.040,.0175),(.043,.0205),(.040,.0232),(.012,.0225)],.0026,.0152),STEEL,.0005,2);obj(bbox(.0150,.0205,.0665,.0024,.0042,.0125),STEEL,.0006,2);obj(blathe([(.0140,.0046),(.0170,.0046),(.0172,.0040)],20,-.0105,.0265,'x'),STEEL,.0004,2)
for z,y in((-.0265,.0190),(.0745,.0150)):
    for s in(-1,1):screw(s*.0141,y,z,.0021,s)
obj(blathe([(-.012,.0040),(.105,.0040)],16,0,.0215),STEEL,0) # guide rod
obj(blathe([(.02,.0072),(.1405,.0070),(.1412,.0064),(.1412,.0047),(.120,.0046)],36,0,.0375,cap=False),BRIGHT,0,smooth=40);obj(blathe([(.118,.0046),(.1185,.001)],24,0,.0375),DARK,0)
obj(bprof([(.0265,.0300),(.0690,.0300),(.0690,.0500),(.0265,.0500)],.0182),BRIGHT,.0012,2) # chamber block seen in the port
part('pistol_slide')
W=.0262;sec=[(-W/2,.0272),(-W/2,.0455),(-W/2+.0052,.0535),(W/2-.0052,.0535),(W/2,.0455),(W/2,.0272)]
bm=bmesh.new();Z=[-.0465,.1385];A=[[bm.verts.new((u,v,z)) for u,v in sec] for z in Z];bm.faces.new(A[0]);bm.faces.new(A[1][::-1])
for i in range(6):bm.faces.new((A[0][i],A[1][i],A[1][(i+1)%6],A[0][(i+1)%6]))
cut=[raw(bbox(-.0072,.0500,.0480,.0200,.0220,.0400)),raw(blathe([(.05,.0079),(.15,.0079)],32,0,.0375)),raw(blathe([(.05,.0046),(.15,.0046)],20,0,.0215)),raw(bbox(0,.026,.045,.0202,.016,.150))]
for s in(-1,1):
    for k in range(7):cut.append(raw(bbox(s*(W/2+.0006),.0390,-.0390+k*.0046,.0040,.0300,.0021,rx=-.22)))
    for k in range(4):cut.append(raw(bbox(s*(W/2+.0006),.0390,.1080+k*.0046,.0040,.0300,.0021,rx=-.22)))
    cut.append(raw(bbox(s*(W/2+.0010),.0520,.045,.0062,.0062,.300,rz=s*-.55)))
obj(bm,STEEL,.0009,3,cut,40)
obj(bprof([(-.0400,.0530),(-.0235,.0530),(-.0255,.0600),(-.0345,.0600)],.0215),STEEL,.0007,2,[raw(bbox(0,.0592,-.030,.0036,.0050,.03))]);obj(bprof([(.1235,.0530),(.1330,.0530),(.1330,.0592),(.1280,.0592)],.0036),STEEL,.0004,2)
for s in(-1,1):obj(blathe([(-.0349,.0010),(-.0344,.0010)],14,s*.0056,.0572),WHITE,0)
obj(blathe([(.1262,.0012),(.1279,.0012)],14,0,.0572),RED,0);obj(bbox(-.0128,.0440,.0290,.0012,.0050,.0150),STEEL,.0003,1);obj(blathe([(-.0470,.0062),(-.0464,.0064)],24,0,.0400),STEEL,.0002,1)
# ================= rifle
part('rifle')
RY=.0560 # height of the bore
obj(blathe([(-.078,.0165),(-.076,.0178),(.158,.0178),(.160,.0165)],44,0,RY),STEEL,.0006,2,[raw(bbox(-.012,RY+.004,.055,.03,.018,.084)),raw(blathe([(-.09,.0112),(.10,.0112)],28,0,RY))],35)
rib(RY+.0172,-.066,.196)
# barrel: heavy, fluted, with a brake
obj(blathe([(.150,.0166),(.205,.0162),(.225,.0140),(.655,.0112),(.657,.0098)],48,0,RY),STEEL,.0004,1,[raw(blathe([(.262,.0001),(.272,.0044),(.628,.0040),(.640,.0001)],14,math.cos(k*pi/3+.52)*.0152,RY+math.sin(k*pi/3+.52)*.0152)) for k in range(6)],30)
obj(blathe([(.652,.0118),(.655,.0150),(.728,.0150),(.732,.0136),(.732,.0062),(.700,.0060)],40,0,RY,cap=False),STEEL,.0006,2,[raw(bbox(0,RY+.0020,z,.05,.0150,.0098,rx=-.0)) for z in(.6740,.6910,.7080)],30);obj(blathe([(.699,.0062),(.6995,.0005)],20,0,RY),DARK,0);obj(blathe([(.660,.0070),(.728,.0070)],20,0,RY),DARK,0)
# chassis
body=[(-.070,.0405),(.150,.0405),(.205,.0425),(.455,.0425),(.468,.0360),(.468,.0160),(.448,.0085),(.170,.0050),(.150,-.0060),(.066,-.0060),(.060,.0005),(-.030,.0005),(-.046,.0080),(-.070,.0170)]
cut=[raw(bbox(s*.024,.0255,z,.016,.0076,.034)) for s in(-1,1) for z in(.225,.275,.325,.375,.425)]+[raw(bbox(0,.006,z,.0076,.016,.034)) for z in(.275,.325,.375)]+[raw(bbox(-.02,.044,.055,.03,.012,.088))]
obj(bprof(body,.0440),PAINT,.0042,4,cut,45)
obj(bprof([(.205,.0405),(.462,.0405),(.462,.0480),(.205,.0480)],.0350),PAINT,.0030,3)
obj(bprof([(.078,-.0040),(.142,-.0040),(.150,-.0600),(.088,-.0640)],.0250),STEEL,.0022,3,[raw(bbox(s*.0140,-.036,.096+k*.0125,.0032,.040,.0042,rx=.06)) for s in(-1,1) for k in range(4)]);obj(bprof([(.085,-.0615),(.154,-.0575),(.155,-.0665),(.087,-.0708)],.0285),POLY,.0020,3)
# guard and trigger
gd=[(-.020,.0020),(-.0170,-.0210),(-.0080,-.0262),(.0480,-.0262),(.0660,-.0215),(.0740,-.0020),(.0690,-.0020),(.0615,-.0180),(.0460,-.0218),(-.0060,-.0218),(-.0125,-.0185),(-.0150,.0020)];obj(bprof(gd,.0135),PAINT,.0014,2)
part('rifle_trigger');obj(bprof([(.0170,.004),(.0235,.004),(.0225,-.005),(.0190,-.0120),(.0205,-.0195),(.0175,-.0200),(.0140,-.0120),(.0150,-.002)],.0070),BRIGHT,.0009,2);part('rifle')
# pistol grip
q=math.radians(14);cb,sb=math.cos(q),math.sin(q);H=lambda u,v:(-.034+u*cb+v*sb,.0030+v*cb-u*sb)
obj(bprof([H(-.0220,.002),H(-.0255,-.022),H(-.0235,-.050),H(-.0265,-.092),H(-.0265,-.1040),H(.0270,-.1040),H(.0250,-.088),H(.0215,-.066),H(.0245,-.046),H(.0205,-.026),H(.0220,.002)],.0310),RUBBER,.0062,5,smooth=60);obj(bprof([H(-.0275,-.1030),H(.0280,-.1030),H(.0275,-.1080),H(-.0270,-.1080)],.0300),POLY,.0015,2)
# stock: spine, frame with a window in it, cheek rest, butt pad
stk=[(-.066,.0395),(-.066,.0150),(-.110,.0110),(-.160,-.0080),(-.230,-.0400),(-.318,-.0560),(-.318,.0420),(-.110,.0430)];win=[(-.140,.0140),(-.185,-.0040),(-.262,-.0310),(-.292,-.0340),(-.292,.0180),(-.150,.0220)]
obj(bprof(stk,.0330),PAINT,.0040,4,[raw(bprof(win,.08))],45);obj(bprof([(-.140,.0500),(-.278,.0500),(-.286,.0560),(-.282,.0700),(-.150,.0700),(-.136,.0620)],.0360),RUBBER,.0070,5,smooth=60)
for z in(-.175,-.245):obj(blathe([(.034,.0052),(.056,.0052)],20,0,z,'y'),STEEL,.0004,1);
obj(blathe([(.0155,.0100),(.0230,.0100),(.0240,.0090)],36,.0310,-.210,'x',lob=lambda k:1 if k%3 else .93),STEEL,.0004,1)
obj(bprof([(-.316,-.0580),(-.324,-.0600),(-.344,-.0580),(-.349,-.0300),(-.346,.0040),(-.349,.0340),(-.344,.0500),(-.324,.0520),(-.316,.0500)],.0390),RUBBER,.0050,4,smooth=55);obj(bbox(0,-.004,-.3195,.041,.100,.0034),STEEL,.0008,2)
obj(blathe([(-.0165,.0125),(-.0175,.0135),(-.0205,.0135),(-.0210,.0125)],32,.0230,-.092,'x'),STEEL,.0004,1)
# folded two-legged stand
obj(bprof([(.402,.0060),(.452,.0060),(.450,-.0070),(.408,-.0070)],.0300),STEEL,.0018,2)
for s in(-1,1):
    P=[(.0,.0060),(.175,.0056),(.176,.0048),(.225,.0048),(.226,.0082),(.246,.0086),(.249,.0060)];bm=blathe(P,22,0,0);bmesh.ops.transform(bm,matrix=Matrix.Translation((s*.0185,-.0060,.440))@Matrix.Rotation(s*.055,4,'Y')@Matrix.Rotation(.035,4,'X')@Matrix.Rotation(pi,4,'Y'),verts=bm.verts);obj(bm,STEEL,.0004,1);obj(blathe([(s*.0120,.0080),(s*.0250,.0080)],24,-.0040,.436,'x'),STEEL,.0008,2)
# scope and rings
SY=RY+.0172+.0082+.0270
obj(blathe([(-.128,.0205),(-.126,.0222),(-.098,.0222),(-.090,.0215),(-.062,.0170),(-.054,.0152),(.070,.0152),(.092,.0190),(.128,.0290),(.134,.0300),(.186,.0300),(.188,.0288),(.188,.0268),(.176,.0262)],56,0,SY,cap=False),STEEL,.0005,2,smooth=30)
obj(blathe([(-.128,.0205),(-.128,.0185),(-.118,.0180)],56,0,SY,cap=False),STEEL,0,smooth=30);obj(blathe([(-.119,.0182),(-.1195,.0120),(-.1200,.0004)],48,0,SY,cap=False),GLASS,0,smooth=80);obj(blathe([(.1770,.0265),(.1790,.0160),(.1800,.0004)],56,0,SY,cap=False),GLASS,0,smooth=80);obj(blathe([(-.113,.0231),(-.101,.0231)],60,0,SY,lob=lambda k:1 if k%3 else .955),RUBBER,.0003,1)
obj(bprof([(-.004,SY-.0175),(.034,SY-.0175),(.034,SY+.0175),(-.004,SY+.0175)],.0350),STEEL,.0040,3)
KN=lambda k:1 if k%4<2 else .955
obj(blathe([(SY+.0165,.0110),(SY+.0190,.0140),(SY+.0205,.0145),(SY+.0355,.0145),(SY+.0375,.0132)],64,0,.015,'y',lob=KN),STEEL,.0003,1);obj(blathe([(SY+.0374,.0112),(SY+.0382,.0106)],32,0,.015,'y'),STEEL,.0002,1);obj(blathe([(.0165,.0110),(.0190,.0136),(.0320,.0136),(.0338,.0124)],64,SY,.015,'x',lob=KN),STEEL,.0003,1);obj(blathe([(-.0165,.0110),(-.0190,.0130),(-.0270,.0130),(-.0284,.0118)],64,SY,.015,'x',lob=KN),STEEL,.0003,1)
for z in(-.040,.056):
    obj(blathe([(z-.0105,.0196),(z+.0105,.0196)],44,0,SY),STEEL,.0012,2);obj(bprof([(z-.0105,RY+.0205),(z+.0105,RY+.0205),(z+.0105,SY-.006),(z-.0105,SY-.006)],.0270),STEEL,.0016,2)
    for s in(-1,1):
        obj(bbox(s*.0205,SY,z,.0070,.0110,.0200),STEEL,.0010,2)
        for u in(-.0056,.0056):obj(blathe([(SY+.0050,.0024),(SY+.0068,.0024),(SY+.0068,.0013),(SY+.0055,.0012)],16,s*.0206,z+u,'y'),BRIGHT,0)
    obj(blathe([(-.0135,.0050),(-.0205,.0050)],6,RY+.0232,z,'x'),STEEL,.0004,1)
for z,y in((-.052,.0290),(.030,.0290),(.176,.0290)):
    for s in(-1,1):screw(s*.0220,y,z,.0034,s)
part('rifle_bolt')
obj(blathe([(-.112,.0085),(-.110,.0128),(-.082,.0132),(-.080,.0105),(.094,.0105),(.096,.0096)],40,0,RY,lob=None),BRIGHT,.0004,1,[raw(blathe([(-.050,.0002),(-.042,.0030),(.074,.0030),(.082,.0002)],10,math.cos(k*pi/4)*.0115,RY+math.sin(k*pi/4)*.0115)) for k in range(8)],30)
P=[(0,.0060),(.010,.0050),(.030,.0044),(.044,.0050),(.0475,.0092),(.0540,.0112),(.0630,.0112),(.0690,.0088),(.0705,.004)];bm=blathe(P,28);bmesh.ops.transform(bm,matrix=Matrix.Translation((-.0095,RY-.002,-.0690))@Matrix.Rotation(math.radians(-90),4,'Y')@Matrix.Rotation(math.radians(30),4,'X'),verts=bm.verts);obj(bm,STEEL,.0004,1,smooth=40)
part('case');obj(blathe([(-.0098,.0048),(-.0093,.0050),(-.0083,.0050),(-.0080,.0042),(-.0070,.0042),(-.0064,.0048),(.0095,.0047),(.0096,.0040),(.006,.0040)],18,cap=False),BRIGHT,0,smooth=30);obj(blathe([(-.0098,.0048),(-.0098,.0002)],18,cap=False),BRIGHT,0)
# ================= out
allv={n:[] for n in('pistol','rifle')}
def tree(names):
    V=[];F=[]
    for n in names:
        for e in parts[n]:
            o=len(V);V+= [v.co.copy() for v in e.vertices];F+=[[o+i for i in p.vertices] for p in e.polygons]
    return BVHTree.FromPolygons(V,F)
rng=np.random.default_rng(1);D=rng.normal(size=(40,3));D/=np.linalg.norm(D,axis=1)[:,None];head={};blob=b''
for fam in('pistol','rifle','case'):
    names=[n for n in parts if n.startswith(fam)];T=tree(names)
    for n in names:
        P=[];N=[];M=[];Wr=[];K={};I=[]
        for e in parts[n]:
            bm=bmesh.new();bm.from_mesh(e);bm.free()
            e.calc_loop_triangles();cn=e.corner_normals
            for t in e.loop_triangles:
                mi=e.polygons[t.polygon_index].material_index
                for li,vi in zip(t.loops,t.vertices):
                    c=e.vertices[vi].co;nn=cn[li].vector;k=(round(c.x*40000),round(c.y*40000),round(c.z*40000),round(nn.x*60),round(nn.y*60),round(nn.z*60),mi)
                    if k not in K:K[k]=len(P);P.append(c[:]);N.append(nn[:]);M.append(mi%9);Wr.append(255 if mi>8 else 0)
                    I.append(K[k])
        P=np.array(P);N=np.array(N);ao=np.ones(len(P))
        if fam!='case':
            for i in range(len(P)):
                p=Vector(P[i]+N[i]*.0006);h=0;w=0
                for d in D:
                    c=float(d@N[i])
                    if c<=.05:continue
                    w+=c;r=T.ray_cast(p,Vector(d),.045)
                    if r[0] is not None:h+=c*(1-r[3]/.045)**.6
                ao[i]=1-h/max(w,1e-6)
        rec=[]
        for a in(np.round(P*20000).astype('<i2'),np.clip(np.round(N*127),-127,127).astype('i1'),np.array(M,'u1'),np.array(Wr,'u1'),np.clip(ao*255,0,255).astype('u1'),np.array(I,'<u2' if len(P)<65536 else '<u4')):
            blob+=b'\0'*(-len(blob)%4);rec.append(len(blob));blob+=a.tobytes()
        head[n]=[len(P),len(I)]+rec;print(n,len(P),'points',len(I)//3,'triangles',P.min(0).round(3),P.max(0).round(3))
h=json.dumps(head).encode();h+=b' '*(-len(h)%4);open(OUT+'/guns.bin','wb').write(len(h).to_bytes(4,'little')+h+blob);print('bytes',len(blob))
