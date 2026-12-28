#include <math.h>
#include <string.h>
// P: n*3 (x,y pixels, z bigger is nearer). writes tri id and bary
void ras(const double*P,const int*T,int nt,int W,int H,int*id,float*bar,float*zb,int cull){for(int i=0;i<W*H;i++){id[i]=-1;zb[i]=-1e30f;}
 for(int t=0;t<nt;t++){const double*a=P+3*T[3*t],*b=P+3*T[3*t+1],*c=P+3*T[3*t+2];double d=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]);if(fabs(d)<1e-12)continue;if(cull&&d*cull<0)continue;
  int x0=(int)floor(fmin(a[0],fmin(b[0],c[0]))),x1=(int)ceil(fmax(a[0],fmax(b[0],c[0]))),y0=(int)floor(fmin(a[1],fmin(b[1],c[1]))),y1=(int)ceil(fmax(a[1],fmax(b[1],c[1])));if(x0<0)x0=0;if(y0<0)y0=0;if(x1>W-1)x1=W-1;if(y1>H-1)y1=H-1;
  for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++){double px=x+.5,py=y+.5,u=((b[0]-px)*(c[1]-py)-(c[0]-px)*(b[1]-py))/d,v=((c[0]-px)*(a[1]-py)-(a[0]-px)*(c[1]-py))/d,w=1-u-v;const double e=-1e-6;if(u<e||v<e||w<e)continue;float z=(float)(u*a[2]+v*b[2]+w*c[2]);int k=y*W+x;if(z>zb[k]){zb[k]=z;id[k]=t;bar[3*k]=u;bar[3*k+1]=v;bar[3*k+2]=w;}}}}
