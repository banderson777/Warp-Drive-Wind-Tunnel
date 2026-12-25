#define SEGMENTED_ORBIT
#include "joint-orbit.cpp"
#include <cassert>
int main(){
 // For a two-sample block compare the transformed normal system to
 // H' R^-1 H and H' R^-1 e computed from the dense 2x2 covariance.
 for(double rho:{0.,.8,.95}){
  for(double dt:{30.,60.,120.})for(bool same:{true,false}){
   vector<Sample> rows={{dt,-.3,same?1:2,{.3,.4}},{0,.2,1,{.6,.5}}};
   System fit(2);fit.observations(0,rows,2.,rho);
   double f=same&&dt<=90?pow(rho,dt/60.):0;
   auto inner=[&](double x,double y,double u,double v){
    return (x*u+y*v-f*(x*v+y*u))/(4*(1-f*f));
   };
   assert(abs(fit.N[0][0]-inner(.6,.3,.6,.3))<1e-12);
   assert(abs(fit.N[1][0]-inner(.5,.4,.6,.3))<1e-12);
   assert(abs(fit.b[1]-inner(.5,.4,.2,-.3))<1e-12);
   assert(abs(fit.ss[0]-.13)<1e-12&&fit.count[0]==2);
  }
 }
 cout<<"Correlated normal equations and pass resets passed.\n";
}
