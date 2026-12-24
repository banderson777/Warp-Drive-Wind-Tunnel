'use strict';
const AFSReference=(()=>{
 const node=typeof module==='object';
 const L=node?require('./lunar'):Lunar;
 const data=()=>node?require('./afs-grail-data'):GrailData;
 const epoch=Date.UTC(2012,3,1),tdb=66.18566; // TAI-UTC 34 s, TT-TAI 32.184 s, periodic TDB-TT near +1.66 ms
 const start=p=>(p.utc-epoch)/1000+tdb;
 const check=(yes,msg)=>{if(!yes)throw Error(msg);};
 const model=p=>p.fieldModel&&p.fieldModel!=='legacy'&&p.harmonics?data().models[p.fieldModel]:null;
 function validate(p){
  if(p.fieldModel!==undefined)check(['legacy','grgm900c','grgm1200a'].includes(p.fieldModel),'Unknown gravity solution.');
  if(p.orbitSource!==undefined)check(['synthetic','grail','spice-fleet','spice-lro','spice-grailA','spice-grailB','spice-all'].includes(p.orbitSource),'Unknown orbit source.');
  if(p.orbitSource==='grail'){
   check(p.count>=2,'Use at least two IDs for GRAIL A and B.');
   check(start(p)>=66&&start(p)+p.hours*3600<=86286,'GRAIL replay requires 1 April 2012 UTC between 00:00 and 23:56. Shorten the run or reset the replay.');
  }
  if(p.spiceCache!==undefined)check(['week','naif'].includes(p.spiceCache),'Unknown retrieval provenance.');
  if(p.orbitSource==='spice-fleet')(node?require('./afs-fleet'):AFSFleet).validate(p);
  else if(p.orbitSource?.startsWith('spice-')){
   const lro=p.orbitSource==='spice-lro',end=p.utc+3600000*p.hours;
   check(p.utc>=(lro?Date.UTC(2010,0,2):Date.UTC(2012,2,2))&&end<=(lro?Date.UTC(2026,8,14):Date.UTC(2012,11,17)),
    lro?'LRO requires 2 Jan 2010 to 14 Sep 2026 UTC. Check both start and end.':'GRAIL and joint comparisons require 2 Mar to 17 Dec 2012 UTC. Check both start and end.');
   if(p.spiceCache==='week')check(p.utc>=epoch&&end<=epoch+604800000,'Outside the bundled SPICE week.');
   check(p.prn===1,'Track ID 1 for SPICE missions.');
  }
  if(p.samples!=null){
   check(Array.isArray(p.samples)&&p.samples.length>0&&p.samples.length<=600,'Select 1–600 reference rows.');
   for(const [i,r] of p.samples.entries()){
    check(Array.isArray(r)&&r.length===3&&r.every(Number.isFinite)&&Number.isSafeInteger(r[0])&&
     (!i||p.samples[i-1][0]<r[0])&&Math.abs(r[1])<1e12&&r[2]>=0&&r[2]<1e10,'Expected ordered UTC times, signed time errors and nonnegative 3D errors.');
   }
   check(p.samples.at(-1)[0]>=p.utc&&p.samples[0][0]<=p.utc+3600000*p.hours,'No overlap with the imported UTC observations.');
  }
 }
 function parse(text,epochMs){
  const lines=text.trim().split(/\r?\n/);
  const header=lines.shift().trim();
  const num=x=>/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(x);
  if(header==='elapsed_s,east_m,north_m,up_m,time_error_ns'){
   check(Number.isSafeInteger(epochMs),'Choose a UTC start before importing the bench log.');
   const samples=lines.map((line,i)=>{
    const fields=line.split(',').map(x=>x.trim());
    check(fields.length===5&&fields.every(num),'Invalid ENU row on line '+(i+2)+'.');
    const [s,e,n,u,t]=fields.map(Number);
    check(s>=0&&s<=1440*3600,'Use elapsed times within 60 days.');
    return [epochMs+Math.round(s*1000),t,Math.hypot(e,n,u)];
   });
   validate({samples,utc:epochMs,hours:1440});
   return samples;
  }
  check(header==='utc,time_error_ns,position_m','Use the UTC template or an SDR bench receiver CSV.');
  const samples=lines.map((line,i)=>{
   const [date,a,b,...rest]=line.split(',').map(x=>x.trim());
   const t=Date.parse(date);
   check(!rest.length&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?Z$/.test(date)&&Number.isFinite(t)&&
    date.slice(0,19)===new Date(t).toISOString().slice(0,19)&&num(a)&&num(b),'Invalid UTC or number on line '+(i+2)+'.');
   return [t,+a,+b];
  });
  validate({samples,utc:samples[0]?.[0],hours:0});
  return samples;
 }
 // Real 4π-normalized solid harmonics on unit Cartesian coordinates.
 // U_nm = P_nm(sin(lat))/cos(lat)^m. Use powers of x+iy for the longitude factor.
 // Differentiating the polynomial before projecting to the sphere avoids polar divisions.
 function kernel(g,N){
  const size=(N+1)*(N+2)/2;
  const [A,B,P,D]=Array.from({length:4},()=>new Float64Array(size));
  P[0]=1;
  for(let n=1;n<=N;n++){
   const l=n*(n+1)/2;
   P[l+n]=P[l-1]*(n===1?Math.sqrt(3):Math.sqrt((2*n+1)/(2*n)));
   for(let m=0;m<n;m++){
    A[l+m]=Math.sqrt((4*n*n-1)/(n*n-m*m));
    B[l+m]=Math.sqrt((2*n+1)*((n-1)**2-m*m)/((2*n-3)*(n*n-m*m)));
   }
  }
  const [X,Y]=[new Float64Array(N+1),new Float64Array(N+1)];X[0]=1;
  const K=g.coeff;
  return (pos,F,out)=>{
   const x0=pos[0],y0=pos[1],z0=pos[2],r=Math.sqrt(x0*x0+y0*y0+z0*z0);
   const {c,s}=F,x=(x0*c+y0*s)/r,y=(y0*c-x0*s)/r,z=z0/r,rho=L.R/r;
   let v=0,dx=0,dy=0,dz=0,radial=0,q=1;
   for(let n=1;n<=N;n++){
    X[n]=x*X[n-1]-y*Y[n-1];Y[n]=x*Y[n-1]+y*X[n-1];q*=rho;
    const l=n*(n+1)/2;
    let h=0,a=0,b=0,d=0;
    for(let m=0;m<=n;m++){
     const i=l+m,j=i-n,k=j-n+1;
     if(m<n){
      P[i]=A[i]*z*P[j]-(m+1<n?B[i]*P[k]:0);
      D[i]=A[i]*(P[j]+z*D[j])-(m+1<n?B[i]*D[k]:0);
     }
     if(n===1)continue;
     const C=K[2*i-6],S=K[2*i-5],u=C*X[m]+S*Y[m];
     h+=u*P[i];d+=u*D[i];
     if(m){
      a+=m*P[i]*(C*X[m-1]+S*Y[m-1]);
      b+=m*P[i]*(S*X[m-1]-C*Y[m-1]);
     }
    }
    v+=q*h;radial+=q*(n+1)*h;dx+=q*a;dy+=q*b;dz+=q*d;
   }
   const w=x*dx+y*dy+z*dz+radial,scale=g.gm/(r*r);
   dx-=x*w;dy-=y*w;dz-=z*w;
   out[3]+=scale*(c*dx-s*dy);out[4]+=scale*(s*dx+c*dy);out[5]+=scale*dz;
   return -1e6*g.gm*v/r;
  };
 }
 function gravity(p){
  const g=model(p);
  if(!g)return null;
  return {mu:g.gm,synthetic:kernel(g,12),replay:kernel(g,g.degree),degree:g.degree};
 }
 // Eight-node Lagrange interpolation of DE421 lunar body-axis components.
 // The GNV1B velocity is the inertial velocity resolved along lunar axes.
 function track(j,t,F,coarse=false){
  const a=data().tracks[j].gnv,step=coarse?2:1,n=coarse?4:8,u=(t-6)/(60*step);
  check(t>=6&&t<=(coarse?86286:86346),'Outside the GNV1B orbit span.');
  const first=Math.max(0,Math.min(Math.floor(u)-n/2+1,Math.floor(1439/step)+1-n));
  const y=[0,0,0,0,0,0,0,0];
  for(let i=0;i<n;i++){
   let w=1;
   for(let k=0;k<n;k++)if(k!==i)w*=(u-first-k)/(i-k);
   for(let k=0;k<6;k++)y[k]+=w*a[6*step*(first+i)+k]*(k<3?1e-6:1e-9);
  }
  for(const i of [0,3]){
   const x=y[i],b=y[i+1];y[i]=F.c*x-F.s*b;y[i+1]=F.s*x+F.c*b;
  }
  return y;
 }
 // CLK1B is tagged in LGRS+bias, so interpolate using each sample's corrected TDB.
 function eps(j,t){
  const a=data().tracks[j].clk,i=Math.floor((t-65)/10);
  let k=Math.min(a.length-2,Math.max(0,i));
  const at=k=>10*k+65+a[k]*1e-12;
  if(at(k)>t&&k>0)k--;
  check(at(k)<=t&&t<=at(k+1),'Outside the CLK1B clock span.');
  return (a[k]+(a[k+1]-a[k])*(t-at(k))/(at(k+1)-at(k)))*.001;
 }
 const delta=t=>eps(1,t)-eps(0,t);
 function replay(p,env,derivative,states){
  const t0=start(p),base=delta(t0);
  let last=0;
  const sums=[[0,0],[0,0]];
  function sample(t){
   const F=env(t),rates=[];
   for(let j=0;j<2;j++){
    const y=track(j,t0+t,F),k=[];
    derivative(y,F,k,true);
    rates.push(k[6],k[7]);states[j]=y;
   }
   return rates;
  }
  let prev=sample(0);
  return (t,F)=>{
   const parts=Math.ceil((t-last)/30),h=(t-last)/parts;
   for(let i=1;i<=parts;i++){
    const cur=sample(i===parts?t:last+i*h);
    for(let j=0;j<4;j++)sums[j>>1][j%2]+=(prev[j]+cur[j])*h/2;
    prev=cur;
   }
   last=t;
   for(let j=0;j<2;j++){states[j][6]=sums[j][0];states[j][7]=sums[j][1];}
   F.grail={tdb:t0+t,clock:delta(t0+t)-base};
  };
 }
 function compare(F,states,links,fit,row){
  const {tdb,clock}=F.grail,coarse=track(0,tdb,F,true);
  const diff=coarse.slice(0,3).map((v,i)=>1000*(v-states[0][i]));
  const range=diff.reduce((a,v,i)=>a+v*links[0].h[i],0);
  // Replace the test clock by observed A-B drift on A, and use a degraded orbit on A.
  // Other satellites supply simulated, clock-aligned navigation links.
  const alt=fit?L.solve(links.filter(l=>l.used).map(l=>({...l,bias_m:l.bias_m-l.clean_m+(l.id===1?range-clock*L.C*1e-9:0)}))):null;
  Object.assign(row,{grail_a_visible:links[0].used,grail_b_visible:links[1].used,
   grail_a_alt_km:links[0].altitude_km,grail_b_alt_km:links[1].altitude_km,
   grail_a_orbit_diff_m:Math.hypot(...diff),grail_a_range_diff_m:links[0].used?range:null,
   grail_ab_clock_ns:clock,grail_projected_time_ns:alt?.clock_ns??null,grail_projected_position_m:alt?.position_m??null});
 }
 function reports(p,rows){
  const out={};
  const rms=v=>Math.sqrt(v.reduce((a,x)=>a+x*x,0)/v.length);
  function report(pairs,total){
   const r={matched:pairs.length,total};
   for(const k of ['time_ns','position_m']){
    const a=pairs.map(x=>x[0][k==='time_ns'?'time_error_ns':k]),b=pairs.map(x=>x[1][k]);
    const d=a.map((x,i)=>x-b[i]);
    r[k]=d.length?{sim_rms:rms(a),reference_rms:rms(b),bias:d.reduce((a,x)=>a+x,0)/d.length,rmse:rms(d),max_abs:d.reduce((m,x)=>Math.max(m,Math.abs(x)),0)}:null;
   }
   return r;
  }
  if(p.orbitSource==='grail'){
   const use=rows.filter(r=>r.grail_a_visible&&r.position_m!=null);
   // Withhold each odd GNV1B minute and predict its position using only even samples.
   const held=[];
   for(let time=66;time<=86286;time+=120){
    if(time<start(p)||time>start(p)+3600*p.hours)continue;
    const f={c:1,s:0},actual=track(0,time,f),predicted=track(0,time,f,true);
    const pos=actual.slice(0,3).map((v,i)=>1000*(predicted[i]-v));
    held.push({tdb_j2000_s:386510400+time,utc:new Date(Math.round(epoch+(time-tdb)*1000)).toISOString(),
     jpl_x_m:actual[0]*1000,jpl_y_m:actual[1]*1000,jpl_z_m:actual[2]*1000,
     predicted_x_m:predicted[0]*1000,predicted_y_m:predicted[1]*1000,predicted_z_m:predicted[2]*1000,
     interpolation_error_m:Math.hypot(...pos),clock_ab_change_ns:delta(time)-delta(start(p))});
   }
   out.held=held;
   out.orbit_rms_m=held.length?rms(held.map(r=>r.interpolation_error_m)):null;
   out.grail=report(use.map(r=>[r,{time_ns:r.grail_projected_time_ns,position_m:r.grail_projected_position_m}]),rows.length);
  }
  if(p.samples){
   const map=new Map(p.samples.map(r=>[r[0],r])),pairs=[];
   let overlap=0;
   for(const row of rows){
    const t=p.utc+1000*row.time_s,ms=Math.round(t),obs=map.get(ms);
    const hit=!!obs&&Math.abs(t-ms)<.0011;
    row.measured_time_ns=hit?obs[1]:null;row.measured_position_m=hit?obs[2]:null;
    row.delta_time_ns=row.delta_position_m=null;
    if(hit){
     overlap++;map.delete(ms);
     if(row.position_m===null)continue;
     row.delta_time_ns=row.time_error_ns-obs[1];row.delta_position_m=row.position_m-obs[2];
     pairs.push([row,{time_ns:obs[1],position_m:obs[2]}]);
    }
   }
   out.observations={...report(pairs,p.samples.length),overlap};
  }
  return out;
 }
 return {validate,parse,epoch,start,model,gravity,kernel,track,eps,replay,compare,reports,
  sources:()=>data().sources};
})();
if(typeof module==='object')module.exports=AFSReference;
