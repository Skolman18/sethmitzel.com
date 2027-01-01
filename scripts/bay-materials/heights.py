# heights worked out from the slopes already in the bump pictures, so both always agree
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
D="billionaire-list/bay2/real/tex/"  # run from the top of the repository
def integ(gx,gy):
    h,w=gx.shape;fx=np.fft.fftfreq(w)*2*np.pi;fy=np.fft.fftfreq(h)*2*np.pi;X,Y=np.meshgrid(fx,fy);d=X*X+Y*Y;d[0,0]=1
    F=(-1j*X*np.fft.fft2(gx)-1j*Y*np.fft.fft2(gy))/d;F[0,0]=0;return np.fft.ifft2(F).real
def save(n,h,lo=1,hi=99):
    a,b=np.percentile(h,[lo,hi]);h=np.clip((h-a)/(b-a),0,1);im=Image.fromarray((h*255).astype('uint8')).resize((512,512),Image.BOX);im.save(D+n+'_h.webp',quality=82,method=6);return np.asarray(im)
out=[]
for n in ['brick','stone','siding','shingle','cedar','walk','conc','grass']:
    a=np.asarray(Image.open(D+n+'_n.webp').convert('RGB')).astype(float)/127.5-1
    z=np.maximum(a[...,2],.2);h=integ(-a[...,0]/z, a[...,1]/z)
    if n=='stone':h=gaussian_filter(h,3.5,mode='wrap') # rounded by weather, not furry
    out.append((n,save(n,h),h.std()))
a=np.asarray(Image.open(D+'road-stone.webp').convert('RGB')).astype(float)/255
for s in(1,):
    h=integ(-(a[...,1]-.5),s*(a[...,2]-.5)*-1);out.append(('road-stone',save('road-stone',h),h.std()))
