#define main adaptive_main
#include "adaptive-orbit.cpp"
#undef main
#include <cassert>
#include <random>
#include <sstream>
static string bytes(const string& path){
 ifstream f(path,ios::binary);assert(f);
 ostringstream s;s<<f.rdbuf();return s.str();
}
int main(int argc,char**argv){
 mt19937 g(407);
 normal_distribution<double> draw;
 vector<Sample> samples;
 double x=0;
 for(int i=0;i<30000;i++){
  x=.8*x+.6*.04*draw(g);
  samples.push_back({60.*i,x+(i%200==0?20.:0.),1,{}});
 }
 const auto z=estimate(samples,0);
 assert(abs(z.sigma-.04)<.003&&abs(z.rho-.8)<.06);
 for(int i=0;i<30000;i++)samples[i].station=i%2;
 assert(estimate(samples,0).pairs==0&&estimate(samples,0).rho==0);
 if(argc!=3)return 1;
 const string path=argv[1],prefix=argv[2];
 ifstream src(path+"/segments.in");int n;src>>n;assert(n==79);
 Segment a;readSegment(src,a,"glgm3");
 Field field(path+"/glgm3.field");
 V p(a.aux[0].n()+a.aux[1].n());
 assert(seedFrom(path+"/rslc-0",a,p));
 assert(refit(field,a,p,-1,prefix+"-default"));
 for(auto& l:a.link)if((l.minute+a.offset)%60>=45)l.rate+=100;
 assert(refit(field,a,p,-1,prefix+"-perturbed"));
 for(string extension:{".bin",".noise"})
  assert(bytes(prefix+"-default"+extension)==bytes(prefix+"-perturbed"+extension));
 assert(bytes(prefix+"-default.txt")!=bytes(prefix+"-perturbed.txt"));
 cout<<"Covariance estimates, station resets and reserved-link isolation passed.\n";
}
