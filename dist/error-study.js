'use strict';
const ErrorStudy=(()=>{
 const P=typeof module==='object'?require('./precision'):Precision;
 // Additional colored errors, independent of the white v62 reference budget.
 const defaults={orbit:1,speed:300,rho:.6,memory:45,floor:2e-18,amplitude:.5,period:115,phase:30,
  coefficient:2e-17,thermalDelay:30,offset:5,ripple:20,linkPhase:70,calibration:90};
 const ranges={orbit:[0,1e4],speed:[0,1e6],rho:[-1,1],memory:[1,1440],floor:[0,1e-12],
  amplitude:[0,100],period:[10,1440],phase:[-360,360],coefficient:[-1e-12,1e-12],thermalDelay:[-1e6,1e6],
  offset:[-1e5,1e5],ripple:[0,1e6],linkPhase:[-360,360],calibration:[0,100]};
 function validate(e){
  if(!e||Object.keys(e).length!==Object.keys(ranges).length||Object.entries(ranges).some(([k,[a,b]])=>!Number.isFinite(e[k])||e[k]<a||e[k]>b))throw Error('Check the correlated error settings.');
  return e;
 }
 const c=299792458,h=60*1.6e12/c**2,v=60*1650e9/c**2;
 const names=['White reference','Correlated orbit','Temperature','Clock floor','Link bias','Combined','After calibration'];
 // Each tuple toggles the slow orbit, thermal, flicker FM and link contributions.
 const cases=[[0,0,0,0],[1,0,0,0],[0,1,0,0],[0,0,1,0],[0,0,0,1],[1,1,1,1]];
 const modes=e=>cases.concat([[1,1-e.calibration/100,1,1-e.calibration/100]]);
 const floorTimes=[1,4,16,64,256,1024];
 // Allan variance of a unit stationary AR(1) process, with adjacent m-sample means.
 function allan(r,m){
  let within=m;
  for(let j=1;j<m;j++)within+=2*(m-j)*r**j;
  return (within-r*((1-r**m)/(1-r))**2)/m**2;
 }
 const floorDecay=floorTimes.map(t=>Math.exp(-1/t));
 const norm=floorDecay.reduce((sum,r)=>sum+allan(r,60),0);
 function model(e){
  const qOrbit=2*(1-e.rho)*((h*e.orbit)**2+(v*e.speed)**2);
  const qFloor=2*(60e15*e.floor)**2/norm;
  return {qOrbit,qFloor,decay:[Math.exp(-1/e.memory),...floorDecay],
    omega:2*Math.PI/e.period,phase:e.phase*Math.PI/180,lag:e.linkPhase*Math.PI/180,
    freq:e.coefficient*e.amplitude*60e15,delay:e.thermalDelay*e.amplitude};
 }
 // Variance of a weighted sum using the stationary OU covariance, including
 // correlations across gaps. Arc offsets reset, but oscillator noise persists.
 function weighted(w,s,decay){
  let acc=0,sum=0;
  for(let i=0;i<s.length;i++){
   if(i){const dt=(s[i][6]-s[i-1][6])/60;acc*=dt===1?decay:decay**dt;}
   sum+=w[i]*(w[i]+2*acc);acc+=w[i];
  }
  return Math.max(0,sum);
 }
 function signals(s,e,m){
  const ts=[],a=Math.cos(m.phase),b=Math.sin(m.phase),l=Math.cos(m.lag),k=Math.sin(m.lag);
  let start=0;
  for(let i=0;i<s.length;i++){
   if(!i||s[i][1]!==s[i-1][1])start=i;
   const x=(s[i][6]-383832000)/60*m.omega,base=(s[start][6]-383832000)/60*m.omega;
   const sn=Math.sin(x),cs=Math.cos(x);
   const t1=m.freq*(Math.cos(base)-cs)/m.omega+m.delay*sn;
   const t2=m.freq*(sn-Math.sin(base))/m.omega+m.delay*cs;
   const l1=e.ripple*2*sn*cs,l2=e.ripple*(cs*cs-sn*sn);
   ts.push({t1,t2,l1,l2,temp:e.amplitude*(sn*a+cs*b),thermal:t1*a+t2*b,link:1000*e.offset+l1*l+l2*k});
  }
  return ts;
 }
 function fitErrors(f,s,e,m,ts){
  if(!f)throw Error('No identifiable gravity signal in this window.');
  const w=f.w;
  let t1=0,t2=0,l1=0,l2=0;
  for(let i=1;i<s.length;i++){
   if(s[i-1][1]!==s[i][1])continue;
   const a=ts[i],b=ts[i-1];
   t1+=w[i]*(a.t1-b.t1);t2+=w[i]*(a.t2-b.t2);
   l1+=w[i]*(a.l1-b.l1);l2+=w[i]*(a.l2-b.l2);
  }
  return {white:1/f.snr**2,orbit:m.qOrbit*weighted(w,s,m.decay[0]),
   floor:m.qFloor*floorDecay.reduce((a,r)=>a+weighted(w,s,r),0),
   thermal:Math.hypot(t1,t2),link:Math.hypot(l1,l2),
   signedThermal:t1*Math.cos(m.phase)+t2*Math.sin(m.phase),signedLink:l1*Math.cos(m.lag)+l2*Math.sin(m.lag)};
 }
 function project(f,[o,t,k,l]){
  const sd=Math.sqrt(f.white+o*f.orbit+k*f.floor),bound=t*f.thermal+l*f.link;
  // Worst-case null bias raises the decision threshold by B. Under the
  // alternative the same bounded nuisance can subtract B from the signal.
  return {sd,bound,bias:t*f.signedThermal+l*f.signedLink,margin:(1-2*bound)/sd};
 }
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 // AFS radial orbit errors affect both range and accumulated proper time.
 // Retain their cross covariance. Gains are mm per ps and ps per ps.
 function response(f,r1,r2,g,gn,gt,clock){
  const a=r1,b=r2;
  const aa=clock?a[3]**2:dot(a,a),bb=clock?b[3]**2:dot(b,b);
  const ab=clock?a[3]*b[3]:dot(a,b);
  const da=clock?gt*(a[3]-b[3]):dot(g,a)-dot(g,b);
  return {direct:aa+bb+2*f.rho*ab,cross:2*da,clock:clock?gt*gt:gn*gn};
 }
 function geometryTerms(e,r1,r2,g,gn,gt){
  return {position:response(e,r1,r2,g,gn,gt,false),time:response(e,r1,r2,g,gn,gt,true)};
 }
 function navigation(s,p,e,m,ts,gain,trace){
  const n=P.noise(p),flags=modes(e),out=flags.map(()=>[0,0,0,0]);
  const cov=new Float64Array(7),total=new Float64Array(7);
  let fixes=0,base=0,exposed=0;
  for(let i=0;i<s.length;i++){
   if(!i||s[i][1]!==s[i-1][1]){base=i;cov.fill(0);total.fill(0);}
   else for(let j=0;j<7;j++){
    total[j]+=1+2*m.decay[j]*cov[j];
    cov[j]=1+m.decay[j]*cov[j];
   }
   const a=gain(s[i][6]-383832000),q=ts[i];
   let floor=0;for(let j=1;j<7;j++)floor+=total[j]*m.qFloor;
   const orbit=m.qOrbit*total[0],white=n.q*(i-base)+n.r;
   if(trace)Object.assign(trace[i],{temp_K:q.temp,thermal_fs:q.thermal,link_bias_fs:q.link,
    orbit_sd_fs:Math.sqrt(orbit),floor_sd_fs:Math.sqrt(floor),combined_before_mm:null,combined_after_mm:null,calibrated_mm:null,calibrated_ps:null});
   if(!a)continue;
   fixes++;if(a.affected)exposed++;
   const full=(s[i][3]-s[base][3])*1000;
   const cross=h*(1-e.rho)*cov[0]*1e-3;
   const b=a.orbitTerms;
   const directP=e.orbit**2*(b.position.direct+b.position.cross*cross);
   const directT=e.orbit**2*(b.time.direct+b.time.cross*cross);
   for(let j=0;j<flags.length;j++){
    const [o,t,k,l]=flags[j],bias=(t*q.thermal+l*q.link)*1e-3;
    const variance=(white+o*orbit+k*floor)*1e-6;
    const pos=(p.afs*a.pdop)**2+o*directP+a.m**2*variance;
    const time=(p.afs*a.tdop*1e9/c)**2+o*directT+a.t**2*variance;
    const values=out[j],before=(full+bias)**2,after=bias*bias;
    values[0]+=pos+a.m**2*before;values[1]+=pos+a.m**2*after;
    values[2]+=time+a.t**2*before;values[3]+=time+a.t**2*after;
    if(trace&&j===5){trace[i].combined_before_mm=Math.sqrt(pos+a.m**2*before);trace[i].combined_after_mm=Math.sqrt(pos+a.m**2*after);}
    if(trace&&j===6){trace[i].calibrated_mm=Math.sqrt(pos+a.m**2*after);trace[i].calibrated_ps=Math.sqrt(time+a.t**2*after);}
   }
  }
  return out.map(row=>{
   const [before_mm,after_mm,before_ps,after_ps]=row.map(x=>fixes?Math.sqrt(Math.max(0,x/fixes)):null);
   return {before_mm,after_mm,before_ps,after_ps,fixes,exposed};
  });
 }
 function trials(s,p,m,weights,scenarios){
  const n=P.noise(p),draw=P.random(p.seed),state=new Float64Array(7);
  const runs=[scenarios[5],scenarios[6]].map(()=>({hits:0,nulls:0,sum:0,sq:0}));
  const N=1000,walk=Math.sqrt(n.q),floor=Math.sqrt(m.qFloor),orbit=Math.sqrt(m.qOrbit);
  const step=m.decay.map(r=>Math.sqrt(1-r*r));
  for(let rep=0;rep<N;rep++){
   let prev=0,x=0,y=0;
   for(let i=0;i<s.length;i++){
    const dt=i?(s[i][6]-s[i-1][6])/60:0;
    const link=n.link*draw();
    let color=0;
    for(let j=0;j<7;j++){
     const d=!i?0:dt===1?m.decay[j]:m.decay[j]**dt;
     state[j]=d*state[j]+(dt===1?step[j]:Math.sqrt(1-d*d))*draw();
     color+=state[j]*(j?floor:orbit);
    }
    if(i&&s[i][1]===s[i-1][1]){
     const inc=walk*draw()+link-prev+color;
     x+=inc*weights[0].w[i];y+=inc*weights[1].w[i];
    }
    prev=link;
   }
   for(let j=0;j<2;j++){
    const r=runs[j],a=scenarios[5+j];
    const pass=Math.min(x+a.linear_bias-a.linear_bound-p.threshold*a.linear_sd,y+a.quadratic_bias-a.quadratic_bound-p.threshold*a.quadratic_sd);
    if(pass>=0)r.nulls++;
    if(pass>=-1)r.hits++;
    r.sum+=y;r.sq+=y*y;
   }
  }
  return runs.map(r=>({trials:N,injected_pct:100*r.hits/N,null_hits:r.nulls,quadratic_sd:Math.sqrt((r.sq-r.sum*r.sum/N)/(N-1))}));
 }
 function evaluate(s,p,gain,trace){
  const e=p.effects,m=model(e),ts=signals(s,e,m),f=P.design(s),n=P.noise(p);
  const weights=[f(n.q,n.r,1,true),f(n.q,n.r,2,true)];
  const fits=weights.map(w=>fitErrors(w,s,e,m,ts)),nav=navigation(s,p,e,m,ts,gain,trace);
  const goal=P.target(p),rows=modes(e).map((mode,i)=>{
   const [a,b]=fits.map(t=>project(t,mode)),margin=Math.min(a.margin,b.margin);
   return {name:names[i],linear_bias:a.bias,quadratic_bias:b.bias,linear_sd:a.sd,quadratic_sd:b.sd,
    linear_bound:a.bound,quadratic_bound:b.bound,margin,pass:margin>=goal,...nav[i]};
  });
  const all=rows[5],cal=rows[6];
  const required=Math.min(...fits.map(t=>{
   const a=project(t,[1,1,1,1]),room=1-goal*a.sd;
   return room<0?-1:a.bound?Math.min(1,room/(2*a.bound)):1;
  }));
  const summary={robust_margin:all.margin,robust_pass:all.pass,calibrated_margin:cal.margin,calibrated_pass:cal.pass,
   required_calibration_pct:required<0?null:100*(1-required),systematic_bound:Math.max(all.linear_bound,all.quadratic_bound),
   combined_before_mm:all.before_mm,combined_after_mm:all.after_mm,combined_before_ps:all.before_ps,combined_after_ps:all.after_ps,
   calibrated_before_mm:cal.before_mm,calibrated_after_mm:cal.after_mm,calibrated_before_ps:cal.before_ps,calibrated_after_ps:cal.after_ps};
  return {rows,summary,...(trace?{fits,simulation:trials(s,p,m,weights,rows)}:{})};
 }
 const method='Apply the white-reference estimator unchanged. Propagate additional stationary orbit and band-limited flicker FM covariances through both drift fits. The worst-phase margin is (1 - 2B) / SD, with B the maximum absolute scale bias. AFS expected RMS and seeded trials use specified phases. Calibration removes the requested fraction of thermal and link terms. Assumptions are illustrative.';
 return {defaults,ranges,validate,method,signals,names,model,allan,weighted,geometryTerms,evaluate};
})();
if(typeof module==='object')module.exports=ErrorStudy;
