#include "multiday-field.hpp"
#include <iomanip>
#include <omp.h>
using Six=array<double,6>;
using Matrix=array<Six,6>;
struct Frame{Mat rot,tide;};
struct Observation{double t,y; Vec x,v;int station=0;};
struct PV{Vec x,v;};
using State=array<PV,7>;
struct Case{int seed;PV initial;vector<Observation> obs;};
struct Arc{int id,start,minutes;vector<Frame> env;Case craft[2];};

static Frame frame(const Arc& arc,int tick){
 int j=min(tick/40,int(arc.env.size())-2);
 double f=(tick-40*j)/40.;
 Frame h;
 for(int i=0;i<3;i++)for(int k=0;k<3;k++){
  h.rot[i][k]=(1-f)*arc.env[j].rot[i][k]+f*arc.env[j+1].rot[i][k];
  h.tide[i][k]=(1-f)*arc.env[j].tide[i][k]+f*arc.env[j+1].tide[i][k];
 }
 return h;
}
template<class T> static bool deriv(const Field &field,const Frame &fr,const T &s,T &out){
 const auto &x=s[0].x;
 Vec a;Mat J,B;
 if(!field.at(mv(fr.rot,x),a,J))return false;
 double r=norm(x),u=field.gm/(r*r*r);
 Vec tide=mv(fr.tide,x),g=mt(fr.rot,a);
 out[0].x=s[0].v;
 for(int i=0;i<3;i++){
  out[0].v[i]=g[i]+tide[i]-u*x[i];
  for(int j=0;j<3;j++){
   double b=fr.tide[i][j]+u*(3*x[i]*x[j]/(r*r)-(i==j));
   for(int k=0;k<3;k++)for(int l=0;l<3;l++)b+=fr.rot[k][i]*J[k][l]*fr.rot[l][j];
   B[i][j]=b;
  }
 }
 for(size_t j=1;j<s.size();j++)out[j]={s[j].v,mv(B,s[j].x)};
 return true;
}
static State add(State s,const State &k,double f){
 for(int j=0;j<7;j++)for(int l=0;l<3;l++){
  s[j].x[l]+=f*k[j].x[l];s[j].v[l]+=f*k[j].v[l];
 }
 return s;
}
static bool step(const Field& field,const Arc& arc,int tick,int sign,State &s){
 double h=sign*15;
 State a,b,c,d;
 const Frame mid=frame(arc,tick+sign);
 if(!deriv(field,frame(arc,tick),s,a)||!deriv(field,mid,add(s,a,h/2),b)||
    !deriv(field,mid,add(s,b,h/2),c)||!deriv(field,frame(arc,tick+2*sign),add(s,c,h),d))return false;
 s=add(add(add(add(s,a,h/6),b,h/3),c,h/3),d,h/6);
 return true;
}
static PV interp(const PV &a,const PV &b,double t){
 PV v;
 for(int k=0;k<3;k++){
  double u=(b.x[k]-a.x[k])/15,p=3*u-2*a.v[k]-b.v[k],q=a.v[k]+b.v[k]-2*u;
  v.x[k]=a.x[k]+15*t*(a.v[k]+t*(p+t*q));v.v[k]=a.v[k]+t*(2*p+3*t*q);
 }
 return v;
}
static bool robust=true;
struct Fit{
 int n=0;double ss=0,raw=0,weighted=0;
 Matrix N={};Six b={};
 double rms()const{return n?sqrt(ss/n):1e10;}
 void append(const Observation& r,const State& a,const State& b0,double f){
  const auto s=interp(a[0],b0[0],f);
  Vec d,v;
  for(int j=0;j<3;j++){d[j]=r.x[j]-s.x[j];v[j]=s.v[j]-r.v[j];}
  double range=norm(d),z=dot(v,d)/range,err=r.y-z*1000;
  Six h;
  for(int j=0;j<6;j++){
   const auto y=interp(a[j+1],b0[j+1],f);
   h[j]=1000*(dot(d,y.v)-dot(v,y.x)+z*dot(d,y.x)/range)/range;
  }
  const double delta=.25,w=robust&&abs(err)>delta?delta/abs(err):1.;
  n++;raw+=err*err;weighted+=w*err*err;
  ss+=w==1?err*err:delta*(2*abs(err)-delta);
  for(int i=0;i<6;i++){b[i]+=w*h[i]*err;for(int j=0;j<6;j++)N[i][j]+=w*h[i]*h[j];}
 }
 bool inverse(Matrix &C,double damp=0)const{
  Six scale;
  for(int i=0;i<6;i++)if(!((scale[i]=sqrt(N[i][i]))>0))return false;
  Matrix M;
  for(int i=0;i<6;i++)for(int j=0;j<6;j++){
   M[i][j]=N[i][j]/(scale[i]*scale[j])+(i==j?damp:0);
   C[i][j]=i==j;
  }
  for(int i=0;i<6;i++){
   double a=M[i][i];if(!(a>1e-13))return false;
   for(int j=0;j<6;j++){M[i][j]/=a;C[i][j]/=a;}
   for(int k=0;k<6;k++)if(i!=k){
    double x=M[k][i];for(int j=0;j<6;j++){M[k][j]-=x*M[i][j];C[k][j]-=x*C[i][j];}
   }
  }
  for(int i=0;i<6;i++)for(int j=0;j<6;j++)C[i][j]/=scale[i]*scale[j];
  return true;
 }
};
// Rows contain position, velocity and the six derivatives of kinetic energy per mass.
using Row=array<double,12>;
struct Solution{PV state;Fit fit;vector<Row> rows;};
static bool propagate(const Field &field,const Arc &arc,const Case &c,int span,Solution &sol){
 State base={};base[0]=sol.state;
 for(int j=0;j<3;j++){base[j+1].x[j]=1;base[j+4].v[j]=.001;}
 auto save=[&](int i,const State &s){
  if(sol.rows.empty())return;
  auto &r=sol.rows[i];
  for(int k=0;k<3;k++){r[k]=s[0].x[k];r[k+3]=s[0].v[k];}
  for(int k=0;k<6;k++)r[k+6]=dot(s[0].v,s[k+1].v);
 };
 save(c.seed,base);
 const int mid=4*c.seed;
 const int pivot=lower_bound(c.obs.begin(),c.obs.end(),15*mid,[](auto &a,double t){return a.t<t;})-c.obs.begin();
 for(int sign:{-1,1}){
  int k=sign==1?pivot:pivot-1;
  State s=base;
  for(int j=mid;j>=0&&j<=4*arc.minutes&&abs(j-mid)<span*4;j+=sign){
   if(j+sign<0||j+sign>4*arc.minutes)break;
   const State prev=s;
   if(!step(field,arc,j*2,sign,s))return false;
   if((j+sign)%4==0)save((j+sign)/4,s);
   while(k>=0&&k<int(c.obs.size())&&sign*(c.obs[k].t-(j+sign)*15)<=0){
    const auto &r=c.obs[k];
    int left=min(j,j+sign);double f=r.t/15-left;
    sol.fit.append(r,sign>0?prev:s,sign>0?s:prev,f);k+=sign;
   }
  }
 }
 return sol.fit.n>=40;
}
static void solve(const Field &field,const Arc &arc,int id,const string &prefix,Solution *capture=nullptr){
 const auto &c=arc.craft[id];
 PV state=c.initial;
 if(c.obs.size()<60||norm(state.x)<1700)return;
 int calls=0;
 for(int span:robust?vector<int>{360,840,1500,arc.minutes}:vector<int>{480,1140,arc.minutes}){
  Solution best{};
  double lambda=1e-10;
  for(int iter=0;iter<(robust?(span==arc.minutes?12:6):(span==arc.minutes?9:4));iter++){
   Solution trial{};trial.state=state;calls++;
   bool good=propagate(field,arc,c,span,trial);
   if(good&&trial.fit.rms()<best.fit.rms()){
    double diff=best.fit.rms()-trial.fit.rms();
    best=trial;lambda=max(1e-13,lambda*.15);
    if(diff<1e-6)break;
   }else{
    if(!best.fit.n)break;
    lambda*=100;
   }
   Matrix C;
   if(!best.fit.inverse(C,lambda))break;
   Six delta={};
   for(int i=0;i<6;i++)for(int j=0;j<6;j++)delta[i]+=C[i][j]*best.fit.b[j];
   double length=0;for(double x:delta)length+=x*x;
   double scale=min(1.,35./sqrt(length));
   state=best.state;
   for(int j=0;j<3;j++){
    state.x[j]+=scale*delta[j];
    state.v[j]+=.001*scale*delta[j+3];
   }
  }
  if(!best.fit.n){if(span==arc.minutes)return;continue;}
  state=best.state;
 }
 Solution result{};result.state=state;result.rows.resize(arc.minutes+1);
 Matrix covariance;
 if(!propagate(field,arc,c,arc.minutes,result)||result.fit.n!=int(c.obs.size())||
    !result.fit.inverse(covariance))return;
 if(capture){*capture=move(result);return;}
 if(!(sqrt(result.fit.raw/result.fit.n)<=30))return;
 string name=prefix+to_string(arc.id)+char('a'+id);
 ofstream out(name+".bin",ios::binary);
 out.write((char*)result.rows.data(),sizeof(Row)*result.rows.size());
 ofstream info(name+".txt");
 info<<setprecision(17)<<result.fit.n<<" "<<result.fit.rms()<<" "<<calls<<" "<<c.seed<<" "<<sqrt(result.fit.raw/result.fit.n)<<"\n";
 for(const auto &row:covariance)for(double x:row)info<<x*result.fit.weighted/(result.fit.n-6)<<" ";
 if(!out||!info)throw runtime_error("Cannot write trajectory");
}
#ifndef JOINT_ORBIT
int main(int argc,char**argv){
 if(argc<4)return 1;
 const string path=argv[1],model=argv[2],prefix=path+"/"+argv[3]+"-";
 robust=string(argv[3])!="l1";
 const auto start=omp_get_wtime();
 Field field(path+"/"+model+".field");
 cerr<<"Built "<<model<<" grid in "<<omp_get_wtime()-start<<" seconds\n";
 ifstream in(path+"/multi.in");
 int n;if(!(in>>n)||n!=66)return 2;
 vector<Arc> arcs(n);
 for(auto &arc:arcs){
  in>>arc.id>>arc.start>>arc.minutes;arc.env.resize(arc.minutes/5+1);
  for(auto &f:arc.env){
   for(int j=0;j<3;j++)for(int i=0;i<3;i++)in>>f.rot[i][j];
   for(auto &row:f.tide)for(auto &x:row)in>>x;
  }
  // Rotation columns and tide tensors are interleaved in each time sample.
  for(auto &c:arc.craft){
   in>>c.seed;for(double &x:c.initial.x)in>>x;for(double &v:c.initial.v)in>>v;
   int m;in>>m;if(!in||m<0||m>50000)return 3;
   c.obs.resize(m);
   for(auto &o:c.obs){in>>o.t>>o.y;for(double &x:o.x)in>>x;for(double &v:o.v)in>>v;}
  }
 }
 if(!in)return 4;
 int total=argc>4?min(n,stoi(argv[4])):n;
 int done=0;
 #pragma omp parallel for schedule(dynamic)
 for(int j=0;j<2*total;j++){
  solve(field,arcs[j/2],j%2,prefix);
  #pragma omp critical
  {if(++done%20==0)cerr<<done<<" fits attempted in "<<omp_get_wtime()-start<<" seconds\n";}
 }
 cerr<<"Finished "<<total<<" arcs in "<<omp_get_wtime()-start<<" seconds\n";
}
#endif
