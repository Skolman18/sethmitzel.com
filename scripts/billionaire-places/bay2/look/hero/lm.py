import cv2,numpy as np
from ai_edge_litert.interpreter import Interpreter
I=Interpreter('/home/claude/h/mp/mediapipe/modules/face_landmark/face_landmark.tflite');I.allocate_tensors();ID=I.get_input_details()[0];OD=I.get_output_details()
def marks(im,c,s,it=3):
    """im bgr, c centre, s side of the square crop. Returns 468x3 in image pixels"""
    c=np.array(c,float);a=0
    for _ in range(it):
        M=cv2.getRotationMatrix2D(tuple(c),np.degrees(a),192/s);M[:,2]+=96-c
        q=cv2.warpAffine(im,M,(192,192),flags=cv2.INTER_AREA if s>192 else cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
        I.set_tensor(ID['index'],(cv2.cvtColor(q,cv2.COLOR_BGR2RGB)/255.).astype(np.float32)[None]);I.invoke()
        o=[I.get_tensor(d['index']).ravel()for d in OD];L=[x for x in o if x.size>=1404][0][:1404].reshape(468,3).astype(float);sc=[float(x[0]) for x in o if x.size==1]
        iM=cv2.invertAffineTransform(M);P=np.c_[L[:,:2]@iM[:,:2].T+iM[:,2],L[:,2]*s/192]
        lo,hi=P[:,:2].min(0),P[:,:2].max(0);c=(lo+hi)/2;s=(hi-lo).max()*1.5;d=P[263,:2]-P[33,:2];a=np.arctan2(d[1],d[0])
    return P,sc
if __name__=='__main__':
    im=cv2.imread('/mnt/user-data/uploads/071b76cb-image.jpg');P,s=marks(im,(388,460),330);print(s,P.min(0),P.max(0));np.save('lmA.npy',P)
    b=cv2.resize(im,None,fx=4,fy=4,interpolation=cv2.INTER_CUBIC)
    for p in P:cv2.circle(b,(int(p[0]*4),int(p[1]*4)),2,(0,255,0),-1)
    cv2.imwrite('lmA.png',b[1080:2400,1100:2000])
