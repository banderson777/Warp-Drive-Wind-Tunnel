#define SEGMENTED_ORBIT
#include "joint-orbit.cpp"
struct Seed{int minute;PV state;};
struct Segment:PairArc{vector<Seed> seeds[2];};
static bool initialize(const Field &field,Segment &a,int sat,int &rejected){
 auto &c=a.craft[sat];
 if(c.obs.size()<60||a.seeds[sat].empty())return false;
 Solution best{};
 for(auto &seed:a.seeds[sat]){
  c.seed=seed.minute;c.initial=seed.state;
  if(a.seeds[sat].size()==1&&a.minutes>=2880)return true;
  Solution trial{};
  solve(field,a,sat,"",&trial);
  if(trial.fit.n&&trial.fit.rms()<best.fit.rms())best=move(trial);
 }
 if(!best.fit.n)return false;
 // Recover the state epoch from the propagated rows, then refit from the
 // center. A gross Doppler blunder must not veto an entire short segment.
 c.seed=a.minutes/2;
 for(int k=0;k<3;k++){
  c.initial.x[k]=best.rows[c.seed][k];c.initial.v[k]=best.rows[c.seed][k+3];
 }
 vector<Observation> clean;
 for(const auto& r:c.obs){
  const double u=r.t/60;
  int i=clamp(int(u)-3,0,a.minutes-7);
  PV q={};
  for(int j=0;j<8;j++){
   double w=1;
   for(int k=0;k<8;k++)if(k!=j)w*=(u-i-k)/(j-k);
   for(int l=0;l<3;l++){
    q.x[l]+=w*best.rows[i+j][l];q.v[l]+=w*best.rows[i+j][l+3];
   }
  }
  Vec d=minus3(r.x,q.x),v=minus3(q.v,r.v);
  if(abs(r.y-1000*dot(d,v)/norm(d))<=10)clean.push_back(r);
 }
 if(clean.size()<60||clean.size()<.9*c.obs.size())return false;
 rejected=c.obs.size()-clean.size();c.obs.swap(clean);
 return true;
}
static void readSegment(istream& in,Segment &a,const string& model){
 in>>a.id>>a.start>>a.minutes>>a.offset;
 if(!in||a.minutes<60||a.minutes>4320||a.minutes%5)throw runtime_error("Bad segment");
 a.env.resize(a.minutes/5+1);a.sun.resize(a.env.size());
 for(size_t j=0;j<a.env.size();j++){
  auto& f=a.env[j];
  for(int k=0;k<3;k++)for(int i=0;i<3;i++)in>>f.rot[i][k];
  for(auto &row:f.tide)for(double &v:row)in>>v;
  for(double &x:a.sun[j])in>>x;
 }
 auto count=[&](){int m;in>>m;if(!in||m<0||m>50000)throw runtime_error("Bad input");return m;};
 for(int sat=0;sat<2;sat++){
  auto &c=a.craft[sat];auto &e=a.aux[sat];
  c.obs.resize(count());
  for(auto& r:c.obs){
   in>>r.t>>r.y;for(double& x:r.x)in>>x;for(double& x:r.v)in>>x;in>>r.station;
  }
  e.mass.resize(count());for(auto& [t,x]:e.mass)in>>t>>x;
  if(e.mass.empty())throw runtime_error("Missing mass");
  e.burns.resize(count());for(auto& b:e.burns)in>>b.step>>b.sigma;
  for(string name:{"glgm3","grgm1200a"}){
   int n=count();
   for(int k=0;k<n;k++){
    Seed s;in>>s.minute;for(double& x:s.state.x)in>>x;for(double& x:s.state.v)in>>x;
    if(name==model&&s.minute>=0&&s.minute<=a.minutes)a.seeds[sat].push_back(s);
   }
  }
 }
 a.link.resize(count());
 for(auto& l:a.link){
  in>>l.minute>>l.rate>>l.change;
  if(!in||l.minute<0||l.minute>=a.minutes)throw runtime_error("Invalid link sample");
 }
}
// Initialize a failed short segment from the preceding fitted endpoint.
// The endpoint supplies a starting guess only. There is no continuity prior.
static bool restart(const Field &field,const Segment &prev,Segment &a,const string &prefix){
 int gap=a.start-prev.start-60*prev.minutes;
 if(gap<0||gap>600||gap%15)return false;
 ifstream f(prefix+"w-"+to_string(prev.id)+".bin",ios::binary);
 if(!f)return false;
 int n=prev.aux[0].n()+prev.aux[1].n()+12;
 for(int k=0;k<2;k++){
  State q={};
  f.seekg(sizeof(double)*(prev.minutes*n+(k?6+prev.aux[0].n():0)));
  if(!f.read((char*)&q[0],6*sizeof(double)))return false;
  // Over the guard, freeze the frame close to the new boundary.
  for(int j=0;j<gap/15;j++)if(!step(field,a,0,1,q))return false;
  a.craft[k].seed=0;a.craft[k].initial=q[0];
 }
 return true;
}
// Use only training data to check the propagated start and remove gross
// ground blunders. The inter-satellite check is independent of S-band.
static bool screenRestart(const Field& field,Segment& a,int *rejected){
 V p(a.aux[0].n()+a.aux[1].n());
 Evaluation e(p.size());
 if(!e.compute(field,a,p,.02,0,0)||sqrt(e.fit.ss[2]/e.fit.count[2])>.05)return false;
 for(int k=0;k<2;k++){
  auto& c=a.craft[k];
  vector<Observation> keep;
  for(const auto& r:c.obs){
   const double u=r.t/60;
   int i=clamp(int(u)-3,0,a.minutes-7);
   PV q={};
   for(int j=0;j<8;j++){
    double w=1;
    for(int l=0;l<8;l++)if(l!=j)w*=(u-i-l)/(j-l);
    const auto& v=e.s[k][i+j][0];
    for(int l=0;l<3;l++){q.x[l]+=w*v.x[l];q.v[l]+=w*v.v[l];}
   }
   Vec d=minus3(r.x,q.x),v=minus3(q.v,r.v);
   if(abs(r.y-1000*dot(d,v)/norm(d))<=10)keep.push_back(r);
  }
  if(keep.size()<40||3*keep.size()<2*c.obs.size())return false;
  rejected[k]=c.obs.size()-keep.size();c.obs.swap(keep);
 }
 return true;
}
#ifndef ADAPTIVE_ORBIT
int main(int argc,char**argv){
 if(argc!=4)return 1;
 const string path=argv[1],model=argv[2],prefix=path+"/"+argv[3];
 ifstream in(path+"/segments.in");
 int n;if(!(in>>n)||n!=79)return 2;
 vector<Segment> arcs(n);
 for(auto &a:arcs)readSegment(in,a,model);
 if(!in)return 3;
 const double start=omp_get_wtime();
 Field field(path+"/"+model+".field");
 vector<int> retry(n);
 for(int pass=0;pass<2;pass++){
  #pragma omp parallel for schedule(dynamic)
  for(int i=0;i<n;i++){
   if(retry[i]!=pass)continue;
   auto a=arcs[i];int rejected[2]={};
   if(!pass){
    if(!initialize(field,a,0,rejected[0])||!initialize(field,a,1,rejected[1])){
     retry[i]=1;continue;
    }
   }else if(!i||retry[i-1]||!restart(field,arcs[i-1],a,prefix))continue;
   if(pass&&!screenRestart(field,a,rejected))continue;
   ofstream log(prefix+"-edit-"+to_string(i)+".txt");log<<rejected[0]<<" "<<rejected[1]<<" "<<pass<<"\n";
   joint(field,a,prefix+"w-");
   joint(field,a,prefix+"c-",.8,.95);
  }
 }
 cerr<<model<<" done in "<<omp_get_wtime()-start<<" seconds\n";
 return 0;
}
#endif
