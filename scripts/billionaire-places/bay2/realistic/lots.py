import json,math,sys
L=json.load(open(sys.argv[1]));c=sorted([l for l in L['lots'] if l[3] and not l[10] and 95<l[0]<140 and -80<l[1]<110],key=lambda l:l[1])[:6];out=[]
for i,l in enumerate(c):
    dx,dz=l[6]-l[0],l[7]-l[1];a=l[2];u=math.cos(a)*dx-math.sin(a)*dz;v=math.sin(a)*dx+math.cos(a)*dz;s=l[4];st=['brick','farm','modern'][i%3];fz={'brick':31.5,'farm':34,'modern':31.2}[st]
    st_=min(L['streets'],key=lambda r:min(math.dist(p,(l[6],l[7])) for p in r));w=lambda p:((math.cos(a)*(p[0]-l[0])-math.sin(a)*(p[1]-l[1])),(math.sin(a)*(p[0]-l[0])+math.cos(a)*(p[1]-l[1])))
    q=sorted(w(p) for p in st_);f=lambda U:next((A[1]+(B[1]-A[1])*(U-A[0])/(B[0]-A[0]) for A,B in zip(q,q[1:]) if A[0]<=U<=B[0] and B[0]>A[0]),v)
    edge=[round(f(s*e*16.35)-4.36,2) for e in(-1,1)]
    beds=[(-9.4,fz+.9,5,1.6),(1.5,fz+1.1 if st!='farm' else 34.7,3.6,1.3),(-14.6,20,1.4,9),(11.6,24.6,4.6,1.4)]
    out.append(dict(i=L['lots'].index(l),s=s,D=l[5],drive=[round(s*u,2),round(v,2)],style=st,k=i//3,edge=edge,beds=beds,lights=[(-5.5,37.4),(1,37.5),(5.2,37.2),(-11,3.2),(-1,3.4)]))
json.dump(out,open(sys.argv[2],'w'));print([(o['i'],o['s'],o['style'],o['drive']) for o in out])
