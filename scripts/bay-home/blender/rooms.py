"""Everything that stands in the rooms. Feet."""
from shell import *
def shaker(run,f,side,a0,a1,h0,h1,pull=None,m='cab',p='nickel'):
    """a cabinet door or drawer front with a raised frame. pull: 'v' left, 'V' right, 'h' across"""
    g=.012;a0+=g;a1-=g;h0+=g;h1-=g;strip(m,run,f,f+side*.05,a0,a1,h0,h1,.002);k=.19 if h1-h0>.7 else .1
    if h1-h0>.55:
        for p0,p1,q0,q1 in((a0,a0+k,h0,h1),(a1-k,a1,h0,h1),(a0+k,a1-k,h0,h0+k),(a0+k,a1-k,h1-k,h1)):strip(m,run,f+side*.05,f+side*.078,p0,p1,q0,q1,.002)
    if pull:
        d=f+side*.19;b=f+side*.06
        if pull=='h':
            c=(a0+a1)/2;z=(h0+h1)/2;L=min(.28,(a1-a0)*.3);pipe(p,[P3(run,c-L,b,z),P3(run,c-L,d,z),P3(run,c+L,d,z),P3(run,c+L,b,z)],.03,4)
        else:
            x=a0+.13 if pull in'vu' else a1-.13;z=h1-.42 if pull in'vV' else h0+.42;pipe(p,[P3(run,x,b,z-.24),P3(run,x,d,z-.24),P3(run,x,d,z+.24),P3(run,x,b,z+.24)],.03,4)
def faucet(u,v,h,d=(0,1),r=.05,H=1.25,R=.32,m='nickel'):
    P=[(u,v,h),(u,v,h+H-R)]+[(u+d[0]*R*(1-math.cos(a)),v+d[1]*R*(1-math.cos(a)),h+H-R+R*math.sin(a)) for a in[pi*i/10 for i in range(1,11)]];P.append((P[-1][0],P[-1][1],P[-1][2]-.22));pipe(m,P,r,12);cyl(m,u,v,h,h+.06,.12,n=20)
    pipe(m,[(u+d[1]*.05,v+d[0]*.05,h+.3),(u+d[1]*.3,v+d[0]*.3,h+.42)],.025,8)
def toilet(u,v,h,yaw):
    with smaller(.86,u,v,h):
        M=turn(u,v,yaw,0) # tank back against v, facing +v
        box('china',u-.72,u+.72,v+.03,v+.68,h+1.25,h+2.45,.03,M=M);box('china',u-.76,u+.76,v+.01,v+.72,h+2.45,h+2.56,.015,M=M);pipe('nickel',[(u-.55,v+.68,h+2.2),(u-.55,v+.74,h+2.2),(u-.3,v+.74,h+2.17)],.025,8,M)
        lathe('china',u,v+1.35,[(.42,h),(.44,h+.1),(.36,h+.5),(.4,h+.85),(.6,h+1.2),(.62,h+1.3)],36,M,1,1.35);lathe('china',u,v+1.4,[(.5,h+1.3),(.66,h+1.31),(.67,h+1.37),(.6,h+1.42),(0.01,h+1.43)],36,M,1,1.3);box('china',u-.35,u+.35,v+.1,v+.9,h+.1,h+1.3,.06,M=M)
def ring(m,u,v,r,h,w=.025,n=40):
    """a thin circle drawn on something flat"""
    bm=bmesh.new();R=[[bm.verts.new(((u+q*math.cos(i/n*2*pi))*F,(v+q*math.sin(i/n*2*pi))*F,h*F)) for i in range(n)] for q in(r,r+w)]
    for i in range(n):bm.faces.new((R[0][i],R[1][i],R[1][(i+1)%n],R[0][(i+1)%n]))
    return put(bm,m)
def text(m,s,u,v,h,size,yaw=0,depth=.004):
    c=bpy.data.curves.new('t','FONT');c.body=s;c.size=size*F;c.extrude=depth*F;c.align_x='CENTER';c.align_y='CENTER';c.resolution_u=3;o=bpy.data.objects.new('t',c);bpy.context.scene.collection.objects.link(o)
    d=bpy.context.evaluated_depsgraph_get();me=bpy.data.meshes.new_from_object(o.evaluated_get(d));bpy.data.objects.remove(o);bm=bmesh.new();bm.from_mesh(me);bmesh.ops.transform(bm,matrix=Matrix.Translation((u*F,v*F,h*F))@Matrix.Rotation(math.radians(yaw),4,'Z'),verts=bm.verts);return put(bm,m)
def paint(run,at,side,a0,a1,h0,h1,m,holes=()):
    """a coat of another color on one side of a wall, round its openings"""
    d=at+side*.014;cut=sorted({a0,a1,*[min(max(q,a0),a1) for h in holes for q in h[:2]]})
    for x0,x1 in zip(cut,cut[1:]):
        H=sorted([(h[2],h[3]) for h in holes if h[0]<=x0+1e-6 and h[1]>=x1-1e-6]);z=h0
        for p,q in H+[(h1,h1)]:
            if p-z>.01 and x1-x0>.01:face(m,run,side,d,x0,x1,z,p)
            z=q
def shirt(m,axis,at,c,h,k=1,w=.07,sd=0):
    """a shirt on a hanger. axis x: the rod runs along u"""
    R=random.Random(sd);L=R.uniform(2.0,2.7)*k;P=[(-.2,0),(-.62,-.2),(-.86,-1.5*k),(-.66,-1.56*k),(-.56,-.75),(-.58,-L),(.58,-L+.04),(.56,-.75),(.66,-1.52*k),(.86,-1.46*k),(.62,-.2),(.2,0),(0,-.08)]
    P=[(c+x+R.uniform(-.03,.03),h-.28+z) for x,z in P];prof(m,P,at-w,at+w,axis,.012)
    pipe('trim',[P3('v' if axis=='x' else 'u',c-.55,at,h-.42),P3('v' if axis=='x' else 'u',c,at,h-.22),P3('v' if axis=='x' else 'u',c+.55,at,h-.42)],.018,5);pipe('nickel',[P3('v' if axis=='x' else 'u',c,at,h-.22),P3('v' if axis=='x' else 'u',c,at,h+.02)],.012,5)
def folded(u0,u1,v0,v1,h,ms,sd=0):
    R=random.Random(sd)
    for i,m in enumerate(ms):z=h+i*.17;soft(m,u0+R.uniform(0,.05),u1-R.uniform(0,.05),v0,v1-R.uniform(0,.06),z,z+.19,.02,sd+i,None,3,.2)
def flush(u,v,h):
    cyl('nickel',u,v,h-.08,h,.62,n=40);lathe('disc',u,v,[(.6,h-.08),(.6,h-.2),(.5,h-.27),(.02,h-.3)],40);lamps.append((u,v,h-.42,2.6))
def rug(u0,u1,v0,v1,h,base,line,seed=0):
    """a small woven rug with a diamond net"""
    box(base,u0,u1,v0,v1,h,h+.035,.006);w=min(u1-u0,v1-v0);k=w/3;n=int((u1-u0)/k+(v1-v0)/k)+1;c=.045
    for s in(1,-1):
        for i in range(-n,n+1):
            # a slanted line, kept inside the rug
            P=[]
            for t in range(0,41):
                x=u0+(u1-u0)*t/40;y=(v0 if s>0 else v1)+s*((x-u0)*1.35-i*k*1.35)
                if v0+.07<y<v1-.07 and u0+.07<x<u1-.07:P.append((x,y))
            if len(P)>1:
                a,b=P[0],P[-1];d=Vector((b[0]-a[0],b[1]-a[1]));d=d.normalized();q=Vector((-d.y,d.x))*c/2;quad(line,(a[0]-q.x,a[1]-q.y,h+.048),(b[0]-q.x,b[1]-q.y,h+.048),(b[0]+q.x,b[1]+q.y,h+.048),(a[0]+q.x,a[1]+q.y,h+.048))
def barchair(u,v,h,yaw):
    """black bucket seat on a bent steel sled"""
    M=turn(u,v,yaw);bm=bmesh.new();n=16;G=[]
    for j in range(n+1):
        R=[]
        for i in range(n+1):
            x=(i/n-.5)*2;y=j/n;w=.76*(1-.10*y**4)
            if y<.5:p=(x*w,-.66+y/.5*1.2,.03+.16*abs(x)**3+.05*(1-y/.5)**2)
            else:k=(y-.5)/.5;p=(x*w,.54+.24*math.sin(k*1.4)-.2*x*x*k,.03+1.12*k**1.15+.16*abs(x)**3*(1-k))
            R.append(bm.verts.new(((u+p[0])*F,(v+p[1])*F,(h+2.12+p[2])*F)))
        G.append(R)
    for j in range(n):
        for i in range(n):bm.faces.new((G[j][i],G[j][i+1],G[j+1][i+1],G[j+1][i]))
    bm.normal_update();B=[[bm.verts.new(q.co-q.normal*.03) for q in R] for R in G]
    for j in range(n):
        for i in range(n):bm.faces.new((B[j+1][i],B[j+1][i+1],B[j][i+1],B[j][i]))
    for A,C in((G[0],B[0]),(G[-1],B[-1]),([R[0] for R in G],[R[0] for R in B]),([R[-1] for R in G],[R[-1] for R in B])):
        for i in range(n):bm.faces.new((A[i],C[i],C[i+1],A[i+1]))
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces);put(bm,'leather',0,0,True,M,60)
    for s in(-1,1):pipe('black',[(u+s*.5,v-.45,h+2.1),(u+s*.68,v-.72,h+.06),(u+s*.68,v-.66,h+.03),(u+s*.68,v+.7,h+.03),(u+s*.68,v+.74,h+.08),(u+s*.5,v+.4,h+2.1)],.034,8,M)
    pipe('black',[(u-.62,v-.61,h+.85),(u+.62,v-.61,h+.85)],.03,8,M);pipe('black',[(u-.68,v+.7,h+.03),(u+.68,v+.7,h+.03)],.03,8,M)
def pubchair(u,v,h,yaw):
    """swivel chair in black iron: round leather seat, fanned back, ring for the feet"""
    M=turn(u,v,yaw);lathe('leather',u,v,[(.02,h+1.98),(.66,h+1.98),(.72,h+2.06),(.7,h+2.17),(.55,h+2.24),(.02,h+2.26)],32,M);cyl('black',u,v,h+1.82,h+1.98,.3,n=20,M=M)
    for a in(45,135,225,315):
        c,s=math.cos(math.radians(a)),math.sin(math.radians(a));pipe('black',[(u+c*.3,v+s*.3,h+1.86),(u+c*.5,v+s*.5,h+1.5),(u+c*.62,v+s*.62,h+.7),(u+c*.82,v+s*.82,h+.02)],.04,8,M)
    K=[(u+.67*math.cos(i/24*2*pi),v+.67*math.sin(i/24*2*pi),h+.62) for i in range(25)];pipe('black',K,.03,8,M)
    for s in(-1,1):pipe('black',[(u+s*.5,v+.42,h+2.0),(u+s*.6,v+.66,h+2.5),(u+s*.74,v+.9,h+3.55)],.045,8,M)
    for x in(-.24,-.08,.08,.24):pipe('black',[(u+x*.55,v+.7,h+2.42),(u+x*1.1,v+.8,h+2.9),(u+x*2.1,v+.89,h+3.5)],.022,6,M)
    pipe('black',[(u-.57,v+.62,h+2.42),(u,v+.72,h+2.42),(u+.57,v+.62,h+2.42)],.025,6,M);prof('walnut',[(v+.83,h+3.48),(v+.83,h+3.7),(v+.97,h+3.72),(v+.97,h+3.5)],u-.8,u+.8,'x',.008,M)
def officechair(u,v,h,yaw):
    M=turn(u,v,yaw);soft('leather',u-.85,u+.85,v-.85,v+.8,h+1.45,h+1.85,.07,1,M,5);soft('leather',u-.82,u+.82,v+.62,v+1.0,h+1.9,h+3.95,.03,2,M,6);soft('leather',u-.62,u+.62,v+.52,v+.74,h+3.1,h+3.85,.03,3,M,4);soft('leather',u-.62,u+.62,v+.52,v+.74,h+2.1,h+2.95,.03,4,M,4)
    for s in(-1,1):pipe('black',[(u+s*.8,v+.5,h+1.6),(u+s*1.02,v+.45,h+1.75),(u+s*1.02,v+.35,h+2.45),(u+s*1.0,v-.45,h+2.42)],.055,8,M);soft('leather',u+s*1.0-.12,u+s*1.0+.12,v-.5,v+.4,h+2.4,h+2.56,.02,5,M,3)
    cyl('black',u,v,h+.45,h+1.45,.09,n=14,M=M)
    for a in range(5):
        c,s=math.cos(a*1.2566),math.sin(a*1.2566);pipe('black',[(u,v,h+.5),(u+c*.5,v+s*.5,h+.4),(u+c*1.0,v+s*1.0,h+.27)],.06,8,M);cyl('black',u+c*1.0,v+s*1.0,h,h+.2,.1,n=12,M=M)
def tripod(u,v,h):pass
def lampshade(u,v,h):lathe('shade',u,v,[(.2,h-.02),(.55,h-.02),(.55,h-.5),(0.02,h-.5)],36);lathe('nickel',u,v,[(.57,h-.03),(.57,h-.06)],36);lathe('nickel',u,v,[(.57,h-.47),(.57,h-.5)],36);cyl('trim',u,v,h-.06,h,.25);lamps.append((u,v,h-.62,2.2))
def cage(u,v,h,r=.62,ht=1.3,m='nickel'):
    pipe(m,[(u,v,h),(u,v,h-.9)],.025,8);cyl(m,u,v,h-.05,h,.22)
    for i in range(8):
        a=i/8*2*pi;pipe(m,[(u+r*math.sin(t)*math.cos(a),v+r*math.sin(t)*math.sin(a),h-.9-ht/2+ht/2*math.cos(t)) for t in[pi*k/10 for k in range(11)]],.018,6)
    for i in range(3):a=i*2.09;cyl('trim',u+.16*math.cos(a),v+.16*math.sin(a),h-1.75,h-1.45,.05);cyl('bulb',u+.16*math.cos(a),v+.16*math.sin(a),h-1.45,h-1.2,.06,.02,10)
    lamps.append((u,v,h-1.5,2.4))
def chair(u,v,h,yaw,m='fab2'):
    M=turn(u,v,yaw);soft(m,u-.8,u+.8,v-.75,v+.8,h+1.25,h+1.62,.05,1,M,3);soft(m,u-.78,u+.78,v-.92,v-.68,h+1.4,h+3.25,.01,2,M,4)
    for x in(-.68,.68):
        for y in(-.75,.68):box('ash',u+x-.07,u+x+.07,v+y-.07,v+y+.07,h,h+1.35,.005,M=M)
def stool(u,v,h,yaw):
    M=turn(u,v,yaw);bm=bmesh.new();n=14;G=[]
    for j in range(n+1):
        R=[]
        for i in range(n+1):
            x=(i/n-.5)*2;y=j/n;w=.72*(1-.12*y**3)
            if y<.55:p=(x*w,-.62+y/.55*1.15,.02+.13*x*x+.05*(1-y/.55)**2)
            else:
                k=(y-.55)/.45;p=(x*w*(1-.12*k),.53+.28*math.sin(k*1.45)-.16*x*x*k,.02+.95*k**1.25+.13*x*x*(1-k))
            R.append(bm.verts.new(((u+p[0])*F,(v+p[1])*F,(h+2.1+p[2])*F)))
        G.append(R)
    for j in range(n):
        for i in range(n):bm.faces.new((G[j][i],G[j][i+1],G[j+1][i+1],G[j+1][i]))
    bm.normal_update();B=[[bm.verts.new(q.co-q.normal*.016) for q in R] for R in G]
    for j in range(n):
        for i in range(n):bm.faces.new((B[j+1][i],B[j+1][i+1],B[j][i+1],B[j][i]))
    for A,C in((G[0],B[0]),(G[-1],B[-1]),([R[0] for R in G],[R[0] for R in B]),([R[-1] for R in G],[R[-1] for R in B])):
        for i in range(n):bm.faces.new((A[i],C[i],C[i+1],A[i+1]))
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces);put(bm,'shell',0,0,True,M,60)
    for a in range(4):
        x,y=(1,1,-1,-1)[a],(1,-1,-1,1)[a];pipe('black',[(u+x*.35,v+y*.3,h+2.1),(u+x*.68,v+y*.62,h)],.03,8,M)
    for z,s in((.75,.56),):pipe('black',[(u+x*s*1.0,v+y*s*.92,h+z) for x,y in((1,1),(1,-1),(-1,-1),(-1,1),(1,1))],.025,8,M)
def shower_rod(u0,u1,v,h):pipe('nickel',[(u0,v,h),(u1,v,h)],.045,10)
def curtain(m,run,at,a0,a1,h0,h1,amp=.12,waves=9,seed=0):
    bm=bmesh.new();N=waves*10;G=[]
    for j in(0,1,2,3,4,5,6):
        k=j/6;R=[]
        for i in range(N+1):
            x=i/N;o=amp*(.55+.45*k)*(math.sin(x*waves*2*pi+.6*math.sin(x*7+seed)))+.03*math.sin(x*23+k*2);R.append(bm.verts.new(Vector(P3(run,a0+(a1-a0)*x,at+o,h1+(h0-h1)*k))*F))
        G.append(R)
    for j in range(6):
        for i in range(N):bm.faces.new((G[j][i],G[j][i+1],G[j+1][i+1],G[j+1][i]))
    return put(bm,m,0,0,True,None,80)
def towel(run,at,side,a,h,w=1.3,d=1.6,m='towel'):
    pipe('nickel',[P3(run,a-w*.7,at,h),P3(run,a-w*.7,at+side*.2,h),P3(run,a+w*.7,at+side*.2,h),P3(run,a+w*.7,at,h)],.03,8);soft(m,*(sorted((a-w/2,a+w/2))+sorted((at+side*.13,at+side*.29)) if run=='u' else sorted((at+side*.13,at+side*.29))+sorted((a-w/2,a+w/2))),h-d,h+.06,.01,5,None,4)
def kitchen():
    h=F1;top=h+3;G='marble'
    # along the back of the hall: fridge, then the corner; along the shared wall: range in the middle
    f=32.2;box('black',10.0,13.0,f,f+2.35,h+.05,h+5.95,.01);block(9.9,13.1,f,f+2.7)
    for a,b in((10.02,11.49),(11.51,12.98)):box('bsteel',a,b,f+2.37,f+2.58,h+2.35,h+5.95,.02)
    box('bsteel',10.02,12.98,f+2.37,f+2.58,h+1.25,h+2.31,.02);box('bsteel',10.02,12.98,f+2.37,f+2.58,h+.12,h+1.21,.02)
    for x in(11.36,11.64):pipe('steel',[(x,f+2.58,h+2.7),(x,f+2.72,h+2.75),(x,f+2.72,h+5.5),(x,f+2.58,h+5.55)],.035,8)
    for z in(2.15,1.05):pipe('steel',[(10.4,f+2.58,h+z),(10.4,f+2.72,h+z),(12.6,f+2.72,h+z),(12.6,f+2.58,h+z)],.035,8)
    box('screen',10.35,11.05,f+2.57,f+2.6,h+3.6,h+4.9,.004);box('glassb',11.75,12.8,f+2.57,f+2.6,h+2.55,h+5.75,.004)
    # upper cabinets with crown. tops at 7 and a half feet
    U0,U1=h+4.5,h+7.35
    def crown(run,at,side,a,b):prof('cab',[(at+side*(-.02),U1),(at+side*.06,U1),(at+side*.22,U1+.26),(at+side*.22,U1+.33),(at+side*(-.02),U1+.33)],a,b,'x' if run=='u' else 'y')
    box('cab',9.95,13.1,f,f+2.0,h+6.0,U1);shaker('u',f+2.0,1,9.95,11.52,h+6.05,U1,'U');shaker('u',f+2.0,1,11.52,13.1,h+6.05,U1,'u');crown('u',f+2.0,1,9.9,13.1)
    box('cab',2.3,8.55,f,f+1.05,U0,U1)
    for z in(U0,U0+.95,U0+1.9,U1-.07):box('cab',8.55,9.95,f,f+1.0,z,z+.07)
    box('cab',8.55,9.95,f,f+.04,U0,U1);box('cab',8.55,8.66,f,f+1.05,U0,U1);box('cab',9.84,9.95,f,f+1.05,U0,U1)
    for i,(z,m) in enumerate(((U0+.07,'mug1'),(U0+.07,'mug2'),(U0+1.02,'china'),(U0+1.02,'mug1'),(U0+1.97,'china'),(U0+1.97,'mug2'))):
        x=8.95+(i%2)*.52;lathe(m,x,f+.55,[(.12,z),(.15,z+.03),(.16,z+.36),(.14,z+.36),(.13,z+.06)],20);pipe(m,[(x+.15,f+.55,z+.3),(x+.25,f+.55,z+.26),(x+.25,f+.55,z+.12),(x+.15,f+.55,z+.07)],.02,6)
    x=2.35
    for w,p in((1.24,'U'),(1.24,'u'),(1.24,'U'),(1.24,'u'),(1.24,'U')):shaker('u',f+1.05,1,x,x+w,U0,U1,p);x+=w
    crown('u',f+1.05,1,2.2,9.9)
    w0=.3;box('cab',w0,w0+1.05,f,37.5,U0,U1);box('cab',w0,w0+1.05,40,42.6,U0,U1);box('cab',w0,w0+1.05,37.5,40,h+5.95,U1)
    poly('cab',[(w0,f),(2.45,f),(2.45,f+1.07),(w0+1.07,f+2.15),(w0,f+2.15)],U0,U1)
    y=34.45
    for w,p in((1.5,'U'),(1.5,'u')):shaker('v',w0+1.05,1,y,y+w,U0,U1,p);y+=w
    for a,b,p in((37.5,38.75,'U'),(38.75,40,'u')):shaker('v',w0+1.05,1,a,b,h+5.98,U1,p)
    for a,b,p in((40,41.3,'U'),(41.3,42.6,'u')):shaker('v',w0+1.05,1,a,b,U0,U1,p)
    crown('v',w0+1.05,1,f+2,42.65)
    # microwave over the range
    box('bsteel',w0,w0+1.3,37.53,39.97,h+4.55,h+5.93,.01);box('glassb',w0+1.3,w0+1.32,37.62,39.3,h+4.7,h+5.85,.004);box('screen',w0+1.3,w0+1.315,39.45,39.9,h+4.75,h+5.8);pipe('steel',[(w0+1.3,39.36,h+4.8),(w0+1.42,39.36,h+4.85),(w0+1.42,39.36,h+5.65),(w0+1.3,39.36,h+5.7)],.03,8)
    # lower cabinets
    box('cab',w0,9.9,f,f+1.95,h+.35,h+2.88);box('cab',w0,w0+1.95,f,37.48,h+.35,h+2.88);box('cab',w0,w0+1.95,40.02,42.6,h+.35,h+2.88);box('dark',w0,9.9,f,f+1.7,h,h+.35);box('dark',w0,w0+1.7,f,42.5,h,h+.35)
    block(.3,9.9,f,f+2.2);block(.3,2.6,f,42.7)
    x=3.0
    for w in(1.7,1.7,1.75,1.75):shaker('u',f+1.95,1,x,x+w,h+2.25,h+2.85,'h');shaker('u',f+1.95,1,x,x+w,h+.38,h+2.22,'V' if int(x*10)%2 else 'v');x+=w
    for a,b in((35.0,36.24),(36.24,37.46)):shaker('v',w0+1.95,1,a,b,h+2.25,h+2.85,'h');shaker('v',w0+1.95,1,a,b,h+.38,h+2.22,'V')
    for a,b in((40.05,41.32),(41.32,42.58)):shaker('v',w0+1.95,1,a,b,h+2.25,h+2.85,'h');shaker('v',w0+1.95,1,a,b,h+.38,h+2.22,'V' if a<41 else 'v')
    poly(G,[(w0,f),(9.95,f),(9.95,f+2.08),(w0+2.08+.3,f+2.08),(w0+2.08,f+2.38),(w0+2.08,37.5),(w0,37.5)],h+2.88,top,.006);box(G,w0,w0+2.08,40,42.68,h+2.88,top,.006)
    box('mosaic',w0,9.95,f+.01,f+.03,top,U0);box('mosaic',w0+.0,w0+.02,f,42.6,top,U0)
    # range
    box('bsteel',w0,w0+2.05,37.53,39.97,h+.1,h+2.95,.008);box('glassb',w0+.1,w0+2.1,37.5,40,h+2.95,h+3.03,.006);box('bsteel',w0+2.05,w0+2.15,37.55,39.95,h+.95,h+2.5,.01);box('glassb',w0+2.15,w0+2.17,37.85,39.65,h+1.15,h+2.15,.004);box('bsteel',w0+2.05,w0+2.15,37.55,39.95,h+.15,h+.88,.01);box('bsteel',w0+2.05,w0+2.2,37.55,39.95,h+2.55,h+2.95,.02)
    pipe('steel',[(w0+2.15,37.8,h+2.35),(w0+2.32,37.8,h+2.35),(w0+2.32,39.7,h+2.35),(w0+2.15,39.7,h+2.35)],.04,10)
    for y in(37.85,38.2,39.3,39.65):cyl('steel',y,h+2.75,w0+2.2,w0+2.32,.1,axis='x',n=18)
    for a,b,r in((.65,38.1,.32),(.65,39.35,.27),(1.6,38.1,.27),(1.6,39.35,.38)):ring('ring',w0+a,b,r,h+3.046)
    # island: sink and dishwasher on the cooking side, seats on the other
    with smaller(.88,9.3,39.5,h):
        a0,a1,b0,b1=6.0,13.4,38.0,41.2;box('cab',a0+.15,8.25,b0+.12,b0+2.15,h+.35,h+2.88);box('cab',11.05,a1-.15,b0+.12,b0+2.15,h+.35,h+2.88);box('cab',8.25,11.05,b0+.12,b0+2.15,h+.35,h+2.1);box('cab',8.25,11.05,b0+.12,b0+.25,h+2.1,h+2.88);box('cab',8.25,11.05,b0+2.02,b0+2.15,h+2.1,h+2.88);box('dark',a0+.3,a1-.3,b0+.4,b0+2.0,h,h+.35);block(a0,a1-.3,b0,b1-.7)
        sx0,sx1,sy0,sy1=8.35,10.95,b0+.3,b0+1.95
        for c in((a0,sx0,b0,b1),(sx1,a1,b0,b1),(sx0,sx1,b0,sy0),(sx0,sx1,sy1,b1)):box(G,*c,h+2.88,top)
        box('sink',sx0-.06,sx1+.06,sy0-.06,sy0+.08,top,top+.03,.004);box('sink',sx0-.06,sx1+.06,sy1-.1,sy1+.06,top,top+.03,.004);box('sink',sx0-.06,sx0+.08,sy0,sy1,top,top+.03,.004);box('sink',sx1-.08,sx1+.06,sy0,sy1,top,top+.03,.004)
        for c in((sx0,sx0+.05,sy0,sy1),(sx1-.05,sx1,sy0,sy1),(sx0,sx1,sy0,sy0+.05),(sx0,sx1,sy1-.05,sy1)):box('sink',*c,h+2.2,top)
        box('sink',sx0,sx1,sy0,sy1,h+2.15,h+2.2);cyl('nickel',(sx0+sx1)/2,(sy0+sy1)/2,h+2.2,h+2.22,.16,n=24);faucet((sx0+sx1)/2,sy1+.12,top,(0,-1),.055,1.45,.36,'chrome')
        for a,b,p in((8.2,9.65,'V'),(9.65,11.1,'v')):shaker('u',b0+.12,-1,a,b,h+.38,h+2.85,p)
        box('bsteel',6.28,8.1,b0-.0,b0+.12,h+.4,h+2.85,.012);box('black',6.3,8.08,b0-.012,b0,h+2.55,h+2.83);pipe('bsteel',[(6.45,b0,h+2.42),(6.5,b0-.17,h+2.42),(7.88,b0-.17,h+2.42),(7.93,b0,h+2.42)],.05,10)
        for z0,z1 in((2.25,2.85),(1.35,2.22),(.38,1.32)):strip('cab','u',b0+.05,b0+.12,11.14,13.2,h+z0,h+z1,.004);pipe('nickel',[(11.75,b0+.05,h+(z0+z1)/2),(11.75,b0-.09,h+(z0+z1)/2),(12.6,b0-.09,h+(z0+z1)/2),(12.6,b0+.05,h+(z0+z1)/2)],.03,4)
        strip('trim','v',a1-.15,a1-.1,b0+.12,b0+2.15,h,h+.3,.004)
        outlet('v',a1-.15,1,b0+1.1,h+2.2)
        for u in(7.1,9.0,10.9,12.7):barchair(u,b1+.5,h,0)
    for u in(7.9,11.5):
        cyl('chrome',u,39.6,C1-.07,C1,.2,n=28);pipe('chrome',[(u,39.6,C1),(u,39.6,h+6.5)],.012,6);cyl('chrome',u,39.6,h+6.42,h+6.5,.2,n=28)
        for a in range(3):
            x,y=u+.11*math.cos(a*2.09),39.6+.11*math.sin(a*2.09);z=h+5.45-a*.16;lathe('tube',x,y,[(.085,z),(.09,z+.02),(.09,h+6.35),(.085,h+6.36)],16);cyl('chrome',x,y,h+6.3,h+6.44,.095,n=16);cyl('bulb',x,y,z+.3,h+6.1,.03,n=10)
        lamps.append((u,39.6,h+5.1,1.6))
    # little things on the counter
    lathe('china',5.2,33.3,[(.28,top),(.3,top+.6),(.24,top+.62),(.24,top+.1)],24)
    for i,(r,t) in enumerate(((0,.9),(1.7,1.0),(3.1,.85),(4.4,.95))):pipe('ash',[(5.2,33.3,top+.3),(5.2+.16*math.cos(r),33.3+.16*math.sin(r),top+.3+t)],.025,6)
    box('bsteel',7.2,8.5,32.5,33.4,top,top+.72,.03);box('dark',7.4,8.3,32.65,32.8,top+.715,top+.725);box('dark',7.4,8.3,33.05,33.2,top+.715,top+.725)
    # coffee maker by the range
    box('black',.55,1.35,40.6,41.35,top,top+.12,.02);box('black',.5,.85,40.6,41.35,top+.1,top+1.2,.02);box('black',.5,1.35,40.58,41.37,top+.95,top+1.3,.03);lathe('glassb',1.05,40.98,[(.24,top+.13),(.27,top+.3),(.26,top+.6),(.17,top+.72)],24);box('silver',1.35,1.365,40.75,41.2,top+1.02,top+1.2,.003)
    with smaller(.88,9.3,39.5,h):
        lathe('soap',11.2,39.75,[(.11,top),(.11,top+.4),(.04,top+.48),(.03,top+.6)],18)
def dining():
    h=F1;a0,a1,b0,b1=2.1,5.3,43.5,48.7;t=h+3.0
    with smaller(.84,2.7,47.0,h):
        for i in range(5):box('walnut',a0+i*.64+.004,a0+(i+1)*.64-.004,b0+.5,b1-.5,t-.14,t,.006)
        for y in(b0,b1-.5):box('walnut',a0,a1,y+.004,y+.496,t-.14,t,.006)
        box('walnut',a0+.35,a1-.35,b0+.45,b1-.45,t-.5,t-.14,.006)
        for y in(b0+1.0,b1-1.5):box('walnut',a0+.55,a0+.95,y,y+.5,h,t-.5,.01);box('walnut',a1-.95,a1-.55,y,y+.5,h,t-.5,.01);box('walnut',a0+.35,a1-.35,y-.06,y+.56,h,h+.28,.02)
        box('walnut',a0+1.4,a1-1.4,b0+1.5,b1-1.5,h+.55,h+.85,.01);block(a0,a1,b0,b1)
        for v,y in((44.9,0),(47.2,0)):pubchair(a1+.55,v,h,-90+y)
        pubchair(3.6,b0-.75,h,180);pubchair(3.7,b1+.7,h,0)
        lathe('wick',3.6,46.1,[(.38,t+.01),(.48,t+.45),(.5,t+.5),(.44,t+.5),(.36,t+.06)],26)
        for i in range(9):rock('cone',3.6+.24*math.cos(i*2.3)*(i%3)/2,46.1+.24*math.sin(i*2.3)*(i%3)/2,t+.38,.12,i,.9,1)
    for a,b,z in((43.3,45.5,5.35),(45.9,47.9,4.95),(48.3,50.4,5.35)):
        box('shelf',.3,1.0,a,b,h+z,h+z+.13,.005)
        for y in(a+.35,b-.35):pipe('trim',[(.3,y,h+z-.42),(.33,y,h+z-.02),(.85,y,h+z-.02)],.025,6);pipe('trim',[(.32,y,h+z-.4),(.6,y,h+z-.2),(.8,y,h+z-.02)],.02,6)
    z=h+5.48
    for i,(y,w,k,m) in enumerate(((43.7,.45,.55,'art1'),(44.25,.5,.42,'art2'),(44.85,.4,.6,'art1'))):box('frame',.5,.56,y,y+w,z,z+k,.004);box(m,.56,.565,y+.05,y+w-.05,z+.05,z+k-.05)
    lathe('soap',.62,46.4,[(.13,h+5.08),(.15,h+5.36),(.09,h+5.5)],18);lathe('candle',.62,47.5,[(.14,h+5.08),(.14,h+5.38),(.02,h+5.38)],18)
    lathe('wick',.62,48.9,[(.15,z),(.19,z+.25),(.17,z+.26)],18);plant(.62,48.9,z+.2,.3,14,3);lathe('china',.62,50.0,[(.1,z),(.17,z+.14),(.12,z+.34)],18)
    # the bin at the end of the counter
    box('black',.45,1.45,42.72,43.3,h,h+2.0,.04);box('bsteel',.42,1.48,42.7,43.32,h+2.0,h+2.12,.03)
def plant(u,v,h,r,n,sd=0):
    R=random.Random(sd)
    for i in range(n):
        a=R.random()*2*pi;k=R.uniform(.5,1)*r;z=R.uniform(.4,1.2)*r;x,y=math.cos(a),math.sin(a);w=.05
        quad('leaf',(u,v,h),(u+x*k*.6-y*w,v+y*k*.6+x*w,h+z),(u+x*k,v+y*k,h+z*.75),(u+x*k*.6+y*w,v+y*k*.6-x*w,h+z))
def living():
    h=F1;s=W-T;cv=43.9
    # carpet set into the plank floor, its near edge cut on a slant
    poly('carpet',[(15.7,D1-T),(15.7,42.3),(19.2,39.7),(s,39.7),(s,D1-T)],h-.02,h+.045,.004)
    # the white panel, the floating shelf in three parts, and the television
    box('trim',s-.12,s,cv-3.2,cv+3.1,h+1.75,h+6.3,.006);a,b=cv-3.75,cv+3.55
    box('trim',s-1.3,s,a,b,h+2.02,h+2.1,.004);box('trim',s-1.3,s,a,b,h+1.28,h+1.36,.004);box('trim',s-.1,s,a,b,h+1.28,h+2.1)
    for y in(a,a+2.4,b-2.5,b-.08):box('trim',s-1.3,s,y,y+.08,h+1.28,h+2.1,.003)
    block(s-1.3,s,a,b);box('black',s-.34,s-.14,cv-3.1,cv+3.1,h+2.75,h+6.25,.012);box('screen',s-.36,s-.335,cv-3.07,cv+3.07,h+2.79,h+6.21);box('black',s-.9,s-.55,cv-1.6,cv+1.6,h+2.1,h+2.3,.02);box('black',s-1.05,s-.35,cv-.7,cv+.6,h+1.37,h+1.6,.01)
    # taupe sectional: the long side toward the kitchen, the open end under the window, an ottoman in front
    with smaller(.84,30.6,50.3,h):
        g='taupe'
        def seat(u0,u1,v0,v1,back,sd):
            a,b,c,d=u0+.02,u1-.02,v0+.02,v1-.02;soft(g,a,b,c,d,h+.3,h+1.05,.015,sd,None,5,.1)
            if back=='u':soft(g,a+.85,b,c,d,h+1.0,h+1.68,.07,sd+1,None,6,.2);soft(g,a,a+.95,c,d,h+.35,h+2.6,.02,sd+2,None,5,.16);soft(g,a+.3,a+1.35,c+.03,d-.03,h+1.6,h+3.05,.05,sd+3,None,6,.24)
            elif back=='v':soft(g,a,b,c,d-.85,h+1.0,h+1.68,.07,sd+1,None,6,.2);soft(g,a,b,d-.95,d,h+.35,h+2.6,.02,sd+2,None,5,.16);soft(g,a+.03,b-.03,d-1.35,d-.3,h+1.6,h+3.05,.05,sd+3,None,6,.24)
            else:soft(g,a,b,c,d,h+1.0,h+1.68,.07,sd+1,None,7,.18)
        for i,v in enumerate((40.9,43.2)):seat(14.0,17.3,v,v+2.3,'u',i*5)
        seat(14.0,17.3,45.5,47.0,'u',12)
        soft(g,14.0,17.3,47.0,50.3,h+.3,h+1.05,.015,15,None,5,.1);soft(g,14.85,17.3,47.0,49.45,h+1.0,h+1.68,.06,16,None,6,.2);soft(g,14.0,14.95,47.0,50.3,h+.35,h+2.6,.02,17,None,5,.16);soft(g,14.0,17.3,49.35,50.3,h+.35,h+2.6,.02,18,None,5,.16);soft(g,14.3,15.6,47.6,49.9,h+1.6,h+3.0,.05,19,None,6,.24)
        seat(17.3,19.9,47.0,50.3,'v',20);seat(19.9,23.0,47.0,50.3,'',26)
        soft(g,14.0,17.2,40.0,40.92,h+.3,h+2.2,.05,30,None,6,.2)
        block(14.8,17.4,39.9,50.4);block(17.3,23.1,46.9,50.4)
        for i,(u,v,y,m) in enumerate(((15.65,41.6,70,'stripe'),(15.7,46.3,95,'stripe'),(18.6,48.9,10,'stripe'),(20.9,49.0,-8,'tan'))):M=turn(u,v,y);soft(m,u-.75,u+.75,v-.24,v+.24,h+1.66,h+2.9,.02,60+i,M,6,.3)
        soft(g,20.6,23.8,40.4,43.4,h+.28,h+1.45,.05,40,None,8,.1);soft(g,20.57,23.83,40.37,43.43,h+1.28,h+1.62,.03,41,None,8,.14);block(20.6,23.8,40.4,43.4)
        for u in(20.85,23.55):
            for v in(40.65,43.15):cyl('black',u,v,h+.04,h+.3,.09,n=12)
        box('black',22.0,22.5,41.3,41.45,h+1.62,h+1.67,.01)
    # round side table on hairpin legs
    with smaller(.84,18.9,40.9,h):
        u,v=18.9,40.9;cyl('walnut',u,v,h+1.8,h+1.94,.82,n=48,b=.006);block(u-.7,u+.7,v-.7,v+.7)
        for a in range(4):
            c,q=math.cos(a*1.571+.4),math.sin(a*1.571+.4)
            for d in(-.22,.22):pipe('black',[(u+c*.55-q*d,v+q*.55+c*d,h+1.8),(u+c*.3,v+q*.3,h+.9),(u+c*.62+q*d,v+q*.62-c*d,h+.06)],.018,6)
    # crystal lights each side of the triple window
    for u in(16.0,27.9):
        y=D1-T;box('chrome',u-.14,u+.14,y-.05,y,h+5.25,h+5.75,.01);cyl('chrome',u,y-.28,h+5.3,h+5.36,.3,n=24)
        for a in range(11):q=a/11*2*pi;cyl('crys',u+.25*math.cos(q),y-.28+.25*math.sin(q),h+5.36,h+5.95+.07*(a%2),.06,.055,8)
        cyl('ember',u,y-.28,h+5.4,h+5.75,.06,n=10);lamps.append((u,y-.75,h+5.9,.6))
def entry():
    h=F1;s=W-T
    lathe('nickel',27.2,20,[(.25,C1-.06),(.25,C1)],24);pipe('nickel',[(27.2,20,C1),(27.2,20,C1-.45)],.03,8);R=random.Random(4)
    for k,(r,z0,z1) in enumerate(((.95,C1-.5,C1-1.15),(.72,C1-.95,C1-1.5),(.45,C1-1.3,C1-1.8))):
        for z in(z0,z1):lathe('nickel',27.2,20,[(r,z),(r+.02,z-.035),(r,z-.07)],40)
        n=int(r*26)
        for i in range(n):a=i/n*2*pi;pipe('wire',[(27.2+(r+.01)*math.cos(a),20+(r+.01)*math.sin(a),z0-.03),(27.2+(r+.01)*math.cos(a),20+(r+.01)*math.sin(a),z1-.03)],.011,4)
        for j in range(1,4):z=z0+(z1-z0)*j/4-.03;lathe('wire',27.2,20,[(r+.01,z+.011),(r+.022,z),(r+.01,z-.011)],40)
    for a in range(4):cyl('bulb',27.2+.25*math.cos(a*1.57),20+.25*math.sin(a*1.57),C1-1.0,C1-.75,.06)
    lamps.append((27.2,20,C1-1.95,2.4))
    box('ash',s-.07,s,18.6,22.4,h+5.35,h+5.75,.005)
    for i in range(5):y=19+i*.8;pipe('black',[(s-.07,y,h+5.65),(s-.3,y,h+5.6),(s-.32,y,h+5.72)],.025,6);pipe('black',[(s-.07,y,h+5.5),(s-.2,y,h+5.35),(s-.3,y,h+5.42)],.025,6)
    for i,(y,m) in enumerate(((19.05,'coat1'),(20.65,'coat2'),(22.1,'coat3'))):coat(m,s-.3,y,h+5.55,i)
    rug(25.0,29.2,17.0,19.9,h,'cream','black')
    # a chair with a blue cushion under the coats
    with smaller(.85,s,23.4,h):
        u,v=s-1.05,23.4;block(u-.9,u+.9,v-.85,v+.85)
        for x in(-.8,.8):
            for y in(-.72,.72):pipe('oakw',[(u+x*.92,v+y*.92,h+1.35),(u+x,v+y,h)],.06,8)
        box('oakw',u-.85,u+.85,v-.78,v+.78,h+1.28,h+1.42,.02);soft('blue',u-.78,u+.72,v-.72,v+.72,h+1.4,h+1.72,.05,7,None,5)
        for x,y in((.8,-.74),(.8,.74)):pipe('oakw',[(u+x,v+y,h+1.35),(u+x+.08,v+y,h+2.35)],.06,8)
        box('oakw',u+.8,u+.9,v-.8,v+.8,h+1.95,h+2.4,.03)
    # the chime over the foot of the stairs
    box('bsteel',20.6,21.2,D0+.2,D0+.3,h+7.5,h+8.3,.03)
def coat(m,u,v,h,seed):
    bm=bmesh.new();n=40;G=[]
    for r,z in((.1,0),(.13,.06),(.3,.2),(.42,.5),(.43,1.2),(.45,2.0),(.48,2.6),(.47,2.72)):
        R=[]
        for i in range(n):
            a=i/n*2*pi;k=1+.13*(z/2.7)*math.sin(a*7+seed*2)+.05*math.sin(a*13+z*2);R.append(bm.verts.new(((u+r*.5*k*math.cos(a))*F,(v+r*1.12*k*math.sin(a))*F,(h-z)*F)))
        G.append(R)
    for A,B in zip(G,G[1:]):
        for i in range(n):bm.faces.new((A[i],B[i],B[(i+1)%n],A[(i+1)%n]))
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces);put(bm,m,0,0,True,None,80)
    for s in(-1,1):pipe(m,[(u-.02,v+s*.33,h-.3),(u-.05,v+s*.5,h-.7),(u-.08,v+s*.55,h-1.5),(u-.07,v+s*.52,h-2.25)],.13,12)
def baths():
    h=F1
    # one wall near black, the rest sage
    paint('u',D0+.2,1,.3,4.9,h,C1,'onyx');paint('v',.3,1,24.4,31.8,h,C1,'sage');paint('v',4.9,-1,24.4,31.8,h,C1,'sage',[(28.45,31.55,h,h+7)]);paint('u',31.8,-1,.3,4.9,h,C1,'sage')
    box('vent',1.9,2.8,26.4,27.3,C1-.05,C1,.01);light_bar('u',31.8,-1,2.9,h+7.25,3);lathe('china',.85,25.2,[(.3,h),(.37,h+.95),(.35,h+.95),(.29,h+.05)],24);lathe('china',3.0,24.9,[(.12,h),(.12,h+.35),(.05,h+.38)],14);pipe('trim',[(3.0,24.9,h+.35),(3.0,24.9,h+1.3)],.03,6);lathe('soap',3.5,31.45,[(.09,h+2.9),(.09,h+3.25),(.03,h+3.32),(.03,h+3.45)],14)
    # half bath: toilet on one side, pedestal sink and mirror on the other
    toilet(1.6,24.42,h,0);block(.8,2.4,24.4,26.6);u,v=2.9,31.8
    lathe('china',u,v-.75,[(.34,h),(.33,h+.1),(.22,h+.5),(.2,h+2.0),(.3,h+2.2)],28);M=None
    lathe('china',u,v-.8,[(.3,h+2.15),(.75,h+2.55),(.88,h+2.78),(.86,h+2.84),(.68,h+2.82),(.5,h+2.62),(.02,h+2.52)],40,None,1.1,.85);box('china',u-.75,u+.75,v-.45,v,h+2.45,h+2.9,.03);block(2,3.8,30.3,31.8)
    faucet(u,v-.3,h+2.9,(0,-1),.045,.6,.24);box('mirror',u-.78,u+.78,v-.055,v-.05,h+3.75,h+6.45)
    for a,b,c,d in((u-1,u-.78,h+3.55,h+6.65),(u+.78,u+1,h+3.55,h+6.65),(u-.78,u+.78,h+3.55,h+3.75),(u-.78,u+.78,h+6.45,h+6.65)):box('silver',a,b,v-.12,v,c,d,.012)
    pipe('nickel',[(.3,27.8,h+2.2),(.55,27.8,h+2.2),(.55,28.3,h+2.2)],.025,8);pipe('towel',[(.55,27.86,h+2.2),(.55,28.26,h+2.2)],.19,20);pipe('nickel',[(.3,30.6,h+4.9),(.45,30.6,h+4.9),(.45,30.6,h+5.0)],.03,6);soft('yellow',.36,.56,30.35,30.85,h+3.3,h+4.95,.02,4,None,4);can(2.6,28,C1)
    h=F2;level[0]=F2
    # hall bath: dark vanity, tub with a curtain
    s=W-T;box('esp',s-1.75,s,28.6,32.4,h+.35,h+2.75);box('dark',s-1.5,s,28.7,32.3,h,h+.35);block(s-1.8,s,28.5,32.5)
    for a,b,p in((28.62,29.85,'V'),(29.85,31.1,'v')):shaker('v',s-1.75,-1,a,b,h+.4,h+2.7,p,'esp')
    for z0,z1 in((2.0,2.7),(1.2,1.95),(.4,1.15)):shaker('v',s-1.75,-1,31.1,32.38,h+z0,h+z1,'h','esp')
    box('marble',s-1.88,s,28.5,32.5,h+2.75,h+2.88,.006);box('marble',s-.08,s,28.5,32.5,h+2.88,h+3.2,.004);basin(s-1.05,29.85,h+2.88,1.55,1.15);faucet(s-.28,29.85,h+2.98,(-1,0),.05,.62,.26)
    box('mirror',s-.03,s-.02,28.7,32.3,h+3.35,h+6.5);light_bar('v',s,-1,30.5,h+6.95,3)
    toilet(s,33.55,h,90);block(s-2.4,s,32.8,34.3)
    tub(24.9,s,34.65,37.2,h);shower_rod(24.7,s,34.75,h+6.75);wall('v',24.75,34.6,37.25,F2,C2,.3,'wall','wall');curtain('plaid','u',34.75,25.2,28.2,h+.25,h+6.7,.11,10);box('towel3',24.9,27.2,31.0,32.4,h+.02,h+.07,.02);box('towel3',23.6,25.6,33.2,34.4,h+.02,h+.07,.02);can(25.5,31.5,C2);can(27.3,36,C2)
    towel('v',22.2,1,33.5,h+4.5,1.4,1.8)
    box('tile',22.2,s,28,37.2,h,h+.02)
    # laundry: sage, and dark behind the machines
    paint('u',37.2,-1,17.4,21.8,h,C2,'onyx');paint('v',17.4,1,31.8,37.2,h,C2,'sage');paint('v',21.8,-1,31.8,37.2,h,C2,'sage');paint('u',31.8,1,17.4,21.8,h,C2,'sage',[(17.95,21.15,h,h+7)])
    box('tile',17.4,21.8,31.8,37.2,h,h+.02)
    for i,u in enumerate((17.84,19.94)):
        box('appl',u-.35+.05,u+1.75,34.95,37.0,h+.08,h+3.0,.03);box('appl',u-.3,u+1.75,36.5,37.05,h+3.0,h+3.55,.03);box('silver',u-.1,u+1.55,36.46,36.5,h+3.1,h+3.45,.004);cyl('nickel',u+.72,h+3.28,36.38,36.46,.13,axis='y',n=24)
        if i:cyl('silver',u+.72,h+1.6,34.86,34.95,.72,axis='y',n=40);cyl('glassb',u+.72,h+1.6,34.84,34.87,.58,axis='y',n=40)
        else:box('silver',u-.1,u+1.55,35.05,36.35,h+3.0,h+3.06,.01)
    block(17.5,21.8,34.8,37.2);box('esp',17.45,21.75,36.15,37.2,h+5.2,h+7.5)
    for i in range(4):shaker('u',36.15,-1,17.47+i*1.07,17.47+(i+1)*1.07,h+5.23,h+7.47,'U' if i%2==0 else 'u','esp')
    basket(17.98,32.7,h+.02);can(19.6,34,C2)
    # primary bath: long white vanity with two sinks along the back wall
    b=D1-T;box('pebv',17.4,s,43.9,b,h,h+.02);box('cab',17.45,23.2,b-1.75,b,h+.35,h+2.75);box('dark',17.5,23.1,b-1.5,b,h,h+.35);block(17.4,23.3,b-1.85,b)
    for a,c,p in((17.47,18.6,'V'),(18.6,19.72,'v'),(21.0,22.1,'V'),(22.1,23.18,'v')):shaker('u',b-1.75,-1,a,c,h+.4,h+2.7,p)
    for z0,z1 in((2.0,2.7),(1.2,1.95),(.4,1.15)):shaker('u',b-1.75,-1,19.72,21.0,h+z0,h+z1,'h')
    box('marble',17.42,23.35,b-1.88,b,h+2.75,h+2.88,.006);box('marble',17.42,23.35,b-.08,b,h+2.88,h+3.2,.004)
    for u in(18.7,22.0):basin(u,b-1.05,h+2.88,1.6,1.1);faucet(u,b-.28,h+2.98,(0,-1),.05,.62,.26)
    box('mirror',17.5,23.2,b-.03,b-.02,h+3.3,h+6.6);light_bar('u',b,-1,18.7,h+7.05,3);light_bar('u',b,-1,22.0,h+7.05,3)
    toilet(25.0,b,h,180);block(24.2,25.8,b-2.3,b)
    tub(26.9,s,44.0,b-.0,h,True);pipe('nickel',[(26.95,43.95,h+6.7),(26.95,b,h+6.7)],.045,10);curtain('curt','v',26.95,44.3,48.9,h+.2,h+6.65,.11,13,2);soft('fur',24.6,26.6,45.6,47.9,h+.0,h+.12,.0,3,None,6,.05);towel('v',17.4,1,40.6,h+4.5,1.6,2.0);can(20.5,46,C2);can(25.5,46,C2)
def basket(u,v,h):
    lathe('china',u,v,[(.36,h),(.4,h+.06),(.48,h+1.75),(.53,h+1.78),(.53,h+1.84),(.46,h+1.84),(.38,h+.1)],26)
    for j in range(6):
        for i in range(14):
            a=(i+.5*(j%2))/14*2*pi;z=h+.32+j*.23;q=.405+.045*(z-h)
            bm=bmesh.new();bmesh.ops.create_circle(bm,cap_ends=True,segments=8,radius=.065*F);bmesh.ops.transform(bm,matrix=Matrix.Translation(((u+q*math.cos(a)*1.012)*F,(v+q*math.sin(a)*1.012)*F,z*F))@Matrix.Rotation(a,4,'Z')@Matrix.Rotation(pi/2,4,'Y'),verts=bm.verts);put(bm,'slot')
def basin(u,v,z,w,d):
    a,b=w/2,d/2
    for c in((u-a,u-a+.1,v-b,v+b),(u+a-.1,u+a,v-b,v+b),(u-a,u+a,v-b,v-b+.1),(u-a,u+a,v+b-.1,v+b)):box('china',*c,z,z+.14,.012)
    box('china',u-a+.05,u+a-.05,v-b+.05,v+b-.05,z,z+.02);cyl('nickel',u,v,z+.02,z+.035,.08,n=20)
def light_bar(run,at,side,a,h,n):
    strip('nickel',run,at,at+side*.1,a-.9,a+.9,h-.12,h+.12,.01)
    for i in range(n):
        x=a+(i-(n-1)/2)*.66;p=P3(run,x,at+side*.33,0);pipe('nickel',[P3(run,x,at+side*.08,h),P3(run,x,at+side*.33,h),P3(run,x,at+side*.33,h+.05)],.03,8);lathe('shade',p[0],p[1],[(.1,h+.02),(.2,h+.1),(.24,h+.55),(.22,h+.55),(.18,h+.12)],20)
    lamps.append((*P3(run,a,at+side*.95,0)[:2],h+.3,1.5))
def tub(u0,u1,v0,v1,h,tall=False):
    r=.28;z=h+(.35 if tall else 1.45)
    for c in((u0,u0+r,v0,v1),(u1-r,u1,v0,v1),(u0,u1,v0,v0+r),(u0,u1,v1-r,v1)):box('china',*c,h,z,.03)
    box('china',u0+.1,u1-.1,v0+.1,v1-.1,h,h+(.08 if tall else .3));k=h+6.9
    box('surround',u1-.05,u1,v0,v1,z,k);box('surround',u0,u1,v1-.05,v1,z,k)
    if tall:box('surround',u0,u1,v0,v0+.05,z,k)
    else:box('surround',u0,u0+.05,v0,v1,z,k)
    block(u0,u1,v0,v1)
    c=(u1-.05,(v0+v1)/2);pipe('nickel',[(c[0],c[1],h+6.5),(c[0]-.5,c[1],h+6.45)],.035,8);cyl('nickel',c[0]-.52,c[1],h+6.25,h+6.45,.2,.06,20);cyl('nickel',c[1],h+3.6,c[0]-.08,c[0],.2,axis='x',n=24);pipe('nickel',[(c[0],c[1],h+2.1),(c[0]-.45,c[1],h+2.1),(c[0]-.48,c[1],h+1.98)],.06,10)
def bed(u,v,h,w,l,yaw,head='fab2',cover='quilt'):
    M=turn(u,v,yaw) # head at v, feet toward less v
    box(head,u-w/2-.12,u+w/2+.12,v-.25,v,h+.1,h+3.9,.04,M=M);box(head,u-w/2,u+w/2,v-l,v-.2,h+.55,h+1.05,.03,M=M)
    for x in(-w/2+.2,w/2-.2):box('black',u+x-.09,u+x+.09,v-l+.15,v-l+.33,h,h+.6,M=M)
    soft('sheet',u-w/2+.03,u+w/2-.03,v-l+.05,v-.25,h+1.0,h+1.85,.03,5,M,5,.16);soft(cover,u-w/2-.14,u+w/2+.14,v-l-.06,v-2.0,h+.75,h+1.98,.05,6,M,9,.16)
    for x in(-w/4,w/4):soft('sheet',u+x-w/4+.12,u+x+w/4-.12,v-1.6,v-.35,h+1.8,h+2.35,.13,8+x,M)
def nightstand(u,v,h):
    box('ash',u-.75,u+.75,v-1.3,v,h+.3,h+2.0,.01);[box('black',u+x-.06,u+x+.06,v+y-.06,v+y+.06,h,h+.3) for x in(-.6,.6) for y in(-1.15,-.15)];[shaker('u',v-1.3,-1,u-.72,u+.72,h+z,h+z+.8,'h','ash','black') for z in(.35,1.17)];block(u-.75,u+.75,v-1.3,v)
def tlamp(u,v,h):lathe('brass',u,v,[(.24,h),(.24,h+.07),(.05,h+.1),(.03,h+.9)],28);lathe('shade',u,v,[(.3,h+.85),(.3,h+1.75),(.28,h+1.75),(.28,h+.85)],32);lamps.append((u,v,h+2.0,.5))
def upstairs():
    h=F2;level[0]=F2;s=W-T;b=D1-T
    # primary bedroom: sage behind the bed, dark upholstered bed, a plain round light in the tray, the television facing it
    paint('u',b,-1,.3,17,h,C2,'sage',[(BK1[0]-.02,BK1[1]+.02,BK1[2]-.02,BK1[3]+.02),(BK2[0]-.02,BK2[1]+.02,BK2[2]-.02,BK2[3]+.02)]);flush(8.6,44.5,C2+1.1)

    with smaller(.86,8.25,b,h):
        bed(8.25,b,h,6.4,6.9,0,'ebony','white2');block(4.9,11.6,43.5,b);soft('navyc',4.85,11.65,43.35,45.3,h+.95,h+2.06,.03,77,None,8,.14);soft('tan',6.0,7.9,48.3,49.1,h+1.95,h+2.75,.12,78,None,6)
    for a,c in((1.3,4.1),(12.4,15.2)):box('shelf',a-.35,c+.35,b-.55,b,h+2.45,h+2.57,.006);[box('black',x-.04,x+.04,b-.45,b,h+2.2,h+2.45) for x in(a+.3,c-.3)]
    box('black',5.2,10.9,38.42,38.62,h+4.2,h+7.35,.012);box('screen',5.24,10.86,38.61,38.645,h+4.24,h+7.31)
    # its closet: two rods on the back wall, one on the side, cubes for folded things, a hatch to the attic
    C=('coat1','coat3','navyc','fab2','white2','maroon','towel2','tan','coat2','blue')
    for z in(3.3,6.7):box('trim',23.45,s-.05,37.65,38.95,h+z,h+z+.07,.003);pipe('nickel',[(23.45,38.45,h+z-.2),(s-.05,38.45,h+z-.2)],.05,10)
    R=random.Random(8)
    for z in(3.1,6.5):
        x=23.8
        while x<s-1.9:shirt(R.choice(C),'x',x,38.5,h+z,1 if z>5 else .92,R.uniform(.05,.09),int(x*50+z));x+=R.uniform(.2,.34)
    box('trim',s-1.3,s-.05,40.1,43.4,h+6.7,h+6.77,.003);pipe('nickel',[(s-.75,40.1,h+6.5),(s-.75,43.4,h+6.5)],.05,10);x=40.5
    while x<43.2:shirt(R.choice(C),'y',x,s-.75,h+6.5,1.05,.07,int(x*40));x+=R.uniform(.24,.4)
    for z in(.0,1.5,3.0,4.5,6.0,7.5):box('trim',21.8,23.2,37.65,41.9,h+z+.02,h+z+.09,.003)
    for v in(37.65,39.75,41.83):box('trim',21.8,23.2,v,v+.07,h,h+7.57,.003)
    for i,z in enumerate((1.5,3.0,4.5,6.0)):
        for j,v in enumerate((37.95,40.05)):folded(21.95,23.1,v,v+1.5,h+z+.1,[C[(i*3+j*2+k)%10] for k in range(3+(i+j)%3)],i*10+j)
    for v in(38.0,40.1):box('wick',21.95,23.1,v,v+1.4,h+.1,h+1.1,.05)
    block(21.8,23.3,37.6,42);block(23.3,s,37.6,39.4);block(s-1.4,s,40,43.5);can(25.5,41.6,C2);box('trim',25.0,27.0,39.6,41.0,C2-.04,C2,.01)
    # loft: nothing in it, the way it is
    for u,v in((4,30.5),(12,30.5),(4,36),(12,36),(19.8,29.7),(2.3,26.3),(11,26.2)):can(u,v,C2)
    for u,v in((8,33.2),(19.8,30.8),(3,22.5)):cyl('trim',u,v,C2-.13,C2,.25,.28,24)
    a,hh=10.2,h+.55;strip('vent','u',38,37.97,a-.9,a+.9,hh-.3,hh+.3,.003);[strip('slot','u',37.98,37.955,a-.85+i*.1,a-.8+i*.1,hh-.24,hh+.24,0) for i in range(18)]
    # front bedroom with the dark wall: desk in the corner by the window, a cream chair and ottoman

    lampshade(7.3,16,C2)
    with smaller(.86,14.55,8.45,h,lamps):
        desk(14.55,8.45)
    with smaller(.84,1.2,9.3,h):
        M=turn(3.1,11.2,35);u,v=3.1,11.2;g='cream2'
        soft(g,u-1.7,u+1.7,v-1.5,v+1.5,h+.15,h+.95,.02,200,M,6,.1);soft(g,u-1.25,u+1.25,v-.75,v+1.45,h+.9,h+1.6,.09,201,M,7,.18);soft(g,u-1.7,u+1.7,v-1.6,v-.75,h+.3,h+2.5,.03,202,M,6,.16);soft(g,u-1.1,u+1.1,v-1.05,v-.45,h+1.5,h+2.9,.06,203,M,6,.26)
        for x in(-1.72,1.22):soft(g,u+x,u+x+.5,v-1.5,v+1.45,h+.25,h+2.1,.03,204,M,6,.2)
        block(1.0,5.3,9.1,13.2);u,v=5.0,14.2;M=turn(u,v,35);soft(g,u-1.5,u+1.5,v-1.15,v+1.15,h+.15,h+.95,.02,206,M,6,.1);soft(g,u-1.5,u+1.5,v-1.15,v+1.15,h+.9,h+1.55,.06,207,M,7,.16);block(3.4,6.6,12.8,15.7)
    for a in(10.5,14.0,21):outlet('v',.34,1,a,h+1.3)
    # guest bedroom
    lampshade(23.5,21.5,C2)
    with smaller(.85,26.1,27.6,h):
        u=26.1;q=27.6;box('ebony',u-2.9,u+2.9,q-.22,q-.05,h,h+3.9,.01)
        for i in range(6):box('ebony',u-2.9,u+2.9,q-.3,q-.2,h+1.55+i*.38,h+1.55+i*.38+.33,.01)
        bed(u,q-.15,h,5.2,6.7,0,'ebony','floral');block(u-2.8,u+2.8,20.6,q);M=turn(u-1.3,26.3,6);soft('tan',u-2.3,u-.3,25.2,26.2,h+1.95,h+2.7,.11,91,M,6)
    with smaller(.85,22.35,27.6,h,lamps):
        u=22.35;box('ebony',u-.75,u+.75,q-1.35,q-.05,h+.25,h+2.15,.01);[box('ebony',u+x-.07,u+x+.07,q+y-.07,q+y+.07,h,h+.3) for x in(-.65,.65) for y in(-1.25,-.15)]
        for z in(.35,1.25):strip('ebony','u',q-1.4,q-1.35,u-.7,u+.7,h+z,h+z+.82,.006);cyl('black',u,h+z+.41,q-1.5,q-1.4,.06,axis='y',n=14)
        block(u-.75,u+.75,q-1.4,q);tlamp(u,q-.7,h+2.15)
def desk(s,v0):
    """the black L desk: s is the wall on its right, v0 the window wall"""
    h=F2;z=h+2.42;d=v0-16.45
    for c in((s-5.1,s-.25,16.75,18.4),(s-1.9,s-.25,18.42,21.7)):box('desk',c[0],c[1],c[2]+d,c[3]+d,z-.09,z,.004)
    L=lambda P:pipe('black',[(a,b+d,c) for a,b,c in P],.045,4)
    for v in(16.85,18.3):L([(s-4.95,v,z-.09),(s-4.6 if v<17 else s-4.95,v,h)]);L([(s-.4,v,z-.09),(s-.4,v,h)])
    L([(s-4.9,16.85,h+.35),(s-4.95,18.3,h+.35)]);L([(s-4.9,16.85,h+.35),(s-.4,16.85,h+.35)]);L([(s-1.75,21.55,z-.09),(s-1.75,21.55,h)]);L([(s-.4,21.55,z-.09),(s-.4,21.55,h)]);L([(s-1.75,21.55,h+.35),(s-.4,21.55,h+.35)]);L([(s-.4,18.3,h+.35),(s-.4,21.55,h+.35)])
    box('desk',s-1.9,s-.4,16.9+d,18.3+d,h+.8,h+.86,.003);block(s-5.1,s,16.4+d,18.5+d);block(s-2,s,18.4+d,21.8+d)
    # drawers in black mesh under the end, and a bin
    for i in range(5):box('black',s-4.9,s-3.9,17.0+d,18.2+d,h+.35+i*.37,h+.35+i*.37+.3,.01);box('nickel',s-4.5,s-4.3,18.2+d,18.23+d,h+.48+i*.37,h+.52+i*.37)
    lathe('black',s-5.75,17.2+d,[(.38,h),(.47,h+1.3),(.45,h+1.3),(.36,h+.05)],22)
    n=16;cu,cv=s-1.15,19.9+d
    bm=bmesh.new();A=[];B=[]
    for i in range(n+1):
        x=(i/n-.5)*2;u=cu+.25-.22*x*x;y=cv+x*1.18;A.append(bm.verts.new((u*F,y*F,(z+.5)*F)));B.append(bm.verts.new((u*F,y*F,(z+1.72)*F)))
    for i in range(n):bm.faces.new((A[i+1],A[i],B[i],B[i+1]))
    bm.normal_update();[q.normal_flip() for q in bm.faces if q.normal.x>0];put(bm,'screen',0,0,True)
    bm=bmesh.new();A=[];B=[];C=[];D=[]
    for i in range(n+1):
        x=(i/n-.5)*2;u=cu+.265-.22*x*x;y=cv+x*1.22;A.append(bm.verts.new((u*F,y*F,(z+.45)*F)));B.append(bm.verts.new((u*F,y*F,(z+1.77)*F)));C.append(bm.verts.new(((u+.14)*F,y*F,(z+.55)*F)));D.append(bm.verts.new(((u+.14)*F,y*F,(z+1.67)*F)))
    for i in range(n):
        for P,Q in((A,B),(B,D),(D,C),(C,A)):bm.faces.new((P[i],P[i+1],Q[i+1],Q[i]))
    for i in(0,n):bm.faces.new((A[i],B[i],D[i],C[i]))
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces);put(bm,'black',0,0,True,None,40)
    box('black',cu+.3,cu+.45,cv-.12,cv+.12,z,z+1.0,.01);box('black',cu-.25,cu+.55,cv-.45,cv+.45,z,z+.05,.01)
    M=turn(s-1.3,17.5+d,-48);y=17.1+d;box('alu',s-1.85,s-.75,y,y+.8,z,z+.055,.008,M=M);box('black',s-1.78,s-.82,y+.22,y+.65,z+.055,z+.06,M=M);P=(s-1.3)*F,(y+.02)*F,(z+.05)*F
    R=M@Matrix.Translation(P)@Matrix.Rotation(math.radians(18),4,'X')@Matrix.Translation([-q for q in P]);box('alu',s-1.85,s-.75,y,y+.03,z+.05,z+.78,.006,M=R);box('screen',s-1.8,s-.8,y+.02,y+.045,z+.09,z+.74,M=R)
    box('black',s-1.85,s-1.35,19.1+d,20.5+d,z,z+.07,.015)
    for i in range(5):
        for j in range(16):box('key',s-1.8+i*.085,s-1.8+i*.085+.07,19.16+j*.08+d,19.16+j*.08+.068+d,z+.07,z+.09)
    soft('black',s-1.75,s-1.4,18.72+d,18.95+d,z,z+.12,.03,3,None,3);tlamp(s-.62,16.98+d,z)
    for i,(m,w) in enumerate((('book1',.75),('book2',.7),('book3',.72),('book1',.65))):box(m,s-4.6,s-4.6+w,17.0+d,17.55+w*.3+d,z+i*.12,z+i*.12+.11,.004)
    for i,(m,w) in enumerate((('book3',.7),('book2',.74))):box(m,s-3.7,s-3.7+w,17.05+d,17.85+d,z+i*.13,z+i*.13+.12,.004)
    officechair(s-3.2,20.1+d,h,-110);block(s-4.1,s-2.3,19.2+d,21+d)
def garage():
    level[0]=0
    # water heater, furnace, duct
    lathe('tank',22.9,22.3,[(.9,.1),(.92,.14),(.92,4.9),(.8,5.05),(.01,5.1)],40);box('box1',21.95,22.02,22.0,22.7,2.6,3.9);[pipe(m,[(22.9+d,22.3,5),(22.9+d,22.3,9.3)],.045,8) for d,m in((-.35,'black'),(.35,'cop'))];box('furn',17.2,18.9,21.5,23.9,.1,4.1,.01);box('duct',17.1,19.0,21.4,24,4.1,6.0);box('duct',17.6,18.6,21.8,23.6,6,9.3);pipe('pvc',[(17.6,21.6,3.9),(17.6,21.2,4.6),(17.6,21.2,9.3)],.12,12);pipe('pvc',[(18.3,21.6,3.9),(18.3,21.2,4.3),(18.3,21.2,9.3)],.12,12);box('slot',17.4,18.7,21.48,21.5,1.0,1.9);block(17,19.1,21.3,24);block(21.9,23.9,21.3,23.3);can(18,19.5,9.3)
    # the ceiling drops over the step into the house
    box('gwall',.3,12.0,19.6,24.0,8.0,9.3)
    # door tracks on their hangers, openers, pine framing round the doors
    for u0,u1,v in((1.55,10.55,.3),(13.7,22.7,-1.7)):
        for u in(u0-.12,u1+.12):
            pipe('zinc',[(u,v,.2),(u,v,7.9),(u,v+.25,8.4),(u,v+.7,8.62),(u,v+8.5,8.7)],.05,6)
            box('zinc',u-.03,u+.03,v+8.1,v+8.2,8.7,9.3);pipe('zinc',[(u,v+8.15,9.25),(u,v+7.3,8.7)],.03,4)
            for z in(1.5,3.1,4.7,6.3):box('zinc',min(u,u+(.25 if u<(u0+u1)/2 else -.25)),max(u,u+(.25 if u<(u0+u1)/2 else -.25)),v-.06,v+.02,z-.08,z+.08)
        for a,b,c,d in((u0-.5,u0-.18,0,8.9),(u1+.18,u1+.5,0,8.9),(u0-.5,u1+.5,8.15,8.5)):box('pine',a,b,v-.03 if c<1 else v-.02,v+.02 if c<1 else v+.05,c,d,.004)
        c=(u0+u1)/2;box('pine',c-.25,c+.25,v-.02,v+.06,8.5,9.3,.004);pipe('zinc',[(u0-.3,v+.15,8.75),(u1+.3,v+.15,8.75)],.05,8)
        spring=[(c-1.7+3.4*i/160,v+.15+.13*math.cos(i*1.9),8.75+.13*math.sin(i*1.9)) for i in range(161)];pipe('black',spring,.03,4)
        for u in(u0-.1,u1+.1):cyl('zinc',v+.15,8.75,u-.08,u+.08,.24,axis='x',n=20)
        pipe('black',[(c,v+.3,8.6),(c,v+9.5,8.6)],.06,4);box('openr',c-.5,c+.5,v+9.2,v+10.3,8.25,8.8,.04);box('bulb',c-.28,c+.28,v+10.3,v+10.33,8.4,8.65)
        for x in(c-.45,c+.45):pipe('zinc',[(x,v+9.5,8.8),(x,v+9.5,9.3)],.035,4)
        pipe('zinc',[(c-1.3,v+9.5,9.22),(c+1.3,v+9.5,9.22)],.05,4)
        for i in range(5):box('zinc',u0+.02,u1-.02,v-.06,v-.01,i*1.6+1.5,i*1.6+1.58)
    # two big corn-cob bulbs
    for u,v in((18.4,12.2),(6.6,12.6)):
        cyl('trim',u,v,9.18,9.3,.33,.36,28);cyl('trim',u,v,8.95,9.18,.16,n=20);cyl('bulb',u,v,8.35,8.95,.17,n=20);cyl('trim',u,v,8.31,8.35,.17,n=20)
        for a in range(10):q=a/10*2*pi;box('zinc',u+.172*math.cos(q)-.008,u+.172*math.cos(q)+.008,v+.172*math.sin(q)-.008,v+.172*math.sin(q)+.008,8.35,8.95)
        lamps.append((u,v,8.2,5.5))
    box('trim',18.0,20.2,14.0,15.6,9.24,9.3,.01);box('gceil',18.15,20.05,14.15,15.45,9.2,9.25)
    # panel and boxes on the side wall, the step, a mat
    box('meter',23.95,24.03,10.6,11.8,4.0,6.6,.01);box('meter',23.9,23.96,10.75,11.65,4.15,6.45,.006);box('plate',23.85,24.03,8.6,9.3,4.6,5.1,.02);pipe('zinc',[(23.95,11.2,6.6),(23.95,11.2,9.3)],.05,8)
    box('conc',5.0,8.5,22.7,24.1,0,.27,.01);box('coir',5.5,7.9,20.9,22.6,0,.05,.01);text('black','HOME',6.7,21.75,.06,.75,0)
    # tidied away: cube shelf by the step, long dark table by the utility doors, bins, ladder, work light
    box('ebony',1.0,4.2,22.9,24.0,0,.08,.005)
    for z in(1.15,2.25):box('ebony',1.0,4.2,22.9,24.0,z,z+.08,.005)
    for u in(1.0,2.05,3.1,4.12):box('ebony',u,u+.08,22.9,24.0,0,2.33,.005)
    block(1,4.2,22.8,24);soft('toolb',1.3,2.7,23.05,23.85,2.33,3.2,.06,5,None,5,.2);pipe('black',[(1.6,23.45,3.15),(2.0,23.45,3.45),(2.4,23.45,3.15)],.05,6);box('yellow',3.1,3.8,23.2,23.7,2.33,2.75,.05)
    for z in(0,1.2):box('bin4',9.6,11.6,22.7,24.0,z,z+1.0,.05);box('green2',9.5,11.7,22.6,24.05,z+1.0,z+1.14,.03)
    block(9.5,11.8,22.5,24.1)
    for y,k in((17.4,1),(18.9,1)):pipe('ladder',[(.5,y,6.0),(1.5,y,.05)],.07,4);pipe('ladder',[(.5,y+.1,5.9),(.45,y+.1,.05)],.05,4)
    for i in range(5):z=1.0+i*1.05;x=.5+(6-z)/6;box('zinc',x-.12,x+.16,17.4,18.9,z-.04,z+.04,.005)
    box('zinc',.38,.85,17.25,19.05,5.95,6.12,.02);block(.3,1.6,17.2,19.1)
    u,v=12.6,15.2;cyl('yellow',u,v,.9,3.3,.17,n=12);cyl('black',u,v,3.3,3.7,.3,.3,18);cyl('bulb',u,v,3.7,3.74,.24,n=18)
    for a in range(3):q=a*2.094;pipe('yellow',[(u+.15*math.cos(q),v+.15*math.sin(q),2.0),(u+.34*math.cos(q),v+.34*math.sin(q),.06)],.06,6)
    block(u-.35,u+.35,v-.35,v+.35)
def fittings():
    for u,v in((15,45),(19.5,39.5),(24,39.5),(24,48.5),(19.5,48.5),(5.5,36.2),(10.5,36.2),(13.5,39.6),(2.2,46),(8.5,47),(21,34),(21,29.5),(25.5,26),(12,30)):can(u,v,C1)
    for u,v in((3.5,39.5),(12.5,46.5)):cyl('trim',u,v,C1-.025,C1,.36,n=32);cyl('vent',u,v,C1-.042,C1-.02,.31,n=32)
    for u,v,a in((9.5,43,1),(18,42,1),(22,36,0)):box('trim',u-.55,u+.55,v-.22,v+.22,C1-.03,C1,.004);[box('slot',u-.48,u+.48,v-.16+i*.06,v-.13+i*.06,C1-.044,C1-.02) for i in range(6)]
    for run,at,s,a,z,sw in(('u',D0+.2,1,23.3,F1+3.9,1),('v',24.3,1,23.6,F1+3.9,1),('u',16.1+T,1,29.2,F1+3.9,1),('v',W-T,-1,39,F1+1.3,0),('v',W-T,-1,48.5,F1+1.3,0),('u',D1-T,-1,16.8,F1+1.3,0),('v',.3,1,49.9,F1+1.3,0),('u',D1-T,-1,11.3,F1+3.9,1),('v',.34,1,41.9,F1+3.6,0),('u',32.24,1,6,F1+3.6,0),
        ('v',17,-1,35,F2+3.9,1),('v',17,-1,34,F2+1.3,0),('u',24.1,-1,4.3,F2+3.9,1),('v',14.55,-1,12,F2+1.3,0),('v',W-T,-1,24,F2+1.3,0),('u',16.45,1,19.5,F2+1.3,0),('u',27.6,-1,22.0,F2+3.9,1),('u',D1-T,-1,11.9,F2+1.3,0),('u',38.4,1,12.9,F2+3.9,1),('v',.3,1,33,F2+1.3,0)):outlet(run,at,s,a,z,sw=sw)
    strip('plate','u',28.3,28.37,12,12.45,F1+4.5,F1+5.0,.008);strip('screen','u',28.36,28.385,12.06,12.39,F1+4.65,F1+4.9,0)
    for a,b,c,d in((25.2,26.2,50.0,50.25),(3,4,37.5,37.75)):vent(a,b,c,d,F1)
    for a,b,c,d in((6.5,7.5,8.7,8.95),(22.5,23.5,16.7,16.95),(13.3,14.3,50.1,50.35),(2.2,3.2,50.1,50.35)):vent(a,b,c,d,F2)
    lamps.append((12,26,F1+8.3,0))
def yard():
    """patio, shed, fence, stones, the air conditioner"""
    where.append('out');g=-.15
    box('walk',0,12,D1,D1+12,-.45,.12,.01)
    strip('trimo','u',D1,D1+.12,3.6,3.95,6.2,7.0,.01);cyl('bulb',3.775,D1+.3,6.35,6.75,.12,n=16);lathe('black',3.775,D1+.3,[(.16,6.3),(.16,6.34)],16);cyl('black',3.775,D1+.3,6.76,6.86,.18,.08,16);lamps.append((3.775,D1+.9,6.5,1.1))
    box('plate',11.2,11.55,D1+.03,D1+.25,1.3,1.75,.03);pipe('cop',[(12.6,D1+.05,1.6),(12.6,D1+.4,1.6),(12.6,D1+.45,1.35)],.05,8);box('walk',12.05,16,D1+8,D1+12,-.45,.1,.01)
    # vinyl fence: the side yard, back along the corner lot, across the back
    N=(30.9,20.6);FE=[[N,(53.2,20.6),(51.5,45),(49,62),(43,90),(33.5,118),(0,118),(0,63.5)]]
    for P in FE:
        for a,b in zip(P,P[1:]):
            d=Vector((b[0]-a[0],b[1]-a[1]));L=d.length;k=max(1,round(L/8));d/=k;an=math.degrees(math.atan2(d.y,d.x))
            for i in range(k):
                p=(a[0]+d.x*i,a[1]+d.y*i);M=turn(*p,an);l=d.length
                box('fence',p[0]-.21,p[0]+.21,p[1]-.21,p[1]+.21,g-.1,6.0,.008,M=M);box('fence',p[0]-.27,p[0]+.27,p[1]-.27,p[1]+.27,6.0,6.08,.008,M=M);put(pyr(p[0],p[1],6.08,.25,.2),'fence',M=M)
                gate=P is FE[0] and a==N and i==1
                box('fence',p[0]+.2,p[0]+l-.2,p[1]-.09,p[1]+.09,.1,.75,.006,M=M);box('fence',p[0]+.2,p[0]+l-.2,p[1]-.09,p[1]+.09,5.3,5.75,.006,M=M);box('fence',p[0]+.2,p[0]+l-.2,p[1]-.04,p[1]+.04,.6,5.4,M=M)
                n=int((l-.4)/.58)
                for j in range(1,n+1):x=p[0]+.2+j*(l-.4)/(n+1);[box('fencel',x-.014,x+.014,p[1]+s*.04-.002,p[1]+s*.04+.002,.75,5.3,M=M) for s in(-1,1)]
                if gate:
                    for q in(.25,l-.3):box('black',p[0]+q,p[0]+q+.08,p[1]-.13,p[1]-.09,1.2,1.5,M=M);box('black',p[0]+q,p[0]+q+.08,p[1]-.13,p[1]-.09,4.6,4.9,M=M)
                    box('black',p[0]+l/2-.1,p[0]+l/2+.1,p[1]-.2,p[1]-.09,3.2,3.8,.01,M=M)
                fence.append([round(q*F,3) for q in(p[0],p[1],p[0]+d.x,p[1]+d.y)])
    M=None;box('walk',31.6,34.9,25.2,28.5,-.3,.1,.01);box('ac',31.9,34.6,25.5,28.2,.1,3.0,.05);block(31.8,34.7,25.4,28.3)
    for i in range(18):
        for c in((31.88,34.62,25.47,25.5),(31.88,34.62,28.2,28.23),(34.6,34.63,25.5,28.2),(31.87,31.9,25.5,28.2)):box('acl',*c,.35+i*.14,.35+i*.14+.06)
    cyl('black',33.25,26.85,3.0,3.03,1.15,n=40)
    for r in(.3,.55,.8,1.05):lathe('acl',33.25,26.85,[(r,3.05),(r+.03,3.06)],36)
    box('meter',W+.08,W+.5,17.1,18.3,2.9,6.3,.02);cyl('meter',17.7,4.9,W+.5,W+.62,.34,axis='x',n=28);cyl('glass2',17.7,4.9,W+.62,W+.82,.28,.24,28,axis='x');box('plate',W+.5,W+.53,17.35,18.05,3.3,3.9,.01);pipe('pvc',[(W+.3,17.5,2.9),(W+.3,17.5,-.1)],.14,12);box('plate',W+.08,W+.35,18.5,19.1,2.3,3.0,.03);pipe('pvc',[(W+.2,18.8,2.3),(W+.2,18.8,-.1)],.06,8)
    pipe('pvc',[(W+.3,30,.1),(W+.3,30,2.6),(W+.1,30,2.6)],.06,8);pipe('cop',[(W+.3,31,.1),(W+.3,31,1.6),(W+.3,32.4,1.6),(W+.3,32.4,.1)],.05,8)
    # two rolling carts by the fence
    for u,v,m,l in((32.6,19.2,'cart','black'),(34.9,19.2,'cart2','yellow')):
        bm=bmesh.new();R=[]
        for x,y,z in((.62,.66,.25),(.78,.86,2.9),(.9,.98,3.05),(.9,.98,3.25)):R.append([bm.verts.new(((u+a*x)*F,(v+b*y)*F,(z-.1)*F)) for a,b in((-1,-1),(1,-1),(1,1),(-1,1))])
        for A,B in zip(R,R[1:]):[bm.faces.new((A[i],A[(i+1)%4],B[(i+1)%4],B[i])) for i in range(4)]
        bm.faces.new(R[0][::-1]);bm.faces.new(R[-1]);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);put(bm,m,.02,2);soft(l,u-.95,u+.95,v-1.05,v+1.05,3.1,3.42,.05,3,None,5,.12);pipe(l,[(u-.7,v+1.0,3.2),(u-.7,v+1.22,3.2),(u+.7,v+1.22,3.2),(u+.7,v+1.0,3.2)],.05,8)
        for x in(-.82,.82):cyl('black',v+.72,.3,u+x-.1,u+x+.1,.36,axis='x',n=24)
        block(u-.9,u+.9,v-1,v+1.2)
    box('coir',25.8,28.5,13.7,15.7,.14,.19,.01);text('black','HELLO',27.15,14.7,.202,.72,0)
    # beds of river rock with black edging, and boulders
    BED=[[(24.1,-12.6),(24.1,-8.0),(27.2,-8.0),(W,-4.7),(W,20.3),(35.5,20.3),(36,14),(37.6,6),(38.3,-1),(37.4,-7.5),(34,-11.3),(29,-12.6)],[(W+.05,20.9),(W+.05,D1+.1),(12.05,D1+.1),(12.05,D1+3.6),(28,D1+3.9),(36.5,D1+3),(37,47),(35.2,44),(35,20.9)]]
    def bend(L):
        for _ in range(2):L=[L[0]]+[p for a,b in zip(L,L[1:]) for p in((a[0]*.75+b[0]*.25,a[1]*.75+b[1]*.25),(a[0]*.25+b[0]*.75,a[1]*.25+b[1]*.75))]+[L[-1]]
        return L
    E0=bend(BED[0][5:]+BED[0][:1]);E1=bend(BED[1][3:7]);BED=[BED[0][1:5]+E0,BED[1][:3]+E1+BED[1][7:]]
    for Q in(E0,E1):
        # a strip of black edging stood on its side: it hides where the gravel ends
        pipe('black',[(*p,-.07) for p in Q],.045,6)
        for a,b in zip(Q,Q[1:]):
            d=Vector((b[0]-a[0],b[1]-a[1])).normalized();n=Vector((d.y,-d.x))*.05;c=[sum(x)/len(Q) for x in zip(*Q)]
            if n.dot(Vector((a[0]-c[0],a[1]-c[1])))<0:n=-n
            quad('black',(a[0]+n.x,a[1]+n.y,-.9),(b[0]+n.x,b[1]+n.y,-.9),(b[0]+n.x,b[1]+n.y,-.05),(a[0]+n.x,a[1]+n.y,-.05))
    for k,P in enumerate(BED):
        poly('stones',P,-.3,-.06)
        R=random.Random(k+3)
        xs=[p[0] for p in P];ys=[p[1] for p in P];c=0
        while c<(420 if k==0 else 380):
            x,y=R.uniform(min(xs),max(xs)),R.uniform(min(ys),max(ys))
            if not inside(x,y,P):continue
            c+=1;rock('peb%d'%R.choice((1,1,2,3)),x,y,-.05,R.uniform(.07,.2),R.random()*99,.6,1)
    # cobbles across the bed where the downspout runs out, and by the big stone
    R=random.Random(44)
    for cx,cy,w,d,n in((33.2,13.9,2.2,1.5,46),(32.9,-4.6,2.0,2.0,62)):
        G=[]
        for _ in range(900):
            if len(G)>=n:break
            x,y,q=cx+R.uniform(-w,w),cy+R.uniform(-d,d),R.uniform(.26,.46)
            if all((x-a)**2+(y-b)**2>((q+c)*.78)**2 for a,b,c in G):G.append((x,y,q));rock(R.choice(('boul','cob1','cob1','cob2','cob2')),x,y,-.02,q,R.random()*90,.72,2)
    pipe('gutter',[(W+.25,16.3,1.0),(W+.35,16.0,.55),(W+.9,15.2,.42),(35.2,13.7,.3)],.15,4)
    for x,y,r,s in((32.4,-9.0,1.45,1),(33.5,D1+1.6,1.7,9),(30.4,D1+2.1,.6,10),(29,D1+2.3,.5,11),(14.5,D1+1.9,1.15,12),(34.8,D1+.2,.5,13)):rock('boul',x,y,-.1,r,s*7.7,.62,3);block(x-r*.8,x+r*.8,y-r*.7,y+r*.7) if r>1 else None
    where.pop()
fence=[]
def inside(x,y,P):
    c=False
    for(a,b),(d,e) in zip(P,P[1:]+P[:1]):
        if(b>y)!=(e>y) and x<(d-a)*(y-b)/(e-b)+a:c=not c
    return c
def pyr(u,v,h,r,t):
    bm=bmesh.new();A=[bm.verts.new(((u+x*r)*F,(v+y*r)*F,h*F)) for x,y in((-1,-1),(1,-1),(1,1),(-1,1))];p=bm.verts.new((u*F,v*F,(h+t)*F));[bm.faces.new((A[i],A[(i+1)%4],p)) for i in range(4)];return bm
def rock(m,u,v,h,r,s,flat=.6,sub=3):
    bm=bmesh.new();bmesh.ops.create_icosphere(bm,subdivisions=sub,radius=1)
    for q in bm.verts:
        p=q.co.copy();n=1+.32*noise.noise(p*.9+Vector((s,0,s)))+(.12*noise.noise(p*2.6+Vector((0,s,0)))+.05*noise.noise(p*6+Vector((s,s,0))) if sub>1 else 0);q.co=Vector(((u+p.x*r*n*1.15)*F,(v+p.y*r*n*.9)*F,(h+(p.z*n*flat+flat*.55)*r)*F))
    return put(bm,m,0,0,True,turn(u,v,s*40),50)
