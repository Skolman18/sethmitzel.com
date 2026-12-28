from base import *
import pickle
def new_uv():
    """where every picture corner of the body goes: x,y from the top left, 0..1. kind 1 head, 2 hands, 0 not shown"""
    u=U0[:,0];y=1-U0[:,1];w=np.zeros(len(U0));c=np.zeros(len(U0));NI=[b[0] for b in B];hw=W0[:,[NI.index(a) for a in('LeftHand','RightHand','LeftFingerBase','RightFingerBase')]].sum(1);nh=W0[:,[NI.index(a) for a in('Head','Neck1')]].sum(1)
    H=np.zeros(len(U0),bool);N=np.zeros(len(U0),bool)
    for f in F0:
        for a,b in f:
            if hw[a]>.02:H[b]=True
            if nh[a]>.0 or V0[a,1]>6.3:N[b]=True
    head=(u>.632)&(y<.862)&~(H&(y>.8));hand=H&(y>.79)&(u<.80)
    o=np.zeros((len(U0),2));o[:]=.997;k=np.zeros(len(U0),int)
    a=[u[head].min(),u[head].max(),y[head].min(),y[head].max()];o[head]=np.c_[(u[head]-a[0])/(a[1]-a[0])*.984+.008,(y[head]-a[2])/(a[3]-a[2])*.79+.006];k[head]=1
    # the face gets about twice the picture that its size would give it
    def grow(v,mid,wide,k,lo,hi):
        t=np.linspace(lo,hi,2001);q=np.cumsum(1+k*np.exp(-((t-mid)/wide)**4));q=(q-q[0])/(q[-1]-q[0]);return np.interp(v,t,lo+q*(hi-lo))
    o[head,0]=grow(o[head,0],.63,.16,2.2,.008,.992);o[head,1]=grow(o[head,1],.4*1.0,.115,2.4,.006,.796)
    a=[u[hand].min(),u[hand].max(),y[hand].min(),y[hand].max()];q=min(.98/(a[1]-a[0]),.19/(a[3]-a[2]));o[hand]=np.c_[(u[hand]-a[0])*q+.008,(y[hand]-a[2])*q+.803];k[hand]=2
    # what is left of the neck: unrolled into a strip of its own beside the hands
    F=pickle.load(open('/home/claude/h/fit.pkl','rb'))['V'];see=np.zeros(len(U0),bool);x=np.zeros((len(U0),3))
    for f in F0:
        for a,b in f:x[b]=F[a]
    vis=(k==0)&(x[:,1]>6.0)&(np.abs(x[:,0])<2.2);c=x[vis];th=np.arctan2(c[:,0],c[:,2]);o[vis]=np.c_[.52+.46*(th/(2*np.pi)+.5),.985-.17*(c[:,1]-c[:,1].min())/(np.ptp(c[:,1]))];k[vis]=3
    return o,k
