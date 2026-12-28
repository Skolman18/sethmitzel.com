# Cars and people for the realistic look, built from numbers in Blender (pip install bpy). python models.py <out.bin>
# Each model is one mesh. u says what a part is: 0 paint or shirt (tinted per car or person), 1 glass, 2 black trim, 3 chrome, 4 tire, 5 tail light, 6 head light, 7 plain color
import bpy,bmesh,json,math,random,sys
import numpy as np
from mathutils import Vector as V,Matrix
OUT=[];C=bpy.context
def reset():bpy.ops.wm.read_factory_settings(use_empty=True)
def link(me,n='o'):o=bpy.data.objects.new(n,me);bpy.context.scene.collection.objects.link(o);return o
def bake(o,ang=38):
    d=bpy.context.evaluated_depsgraph_get();e=o.evaluated_get(d);me=bpy.data.meshes.new_from_object(e);me.transform(o.matrix_world);b=bmesh.new();b.from_mesh(me);bmesh.ops.triangulate(b,faces=b.faces);b.to_mesh(me);b.free();me.set_sharp_from_angle(angle=math.radians(ang));me.update();return me
class Part:
    def __init__(s):s.P=[];s.N=[];s.C=[];s.I=[]
    def add(s,me,ids,cols=None):
        """ids and cols: one value, or a function of (face centre, normal, material index)"""
        cn=me.corner_normals
        for f in me.polygons:
            i=ids(f) if callable(ids) else ids;c=(cols(f) if callable(cols) else cols) or (1,1,1)
            for l in f.loop_indices:p=me.vertices[me.loops[l].vertex_index].co;n=cn[l].vector;s.P.append((p.x,p.z,p.y));s.N.append((n.x,n.z,n.y));s.C.append(c);s.I.append(i)
    def out(s,name):
        P=np.array(s.P,np.float32).reshape(-1,3,3)[:,::-1].reshape(-1,3);N=np.array(s.N,np.float32).reshape(-1,3,3)[:,::-1].reshape(-1,3);K=np.array(s.C,np.float32).reshape(-1,3,3)[:,::-1].reshape(-1,3);I=np.array(s.I,np.float32)
        r=np.concatenate([np.round(P*2000),np.round(N*120),np.round(K*255),I[:,None]],1).astype(np.int32);u,ix=np.unique(r,axis=0,return_inverse=True);OUT.append((name,u,ix.reshape(-1)));print(name,'tris',len(ix)//3,'verts',len(u),'box',P.min(0).round(2),P.max(0).round(2))
def far(p,name,ratio):
    """a light copy for a distance"""
    P=np.array(p.P)[:,[0,2,1]];n=len(P)//3;K=np.array(p.C).reshape(-1,3,3)[:,0].round(3);I=np.array(p.I).reshape(-1,3)[:,0];key=np.concatenate([I[:,None],K],1);u,ix=np.unique(key,axis=0,return_inverse=True);ix=ix.reshape(-1)
    me=bpy.data.meshes.new('far');me.from_pydata([tuple(map(float,q)) for q in P],[],[(i*3,i*3+1,i*3+2) for i in range(n)])
    for q in u:me.materials.append(bpy.data.materials.new('k'))
    for f,k in zip(me.polygons,ix):f.material_index=int(k)
    b=bmesh.new();b.from_mesh(me);bmesh.ops.remove_doubles(b,verts=b.verts,dist=.004);b.to_mesh(me);b.free();o=link(me);d=o.modifiers.new('d','DECIMATE');d.ratio=ratio;q=Part();q.add(bake(o,50),lambda f:int(u[f.material_index][0]),lambda f:tuple(u[f.material_index][1:]));q.out(name)
def box(x,y,z,w,l,h,bev=.01,rx=0,ry=0,rz=0,seg=1):
    b=bmesh.new();bmesh.ops.create_cube(b,size=1);bmesh.ops.scale(b,vec=(w,l,h),verts=b.verts)
    if bev:bmesh.ops.bevel(b,geom=b.edges[:],offset=min(bev,w*.45,l*.45,h*.45),segments=seg,profile=.6,affect='EDGES')
    me=bpy.data.meshes.new('b');b.to_mesh(me);b.free();me.transform(Matrix.Translation((x,y,z))@Matrix.Rotation(rz,4,'Z')@Matrix.Rotation(rx,4,'X')@Matrix.Rotation(ry,4,'Y'));return bake(link(me))
def cyl(x,y,z,r,w,n=28,bev=.02,axis='X'):
    b=bmesh.new();bmesh.ops.create_cone(b,cap_ends=True,segments=n,radius1=r,radius2=r,depth=w)
    if bev:bmesh.ops.bevel(b,geom=[e for e in b.edges if len(e.link_faces)==2 and any(len(f.verts)>4 for f in e.link_faces)],offset=bev,segments=1,affect='EDGES')
    me=bpy.data.meshes.new('c');b.to_mesh(me);b.free()
    if axis=='X':me.transform(Matrix.Rotation(math.pi/2,4,'Y'))
    me.transform(Matrix.Translation((x,y,z)));return bake(link(me))
def pchip(xs,ys):
    xs=np.array(xs,float);ys=np.array(ys,float);h=np.diff(xs);d=np.diff(ys)/h;m=np.zeros(len(xs));m[0],m[-1]=d[0],d[-1]
    for i in range(1,len(xs)-1):m[i]=0 if d[i-1]*d[i]<=0 else 3*(h[i-1]+h[i])/((2*h[i]+h[i-1])/d[i-1]+(h[i]+2*h[i-1])/d[i])
    def f(x):
        i=int(np.clip(np.searchsorted(xs,x)-1,0,len(h)-1));t=(x-xs[i])/h[i];return ys[i]*(1+2*t)*(1-t)**2+m[i]*h[i]*t*(1-t)**2+ys[i+1]*t*t*(3-2*t)+m[i+1]*h[i]*t*t*(t-1)
    return f
def wheel(p,x,y,r,w,sx):
    p.add(cyl(x,y,r,r,w,24,.035),4,(.055,.055,.06));f=x+sx*(w/2)
    p.add(cyl(f-sx*.012,y,r,r*.70,.03,20,0),2,(.05,.05,.055));p.add(cyl(f+sx*.0,y,r,r*.13,.05,10,.006),3,(.72,.73,.75))
    b=bmesh.new();bmesh.ops.create_cone(b,cap_ends=False,segments=22,radius1=r*.70,radius2=r*.66,depth=.03);me=bpy.data.meshes.new('r');b.to_mesh(me);b.free();me.transform(Matrix.Translation((f+sx*.004,y,r))@Matrix.Rotation(sx*math.pi/2,4,'Y'));o=link(me);q=o.modifiers.new('s','SOLIDIFY');q.thickness=.02;p.add(bake(o),3,(.72,.73,.75))
    for k in range(5):
        a=k/5*6.283
        for q in(-.13,.13):p.add(box(f+sx*.006,y+math.sin(a+q)*r*.37,r+math.cos(a+q)*r*.37,.022,.032,r*.62,.007,rx=-(a+q*.45),seg=1),3,(.72,.73,.75))
def car(name,top,belt,plan,zb,glass,pil,wind,rear,ax,R,wr,clad,bed=None,details=None):
    """top, belt, plan: (y, value) lists. glass: side window y range. pil: black pillar spans. wind, rear: y spans of the front and back glass"""
    reset();p=Part();T,B,W=pchip(*zip(*top)),pchip(*zip(*belt)),pchip(*zip(*plan));y0,y1=top[0][0],top[-1][0]
    ys=set(np.linspace(y0,y1,38))|{*glass,*wind,*rear,*[q for s in pil for q in s]};ys=sorted(ys);k=[ys[0]]
    for y in ys[1:]:
        if y-k[-1]>.012:k.append(y)
    ys=k;v=[];f=[];mt=[];n=13
    for y in ys:
        w,b,t=W(y),B(y),max(T(y),B(y)+.012);up=t-b;q=min(1,max(0,(up-.05)/.4));rw=w*(.9*(1-q)+wr*q);e=.02*(1-q)+.075*q;z=zb(y)
        s=[(0,z),(.70*w,z),(.93*w,z+.05),(.99*w,z+.2),(1.0*w,.62),(.992*w,(.62+b)/2+.05),(.975*w,b-.05),(.945*w,b),(.945*w+(rw-.945*w)*.5+.012*q,b+(t-e-b)*.5),(rw,t-e),(rw*.90,t-e*.32),(rw*.5,t),(0,t+.008)]
        v.append([(x,y,z) for x,z in s])
    vs=[];idx={}
    def vi(i,j,m):
        k=(i,j,m if v[i][j][0]>1e-6 else 1)
        if k not in idx:x,y,z=v[i][j];idx[k]=len(vs);vs.append((x*k[2],y,z))
        return idx[k]
    for i in range(len(ys)-1):
        ym=(ys[i]+ys[i+1])/2;up=max(T(ym),B(ym))-B(ym)
        for j in range(n-1):
            zc=(v[i][j][2]+v[i][j+1][2])/2;m=0
            if j<=1:m=1
            if clad and j in(2,3) and zc<clad:m=1
            if j in(7,8) and up>.2 and glass[0]<ym<glass[1]:m=1 if any(a<ym<b for a,b in pil) else 2
            if j>=10 and (wind[0]<ym<wind[1] or rear[0]<ym<rear[1]) or (j==9 and 0):m=2
            for s in(1,-1):
                q=[vi(i,j,s),vi(i+1,j,s),vi(i+1,j+1,s),vi(i,j+1,s)];q=q if s<0 else q[::-1];q=[a for a,b in zip(q,q[1:]+q[:1]) if a!=b]
                if len(q)>2:f.append(q);mt.append(m)
    for i,r in((0,1),(len(ys)-1,0)):
        ring=[vi(i,j,1) for j in range(n)]+[vi(i,j,-1) for j in range(n-2,0,-1)];f.append(ring if r else ring[::-1]);mt.append(0)
    me=bpy.data.meshes.new('body');me.from_pydata(vs,[],f)
    for m in range(4):me.materials.append(bpy.data.materials.new(f'm{m}'))
    for a,b in zip(me.polygons,mt):a.material_index=b
    me.update();b=bmesh.new();b.from_mesh(me);bmesh.ops.recalc_face_normals(b,faces=b.faces);b.to_mesh(me);b.free();o=link(me)
    cut=[]
    for y in ax:
        for s in(-1,1):cut.append(cyl(s*.86,y,R+.005,R+.065,.46,30,0))
    if bed:cut.append(box(0,(bed[0]+bed[1])/2,bed[2]+.5,bed[3],bed[1]-bed[0],1.0,.03))
    for c in cut:
        c.materials.clear();c.materials.append(o.data.materials[3]);co=link(c);q=o.modifiers.new('b','BOOLEAN');q.operation='DIFFERENCE';q.solver='EXACT';q.object=co
    bm=bake(o,32);nm=[m.name if m else '' for m in bm.materials];ID={0:0,1:2,2:1,3:2};CO={0:(1,1,1),1:(.035,.036,.04),2:(.016,.02,.024),3:(.03,.03,.032)};g=lambda f:int(nm[f.material_index][1]) if nm and nm[f.material_index][:1]=='m' and nm[f.material_index][1:2].isdigit() else 3
    p.add(bm,lambda f:ID[g(f)],lambda f:CO[g(f)])
    for y in ax:
        for s in(-1,1):
            if name!='rig':wheel(p,s*(W(y)-.125),y,R,.235,s)
    K=(.03,.031,.034);CH=(.72,.73,.75);side=lambda y,z,l,h,d=.012,i=2,c=K,bv=.003:[p.add(box(s*(W(y)*1.0-.004),y,z,d*2,l,h,bv,seg=1),i,c) for s in(-1,1)]
    details(p,side,W,T,B,K,CH);p.out(name)
    if name!='rig':far(p,name+'_f',.16)
def lights(p,W,yf,yr,zf,zr,w,h,K,tall=0):
    for s in(-1,1):
        p.add(box(s*(w),yf+.07,zf,.40,.16,h,.03,rz=s*.42),6,(.93,.95,.98));p.add(box(s*(w+.02),yf+.085,zf,.44,.15,h+.03,.03,rz=s*.42),2,K)
        p.add(box(s*(w+.07),yr-.06,zr,.22 if tall else .34,.15,h*(2.6 if tall else 1.05),.025,rz=-s*.35),5,(.42,.02,.025))
def d_suv(p,side,W,T,B,K,CH):
    for y in(-.98,.08,1.08):side(y,.74,.009,.62)
    for y in(-.12,.88):side(y,.95,.17,.028,.03,0,(1,1,1),.01)
    for y,l in((-.45,1.06),(.58,1.0)):side(y,1.045,l,.022,.012,3,CH)
    lights(p,W,-2.42,2.36,.81,.98,.60,.15,K)
    p.add(box(0,-2.41,.70,1.0,.08,.26,.02),2,K);[p.add(box(0,-2.452,.62+i*.055,.94,.02,.016,.004,seg=1),3,CH) for i in range(4)];p.add(box(0,-2.40,.42,1.5,.10,.16,.03),2,K)
    p.add(box(0,2.37,.50,1.6,.12,.2,.03),2,K);p.add(box(0,2.385,.80,.36,.03,.17,.006),7,(.86,.87,.85));p.add(box(0,2.36,.62,.95,.05,.03,.01),3,CH)
    for s in(-1,1):p.add(box(s*1.05,-.78,1.09,.2,.11,.15,.04),0);p.add(box(s*.70,.75,1.765,.035,2.0,.035,.012),3,CH)
def d_sed(p,side,W,T,B,K,CH):
    for y in(-.92,.12,.98):side(y,.66,.009,.52)
    for y in(-.05,.8):side(y,.82,.17,.025,.028,0,(1,1,1),.01)
    side(.0,.915,2.1,.018,.01,3,CH);lights(p,W,-2.40,2.36,.68,.80,.58,.10,K)
    p.add(box(0,-2.40,.56,1.05,.08,.2,.02),2,K);[p.add(box(0,-2.442,.50+i*.05,1.0,.02,.013,.004,seg=1),3,CH) for i in range(4)];p.add(box(0,-2.38,.34,1.45,.10,.12,.03),2,K);p.add(box(0,2.36,.42,1.4,.10,.14,.03),2,K);p.add(box(0,2.385,.68,.36,.03,.16,.006),7,(.86,.87,.85))
    for s in(-1,1):p.add(box(s*.99,-.70,.96,.18,.10,.13,.04),0)
def d_trk(p,side,W,T,B,K,CH):
    for y in(-1.12,-.02,.86):side(y,.86,.009,.66)
    for y in(-.22,.68):side(y,1.03,.18,.03,.03,2,K,.01)
    side(.93,.80,.014,.86);lights(p,W,-2.86,2.86,.97,1.02,.66,.20,K,1)
    p.add(box(0,-2.86,.93,1.12,.10,.42,.04),2,K);p.add(box(0,-2.915,.95,1.16,.03,.07,.012),3,CH);[p.add(box(0,-2.905,.80+i*.085,1.04,.02,.018,.005,seg=1),3,CH) for i in(0,1,3)]
    p.add(box(0,-2.90,.58,1.90,.2,.27,.07,seg=3),3,CH);p.add(box(0,-2.93,.45,1.3,.12,.1,.03),2,K);p.add(box(0,-3.005,.60,.32,.02,.15,.005),7,(.86,.87,.85));p.add(box(0,-2.935,1.02,.20,.02,.07,.012),3,CH);p.add(box(0,2.90,.58,1.84,.2,.2,.05),3,CH);p.add(box(0,3.005,.58,.34,.02,.15,.005),7,(.86,.87,.85));p.add(box(0,2.885,1.10,.3,.03,.05,.012),2,K)
    for s in(-1,1):p.add(box(s*1.13,-.92,1.20,.22,.13,.24,.05),2,K);p.add(box(s*.95,-.1,.36,.16,1.9,.05,.02),2,K)
S=lambda a:(lambda y:pchip(*zip(*a))(y))
car('suv',[(-2.44,.72),(-2.36,.93),(-2.0,1.02),(-1.15,1.10),(-1.02,1.13),(-.30,1.66),(.0,1.72),(.9,1.735),(1.7,1.70),(1.98,1.66),(2.28,1.12),(2.40,1.02),(2.42,.8)],[(-2.44,.70),(-2.3,.88),(-1.2,1.01),(1.0,1.07),(2.2,1.09),(2.42,.79)],[(-2.44,.66),(-2.34,.83),(-2.05,.925),(-1.4,.965),(0,.975),(1.6,.965),(2.15,.92),(2.36,.84),(2.42,.74)],S([(-2.44,.36),(-2.1,.25),(2.1,.25),(2.42,.40)]),(-.80,1.92),[(.02,.13),(1.03,1.12)],(-1.0,-.32),(1.99,2.25),(-1.45,1.42),.365,.755,.44,details=d_suv)
car('sedan',[(-2.42,.58),(-2.34,.74),(-1.9,.86),(-1.05,.96),(-.92,.98),(-.02,1.41),(.3,1.45),(.8,1.44),(1.75,1.10),(2.2,1.06),(2.38,.98),(2.42,.7)],[(-2.42,.56),(-2.3,.70),(-1.1,.88),(1.0,.95),(2.2,.98),(2.42,.69)],[(-2.42,.62),(-2.32,.80),(-2.0,.90),(-1.3,.925),(0,.93),(1.6,.92),(2.1,.88),(2.34,.79),(2.42,.70)],S([(-2.42,.28),(-2.1,.19),(2.1,.19),(2.42,.32)]),(-.70,1.42),[(.06,.15),(.95,1.02)],(-.88,-.05),(.84,1.72),(-1.42,1.40),.335,.735,0,details=d_sed)
car('truck',[(-2.90,.84),(-2.84,1.10),(-2.5,1.20),(-1.35,1.26),(-1.22,1.29),(-.55,1.82),(-.2,1.88),(.55,1.88),(.84,1.83),(.93,1.32),(1.02,1.285),(2.8,1.285),(2.90,1.25),(2.92,1.0)],[(-2.90,.82),(-2.8,1.06),(-1.3,1.16),(.8,1.20),(.95,1.265),(2.8,1.265),(2.92,.98)],[(-2.90,.78),(-2.82,.90),(-2.5,.97),(-1.8,.995),(0,1.0),(2.6,.99),(2.85,.965),(2.92,.92)],S([(-2.90,.50),(-2.6,.38),(2.6,.38),(2.92,.52)]),(-1.02,.74),[(-.10,.02)],(-1.20,-.58),(.852,.922),(-1.86,1.80),.405,.775,.52,bed=(1.02,2.80,.82,1.66),details=d_trk)
car('rig',[(-2.90,.84),(-2.84,1.10),(-2.5,1.20),(-1.35,1.26),(-1.22,1.29),(-.55,1.82),(-.2,1.88),(.55,1.88),(.84,1.83),(.93,1.32),(1.02,1.285),(2.8,1.285),(2.90,1.25),(2.92,1.0)],[(-2.90,.82),(-2.8,1.06),(-1.3,1.16),(.8,1.20),(.95,1.265),(2.8,1.265),(2.92,.98)],[(-2.90,.78),(-2.82,.90),(-2.5,.97),(-1.8,.995),(0,1.0),(2.6,.99),(2.85,.965),(2.92,.92)],S([(-2.90,.50),(-2.6,.38),(2.6,.38),(2.92,.52)]),(-1.02,.74),[(-.10,.02)],(-1.20,-.58),(.852,.922),(-1.86,1.80),.405,.775,.52,bed=(1.02,2.80,.82,1.66),details=d_trk) # the one you drive: same body, wheels on their own so they turn
reset();q=Part();wheel(q,0,0,.405,.26,1);wheel(q,0,0,.405,.24,-1);q.out('wheel')
# a 21 foot runabout: closed bow deck, open cockpit, windshield, seats and an outboard. z=0 is the waterline
def boat():
    reset();p=Part();W=pchip([-3.35,-3.2,-2.7,-2.0,-1.1,0,1.4,2.75],[.03,.24,.62,.93,1.12,1.19,1.18,1.12]);G=pchip([-3.35,-2,-.6,2.75],[1.12,1.0,.88,.80]);K=pchip([-3.35,-3.1,-2.6,-1.8,-.8,2.75],[.95,.52,.10,-.14,-.24,-.26]);BK=-.78
    ys=[*np.linspace(-3.35,BK,15),BK+.001,*np.linspace(-.5,2.4,9),2.401,2.75];S=[]
    for y in ys:
        w,g,k=W(y),G(y),K(y);ch=k+.10+.24*min(1,w/.9);cz=min(ch,g-.05);r=[(0,k),(w*.45,k+(cz-k)*.62),(w*.86,cz),(w*.90,cz+.03),(w*.965,(cz+g)/2),(w,g-.03),(w*.99,g+.02)]
        r+=[(max(0,w-.15),g+.035),(max(0,w-.17),.30),(0,.27)] if BK<y<2.4005 else [(w*.80,g+.05),(w*.4,g+.085),(0,g+.095)];S.append([(x,y,z) for x,z in r])
    vs=[];ix={};f=[];mt=[];n=10
    def vi(i,j,m):
        k=(i,j,m if S[i][j][0]>1e-6 else 1)
        if k not in ix:x,y,z=S[i][j];ix[k]=len(vs);vs.append((x*k[2],y,z))
        return ix[k]
    for i in range(len(ys)-1):
        cock=BK<(ys[i]+ys[i+1])/2<2.4
        for j in range(n-1):
            for s in(1,-1):
                q=[vi(i,j,s),vi(i+1,j,s),vi(i+1,j+1,s),vi(i,j+1,s)];q=q if s<0 else q[::-1];q=[a for a,b in zip(q,q[1:]+q[:1]) if a!=b]
                if len(q)>2:f.append(q);mt.append(1 if j<3 else 0 if j<5 else 2 if j<7 or not cock else 3 if j==7 else 4)
    r=[vi(len(ys)-1,j,1) for j in range(n)]+[vi(len(ys)-1,j,-1) for j in range(n-2,0,-1)];f.append(r[::-1]);mt.append(0)
    me=bpy.data.meshes.new('hull');me.from_pydata(vs,[],f)
    for q in range(5):me.materials.append(bpy.data.materials.new(str(q)))
    for a,b in zip(me.polygons,mt):a.material_index=b
    me.update();b=bmesh.new();b.from_mesh(me);bmesh.ops.recalc_face_normals(b,faces=b.faces);b.to_mesh(me);b.free();WH=(.80,.80,.77);CR=(.66,.61,.52);C5={0:(1,1,1),1:(.62,.63,.62),2:WH,3:(.70,.67,.60),4:(.30,.21,.13)};KK=(.03,.031,.034);CH=(.72,.73,.75)
    p.add(bake(link(me),34),lambda f:0 if f.material_index==0 else 6 if f.material_index==2 else 7,lambda f:C5[f.material_index])
    for y in np.linspace(-.6,2.3,5):p.add(box(0,y,.283,1.86,.012,.012,0),7,(.12,.08,.05))
    for s in(-1,1):
        p.add(box(s*1.0,-1.0,.98,.02,.9,.012,.004,rz=s*.32),3,CH);p.add(box(s*.52,-.62,.62,.72,.36,.62,.06),7,CR);p.add(box(s*.52,-.44,.93,.66,.12,.12,.03),2,KK)
        # windshield: two raked panes each side
        p.add(box(s*.44,-.80,1.16,.82,.018,.44,.004,rx=-.62,rz=-s*.10),1,(.03,.045,.05));p.add(box(s*.98,-.52,1.13,.025,.58,.36,.004,ry=-s*.30,rz=-s*.05),1,(.03,.045,.05));p.add(box(s*.44,-.67,1.342,.84,.03,.03,.008,rz=-s*.10),3,CH);p.add(box(s*.93,-.45,1.30,.03,.62,.03,.008),3,CH)
        p.add(box(s*.52,.62,.55,.50,.50,.14,.05,seg=2),7,CR);p.add(box(s*.52,.88,.84,.50,.13,.56,.05,rx=-.16,seg=2),7,CR);p.add(cyl(s*.52,.62,.40,.05,.26,10,0,'Z'),3,CH)
        for y in(-2.2,.9,2.5):p.add(box(s*(W(y)-.07),y,G(y)+.065,.03,.17,.03,.01),3,CH)
        for y in np.linspace(-3.0,-1.5,4):p.add(cyl(s*(W(y)-.10),y,G(y)+.17,.011,.26,6,0,'Z'),3,CH)
        a=[(s*(W(y)-.10),y,G(y)+.30) for y in np.linspace(-3.0,-1.5,7)]
        for u,v in zip(a,a[1:]):d=V(v)-V(u);c=(V(u)+V(v))/2;p.add(box(c.x,c.y,c.z,.02,d.length+.01,.02,0,rx=math.asin(d.z/d.length),rz=-math.atan2(d.x,d.y)),3,CH)
        p.add(box(s*(W(1.0)+.004),1.0,.58,.02,3.0,.05,.004),7,WH)
    p.add(box(0,2.05,.50,1.9,.52,.34,.06,seg=2),7,CR);p.add(box(0,2.34,.80,1.9,.13,.42,.05,seg=2),7,CR)
    for k in range(12):a=k/12*6.283;p.add(box(.52+math.cos(a)*.17,-.30,1.0+math.sin(a)*.17,.03,.03,.095,.008,ry=-a),2,KK)
    p.add(box(.52,-.33,1.0,.30,.02,.03,.006),3,CH);p.add(box(.52,-.40,1.0,.05,.14,.05,.01),2,KK)
    # outboard
    p.add(box(0,3.02,1.06,.44,.62,.56,.12,seg=3),2,(.045,.047,.05));p.add(box(0,3.02,.86,.46,.64,.05,.02),3,CH);p.add(box(0,3.0,.42,.20,.34,.80,.05),2,(.05,.052,.055));p.add(box(0,3.04,-.28,.10,.40,.60,.03),2,KK);p.add(box(0,2.82,.72,.34,.18,.30,.03),2,KK)
    p.out('boat');far(p,'boat_f',.2)
boat()
# people: a skeleton with thickness, smoothed, then dressed by height
def person(name,pose,seed,hair,skin,pants,shoe,sleeve=.55,shorts=0,longh=0,h=1.74,fem=0):
    reset();R=random.Random(seed);p=Part();k=h/1.74;q=pose;J={};hip=.93;sw=.17 if fem else .195;hw=.10 if fem else .09
    J['pel']=(q.get('sway',0),0,hip);J['wst']=(q.get('sway',0)*.5,.0,1.10);J['chs']=(0,.005,1.30);J['nk']=(0,.012,1.46);J['hd']=(0,-.005,1.56)
    e=[('pel','wst'),('wst','chs'),('chs','nk'),('nk','hd')];r=dict(pel=(.155 if fem else .145,.115),wst=(.118 if fem else .135,.095),chs=(.150 if fem else .172,.108),nk=(.052,.055),hd=(.05,.055))
    for s,n in((-1,'l'),(1,'r')):
        a=q[n+'leg'];t=.45;kn=(s*hw+a[2]*.5,math.sin(a[0])*-t,hip-.05-math.cos(a[0])*t);an=(kn[0]+a[2]*.5,kn[1]+math.sin(a[1])*t*.96,kn[2]-math.cos(a[1])*t*.92);J[n+'h']=(s*hw,0,hip-.05);J[n+'k']=kn;J[n+'a']=an;J[n+'t']=(an[0]+s*.03,an[1]-.15,an[2]-.045)
        e+=[('pel',n+'h'),(n+'h',n+'k'),(n+'k',n+'a'),(n+'a',n+'t')];r[n+'h']=(.092,.098);r[n+'k']=(.062,.066);r[n+'a']=(.045,.05);r[n+'t']=(.043,.032)
        b=q[n+'arm'];u=.285;S0=(s*sw,.01,1.415);el=(S0[0]+s*math.sin(b[1])*u,S0[1]-math.sin(b[0])*u,S0[2]-math.cos(b[0])*math.cos(b[1])*u);w=.25;wr=(el[0]+s*math.sin(b[3])*w,el[1]-math.sin(b[2])*w,el[2]-math.cos(b[2])*w);hd=tuple(np.array(wr)+(np.array(wr)-np.array(el))*.42);J[n+'s']=S0;J[n+'e']=el;J[n+'w']=wr;J[n+'f']=hd;e+=[('chs',n+'s'),(n+'s',n+'e'),(n+'e',n+'w'),(n+'w',n+'f')];r[n+'s']=(.062,.062);r[n+'e']=(.043,.043);r[n+'w']=(.028,.033);r[n+'f']=(.022,.04)
    N=list(J);me=bpy.data.meshes.new('s');me.from_pydata([J[n] for n in N],[(N.index(a),N.index(b)) for a,b in e],[]);o=link(me);o.modifiers.new('k','SKIN');sk=me.skin_vertices[0].data
    for i,n in enumerate(N):sk[i].radius=r[n]
    sk[0].use_root=True;m=o.modifiers.new('u','SUBSURF');m.levels=m.render_levels=2;d=o.modifiers.new('d','DECIMATE');d.ratio=.55;bd=bake(o,70);bd.transform(Matrix.Scale(k,4))
    def seg(c):
        best=(9,'');c=V(c)/k
        for a,b in e:
            A,B=V(J[a]),V(J[b]);t=max(0,min(1,(c-A).dot(B-A)/max(1e-6,(B-A).length_squared)));dd=(c-A-(B-A)*t).length-(r[a][0]*(1-t)+r[b][0]*t)
            if dd<best[0]:best=(dd,a+'>'+b,t)
        return best
    def col(f):
        z=f.center.z/k;_,s,t=seg(f.center)
        if s[1:]in('a>'+s[0]+'t',):return shoe
        if s in('lk>la','rk>ra'):return shoe if t>.93 else skin if shorts else pants
        if s in('lh>lk','rh>rk'):return skin if shorts and t>.72 else pants
        if s[:3]=='pel' and z<.985:return pants
        if s[1:3]=='s>':return (1,1,1) if t<sleeve*1.45 or sleeve>.9 else skin
        if s[1:3]=='e>':return (1,1,1) if sleeve>.9 and t<.93 else skin
        if s[1:3]=='w>':return skin
        if s=='nk>hd' or (s=='chs>nk' and t>.8):return skin
        return (1,1,1)
    # cut clean hems at the waist, shorts and sleeves
    cuts=[(V((0,0,.985)),V((0,0,1)),lambda c:abs(c.x)<.17 and .9<c.z<1.07)]
    for n in'lr':
        for A,B,t in((J[n+'h'],J[n+'k'],.72),)*bool(shorts)+((J[n+'s'],J[n+'e'],sleeve*1.45),)*(sleeve<=.9 and sleeve*1.45<1):
            A,B=V(A),V(B);D=B-A;cuts.append((A+D*t,D.normalized(),lambda c,A=A,D=D,t=t:(c-A-D*t).length<.15 and (c-A-D*max(0,min(1,(c-A).dot(D)/D.length_squared))).length<.11))
    bb=bmesh.new();bb.from_mesh(bd)
    for co,no,near in cuts:
        F=[f for f in bb.faces if near(f.calc_center_median()/k)];bmesh.ops.bisect_plane(bb,geom=list({*F,*(e for f in F for e in f.edges),*(v for f in F for v in f.verts)}),plane_co=co*k,plane_no=no,dist=1e-5)
    bmesh.ops.triangulate(bb,faces=bb.faces[:]);bb.to_mesh(bd);bb.free();bd.update()
    p.add(bd,lambda f:0 if col(f)==(1,1,1) else 7,col)
    b=bmesh.new();bmesh.ops.create_uvsphere(b,u_segments=20,v_segments=14,radius=.1);me=bpy.data.meshes.new('h');b.to_mesh(me);b.free()
    for v in me.vertices:
        x,y,z=v.co;t=z/.1;v.co=(x*(.80-.16*max(0,-t)),y*(.98-.10*max(0,-t))-.012*max(0,-t),z*1.20)
        if y<-.06 and abs(x)<.022 and -.35<t<.12:v.co.y-=.016*(1-abs(x)/.03)
    yw=q.get('look',0);X=Matrix.Translation((0,-.012*k,1.625*k))@Matrix.Rotation(yw,4,'Z')@Matrix.Scale(k*1.02,4);me.transform(X);p.add(bake(link(me),80),7,skin)
    b=bmesh.new();bmesh.ops.create_uvsphere(b,u_segments=20,v_segments=14,radius=.1);bmesh.ops.delete(b,geom=[f for f in b.faces if (lambda c:c.z<.1*(-.75 if longh else -.38) or (c.y<-.018 and c.z<.052+abs(c.x)*-.12))(f.calc_center_median())],context='FACES');me=bpy.data.meshes.new('hr');b.to_mesh(me);b.free()
    for v in me.vertices:
        x,y,z=v.co;g=1.11+.03*math.sin(x*90+seed)*math.sin(z*70);v.co=(x*.84*g,y*1.02*g+.006,z*1.2*g*(1.0)+.004)
        if longh and z<0:v.co.z*=1.9;v.co.y=max(v.co.y,.02)*1.0
    me.transform(X);o=link(me);m=o.modifiers.new('s','SOLIDIFY');m.thickness=.02;p.add(bake(o,80),7,hair)
    for s in(-1,1):b=bmesh.new();bmesh.ops.create_uvsphere(b,u_segments=8,v_segments=6,radius=.011);me=bpy.data.meshes.new('e');b.to_mesh(me);b.free();me.transform(X@Matrix.Translation((s*.029,-.088,.012))@Matrix.Diagonal((1.2,.5,.6,1)));p.add(bake(link(me),80),7,(.03,.025,.022))
    if q.get('cup'):x,y,z=[a*k for a in J['rf']];p.add(cyl(x+.01,y-.05,z+.03,.036,.13,12,.004,'Z'),7,(.62,.10,.09))
    p.out(name);far(p,name+'_f',.2)
st=dict(lleg=(.02,.03,-.02),rleg=(-.04,.05,.05),larm=(.06,.13,.28,.04),rarm=(-.05,.12,.22,.05))
talk=dict(lleg=(.0,.02,-.05),rleg=(.10,.16,.06),larm=(.05,.16,.35,.0),rarm=(.35,.16,1.75,-.25),sway=.025,look=.3,cup=1)
walk=dict(lleg=(.42,.10,.0),rleg=(-.30,.62,.0),larm=(-.42,.12,.02,.03),rarm=(.40,.10,.85,-.05))
hips=dict(lleg=(.02,.03,-.05),rleg=(-.02,.04,.07),larm=(-.18,.55,.25,-.75),rarm=(.04,.12,.3,.03),sway=-.03,look=-.35)
fold=dict(lleg=(.02,.04,-.04),rleg=(.02,.03,.04),larm=(.30,.14,1.35,-.85),rarm=(.34,.14,1.45,-.8),look=.1)
sk=[(.70,.48,.37),(.55,.36,.26),(.78,.57,.45),(.36,.22,.16)];J1,J2,KH,BK=(.10,.14,.24),(.17,.22,.32),(.44,.37,.27),(.05,.05,.06)
# summer clothes: shorts and short sleeves for nearly everyone
person('p0',st,1,(.10,.065,.045),sk[0],J1,(.55,.53,.5),shorts=1);person('p1',talk,2,(.17,.10,.06),sk[2],KH,(.35,.33,.31),shorts=1);person('p2',walk,3,(.045,.035,.03),sk[1],(.16,.20,.17),(.62,.62,.60),shorts=1);person('p3',hips,4,(.30,.19,.10),sk[2],J2,(.55,.52,.5),shorts=1,fem=1,longh=1,h=1.65);person('p4',fold,5,(.33,.31,.29),sk[0],KH,BK);person('p5',{**walk,'look':.2},6,(.12,.07,.045),sk[2],(.80,.80,.78),(.7,.68,.66),shorts=1,fem=1,longh=1,h=1.66,sleeve=.4)
# pack: a small header, then for each model 16-bit positions, 8-bit normals and colors, 16-bit indexes
hd=[];blob=b''
for n,u,ix in OUT:
    a=[u[:,:3].astype('<i2').tobytes(),u[:,3:6].astype(np.int8).tobytes(),u[:,6:9].astype(np.uint8).tobytes(),u[:,9].astype(np.uint8).tobytes(),ix.astype('<u2').tobytes()];off=[]
    assert len(u)<65536
    for q in a:blob+=b'\0'*(-len(blob)%4);off.append(len(blob));blob+=q
    hd.append([n,len(u),len(ix),off])
h=json.dumps(hd).encode();h+=b' '*(-(len(h)+4)%4);open(sys.argv[1],'wb').write(len(h).to_bytes(4,'little')+h+blob)
