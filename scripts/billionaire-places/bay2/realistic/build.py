# Sibley Bay realistic pilot: original houses, yards, docks and plants, built from numbers in Blender. No outside models.
# lot frame: u across the lot, y up, v from the water (0) toward the street. python build.py lots.json out.glb
import bpy,json,math,random,sys
from mathutils import Vector as V
lots=json.load(open(sys.argv[1]));bpy.ops.wm.read_factory_settings(use_empty=True);R=random.Random(5)
TILE=dict(brick=2,lime=3,siding=2,batten=2.4,cedar=1.8,deck=1.6,shingle=2.4,asphalt=4,conc=4,paver=3,grass=3,mulch=1.5,bark=1.2,metalroof=1)
FLAT=dict(white='#e9e6de',trim='#f1efe9',black='#1b1d1f',bronze='#33291f',steel='#b9bec2',water='#2f8fa6',cap='#d5cfc1',door='#4a2c1a',plank='#24262a',warm='#ffd9a0',navy='#22345f',stucco='#d9d3c6',cush='#e4dfd3',soil='#2a1b11',copper='#6b4a36')
MAT={}
def hexc(h):
    c=[int(h[i:i+2],16)/255 for i in(1,3,5)];return[*(x/12.92 if x<=.04045 else((x+.055)/1.055)**2.4 for x in c),1]
IMG={}
def img(f,cs):
    if f not in IMG:IMG[f]=bpy.data.images.load(f'//tex/{f}.png' if 0 else __file__.rsplit('/',1)[0]+f'/tex/{f}.png');IMG[f].colorspace_settings.name=cs
    return IMG[f]
def mat(n):
    if n in MAT:return MAT[n]
    m=bpy.data.materials.new(n);m.use_nodes=True;t=m.node_tree;b=next(x for x in t.nodes if x.type=='BSDF_PRINCIPLED');base=n.split('.')[0];tex=lambda f,cs:(lambda k:(setattr(k,'image',img(f,cs)),k)[1])(t.nodes.new('ShaderNodeTexImage'))
    if base in TILE and base!='metalroof':
        c=tex(base+'_c','sRGB')
        if '.' in n:
            x=t.nodes.new('ShaderNodeMix');x.data_type='RGBA';x.blend_type='MULTIPLY';x.inputs[0].default_value=1;t.links.new(c.outputs[0],x.inputs[6]);x.inputs[7].default_value=hexc('#'+n.split('.')[1]);t.links.new(x.outputs[2],b.inputs['Base Color'])
        else:t.links.new(c.outputs[0],b.inputs['Base Color'])
        r=tex(base+'_r','Non-Color');s=t.nodes.new('ShaderNodeSeparateColor');t.links.new(r.outputs[0],s.inputs[0]);t.links.new(s.outputs[1],b.inputs['Roughness']);k=t.nodes.new('ShaderNodeNormalMap');t.links.new(tex(base+'_n','Non-Color').outputs[0],k.inputs['Color']);t.links.new(k.outputs[0],b.inputs['Normal'])
    elif base=='leaf':c=tex('leaf_c','sRGB');t.links.new(c.outputs[0],b.inputs['Base Color']);t.links.new(c.outputs[1],b.inputs['Alpha']);b.inputs['Roughness'].default_value=.85
    elif base=='glass':c=tex('glass_c','sRGB');t.links.new(c.outputs[0],b.inputs['Base Color']);b.inputs['Roughness'].default_value=.04
    else:b.inputs['Base Color'].default_value=hexc(FLAT.get(base,'#888888'));b.inputs['Roughness'].default_value=dict(black=.42,bronze=.4,steel=.32,water=.05,navy=.6,metalroof=.4,copper=.4).get(base,.62);b.inputs['Metallic'].default_value=dict(steel=.9,black=.25,copper=.8,bronze=.4).get(base,0)
    MAT[n]=m;return m
class M:
    """quads by material. s=-1 mirrors left and right"""
    def __init__(s,name,mir=1):s.n=name;s.m=mir;s.v=[];s.f=[];s.uv=[];s.mt=[];s.names=[]
    def q(s,mt,*p,uv=None):
        p=[(s.m*a,b,c) for a,b,c in p]
        if s.m<0:p=p[::-1];uv=uv and uv[::-1]
        if uv is None:
            a,b,c=(V(x) for x in p[:3]);n=(b-a).cross(V(p[-1])-a)
            if n.length<1e-9:return
            n.normalize();Y=V((0,1,0));t=Y.cross(n);t=V((1,0,0)) if t.length<.05 else t.normalized();bt=n.cross(t);T=TILE.get(mt.split('.')[0],1);uv=[(V(x).dot(t)/T,V(x).dot(bt)/T) for x in p]
        if mt not in s.names:s.names.append(mt)
        i=len(s.v);s.v+=[(a,-c,b) for a,b,c in p];s.f.append(tuple(range(i,i+len(p))));s.uv+=uv;s.mt.append(s.names.index(mt))
    def box(s,mt,x,y,z,w,h,d,ry=0,skip=''):
        c,n=math.cos(ry),math.sin(ry);P=lambda a,b,e:(x+a*w/2*c+e*d/2*n,y+b*h,z-a*w/2*n+e*d/2*c)
        F=dict(f=((-1,0,1),(1,0,1),(1,1,1),(-1,1,1)),b=((1,0,-1),(-1,0,-1),(-1,1,-1),(1,1,-1)),r=((1,0,1),(1,0,-1),(1,1,-1),(1,1,1)),l=((-1,0,-1),(-1,0,1),(-1,1,1),(-1,1,-1)),t=((-1,1,1),(1,1,1),(1,1,-1),(-1,1,-1)),d=((-1,0,-1),(1,0,-1),(1,0,1),(-1,0,1)))
        for k,g in F.items():
            if k not in skip:s.q(mt,*(P(*e) for e in g))
    def cyl(s,mt,x,y,z,r1,r2,h,n=10,cap=1):
        a=[(math.cos(i/n*6.2832),math.sin(i/n*6.2832)) for i in range(n+1)]
        for i in range(n):p,q=a[i+1],a[i];s.q(mt,(x+p[0]*r1,y,z+p[1]*r1),(x+q[0]*r1,y,z+q[1]*r1),(x+q[0]*r2,y+h,z+q[1]*r2),(x+p[0]*r2,y+h,z+p[1]*r2))
        if cap:s.q(mt,*[(x+c*r2,y+h,z+d*r2) for c,d in a[:-1][::-1]])
    def bar(s,mt,a,b,w,h=None):
        a,b=V(a),V(b);d=(b-a).normalized();up=V((0,1,0)) if abs(d.y)<.95 else V((1,0,0));t=d.cross(up).normalized()*w/2;u=t.cross(d).normalized()*(h or w)/2;c=[a-t-u,a+t-u,a+t+u,a-t+u];e=[x+b-a for x in c]
        for i in range(4):j=(i+1)%4;s.q(mt,c[i],c[j],e[j],e[i])
        s.q(mt,*c[::-1]);s.q(mt,*e)
    # a wall from a to b (seen from outside, a is on the left), with real openings: reveals, frames, bars, sills and glass
    def wall(s,mt,a,b,y0,y1,ops=(),fr='black',case='trim',base=None):
        ax,az=a;L=math.hypot(b[0]-ax,b[1]-az);dx,dz=(b[0]-ax)/L,(b[1]-az)/L;nx,nz=-dz,dx;P=lambda u,y,o=0:(ax+dx*u+nx*o,y,az+dz*u+nz*o)
        us=sorted({0,L,*[o[0]-o[2]/2 for o in ops],*[o[0]+o[2]/2 for o in ops]});ys=sorted({y0,y1,*[o[1] for o in ops],*[o[1]+o[3] for o in ops],*([base[1]] if base else [])})
        for u,u2 in zip(us,us[1:]):
            for y,y2 in zip(ys,ys[1:]):
                cu,cy=(u+u2)/2,(y+y2)/2
                if any(abs(cu-o[0])<o[2]/2 and o[1]<cy<o[1]+o[3] for o in ops):continue
                m=base[0] if base and cy<base[1] else mt;s.q(m,P(u,y),P(u2,y),P(u2,y2),P(u,y2))
        B=lambda m,u,y,w,h,o0,o1:[s.q(m,P(u-w/2,y,o1),P(u+w/2,y,o1),P(u+w/2,y+h,o1),P(u-w/2,y+h,o1)),s.q(m,P(u-w/2,y+h,o1),P(u+w/2,y+h,o1),P(u+w/2,y+h,o0),P(u-w/2,y+h,o0)),s.q(m,P(u-w/2,y,o0),P(u+w/2,y,o0),P(u+w/2,y,o1),P(u-w/2,y,o1)),s.q(m,P(u-w/2,y,o0),P(u-w/2,y,o1),P(u-w/2,y+h,o1),P(u-w/2,y+h,o0)),s.q(m,P(u+w/2,y,o1),P(u+w/2,y,o0),P(u+w/2,y+h,o0),P(u+w/2,y+h,o1))]
        for o in ops:
            u,y,w,h=o[:4];k=o[4] if len(o)>4 else 'win';l,r,t=u-w/2,u+w/2,y+h;D=-.16
            for p in((P(l,y),P(l,y,D),P(l,t,D),P(l,t)),(P(r,y,D),P(r,y),P(r,t),P(r,t,D)),(P(l,t,D),P(r,t,D),P(r,t),P(l,t)),(P(l,y),P(r,y),P(r,y,D),P(l,y,D))):s.q(case if case else mt,*p)
            if case and k!='garage':
                for cu,cy,cw,ch in((l-.06,y-.02,.12,h+.04),(r+.06,y-.02,.12,h+.04),(u,t,w+.34,.17)):B(case,cu,cy,cw,ch,0,.035)
                if k=='win':B(case,u,y-.09,w+.3,.09,0,.08)
            if k in('win','slide'):
                n=max(1,round(w/(1.05 if k=='win' else 1.5)));i=R.randrange(4);c0,r0=(i%2)*.5,(i//2)*.5;s.q('glass',P(l,y,-.11),P(r,y,-.11),P(r,t,-.11),P(l,t,-.11),uv=[(c0+.01,r0+.01),(c0+.49,r0+.01),(c0+.49,r0+.49),(c0+.01,r0+.49)]);f=.065
                for j in range(n+1):B(fr,l+f/2+(w-f)*j/n,y,f if j in(0,n) else .085,h,-.11,-.045)
                B(fr,u,y,w,f*1.4,-.11,-.045);B(fr,u,t-f,w,f,-.11,-.045)
                if h>2.05 and k!='slide':B(fr,u,y+h*.72,w,.05,-.11,-.05)
                if len(o)>5:
                    for j in range(n):
                        for g in range(1,3):B(fr,l+w/n*(j+g/3),y,.025,h,-.11,-.08)
                    for g in range(1,4):B(fr,u,y+h*g/4,w,.025,-.11,-.08)
            elif k=='door':
                s.q(o[5],P(l,y,-.1),P(r,y,-.1),P(r,t,-.1),P(l,t,-.1))
                for j in(-1,1):
                    for g in(.08,.56):B(o[5],u+j*w*.23,y+h*g,w*.34,h*.36,-.1,-.075)
                B('steel',r-.14,y+.95,.045,.5,-.1,-.03)
            elif k=='garage':
                s.q(o[5],P(l,y,-.1),P(r,y,-.1),P(r,t,-.1),P(l,t,-.1));n=round(w/1.35)
                for g in range(4):
                    for j in range(n):
                        cu,cy=l+w/n*(j+.5),y+h*(g+.5)/4;gl=g==3;B('glass' if gl else o[5],cu,cy-h*.095,w/n*.84,h*.19,-.1,-.085 if gl else -.065)
    def gable(s,mt,x0,x1,z0,z1,y,rise,axis='x',ov=.55,fill=None,trim='trim',e2=(1,1)):
        """ridge along axis. e2 turns the two gable ends on or off"""
        A=lambda a,h,b:(a,h,b) if axis=='x' else (b,h,a);w0,w1,l0,l1=(z0,z1,x0,x1) if axis=='x' else (x0,x1,z0,z1);m=(w0+w1)/2;hw=(w1-w0)/2;k=rise/hw;la,lb=l0-(ov if e2[0] else 0),l1+(ov if e2[1] else 0);t=.2;yo=y-k*ov;fl=axis!='x'
        Q=lambda m_,*p:s.q(m_,*(p if not fl else p[::-1]))
        for sg in(-1,1):
            e=m+sg*(hw+ov);p=[A(la,yo+t,e),A(lb,yo+t,e),A(lb,y+rise+t,m),A(la,y+rise+t,m)];p=p if sg>0 else p[::-1];Q(mt,*p);u=[A(la,yo,e),A(lb,yo,e),A(lb,y+rise,m),A(la,y+rise,m)];Q(trim,*(u[::-1] if sg>0 else u));f=[A(la,yo-.06,e+sg*.03),A(lb,yo-.06,e+sg*.03),A(lb,yo+t,e+sg*.03),A(la,yo+t,e+sg*.03)];Q(trim,*(f if sg>0 else f[::-1]))
            for l,on,d in((la,e2[0],-1),(lb,e2[1],1)):
                if on:
                    g=[A(l+d*.03,yo-.1,e),A(l+d*.03,yo+t+.03,e),A(l+d*.03,y+rise+t+.03,m),A(l+d*.03,y+rise-.1,m)];g=g if sg*d>0 else g[::-1];Q(trim,*g[::-1])
            a,b=A(la,yo+.03,e+sg*.1),A(lb,yo+.03,e+sg*.1);s.bar(trim,a,b,.13,.12)
        s.bar(mt,A(la,y+rise+t+.02,m),A(lb,y+rise+t+.02,m),.3,.06)
        for l,on,d in((l0,e2[0],-1),(l1,e2[1],1)):
            if on and fill:g=[A(l,y,w0),A(l,y,w1),A(l,y+rise,m)];Q(fill,*(g if d<0 else g[::-1])) if 0 else s.tri(fill,g,A(d,0,0))
    def tri(s,mt,g,n):
        a,b,c=(V(x) for x in g);s.q(mt,*(g if (b-a).cross(c-a).dot(V(n))>0 else g[::-1]))
    def hip(s,mt,x0,x1,z0,z1,y,pitch,ov=.6,trim='trim'):
        x0-=ov;x1+=ov;z0-=ov;z1+=ov;W,D=x1-x0,z1-z0;h=min(W,D)/2;r=h*pitch;t=.2;Y=y+t
        a,b=((x0+h,(z0+z1)/2),(x1-h,(z0+z1)/2)) if W>=D else (((x0+x1)/2,z0+h),((x0+x1)/2,z1-h));T=lambda p:(p[0],Y+r,p[1]);c=[(x0,Y,z1),(x1,Y,z1),(x1,Y,z0),(x0,Y,z0)]
        F=[(c[0],c[1],T(b),T(a)),(c[1],c[2],T(b)),(c[2],c[3],T(a),T(b)),(c[3],c[0],T(a))] if W>=D else [(c[0],c[1],T(b)),(c[1],c[2],T(a),T(b)),(c[2],c[3],T(a)),(c[3],c[0],T(b),T(a))]
        for f in F:s.q(mt,*f)
        s.q(trim,(x0,y,z0),(x1,y,z0),(x1,y,z1),(x0,y,z1))
        for p,q in zip(c,c[1:]+c[:1]):s.bar(trim,(p[0],y+.08,p[2]),(q[0],y+.08,q[2]),.12,.24)
        if a!=b:s.bar(mt,T(a),T(b),.3,.08)
        for p,e in((c[0],a if W>=D else b),(c[1],b),(c[2],b if W>=D else a),(c[3],a)):s.bar(mt,p,T(e),.24,.07)
    def rail(s,pts,y,post='black',glass=1):
        for a,b in zip(pts,pts[1:]):
            L=math.dist(a,b);n=max(1,round(L/1.6));s.bar(post,(a[0],y+1.02,a[1]),(b[0],y+1.02,b[1]),.06,.05);s.bar(post,(a[0],y+.1,a[1]),(b[0],y+.1,b[1]),.035,.035)
            for i in range(n+1):s.box(post,a[0]+(b[0]-a[0])*i/n,y,a[1]+(b[1]-a[1])*i/n,.055,1.02,.055)
            for i in range(1,int(L/.115)):s.box(post,a[0]+(b[0]-a[0])*i/int(L/.115),y+.1,a[1]+(b[1]-a[1])*i/int(L/.115),.016,.9,.016,0,'td')
    def obj(s):
        me=bpy.data.meshes.new(s.n);me.from_pydata(s.v,[],s.f);u=me.uv_layers.new(name='UVMap')
        for i,l in enumerate(me.loops):u.data[i].uv=s.uv[l.vertex_index]
        for n in s.names:me.materials.append(mat(n))
        for p,k in zip(me.polygons,s.mt):p.material_index=k
        me.update();o=bpy.data.objects.new(s.n,me);bpy.context.scene.collection.objects.link(o);return o
def chimney(m,mt,x,z,h,w=1.5,d=.95):m.box(mt,x,0,z,w,h,d);m.box('cap',x,h,z,w+.22,.14,d+.22);[m.cyl('copper',x+q,h+.14,z,.15,.13,.45,8) for q in(-.32,.32)]
def downs(m,c,y,mt='trim'):[m.box(mt,x,0,z,.09,y,.07) for x,z in c]
def garage(m,wallm,doorc,hd,y,lit=1,case='trim',base=None):
    a,b,c,d=4.25,14.75,27.75,35.25
    m.wall(wallm,(a,d),(b,d),0,y,[(2.05,.02,2.75,hd,'garage',doorc),(5.25,.02,2.75,hd,'garage',doorc),(8.45,.02,2.75,hd,'garage',doorc)],case=case,base=base);m.wall(wallm,(b,d),(b,c),0,y,[(3.7,1.1,1.6,1.3)],case=case,base=base);m.wall(wallm,(b,c),(a,c),0,y,case=case,base=base);m.wall(wallm,(a,c),(a,d),0,y,case=case,base=base)
    for x in(4.72,7.9,11.1,14.3):m.box('black',x,2.05,d+.12,.16,.42,.2);m.box('warm',x,2.12,d+.12,.1,.26,.21)
def brick_house(m,k):
    """limestone and brick, hipped roofs, two storeys"""
    x0,x1,z0,z1=-12.5,8.5,17.5,30.5;W='brick' if k==0 else 'brick.d8c3ae';H=6.5;b=('lime',.7);C='cap'
    m.wall(W,(x0,z1),(x1,z1),0,H,[(3,1,2.1,1.9,'win',1),(3,4.1,2.1,1.7,'win',1),(8.7,.12,1.3,2.5,'door','door'),(7.45,.3,.5,2.3),(9.95,.3,.5,2.3),(8.7,3.9,1.8,2.1,'win',1),(13.4,4.1,1.5,1.7,'win',1),(17,4.4,1.9,1.4,'win',1)],case=C,base=b)
    m.wall(W,(x1,z1),(x1,z0),0,H,[(4.4,4.1,1.5,1.7),(8.8,1,1.6,1.9),(8.8,4.1,1.6,1.7)],case=C,base=b);m.wall(W,(x0,z0),(x0,z1),0,H,[(3,1,1.6,1.9),(3,4.1,1.6,1.7),(9.5,4.1,1.5,1.7)],case=C,base=b)
    m.wall(W,(x1,z0),(x0,z0),0,H,[(12.6,.15,6.6,2.6,'slide'),(18.4,.8,2.2,1.9),(12.6,3.75,3.2,2.35,'slide'),(17.6,4.1,2.4,1.7)],case=C,base=b)
    # two storey stone bay toward the water
    a,c,d=1.1,7.3,16.0;m.wall('lime',(c,d),(a,d),0,H+.3,[(3.1,.35,4.6,2.55),(3.1,3.7,4.6,2.5)],case=C);m.wall('lime',(a,d),(a,z0),0,H+.3,case=C);m.wall('lime',(c,z0),(c,d),0,H+.3,case=C);m.gable('shingle',a,c,d,24,H+.3,2.6,'z',.45,'lime',e2=(1,0))
    m.hip('shingle',x0,x1,z0,z1,H,.62);m.wall('lime',(-11.6,31.5),(-6.9,31.5),0,H+.2,[(2.35,.9,2.6,2),(2.35,3.9,2.6,1.9)],case=C);m.wall('lime',(-6.9,31.5),(-6.9,z1),0,H+.2);m.wall('lime',(-11.6,z1),(-11.6,31.5),0,H+.2);m.gable('shingle',-11.6,-6.9,25,31.5,H+.2,2.5,'z',.45,'lime',e2=(0,1))
    # entry: arched portico on stone columns
    for x in(-5.5,-2.1):m.box('lime',x,0,32.3,.62,.9,.62);m.box('cap',x,.9,32.3,.72,.1,.72);m.cyl('trim',x,1,32.3,.2,.17,2.0,14);m.box('trim',x,3,32.3,.46,.12,.46)
    m.box('trim',-3.8,3.12,31.55,4.3,.42,2.2);m.gable('shingle',-6,-1.6,30.4,32.7,3.54,1.25,'z',.25,'trim',e2=(0,1));m.box('conc',-3.8,0,31.8,4.6,.14,2.7)
    # covered patio and balcony
    for x in(-11.6,-7.9,-4.2,-.6):m.box('lime',x,0,14.0,.6,1,.6);m.box('cap',x,1,14.0,.7,.1,.7);m.cyl('trim',x,1.1,14.0,.19,.16,1.95,14)
    m.box('trim',-6.1,3.05,15.7,12.2,.38,4.0);m.box('deck',-6.1,3.43,15.7,12.1,.05,3.9);m.rail([(-12,17.4),(-12,13.85),(-.2,13.85),(-.2,17.4)],3.48)
    chimney(m,'lime',-12.95,22.6,10.6);garage(m,W,'door' if k else 'trim',2.45,3.5,case=C,base=b);m.hip('shingle',4.25,14.75,27.75,35.25,3.5,.6);downs(m,[(x0+.1,z1+.06),(x1-.15,z0-.06)],H)
def farm_house(m,k):
    """white lap siding, board and batten gables, black windows, cedar porch"""
    x0,x1,z0,z1=-12.5,8.5,17.5,30.5;W='siding' if k==0 else 'siding.b9c3c6';G='batten' if k==0 else 'batten.b9c3c6';H=6.3;b=('lime',.8);F='black'
    m.wall(W,(x0,z1),(x1,z1),0,H,[(7.2,.12,1.25,2.5,'door','door'),(6.05,.3,.45,2.3),(8.35,.3,.45,2.3),(11.6,1,2.4,1.9,'win',1),(7.2,4,2.2,1.6,'win',1),(12,4,2.2,1.6,'win',1),(17,4.2,1.8,1.4,'win',1)],base=b)
    m.wall(W,(x1,z1),(x1,z0),0,H,[(4.5,4,1.5,1.6),(9,1,1.8,1.9),(9,4,1.5,1.6)],base=b);m.wall(W,(x0,z0),(x0,z1),0,H,[(3.2,1,1.8,1.9),(3.2,4,1.5,1.6),(9.6,4,1.5,1.6)],base=b)
    m.wall(W,(x1,z0),(x0,z0),0,H,[(3.6,.15,5.0,2.65,'slide'),(3.6,3.7,4.6,2.0),(9.4,.15,4.4,2.65,'slide'),(9.4,3.7,2.4,2.4,'slide'),(17,.8,3,2),(17,4,2.6,1.6)],base=b)
    m.gable('shingle',x0,x1,z0,z1,H,4.4,'x',.5,G)
    # great-room gable with tall glass
    a,c,d=-11.6,-4.6,15.6;m.wall(G,(c,d),(a,d),0,H,[(3.5,.2,5.6,2.6),(3.5,3.05,5.6,2.9)]);m.wall(G,(a,d),(a,z0),0,H);m.wall(G,(c,z0),(c,d),0,H);m.gable('shingle',a,c,d,24,H,3.9,'z',.5,G,e2=(1,0));m.bar('cedar',(a-.1,H+.1,d-.32),(c+.1,H+.1,d-.32),.22,.28);m.bar('cedar',(-8.1,H+.1,d-.32),(-8.1,H+3.6,d-.32),.2,.2)
    a,c,d=-12,-6.4,32;m.wall(G,(a,d),(c,d),0,H,[(2.8,.9,3.0,2.1,'win',1),(2.8,3.9,3,1.8,'win',1)],base=b);m.wall(G,(c,d),(c,z1),0,H,base=b);m.wall(G,(a,z1),(a,d),0,H,base=b);m.gable('shingle',a,c,25,d,H,3.3,'z',.5,G,e2=(0,1))
    # front porch with a metal roof
    for x in(-5.9,-2.9,.1,3.4):m.box('lime',x,0,33.1,.6,.85,.6);m.box('cap',x,.85,33.1,.7,.08,.7);m.box('cedar',x,.93,33.1,.26,2.0,.26)
    m.box('cedar',-1.25,2.93,33.1,9.8,.3,.28);s=[(-6.3,3.2,33.6),(3.8,3.2,33.6),(3.8,4.15,30.5),(-6.3,4.15,30.5)];m.q('metalroof',*s);m.q('trim',*[(x,y-.09,z) for x,y,z in s[::-1]]);[m.bar('metalroof',(-6.3+i*.505,3.225,33.6),(-6.3+i*.505,4.175,30.5),.035,.05) for i in range(21)];m.box('conc',-1.25,0,32.1,10.2,.14,3.1)
    # covered deck toward the water
    for x in(-4.1,.1,4.2,8.1):m.box('lime',x,0,13.9,.6,.85,.6);m.box('cap',x,.85,13.9,.7,.08,.7);m.box('cedar',x,.93,13.9,.28,2.15,.28)
    m.box('cedar',2,3.08,15.6,13,.32,3.9);m.box('deck',2,3.4,15.6,13,.05,3.95);m.rail([(-4.4,17.4),(-4.4,13.75),(8.4,13.75),(8.4,17.4)],3.45);chimney(m,'lime',9,23.5,11.2)
    garage(m,G,'cedar' if k==0 else 'trim',2.45,3.5,base=b);m.gable('shingle',4.25,14.75,27.75,35.25,3.5,3.0,'x',.45,G);m.wall(G,(8.4,32.6),(10.6,32.6),4.6,6.0,[(1.1,.25+4.6,1.1,.9)]);m.gable('shingle',8.4,10.6,30.6,32.6,6.0,.75,'z',.2,G,e2=(0,1));downs(m,[(x0+.1,z1+.06),(x1-.15,z0-.06)],H)
def modern_house(m,k):
    """long low roofs, limestone, cedar and big glass"""
    x0,x1,z0,z1=-12.5,8.5,17.5,30.5;W='stucco';L='lime' if k==0 else 'lime.c9c9cc';H=6.6;F='bronze';kw=dict(fr=F,case=None)
    m.wall(W,(x0,z1),(x1,z1),0,H,[(3,.5,3.4,2.5),(3,3.8,3.4,1.9),(8.2,.12,1.4,2.7,'door','door'),(9.55,.12,.9,2.7),(8.8,3.6,3.2,2.3),(14.5,4.6,3.6,1.1),(18.6,4.2,2.2,1.5)],**kw);m.wall(L,(x1,z1),(x1,z0),0,H,[(8,.8,2.4,2.1),(8,4,2.4,1.6),(4,4.6,1.8,1)],**kw);m.wall(L,(x0,z0),(x0,z1),0,H,[(3.4,.3,4,2.6),(3.4,3.7,4,2.1),(10,4.4,2,1.1)],**kw)
    m.wall(W,(x1,z0),(x0,z0),0,H,[(5.2,.12,8.2,2.85,'slide'),(5.2,3.65,7.6,2.4),(14.8,.12,8.4,2.85,'slide'),(14.8,3.65,7.8,2.4,'slide')],**kw)
    m.hip('shingle',x0,x1,z0,z1,H,.3,1.35,'bronze');m.q('cedar',(x0-1.2,H-.02,z0-1.2),(x1+1.2,H-.02,z0-1.2),(x1+1.2,H-.02,z1+1.2),(x0-1.2,H-.02,z1+1.2))
    a,c=-1.9,.9;m.box(L,-.5,0,17.0,2.2,8.6,2.4);m.box('cap',-.5,8.6,17,2.5,.16,2.7);m.box(L,-10.4,0,30.9,1.4,H+.1,1.3);m.box('cedar',5.6,0,30.62,4.6,H,.2)
    m.box('bronze',-5.4,3.1,32.2,9.6,.34,3.8);m.box('cedar',-5.4,3.06,32.2,9.4,.05,3.6);m.box(L,-9.6,0,33.6,.8,3.1,.8);m.box('bronze',-1.1,0,33.7,.18,3.1,.18);m.box('conc',-4.6,0,32.2,7.5,.14,3.6)
    m.box('bronze',-2,3.15,15.0,21.4,.34,4.9);m.box('cedar',-2,3.1,15,21.2,.06,4.7);m.box('paver',-2,3.49,15,21.2,.04,4.7);[m.box(L,x,0,12.95,.75,3.15,.75) for x in(-12,-5.4,1.4,8)];g=[(-12.6,17.4),(-12.6,12.7),(8.6,12.7),(8.6,17.4)];m.rail(g,3.53,'bronze')
    garage(m,W,'cedar',2.6,3.4,case=None);m.hip('shingle',4.25,14.75,27.75,35.25,3.4,.3,1.0,'bronze');m.box(L,14.55,0,34.9,1.1,3.35,1.1)
def yard(m,l,st):
    """lawn, driveway, walk, patio, pool, beds and garden wall. everything sits on the ground the plan already has"""
    D=l['D'];gx,gz=l['drive'];y=.05;m.q('grass',(-16.35,y,l['edge'][0]),(16.35,y,l['edge'][1]),(16.35,y,1.5),(-16.35,y,1.5))
    pt=[(9.5,35.2),(9.5,D-1),(gx,gz)];w=[4.9,3.4,2.8];L=[];R_=[]
    for i,p in enumerate(pt):
        a=pt[max(0,i-1)];b=pt[min(2,i+1)];d=V((b[0]-a[0],b[1]-a[1])).normalized();L.append((p[0]-d.y*w[i],p[1]+d.x*w[i]));R_.append((p[0]+d.y*w[i],p[1]-d.x*w[i]))
    t=min(1,1.5/1);e=1-4.3/max(5,math.dist(pt[1],pt[2]));cut=lambda A:[A[0],A[1],(A[1][0]+(A[2][0]-A[1][0])*e,A[1][1]+(A[2][1]-A[1][1])*e)];L,R_=cut(L),cut(R_)
    for i in(0,1):m.q('conc',*[(a,y+.03,b) for a,b in (L[i],L[i+1],R_[i+1],R_[i])][::(1 if (L[i+1][0]-L[i][0])*(R_[i][1]-L[i][1])-(L[i+1][1]-L[i][1])*(R_[i][0]-L[i][0])<0 else -1)])
    ex={'brick':-3.8,'farm':-5.3,'modern':-4.3}[st];[m.box('paver',ex+(4.9-ex)*i/7,y-.02,36.2+.25*math.sin(i),1.15,.07,1.5) for i in range(8)];m.box('paver',ex,y-.02,34.6,1.9,.07,2.6)
    top={'brick':13.4,'farm':13.3,'modern':12.4}[st];m.box('paver',-2,y-.03,(top+17.5)/2-1.3,20.5,.08,17.5-top+3.2);px=-5.6;pz=7.6;m.box('paver',px,y-.03,pz,12.6,.08,6.6)
    a,b,c,d=px-4.4,px+4.4,pz-1.9,pz+1.9;m.q('water',(a,y+.07,d),(b,y+.07,d),(b,y+.07,c),(a,y+.07,c));[m.box('cap',*q) for q in((px,y+.02,c-.2,9.6,.1,.4),(px,y+.02,d+.2,9.6,.1,.4),(a-.2,y+.02,pz,.4,.1,3.8),(b+.2,y+.02,pz,.4,.1,3.8))]
    for i in range(3):x=px-3+i*2.4;m.box('cedar',x,y+.2,pz+2.75,.68,.08,1.8);m.box('cush',x,y+.28,pz+2.75,.62,.1,1.75);m.box('cush',x,y+.34,pz+3.5,.62,.42,.12)
    # fire pit with a curved seat wall, and a dining set
    fx,fz=7.6,8.2;m.cyl('paver',fx,y-.02,fz,3.3,3.3,.07,28);m.cyl('lime',fx,y+.05,fz,.75,.75,.42,16);m.cyl('black',fx,y+.42,fz,.55,.55,.08,14)
    for i in range(9):t=2.2+i*.24;m.box('lime',fx+math.cos(t)*2.7,y,fz-math.sin(t)*2.7,.68,.45,.42,t+1.57);m.box('cap',fx+math.cos(t)*2.7,y+.45,fz-math.sin(t)*2.7,.72,.07,.5,t+1.57)
    m.box('cedar',3.2,y+.7,15.4,2.4,.07,1.05);[m.box('black',3.2+q,y+.05,15.4,.08,.65,.8) for q in(-1,1)];[m.box('black',3.2+a,y+.42,15.4+b,.48,.06,.48) or m.box('black',3.2+a,y+.42,15.4+b*1.25,.48,.5,.05) for a in(-.8,0,.8) for b in(-.95,.95)]
    # stepping path to the dock, planting beds with stone edging
    for i in range(6):m.box('paver',(px+4.4)*(1-i/5)*.35,y-.02,4.1-i*.62,1.5,.07,.5)
    for x,z,w_,d_ in l['beds']:
        m.box('mulch',x,y-.03,z,w_,.1,d_,0,'d')
        for q in(-1,1):m.box('cap',x,y-.04,z+q*d_/2,w_+.12,.15,.12);m.box('cap',x+q*w_/2,y-.04,z,.12,.15,d_)
    for x,z in l['lights']:m.box('black',x,y,z,.05,.45,.05);m.box('warm',x,y+.45,z,.09,.07,.09);m.box('black',x,y+.52,z,.2,.03,.2)
    m.box('lime',6.1-0,0,D-1.2,.55,1.25,.45) if abs(gx-6.1)>3.4 else m.box('lime',12.9,0,D-1.2,.55,1.25,.45)
def dock(m,q):
    """same footprint as the plan's docks: 0 T-head, 1 L-shape, 2 covered lift. y is measured from the water"""
    def deck(x,z,w,d):
        m.box('steel',x,.18,z,w-.08,.24,d-.08,0,'t');m.box('deck',x,.42,z,w,.055,d);[m.box('black',x+e*w/2,.24,z,.05,.17,d) for e in(-1,1)];[m.box('black',x,.24,z+e*d/2,w,.17,.05) for e in(-1,1)]
        for e in(-1,1):
            for f in(-1,1):m.box('steel',x+e*(w/2-.14),.475,z+f*(d/2-.3),.07,.08,.28)
        for i in range(int(w*d/7)+1):m.cyl('black',x+(R.random()-.5)*w*.6,-.25,z+(R.random()-.5)*d*.7,.3,.3,.43,10)
    def pile(x,z):m.cyl('black',x,-2,z,.16,.16,6.6,12);m.cyl('trim',x,4.6,z,.18,.02,.32,12);m.cyl('steel',x,.5,z,.21,.21,.1,12)
    top=5.1;m.bar('steel',(-.72,top-.25,.7),(-.72,.55,-12.3),.07,.3);m.bar('steel',(.72,top-.25,.7),(.72,.55,-12.3),.07,.3);n=34
    for i in range(n):t=(i+.5)/n;m.box('deck',0,top-.12-t*(top-.67),.6-t*12.8,1.42,.04,.36)
    for x in(-.74,.74):
        m.bar('steel',(x,top+.95,.6),(x,1.6,-12.2),.05);[m.box('steel',x,top-.1-t/8*(top-.62),.6-t/8*12.8,.045,1.03,.045) for t in range(9)]
    deck(0,-15.4,1.8,6.4)
    if q==0:deck(0,-19.2,9,2.4);[pile(x,-20.6) for x in(-3.6,3.6)];[m.box('white',x,.475,-18.4,.6,.5,1.1) for x in(3.6,)];[m.box('cedar',x,.9,-18.6,.58,.05,.55) or m.box('cedar',x,.92,-18.33,.58,.65,.05) or [m.box('cedar',x+a,.475,-18.6+b,.05,.45,.05) for a in(-.25,.25) for b in(-.22,.22)] for x in(-3.4,-2.3)]
    if q==1:deck(0,-20.6,1.8,5);deck(2,-22.6,5,1.5);[pile(x,-22.9+b) for x,b in((-1.05,0),(-1.05,5))];pile(4.7,-22.6)
    if q==2:
        deck(0,-14.6,6.6,1.8);[deck(o*2.7,-19,1.2,8.6) for o in(-1,1)];[pile(o*3.5,z) for o in(-1,1) for z in(-22.6,-16)]
        for x in(-2.7,2.7):
            for z in(-16,-22.6):m.box('steel',x,.47,z,.14,3.0,.14);m.bar('steel',(x,2.9,z),(x*.72,3.5,z),.07)
        m.gable('metalroof',-3.1,3.1,-23.3,-15.3,3.45,.95,'z',.12,None,'steel');[m.bar('steel',(-2.7,3.42,z),(2.7,3.42,z),.1) for z in(-16,-19.3,-22.6)];[m.bar('steel',(x,1.1,-22),(x,1.1,-16.6),.12) for x in(-.9,.9)]
# plants: Geometry Nodes scatters leaf cards over a soft crown shape, then they are baked to one light mesh
def leafcard(cell,sz,cross=0):
    me=bpy.data.meshes.new('card');x0,y0=(cell%2)*.5,.5-(cell//2)*.5;v,f,u=[],[],[]
    for k in range(2 if cross else 1):
        a=k*1.57;c,s=math.cos(a)*sz/2,math.sin(a)*sz/2;i=len(v);v+=[(-c,-s,0 if cross else -sz/2),(c,s,0 if cross else -sz/2),(c,s,sz if cross else sz/2),(-c,-s,sz if cross else sz/2)];f.append((i,i+1,i+2,i+3));u+=[(x0+.004,y0+.004),(x0+.496,y0+.004),(x0+.496,y0+.496),(x0+.004,y0+.496)]
    me.from_pydata(v,[],f);l=me.uv_layers.new(name='UVMap')
    for i,q in enumerate(me.loops):l.data[i].uv=u[q.vertex_index]
    me.materials.append(mat('leaf'));o=bpy.data.objects.new('card',me);bpy.context.scene.collection.objects.link(o);return o
def scatter(host,card,dens,seed,smin=.7,smax=1.25):
    g=bpy.data.node_groups.new('Leaf scatter','GeometryNodeTree');g.interface.new_socket('Geometry',in_out='INPUT',socket_type='NodeSocketGeometry');g.interface.new_socket('Geometry',in_out='OUTPUT',socket_type='NodeSocketGeometry');N=g.nodes.new;K=g.links.new
    i,o,d,p,ob,rv,sc,rl=N('NodeGroupInput'),N('NodeGroupOutput'),N('GeometryNodeDistributePointsOnFaces'),N('GeometryNodeInstanceOnPoints'),N('GeometryNodeObjectInfo'),N('FunctionNodeRandomValue'),N('FunctionNodeRandomValue'),N('GeometryNodeRealizeInstances')
    d.inputs['Density'].default_value=dens;d.inputs['Seed'].default_value=seed;ob.inputs[0].default_value=card;rv.data_type='FLOAT_VECTOR';on=lambda k:[x for x in k if x.enabled and x.name in('Min','Max','Value')];a,b=on(rv.inputs)[:2];a.default_value=(-.7,-.7,-3.14);b.default_value=(.7,.7,3.14);sc.data_type='FLOAT';a,b=on(sc.inputs)[:2];a.default_value=smin;b.default_value=smax
    K(i.outputs[0],d.inputs[0]);K(d.outputs['Points'],p.inputs['Points']);K(ob.outputs['Geometry'],p.inputs['Instance']);K(on(rv.outputs)[0],p.inputs['Rotation']);K(on(sc.outputs)[0],p.inputs['Scale']);K(p.outputs[0],rl.inputs[0]);K(rl.outputs[0],o.inputs[0])
    m=host.modifiers.new('scatter','NODES');m.node_group=g;dg=bpy.context.evaluated_depsgraph_get();me=bpy.data.meshes.new_from_object(host.evaluated_get(dg));host.modifiers.remove(m);return me
def crown(balls,sub=2):
    v,f=[],[]
    for c,r in balls:
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub,radius=1);o=bpy.context.object;n=len(v);v+=[tuple(V(c)+V((p.co.x*r[0],p.co.y*r[1],p.co.z*r[2]))) for p in o.data.vertices];f+=[tuple(i+n for i in p.vertices) for p in o.data.polygons];bpy.data.objects.remove(o)
    me=bpy.data.meshes.new('crown');me.from_pydata(v,[],f);o=bpy.data.objects.new('crown',me);bpy.context.scene.collection.objects.link(o);return o
def plant(name,cell,sz,dens,balls,limbs=(),cross=0,seed=1):
    host=crown(balls);card=leafcard(cell,sz,cross);me=scatter(host,card,dens,seed);o=bpy.data.objects.new(name,me);bpy.context.scene.collection.objects.link(o)
    if len(me.materials)==0:me.materials.append(mat('leaf'))
    bpy.data.objects.remove(host);bpy.data.objects.remove(card)
    if limbs:
        t=M(name+'_wood')
        for a,b,r1,r2 in limbs:
            a,b=V(a),V(b);d=(b-a);z=d.normalized();x=z.cross(V((0,0,1)) if abs(z.z)<.9 else V((1,0,0))).normalized();w=z.cross(x);n=8;P=lambda i,p,r:tuple(p+x*math.cos(i/n*6.2832)*r+w*math.sin(i/n*6.2832)*r);U=lambda p:(p[0],p[2],-p[1])
            for i in range(n):t.q('bark',U(P(i,a,r1)),U(P(i+1,a,r1)),U(P(i+1,b,r2)),U(P(i,b,r2)),uv=[(i/n*2,0),((i+1)/n*2,0),((i+1)/n*2,d.length/1.2),(i/n*2,d.length/1.2)])
        k=t.obj();k.parent=o
    return o
def tree(name,cell,h,spread,n,sz,dens,seed):
    r=random.Random(seed);tr=h*.3;L=[((0,0,-.2),(0,0,tr),h*.022,h*.017),((0,0,tr),(r.uniform(-.3,.3),r.uniform(-.3,.3),h*.62),h*.017,h*.009)];B=[((0,0,h*.72),(spread*.55,spread*.55,h*.26))]
    for i in range(n):
        a=i/n*6.2832+r.uniform(-.3,.3);e=r.uniform(.45,.72);z=h*r.uniform(.42,.78);p=(math.cos(a)*spread*e,math.sin(a)*spread*e,z);L.append(((0,0,tr+(z-tr)*.25),p,h*.009,h*.003));q=spread*r.uniform(.36,.52);B.append((p,(q,q,q*r.uniform(.72,.95))))
    return plant(name,cell,sz,dens,B,L,seed=seed)
def spruce(name,h,w):
    t=[];n=9
    for i in range(n):f=i/n;t.append(((0,0,h*(.1+.86*f)),(w*(1-f)**.85+.12,w*(1-f)**.85+.12,h*.055)))
    return plant(name,2,1.35,7.5,t,[((0,0,-.2),(0,0,h*.95),h*.017,.03)],seed=3)
H=dict(brick=brick_house,farm=farm_house,modern=modern_house)
for i,l in enumerate(lots):
    m=M(f'house{i}',l['s']);H[l['style']](m,l['k']);m.obj();y=M(f'yard{i}',l['s']);yard(y,l,l['style']);y.obj()
for q in range(3):m=M(f'dock{q}');dock(m,q);m.obj()
tree('treeA',0,8.5,3.5,8,1.0,2.6,1);tree('treeB',1,15,5.2,11,1.45,1.35,2);tree('treeC',0,6,2.3,6,.8,3.4,4);spruce('treeD',8,2.1)
plant('shrubA',0,.42,24,[((0,0,.42),(.55,.55,.45))],seed=5);plant('shrubB',1,.36,24,[((0,0,.36),(.62,.5,.38)),((.3,.1,.3),(.35,.35,.3))],seed=6);plant('reed',3,1.15,9,[((0,0,.02),(.2,.2,.02))],cross=1,seed=7)
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3,radius=1);o=bpy.context.object;o.name=o.data.name='rock'
for p in o.data.vertices:c=p.co;k=1+.16*math.sin(c.x*4.1+1)*math.sin(c.y*3.7)+.12*math.sin(c.z*5.3+2)*math.sin(c.x*6.1);p.co=(c.x*k*1.15,c.y*k*.9,max(-.35,c.z*k*.66))
o.data.materials.append(mat('lime.b5aea2'))
for o in bpy.data.objects:print(o.name,sum(len(p.vertices)-2 for p in o.data.polygons) if o.data else '')
bpy.ops.export_scene.gltf(filepath=sys.argv[2],export_format='GLB',export_apply=True,export_yup=True,export_tangents=False,export_image_format='WEBP',export_image_quality=82,export_lights=False,export_cameras=False)
