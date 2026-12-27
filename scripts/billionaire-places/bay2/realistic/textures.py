# Original tiling PBR textures, generated from noise and drawing. No outside images. Usage: python textures.py
import numpy as np,cv2
rng=np.random.default_rng(7);N=1024
def noise(n=N,b=2.0,lo=1,hi=400,ax=1.0):
    f=np.fft.fftfreq(n)*n;fx,fy=np.meshgrid(f,f);r=np.hypot(fx*ax,fy/ax);a=np.where((r>=lo)&(r<=hi),1/np.maximum(r,1)**b,0);z=np.fft.ifft2(np.fft.fft2(rng.standard_normal((n,n)))*a).real;return (z-z.mean())/z.std()
def normal(h,s):
    dx=(np.roll(h,-1,1)-np.roll(h,1,1))*s;dy=(np.roll(h,-1,0)-np.roll(h,1,0))*s;l=np.sqrt(dx*dx+dy*dy+1);return np.stack([-dx/l,dy/l,1/l],2)*.5+.5
def save(nm,rgb,h,s,rough,ao=None,size=1024,q=82):
    w=lambda t,a,Q:cv2.imwrite(f'tex/{nm}_{t}.png',cv2.resize(cv2.cvtColor((np.clip(a,0,1)*255).astype(np.uint8),cv2.COLOR_RGB2BGR),(size,size),interpolation=cv2.INTER_AREA))
    w('c',rgb,q);w('n',normal(h.astype(np.float32),s),q);o=np.ones_like(h) if ao is None else ao;w('r',np.stack([o,np.broadcast_to(rough,h.shape),np.zeros_like(h)],2),q)
col=lambda c:np.array([int(c[i:i+2],16)/255 for i in(1,3,5)])
mix=lambda a,b,t:a*(1-t[...,None])+b*t[...,None]
fine,mid,big=noise(b=.6,lo=30),noise(b=1.2,lo=6),noise(b=1.8,lo=1,hi=24)
def blocks(rows,cols,mort,off=.5,var=1,rough_edges=0):
    """returns id grid, distance to block edge (px) with running bond"""
    y,x=np.mgrid[0:N,0:N].astype(float);x=x+mid*rough_edges;y=y+np.roll(mid,300,0)*rough_edges;rh=N/rows;r=np.floor(y/rh).astype(int)%rows;cw=N/cols;xx=(x+(r%2)*off*cw)%N;c=np.floor(xx/cw).astype(int)%cols;d=np.minimum(np.minimum(xx%cw,cw-xx%cw),np.minimum(y%rh,rh-y%rh));return r*cols+c,d
def pick(ids,n,cols,s=.05):
    t=rng.integers(0,len(cols),n);v=rng.normal(0,s,n);a=np.array([col(c) for c in cols])[t]+v[:,None];return a[ids]
# brick: 2 m tile, 28 courses
i,d=blocks(28,9,3);m=np.clip((d-2.2)/2.6,0,1);base=pick(i,252,['#8a4a3a','#7c4134','#94554a','#6f3a31','#a0654f','#865045'],.03)+fine[...,None]*.022+mid[...,None]*.02;save('brick',mix(col('#b9b0a3')+fine[...,None]*.02,base,m),m*3+fine*.12*m,1.1,.86+.05*(1-m),.72+.28*m)
# limestone ashlar with mixed sizes: 3 m tile
i,d=blocks(10,5,3,.37,rough_edges=1.2);i2,d2=blocks(20,8,3,.5,rough_edges=1.2);r=(np.arange(N)//(N//10))%10;sel=np.isin(r,[1,4,8])[:,None]*np.ones((1,N),bool);i=np.where(sel,i2+60,i);d=np.where(sel,d2,d);m=np.clip((d-2.5)/4,0,1);base=pick(i,230,['#cfc3ab','#c2b59c','#d8cdb8','#b8ab93','#c9bda6','#a99d88'],.02)+fine[...,None]*.02+mid[...,None]*.035;save('lime',mix(col('#9c9280'),base,m),m*3.4+mid*.55*m+fine*.25*m,1.2,.9,.68+.32*m)
# lap siding: 2 m tile, 11 boards; painted
y=np.mgrid[0:N,0:N][0]/N*11%1;h=y*3.2;sh=np.clip(1-(1-y)*9,0,1)*0+np.clip(1-y*16,0,1);save('siding',np.ones((N,N,3))*.93+fine[...,None]*.006-sh[...,None]*.30,h+noise(b=1,lo=8,ax=4)*.05,1.2,.55,1-.45*sh)
# board and batten: 2.4 m tile, 6 battens
x=np.mgrid[0:N,0:N][1]/N*6%1;b=(np.abs(x-.5)<.075).astype(float);b=cv2.GaussianBlur(b,(5,5),0);save('batten',np.ones((N,N,3))*.93+fine[...,None]*.006-(np.clip(1-np.abs(np.abs(x-.5)-.09)*40,0,1)*.2)[...,None],b*5,1.0,.55,size=512)
# cedar boards, horizontal: 1.8 m tile, 13 boards
gr=noise(b=.9,lo=3,ax=5);y=np.mgrid[0:N,0:N][0]/N*13;bi=y.astype(int);e=np.minimum(y%1,1-y%1);m=np.clip(e*22,0,1);sh=np.stack([np.roll(gr[k],int(rng.integers(0,N))*0) for k in range(N)]);base=pick(bi,13,['#8f5a34','#7d4d2c','#a06a3e','#87532f','#96633c'],.02)+(sh*.045)[...,None]*np.array([1,.8,.6]);save('cedar',mix(col('#24160d'),base,m),m*2+sh*.22,1.1,.62,.6+.4*m)
# composite dock boards: 1.6 m tile, 11 boards
gr2=noise(b=.8,lo=6,ax=7);y=np.mgrid[0:N,0:N][0]/N*11;bi=y.astype(int);e=np.minimum(y%1,1-y%1);m=np.clip(e*18,0,1);save('deck',mix(col('#1f1c19'),pick(bi,11,['#8d8175','#968a7d','#857a6f'],.012)+(gr2*.03)[...,None],m),m*2+gr2*.2,1,.72,.6+.4*m,512)
# architectural shingles: 2.4 m tile
i,d=blocks(17,14,2,.43,rough_edges=.5);y=np.mgrid[0:N,0:N][0]/N*17%1;base=pick(i,238,['#3a3b3d','#434446','#323335','#4b4a49','#3d3a38'],.018)+fine[...,None]*.035;sd=np.clip(1-y*7,0,1);save('shingle',base*(1-.55*sd[...,None]),y*2.6+rng.uniform(0,1.2,238)[i]+fine*.35,1.1,.95,1-.4*sd)
# asphalt: 4 m tile
sp=noise(b=.1,lo=120);save('asphalt',np.ones((N,N,3))*.27+(sp*.045+big*.012)[...,None]*np.array([1,1,.97]),sp*.5+fine*.2,1,.93)
# broom finished concrete: 4 m tile, joints every 2 m
y,x=np.mgrid[0:N,0:N];j=np.minimum(np.minimum(x%(N//2),N//2-x%(N//2)),np.minimum(y%(N//2),N//2-y%(N//2)));m=np.clip((j-1.5)/3,0,1);br=noise(b=.3,lo=60,ax=.2);save('conc',(col('#bdb8ac')+(br*.012+fine*.012+big*.022)[...,None])*(.62+.38*m[...,None]),m*2+br*.15,1,.88,.7+.3*m)
# bluestone patio pavers: 3 m tile
i,d=blocks(5,5,2,.5);m=np.clip((d-2.5)/3,0,1);save('paver',mix(col('#8d877c'),pick(i,25,['#8b8f90','#7f8486','#989a97','#878178','#93908a'],.015)+(mid*.03+fine*.015)[...,None],m),m*2.2+mid*.3*m,1,.8,.7+.3*m)
# turf: 3 m tile, thousands of blades
g=np.zeros((N,N,3),np.float32);g[:]=col('#41542a');hh=np.zeros((N,N),np.float32)
for k in range(52000):
    a=rng.uniform(0,6.28);L=rng.uniform(6,17);x0,y0=rng.uniform(0,N,2);t=k/52000;c=col(['#5a7434','#6b8440','#4f6a30','#7b8f4a','#86935a'][rng.integers(5)])*(.62+.55*t)
    for ox in(0,-N if x0>N-20 else 0):
        p=(int(x0+ox),int(y0));q=(int(x0+ox+np.cos(a)*L),int(y0+np.sin(a)*L));cv2.line(g,p,q,c.tolist(),1,cv2.LINE_AA);cv2.line(hh,p,q,float(t),1)
save('grass',g+(big*.018)[...,None]*np.array([1,.9,.4]),hh*2.4,1,.95,.75+.25*hh)
# bark mulch: 1.5 m tile
g=np.zeros((N,N,3),np.float32);g[:]=col('#21150d');hh=np.zeros((N,N),np.float32)
for k in range(7000):
    a=rng.uniform(0,6.28);L=rng.uniform(12,38);p=rng.uniform(0,N,2);t=k/7000;cv2.line(g,tuple(int(v) for v in p),(int(p[0]+np.cos(a)*L),int(p[1]+np.sin(a)*L)),(col(['#4a2f1d','#5b3b25','#3a2417','#694730'][rng.integers(4)])*(.6+.5*t)).tolist(),int(rng.integers(3,8)),cv2.LINE_AA);cv2.line(hh,tuple(int(v) for v in p),(int(p[0]+np.cos(a)*L),int(p[1]+np.sin(a)*L)),float(t),4)
save('mulch',g,hh*3,1,.97,.5+.5*hh,512)
# bark
bk=noise(b=1.1,lo=5,ax=.32);save('bark',col('#6d6152')+(bk*.075+fine*.02)[...,None],bk*1.1,1,.95,np.clip(.8+bk*.15,.3,1),512)
# leaf sprays, 2 by 2: broadleaf, cottonwood, spruce, ornamental grass
A=np.zeros((N,N,4),np.float32);H=N//2
def leaf(cx,cy,L,W,a,c):
    t=np.linspace(0,1,9);w=np.sin(np.pi*t**.75)*W;pts=np.concatenate([np.stack([t*L,w],1),np.stack([t[::-1]*L,-w[::-1]],1)]);R=np.array([[np.cos(a),np.sin(a)],[-np.sin(a),np.cos(a)]]);p=(pts@R+[cx,cy]);cv2.fillPoly(A,[np.int32(p*8)],[*c.tolist(),1.],cv2.LINE_AA,3);e=np.array([[0,0],[L,0]])@R+[cx,cy];cv2.line(A,tuple(np.int32(e[0]*8)),tuple(np.int32(e[1]*8)),[*(c*1.18).tolist(),1.],1,cv2.LINE_AA,3)
def spray(ox,oy,n,L,W,cols):
    for k in range(n):
        r=H*.36*np.sqrt(rng.uniform());a=rng.uniform(0,6.28);leaf(ox+H/2+np.cos(a)*r,oy+H/2+np.sin(a)*r,rng.uniform(.7,1.2)*L,rng.uniform(.8,1.15)*W,a+rng.normal(0,.9),np.clip(col(cols[rng.integers(len(cols))])*(.6+.6*k/n)+rng.normal(0,.012,3),0,1))
spray(0,0,95,58,14,['#5f7c34','#6e8b3d','#527030','#7d9648']);spray(H,0,80,54,23,['#7a9440','#8aa24a','#6b8638','#97ab58'])
for k in range(16):
    a=-1.57+(k-7.5)*.15;L=H*.36;c0=(H*.5,H+H*.93);e=(c0[0]+np.cos(a)*L*1.6,c0[1]+np.sin(a)*L*1.6)
    for q in np.linspace(.08,1,70):
        p=(c0[0]+(e[0]-c0[0])*q,c0[1]+(e[1]-c0[1])*q)
        for s in(-1,1):b=a+s*.75;LL=26*(1.15-q*.6);cv2.line(A,(int(p[0]*8),int(p[1]*8)),(int((p[0]+np.cos(b)*LL)*8),int((p[1]+np.sin(b)*LL)*8)),[*(col(['#35502f','#426038','#4c6b42','#2c4528'][rng.integers(4)])*(.8+.4*q)).tolist(),1.],2,cv2.LINE_AA,3)
for k in range(110):
    a=-1.57+rng.normal(0,.2);L=rng.uniform(.5,.9)*H;x0=H+H/2+rng.normal(0,26);pts=[(x0+np.sin(a+1.57)*L*t+(a+1.57)*L*.5*t*t,2*H-4-L*np.cos((a+1.57)*.8)*t) for t in np.linspace(0,1,10)];cv2.polylines(A,[np.int32(np.array(pts)*8)],False,[*(col(['#a79a5c','#8d8d4a','#bba970','#7c8545'][rng.integers(4)])*(.75+.4*k/110)).tolist(),1.],2,cv2.LINE_AA,3)
A=np.clip(A,0,1);rgb,al=A[...,:3].copy(),A[...,3]
for _ in range(24):
    k=al>.2;bl=cv2.blur(np.where(k[...,None],rgb,0),(5,5));w=cv2.blur(k.astype(np.float32),(5,5));f=(~k)&(w>0);rgb[f]=(bl/np.maximum(w,1e-4)[...,None])[f];al=np.where(f,np.maximum(al,.21*0+al),al);kk=k|f;al2=al;al=np.where(kk&~k,.2001,al)
A3=np.clip(A[...,3],0,1);cv2.imwrite('tex/leaf_c.png',(np.dstack([rgb[...,2],rgb[...,1],rgb[...,0],A3])*255).astype(np.uint8))
# what you see through a window: dim rooms with curtains or a lamp, 2 by 2
G=np.zeros((512,512,3),np.float32)
for k in range(4):
    ox,oy=(k%2)*256,(k//2)*256;yy,xx=np.mgrid[0:256,0:256]/256;b=np.ones((256,256,3))*col('#10161c')+((1-yy)*.05)[...,None]
    if k in(0,2):
        e=np.minimum(xx,1-xx);c=np.clip((.2-e)*30,0,1);b=mix(b,(col('#8f8a80')*(.65+.2*np.sin(xx*95)[...,None])),c)
    if k==1:b=b+(np.exp(-((xx-.68)**2+(yy-.55)**2)*26)[...,None]*np.array([.55,.38,.18]))
    if k==3:b=mix(b,col('#77736a')*(.8+.12*np.sign(np.sin(yy*110))[...,None]),(yy<.42).astype(float))
    G[oy:oy+256,ox:ox+256]=b
cv2.imwrite('tex/glass_c.png',(np.clip(G[...,::-1],0,1)*255).astype(np.uint8))
