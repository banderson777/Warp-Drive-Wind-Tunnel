#include <numeric>
#define ADAPTIVE_ORBIT
#include "segmented-orbit.cpp"

struct Noise{double sigma,rho;int pairs;};
using Weights=array<Noise,3>;
static double median(V x){
 if(x.empty())throw runtime_error("No training samples");
 sort(x.begin(),x.end());
 return (x[x.size()/2]+x[(x.size()-1)/2])/2;
}
// Estimate stationary scatter and lag on training residuals. Pool stations
// within each spacecraft, but never form a pair across a station change.
static Noise estimate(const vector<Sample>& rows,int type){
 V x;
 for(const auto& r:rows)x.push_back(r.err);
 double center=median(x);
 for(auto& v:x)v=abs(v-center);
 double sigma=clamp(1.4826*median(x),type==2?.0005:.005,type==2?.1:.5);
 double xx=0,xy=0,yy=0;
 int pairs=0;
 for(size_t i=1;i<rows.size();i++){
  auto &p=rows[i-1],&r=rows[i];
  if(r.station!=p.station||abs(r.t-p.t-60)>1)continue;
  double a=clamp((p.err-center)/sigma,-3.,3.);
  double b=clamp((r.err-center)/sigma,-3.,3.);
  xx+=a*a;xy+=a*b;yy+=b*b;pairs++;
 }
 double corr=xx*yy>0?xy/sqrt(xx*yy):0;
 return {sigma,clamp(corr*pairs/(pairs+20.),0.,.98),pairs};
}
static System weighted(Evaluation& e,const PairArc& a,const V& p,const Weights& weights){
 System sys(p.size());
 for(int i=0;i<3;i++)sys.observations(i,e.fit.training[i],weights[i].sigma,weights[i].rho);
 for(int k=0;k<2;k++){
  int off=k?a.aux[0].n():0;
  for(int j=6;j<a.aux[k].n();j++){
   V prior(p.size());prior[off+j]=1;
   sys.append(-1,-p[off+j],1,prior);
  }
 }
 return sys;
}
static bool seedFrom(const string& prior,Segment& a,V& p){
 ifstream info(prior+".txt"),bin(prior+".bin",ios::binary);
 int n;double x;info>>n;if(n!=int(p.size())||!bin||!info)return false;
 for(int i=0;i<12;i++)info>>x;
 for(auto& v:p)info>>v;
 const int mid=a.minutes/2;
 for(int i=0;i<2;i++){
  auto& c=a.craft[i];c.seed=mid;
  int off=i?a.aux[0].n():0;
  bin.seekg(sizeof(double)*((12+n)*mid+6*i+off));
  bin.read((char*)&c.initial,6*sizeof(double));
  fill(p.begin()+off,p.begin()+off+6,0.);
 }
 return info&&bin;
}
static bool refit(const Field& field,Segment a,V p,int fold,const string& name){
 // Overlap solutions cover identical times but use disjoint training hours.
 // Strip all reserved link rows from overlap solutions before estimation.
 if(fold>=0){
  for(auto& c:a.craft)c.obs.erase(remove_if(c.obs.begin(),c.obs.end(),[&](auto& r){
   return int((r.t+60*a.offset)/3600)%2!=fold;
  }),c.obs.end());
  a.link.erase(remove_if(a.link.begin(),a.link.end(),[&](auto& r){
   int m=r.minute+a.offset;return m%60>=45||(m/60)%2!=fold;
  }),a.link.end());
 }
 int n=p.size(),calls=1;
 Evaluation current(n);
 if(!current.compute(field,a,p,.02,.8,.95))return false;
 // Drop only gross S-band blunders using the training-only seed. This
 // never edits the reserved Doppler records used by the JS evaluator.
 bool edited=false;
 for(int i=0;i<2;i++){
  auto &rows=current.fit.training[i];
  vector<Observation> clean;
  if(a.craft[i].obs.size()!=rows.size())return false;
  for(size_t j=0;j<rows.size();j++){
   if(abs(rows[j].err)<=10)clean.push_back(a.craft[i].obs[j]);
   else edited=true;
  }
  if(clean.size()*3<rows.size()*2)return false;
  a.craft[i].obs.swap(clean);
 }
 auto evaluate=[&](Evaluation& e,const V& q){calls++;return e.compute(field,a,q,.02,.8,.95);};
 if(edited){current=Evaluation(n);if(!evaluate(current,p))return false;}
 Weights weights;
 auto update=[&](){
  for(int k=0;k<3;k++)weights[k]=estimate(current.fit.training[k],k);
  return weighted(current,a,p,weights);
 };
 D C;double lambda=1e-12;
 int accepted=0;
 for(int it=0;it<6;it++){
  auto sys=update();
  if(!sys.inverse(C,lambda))return false;
  V trial=p;
  for(int i=0;i<n;i++)trial[i]+=inner_product(C[i].begin(),C[i].end(),sys.b.begin(),0.);
  for(int off:{0,a.aux[0].n()}){
   trial[off+6]=clamp(trial[off+6],-2.5,2.5);
   trial[off+7]=clamp(trial[off+7],-4.,4.);
  }
  Evaluation next(n);
  if(!evaluate(next,trial)){lambda*=100;continue;}
  const double loss=weighted(next,a,trial,weights).loss;
  if(!isfinite(loss)||loss>=sys.loss){lambda*=100;continue;}
  accepted++;p=trial;current=move(next);lambda=max(1e-14,lambda*.1);
  if(sys.loss-loss<1e-5*sys.loss)break;
 }
 System sys=update();
 if(!sys.inverse(C,0)||!isfinite(sys.loss)||accepted==0)return false;
 const auto& fit=current.fit;
 ofstream out(name+".bin",ios::binary),info(name+".txt"),stats(name+".noise");
 stats<<setprecision(17)<<accepted<<" ";
 for(auto w:weights)stats<<w.sigma<<" "<<w.rho<<" "<<w.pairs<<" ";
 info<<setprecision(17)<<n<<" "<<calls<<" "<<sys.loss<<" ";
 for(int i=0;i<3;i++)info<<fit.count[i]<<" "<<sqrt(fit.ss[i]/fit.count[i])<<" ";
 info<<fit.nh<<" "<<sqrt(fit.hold/max(1,fit.nh))<<" "<<fit.nr<<" "<<sqrt(fit.range/max(1,fit.nr))<<"\n";
 for(double x:p)info<<x<<" ";
 info<<"\n";
 const double scale=max(1.,sys.loss/(fit.count[0]+fit.count[1]+fit.count[2]-12));
 for(const auto& row:C)for(double x:row)info<<scale*x<<" ";
 for(int j=0;j<=a.minutes;j++)for(int sat=0;sat<2;sat++){
  const Track &s=current.s[sat][j];
  out.write((char*)&s[0],6*sizeof(double));
  if(fold<0)for(size_t k=1;k<s.size();k++){
   double q=dot(s[0].v,s[k].v);out.write((char*)&q,sizeof(q));
  }
 }
 if(!out||!info||!stats)throw runtime_error("Write failure");
 return true;
}
int main(int argc,char**argv){
 if(argc!=4)return 1;
 const string path=argv[1],model=argv[2],prefix=path+"/"+argv[3];
 ifstream in(path+"/segments.in");int n;
 if(!(in>>n)||n!=79)return 2;
 vector<Segment> arcs(n);for(auto& a:arcs)readSegment(in,a,model);
 if(!in)return 3;
 Field field(path+"/"+model+".field");
 const string input=path+(model=="glgm3"?"/rslc-":"/rsgc-");
 int done=0;
 #pragma omp parallel for schedule(dynamic)
 for(int i=0;i<3*n;i++){
  auto a=arcs[i/3];int fold=i%3-1;
  V p(a.aux[0].n()+a.aux[1].n());
  if(!seedFrom(input+to_string(a.id),a,p))throw runtime_error("Missing segmented fit");
  const string name=prefix+(fold<0?"":fold?"b":"a")+"-"+to_string(a.id);
  bool ok=refit(field,a,p,fold,name);
  #pragma omp critical
  {if(!ok)cerr<<"Rejected "<<a.id<<" fold "<<fold<<"\n";else done++;}
 }
 cerr<<done<<"/"<<3*n<<" fits accepted for "<<model<<"\n";
 return 0;
}
