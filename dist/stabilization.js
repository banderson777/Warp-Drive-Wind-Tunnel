'use strict';
const Stabilization=(()=>{
 const node=typeof module==='object',optical=()=>node?require('./optical'):Optical,comb=()=>node?require('./comb'):Comb;
 const defaults={histories:160,reliability:95,spread:25,correction:90,authority:2,noise:.005,dose:50,events:50,drive:60,mount:15,damping:.15};
 const example='2012-09-14/400896246';
 const fields={
  histories:['Paired histories',8,512,1],reliability:['Required reliability · %',50,100],spread:['Exposure variation · ±%',0,100],
  correction:['Cooling cancelled · %',0,100],authority:['Correction limit · K',0,300],noise:['Control noise · K RMS',0,1],
  dose:['New dose transmitted · %',0,200],events:['Reset rate retained · %',0,200],
  drive:['Disturbance · Hz',.1,10000],mount:['Mount resonance · Hz',.1,10000],damping:['Damping ratio',.005,2]
 };
 const names=['No mitigation','Thermal','Shield','Thermal + shield','Isolation','Thermal + isolation','Shield + isolation','All three'];
 const method='One mission exposure compares no mitigation with all three. One selected interval uses repeated paired exposure histories across eight configurations. Success requires protected separation ≥ 5 plus the selected Gaussian power quantile. Exact one-sided binomial lower limits use 0.05/8 per configuration for the fixed interval. No allowance for selecting across intervals or changing settings. Synthetic optical data. Each draw scales cooling, radiation, acceleration and frequency independently and uniformly within the configured spread. All eight cases share forcing, pointing and reset uniforms.';
 function validate(o){
  const p=o.mitigation;
  if(!o.environment||!p||Object.keys(p).length!==Object.keys(fields).length||
    Object.entries(fields).some(([k,[,lo,hi,int]])=>!Number.isFinite(p[k])||p[k]<lo||p[k]>hi||int&&!Number.isInteger(p[k])))
    throw Error('Check the stabilization settings and comb environment.');
 }
 function transmission(f,p){
  const r=f/p.mount,x=2*p.damping*r;
  return Math.hypot(1,x)/Math.hypot(1-r*r,x);
 }
 // Invert the upper binomial tail using log probabilities for up to 512 draws.
 function lower(k,n,alpha=.05/names.length){
  if(!k)return 0;
  if(k===n)return alpha**(1/n);
  const logC=[0];
  for(let i=1;i<=n;i++)logC.push(logC[i-1]+Math.log((n-i+1)/i));
  let lo=0,hi=1;
  for(let j=0;j<52;j++){
   const p=(lo+hi)/2,a=Math.log(p),b=Math.log1p(-p);
   let tail=0;
   for(let i=k;i<=n;i++)tail+=Math.exp(logC[i]+i*a+(n-i)*b);
   if(tail<alpha)lo=p;else hi=p;
  }
  return lo;
 }
 function random(seed){
  let t=seed>>>0;
  return ()=>{
   t=(t+0x6d2b79f5)>>>0;
   let a=Math.imul(t^(t>>>15),1|t);
   a^=a+Math.imul(a^(a>>>7),61|a);
   return (((a^(a>>>14))>>>0)+.5)/4294967296;
  };
 }
 // Generate the forcing once for each matched set, including pre-interval
 // upsets whose recovery period can overlap the first optical sample.
 function forcing(o,h,arc,seed=null){
  const {offset:start,minutes}=arc,n=minutes+1,e=o.environment;
  const draw=seed===null?null:random(seed);
  const vary=()=>draw?1+o.mitigation.spread/100*(2*draw()-1):1;
  const thermal=vary(),radiation=vary(),acceleration=vary(),frequency=vary();
  let first=start;
  while(first>0&&h.epochs[first-1]>h.epochs[start]-60*e.recovery)first--;
  const uniforms=draw?Float64Array.from({length:start+n-first},draw):h.uniform.subarray(first,start+n);
  return {start,n,first,uniforms,thermal,radiation,acceleration,frequency,seed:seed??o.seed};
 }
 function configure(o,h,f,mask){
  const p=o.mitigation,e=o.environment,t=mask&1,s=mask&2,v=mask&4;
  const {start,n,first,uniforms}=f;
  const a=new Float64Array(n),b=new Float64Array(n),down=new Uint8Array(n);
  const rate=e.upsets*f.radiation*(s?p.events/100:1),prob=-Math.expm1(-rate/1440);
  const gain=v?transmission(p.drive*f.frequency,p):1;
  const convert=y=>{
   const x=y*f.thermal;
   return t?x-Math.sign(x)*Math.min(Math.abs(x)*p.correction/100,p.authority):x;
  };
  let until=0;
  for(let j=first;j<start+n;j++){
   const epoch=h.epochs[j],i=j-start;
   if(uniforms[j-first]<prob)until=epoch+60*e.recovery;
   if(i<0)continue;
   a[i]=convert(h.a[j]);b[i]=convert(h.b[j]);down[i]=epoch<until;
  }
  const environment={...e,daily:e.daily*f.radiation*(s?p.dose/100:1),upsets:rate,
   quiet:e.quiet*gain*f.acceleration,burst:e.burst*gain*f.acceleration};
  return {o:{...o,environment,seed:f.seed},h:{a,b,down,start,bytes:h.bytes,t0:h.t0,control_fs:t?Math.SQRT2*p.noise*e.thermal:0},gain};
 }
 function evaluate(day,arc,geo,o,h,f,mask){
  const c=configure(o,h,f,mask),b=optical().build(day,arc,geo,c.o,c.h);
  const score=comb().score(b,c.o);
  return {...score,samples:b.count,locks:b.locks,transmission:c.gain,
   end_dose_Gy:b.data.at(-1).link.dose_Gy,reset_minutes:c.h.down.reduce((a,b)=>a+b,0)};
 }
 function scan(index,geo,o,h,notify=()=>{}){
  const O=optical(),arcs=O.windows(index,o),days=new Map(index.days.map(d=>[d.day,d]));
  const prefixes=arcs.reduce((n,r)=>n+r.minutes-8,0),target=5+O.powers[o.power];
  const family=(node?require('./fusion'):Fusion).familyThreshold(2*prefixes);
  const rows=arcs.map((arc,i)=>{
   if(i%25===0)notify('Comparing mitigation · '+(i+1)+' / '+arcs.length);
   const f=forcing(o,h,arc),run=m=>evaluate(days.get(arc.day),arc,geo,o,h,f,m);
   const raw=run(0),all=run(7);
   return {...arc,...all,before_z:raw.protected_z,before_samples:raw.samples,before_dose_Gy:raw.end_dose_Gy,
    before_resets:raw.reset_minutes,change_z:all.protected_z-raw.protected_z};
  }).sort((a,b)=>b.protected_z-a.protected_z||b.expected_z-a.expected_z);
  const comparison=['before_z','protected_z'].map((k,i)=>{
   const hits=t=>rows.filter(r=>r[k]>=t).length;
   return {name:names[i*7],peak:rows.reduce((s,r)=>Math.max(s,r[k]),0),meets5:hits(5),power_hits:hits(target),family_hits:hits(family)};
  });
  return {rows,comparison,family,prefixes,target,geometry:O.geometryId,shadow:comb().shadowId,method:O.method+' '+method,
   gained:rows.filter(r=>r.before_z<5&&r.protected_z>=5).length,lost:rows.filter(r=>r.before_z>=5&&r.protected_z<5).length};
 }
 function inspect(day,arc,geo,o,h,notify=()=>{}){
  const O=optical(),p=o.mitigation,n=p.histories,target=5+O.powers[o.power];
  const f=forcing(o,h,arc),c=configure(o,h,f,7);
  const detail=O.inspect(day,arc,geo,c.o,c.h);
  const raw=O.build(day,arc,geo,o,h);
  detail.trace.forEach((r,i)=>{
   const u=raw.data[i].link;
   Object.assign(r,{before_thermal_fs:u.thermal_fs,before_g:u.accel_g,before_dose_Gy:u.dose_Gy,before_reason:u.reason});
  });
  const seedDraw=random((o.seed^h.epochs[arc.offset]^0xe04392ab)>>>0),histories=[];
  for(let i=0;i<n;i++){
   if(i%10===0)notify('Testing eight configurations · '+(i+1)+' / '+n+' histories');
   const seed=Math.floor(seedDraw()*4294967296),trial=forcing(o,h,arc,seed);
   for(let mask=0;mask<8;mask++){
    const r=evaluate(day,arc,geo,o,h,trial,mask);
    histories.push({trial:i+1,seed,mask,name:names[mask],cooling_factor:trial.thermal,radiation_factor:trial.radiation,
     acceleration_factor:trial.acceleration,drive_Hz:p.drive*trial.frequency,transmission:r.transmission,
     samples:r.samples,locks:r.locks,reset_minutes:r.reset_minutes,end_dose_Gy:r.end_dose_Gy,expected_z:r.expected_z,
     thermal_bias_z:r.thermal_bias_z,cyclic_z:r.cyclic_z,protected_z:r.protected_z,pass:r.protected_z>=target,
     ...(o.separation?{velocity_bias_z:r.velocity_bias_z,free_z:r.free_z,correlation:r.correlation}:{})});
   }
  }
  const controls=names.map((name,mask)=>{
   const cases=histories.filter(x=>x.mask===mask),values=cases.map(x=>x.protected_z).sort((a,b)=>a-b);
   const hits=cases.filter(x=>x.pass).length,bound=lower(hits,n);
   const meets5=values.filter(x=>x>=5).length;
   return {name,mask,n,meets5,lower95_at5:lower(meets5,n),hits,observed:hits/n,lower95:bound,meets_goal:bound>=p.reliability/100,
    p05_z:values[Math.ceil(.05*n)-1],median_z:(values[Math.floor((n-1)/2)]+values[Math.floor(n/2)])/2,
    gained:cases.filter((r,i)=>r.pass&&!histories[i*8].pass).length,lost:cases.filter((r,i)=>!r.pass&&histories[i*8].pass).length};
  });
  return {...detail,histories,controls};
 }
 return {fields,defaults,example,validate,lower,transmission,forcing,configure,evaluate,scan,inspect,method,random};
})();
if(typeof module==='object')module.exports=Stabilization;
