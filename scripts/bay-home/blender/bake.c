// Light in the house: for every corner of every surface, how much sky reaches it and how much lamp light, with bounces.
// gcc -O3 -march=native -fopenmp bake.c -lm -o bake ; bake in.bin out.bin rays
// in: nt, ns, nl, then nt*9 floats, nt floats (how light the surface is, below 0: light goes through), ns*6 floats (place, normal), nl*4 floats (lamp, strength; below 0: shines down only)
// out: ns*3 floats: sky, lamps, and how many rays met the back of something, which means the spot is inside a wall
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
typedef struct{float x,y,z;}V;typedef struct{float a[3],b[3];int l,n;}N;
static int nt,ns,nl;static float*T_,*A,*S,*L;static int*ix;static N*B;static int nb;static float*C;
static V sub(V a,V b){return(V){a.x-b.x,a.y-b.y,a.z-b.z};}static V cr(V a,V b){return(V){a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};}static float dt(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}static V nz(V a){float l=1/sqrtf(dt(a,a)+1e-20f);return(V){a.x*l,a.y*l,a.z*l};}
static int ax_;static int cmp(const void*p,const void*q){float a=C[*(int*)p*3+ax_],b=C[*(int*)q*3+ax_];return(a>b)-(a<b);}
static int build(int l,int n){int me=nb++;N*o=&B[me];for(int k=0;k<3;k++){o->a[k]=1e9;o->b[k]=-1e9;}for(int i=l;i<l+n;i++)for(int j=0;j<3;j++)for(int k=0;k<3;k++){float v=T_[ix[i]*9+j*3+k];if(v<o->a[k])o->a[k]=v;if(v>o->b[k])o->b[k]=v;}
 if(n<=4){o->l=l;o->n=n;return me;}float d[3];for(int k=0;k<3;k++)d[k]=o->b[k]-o->a[k];ax_=d[0]>d[1]?(d[0]>d[2]?0:2):(d[1]>d[2]?1:2);qsort(ix+l,n,sizeof(int),cmp);o->n=0;build(l,n/2);int r=build(l+n/2,n-n/2);B[me].l=r;return me;}
// nearest hit. any: stop at the first
static int hit(V p,V d,float far,int any,float*t,V*nn){float ix_[3]={1/(fabsf(d.x)<1e-9f?1e-9f:d.x),1/(fabsf(d.y)<1e-9f?1e-9f:d.y),1/(fabsf(d.z)<1e-9f?1e-9f:d.z)},P[3]={p.x,p.y,p.z};int st[64],sp=0,best=-1;st[sp++]=0;*t=far;
 while(sp){int i=st[--sp];N*o=&B[i];float a=0,b=*t;for(int k=0;k<3;k++){float u=(o->a[k]-P[k])*ix_[k],v=(o->b[k]-P[k])*ix_[k];if(u>v){float w=u;u=v;v=w;}if(u>a)a=u;if(v<b)b=v;}if(a>b)continue;
  if(!o->n){st[sp++]=o->l;st[sp++]=i+1;continue;}
  for(int q=o->l;q<o->l+o->n;q++){int k=ix[q];if(A[k]<0)continue;float*f=T_+k*9;V a0={f[0],f[1],f[2]},e1=sub((V){f[3],f[4],f[5]},a0),e2=sub((V){f[6],f[7],f[8]},a0),h=cr(d,e2);float D=dt(e1,h);if(fabsf(D)<1e-12f)continue;D=1/D;V s=sub(p,a0);float u=D*dt(s,h);if(u<0||u>1)continue;V r=cr(s,e1);float v=D*dt(d,r);if(v<0||u+v>1)continue;float w=D*dt(e2,r);if(w>1e-4f&&w<*t){*t=w;best=k;*nn=cr(e1,e2);if(any)return k;}}}
 return best;}
static float rnd(unsigned*s){*s^=*s<<13;*s^=*s>>17;*s^=*s<<5;return(*s>>8)*(1.f/16777216.f);}
static V cosdir(V n,float a,float b){V t=nz(cr(fabsf(n.z)<.9f?(V){0,0,1}:(V){1,0,0},n)),u=cr(n,t);float r=sqrtf(a),f=6.2831853f*b,z=sqrtf(1-a),x=r*cosf(f),y=r*sinf(f);return(V){t.x*x+u.x*y+n.x*z,t.y*x+u.y*y+n.y*z,t.z*x+u.z*y+n.z*z};}
static float lamp(V p,V n,int i){float*l=L+i*4;V d=sub((V){l[0],l[1],l[2]},p);float r2=dt(d,d);float r=sqrtf(r2);V u={d.x/r,d.y/r,d.z/r};float c=dt(n,u);if(c<=0||r>11||fabsf(l[3])*c<.006f*r2)return 0;float pw=l[3];if(pw<0){pw=-pw*fminf(1.f,fmaxf(0.f,(u.z-.12f)*2.2f));if(pw<=0)return 0;}float t;V q;if(hit(p,u,r-.02f,1,&t,&q)>=0)return 0;return pw*c/(r2+.06f);}
static float all(V p,V n){float s=0;for(int i=0;i<nl;i++)s+=lamp(p,n,i);return s;}
static float one(V p,V n,unsigned*s){float w[128],t=0;for(int i=0;i<nl;i++){float*l=L+i*4;V d=sub((V){l[0],l[1],l[2]},p);w[i]=dt(d,n)>0?fabsf(l[3])/(dt(d,d)+.3f):0;t+=w[i];}if(t<=0)return 0;float r=rnd(s)*t;int i=0;for(;i<nl-1;i++){r-=w[i];if(r<0)break;}return w[i]>0?lamp(p,n,i)*t/w[i]:0;}
int main(int c,char**v){FILE*f=fopen(v[1],"rb");int h[3];fread(h,4,3,f);nt=h[0];ns=h[1];nl=h[2];T_=malloc(nt*36L);A=malloc(nt*4L);S=malloc(ns*24L);L=malloc(nl*16L+16);fread(T_,36,nt,f);fread(A,4,nt,f);fread(S,24,ns,f);fread(L,16,nl,f);fclose(f);
 ix=malloc(nt*4L);C=malloc(nt*12L);B=malloc(nt*2L*sizeof(N));for(int i=0;i<nt;i++){ix[i]=i;for(int k=0;k<3;k++)C[i*3+k]=(T_[i*9+k]+T_[i*9+3+k]+T_[i*9+6+k])/3;}build(0,nt);int R=atoi(v[3]);float*O=calloc(ns,12);
 #pragma omp parallel for schedule(dynamic,256)
 for(int i=0;i<ns;i++){float*q=S+i*6;V p0={q[0],q[1],q[2]},n0=nz((V){q[3],q[4],q[5]});unsigned s=i*2654435761u+12345u;s|=1;float sky=0,lp=all(p0,n0);int back=0;
  for(int r=0;r<R;r++){V p=p0,n=n0;float w=1;for(int b=0;b<5;b++){float x=rnd(&s),y=rnd(&s);if(!b){x=(r+x)/R;y=fmodf(r*.61803399f+y*.1f,1);}V d=cosdir(n,x,y),g;float t;int k=hit(p,d,200,0,&t,&g);if(k<0){sky+=w*(d.z>0?1:.22f);break;}g=nz(g);if(!b&&dt(g,d)>0)back++;w*=A[k];if(w<.02f)break;if(dt(g,d)>0){g.x=-g.x;g.y=-g.y;g.z=-g.z;}p=(V){p.x+d.x*t+g.x*.002f,p.y+d.y*t+g.y*.002f,p.z+d.z*t+g.z*.002f};n=g;lp+=w*one(p,n,&s)/R;}}
  O[i*3]=sky/R;O[i*3+1]=lp;O[i*3+2]=(float)back/R;}
 f=fopen(v[2],"wb");fwrite(O,12,ns,f);fclose(f);return 0;}
