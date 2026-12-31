# packs him the way people.js reads people
from base import *
import pickle
blob=b''
_s=open(L+'people.py').read();exec(_s[_s.index('def put(a):'):_s.index('os.makedirs(OUT')])
D=pickle.load(open('hero.pkl','rb'));P,T,UV,N,W,Bl=[D[k] for k in('P','T','UV','N','W','B')];L=[store(P,N,UV,T,W,Bl)]
for r in(.30,.09):
    a=lighter(P,N,UV,T,W,r);L.append(store(a[0],a[1],a[2],a[3],a[4],None))
who=dict(n='bartender',h=round(float(P[:,1].max()),3),J=np.round(D['J'],4).tolist(),L=L);h=json.dumps(who).encode();h+=b' '*(-len(h)%4);O=ARGV[1]
open(O+'/bartender.bin','wb').write(len(h).to_bytes(4,'little')+h+blob);A=cv2.imread('hero.png',-1);cv2.imwrite(O+'/bartender.webp',A,[cv2.IMWRITE_WEBP_QUALITY,88]);cv2.imwrite(O+'/bartender_n.webp',cv2.imread('hero_n.png'),[cv2.IMWRITE_WEBP_QUALITY,82]);print([(l[0],l[1]//3)for l in L],len(blob),[os.path.getsize(O+'/'+f) for f in('bartender.bin','bartender.webp','bartender_n.webp')])
