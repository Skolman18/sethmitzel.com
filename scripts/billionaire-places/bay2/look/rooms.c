// Light in a room. cc -O3 -march=native -ffast-math -fopenmp rooms.c -lm -o rooms ; rooms in.bin out.bin
// in: int nt; float W,H; int nl; tris nt*(9 pos, 3 color, 1 glow); lamps nl*(3 pos, 3 color, 1 kind: 0 shines down, 1 all around)
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
#define NX 96
#define NY 13
#define NZ 48
#define S .4f
typedef struct{float x,y,z;}V;static inline V v(float a,float b,float c){V r={a,b,c};return r;}
static inline V sub(V a,V b){return v(a.x-b.x,a.y-b.y,a.z-b.z);}static inline V add(V a,V b){return v(a.x+b.x,a.y+b.y,a.z+b.z);}static inline V mul(V a,float k){return v(a.x*k,a.y*k,a.z*k);}static inline float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}static inline V cr(V a,V b){return v(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x);}static inline V nm(V a){return mul(a,1/sqrtf(dot(a,a)+1e-20f));}static inline V had(V a,V b){return v(a.x*b.x,a.y*b.y,a.z*b.z);}
typedef struct{V a,e1,e2,n,c;float g;}Tri;typedef struct{float lo[3],hi[3];int l,r,s,n;}Node;Tri*T;Node*N;int*ID;int nn=0,nt,nl;float W,H;typedef struct{V p,c;float k;}L;L*LP;V*C;
static int ax;static int cmp(const void*a,const void*b){float p=((float*)&C[*(int*)a])[ax],q=((float*)&C[*(int*)b])[ax];return p<q?-1:p>q;}
int build(int s,int n){int i=nn++;Node*o=&N[i];for(int k=0;k<3;k++){o->lo[k]=1e9;o->hi[k]=-1e9;}float cl[3]={1e9,1e9,1e9},ch[3]={-1e9,-1e9,-1e9};for(int j=s;j<s+n;j++){Tri*t=&T[ID[j]];V p[3]={t->a,add(t->a,t->e1),add(t->a,t->e2)};for(int q=0;q<3;q++)for(int k=0;k<3;k++){float f=((float*)&p[q])[k];if(f<o->lo[k])o->lo[k]=f;if(f>o->hi[k])o->hi[k]=f;}for(int k=0;k<3;k++){float f=((float*)&C[ID[j]])[k];if(f<cl[k])cl[k]=f;if(f>ch[k])ch[k]=f;}}o->s=s;o->n=n;o->l=-1;if(n<=4)return i;int a=0;for(int k=1;k<3;k++)if(ch[k]-cl[k]>ch[a]-cl[a])a=k;ax=a;qsort(ID+s,n,sizeof(int),cmp);int m=n/2;int l=build(s,m),r=build(s+m,n-m);N[i].l=l;N[i].r=r;return i;}
static int hit(V o,V d,float mx,float*tt,int any){float iv[3]={1/d.x,1/d.y,1/d.z},*op=(float*)&o;int st[64],sp=0,b=-1;st[sp++]=0;while(sp){Node*q=&N[st[--sp]];float t0=0,t1=mx;for(int k=0;k<3;k++){float a=(q->lo[k]-1e-4f-op[k])*iv[k],c=(q->hi[k]+1e-4f-op[k])*iv[k];if(a>c){float z=a;a=c;c=z;}if(a>t0)t0=a;if(c<t1)t1=c;}if(t0>t1)continue;if(q->l<0){for(int j=q->s;j<q->s+q->n;j++){Tri*t=&T[ID[j]];V p=cr(d,t->e2);float D=dot(t->e1,p);if(fabsf(D)<1e-12f)continue;D=1/D;V s=sub(o,t->a);float u=dot(s,p)*D;if(u<0||u>1)continue;V qv=cr(s,t->e1);float w=dot(d,qv)*D;if(w<0||u+w>1)continue;float r=dot(t->e2,qv)*D;if(r>1e-4f&&r<mx){mx=r;b=ID[j];if(any)return b;}}}else{st[sp++]=q->l;st[sp++]=q->r;}}*tt=mx;return b;}
static inline unsigned rn(unsigned*s){*s^=*s<<13;*s^=*s>>17;*s^=*s<<5;return*s;}static inline float rf(unsigned*s){return(rn(s)>>8)*(1.f/16777216);}
static V sky(V o,V d){ // out through the front or back glass: bright day; up through a gap in the roof: nothing
 float t=(d.z>0?(9.2f-o.z):(-9.2f-o.z))/(fabsf(d.z)<1e-5f?1e-5f:d.z);float y=o.y+d.y*t,x=o.x+d.x*t;if(t<0||y>H||y<-.5f||fabsf(x)>W/2+.5f)return v(0,0,0);if(d.y>0)return v(1.5f,1.75f,2.05f);return v(1.05f,1.0f,.92f);}
static V lamp(V p,V n,unsigned*s,int all,V*dir){V e=v(0,0,0);int k=all?nl:nl<1?0:1;for(int i=0;i<k;i++){L*l=&LP[all?i:rn(s)%nl];V d=sub(l->p,p);d.x+=(rf(s)-.5f)*.16f;d.z+=(rf(s)-.5f)*.16f;float r2=dot(d,d),r=sqrtf(r2);d=mul(d,1/r);float c=all?1:dot(n,d);if(c<=0)continue;float g=l->k<.5f?powf(fmaxf(0,d.y),1.6f)*1.3f:.45f;if(g<=.001f)continue;float t;if(r>.2f&&hit(p,d,r-.16f,&t,1)>=0)continue;V q=mul(l->c,g*c/(r2+(all?.55f:.12f))*(all?1:(float)nl/k));e=add(e,q);if(dir){dir[0]=add(dir[0],mul(d,(q.x+q.y+q.z)/3));}}return e;}
int main(int n,char**a){FILE*f=fopen(a[1],"rb");fread(&nt,4,1,f);fread(&W,4,1,f);fread(&H,4,1,f);fread(&nl,4,1,f);T=malloc(sizeof(Tri)*nt);C=malloc(sizeof(V)*nt);ID=malloc(4*nt);N=malloc(sizeof(Node)*2*(nt+1));for(int i=0;i<nt;i++){float q[13];fread(q,4,13,f);Tri*t=&T[i];t->a=v(q[0],q[1],q[2]);V b=v(q[3],q[4],q[5]),c=v(q[6],q[7],q[8]);t->e1=sub(b,t->a);t->e2=sub(c,t->a);t->n=nm(cr(t->e1,t->e2));t->c=v(q[9],q[10],q[11]);t->g=q[12];C[i]=mul(add(add(t->a,b),c),1/3.f);ID[i]=i;}LP=malloc(sizeof(L)*(nl+1));for(int i=0;i<nl;i++){float q[7];fread(q,4,7,f);LP[i].p=v(q[0],q[1],q[2]);LP[i].c=v(q[3],q[4],q[5]);LP[i].k=q[6];}fclose(f);build(0,nt);
 float*O=calloc(NX*NY*NZ*7,4),*O2=calloc(NX*NY*NZ*6,4);int RAYS=n>3?atoi(a[3]):160;
 #pragma omp parallel for schedule(dynamic,2) collapse(2)
 for(int y=0;y<NY;y++)for(int z=0;z<NZ;z++)for(int x=0;x<NX;x++){V p=v((x-NX/2+.5f)*S,y*S+.12f,(z-NZ/2+.5f)*S);float*o=O+((y*NZ+z)*NX+x)*7;if(fabsf(p.x)>W/2+.3f||fabsf(p.z)>9.2f||p.y>H-.05f)continue;unsigned s=(x*73856093u)^(y*19349663u)^(z*83492791u)|1;rn(&s);rn(&s);V A=v(0,0,0),D=v(0,0,0);int back=0;
  for(int r=0;r<RAYS;r++){float k=(r+rf(&s))/RAYS,cy=1-2*k,sy=sqrtf(fmaxf(0,1-cy*cy)),ph=r*2.399963f+rf(&s)*.6f;V d=v(sy*cosf(ph),cy,sy*sinf(ph)),q=p,thr=v(1,1,1),R=v(0,0,0),d0=d;
   for(int b=0;b<3;b++){float t;int h=hit(q,d,60,&t,0);if(h<0){R=add(R,had(thr,sky(q,d)));break;}Tri*T_=&T[h];V nn_=T_->n;if(dot(nn_,d)>0){nn_=mul(nn_,-1);if(!b&&t<.5f)back++;}R=add(R,mul(had(thr,T_->c),T_->g));thr=had(thr,T_->c);if(b==2)break;q=add(add(q,mul(d,t)),mul(nn_,.003f));V e=lamp(q,nn_,&s,0,0);R=add(R,mul(had(thr,e),.3183f));
    float u1=rf(&s),u2=rf(&s)*6.2832f,sr=sqrtf(u1);V tx=nm(cr(fabsf(nn_.y)<.9f?v(0,1,0):v(1,0,0),nn_)),ty=cr(nn_,tx);d=nm(add(add(mul(tx,sr*cosf(u2)),mul(ty,sr*sinf(u2))),mul(nn_,sqrtf(1-u1))));}
   float m=(R.x+R.y+R.z)/3;if(m>6){R=mul(R,6/m);m=6;}A=add(A,R);D=add(D,mul(d0,m));}
  // even light plus the direct part from every lamp. light arriving at a wall facing n = a*(1+d.n)
  A=mul(A,1.f/RAYS);D=mul(D,2.f/RAYS);V dd=v(0,0,0),e=lamp(p,v(0,0,0),&s,1,&dd);float*g=O2+((y*NZ+z)*NX+x)*6;e=mul(e,.25f*.3183f);dd=mul(dd,.5f*.3183f);g[0]=e.x;g[1]=e.y;g[2]=e.z;g[3]=dd.x;g[4]=dd.y;g[5]=dd.z;
  o[0]=A.x;o[1]=A.y;o[2]=A.z;o[3]=D.x;o[4]=D.y;o[5]=D.z;o[6]=back<RAYS*.22f?1:0;}
 // points inside walls and shelves borrow from their neighbors
 for(int it=0;it<5;it++){float*P=malloc(NX*NY*NZ*28);memcpy(P,O,NX*NY*NZ*28);for(int y=0;y<NY;y++)for(int z=0;z<NZ;z++)for(int x=0;x<NX;x++){float*o=O+((y*NZ+z)*NX+x)*7;if(o[6]>0)continue;float w=0,q[6]={0},q2[6]={0};float*o2=O2+((y*NZ+z)*NX+x)*6;for(int c=-1;c<2;c++)for(int b=-1;b<2;b++)for(int a_=-1;a_<2;a_++){int X=x+a_,Y=y+c,Z=z+b;if(X<0||Y<0||Z<0||X>=NX||Y>=NY||Z>=NZ)continue;float*g=P+((Y*NZ+Z)*NX+X)*7;if(g[6]>0){w++;float*h2=O2+((Y*NZ+Z)*NX+X)*6;for(int k=0;k<6;k++){q[k]+=g[k];q2[k]+=h2[k];}}}if(w){for(int k=0;k<6;k++){o[k]=q[k]/w;o2[k]=q2[k]/w;}o[6]=1;}}free(P);}
 f=fopen(a[2],"wb");fwrite(O,28,NX*NY*NZ,f);fwrite(O2,24,NX*NY*NZ,f);fclose(f);return 0;}
