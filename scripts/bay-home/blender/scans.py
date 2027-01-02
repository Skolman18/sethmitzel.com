"""python3 scans.py DIR OUT : packs the scanned stones and surfaces (Poly Haven, CC0) small enough for a browser.
DIR holds m/<name>_1k/<name>.gltf and t/<name>_<map>_2k.jpg as they come from polyhaven.com. Writes yard.bin, rocks*.webp, scan_c.webp, scan_n.webp, and where each stone lies."""
import sys,json,struct,glob,numpy as np
from PIL import Image
import rooms as R
from rooms import *
D,OUT=sys.argv[1],sys.argv[2]
# --- where the stones are: the yard is laid out again, and every stone is written down instead of made
L=[];R.rock=lambda m,u,v,h,r,s,flat=.6,sub=3:L.append((m,round(u,3),round(v,3),round(h,3),round(r,3),round(s*40%360)))
BEDS=[];_poly=R.poly;R.poly=lambda m,P,*a,**k:(BEDS.append(P) if m=='stones' else None,_poly(m,P,*a,**k))[1]
R.yard();big=[q[1:] for q in L if q[0]=='boul' and q[4]>.47];cob=[q[1:] for q in L if (q[0][:3]=='cob' or q[0]=='boul') and q[4]<=.47];peb=[q[1:] for q in L if q[0][:3]=='peb']
# the top layer of the bed is real loose stones, thickest where people walk past
import random;Q=random.Random(5)
for k,n in((0,4600),(1,900)):
    P=BEDS[k];xs=[p[0] for p in P];ys=[p[1] for p in P]
    while n:
        x,y=Q.uniform(min(xs),max(xs)),Q.uniform(min(ys),max(ys))
        if k==0 and(y>8 and Q.random()<.5 or x<W+.2 and y>-8.3+max(0,(x-27.4)*1.06)) or not R.inside(x,y,P):continue # none under the walk
        n-=1;peb.append((round(x,2),round(y,2),-.06,round(Q.uniform(.05,.11),3),Q.randrange(360)))
big[0]=(*big[0][:4],350) # its peak toward the left, as it lies there
print(len(big),'boulders',len(cob),'cobbles',len(peb),'loose stones')
# --- the models
B=[];at=0;H={'big':big,'cob':cob,'peb':peb,'m':{}}
def put_(a):
    global at
    b=a.tobytes();b+=b'\0'*(-len(b)%4);B.append(b);r=at;at+=len(b);return r
TONE={'big':((158,156,152),.16),'cob':((184,176,168),.5),'peb':((178,172,164),.4)} # the stones here are pale granite: how light, and how much of the scan's own color stays
def tone(i,k):
    if not k:return i
    m,s=TONE[k];a=np.asarray(i).astype('f4');g=a.mean(2,keepdims=True);a=g+(a-g)*s;q=a[a.sum(2)>24];return Image.fromarray(np.clip((a/q.mean(0)-1)*.8*np.array(m)+np.array(m),8,250).astype('u1'))
def take(name,tris,px,key):
    for o in list(bpy.data.objects):bpy.data.objects.remove(o)
    bpy.ops.import_scene.gltf(filepath=f'{D}/m/{name}_1k/{name}.gltf');G=[o for o in bpy.context.selected_objects if o.type=='MESH'];H['m'][key]=[]
    for o in G:
        bpy.context.view_layer.objects.active=o;n=sum(len(p.vertices)-2 for p in o.data.polygons);d=o.modifiers.new('d','DECIMATE');d.ratio=min(1,tris/n);d.use_collapse_triangulate=True
        me=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh();me.transform(o.matrix_world);me.calc_loop_triangles();uv=me.uv_layers.active.data
        for p in me.polygons:p.use_smooth=True
        V={};P=[];N=[];T=[];I=[]
        for t in me.loop_triangles:
            for l in t.loops:
                vi=me.loops[l].vertex_index;k=(vi,round(uv[l].uv[0],5),round(uv[l].uv[1],5))
                if k not in V:V[k]=len(P);P.append(me.vertices[vi].co[:]);N.append(me.vertices[vi].normal[:]);T.append((uv[l].uv[0],1-uv[l].uv[1]))
                I.append(V[k])
        P=np.array(P);c=(P.min(0)+P.max(0))/2;s=(P.max(0)-P.min(0))[:2].max()/2;P=(P-c)/s
        # blender x,y,z -> game x,y,z = y,z,x  (u is z, v is x)
        f=lambda a:np.array(a,'f4')[:,[1,2,0]].astype('f4')
        H['m'][key].append([len(P),len(I),put_(f(P)),put_(f(N)),put_(np.array(T,'f4')),put_(np.array(I,'u2')),round(float((P[:,2].max()-P[:,2].min())),3)])
    j=json.load(open(f'{D}/m/{name}_1k/{name}.gltf'));u=[i['uri'] for i in j['images']]
    for tag,pat in(('c','diff'),('n','nor')):
        f=next(x for x in u if pat in x);tone(Image.open(f'{D}/m/{name}_1k/{f}').convert('RGB').resize((px,px),Image.LANCZOS),key if tag=='c' else None).save(f'{OUT}/{key}_{tag}.webp',quality=86,method=6)
take('namaqualand_boulder_04',4200,1024,'big');take('namaqualand_stones_01',190,1024,'cob');take('namaqualand_stones_01',44,512,'peb')
h=json.dumps(H,separators=(',',':')).encode();h+=b' '*(-len(h)%4);open(OUT+'/yard.bin','wb').write(struct.pack('I',len(h))+h+b''.join(B));print({k:[q[:2] for q in v] for k,v in H['m'].items()},at)
# --- the surfaces, one under the other: gravel, broomed concrete, rock, roofing grit. Color next to slope and roughness
N=('ganges_river_pebbles','brushed_concrete_03','rock_boulder_dry','clean_asphalt');S=1024;C=Image.new('RGB',(S,S*4));M=Image.new('RGB',(S,S*4))
op=lambda n,m:Image.open(f'{D}/t/{n}_{m}_2k.jpg')
for i,n in enumerate(N):
    a=np.asarray(op(n,'diffuse').convert('RGB').resize((S,S),Image.LANCZOS)).astype('f4')
    if i:a=np.clip(a/a.reshape(-1,3).mean(0)*128,0,255) # all but the gravel lend their grain, not their color
    C.paste(Image.fromarray(a.astype('u1')),(0,i*S));b=np.asarray(op(n,'nor_gl').convert('RGB').resize((S,S),Image.LANCZOS)).copy();r=op(n,'rough');r=np.asarray(r)
    r=(r/256 if r.dtype!=np.uint8 else r).astype('u1');r=r if r.ndim==2 else r[:,:,0];b[:,:,2]=np.asarray(Image.fromarray(r).resize((S,S),Image.LANCZOS));M.paste(Image.fromarray(b),(0,i*S))
C.save(OUT+'/scan_c.webp',quality=84,method=6);M.save(OUT+'/scan_n.webp',quality=84,method=6)
