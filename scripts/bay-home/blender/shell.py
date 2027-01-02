"""The building itself: walls, floors, stairs, windows, doors, roofs and siding. Feet. See kit.py for what u, v and h mean."""
from kit import *
F1,C1,F2,C2=.5,9.5,10.6,18.6
W,D0,D1=30.3,24.2,51.1
# --- outside skins
def rows(run,f,side,a0,a1,h0,h1,holes=(),rng=None,m='lap',step=.333,out=.05):
    """lapped boards. Each one leans out at the bottom over the one below. rng(h): how far the wall reaches at that height"""
    bm=bmesh.new();z=h0
    def q(*P):
        o=[bm.verts.new(Vector(P3(run,a,f+side*d,h))*F) for a,d,h in P];fc=bm.faces.new(o);fc.normal_update()
        n=fc.normal;w=n.y if run=='u' else n.x
        if w*side<-1e-4 or(abs(w)<=1e-4 and n.z>0):fc.normal_flip()
    while z<h1-.02:
        t=min(h1,z+step);l,r=(rng((z+t)/2) if rng else (a0,a1));S=[(l,r)]
        for a,b,c,d in holes:
            if d>z+.05 and c<t-.05:S=[s for p,e in S for s in((p,min(e,a)),(max(p,b),e)) if s[1]-s[0]>.02]
        for p,e in S:
            q((p,out,z),(e,out,z),(e,.012,t),(p,.012,t));q((p,.0,z),(e,.0,z),(e,out,z),(p,out,z))
        z+=step
    return put(bm,m)
def shakes(run,f,side,h0,h1,holes,rng,seed=1):
    R=random.Random(seed);bm=bmesh.new();z=h0;k=0;bk=[]
    while z<h1-.02:
        t=min(h1,z+.5);l,r=rng((z+t)/2);a=l-R.random()*.4
        while a<r:
            w=R.uniform(.34,.62);p,e=max(l,a+.012),min(r,a+w-.012);a+=w
            if e-p<.05:continue
            if any(e>c[0] and p<c[1] and t>c[2]+.02 and z<c[3]-.02 for c in holes):
                c=next(c for c in holes if e>c[0] and p<c[1] and t>c[2]+.02 and z<c[3]-.02)
                if p<c[0]-.05:e=c[0]
                elif e>c[1]+.05:p=c[1]
                else:continue
            bk.append((p-.02,e+.02,z,t));o=.062+R.uniform(0,.016);V=[bm.verts.new(Vector(P3(run,x,f+side*d,h))*F) for x,d,h in((p,o,z),(e,o,z),(e,.02,t),(p,.02,t),(p,0,z),(e,0,z),(e,0,t),(p,0,t))]
            for i in((0,1,2,3),(0,4,5,1),(0,3,7,4),(1,5,6,2)):bm.faces.new([V[j] for j in i])
        z+=.5
    c=Vector(P3(run,(rng(h0)[0]+rng(h0)[1])/2,f-side*3,(h0+h1)/2))*F;bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    for q in bm.faces:
        n=q.normal;d=(n.y if run=='u' else n.x)*side
        if d<-1e-3 or(abs(d)<.3 and abs(n.z)>.8 and n.z>0):q.normal_flip()
    for p,e,z,t in bk:face('shaked',run,side,f+side*.006,p,e,z,t) # dark behind the gaps, so nothing shows through
    return put(bm,'shake')
def sheet(P,t=.5,top='shingle',under='soffit',edge='fascia'):
    """a piece of roof from its top corners (u,v,h)"""
    bm=bmesh.new();A=[bm.verts.new(Vector(p)*F) for p in P];B=[bm.verts.new((Vector(p)-Vector((0,0,t)))*F) for p in P];n=len(P)
    f=bm.faces.new(A);f.normal_update();fl=f.normal.z<0
    if fl:f.normal_flip()
    g=bm.faces.new(B);g.normal_update()
    if g.normal.z>0:g.normal_flip()
    for i in range(n):bm.faces.new((A[i],A[(i+1)%n],B[(i+1)%n],B[i]))
    c=sum((Vector(p) for p in P),Vector())/n*F
    for q in bm.faces:
        q.normal_update()
        if abs(q.normal.z)<.1 and q.normal.dot(q.calc_center_median()-c)<0:q.normal_flip()
    return put(bm,lambda f:top if f.normal.z>.1 else under if f.normal.z<-.1 else edge)
def garage_door(u0,u1,v,h1=8):
    w=(u1-u0)/4;n=5;k=h1/n;where.append('out')
    box('gdoor',u0,u1,v-.02,v+.12,0.03,h1)
    for j in range(n):
        box('gline',u0,u1,v-.023,v-.019,j*k-.012,j*k+.012)
        for i in range(4):
            a,b,c,d=u0+i*w+.18,u0+(i+1)*w-.18,j*k+.3,(j+1)*k-.3;e=.1
            bm=bmesh.new();O=[bm.verts.new((x*F,(v-.022)*F,z*F)) for x,z in((a,c),(b,c),(b,d),(a,d))];I=[bm.verts.new((x*F,(v+.03)*F,z*F)) for x,z in((a+e*.4,c+e*.4),(b-e*.4,c+e*.4),(b-e*.4,d-e*.4),(a+e*.4,d-e*.4))];J=[bm.verts.new((x*F,(v-.045)*F,z*F)) for x,z in((a+e,c+e),(b-e,c+e),(b-e,d-e),(a+e,d-e))]
            for A,B in((O,I),(I,J)):
                for q in range(4):bm.faces.new((A[q],A[(q+1)%4],B[(q+1)%4],B[q]))
            bm.faces.new(J)
            for q in bm.faces:
                q.normal_update()
                if q.normal.y>0:q.normal_flip()
            put(bm,'gdoor')
    for a,b,c,d in((u0-.3,u0,0,h1+.3),(u1,u1+.3,0,h1+.3),(u0,u1,h1,h1+.3)):box('trimo',a,b,v-.24,v+.1,c,d,.004)
    where.pop()
def stone(u0,u1,v,h1=4.1,seed=3,run='u',side=-1,a=None):
    """stacked ledge stone, every piece its own block"""
    R=random.Random(seed);z=-.1;where.append('out')
    while z<h1-.05:
        t=R.choice((.16,.22,.3));t=min(t,h1-z);x=u0
        while x<u1-.01:
            w=min(R.uniform(.35,1.1),u1-x);w=u1-x if u1-x-w<.2 else w;d=R.uniform(.12,.3);m=R.choice(('ston1','ston1','ston2','ston2','ston3')) if R.random()>.07 else 'ston4';q=(x+.008,x+w-.008);e=sorted((v,v+side*d))
            (box(m,*q,*e,z+.008,z+t-.008,.006,seg=1) if run=='u' else box(m,*e,*q,z+.008,z+t-.008,.006,seg=1));x+=w
        z+=t
    c=sorted((v,v+side*.42));(box('ston3',u0-.05,u1+.05,*c,h1,h1+.16,.01) if run=='u' else box('ston3',*c,u0-.05,u1+.05,h1,h1+.16,.01));where.pop()
def owin(run,f,side,hole,w=.3):
    a,b,c,d=hole;where.append('out')
    for p,q,r,s in((a-w,a,c-w,d+w),(b,b+w,c-w,d+w),(a,b,c-w,c),(a,b,d,d+w)):strip('trimo',run,f,f+side*.11,p,q,r,s,.005)
    where.pop()
# --- openings: (along,along,bottom,top)
UP_N=(5.1,9.9,13.7,17.6);UP_S=(20.5,25.4,13.7,17.6);BK1=(1.3,4.1,F2+3.1,F2+7.1);BK2=(12.4,15.2,F2+3.1,F2+7.1);BK3=(23.9,25.9,F2+4.2,F2+7.1)
TRI=(18,25.9,F1+2.1,F1+7.6);SLD=(4.8,10.6,F1+.02,F1+6.9);TRANS=(17.9,25.2,F1+6.9,F1+8.4);FRONT=(25.6,28.7,F1,F1+6.75);SIDE=(1,4,.1,6.85)
T=.55;t=.4
def house():
    ew=lambda run,at,a0,a1,h0,h1,side,holes=(),m='wall':wall(run,at-side*T/2,a0,a1,h0,h1,T,*((m,'wrap') if side>0 else ('wrap',m)),holes,end='wrap')
    # floors and ceilings
    box('plank',0,W,D0,D1,F1-.1,F1);box('plank',24.3,W,16.1,D0,F1-.1,F1);box('gfloor',0,24.3,-2,D0,-.3,0);box('conc',0,12.15,-2,0,-.3,-.02)
    box('found',0,W,D0,D1,-.6,F1-.1);box('found',24.3,W,16.1,D0,-.6,F1-.1)
    # stairwell: 4.5 to 17.7 across, 24.5 to 28
    S0,S1,SV0,SV1=4.5,17.7,24.5,28.1
    for a,b,c,d in((0,S0,D0,SV1),(S1,W,D0,SV1),(0,W,SV1,D1)):
        box('ceil',a,b,c,d,C1,C1+.05);box('carpet',a,b,c,d,F2-.08,F2)
    box('ceil',24.3,W,16.1,D0,C1,C1+.05);box('carpet',15.1,W,15.9,D0,F2-.08,F2);box('carpet',0,15.1,7.9,D0,F2-.08,F2)
    box('gceil',0,24.3,0,D0,9.3,9.38);box('gceil',12.15,24.3,-2,0,9.3,9.38)
    for a,b,c,d in((0,W,D0,38.2),(0,15.1,7.9,D0),(15.1,W,15.9,D0),(17.2,W,38.2,D1)):box('ceil',a,b,c,d,C2,C2+.1)
    # the raised middle of the primary bedroom ceiling
    u0,u1,v0,v1=.3,17,38.4,50.6;i,j=2.2,1.15;O=[(u0,v0),(u1,v0),(u1,v1),(u0,v1)];I=[(u0+i,v0+i),(u1-i,v0+i),(u1-i,v1-i),(u0+i,v1-i)];J=[(u0+i+j,v0+i+j),(u1-i-j,v0+i+j),(u1-i-j,v1-i-j),(u0+i+j,v1-i-j)]
    for k in range(4):
        n=(k+1)%4;quad('ceil',(*O[k],C2),(*I[k],C2),(*I[n],C2),(*O[n],C2));quad('ceil',(*I[k],C2),(*J[k],C2+1.1),(*J[n],C2+1.1),(*I[n],C2))
    quad('ceil',*[(*p,C2+1.1) for p in J[::-1]])
    # outside walls, first floor
    ew('v',W,16.1,D1,F1-.1,C1+.05,1,[TRANS]);ew('u',D1,0,W,F1-.1,C1+.05,1,[SLD,TRI]);ew('u',16.1,24.3,W,F1-.1,C1+.05,-1,[FRONT])
    wall('v',T/2-.3,7.9,D1,-.1,C2+.1,.6,'wrap','wall');wall('v',T/2-.3,0,7.9,-.1,9.4,.6,'wrap','gwall')
    # garage
    ew('u',0,0,12.15,-.1,9.4,-1,[(1.55,10.55,0,8)],'gwall');ew('u',-2,12.15,24.3,-.1,9.4,-1,[(13.7,22.7,0,8)],'gwall');wall('v',12.15,-2,0,-.1,9.4,.5,'wrap','gwall')
    ew('v',24.3,-2,16.1,-.1,9.4,1,[SIDE],'gwall');wall('v',24.3-T/2,16.1,D0,0,C1,T,'gwall','wall')
    GD=(5.4,8,F1,F1+6.6);wall('u',D0,.3,24.3,0,C1,t,'gwall','wall',[GD])
    wall('v',12.1,16.1,D0,0,9.3,t,'gwall','gwall');UT=(14.6,20.2,0,6.75);wall('u',16.1,12.1,24.3,0,9.3,t,'gwall','gwall',[UT])
    # inside walls, first floor: half bath, the hall's kitchen side, closet by the living room, pantry
    HB=(28.7,31.3,F1,F1+6.75);wall('v',5.1,D0,31.9,F1,C1,t,'wall','wall',[HB])
    wall('u',32,.3,17.6,F1,C1,t,'wall','wall')
    UC=(24.95,27.65,F1,F1+5.9)
    wall('u',28.1,8.9,17.5,F1,C1,t,'wall','wall');wall('v',8.9,D0,28.1,F1,6.6,t,'wall','under',[UC])
    CL=(31.1,36.1,F1,F1+6.75);wall('v',26.4,30,37.2,F1,C1,t,'wall','wall',[CL]);wall('u',30,26.4,W-.5,F1,C1,t,'wall','wall');wall('u',37.2,26.2,W-.5,F1,C1,t,'wall','wall')
    PN=(13.7,16.5,F1,F1+6.75);wall('u',35.2,13.1,17.6,F1,C1,t,'wall','wall',[PN]);wall('v',13.1,32,35.2,F1,C1,t,'wall','wall');wall('v',17.4,32,35.4,F1,C1,t,'wall','wall')
    # outside walls, second floor
    up=C1+.06
    ew('v',W,15.9,D1,up,C2+.1,1);ew('u',D1,0,W,up,C2+.1,1,[BK1,BK2,BK3]);ew('u',15.9,15.1,W,up,C2+.1,-1,[UP_S]);ew('u',7.9,0,15.1,up,C2+.1,-1,[UP_N]);ew('v',15.1,7.9,15.9,up,C2+.1,1)
    # bedrooms, hall, baths
    BA=(.9,3.6,F2,F2+6.75);wall('u',24.3,.3,18,F2,C2,t,'wall','wall',[BA]);wall('v',15.1,15.9,D0,F2,C2,t,'wall','wall')
    quad('navy',(.315,8.45,F2),(.315,24.1,F2),(.315,24.1,C2),(.315,8.45,C2))
    CA=(17.6,22.9,F2,F2+6.75);wall('v',12.2,16.6,24.1,F2,C2,t,'wall','wall',[CA]);wall('u',16.6,12,15.1,F2,C2,t,'wall','wall')
    wall('v',17.9,24.3,28,F2-1.1,C2,t,'wall','wall')
    BB=(18.7,21.4,F2,F2+6.75);wall('u',27.8,17.7,W-.5,F2,C2,t,'wall','wall',[BB])
    CB=(17.7,22.6,F2,F2+6.75);wall('v',18.1,16.4,24.3,F2,C2,t,'wall','wall',[CB]);
    BH=(28.4,31,F2,F2+6.75);wall('v',22,27.8,37.4,F2,C2,t,'wall','wall',[BH])
    LA=(18.2,20.9,F2,F2+6.75);wall('u',31.6,17.2,22,F2,C2,t,'wall','wall',[LA]);wall('v',17.2,31.6,D1-.5,F2,C2,t,'wall','wall',[(44.6,47.2,F2,F2+6.75)])
    PB=(13.6,16.3,F2,F2+6.75);wall('u',38.2,.3,17.2,F2,C2,t,'wall','wall',[PB]);wall('u',37.4,17.2,W-.5,F2,C2,t,'wall','wall')
    WC=(23,25.6,F2,F2+6.75);wall('u',43.7,21.6,W-.5,F2,C2,t,'wall','wall',[WC]);wall('v',21.6,37.4,43.7,F2,C2,t,'wall','wall')
    # the half wall by the stairs, with its long slots near the top
    H=F2+3.55;sl=[(4.9,8.7),(9.1,12.9),(13.3,17.1)]
    wall('u',28.1,S0,17.5,F2-1.1,H,.45,'wall','wall',[(a,b,H-.75,H-.33) for a,b in sl])
    for a,b in sl:
        for x0,x1,z0,z1 in((a-.001,a+.02,H-.75,H-.33),(b-.02,b+.001,H-.75,H-.33),(a,b,H-.75,H-.73),(a,b,H-.35,H-.33)):box('dark',x0,x1,27.87,28.33,z0,z1)
    box('wall',S0-.02,17.5,27.84,28.36,H,H+.1,.004)
    # ends of the floor round the stairwell
    for a,b,c,d in((S0-.02,S0,24.5,28.1),(S0,S1,24.48,24.5)):box('wall',a,b,c,d,C1,F2-.08)
    # stairs: sixteen rises, carpet over each
    n=16;r=(F2-F1)/n;g=(S1-.2-S0)/(n-1)
    for i in range(n-1):
        u1=S1-.2-i*g;box('carpet',u1-g-.02,u1+.09,24.5,27.9,F1+(i+1)*r-.14,F1+(i+1)*r,.018);box('carpet',u1-g,u1,24.5,27.9,max(F1-.05,F1+(i+1)*r-r-.1),F1+(i+1)*r-.1)
    box('carpet',S0-.06,S0+.08,24.5,27.9,F2-.14,F2,.018)
    quad('under',(S0,24.5,9.95),(S0,27.9,9.95),(16.66,27.9,F1),(16.66,24.5,F1))
    for v,s in((24.5,1),(27.88,-1)):
        prof('trim',[(S1+.1,F1),(S1+.1,F1+.55),(S0,F2+.62),(S0,F2)],v,v+s*.04,'y')
    P=[(S1+.2,24.78,F1+2.95+r),(S0-.1,24.78,F2+3.0)];pipe('black',P,.07,12);pipe('black',[(S1+.2,24.78,F1+2.95+r),(S1+.2,24.52,F1+2.95+r)],.07,10);pipe('black',[(S0-.1,24.78,F2+3),(S0-.1,24.52,F2+3)],.07,10)
    for k in(.2,.5,.8):
        q=[P[0][i]+(P[1][i]-P[0][i])*k for i in range(3)];pipe('black',[(q[0],24.5,q[2]-.25),(q[0],24.78,q[2]-.22),(q[0],24.78,q[2]-.05)],.025,8)
    # trim: baseboards
    B=base
    B('v',W-T,-1,16.4,30,F1);B('v',W-T,-1,37.4,50.5,F1);B('v',24.3,1,16.4,D0,F1);B('u',16.1+T,1,24.3,W-T,F1,[FRONT])
    B('u',D0+.2,1,17.9,24.3,F1);B('u',28.3,1,8.9,17.5,F1);B('u',31.8,-1,5.3,17.6,F1);B('v',5.3,1,28.1,31.8,F1,[HB]);B('v',17.6,1,31.8,35.4,F1);B('u',35.4,1,13.1,17.6,F1,[PN]);B('v',17.5,1,27.9,28.3,F1)
    B('v',26.2,-1,29.8,37.4,F1,[CL]);B('u',29.8,-1,26.2,W-T,F1);B('u',37.4,1,26.2,W-T,F1);B('u',D1-T,-1,.3,W-T,F1,[SLD]);B('v',.3,1,43.5,50.5,F1)
    B('v',.3,1,24.4,31.8,F1);B('u',24.4,1,.3,4.9,F1);B('u',31.8,-1,.3,4.9,F1);B('v',4.9,-1,24.4,31.8,F1,[HB])
    for a in((('v',.34,1,8.5,24.1,[]),('u',8.45,1,.3,14.55,[]),('v',14.55,-1,8.5,16.4,[]),('u',16.4,-1,12,14.6,[]),('v',12,-1,16.4,24.1,[CA]),('u',24.1,-1,.3,12,[BA]),
        ('v',.3,1,24.5,38,[]),('u',24.5,1,.3,4.5,[BA]),('u',38,-1,.3,17,[PB]),('v',17,-1,31.4,38,[]),('u',28.35,1,4.5,17.5,[]),('u',31.4,-1,17,21.8,[LA]),('u',28,1,18,21.8,[BB]),('v',21.8,-1,28,31.4,[BH]),
        ('v',18.3,1,16.4,24.3,[CB]),('u',16.45,1,18.3,W-T,[]),('v',W-T,-1,16.4,27.6,[]),('u',27.6,-1,18.1,W-T,[BB]),('v',18.1,1,24.3,27.6,[]),
        ('v',.3,1,38.4,50.5,[]),('u',50.55,-1,.3,17,[]),('v',17,-1,38.4,50.5,[(44.6,47.2,F2,9)]),('u',38.4,1,.3,17,[PB]),
        ('v',17.4,1,37.6,50.5,[(44.6,47.2,F2,9)]),('u',43.9,1,21.4,W-T,[WC]),('u',43.5,-1,21.8,W-T,[WC]),('v',W-T,-1,37.6,43.5,[]),('u',37.6,1,21.8,W-T,[]),('v',21.8,1,37.6,43.5,[]),
        ('v',22.2,1,28,37.2,[BH]),('v',17.4,1,31.8,37.2,[]),('u',37.2,-1,17.4,21.8,[]),('v',21.8,-1,31.8,37.2,[]),('u',31.8,1,17.4,21.8,[LA]))):B(a[0],a[1],a[2],a[3],a[4],F2,a[5])
    # door openings: lining and flat casing on both sides
    for run,at,h,th in(('u',16.1+T/2,FRONT,T),('v',5.1,HB,t),('v',26.4,CL,t),('u',35.2,PN,t),('v',8.9,UC,t),('u',D0,GD,t),('u',24.3,BA,t),('v',12.2,CA,t),('u',27.8,BB,t),('v',18.1,CB,t),('v',22,BH,t),('u',31.6,LA,t),('v',17.2,(44.6,47.2,F2,F2+6.75),t),('u',38.2,PB,t),('u',43.7,WC,t),('u',16.1,UT,t),('v',24.3-T/2,SIDE,T)):
        jamb(run,at,th,h)
        for s in(-1,1):casing(run,at+s*th/2,s,h)
    # doors. Most stand open, the way you would walk through
    door(5.0,28.75,2.5,F1,182);door(7.93,24.3,2.47,F1,96);door(14.68,16.1,2.68,0,0,panels=2,metal='black');door(20.12,16.1,2.68,0,180,panels=2,metal='black');block(14.5,20.3,16.0,16.2,0,8);door(.98,24.2,2.6,F2,-92);door(21.35,27.7,2.6,F2,-88);door(22.1,31.0-.06,2.5,F2,8);door(18.3,31.7,2.55,F2,95);door(17.1,47.15,2.5,F2,186-90+84);door(13.7,38.3,2.6,F2,92);door(25.55,43.6,2.5,F2,-96)
    where.append('door-pantry');door(13.76,35.2,2.68,F1,0);where.pop();moving['pantry']=[round(13.76*F,4),round(35.2*F,4)]
    door(8.9,25.0,2.6,F1,90,hh=5.8)
    for a,y in((31.16,90),(36.04,-90)):door(26.4,a,2.42,F1,y)
    for a,y in((17.66,90),(22.84,-90)):door(12.2,a,2.57,F2,y)
    for a,y in((17.76,90),(22.54,-90)):door(18.1,a,2.37,F2,y)
    block(26.3,26.5,31,36.2,F1,C1);block(8.8,9.0,24.9,27.7,F1,6.5);block(12.1,12.3,17.5,23,F2,C2);block(18,18.2,17.6,22.7,F2,C2)
    # the ones that swing open by themselves when somebody comes near
    for n,a in(('front',(FRONT[1]-.07,16.1+.3,2.96,F1,180,1,'door',6)),('side',(24.3-T/2,SIDE[0]+.06,2.88,.1,90,1,'door',6))):
        where.append('door-'+n);door(*a,metal='black' if n=='front' else 'nickel');moving[n]=[round(a[0]*F,4),round(a[1]*F,4)]
        if n=='front':box('black',FRONT[0]+.14,FRONT[0]+.42,16.25,16.35,F1+3.55,F1+4.05,.01);box('slot',FRONT[0]+.18,FRONT[0]+.38,16.235,16.25,F1+3.68,F1+4.0,.003)
        where.pop()
    box('nickel',FRONT[0],FRONT[1],16.0,16.75,F1-.02,F1+.05,.004)
    # windows
    for run,at,h,o,n,b in(('u',15.9+T/2,UP_S,-1,2,.95),('u',7.9+T/2,UP_N,-1,2,.95),('u',D1-T/2,BK1,1,1,.9),('u',D1-T/2,BK2,1,1,.9),('u',D1-T/2,BK3,1,1,None),('u',D1-T/2,TRI,1,3,.97),('v',W-T/2,TRANS,1,1,None)):
        window(run,at,T,h,o,n,b,tilt=66 if h is TRI else 24);casing(run,at-o*T/2,-o,h,True);owin(run,at+o*T/2,o,h)
    # patio door: one side fixed, one side slides
    a,b,c,d=SLD;at=D1-T/2;jamb('u',at,T,SLD);casing('u',D1-T,-1,SLD);owin('u',D1,1,(a,b,c+.31,d))
    for k,(p,q,f) in enumerate(((a,(a+b)/2+.12,at+.1),((a+b)/2-.12,b,at-.08))):
        if k:where.append('door-patio')
        for x0,x1,z0,z1 in((p,p+.24,c,d),(q-.24,q,c,d),(p,q,c,c+.3),(p,q,d-.24,d)):box('vinyl',x0,x1,f-.07,f+.07,z0,z1,.004)
        quad('glass',(p+.24,f,c+.3),(q-.24,f,c+.3),(q-.24,f,d-.24),(p+.24,f,d-.24))
        if k:box('vinyl',p+.07,p+.15,f-.2,f-.07,c+2.6,c+3.6,.006);where.pop();moving['patio']=[round(-2.6*F,4)]
    box('nickel',a,b,at-.2,at+.2,c-.04,c+.03)
    box('blind',a-.3,b+1.9,D1-T-.34,D1-T-.02,d+.16,d+.5,.008)
    for i in range(14):
        x=b+1.72-i*.11;M=turn(x,D1-T-.17,72);box('blind',x-.14,x+.14,D1-T-.175,D1-T-.165,c+.05,d+.18,M=M)
    for z in(1.3,2.7,4.1,5.5,6.9):box('trim',13.35,17.2,32.2,33.55,F1+z,F1+z+.07,.003);box('trim',13.35,14.1,33.55,34.7,F1+z,F1+z+.07,.003)
    R=random.Random(21);J=('book1','book2','book3','bin2','yellow','china','box1','red','bin3','wick')
    for z in(1.37,2.77,4.17,5.57,6.97):
        x=13.6
        while x<16.9:
            w=R.uniform(.22,.5);k=R.uniform(.35,.95);m=R.choice(J)
            (lathe(m,x+w/2,32.9,[(w*.45,F1+z),(w*.47,F1+z+.02),(w*.47,F1+z+k*.8),(w*.3,F1+z+k*.86),(w*.3,F1+z+k)],14) if R.random()<.55 else box(m,x,x+w*.95,32.55,33.3,F1+z,F1+z+k,.01));x+=w+.06
    box('ebony',14.9,16.3,32.5,33.5,F1,F1+.9,.05)
    # which floor you are over, and the flat sides
def outside(mine=True):
    """siding, roofs and trim of one half"""
    where.append('out');lo=.25
    rows('v',W,1,16.1,D1,lo,18.7,[TRANS],lambda h:(16.1,D1) if h<10 else (15.9,D1))
    rows('v',W,1,15.9,D1,18.7,27.0,(),lambda h:(15.9+(h-18.5)*2,D1-(h-18.5)*2) if h>18.5 else (15.9,D1))
    rows('u',D1,1,0,W,lo,18.7,[SLD,TRI,BK1,BK2,BK3]);rows('u',16.1,-1,24.3,W,lo,9.3,[FRONT]);rows('u',15.9,-1,15.1,W,9.5,18.7,[UP_S]);rows('v',15.1,1,7.9,15.9,11.5,18.7,m='lap')
    rows('v',24.3,1,-2,16.1,.25,9.2,[SIDE]);rows('u',0,-1,0,12.15,.25,9.2,[(1.55,10.55,0,8)]);rows('u',-2,-1,12.15,24.3,.25,9.2,[(13.7,22.7,0,8)]);rows('v',12.15,-1,-2,0,.25,9.2)
    gr=lambda h:(0,15.1) if h<18.6 else ((h-18.6)*2,15.1-(h-18.6)*2)
    if mine:shakes('u',7.9,-1,11.2,22.5,[UP_N],gr)
    bg=lambda h:(0,15.1-max(0,h-18.6)*2)
    if not mine:rows('u',9.9,-1,0,15.1,11.5,18.4,[UP_N]);box('trimo',0,15.1,9.75,9.9,18.3,18.75,.005)
    shakes('u',9.9,-1,18.7,26.2,[],bg,7)
    # corner boards and frieze
    c=lambda u,v,h0,h1,w=.38:box('trimo',u-w/2,u+w/2,v-w/2,v+w/2,h0,h1,.005)
    for u,v,a,b in((W-.06,16,.2,18.3),(W-.06,D1-.06,.2,18.3),(24.24,-1.94,4.2,9.1),(24.24,-1.94,-.1,4.2),(12.2,-1.94,4.2,9.1),(15.04,7.96 if mine else 9.96,12,18.4),(.05,7.96 if mine else 9.9,11.4,18.4)):c(u,v,a,b)
    box('found',0,W+.02,D1-.3,D1+.02,-.6,.28);box('found',W-.3,W+.02,16.1,D1,-.6,.28)
    garage_door(1.55,10.55,.12);garage_door(13.7,22.7,-1.88)
    for a,b,v,s in((0,1.25,0,1),(10.85,12.1,0,2),(12.0,13.4,-2,4),(23,24.45,-2,5)):stone(a,b,v,seed=s+(0 if mine else 20))
    stone(-2.1,-.9,24.3,seed=9,run='v',side=1);stone(-2,0,12.15,seed=6,run='v',side=-1)
    # roofs
    s=.5;h=lambda v:18.9+.5*min(v-15.9,D1-v);e=1.5;top=h(33.5)
    main=lambda v:h(v)
    sheet([(0,33.5,top),(W+e,33.5,top),(W+e,15.9-e,main(15.9-e)),(15.3,15.9-e,main(15.9-e)),(0,31,main(31))])
    sheet([(0,33.5,top),(W+e,33.5,top),(W+e,D1+e,main(D1+e)),(0,D1+e,main(D1+e))])
    b=lambda u:18.9+.5*(15.1-abs(u))
    sheet([(0,8.5,b(0)),(7.55,8.5,b(7.55)),(7.55,6.4,b(7.55)),(16.3,6.4,b(16.3)),(16.3,14.7,b(16.3)),(0,31,b(0))] if mine else [(0,8.5,b(0)),(16.3,8.5,b(16.3)),(16.3,14.7,b(16.3)),(0,31,b(0))])
    if mine:sheet([(7.55,6.4,b(7.55)),(7.55,9.95,b(7.55)),(-1.25,9.95,b(16.35)),(-1.25,6.4,b(16.35))])
    g=lambda d:9.2+.33*d
    V=7.9 if mine else 9.9
    sheet([(0,-1.3,g(0)),(11.5,-1.3,g(0)),(11.5,V,g(V+1.3)),(0,V,g(V+1.3))],.45)
    sheet([(11.3,-3.3,g(0)),(25.6,-3.3,g(0)),(15.1,7.2,g(10.5)),(11.3,7.2,g(10.5))],.5)
    quad('shingle',(11.3,7.2,g(10.5)),(15.1,7.2,g(10.5)),(15.1,V,g(10.5)+.3),(11.3,V,g(10.5)+.3))
    sheet([(25.6,-3.3,g(0)),(25.6,7.5,g(0)),(17.2,15.9,g(8.4)),(15.1,15.9,g(10.5)),(15.1,7.2,g(10.5))],.5)
    sheet([(25.6,7.5,g(0)),(W+1.3,7.5,g(0)),(W+1.3,15.95,g(8.45)),(17.2,15.95,g(8.45))],.5)
    # the little gable over the door nearest the entry
    c0,ht=18.2,12.55
    for s in(-1,1):sheet([(c0,-2.3,ht),(c0,6.85,ht),(c0+s*5.9,-2.3,ht-2.95)],.4)
    shakes('u',-1.35,-1,9.7,12.1,[],lambda z:(c0-(ht-.45-z)*2,c0+(ht-.45-z)*2),11)
    for s in(-1,1):
        e0,e1=Vector((c0,-1.52,ht-.40)),Vector((c0+s*5.3,-1.52,ht-.40-2.65));bm=bmesh.new();vv=[bm.verts.new(Vector((p.x,y,p.z-d))*F) for y in(-1.52,-1.38) for p,d in((e0,0),(e1,0),(e1,.42),(e0,.42))]
        for i in((0,1,2,3),(4,5,6,7),(0,1,5,4),(3,2,6,7),(1,2,6,5)):bm.faces.new([vv[j] for j in i])
        bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
        if sum(q.normal.y for q in bm.faces if abs(q.normal.y)>.9 and q.calc_center_median().y<-1.5*F)>0:bmesh.ops.reverse_faces(bm,faces=bm.faces)
        put(bm,'trimo')
    # gutters and downspouts
    def gut(run,at,a,b,hh,side):strip('gutter',run,at,at+side*.42,a,b,hh-.48,hh-.02,.02)
    gut('u',15.9-e,16.3,W+e,main(15.9-e),-1);gut('u',D1+e,0,W+e,main(D1+e),1);gut('u',-1.3,0,11.3,g(0),-1);gut('u',-3.3,11.3,25.6,g(0),-1);gut('u',7.5,25.7,W+1.3,g(0),-1);gut('v',25.6,-3.3,7.4,g(0),1);gut('v',16.3,6.4 if mine else 8.5,14.6,b(16.3),1)
    sp=lambda P:pipe('gutter',P,.13,8)
    sp([(25.7,-3.0,8.8),(25.2,-2.6,8.2),(24.55,-1.9,7.7),(24.55,-1.9,.3),(24.9,-2.3,.1)]);sp([(W+.9,14.5,17.7),(W+.25,15.7,16.9),(W+.25,16.0,12.2)]);sp([(W+.6,D1+1.5,17.7),(W+.2,D1+.25,16.9),(W+.2,D1+.25,.5),(W+.9,D1+1.1,.12)])
    if not mine:
        for run,at,o,hh,n in(('u',9.9,-1,UP_N,2),('u',15.9,-1,UP_S,2),('u',D1,1,BK1,1),('u',D1,1,BK2,1),('u',D1,1,BK3,1),('u',D1,1,TRI,3),('u',D1,1,SLD,2),('v',W,1,TRANS,1),('u',16.1,-1,FRONT,0),('v',24.3,1,SIDE,0)):
            owin(run,at,o,hh);a,b,p,q=hh;f=at-o*.14;strip('blind' if n else 'door',run,*sorted((f-o*.1,f-o*.04)),a,b,p,q,0)
            if n:
                quad('pane',P3(run,a,f,p),P3(run,b,f,p),P3(run,b,f,q),P3(run,a,f,q))
                for i in range(n+1):x=a+(b-a)*i/n;strip('vinyl',run,f-.06,f+.06,max(a,x-.11),min(b,x+.11),p,q)
                strip('vinyl',run,f-.06,f+.06,a,b,p,p+.15);strip('vinyl',run,f-.06,f+.06,a,b,q-.15,q)
    # porch: post, slab, ceiling light, house light
    box('trimo',W-1.1,W,8.2,9.3,.14,8.7,.01);box('trimo',W-1.2,W+.1,8.1,9.4,.14,1.3,.012);box('trimo',W-1.2,W+.1,8.1,9.4,8.3,8.75,.012);box('trimo',24.3,W,8.3,8.7,8.3,8.9);box('trimo',W-.5,W,8.3,16,8.3,8.9);block(W-1.1,W,8.2,9.3)
    poly('walk',[(24.35,-2.02),(W+.3,-2.02),(W+.3,16.1),(24.35,16.1)],-.45,.14,.01);poly('walk',[(24.35,-8.4),(27.4,-8.4),(W+.3,-5.0),(W+.3,-2.06),(24.35,-2.06)],-.45,.14,.01)
    box('soffit',24.35,W,7.7,16.05,8.78,8.86);[box('slot',a,a+.012,7.7,16.05,8.775,8.781) for a in (24.9,25.5,26.1,26.7,27.3,27.9,28.5,29.1,29.7)]
    quad('lap',(W-.2,8.4,8.85),(W-.2,16,8.85),(W-.2,16,g(8.5)-.45),(W-.2,8.4,g(.9)-.45))
    cyl('trimo',27.3,12.3,8.55,8.7,.33,.33,20);cyl('bulb',27.3,12.3,8.47,8.55,.27,.3,20)
    lamps.append((27.3,12.3,8.2,1.6))
    for u,v in((12.15,-2.35),) if mine else ():box('black',u-.18,u+.18,v,v+.3,6,6.9,.01)
    for a in(6.3,9.9):cyl('vent',a+6,38,main(38)-.1,main(38)+1.1,.16,.16,12)
    for a in(4,11,19,26):box('vent',a,a+1.2,35.2,36.3,main(36.3)+.02,main(35.2)+.34,.02)
    where.pop()
