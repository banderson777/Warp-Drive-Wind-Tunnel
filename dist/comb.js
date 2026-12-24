'use strict';
const Comb=(()=>{
 const node=typeof module==='object',optical=()=>node?require('./optical'):Optical;
 const shadowId='40461cc5bb101072a1c8d245ef68bccb6b294e16d8a284e2857840b3c8494f5e';
 const defaults={swing:1,ratio:.8,lag:15,thermal:50,initial:0,daily:.3168,loss:1,upsets:1,recovery:10,
  quiet:.005,burst:.05,period:90,duration:10,response:100,lock:.5};
 const fields={
  swing:['Eclipse cooling A · K',0,100],ratio:['B / A cooling ratio',0,3],lag:['Thermal time constant · min',.1,360],thermal:['Residual delay · fs/K',0,10000],
  initial:['Prior dose · Gy',0,10000],daily:['Absorbed dose · mGy/day',0,10000],loss:['Link loss · dB/Gy',0,100],
  upsets:['Link resets per day',0,1440],recovery:['Recovery · min',0,1440,1],
  quiet:['Quiet RMS · g',0,10],burst:['Active RMS · g',0,10],period:['Cycle · min',1,1440,1],duration:['Active time · min',0,1440,1],
  response:['Minute jitter · fs/g',0,1e6],lock:['Lock ceiling · g RMS',0,10]
 };
 const cases={baseline:'No added stress',thermal:'Thermal only',radiation:'Radiation only',vibration:'Vibration only',combined:'All three'};
 const method='Synthetic comb study on GRAIL geometry. Cylindrical lunar shadow drives two first-order benches. Assumed total dose loss, seeded Poisson resets and periodic acceleration with independent minute jitter. Protected separation subtracts twice the sum of absolute thermal projection and worst-phase cyclic leakage. No flight comb telemetry.';
 function validate(e,model){
  if(!['comb','quantum'].includes(model)||!e||Object.keys(e).length!==Object.keys(fields).length||e.duration>e.period||
   Object.entries(fields).some(([k,[,lo,hi,int]])=>!Number.isFinite(e[k])||e[k]<lo||e[k]>hi||int&&!Number.isInteger(e[k])))
   throw Error('Check comb settings. Active time cannot exceed the vibration cycle.');
 }
 async function prepare(index,meta,record,o){
  validate(o.environment,o.model);
  const bytes=Uint8Array.from(atob(record.data),c=>c.charCodeAt(0));
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
  if(digest!==shadowId||record.sha!==digest||record.survey!==meta.id||record.count!==index.days.reduce((s,d)=>s+d.rows.length,0)||bytes.length!==Math.ceil(record.count/4))
   throw Error('Lunar shadow data do not match this replay.');
  return history(index,bytes,o);
 }
 function history(index,bytes,o){
  const e=o.environment,t0=index.days[0].rows[0][6],n=bytes.length*4;
  const a=new Float64Array(n),b=new Float64Array(n),down=new Uint8Array(n);
  const epochs=o.mitigation?new Float64Array(n):null,uniform=o.mitigation?new Float64Array(n):null;
  const gain=-Math.expm1(-1/e.lag),p=-Math.expm1(-e.upsets/1440);
  let i=0,last,until=0,seed=(o.seed^0x79afba)>>>0;
  for(const day of index.days)for(const r of day.rows){
   const t=r[6],mask=bytes[i>>2]>>(2*(i%4)),gap=t-last!==60;
   const prevA=gap?0:a[i-1],prevB=gap?0:b[i-1];
   a[i]=prevA+((mask&1?-e.swing:0)-prevA)*(gap?1:gain);
   b[i]=prevB+((mask&2?-e.swing*e.ratio:0)-prevB)*(gap?1:gain);
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   if(epochs){epochs[i]=t;uniform[i]=(seed+.5)/4294967296;}
   if((seed+.5)/4294967296<p)until=t+60*e.recovery;
   down[i]=t<until;
   last=t;i++;
  }
  return {a,b,down,t0,bytes,epochs,uniform};
 }
 function apply(link,j,t,e,h,mode){
  const all=mode==='combined',thermal=all||mode==='thermal',rad=all||mode==='radiation',vib=all||mode==='vibration';
  const mask=h.bytes[j>>2]>>(2*(j%4)),elapsed=(t-h.t0)/60;
  const dose=rad?e.initial+elapsed*e.daily/1440000:0;
  const g=vib?(Math.floor(elapsed)%e.period<e.duration?e.burst:e.quiet):0;
  const k=j-(h.start||0),delta=thermal?h.b[k]-h.a[k]:0;
  link.shadow_A=mask&1;link.shadow_B=(mask>>1)&1;
  link.bench_A_K=thermal?h.a[k]:0;link.bench_B_K=thermal?h.b[k]:0;
  link.delta_K=delta;link.thermal_fs=delta*e.thermal;
  link.dose_Gy=dose;link.loss_dB=e.loss*dose;link.reset=rad&&!!h.down[k];
  if(h.control_fs!==undefined)link.control_fs=h.control_fs;
  link.accel_g=g;link.jitter_fs=g*e.response;
  link.received_pW*=10**(-link.loss_dB/10);
  if(link.reason==='locked')link.reason=link.reset?'reset':g>e.lock?'vibration':'locked';
 }
 function score(b,o){
  const O=optical(),v=b.count>=10?O.fit(b,o):{z:0,first5:null,firstTarget:null};
  const cyclic_z=O.stress(b,o,v.z).bias_z;
  const per=v.z&&b.data.some(r=>r.link.delta_K)?v.z*Math.abs(O.fit(b,o,o.model,null,null,0,i=>b.data[i].link.delta_K).scale):0;
  const velocity_bias_z=o.separation?Math.abs(v.sensitivity||0)*o.separation.bias:0;
  const thermal_bias_z=per*o.environment.thermal,bias_z=cyclic_z+thermal_bias_z+velocity_bias_z;
  const margin=(v.z-5)/2-cyclic_z-velocity_bias_z;
  return {expected_z:v.z,first5:v.first5,firstTarget:v.firstTarget,cyclic_z,thermal_bias_z,bias_z,protected_z:Math.max(0,v.z-2*bias_z),
   thermal_limit_fs_K:margin>=0&&per?margin/per:null,thermal_status:margin<0?'below target':per?'bounded':'insensitive',
   ...(o.separation?{velocity_bias_z,free_z:v.free_z||0,fixed_z:v.fixed_z||0,correlation:v.correlation??null}:{})};
 }
 function scan(index,geo,o,h,notify=()=>{}){
  const O=optical(),days=new Map(index.days.map(d=>[d.day,d])),arcs=O.windows(index,o);
  const target=5+O.powers[o.power];
  const prefixes=arcs.reduce((s,a)=>s+a.minutes-8,0);
  const family=(node?require('./fusion'):Fusion).familyThreshold(prefixes*Object.keys(cases).length);
  const reasons={locked:0,blackout:0,power:0,limb:0,capture:0,reset:0,vibration:0,dose:0};
  const rows=arcs.map((arc,i)=>{
   if(i%20===0)notify('Testing five comb environments · '+(i+1)+' / '+arcs.length);
   const row={...arc};
   for(const mode of Object.keys(cases)){
    const b=O.build(days.get(arc.day),arc,geo,o,h,mode),s=score(b,o);
    row[mode+'_samples']=b.count;row[mode+'_z']=s.expected_z;row[mode+'_protected']=s.protected_z;
    if(mode==='combined'){
     for(const r of b.data)reasons[r.link.reason]++;
     Object.assign(row,s,{samples:b.count,locks:b.locks,end_dose_Gy:b.data.at(-1).link.dose_Gy});
    }
   }
   return row;
  }).sort((a,b)=>b.protected_z-a.protected_z||b.expected_z-a.expected_z);
  const comparison=Object.entries(cases).map(([model,name])=>{
   const k=model+'_protected',count=level=>rows.filter(a=>a[k]>=level).length;
   return {model,name,peak:rows.reduce((z,r)=>Math.max(z,r[k]),0),nominal:rows.filter(r=>r[model+'_z']>=5).length,meets5:count(5),power_hits:count(target),family_hits:count(family)};
  });
  const result=comparison.at(-1);
  return {rows,comparison,protected5:result.meets5,protectedFamily:result.family_hits,target,prefixes,family,reasons,method:O.method+' '+method,geometry:O.geometryId,shadow:shadowId};
 }
 // Hold the other stresses, observed gaps and random draws fixed. The linear
 // bench model scales the residual exactly with the eclipse cooling amplitude.
 const doseSteps=[0,.1,1,10,30,60],factors=[1,2,5,10,20,50];
 function sweep(day,a,geo,o,h){
  const O=optical(),e=o.environment;
  return factors.map((factor,i)=>{
   const run=change=>{
    const p={...o,environment:{...e,...change}};
    const b=O.build(day,a,geo,p,h);
    return {z:score(b,p).protected_z,n:b.count};
   };
   const rad=run({initial:e.initial+doseSteps[i]});
   const vib=run({quiet:e.quiet*factor,burst:e.burst*factor});
   return {factor,cooling_K:e.swing*factor,thermal_protected_z:Math.max(0,a.expected_z-2*(a.cyclic_z+a.thermal_bias_z*factor)),
    extra_Gy:doseSteps[i],dose_protected_z:rad.z,dose_samples:rad.n,quiet_g:e.quiet*factor,active_g:e.burst*factor,vibration_protected_z:vib.z,vibration_samples:vib.n};
  });
 }
 return {defaults,fields,validate,prepare,history,apply,score,scan,sweep,cases,shadowId};
})();
if(typeof module==='object')module.exports=Comb;
