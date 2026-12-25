#define JOINT_ORBIT
#include "multiday.cpp"
using V=vector<double>;
using D=vector<V>;
using Track=vector<PV>;
struct Burn{int step;double sigma;};
struct Extras{
 vector<pair<double,double>> mass;
 vector<Burn> burns;
 int n()const{return 8+3*burns.size();}
};
struct Link{int minute;double rate,change;};
struct PairArc:Arc{int offset=0;vector<Vec> sun;Extras aux[2];vector<Link> link;};
static Vec minus3(Vec x,const Vec& y){for(int i=0;i<3;i++)x[i]-=y[i];return x;}
static Vec cross(const Vec& a,const Vec& b){
 return {a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]};
}
// Columns after the nominal state are local partials. Force bases are
// frozen in the variational equations and refreshed on every RK stage.
static bool acceleration(const Field& field,const PairArc& a,int sat,int tick,const double *p,const Track& s,Track& k){
 if(!deriv(field,frame(a,tick),s,k))return false;
 const auto &m=a.aux[sat].mass;
 double mass=m.front().second;
 for(auto [t,v]:m)if(t<=7.5*tick)mass=v;
 const auto &x=s[0].x;
 Vec normal=cross(x,s[0].v),sun=a.sun[tick/40];
 const double d=norm(sun),h=norm(normal),r=norm(x);
 for(int i=0;i<3;i++){sun[i]/=d;normal[i]/=h;}
 const double z=dot(x,sun),light=(z>0&&r*r-z*z<1737.4*1737.4)?0.:1.;
 const double srp=4.56e-9*5./(mass*d*d);
 // Approximate lagged once-per-revolution cross-track thermal component.
 const double heat=.2*srp*(.8660254*z-.5*dot(x,cross(normal,sun)))/r;
 for(int j=0;j<3;j++){
  const double u=srp*light*sun[j],v=heat*normal[j];
  k[0].v[j]+=(1+.3*p[6])*u+(1+p[7])*v;
  k[7].v[j]+=.3*u;k[8].v[j]+=v;
 }
 return true;
}
static void axpy(Track& a,const Track& b,double f){
 for(size_t j=0;j<a.size();j++)for(int i=0;i<3;i++){
  a[j].x[i]+=f*b[j].x[i];a[j].v[i]+=f*b[j].v[i];
 }
}
// The original estimator uses zero serial correlation. The segmented
// experiment passes an explicit one-minute coefficient for each channel.
struct Sample{double t,err;int station;V jac;};
struct System{
 #ifdef ADAPTIVE_ORBIT
 vector<Sample> training[3];
 #endif
 int n;
 D N;V b;
 double loss=0,ss[3]={},hold=0,range=0;
 int count[3]={},nh=0,nr=0;
 System(int n):n(n),N(n,V(n)),b(n){}
 void observations(int type,vector<Sample>& rows,double sigma,double rho){
  sort(rows.begin(),rows.end(),[](auto& a,auto& b){return a.t<b.t;});
  #ifdef ADAPTIVE_ORBIT
  training[type]=rows;
  #endif
  const Sample* prev=nullptr;
  for(const auto& r:rows){
   double dt=prev?r.t-prev->t:0;
   double f=prev&&prev->station==r.station&&dt>=1&&dt<=90?pow(rho,dt/60.):0;
   if(!f)append(type,r.err,sigma,r.jac);
   else{
    V h=r.jac;
    for(int j=0;j<n;j++)h[j]-=f*prev->jac[j];
    append(type,r.err-f*prev->err,sigma*sqrt(1-f*f),h,false);
    ss[type]+=r.err*r.err;
   }
   prev=&r;
  }
 }
 void append(int type,double err,double sigma,const V& h,bool raw=true){
  if(type>=0){if(raw)ss[type]+=err*err;count[type]++;}
  const double z=abs(err)/sigma,w=(type<0||z<=5?1.:5/z)/(sigma*sigma);
  loss+=type<0||z<=5?z*z:5*(2*z-5);
  for(int i=0;i<n;i++)if(h[i]){
   const double g=w*h[i];b[i]+=g*err;
   for(int j=0;j<n;j++)N[i][j]+=g*h[j];
  }
 }
 bool inverse(D& C,double damp)const{
  D M=N;C=D(n,V(n));V scale(n);
  for(int i=0;i<n;i++)if(!((scale[i]=sqrt(N[i][i]))>0))return false;
  for(int i=0;i<n;i++){
   for(int j=0;j<n;j++)M[i][j]/=scale[i]*scale[j];
   M[i][i]+=damp;C[i][i]=1;
  }
  for(int i=0;i<n;i++){
   double p=M[i][i];if(!(p>1e-14))return false;
   for(int j=0;j<n;j++){M[i][j]/=p;C[i][j]/=p;}
   for(int k=0;k<n;k++)if(i!=k){
    double f=M[k][i];for(int j=0;j<n;j++){M[k][j]-=f*M[i][j];C[k][j]-=f*C[i][j];}
   }
  }
  for(int i=0;i<n;i++)for(int j=0;j<n;j++)C[i][j]/=scale[i]*scale[j];
  return true;
 }
};
static bool integrate(const Field& field,const PairArc& a,int sat,const V& params,System& sys,vector<Track>& samples,double rho){
 vector<Sample> rows;
 const Case &c=a.craft[sat];const Extras &e=a.aux[sat];
 int n=e.n(),off=sat?a.aux[0].n():0,mid=4*c.seed;
 const double *p=params.data()+off;
 Track base(n+1);base[0]=c.initial;
 for(int i=0;i<3;i++){
  base[0].x[i]+=p[i];base[0].v[i]+=.001*p[i+3];
  base[i+1].x[i]=1;base[i+4].v[i]=.001;
 }
 samples.resize(a.minutes+1);samples[c.seed]=base;
 const int pivot=lower_bound(c.obs.begin(),c.obs.end(),15*mid,[](auto &a,double t){return a.t<t;})-c.obs.begin();
 Track b(n+1),k(n+1),out(n+1),prev(n+1);
 V h(sys.n);
 auto impulse=[&](int step,Track& s,int sign){
  int u=8;
  for(auto burn:e.burns){
   if(step==burn.step)for(int i=0;i<3;i++){
    double v=sign*burn.sigma*.001;
    s[0].v[i]+=v*p[u+i];s[u+i+1].v[i]+=v;
   }
   u+=3;
  }
 };
 for(int sign:{-1,1}){
  int index=sign==1?pivot:pivot-1;
  Track s=base;
  for(int j=mid;j+sign>=0&&j+sign<=4*a.minutes;j+=sign){
   if(sign<0)impulse(j,s,-1);
   prev=b=out=s;
   for(int l=0;l<4;l++){
    if(!acceleration(field,a,sat,2*j+sign*((l+1)/2),p,b,k))return false;
    axpy(out,k,sign*(l==0||l==3?2.5:5.));
    if(l<3){b=s;axpy(b,k,sign*(l<2?7.5:15.));}
   }
   s=out;
   while(index>=0&&index<int(c.obs.size())&&sign*(c.obs[index].t-(j+sign)*15)<=0){
    const auto& r=c.obs[index];
    auto at=[&](int i){return sign>0?interp(prev[i],s[i],r.t/15-j):interp(s[i],prev[i],r.t/15-j+1);};
    PV q=at(0);Vec d=minus3(r.x,q.x),v=minus3(q.v,r.v);
    double range=norm(d),rate=dot(d,v)/range;
    for(int i=0;i<n;i++){
     PV y=at(i+1);
     h[off+i]=1000*(dot(d,y.v)-dot(v,y.x)+rate*dot(d,y.x)/range)/range;
    }
    if(rho)rows.push_back({r.t,r.y-1000*rate,r.station,h});
    else sys.append(sat,r.y-1000*rate,.05,h);
    index+=sign;
   }
   if(sign>0)impulse(j+1,s,1);
   if((j+sign)%4==0)samples[(j+sign)/4]=s;
  }
 }
 if(rho)sys.observations(sat,rows,.05,rho);
 for(int i=6;i<n;i++){
  V prior(sys.n);prior[off+i]=1;
  sys.append(-1,-p[i],1,prior);
 }
 #ifdef ADAPTIVE_ORBIT
 return sys.count[sat]>=12;
 #elif defined(SEGMENTED_ORBIT)
 return sys.count[sat]>=40;
#else
 return sys.count[sat]>=60;
#endif
}
struct Evaluation{
 System fit;
 vector<Track> s[2];
 Evaluation(int n):fit(n){}
 bool compute(const Field& field,const PairArc& a,const V& p,double linkSigma,double groundRho,double linkRho){
  vector<Sample> rows;
  for(int i=0;i<2;i++)if(!integrate(field,a,i,p,fit,s[i],groundRho))return false;
  V h(p.size());
  for(const auto& l:a.link){
   const int j=l.minute;
   auto diff=[&](int t){return minus3(s[1][t][0].x,s[0][t][0].x);};
   Vec d=diff(j),v=minus3(s[1][j][0].v,s[0][j][0].v);
   double range=norm(d);if(!(range>1))return false;
   const double rate=dot(d,v)/range,err=l.rate-1000*rate;
   if((a.offset+j)%60>=45){
    fit.hold+=err*err;fit.nh++;
    if((a.offset+j)%60>45&&j>0&&l.change<1e19){
     double z=l.change-1000*(range-norm(diff(j-1)));fit.range+=z*z;fit.nr++;
    }
    continue;
   }
   int k=0;
   for(int i=0;i<2;i++)for(size_t u=1;u<s[i][j].size();u++){
    const auto &y=s[i][j][u];
    h[k++]=(i?1000:-1000)*(dot(d,y.v)+dot(v,y.x)-rate*dot(d,y.x)/range)/range;
   }
   if(linkRho)rows.push_back({60.*j,err,0,h});
   else fit.append(2,err,linkSigma,h);
  }
  if(linkRho)fit.observations(2,rows,linkSigma,linkRho);
  return fit.count[2]>=60&&isfinite(fit.loss);
 }
};
static void joint(const Field& field,const PairArc& a,const string& prefix,double groundRho=0,double linkRho=0){
 int n=a.aux[0].n()+a.aux[1].n(),calls=0;
 V p(n);
 D C;
 for(double sigma:{.25,.02}){
  double lambda=1e-10,best=1e100;
  V center=p;System normal(n);
  for(int i=0;i<(sigma>.1?5:10);i++){
   Evaluation trial(n);calls++;
   if(trial.compute(field,a,p,sigma,groundRho,linkRho)&&trial.fit.loss<best){
    double diff=best-trial.fit.loss;
    center=p;normal=trial.fit;best=normal.loss;lambda=max(1e-13,lambda*.1);
    if(diff<best*1e-6)break;
   }else{
    if(best==1e100)return;
    lambda*=100;
   }
   if(!normal.inverse(C,lambda))break;
   V step(n);
   for(int j=0;j<n;j++)for(int k=0;k<n;k++)step[j]+=C[j][k]*normal.b[k];
   double factor=1;
   for(int off:{0,a.aux[0].n()}){
    for(int k=0;k<6;k++)factor=max(factor,abs(step[k+off])/30);
    factor=max(factor,abs(step[off+6])/3);
    factor=max(factor,abs(step[off+7])/5);
   }
   p=center;
   for(int j=0;j<n;j++)p[j]+=step[j]/factor;
   for(int off:{0,a.aux[0].n()}){
    p[off+6]=clamp(p[off+6],-2.5,2.5);p[off+7]=clamp(p[off+7],-4.,4.);
   }
  }
  p=center;
 }
 Evaluation final(n);
 if(!final.compute(field,a,p,.02,groundRho,linkRho)||!final.fit.inverse(C,0))return;
 auto &fit=final.fit;
 for(int i=0;i<3;i++)if(sqrt(fit.ss[i]/fit.count[i])>30)return;
 const string name=prefix+to_string(a.id);
 ofstream out(name+".bin",ios::binary),info(name+".txt");
 info<<setprecision(17)<<n<<" "<<calls<<" "<<fit.loss<<" ";
 for(int i=0;i<3;i++)info<<fit.count[i]<<" "<<sqrt(fit.ss[i]/fit.count[i])<<" ";
 info<<fit.nh<<" "<<sqrt(fit.hold/max(1,fit.nh))<<" "<<fit.nr<<" "<<sqrt(fit.range/max(1,fit.nr))<<"\n";
 for(double x:p)info<<x<<" ";
 info<<"\n";
 const double scale=max(1.,fit.loss/(fit.count[0]+fit.count[1]+fit.count[2]-12));
 for(const auto& row:C)for(double x:row)info<<scale*x<<" ";
 for(int j=0;j<=a.minutes;j++)for(int sat=0;sat<2;sat++){
  const Track &s=final.s[sat][j];
  out.write((char*)&s[0],6*sizeof(double));
  for(size_t k=1;k<s.size();k++){
   double q=dot(s[0].v,s[k].v);
   out.write((char*)&q,sizeof(q));
  }
 }
 if(!out||!info)throw runtime_error("Output failure");
}
#ifndef SEGMENTED_ORBIT
int main(int argc,char**argv){
 if(argc!=4)return 1;
 string path=argv[1],model=argv[2],prefix=path+"/"+argv[3]+"-";
 double start=omp_get_wtime();
 ifstream in(path+"/multi.in"),extra(path+"/joint.in");
 int n;if(!(in>>n)||n!=66)return 2;
 vector<PairArc> arcs(n);
 for(auto &a:arcs){
  int id;in>>a.id>>a.start>>a.minutes;extra>>id;if(id!=a.id)return 3;
  a.env.resize(a.minutes/5+1);a.sun.resize(a.env.size());
  for(auto& s:a.sun)for(double &x:s)extra>>x;
  for(auto &f:a.env){
   for(int j=0;j<3;j++)for(int i=0;i<3;i++)in>>f.rot[i][j];
   for(auto &row:f.tide)for(auto &x:row)in>>x;
  }
  for(int sat=0;sat<2;sat++){
   auto& c=a.craft[sat];auto& e=a.aux[sat];
   auto state=[](istream& r,PV& s){for(double &v:s.x)r>>v;for(double &v:s.v)r>>v;};
   in>>c.seed;state(in,c.initial);
   int m,b;in>>m;if(!in||m<0||m>50000)return 4;
   c.obs.resize(m);
   for(auto &o:c.obs){in>>o.t>>o.y;for(double &x:o.x)in>>x;for(double &v:o.v)in>>v;}
   extra>>m>>b;if(!extra||m<1||b<0||b>20)return 5;
   e.mass.resize(m);e.burns.resize(b);
   for(auto& [t,x]:e.mass)extra>>t>>x;
   for(auto& burn:e.burns)extra>>burn.step>>burn.sigma;
   for(string key:{"glgm3","grgm1200a"}){
    int t;extra>>t;
    if(t>=0){PV s;state(extra,s);if(key==model){c.seed=t;c.initial=s;}}
   }
  }
  int m;extra>>m;if(!extra||m<0||m>a.minutes)return 6;
  a.link.resize(m);
  for(auto &l:a.link){extra>>l.minute>>l.rate>>l.change;if(!extra||l.minute<0||l.minute>=a.minutes)return 7;}
 }
 if(!in||!extra)return 8;
 Field field(path+"/"+model+".field");
 int done=0;
 #pragma omp parallel for schedule(dynamic)
 for(int i=0;i<n;i++){
  joint(field,arcs[i],prefix);
  #pragma omp critical
  {if(++done%15==0)cerr<<done<<" arcs in "<<omp_get_wtime()-start<<" s\n";}
 }
 cerr<<"Done "<<model<<" in "<<omp_get_wtime()-start<<" s\n";
}
#endif
