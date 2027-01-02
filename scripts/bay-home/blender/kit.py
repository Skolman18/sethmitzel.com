"""Small tools for building the house in Blender. Feet in, metres out.
u: across the house from the party wall. v: back from the left garage door. h: up from the garage floor."""
import bpy,bmesh,math,random,json
from mathutils import Vector,Matrix,noise
F=.3048;pi=math.pi
for o in list(bpy.data.objects):bpy.data.objects.remove(o)
mats={};parts={'in':[],'out':[]};where=['in'];moving={}
solid=[]   # what you bump into: [u0,u1,v0,v1,h0,h1] in metres
def mat(n):
    if n not in mats:mats[n]=bpy.data.materials.new(n)
    return mats[n]
def put(bm,m,bevel=0,seg=2,smooth=False,M=None,angle=35):
    """bm into the house as one piece. m: one material, or a function of a face"""
    if bevel:
        e=[q for q in bm.edges if len(q.link_faces)==2 and q.calc_face_angle(0)>math.radians(25)]
        if e:bmesh.ops.bevel(bm,geom=e,offset=bevel,segments=seg,profile=.7,affect='EDGES',clamp_overlap=True)
    if M is not None:bmesh.ops.transform(bm,matrix=M,verts=bm.verts)
    me=bpy.data.meshes.new('p');names=[]
    bm.faces.ensure_lookup_table();bm.normal_update()
    for f in bm.faces:
        n=m(f) if callable(m) else m
        if n not in names:names.append(n)
        f.material_index=names.index(n);f.smooth=bool(smooth or bevel)
    bm.to_mesh(me);bm.free()
    for n in names:me.materials.append(mat(n))
    if smooth or bevel:me.set_sharp_from_angle(angle=math.radians(angle))
    o=bpy.data.objects.new('p',me);bpy.context.scene.collection.objects.link(o);parts.setdefault(where[-1],[]).append(o);return o
def cube(x0,x1,y0,y1,z0,z1):
    bm=bmesh.new();bmesh.ops.create_cube(bm,size=1);bmesh.ops.transform(bm,matrix=Matrix.Translation(((x0+x1)/2,(y0+y1)/2,(z0+z1)/2))@Matrix.Diagonal((abs(x1-x0),abs(y1-y0),abs(z1-z0),1)),verts=bm.verts);return bm
def box(m,u0,u1,v0,v1,h0,h1,b=0,hit=False,M=None,seg=2):
    """feet. b: rounded edge in metres"""
    if hit:block(u0,u1,v0,v1,h0,h1)
    return put(cube(u0*F,u1*F,v0*F,v1*F,h0*F,h1*F),m,b,seg,M=M)
class smaller:
    """everything made inside is shrunk about a point on the floor (feet), so there is more room to walk round it"""
    def __init__(s,k,u,v,h,lamps=None):s.k,s.c,s.l=k,(u,v,h),lamps
    def __enter__(s):s.n={p:len(L) for p,L in parts.items()};s.s=len(solid);s.m=len(s.l or[])
    def __exit__(s,*e):
        k=s.k;t=Matrix.Translation(Vector(s.c)*F);M=t@Matrix.Scale(k,4)@t.inverted()
        for p,L in parts.items():
            for o in L[s.n.get(p,0):]:o.data.transform(M)
        for q in solid[s.s:]:
            for i in range(6):c=(s.c[i//2] if i<4 else s.c[2])*F;q[i]=round(c+(q[i]-c)*k,3)
        for i in range(s.m,len(s.l or[])):q=s.l[i];s.l[i]=(*[c+(x-c)*k for x,c in zip(q,s.c)],*q[3:])
level=[0]   # the floor that furniture stands on
def block(u0,u1,v0,v1,h0=None,h1=None):
    if h0 is None:h0,h1=level[0]-.2,level[0]+(9 if not level[0] else 7)
    solid.append([round(q*F,3) for q in(min(u0,u1),max(u0,u1),min(v0,v1),max(v0,v1),h0,h1)])
def turn(u,v,a,h=0):
    """spin about a point, degrees, seen from above"""
    p=Vector((u*F,v*F,h*F));return Matrix.Translation(p)@Matrix.Rotation(math.radians(a),4,'Z')@Matrix.Translation(-p)
def cyl(m,u,v,h0,h1,r,r1=None,n=24,axis='z',b=0,M=None):
    """r in feet. axis x or y: h0,h1 run along it and (u,v) are the other two"""
    bm=bmesh.new();bmesh.ops.create_cone(bm,cap_ends=True,segments=n,radius1=r*F,radius2=(r if r1 is None else r1)*F,depth=abs(h1-h0)*F);c=(h0+h1)/2
    R={'z':Matrix.Translation((u*F,v*F,c*F)),'x':Matrix.Translation((c*F,u*F,v*F))@Matrix.Rotation(pi/2,4,'Y'),'y':Matrix.Translation((u*F,c*F,v*F))@Matrix.Rotation(-pi/2,4,'X')}[axis]
    bmesh.ops.transform(bm,matrix=R,verts=bm.verts);return put(bm,m,b,2,True,M)
def lathe(m,u,v,P,n=32,M=None,sx=1,sy=1):
    """P: (radius, height) in feet from the bottom up"""
    bm=bmesh.new();R=[]
    for r,h in P:R.append([bm.verts.new(((u+r*sx*math.cos(i/n*2*pi))*F,(v+r*sy*math.sin(i/n*2*pi))*F,h*F)) for i in range(n)])
    for a,b in zip(R,R[1:]):
        for i in range(n):bm.faces.new((a[i],a[(i+1)%n],b[(i+1)%n],b[i]))
    for r,f in((R[0],-1),(R[-1],1)):
        try:bm.faces.new(r[::f])
        except ValueError:pass
    bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-5);return put(bm,m,0,0,True,M)
def pipe(m,P,r,n=10,M=None):
    """a round bar through points (feet)"""
    bm=bmesh.new();P=[Vector(p)*F for p in P];R=[];up=None
    for i,p in enumerate(P):
        d=((P[min(i+1,len(P)-1)]-P[i]).normalized()+(P[i]-P[max(i-1,0)]).normalized());d=d.normalized() if d.length>1e-6 else Vector((0,0,1))
        a=(up-d*up.dot(d)).normalized() if up and (up-d*up.dot(d)).length>1e-4 else d.orthogonal().normalized();up=a;c=d.cross(a);R.append([bm.verts.new(p+(a*math.cos(k/n*2*pi)+c*math.sin(k/n*2*pi))*r*F) for k in range(n)])
    for a,b in zip(R,R[1:]):
        for k in range(n):bm.faces.new((a[k],a[(k+1)%n],b[(k+1)%n],b[k]))
    bm.faces.new(R[0][::-1]);bm.faces.new(R[-1]);return put(bm,m,0,0,True,M)
def poly(m,P,h0,h1,b=0,M=None):
    """a flat shape (feet, seen from above) with thickness"""
    bm=bmesh.new();a=[bm.verts.new((x*F,y*F,h0*F)) for x,y in P];c=[bm.verts.new((x*F,y*F,h1*F)) for x,y in P];n=len(P)
    bm.faces.new(a[::-1]);bm.faces.new(c)
    for i in range(n):bm.faces.new((a[i],a[(i+1)%n],c[(i+1)%n],c[i]))
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces);return put(bm,m,b,2,M=M)
def prof(m,P,a0,a1,axis='x',b=0,M=None):
    """an outline (feet) pulled along an axis. x: P is (v,h). y: P is (u,h)"""
    bm=bmesh.new();k=lambda t,p:bm.verts.new((t*F,p[0]*F,p[1]*F) if axis=='x' else (p[0]*F,t*F,p[1]*F));A=[k(a0,p) for p in P];B=[k(a1,p) for p in P];n=len(P);bm.faces.new(A);bm.faces.new(B[::-1])
    for i in range(n):bm.faces.new((A[i],B[i],B[(i+1)%n],A[(i+1)%n]))
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces);return put(bm,m,b,2,M=M)
def quad(m,*P):
    bm=bmesh.new();bm.faces.new([bm.verts.new(Vector(p)*F) for p in P]);return put(bm,m)
def soft(m,u0,u1,v0,v1,h0,h1,puff=.04,seed=0,M=None,cuts=5,r=.28):
    """a cushion: full in the middle, tucked at the edges, never quite even"""
    bm=bmesh.new();bmesh.ops.create_cube(bm,size=2);bmesh.ops.subdivide_edges(bm,edges=bm.edges,cuts=cuts,use_grid_fill=True);S=Vector(((u1-u0)/2,(v1-v0)/2,(h1-h0)/2));C=Vector(((u0+u1)/2,(v0+v1)/2,(h0+h1)/2));mn=min(S)
    for q in bm.verts:
        p=q.co.copy();w=Vector([S[i]*p[i] for i in range(3)]);k=mn*min(.95,r*2);c=Vector([max(-(S[i]-k),min(S[i]-k,w[i])) for i in range(3)]);d=w-c
        if d.length>1e-6:d=d.normalized()*k
        w=c+d;e=1-max(abs(p.x),abs(p.y))**4;w.z+=math.copysign(1,p.z)*puff*e*(abs(p.z)>.5);w+=Vector((1,1,1))*.012*noise.noise(w*2.3+Vector((seed*7.1,seed,0)));q.co=(C+w)*F
    return put(bm,m,0,0,True,M,80)
# --- walls. Holes are left open, so nothing is cut and every face stays clean
def wall(run,at,a0,a1,h0,h1,t,A,B,holes=(),hit=True,end=None):
    """run 'u': a wall along u at v=at, 'v': along v at u=at. A: the side toward less, B: toward more. holes: (a0,a1,h0,h1)"""
    lo,hi=at-t/2,at+t/2;ends=end or A;cut=sorted({a0,a1,*[q for h in holes for q in h[:2]]})
    def piece(x0,x1,z0,z1):
        if x1-x0<1e-4 or z1-z0<1e-4:return
        bm=cube(x0*F,x1*F,lo*F,hi*F,z0*F,z1*F) if run=='u' else cube(lo*F,hi*F,x0*F,x1*F,z0*F,z1*F);ax=1 if run=='u' else 0
        put(bm,lambda f:(A if f.normal[ax]<-.5 else B if f.normal[ax]>.5 else ends))
        if hit:(block(x0,x1,lo,hi,z0,z1) if run=='u' else block(lo,hi,x0,x1,z0,z1))
    for x0,x1 in zip(cut,cut[1:]):
        H=sorted([(h[2],h[3]) for h in holes if h[0]<=x0+1e-6 and h[1]>=x1-1e-6]);z=h0
        for p,q in H:piece(x0,x1,z,p);z=q
        piece(x0,x1,z,h1)
def P3(run,a,d,h):return(a,d,h) if run=='u' else(d,a,h)
def face(m,run,side,d,a0,a1,h0,h1):
    """one flat piece that looks to the given side"""
    P=[P3(run,a0,d,h0),P3(run,a1,d,h0),P3(run,a1,d,h1),P3(run,a0,d,h1)];n=(Vector(P[1])-Vector(P[0])).cross(Vector(P[2])-Vector(P[0]));return quad(m,*(P if n[1 if run=='u' else 0]*side>0 else P[::-1]))
def strip(m,run,d0,d1,a0,a1,h0,h1,b=.003):
    return box(m,a0,a1,d0,d1,h0,h1,b) if run=='u' else box(m,d0,d1,a0,a1,h0,h1,b)
def base(run,at,side,a0,a1,h,holes=()):
    """white baseboard, 4 1/4 inches, on one side of a wall, stopping at doors"""
    c=sorted([(q[0],q[1]) for q in holes if q[2]<=h+.02]);x=a0;s=side
    for p,q in c+[(a1,a1)]:
        if p-x>.05:strip('trim',run,at,at+s*.045,x,p,h,h+.36,.004)
        x=max(x,q+.0)
def casing(run,at,side,hole,sill=False,w=.25):
    """flat white trim round a door or window on one side of a wall"""
    a,b,c,d=hole;s=side*.055
    strip('trim',run,at,at+s,a-w,a,c if not sill else c-w,d+w);strip('trim',run,at,at+s,b,b+w,c if not sill else c-w,d+w);strip('trim',run,at,at+s,a,b,d,d+w)
    if sill:strip('trim',run,at,at+s,a,b,c-w,c)
def jamb(run,at,t,hole,bottom=False):
    a,b,c,d=hole;lo,hi=at-t/2-.01,at+t/2+.01
    strip('trim',run,lo,hi,a,a+.06,c,d,0);strip('trim',run,lo,hi,b-.06,b,c,d,0);strip('trim',run,lo,hi,a,b,d-.06,d,0)
    if bottom:strip('trim',run,lo,hi,a,b,c,c+.06,0)
def door(u,v,w,h0,yaw,flip=1,m='door',panels=5,knob=True,hh=6.67,metal='nickel'):
    """a leaf hung at u,v. yaw 0 lies along +u. Five flat panels one over the other, like every door upstairs, or six for the front"""
    t=.115;M=turn(u,v,yaw);box(m,u,u+w,v-t/2,v+t/2,h0+.03,h0+hh,.003,M=M)
    L=[(.42,w-.42,.55+i*1.19,.55+i*1.19+.93) for i in range(5)] if panels==5 else [(a,b,c,d) for a,b in((.38,w/2-.14),(w/2+.14,w-.38)) for c,d in((.55,2.3),(2.75,4.85),(5.25,6.2))] if panels!=2 else [(.4,w-.4,.6,2.5),(.4,w-.4,2.95,6.15)]
    for a,b,c,d in L:
        for s in(-1,1):
            f=v+s*t/2
            # the panel lies a little deeper inside a sloped edge
            bm=bmesh.new();k=.09;o=[(a,c),(b,c),(b,d),(a,d)];i=[(a+k,c+k),(b-k,c+k),(b-k,d-k),(a+k,d-k)];O=[bm.verts.new(((u+x)*F,(f+s*.004)*F,(h0+z)*F)) for x,z in o];I=[bm.verts.new(((u+x)*F,(f+s*.030)*F,(h0+z)*F)) for x,z in i]
            J=[bm.verts.new(((u+x+(k*.5 if x<(a+b)/2 else -k*.5))*F,(f+s*.006)*F,(h0+z+(k*.5 if z<(c+d)/2 else -k*.5))*F)) for x,z in i]
            for A,B in((O,I),(I,J)):
                for n in range(4):bm.faces.new((A[n],A[(n+1)%4],B[(n+1)%4],B[n]))
            bm.faces.new(J);bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
            if sum((q.normal.y*s) for q in bm.faces)<0:bmesh.ops.reverse_faces(bm,faces=bm.faces)
            put(bm,m,M=M)
    if knob:
        for s in(-1,1):
            x=u+w-.23;z=h0+3.02;y=v+s*t/2
            bm=bmesh.new();bmesh.ops.create_uvsphere(bm,u_segments=18,v_segments=12,radius=.095*F);bmesh.ops.transform(bm,matrix=Matrix.Translation((x*F,(y+s*.17)*F,z*F))@Matrix.Diagonal((1,.72,1,1)),verts=bm.verts);put(bm,metal,0,0,True,M)
            pipe(metal,[(x,y,z),(x,y+s*.012,z),(x,y+s*.03,z)],.105,18,M);pipe(metal,[(x,y,z),(x,y+s*.15,z)],.036,10,M)
    for z in(.7,3.4,6.1):box(metal,u-.02,u+.03,v-t/2-.02,v+t/2+.02,h0+z,h0+z+.3,0,M=M)
def outlet(run,at,side,a,h=1.3,m='plate',sw=0):
    strip(m,run,at,at+side*.02,a-.115,a+.115,h-.19,h+.19,.004)
    for q in((-.085,.085) if not sw else(0,)):strip('slot' if not sw else 'plate',run,at+side*.02,at+side*(.032 if not sw else .05),a-(.05 if not sw else .05),a+.05,h+q-(.05 if not sw else .1),h+q+(.05 if not sw else .1),0)
def window(run,at,t,hole,out,n=1,blind=None,inside='trim',mull=True,tilt=24):
    """a white vinyl window in an open hole. out: which way is outdoors. blind: how far down, 0 to 1"""
    a,b,c,d=hole;jamb(run,at,t,hole,True);f=at+out*(t/2-.16)
    fr=.13
    for x0,x1,z0,z1 in((a,a+fr,c,d),(b-fr,b,c,d),(a,b,c,c+fr),(a,b,d-fr,d)):strip('vinyl',run,f-.1,f+.1,x0,x1,z0,z1,.004)
    k=(b-a)/n
    for i in range(1,n):strip('vinyl',run,f-.09,f+.09,a+i*k-.09,a+i*k+.09,c,d,.004)
    for i in range(n):
        x0,x1=a+i*k+.1,a+(i+1)*k-.1;e=f+(.03 if i%2 else -.03)*out
        for p,q,r,s in((x0,x0+.1,c+.1,d-.1),(x1-.1,x1,c+.1,d-.1),(x0,x1,c+.1,c+.2),(x0,x1,d-.2,d-.1)):strip('vinyl',run,e-.05,e+.05,p,q,r,s,.003)
        g=[P3(run,x0+.1,e,c+.2),P3(run,x1-.1,e,c+.2),P3(run,x1-.1,e,d-.2),P3(run,x0+.1,e,d-.2)];quad('glass',*g)
    if blind is not None:
        y=at-out*(t/2-.10);strip('blind',run,y-.11,y+.11,a+.05,b-.05,d-.24,d-.03,.004);z=d-.3;end=d-.3-(d-c-.45)*blind
        while z>end:
            bm=cube((a+.08)*F,(b-.08)*F,(y-.083)*F,(y+.083)*F,(z-.006)*F,(z+.006)*F) if run=='u' else cube((y-.083)*F,(y+.083)*F,(a+.08)*F,(b-.08)*F,(z-.006)*F,(z+.006)*F)
            ce=Vector(P3(run,(a+b)/2,y,z))*F;put(bm,'blind',M=Matrix.Translation(ce)@Matrix.Rotation(math.radians(tilt)*(out if run=='u' else -out),4,'X' if run=='u' else 'Y')@Matrix.Translation(-ce));z-=.145
        strip('blind',run,y-.085,y+.085,a+.08,b-.08,z+.02,z+.1,.004)
        for x in(a+.45,b-.45):
            for q in(-.08,.08):pipe('blind',[P3(run,x,y+q,z),P3(run,x,y+q,d-.2)],.006,4)
def can(u,v,h):cyl('trim',u,v,h-.03,h+.0,.27,.27,28);cyl('bulb',u,v,h-.046,h-.02,.2,.2,24);lamps.append((u,v,h-.06,-1.5))
lamps=[]
def vent(u0,u1,v0,v1,h,m='vent'):
    box(m,u0,u1,v0,v1,h,h+.02,.002)
    n=max(4,int(max(u1-u0,v1-v0)/.07))
    for i in range(n):
        if u1-u0>v1-v0:x=u0+.06+(u1-u0-.12)*i/(n-1);box('slot',x-.012,x+.012,v0+.05,v1-.05,h+.02,h+.032)
        else:y=v0+.06+(v1-v0-.12)*i/(n-1);box('slot',u0+.05,u1-.05,y-.012,y+.012,h+.02,h+.032)
