import numpy as np
def rects(o):
    # largest rectangle that is nearly full, again and again
    o=o.astype(int);left=o.copy();out=[];total=o.sum()
    I=lambda A:np.pad(A.cumsum(0).cumsum(1),((1,0),(1,0)))
    A=I(o);h,w=o.shape
    while left.sum()>.07*total and len(out)<7:
        L=I(left);best=None
        for t in range(h):
            for u in range(t+3,h+1):
                f=A[u]-A[t];l=L[u]-L[t]
                for s in range(w):
                    e=np.arange(s+3,w+1)
                    if not len(e):continue
                    ar=(u-t)*(e-s);full=(f[e]-f[s])/ar;new=l[e]-l[s];sc=np.where(full>.88,new-.12*(ar-new),-1);q=sc.argmax()
                    if sc[q]>0 and (best is None or sc[q]>best[0]):best=(sc[q],t,u,s,e[q],new[q])
        if best is None or best[5]<max(9,.05*total):break
        _,t,u,s,e,_=best;left[t:u,s:e]=0;out.append((t,u,s,e))
    return out
