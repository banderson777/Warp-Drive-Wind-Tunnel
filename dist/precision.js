'use strict';
const Precision=(()=>{
 const c=299792458;
 const profiles=[
  ['Cesium fountain · PTB-CSF2',2.8e-13],
  ['Ytterbium optical lattice',1.4e-16],
  ['Strontium optical lattice',4.8e-17],
  ['Prospective optical clock',1e-18]
 ];
 // All time-domain calculations use fs. Range inputs are one-way micrometres.
 const defaults={version:1,adev:4.8e-17,range:.3,velocity:1,radial:.1,afs:1,threshold:5,power:90,seed:4815};
 const limits={adev:[1e-24,1e-9],range:[0,1e7],velocity:[0,1e7],radial:[0,1e6],afs:[0,1e5],seed:[1,2147483647]};
 function validate(p){
  if(!p||p.version!==1||![3,5,6].includes(p.threshold)||![80,90,95,99].includes(p.power)||!Number.isInteger(p.seed)||
    (p.focus!==undefined&&(typeof p.focus!=='string'||!/^2012-\d\d-\d\d\/(?:[0-9]|1[0-9]|2[0-3])\/(?:1|3|6|12|24)$/.test(p.focus)))||
    Object.keys(p).some(k=>k!=='requirements'&&k!=='isolation'&&k!=='carrier'&&k!=='filter'&&k!=='effects'&&k!=='focus'&&!Object.hasOwn(defaults,k))||Object.entries(limits).some(([k,[lo,hi]])=>!Number.isFinite(p[k])||p[k]<lo||p[k]>hi))
    throw Error('Check clock stability, uncertainties and simulation settings.');
  if(p.requirements!==undefined){
   if(!p.isolation)throw Error('Missing AFS-only settings.');
   (typeof module==='object'?require('./requirements'):Requirements).validate(p.requirements);
  }
  if(p.isolation!==undefined){
   if(!p.carrier)throw Error('Missing carrier settings.');
   (typeof module==='object'?require('./isolation'):Isolation).validate(p);
  }
  if(p.carrier!==undefined){
   if(!p.filter)throw Error('Missing joint filter.');
   (typeof module==='object'?require('./carrier'):Carrier).validate(p.carrier);
  }
  if(p.filter!==undefined){
   if(!p.effects)throw Error('Missing reference error budget.');
   (typeof module==='object'?require('./joint-filter'):JointFilter).validate(p.filter);
  }
  if(p.effects!==undefined)(typeof module==='object'?require('./error-study'):ErrorStudy).validate(p.effects);
  return p;
 }
 // A one-sided margin for each of two tests. The union bound needs no independence assumption.
 const target=p=>p.threshold+({80:1.281552,90:1.644854,95:1.959964,99:2.575830})[p.power];
 const ac=Math.sqrt(120)*1e15,rc=1e9/(Math.SQRT2*c);
 const vc=Math.SQRT2*60*1650*1e9/c**2,hc=Math.SQRT2*60*1.6*1e12/c**2;
 function noise(p){
  const clock=p.adev*ac,velocity=vc*p.velocity,height=hc*p.radial,link=rc*p.range;
  return {clock,velocity,height,link,q:clock**2+velocity**2+height**2,r:link**2};
 }
 // Difference away independent arc offsets. Whiten using the bidiagonal
 // Cholesky factor of the covariance with diagonal Q+2R and off-diagonal -R.
 function design(s){
  const n=s.length,groups=[],array=()=>new Float64Array(n);
  for(let a=0,b;a<n;a=b){
   b=a+1;while(b<n&&s[b][1]===s[a][1])b++;
   groups.push([a,b]);
  }
  const g=array(),v=array(),linear=array(),quadratic=array(),diag=array(),sub=array();
  function remove(x,y,a,b){
   let num=0,den=0;
   for(let i=a;i<b;i++){num+=x[i]*y[i];den+=y[i]**2;}
   if(den>0)for(let i=a;i<b;i++)x[i]-=num/den*y[i];
  }
  return (q,r,order=2,weights=false)=>{
   if(!(q+r>0))throw Error('Noise variance must be positive.');
   for(const [a,b] of groups){
    for(let j=a+1;j<b;j++){
     const lo=j===a+1?0:-r/diag[j-1],d=Math.sqrt(q+2*r-lo*lo);
     diag[j]=d;sub[j]=lo;
     g[j]=((s[j][3]-s[j-1][3])*1e6-lo*g[j-1])/d;
     v[j]=((s[j][4]-s[j-1][4])*1e6-lo*v[j-1])/d;
     linear[j]=(1-lo*linear[j-1])/d;
     quadratic[j]=(2*j-a-b-lo*quadratic[j-1])/d;
    }
    remove(g,linear,a+1,b);remove(v,linear,a+1,b);
    if(order===2){
     remove(quadratic,linear,a+1,b);
     remove(g,quadratic,a+1,b);remove(v,quadratic,a+1,b);
    }
   }
   let original=0;
   for(let i=0;i<n;i++)original+=g[i]**2;
   remove(g,v,0,n);
   let info=0;
   for(let i=0;i<n;i++)info+=g[i]*g[i];
   if(!(info>original*1e-16))return weights?null:0;
   if(!weights)return Math.sqrt(info);
   const w=array();
   for(const [a,b] of groups)for(let i=b-1;i>a;i--)
    w[i]=(g[i]/info-(i<b-1?sub[i+1]*w[i+1]:0))/diag[i];
   return {snr:Math.sqrt(info),w};
  };
 }
 function screen(s,p){
  const f=design(s),{q,r}=noise(p),need=target(p);
  const quadratic=f(q,r),linear=f(q,r,1),margin=Math.min(quadratic,linear);
  const common=f(1,1)/need;
  return {design_snr:margin,linear_snr:linear,quadratic_snr:quadratic,required_snr:need,design_pass:margin>=need,
   joint_adev:common/(Math.sqrt(3)*ac),joint_range_um:common/rc,joint_velocity_um_s:common/(Math.sqrt(3)*vc),joint_radial_mm:common/(Math.sqrt(3)*hc),clock_only_adev:f(1,0)/need/ac,tracking_only_um:f(0,1)/need/rc};
 }
 function countProfiles(s,p,current,totals){
  // The quadratic fit removes a superset of the linear nuisance columns.
  const f=design(s),goal=target(p);
  profiles.forEach(([,adev],i)=>{
   const {q,r}=noise({...p,adev});
   if(adev===p.adev?current.design_pass:f(q,r)>=goal)totals[i]++;
  });
 }
 function budget(s,p){
  const f=design(s),n=noise(p),goal=target(p);
  const q0=n.height**2+n.velocity**2;
  const maxQ=f(1,0)/goal,maxR=f(0,1)/goal;
  function maxWalk(r){
   if(!r)return maxQ;
   if(f(0,r)<goal)return null;
   let lo=0,hi=maxQ;
   for(let i=0;i<40;i++){const mid=(lo+hi)/2;if(f(mid*mid,r)>=goal)lo=mid;else hi=mid;}
   return lo;
  }
  function maxLink(q){
   if(!q)return maxR;
   if(f(q,0)<goal)return null;
   let lo=0,hi=maxR;
   for(let i=0;i<40;i++){const mid=(lo+hi)/2;if(f(q,mid*mid)>=goal)lo=mid;else hi=mid;}
   return lo;
  }
  const cap=maxWalk(n.r),range=maxLink(n.q);
  const room=(used,scale)=>cap!==null&&cap**2>=used?Math.sqrt(Math.max(0,cap**2-used))/scale:null;
  const curve=Array.from({length:33},(_,j)=>{
   const x=maxQ*j/32,t=maxLink(x*x+q0);
   return {adev:x/ac,range_um:t==null?null:t/rc};
  });
  const shared=f(1,1)/goal;
  return {max_adev:room(q0,ac),max_velocity_um_s:room(n.height**2+n.clock**2,vc),
   max_radial_mm:room(n.velocity**2+n.clock**2,hc),max_range_um:range===null?null:range/rc,
   clock_only_adev:maxQ/ac,tracking_only_um:maxR/rc,
   balanced:{adev:shared/(Math.sqrt(3)*ac),velocity:shared/(Math.sqrt(3)*vc),radial:shared/(Math.sqrt(3)*hc),range:shared/rc},
   curve,noise_fs:n};
 }
 function random(seed){
  let t=seed;
  function uniform(){t=(Math.imul(1664525,t)+1013904223)>>>0;return (t+.5)/4294967296;}
  return ()=>Math.sqrt(-2*Math.log(uniform()))*Math.cos(2*Math.PI*uniform());
 }
 function simulate(s,p,trials=1000){
  const f=design(s),n=noise(p),a=f(n.q,n.r,1,true),b=f(n.q,n.r,2,true);
  if(!a||!b)return null;
  const draw=random(p.seed),walk=Math.sqrt(n.q);
  let pass=0,nullPass=0,sum=0,sum2=0;
  const sample=[];
  for(let rep=0;rep<trials;rep++){
   let prev=0,x=0,u=0,v=0,anchor;
   for(let j=0;j<s.length;j++){
    const y=n.link*draw();
    if(!j||s[j][1]!==s[j-1][1]){x=0;anchor=s[j][3];}
    else{
     const inc=walk*draw(),diff=inc+y-prev;
     u+=diff*a.w[j];v+=diff*b.w[j];x+=inc;
    }
    if(!rep)sample.push({sim_gravity_fs:(s[j][3]-anchor)*1e6,sim_noise_fs:x+y});
    prev=y;
   }
   sum+=v;sum2+=v*v;
   if((1+u)*a.snr>=p.threshold&&(1+v)*b.snr>=p.threshold)pass++;
   if(u*a.snr>=p.threshold&&v*b.snr>=p.threshold)nullPass++;
  }
  return {trials,passes:pass,null_passes:nullPass,simulated_power_pct:100*pass/trials,
   quadratic_mean:1+sum/trials,quadratic_sd:Math.sqrt(Math.max(0,sum2-sum*sum/trials)/(trials-1)),expected_sd:1/b.snr,sample};
 }
 function navigation(s,p,gain,trace){
  const n=noise(p);
  let count=0,exposed=0,P=0,T=0,G=0,H=0,base;
  for(let i=0;i<s.length;i++){
   if(!i||s[i][1]!==s[i-1][1])base=i;
   const a=gain(s[i][6]-383832000);
   const variance=(n.q*(i-base)+n.r)*1e-12,full=s[i][3]-s[base][3];
   // m/ns and ns/ns gains from the shared AFS geometry. Receiver tracking
   // noise is a separate independent per-link standard deviation in mm.
   const pos=a?Math.hypot(a.m*1000*Math.sqrt(variance),a.pdop*p.afs):null;
   const time=a?Math.hypot(a.t*1000*Math.sqrt(variance),a.tdop*p.afs*1e9/c):null;
   if(trace)Object.assign(trace[i],{expected_before_mm:a?Math.hypot(pos,a.m*full*1000):null,expected_after_mm:pos,
    expected_before_ps:a?Math.hypot(time,a.t*full*1000):null,expected_after_ps:time});
   if(!a)continue;
   count++;if(a.affected)exposed++;
   P+=pos**2;T+=time**2;G+=(a.m*full*1000)**2;H+=(a.t*full*1000)**2;
  }
  const rms=x=>count?Math.sqrt(x/count):null;
  return {fixes:count,affected:exposed,expected_before_mm:rms(P+G),expected_after_mm:rms(P),
   expected_before_ps:rms(T+H),expected_after_ps:rms(T),injected_gravity_mm:rms(G),injected_gravity_ps:rms(H)};
 }
 function analyze(s,p,gain,trace){
  const limits=budget(s,p),simulation=simulate(s,p);
  if(simulation&&trace){simulation.sample.forEach((v,i)=>Object.assign(trace[i],v));delete simulation.sample;}
  const compare=profiles.map(([name,adev])=>{
   const opt={...p,adev};
   return {name,adev,...screen(s,opt),...navigation(s,opt,gain)};
  });
  return {limits,simulation,compare,selected:{...screen(s,p),...navigation(s,p,gain,trace)}};
 }
 const method='Prospective Gaussian sensitivity model. Differential clock phase has independent 60 s increments from two white FM clocks, independent radial and along-track speed errors at 1.6 m/s² and 1650 m/s. Per-direction one-way range noise gives independent paired phase noise. Difference and whiten within each continuous arc. Fit arc drift and free velocity coefficient by generalized least squares. Require both drift models to exceed the one-sided threshold with the chosen joint power via a union bound. Random errors only. Projected performance, not a detection or instrument specification.';
 return {random,countProfiles,method,validate,profiles,defaults,noise,target,design,budget,screen,simulate,navigation,analyze};
})();
if(typeof module==='object')module.exports=Precision;
