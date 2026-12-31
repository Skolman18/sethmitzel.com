from lm import *
im=cv2.imread('/mnt/user-data/uploads/64de4561-image.jpg');im=cv2.resize(im,None,fx=2,fy=2,interpolation=cv2.INTER_CUBIC);cv2.imwrite('src.png',im)
P,s=marks(im,(345,620),560);print(s,P.min(0),P.max(0));np.save('lmA.npy',P)
for p in P:cv2.circle(im,(int(p[0]),int(p[1])),2,(0,255,0),-1)
cv2.imwrite('lmA.png',im[200:1000,60:640])
