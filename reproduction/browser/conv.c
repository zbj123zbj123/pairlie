// PairLIE CPU inference in WebAssembly. NHWC, 4-channel groups.
// Winograd F(4x4,3x3): each 6x6 patch produces a 4x4 output block.
// Transforms after Lavin and Gray, Fast Algorithms for Convolutional Neural
// Networks, CVPR 2016. No system libraries or network calls are needed.
typedef float Vec __attribute__((vector_size(16)));
typedef unsigned char Byte;
enum { BATCH=48, K=36, GROUPS=16 };
static Vec U[K][64][GROUPS], V[K][BATCH][GROUPS], M[K][BATCH][GROUPS];
static Vec biases[GROUPS];
extern __attribute__((import_module("env"),import_name("expf"))) float expf(float);
extern Byte __heap_base;
int base(void) { return ((unsigned)&__heap_base+63u)&~63u; }

// G transforms a three-tap filter into six coefficients.
static inline void filter(const float *a,float *out,int n) {
  const float x=a[0],y=a[n],z=a[2*n];
  out[0]=x*.25f;
  out[1]=-(x+y+z)*(1.f/6);
  out[2]=(-x+y-z)*(1.f/6);
  out[3]=(x+2*y+4*z)*(1.f/24);
  out[4]=(x-2*y+4*z)*(1.f/24);
  out[5]=z;
}
static void prepare(const float *w,const float *b,int ic,int oc) {
  for(int o=0;o<((oc+3)&~3);o++){
    ((float*)biases)[o]=o<oc?b[o]:0.f;
    for(int i=0;i<((ic+3)&~3);i++){
      float tmp[3][6],v[6];
      if(o>=oc||i>=ic){
        for(int j=0;j<K;j++)((float*)U[j][i])[o]=0;
        continue;
      }
      for(int r=0;r<3;r++)filter(w+9*(o*ic+i)+3*r,tmp[r],1);
      for(int c=0;c<6;c++){
        filter(&tmp[0][c],v,6);
        for(int r=0;r<6;r++)((float*)U[6*r+c][i])[o]=v[r];
      }
    }
  }
}
static inline void patch(const Vec *a,Vec *out,int stride) {
  Vec m=a[4]-4.f*a[2], n=a[3]-4.f*a[1], p=a[4]-a[2], q=2.f*(a[3]-a[1]);
  out[0]=4.f*(a[0]-a[2])+p;
  out[stride]=m+n;
  out[2*stride]=m-n;
  out[3*stride]=p+q;
  out[4*stride]=p-q;
  out[5*stride]=4.f*(a[1]-a[3])+(a[5]-a[3]);
}
static inline int reflect(int i,int size){
  if(i<0)return 1;
  if(i>=size)return i==size?size-2:0; // trailing values are outside the saved crop
  return i;
}
static void inputTransform(const Vec *in,int w,int h,int ng,int bx,int by,int j) {
  Vec src[6],tmp[6][6];
  int xx[6],yy[6];
  for(int k=0;k<6;k++){xx[k]=reflect(bx-1+k,w);yy[k]=reflect(by-1+k,h)*w;}
  for(int g=0;g<ng;g++){
    for(int y=0;y<6;y++){
      for(int x=0;x<6;x++)src[x]=in[(yy[y]+xx[x])*ng+g];
      patch(src,&tmp[0][y],6);
    }
    for(int x=0;x<6;x++)patch(tmp[x],&V[x][j][g],6*BATCH*GROUPS);
  }
}
// Multiply groups of 4 input tiles by 16 output channels in registers.
static inline void mul16(int k,int j,int g,int channels){
  Vec a0={0},a1={0},a2={0},a3={0}, b0={0},b1={0},b2={0},b3={0},
      c0={0},c1={0},c2={0},c3={0}, d0={0},d1={0},d2={0},d3={0};
  for(int s=0;s<channels;s++){
    const Vec *f=&U[k][s][g];
    const float x=((float*)V[k][j])[s], y=((float*)V[k][j+1])[s],
                z=((float*)V[k][j+2])[s], t=((float*)V[k][j+3])[s];
    a0+=f[0]*x; a1+=f[1]*x; a2+=f[2]*x; a3+=f[3]*x;
    b0+=f[0]*y; b1+=f[1]*y; b2+=f[2]*y; b3+=f[3]*y;
    c0+=f[0]*z; c1+=f[1]*z; c2+=f[2]*z; c3+=f[3]*z;
    d0+=f[0]*t; d1+=f[1]*t; d2+=f[2]*t; d3+=f[3]*t;
  }
  Vec *r=&M[k][j][g];
  r[0]=a0;r[1]=a1;r[2]=a2;r[3]=a3;r+=GROUPS;
  r[0]=b0;r[1]=b1;r[2]=b2;r[3]=b3;r+=GROUPS;
  r[0]=c0;r[1]=c1;r[2]=c2;r[3]=c3;r+=GROUPS;
  r[0]=d0;r[1]=d1;r[2]=d2;r[3]=d3;
}
static inline void inverse(const Vec *a,Vec *out,int stride) {
  Vec s=a[1]+a[2],d=a[1]-a[2],u=a[3]+a[4],v=a[3]-a[4];
  out[0]=a[0]+s+u;
  out[stride]=d+2.f*v;
  out[2*stride]=s+4.f*u;
  out[3*stride]=d+8.f*v+a[5];
}
static void outputTransform(Vec *out,int w,int h,int oc,int bx,int by,int j){
  const int ng=(oc+3)/4;
  Vec src[6],tmp[4][6],dest[4];
  for(int g=0;g<ng;g++){
    for(int x=0;x<6;x++){
      for(int y=0;y<6;y++)src[y]=M[y*6+x][j][g];
      inverse(src,&tmp[0][x],6);
    }
    for(int y=0;y<4&&by+y<h;y++){
      inverse(tmp[y],dest,1);
      for(int x=0;x<4&&bx+x<w;x++){
        Vec z=dest[x]+biases[g];
        if(oc==64)z=__builtin_wasm_max_f32x4(z,(Vec){0});
        else for(int c=0;c<oc;c++)z[c]=1.f/(1.f+expf(-z[c]));
        out[((by+y)*w+bx+x)*ng+g]=z;
      }
    }
  }
}
void conv(const Vec *in,Vec *out,const float *wgt,const float *bias,int w,int h,int ic,int oc){
  prepare(wgt,bias,ic,oc);
  const int tw=(w+3)/4,tiles=tw*((h+3)/4);
  for(int first=0;first<tiles;first+=BATCH){
    int n=tiles-first<BATCH?tiles-first:BATCH;
    for(int j=0;j<n;j++)inputTransform(in,w,h,(ic+3)/4,4*((first+j)%tw),4*((first+j)/tw),j);
    for(int k=0;k<K;k++){
      if(oc==64){
        for(int j=0;j<n;j+=4)for(int g=0;g<16;g+=4)mul16(k,j,g,ic);
      } else for(int j=0;j<n;j++){
        Vec r={0};
        for(int s=0;s<ic;s++)r+=U[k][s][0]*((float*)V[k][j])[s];
        M[k][j][0]=r;
      }
    }
    for(int j=0;j<n;j++)outputTransform(out,w,h,oc,4*((first+j)%tw),4*((first+j)/tw),j);
  }
}
