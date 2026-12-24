'use strict';
const Redshift=(()=>{
 const node=typeof module==='object',O=node?require('./optical'):Optical,S=node?require('./stabilization'):Stabilization,
  C=node?require('./comb'):Comb,P=node?require('./precision'):Precision;
 const defaults={levels:2,training:1,draws:3,adev:1e-17,floor:2e-19,orbit:10,speed:10,sigma:.1,bias:.01};
 const fields={levels:['Clock and orbit levels',2,3,1],training:['Search draws per interval',1,4,1],draws:['Validation draws per interval',1,16,1],
  adev:O.fields.adev,floor:O.fields.floor,orbit:O.fields.orbit,speed:O.fields.speed,
  sigma:['Velocity scale σ · fraction',0,1],bias:['Scale bias bound · fraction',0,1]};
 const method='GRAIL matched intervals, equal weights. Simulated comb transfer with a free velocity coefficient or one independent Gaussian calibration of that coefficient per interval. Calibration is an assumption. Time dilation is never supplied as an observation. Fixed nuisance model, separate search and validation draws. Detection is sampled with the exact standardized Gaussian fit law after worst-case systematic penalties. Lower limits invert a Bernoulli Chernoff bound with 0.05/36 per comparison.';
 function settings(){
  return {...O.defaults,power:95,environment:C.defaults,mitigation:{...S.defaults,correction:99,authority:4,noise:.001,dose:10,events:10,mount:6,damping:.08},redshift:defaults};
 }
 function validate(o){
  const p=o.redshift;
  if(!p||!o.mitigation||o.optimization||o.phase!=='both'||Object.keys(p).length!==Object.keys(fields).length||
    Object.entries(fields).some(([k,[,lo,hi,int]])=>!Number.isFinite(p[k])||p[k]<lo||p[k]>hi||int&&!Number.isInteger(p[k])))
    throw Error('Check clock, orbit and calibration settings. This search needs both phases.');
 }
 // Group by covariance so all candidate velocity weights share the same QR factors.
 function candidates(o){
  const p=o.redshift,n=p.levels,list=[],sigmas=p.sigma?[0,2*p.sigma,p.sigma,p.sigma/2]:[0];
  const level=(k,i)=>i===0?o[k]:i===n-1?p[k]:Math.sqrt(o[k]*p[k]);
  for(let i=0;i<n;i++)for(let j=0;j<n;j++){
   const q={adev:level('adev',i),floor:level('floor',i),orbit:level('orbit',j),speed:level('speed',j)};
   const group=list.length;
   list.push(sigmas.map((sigma,k)=>({id:group*sigmas.length+k+1,group,...q,sigma,bias:sigma?p.bias:0})));
  }
  return list;
 }
 function design(o,d){
  const {adev,floor,orbit,speed,sigma,bias}=d;
  return {...o,adev,floor,orbit,speed,separation:{sigma,bias}};
 }
 // QR rows after eliminating all other nuisance columns are [a b | yv]
 // and [0 d | yg]. Project each systematic through that same estimator.
 function projections(b,o){
  if(b.count<10)return null;
  const run=wave=>O.fit(b,o,o.model,null,null,0,wave).qr,rate=2*Math.PI/o.cycle;
  const sin=run(i=>Math.sin(i*rate)),cos=o.systematic?run(i=>Math.cos(i*rate)):null;
  const thermal=b.data.some(r=>r.link.thermal_fs)?run(i=>b.data[i].link.thermal_fs):null;
  return {sin,cos,thermal};
 }
 function score(q,o,d){
  const empty={expected_z:0,protected_z:0,correlation:null,velocity_bias_z:0};
  if(!q||!(q.sin.a>1e-8))return empty;
  const {a,b,d:g}=q.sin,w=d.sigma?1/Math.hypot(1,a*d.sigma):0;
  const z=Math.hypot(g,b*w);
  if(z<=1e-7)return empty;
  const leak=r=>r?(g*r.yg+b*w*w*r.yv)/z:0;
  const velocity_bias_z=Math.abs(a*b*w*w/z)*d.bias;
  const shift=o.systematic*Math.hypot(leak(q.sin),leak(q.cos))+Math.abs(leak(q.thermal))+velocity_bias_z;
  return {expected_z:z,protected_z:Math.max(0,z-2*shift),correlation:b/Math.hypot(b,g),velocity_bias_z};
 }
 function fit(day,a,geo,o,h,f,d){
  const c=S.configure(design(o,d),h,f,7);
  return projections(O.build(day,a,geo,c.o,c.h),c.o);
 }
 // Invert exp(-n D(observed || lower)). Valid for independent, unequal
 // Bernoulli probabilities. The same draws may be paired across designs.
 function lower(k,n){
  if(!k)return 0;
  const p=k/n,limit=Math.log(36/.05)/n;
  let lo=0,hi=p;
  for(let i=0;i<55;i++){
   const u=(lo+hi)/2;
   const kl=p*Math.log(p/u)+(p===1?0:(1-p)*Math.log((1-p)/(1-u)));
   if(kl>limit)lo=u;else hi=u;
  }
  return lo;
 }
 const phase=a=>a.day<'2012-06'?'Primary':'Extended';
 const labels={base:'Starting · free',free:'Selected · free',best:'Selected design'};
 function summarize(rows,draws){
  const results=[];
  for(const population of ['Mission','Primary','Extended']){
   const items=rows.filter(a=>population==='Mission'||phase(a)===population);
   if(!items.length)continue;
   for(const [k,name] of Object.entries(labels)){
    const trials=items.length*draws,r={population,name,intervals:items.length,trials};
    for(const m of ['five','target','detect','power90']){
     const count=items.reduce((s,a)=>s+a[k+'_'+m],0);
     r[m+'_hits']=count;r[m+'_rate']=count/trials;r[m+'_lower']=lower(count,trials);
    }
    results.push(r);
   }
  }
  return results;
 }
 function scan(index,geo,o,h,notify=()=>{}){
  O.validate(o);
  const p=o.redshift,groups=candidates(o),arcs=O.windows(index,o),days=new Map(index.days.map(d=>[d.day,d]));
  if(!arcs.length)throw Error('No eligible intervals.');
  const target=5+O.powers[o.power],power90=5+O.powers[90],goal=o.mitigation.reliability/100;
  const train=S.random(o.seed^0x84abfa29),test=S.random(o.seed^0x375acd21),normal=P.random(o.seed^0xd194b421);
  const exposure=(a,next)=>S.forcing(o,h,a,Math.floor(next()*4294967296));
  const grid=groups.flat();
  for(const d of grid)Object.assign(d,{trials:arcs.length*p.training,five:0,target:0,margin:0});
  for(const [i,a] of arcs.entries()){
   if(i%10===0)notify('Searching '+grid.length+' designs · '+(i+1)+' / '+arcs.length);
   for(let j=0;j<p.training;j++){
    const f=exposure(a,train);
    for(const group of groups){
     const q=fit(days.get(a.day),a,geo,o,h,f,group[0]);
     for(const d of group){
      const z=score(q,o,d).protected_z;
      d.five+=Number(z>=5);d.target+=Number(z>=target);d.margin+=Math.min(z,target+1);
     }
    }
   }
  }
  grid.sort((a,b)=>b.target-a.target||b.five-a.five||Number(!!a.sigma)-Number(!!b.sigma)||b.sigma-a.sigma||b.margin-a.margin||a.id-b.id);
  const winner=grid[0],base=groups[0][0],free=groups[winner.group][0],cfg=design(o,winner),checks=[];
  for(const [i,a] of arcs.entries()){
   if(i%10===0)notify('Checking fresh exposures · '+(i+1)+' / '+arcs.length);
   const day=days.get(a.day);
   for(const k of Object.keys(labels))for(const m of ['five','target','detect','power90'])a[k+'_'+m]=0;
   for(let j=0;j<p.draws;j++){
    const f=exposure(a,test),q=fit(day,a,geo,o,h,f,winner),noise=normal();
    const values={base:score(winner.group?fit(day,a,geo,o,h,f,base):q,o,base),free:score(q,o,free),best:score(q,o,winner)};
    const row={key:a.key,draw:j+1,seed:f.seed,noise_z:noise,correlation:values.best.correlation,velocity_bias_z:values.best.velocity_bias_z};
    for(const [k,r] of Object.entries(values)){
     const z=r.protected_z;
     row[k+'_z']=z;
     a[k+'_five']+=Number(z>=5);a[k+'_target']+=Number(z>=target);a[k+'_power90']+=Number(z>=power90);
     a[k+'_detect']+=Number(z>0&&z+noise>=5);
    }
    checks.push(row);
   }
  }
  const validation=summarize(arcs,p.draws),selected=validation.filter(x=>x.name===labels.best);
  const met=selected.length===3&&selected.every(x=>Math.min(x.target_lower,x.detect_lower)>=goal);
  const verdict=met?'Reliability supported in both phases':'Reliability not established in both phases';
  const rows=arcs.map((a,i)=>{
   if(i%20===0)notify('Replaying selected design · '+(i+1)+' / '+arcs.length);
   const f=S.forcing(o,h,a),day=days.get(a.day),run=mask=>S.evaluate(day,a,geo,cfg,h,f,mask);
   const raw=run(0),all=run(7);
   return {...a,...all,before_z:raw.protected_z,before_samples:raw.samples,before_dose_Gy:raw.end_dose_Gy,before_resets:raw.reset_minutes};
  }).sort((a,b)=>b.protected_z-a.protected_z||b.expected_z-a.expected_z);
  const daily=[];
  for(const [day] of days){
   const items=rows.filter(r=>r.day===day);
   if(!items.length)continue;
   const trials=items.length*p.draws,rate=k=>items.reduce((s,r)=>s+r[k],0)/trials;
   daily.push({day,phase:phase(items[0]),intervals:items.length,trials,base:rate('base_target'),free:rate('free_target'),
    selected:rate('best_target'),detection:rate('best_detect')});
  }
  const prefixes=rows.reduce((s,a)=>s+a.minutes-8,0);
  const family=(node?require('./fusion'):Fusion).familyThreshold(prefixes*grid.length);
  return {method,rows,comparison:grid,selectedDesign:winner,validation,checks,daily,target,prefixes,family,verdict,met,
   geometry:O.geometryId,shadow:C.shadowId};
 }
 function inspect(day,a,geo,o,h,study,notify){
  const cfg=design(o,study.selectedDesign),detail=S.inspect(day,a,geo,cfg,h,notify);
  const q=fit(day,a,geo,o,h,S.forcing(o,h,a),study.selectedDesign);
  detail.calibration=[...new Set([0,.001,.01,.025,.05,.1,.15,.2,.25,.5,study.selectedDesign.sigma])].sort((a,b)=>a-b)
   .map(sigma=>({sigma,bias:sigma?o.redshift.bias:0,...score(q,o,{sigma,bias:sigma?o.redshift.bias:0})}));
  return detail;
 }
 return {defaults,fields,settings,validate,design,candidates,projections,score,lower,summarize,scan,inspect};
})();
if(typeof module==='object')module.exports=Redshift;
