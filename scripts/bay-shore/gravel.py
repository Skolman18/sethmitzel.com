# River gravel and coarse sand for the home banks, modelled in Blender and baked from straight above into tiles that repeat.
#   python gravel.py <output folder>      (python 3.11 with bpy, OpenEXR, numpy, scipy, pillow)
# gravel_c: color with the shade between stones. gravel_n: red, green = lean of the surface, blue = height. sand_*: the same for bare sand
import os,sys,math,numpy as np,bpy,OpenEXR
from mathutils import noise,Vector
from PIL import Image
from scipy.ndimage import gaussian_filter
OUT=sys.argv[-1];T=1.6;PX=2048;R=np.random.default_rng(7)
bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene;col=sc.collection
def stone(seed):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=4,radius=1);o=bpy.context.object;s=Vector((seed*3.7,seed*1.3,seed*.7));flat=[(Vector(R.normal(size=3)).normalized(),R.uniform(.62,.9)) for _ in range(R.integers(2,6))]
    for v in o.data.vertices:
        p=v.co.copy();k=1+.24*noise.noise(p*.9+s)+.09*noise.noise(p*2.3+s)+.018*noise.noise(p*8+s)
        for n,d in flat:   # worn facets
            q=p.dot(n)
            if q*k>d:k=k*(.35)+.65*d/q
        v.co=p*k
    o.data.polygons.foreach_set('use_smooth',[True]*len(o.data.polygons));me=o.data;bpy.data.objects.remove(o);return me
mat=bpy.data.materials.new('stone');mat.use_nodes=True;N=mat.node_tree.nodes;L=mat.node_tree.links;b=N['Principled BSDF']
info=N.new('ShaderNodeObjectInfo');ramp=N.new('ShaderNodeValToRGB');cr=ramp.color_ramp;cr.interpolation='CONSTANT'
PAL=[(.36,.30,.23),(.43,.39,.33),(.30,.27,.24),(.47,.40,.33),(.38,.28,.22),(.50,.48,.44),(.22,.20,.185),(.41,.36,.28),(.44,.33,.27),(.33,.31,.29),(.58,.55,.50),(.27,.22,.17)]
for i,c in enumerate(PAL):
    e=cr.elements[i] if i<2 else cr.elements.new(i/len(PAL));e.position=i/len(PAL);e.color=(*c,1)
co=N.new('ShaderNodeTexCoord');n1=N.new('ShaderNodeTexNoise');n1.inputs['Scale'].default_value=2.2;n1.inputs['Detail'].default_value=6
n2=N.new('ShaderNodeTexNoise');n2.inputs['Scale'].default_value=16;n2.inputs['Detail'].default_value=3
mx=N.new('ShaderNodeMath');mx.operation='MULTIPLY_ADD';mx.inputs[1].default_value=.75;mx.inputs[2].default_value=.38
m2=N.new('ShaderNodeMath');m2.operation='MULTIPLY_ADD';m2.inputs[1].default_value=.5
hs=N.new('ShaderNodeHueSaturation');L.new(info.outputs['Random'],ramp.inputs[0]);L.new(co.outputs['Object'],n1.inputs['Vector']);L.new(co.outputs['Object'],n2.inputs['Vector']);L.new(n1.outputs[0],mx.inputs[0]);L.new(n2.outputs[0],m2.inputs[0]);L.new(mx.outputs[0],m2.inputs[2]);L.new(m2.outputs[0],hs.inputs['Value']);L.new(ramp.outputs[0],hs.inputs['Color']);L.new(hs.outputs[0],b.inputs['Base Color'])
M=[stone(i) for i in range(36)]
for m in M:m.materials.append(mat)
# big stones first, then smaller ones into the gaps
P=np.zeros((0,3));put=[]
def ok(x,y,r,k):
    if not len(P):return True
    d=np.abs(P[:,:2]-[x,y]);d=np.minimum(d,T-d);return np.all(np.hypot(*d.T)>(P[:,2]+r)*k)
for n,lo,hi,k in[(26,.030,.046,1.0),(170,.016,.030,.93),(1100,.008,.016,.9),(4200,.0042,.008,.88)]:
    c=0
    for _ in range(n*14):
        x,y=R.uniform(0,T,2);r=lo+(hi-lo)*R.random()**1.8
        if ok(x,y,r,k):
            P=np.vstack([P,[x,y,r]]);put.append((x,y,r));c+=1
            if c>=n:break
print('stones',len(put))
for i,(x,y,r) in enumerate(put):
    me=M[R.integers(len(M))];s=(r*R.uniform(1.0,1.3),r*R.uniform(.75,1.0),r*R.uniform(.5,.75));a=R.uniform(0,6.28);tl=R.normal(0,.16,2);z=s[2]*R.uniform(.05,.5);seed=None
    for dx in(-T,0,T):
        for dy in(-T,0,T):
            X,Y=x+dx,y+dy
            if not(-.07<X<T+.07 and -.07<Y<T+.07):continue
            o=bpy.data.objects.new('s%d'%i,me);o.location=(X,Y,z);o.rotation_euler=(tl[0],tl[1],a);o.scale=s;col.objects.link(o)
            # the same stone on both sides of a seam must have the same color
            o.color=(1,1,1,1);o.pass_index=i+1
info.location=(0,0)
# color by stone number, not by object, so copies across the seam agree
val=N.new('ShaderNodeTexWhiteNoise');val.noise_dimensions='1D';L.new(info.outputs['Object Index'],val.inputs['W']);L.new(val.outputs['Value'],ramp.inputs[0])
bpy.ops.mesh.primitive_plane_add(size=T*1.3,location=(T/2,T/2,0));g=bpy.context.object;gm=bpy.data.materials.new('g');gm.use_nodes=True;gm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(0,0,0,1);g.data.materials.append(gm)
cam=bpy.data.objects.new('c',bpy.data.cameras.new('c'));cam.data.type='ORTHO';cam.data.ortho_scale=T;cam.location=(T/2,T/2,1);col.objects.link(cam);sc.camera=cam
w=bpy.data.worlds.new('w');sc.world=w;w.light_settings.distance=.035
sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=24;sc.cycles.use_denoising=False;sc.render.resolution_x=sc.render.resolution_y=PX;sc.cycles.filter_width=1.1
sc.view_settings.view_transform='Raw';sc.render.image_settings.file_format='OPEN_EXR';sc.render.image_settings.color_depth='32'
# three plain pictures, kept so the baking below is quick to repeat: color, lean and height, and the shade between stones
em=N.new('ShaderNodeEmission');geo=N.new('ShaderNodeNewGeometry');out=N['Material Output'];L.new(em.outputs[0],out.inputs['Surface'])
vm=N.new('ShaderNodeVectorMath');vm.operation='MULTIPLY_ADD';vm.inputs[1].default_value=(.5,.5,0);vm.inputs[2].default_value=(.5,.5,0);L.new(geo.outputs['Normal'],vm.inputs[0])
sp=N.new('ShaderNodeSeparateXYZ');L.new(geo.outputs['Position'],sp.inputs[0]);hz=N.new('ShaderNodeMath');hz.operation='MULTIPLY';hz.inputs[1].default_value=8;L.new(sp.outputs['Z'],hz.inputs[0])
cz=N.new('ShaderNodeCombineXYZ');L.new(hz.outputs[0],cz.inputs[2]);ad=N.new('ShaderNodeVectorMath');ad.operation='ADD';L.new(vm.outputs[0],ad.inputs[0]);L.new(cz.outputs[0],ad.inputs[1])
aon=N.new('ShaderNodeAmbientOcclusion');aon.inputs['Distance'].default_value=.03;aon.samples=6
GN=gm.node_tree.nodes;GL=gm.node_tree.links;ge=GN.new('ShaderNodeEmission');ga=GN.new('ShaderNodeAmbientOcclusion');ga.inputs['Distance'].default_value=.03;ga.samples=6;GL.new(ge.outputs[0],GN['Material Output'].inputs['Surface'])
def shot(name,src,ground,n):
    if os.path.exists(f'{OUT}/{name}.exr'):return
    L.new(src,em.inputs['Color'])
    for l in list(ge.inputs['Color'].links):GL.remove(l)
    if ground=='ao':GL.new(ga.outputs['Color'],ge.inputs['Color'])
    else:ge.inputs['Color'].default_value=(*ground,1)
    sc.cycles.samples=n;sc.cycles.max_bounces=0;sc.render.filepath=f'{OUT}/{name}.exr';bpy.ops.render.render(write_still=True)
shot('p_col',hs.outputs[0],(0,0,0),12);shot('p_nor',ad.outputs[0],(.5,.5,0),12);shot('p_ao',aon.outputs['Color'],'ao',12)
def rd(name):
    C=OpenEXR.File(f'{OUT}/{name}.exr',separate_channels=True).channels();return np.stack([np.array(next(C[k].pixels for k in C if k.split('.')[-1]==c),dtype=np.float32) for c in'RGB'],-1)
alb=rd('p_col');q=rd('p_nor');z=q[...,2]/8;nor=np.dstack([q[...,:2]*2-1,z*0]);nor[...,2]=np.sqrt(np.clip(1-nor[...,0]**2-nor[...,1]**2,.02,1));ao=rd('p_ao')[...,0]
def grains(n,tile,mean):   # coarse sand: every grain its own shape, height and color. wraps round
    c=int(tile/mean);jx,jy=R.random((c,c)),R.random((c,c));rad=R.uniform(.35,.72,(c,c));tone=R.integers(0,8,(c,c));PALS=np.array([(.40,.32,.22),(.47,.39,.28),(.35,.27,.18),(.52,.46,.36),(.30,.25,.19),(.44,.33,.22),(.58,.53,.45),(.21,.18,.15)])
    y,x=np.mgrid[0:n,0:n]/n*c;best=np.full((n,n),-9.,np.float32);who=np.zeros((n,n),int);iy,ix=y.astype(int),x.astype(int)
    for a in(-1,0,1):
        for b_ in(-1,0,1):
            gy,gx=(iy+a)%c,(ix+b_)%c;d=(x-(ix+b_)-jx[gy,gx])**2+(y-(iy+a)-jy[gy,gx])**2;h=rad[gy,gx]-d/rad[gy,gx];m=h>best;best[m]=h[m];who[m]=(gy*c+gx)[m]
    return best,PALS[tone.ravel()[who]]*(.82+.36*R.random(c*c)[who])[...,None],(best*mean*.5).astype(np.float32)
wrap=lambda n,s:(lambda q:(q-q.mean())/q.std())(gaussian_filter(R.normal(size=(n,n)),s,mode='wrap'))
def lean(h,px):return np.stack([(np.roll(h,1,1)-np.roll(h,-1,1))/(2*px),(np.roll(h,1,0)-np.roll(h,-1,0))/(2*px)],-1)
def save(name,c,l,h,q):
    s=lambda v:np.where(v<=.0031308,v*12.92,1.055*np.clip(v,1e-6,1)**(1/2.4)-.055);Image.fromarray((np.clip(s(c),0,1)*255+.5).astype('u1')).save(f'{OUT}/{name}_c.webp',quality=q,method=6)
    d=np.dstack([np.clip(l*.42+.5,0,1),np.clip((h-h.min())/(np.quantile(h,.9995)-h.min()),0,1)]);Image.fromarray((d*255+.5).astype('u1')).resize((1024,1024),Image.LANCZOS).save(f'{OUT}/{name}_n.webp',quality=88,method=6)
b0,c0,h0=grains(PX,T,.0031);und=wrap(PX,60)*.0011+wrap(PX,18)*.0005;sandz=h0+und
isS=(alb.sum(-1)>.02)&(z>sandz);cov=gaussian_filter(isS.astype(np.float32),.7,mode='wrap')[...,None]
sao=np.clip(.62+.55*b0,.35,1.05);cc=c0*sao[...,None]*(.96+.05*wrap(PX,40))[...,None]
c=cc*(1-cov)+alb*cov;c*=(.30+.70*np.clip(ao,0,1)**1.25)[...,None]
nz=np.clip(nor[...,2:3],.25,1);ls=np.clip(np.stack([nor[...,0],-nor[...,1]],-1)/nz,-1.15,1.15);l=lean(sandz,T/PX)*.8*(1-cov)+ls*cov
save('gravel',c,l,np.where(isS,z,sandz),80)
n=1024;b1,c1,h1=grains(n,.55,.0024);u=wrap(n,55)*.0016+wrap(n,14)*.0007;h=h1+u
save('sand',c1*np.clip(.62+.55*b1,.35,1.05)[...,None]*(.95+.07*wrap(n,45))[...,None],lean(h,.55/n)*.8,h,82)
print('ok',cov.mean(),c.mean((0,1)))
