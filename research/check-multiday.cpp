#include "multiday-field.hpp"
#include <iomanip>
int main(int argc,char**argv){
 if(argc!=2)return 1;
 Field field(argv[1]);
 cout<<setprecision(17);
 for(int i=0;i<240;i++){
  double r=1734+fmod(23.955*i,90.),lon=.03951+47.32*i,lat=(i+0.16)/240*Field::pi-Field::pi/2;
  Vec x={r*cos(lat)*cos(lon),r*cos(lat)*sin(lon),r*sin(lat)},g;
  Mat J;
  if(!field.at(x,g,J))return 2;
  for(double v:x)cout<<v<<" ";
  for(double v:g)cout<<v<<" ";
  cout<<"\n";
  for(int k=0;k<3;k++){
   Vec y=x,a,b;Mat h;
   y[k]+=.0001;field.at(y,a,h);
   y[k]-=.0002;field.at(y,b,h);
   for(int j=0;j<3;j++)if(abs((a[j]-b[j])/.0002-J[j][k])>1e-13){cerr<<i<<" "<<j<<" "<<k<<" "<<(a[j]-b[j])/.0002-J[j][k]<<endl;return 3;}
  }
 }
}
