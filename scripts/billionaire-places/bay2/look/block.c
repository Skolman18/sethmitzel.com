// Light around one outdoor block: open sky, sun, and sun that has bounced off the ground, walls and umbrellas.
// cc -O3 -march=native -ffast-math -fopenmp block.c -lm -o block ; block in.tri out.bin [rays]
// in: triangles of 9 pos, 3 color, 1 kind: 0 plain, above 0 glows, -1 leaves (half of the light slips through), -2 cloth (the sun shines through it)
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
#define NX 100
#define NY 12
#define NZ 128
#define X0 929.f
#define Y0 5.5f
#define Z0 -772.f
#define SY .8f
typedef struct{float x,y,z;}V;static inline V v(float a,float b,float c){V r={a,b,c};return r;}
static inline V sub(V a,V b){return v(a.x-b.x,a.y-b.y,a.z-b.z);}static inline V add(V a,V b){return v(a.x+b.x,a.y+b.y,a.z+b.z);}static inline V mul(V a,float k){return v(a.x*k,a.y*k,a.z*k);}static inline float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}static inline V cr(V a,V b){return v(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x);}static inline V nm(V a){return mul(a,1/sqrtf(dot(a,a)+1e-20f));}static inline V had(V a,V b){return v(a.x*b.x,a.y*b.y,a.z*b.z);}
typedef struct{V a,e1,e2,n,c;float g;}Tri;typedef struct{float lo[3],hi[3];int l,r,s,n;}Node;Tri*T;Node*N;int*ID;int nn=0,nt,nl;float W,H;typedef struct{V p,c;float k;}L;L*LP;V*C;
static int ax;static int cmp(const void*a,const void*b){float p=((float*)&C[*(int*)a])[ax],q=((float*)&C[*(int*)b])[ax];return p<q?-1:p>q;}
int build(int s,int n){int i=nn++;Node*o=&N[i];for(int k=0;k<3;k++){o->lo[k]=1e9;o->hi[k]=-1e9;}float cl[3]={1e9,1e9,1e9},ch[3]={-1e9,-1e9,-1e9};for(int j=s;j<s+n;j++){Tri*t=&T[ID[j]];V p[3]={t->a,add(t->a,t->e1),add(t->a,t->e2)};for(int q=0;q<3;q++)for(int k=0;k<3;k++){float f=((float*)&p[q])[k];if(f<o->lo[k])o->lo[k]=f;if(f>o->hi[k])o->hi[k]=f;}for(int k=0;k<3;k++){float f=((float*)&C[ID[j]])[k];if(f<cl[k])cl[k]=f;if(f>ch[k])ch[k]=f;}}o->s=s;o->n=n;o->l=-1;if(n<=4)return i;int a=0;for(int k=1;k<3;k++)if(ch[k]-cl[k]>ch[a]-cl[a])a=k;ax=a;qsort(ID+s,n,sizeof(int),cmp);int m=n/2;int l=build(s,m),r=build(s+m,n-m);N[i].l=l;N[i].r=r;return i;}
static int hit(V o,V d,float mx,float*tt,int any){float iv[3]={1/d.x,1/d.y,1/d.z},*op=(float*)&o;int st[64],sp=0,b=-1;st[sp++]=0;while(sp){Node*q=&N[st[--sp]];float t0=0,t1=mx;for(int k=0;k<3;k++){float a=(q->lo[k]-1e-4f-op[k])*iv[k],c=(q->hi[k]+1e-4f-op[k])*iv[k];if(a>c){float z=a;a=c;c=z;}if(a>t0)t0=a;if(c<t1)t1=c;}if(t0>t1)continue;if(q->l<0){for(int j=q->s;j<q->s+q->n;j++){Tri*t=&T[ID[j]];V p=cr(d,t->e2);float D=dot(t->e1,p);if(fabsf(D)<1e-12f)continue;D=1/D;V s=sub(o,t->a);float u=dot(s,p)*D;if(u<0||u>1)continue;V qv=cr(s,t->e1);float w=dot(d,qv)*D;if(w<0||u+w>1)continue;float r=dot(t->e2,qv)*D;if(r>1e-4f&&r<mx){mx=r;b=ID[j];if(any)return b;}}}else{st[sp++]=q->l;st[sp++]=q->r;}}*tt=mx;return b;}
static inline unsigned rn(unsigned*s){*s^=*s<<13;*s^=*s>>17;*s^=*s<<5;return*s;}static inline float rf(unsigned*s){return(rn(s)>>8)*(1.f/16777216);}
static V SUN;static const float SE=4.3f*.3183f;
// the same sky the page is lit by, without the sun itself; below the horizon, sunlit ground far away
static V sky(V d){float y=d.y;if(y<0)return v(.52f,.50f,.45f);float k=1-expf(-y*3.2f);return v(.66f+(.27f-.66f)*k,.74f+(.37f-.74f)*k,.83f+(.62f-.83f)*k);}
// is the sun seen from here? leaves let half of it pass, cloth a little
static float lit(V p,V n,unsigned*s,V*tint){*tint=v(1,1,1);V d=nm(add(SUN,mul(v(rf(s)-.5f,rf(s)-.5f,rf(s)-.5f),.012f)));float c=n.x==0&&n.y==0&&n.z==0?1:dot(n,d);if(c<=0)return 0;V q=add(p,mul(n,.004f));for(int i=0;i<6;i++){float t;int h=hit(q,d,90,&t,0);if(h<0)return c;if(T[h].g>-.5f)return 0;if(T[h].g>-1.5f){if(rf(s)<.55f)return 0;}else *tint=had(*tint,mul(T[h].c,.42f));q=add(q,mul(d,t+.004f));}return 0;}
int main(int n,char**a){FILE*f=fopen(a[1],"rb");fseek(f,0,SEEK_END);nt=ftell(f)/52;rewind(f);T=malloc(sizeof(Tri)*nt);C=malloc(sizeof(V)*nt);ID=malloc(4*nt);N=malloc(sizeof(Node)*2*(nt+1));for(int i=0;i<nt;i++){float q[13];fread(q,4,13,f);Tri*t=&T[i];t->a=v(q[0],q[1],q[2]);V b=v(q[3],q[4],q[5]),c=v(q[6],q[7],q[8]);t->e1=sub(b,t->a);t->e2=sub(c,t->a);t->n=nm(cr(t->e1,t->e2));t->c=v(q[9],q[10],q[11]);t->g=q[12];C[i]=mul(add(add(t->a,b),c),1/3.f);ID[i]=i;}fclose(f);build(0,nt);
 {float ph=30.4f*.0174533f,th=325.6f*.0174533f;SUN=v(sinf(ph)*sinf(th),cosf(ph),sinf(ph)*cosf(th));}
 float*O=calloc(NX*NY*NZ*7,4);int RAYS=n>3?atoi(a[3]):160;
 #pragma omp parallel for schedule(dynamic,2) collapse(2)
 for(int y=0;y<NY;y++)for(int z=0;z<NZ;z++)for(int x=0;x<NX;x++){V p=v(X0+x+.5f,Y0+y*SY,Z0+z+.5f);float*o=O+((y*NZ+z)*NX+x)*7;unsigned s=(x*73856093u)^(y*19349663u)^(z*83492791u)|1;rn(&s);rn(&s);V A=v(0,0,0),D=v(0,0,0);int back=0;
  for(int r=0;r<RAYS;r++){float k=(r+rf(&s))/RAYS,cy=1-2*k,sy=sqrtf(fmaxf(0,1-cy*cy)),ph=r*2.399963f+rf(&s)*.6f;V d=v(sy*cosf(ph),cy,sy*sinf(ph)),q=p,thr=v(1,1,1),R=v(0,0,0),d0=d;
   for(int b=0;b<4;b++){float t;int h=hit(q,d,90,&t,0);if(h<0){R=add(R,had(thr,sky(d)));break;}Tri*T_=&T[h];if(T_->g>-1.5f&&T_->g<-.5f&&rf(&s)<.45f){q=add(q,mul(d,t+.004f));b--;if(rf(&s)<.05f)break;continue;}V m=T_->n;int in=dot(m,d)>0;if(in){m=mul(m,-1);if(!b&&t<.5f&&T_->g>-.5f)back++;}if(T_->g>0)R=add(R,mul(had(thr,T_->c),T_->g));q=add(q,mul(d,t));V tn;
    if(T_->g<-1.5f){float e=lit(add(q,mul(m,-.01f)),mul(m,-1),&s,&tn);R=add(R,mul(had(had(thr,T_->c),tn),e*SE*.42f));}
    thr=had(thr,T_->c);if(b==3)break;q=add(q,mul(m,.004f));float e=lit(q,m,&s,&tn);R=add(R,mul(had(thr,tn),e*SE));
    float u1=rf(&s),u2=rf(&s)*6.2832f,sr=sqrtf(u1);V tx=nm(cr(fabsf(m.y)<.9f?v(0,1,0):v(1,0,0),m)),ty=cr(m,tx);d=nm(add(add(mul(tx,sr*cosf(u2)),mul(ty,sr*sinf(u2))),mul(m,sqrtf(1-u1))));}
   float l=(R.x+R.y+R.z)/3;if(l>5){R=mul(R,5/l);l=5;}A=add(A,R);D=add(D,mul(d0,l));}
  A=mul(A,1.f/RAYS);D=mul(D,2.f/RAYS);o[0]=A.x;o[1]=A.y;o[2]=A.z;o[3]=D.x;o[4]=D.y;o[5]=D.z;o[6]=back<RAYS*.16f?1:0;}
 for(int it=0;it<4;it++){float*P=malloc(NX*NY*NZ*28);memcpy(P,O,NX*NY*NZ*28);for(int y=0;y<NY;y++)for(int z=0;z<NZ;z++)for(int x=0;x<NX;x++){float*o=O+((y*NZ+z)*NX+x)*7;if(o[6]>0)continue;float w=0,q[6]={0};for(int c=-1;c<2;c++)for(int b=-1;b<2;b++)for(int e=-1;e<2;e++){int X=x+e,Y=y+c,Z=z+b;if(X<0||Y<0||Z<0||X>=NX||Y>=NY||Z>=NZ)continue;float*g=P+((Y*NZ+Z)*NX+X)*7;if(g[6]>0){w++;for(int k=0;k<6;k++)q[k]+=g[k];}}if(w){for(int k=0;k<6;k++)o[k]=q[k]/w;o[6]=1;}}free(P);}
 f=fopen(a[2],"wb");fwrite(O,28,NX*NY*NZ,f);fclose(f);return 0;}
