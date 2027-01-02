// What can be seen from where the camera can be. Shoots rays from many spots at the whole house.
// gcc -O3 -march=native -fopenmp see.c -lm -o see ; see in.bin out.bin rays
// in: nt, ne, then nt*9 floats, ne*3 floats (spots). out: nt ints (how often each piece is the first thing seen), then a count and 6 floats for
// each ray that met nothing and came from the first half (the other half is outdoors) (spot, direction), then a count and 2 ints for each ray where two pieces lie less than 2 mm apart, then nt ints: a spot each piece was seen from
#define main bake_main
#include "bake.c"
#undef main
int main(int c,char**v){FILE*f=fopen(v[1],"rb");int h[2];if(fread(h,4,2,f)!=2)return 1;nt=h[0];int ne=h[1];T_=malloc(nt*36L);A=malloc(nt*4L);float*E=malloc(ne*12L);if(fread(T_,36,nt,f)!=(size_t)nt||fread(E,12,ne,f)!=(size_t)ne)return 1;fclose(f);for(int i=0;i<nt;i++)A[i]=.5f;
 ix=malloc(nt*4L);C=malloc(nt*12L);B=malloc(nt*2L*sizeof(N));for(int i=0;i<nt;i++){ix[i]=i;for(int k=0;k<3;k++)C[i*3+k]=(T_[i*9+k]+T_[i*9+3+k]+T_[i*9+6+k])/3;}build(0,nt);int R=atoi(v[3]),no=0,np=0;int*K=calloc(nt,4),*Fr=calloc(nt,4),*Ou=calloc(nt,4);float*X=malloc(24L*200000);int*Y=malloc(8L*400000);
 #pragma omp parallel for schedule(dynamic,64)
 for(int i=0;i<ne;i++){unsigned s=i*2654435761u+977u;s|=1;V p={E[i*3],E[i*3+1],E[i*3+2]};for(int r=0;r<R;r++){float z=2*rnd(&s)-1,a=6.2831853f*rnd(&s),q=sqrtf(1-z*z);V d={q*cosf(a),q*sinf(a),z},g;float t;int k=hit(p,d,200,0,&t,&g);
  if(k<0&&i>=ne/2)continue;
  if(k<0){int w;
   #pragma omp atomic capture
   w=no++;
   if(w<200000){float*x=X+w*6;x[0]=p.x;x[1]=p.y;x[2]=p.z;x[3]=d.x;x[4]=d.y;x[5]=d.z;}continue;}
  #pragma omp atomic
  K[k]+=i<ne/2?1:0;
  if(i<ne/2)Fr[k]=i;
  Ou[k]=1;
  g=nz(g);float cs=fabsf(dt(g,d));V p2={p.x+d.x*(t+2e-5f),p.y+d.y*(t+2e-5f),p.z+d.z*(t+2e-5f)},g2;float t2;int k2=hit(p2,d,.002f/fmaxf(cs,.2f),0,&t2,&g2);if(k2>=0&&k2!=k&&fabsf(dt(g,nz(g2)))>.99f){int w;
   #pragma omp atomic capture
   w=np++;
   if(w<400000){Y[w*2]=k;Y[w*2+1]=k2;}}}}
 if(no>200000)no=200000;if(np>400000)np=400000;f=fopen(v[2],"wb");fwrite(K,4,nt,f);fwrite(&no,4,1,f);fwrite(X,24,no,f);fwrite(&np,4,1,f);fwrite(Y,8,np,f);fwrite(Fr,4,nt,f);fwrite(Ou,4,nt,f);fclose(f);return 0;}
