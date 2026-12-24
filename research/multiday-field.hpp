#pragma once
#include <array>
#include <vector>
#include <cmath>
#include <algorithm>
#include <fstream>
#include <stdexcept>
#include <iostream>
using namespace std;
using Vec=array<double,3>;
using Mat=array<Vec,3>;
inline double dot(const Vec &a,const Vec &b){return a[0]*b[0]+a[1]*b[1]+a[2]*b[2];}
inline double norm(const Vec &v){return sqrt(dot(v,v));}
inline Vec mv(const Mat& M,const Vec& x){return {dot(M[0],x),dot(M[1],x),dot(M[2],x)};}
inline Vec mt(const Mat& M,const Vec& x){
 Vec a={};for(int j=0;j<3;j++)for(int k=0;k<3;k++)a[j]+=M[k][j]*x[k];return a;
}
// Fully normalized harmonics on latitude rings. Only the nonspherical part
// is tabulated. The monopole and its derivatives are always analytic.
struct Field{
 static constexpr int L=720,W=2*L,H=24,P=6;
 static constexpr double pi=3.14159265358979323846,step=pi/L,r0=1714,dr=6;
 struct Cell{float a[3];};
 vector<Cell> grid;
 double gm;
 int N;
 static int index(int n,int m){return n*(n+1)/2+m;}
 Field(const string &file):grid(size_t(H)*L*W){
  ifstream in(file);
  if(!(in>>N>>gm)||N<2||N>180||gm<4900||gm>4905)throw runtime_error("Invalid field");
  int count=index(N+1,0);
  vector<double> C(count),S(count),A(count),B(count);
  for(int i=3;i<count;i++)if(!(in>>C[i]>>S[i]))throw runtime_error("Missing coefficient");
  for(int n=1;n<=N;n++)for(int m=0;m<n;m++){
   A[index(n,m)]=sqrt((4.*n*n-1)/(n*n-m*m));
   if(m<n-1)B[index(n,m)]=sqrt((2.*n+1)*((n-1)*(n-1)-m*m)/((2.*n-3)*(n*n-m*m)));
  }
  vector<double> cosines((N+1)*W),sines((N+1)*W);
  for(int m=0;m<=N;m++)for(int x=0;x<W;x++){
   cosines[m*W+x]=cos(m*x*step);sines[m*W+x]=sin(m*x*step);
  }
  #pragma omp parallel for schedule(dynamic)
  for(int y=0;y<L;y++){
   const double lat=(y+.5)*step-pi/2,c=cos(lat),s=sin(lat);
   vector<double> p(count),d(count);
   p[0]=1;
   for(int n=1;n<=N;n++){
    const int k=index(n,n),j=index(n-1,n-1);
    const double h=n==1?sqrt(3.):sqrt((2.*n+1)/(2*n));
    p[k]=c*h*p[j];d[k]=h*(c*d[j]-s*p[j]);
    for(int m=0;m<n;m++){
     const int i=index(n,m),b=index(n-1,m);
     p[i]=A[i]*s*p[b];d[i]=A[i]*(c*p[b]+s*d[b]);
     if(m<n-1){p[i]-=B[i]*p[index(n-2,m)];d[i]-=B[i]*d[index(n-2,m)];}
    }
   }
   for(int z=0;z<H;z++){
    double r=r0+dr*z,q=1738/r,u=q,scale=gm/(r*r);
    double coeff[6][181]={},rad[W]={},north[W]={},east[W]={};
    for(int n=2;n<=N;n++){
     u*=q;
     for(int m=0;m<=n;m++){
      const int i=index(n,m);
      const double a=-(n+1)*p[i]*u,b=d[i]*u,e=m*p[i]*u/c;
      coeff[0][m]+=a*C[i];coeff[1][m]+=a*S[i];
      coeff[2][m]+=b*C[i];coeff[3][m]+=b*S[i];
      coeff[4][m]+=e*S[i];coeff[5][m]-=e*C[i];
     }
    }
    for(int m=0;m<=N;m++){
     #pragma omp simd
     for(int x=0;x<W;x++){
      double a=cosines[m*W+x],b=sines[m*W+x];
      rad[x]+=coeff[0][m]*a+coeff[1][m]*b;
      north[x]+=coeff[2][m]*a+coeff[3][m]*b;
      east[x]+=coeff[4][m]*a+coeff[5][m]*b;
     }
    }
    for(int x=0;x<W;x++){
     double w=c*rad[x]-s*north[x],a=cosines[W+x],b=sines[W+x];
     Cell &v=grid[(z*L+y)*W+x];
     v.a[0]=scale*(w*a-east[x]*b);v.a[1]=scale*(w*b+east[x]*a);v.a[2]=scale*(s*rad[x]+c*north[x]);
    }
   }
  }
 }
 static void weights(double t,double *w,double *d){
  constexpr double scale[P]={-1./120,1./24,-1./12,1./12,-1./24,1./120};
  for(int i=0;i<P;i++){
   double a=scale[i],b=0;
   for(int j=0;j<P;j++)if(i!=j){b=b*(t-j)+a;a*=t-j;}
   w[i]=a;d[i]=b;
  }
 }
 // Use the same interpolant for the acceleration and variational equations.
 bool at(const Vec& a,Vec &v,Mat& J)const{
  double r=norm(a);
  if(!(r>=1728&&r<=1840))return false;
  const double xy=max(1e-9,hypot(a[0],a[1])),cl=a[0]/xy,sl=a[1]/xy,c=xy/r,s=a[2]/r;
  double x=atan2(a[1],a[0])/step,y=atan2(a[2],xy)/step+L*.5-.5,z=(r-r0)/dr;
  int ix=int(floor(x))-2,iy=int(floor(y))-2,iz=clamp(int(floor(z))-2,0,H-P);
  double wx[P],wy[P],wz[P],dx[P],dy[P],dz[P];
  weights(x-ix,wx,dx);weights(y-iy,wy,dy);weights(z-iz,wz,dz);
  v={};Vec gx={},gy={},gz={};
  for(int k=0;k<P;k++)for(int j=0;j<P;j++){
   int b=iy+j,f=ix+W;
   if(b<0){b=-1-b;f+=L;}
   if(b>=L){b=2*L-1-b;f+=L;}
   const Cell *row=grid.data()+((iz+k)*L+b)*W;
   f%=W;
   Vec s0={},s1={};
   for(int i=0;i<P;i++){
    const auto &h=row[f+i<W?f+i:f+i-W];
    for(int l=0;l<3;l++){s0[l]+=wx[i]*h.a[l];s1[l]+=dx[i]*h.a[l];}
   }
   for(int l=0;l<3;l++){
    v[l]+=wz[k]*wy[j]*s0[l];gx[l]+=wz[k]*wy[j]*s1[l];
    gy[l]+=wz[k]*dy[j]*s0[l];gz[l]+=dz[k]*wy[j]*s0[l];
   }
  }
  for(int i=0;i<3;i++){
   double e=gx[i]/(xy*step),n=gy[i]/(r*step),u=gz[i]/dr;
   J[i]={cl*(c*u-s*n)-sl*e,sl*(c*u-s*n)+cl*e,s*u+c*n};
  }
  return true;
 }
};
