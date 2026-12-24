'use strict';
const Requirements=(()=>{
 const node=typeof module==='object',P=node?require('./precision'):Precision,joint=()=>node?require('./joint-filter'):JointFilter;
 const E=node?require('./error-study'):ErrorStudy,C=node?require('./carrier'):Carrier;
 const fusion=()=>node?require('./fusion'):Fusion;
 const technology=()=>node?require('./technology'):Technology;
 const keys=['clock','floor','radial','speed','ranging'];
 const defaults={clock:1,floor:1,radial:150,speed:1,ranging:150,minutes:1440,power:90};
 const normal={50:0,80:.841621234,90:1.281551566,95:1.644853627,99:2.326347874};
 const goal=d=>5+normal[d.power];
 function validate(d){
  if(d?.technology!==undefined)technology().validate(d.technology);
  if(d?.fusion!==undefined){
   if(!d.technology)throw Error('Select a clock and receiver for the joint test.');
   fusion().validate(d.fusion);
  }
  if(!d||Object.keys(d).length!==(d.fusion?9:d.technology?8:7)||keys.some(k=>!Number.isFinite(d[k])||d[k]<.001||d[k]>1e6)||
   !Number.isInteger(d.minutes)||d.minutes<10||d.minutes>1440||!Number.isInteger(d.power)||!Object.hasOwn(normal,d.power))throw Error('Check the AFS requirements inputs.');
  return d;
 }
 const base={clock:1,floor:1,radial:1,speed:1,ranging:1};
 const ideal={clock:0,floor:0,radial:0,speed:0,ranging:1};
 const scales=d=>Object.fromEntries(keys.map(k=>[k,1/d[k]]));
 function physical(p,x){
  const e=p.effects;
  return {adev_1s:p.adev*x.clock,adev_1h_floor:e.floor*x.floor,radial_mm:e.orbit*x.radial,
   radial_white_mm:p.radial*x.radial,speed_um_s:e.speed*x.speed,speed_white_um_s:p.velocity*x.speed,
   code_um:p.afs*x.ranging*1000,phase_um:C.wavelength*p.carrier.phase*x.ranging};
 }
 function prepare(p,design){
  const q=E.model(p.effects),noise=P.noise(p);
  let slots=0;
  for(const r of design)for(const t of r.range?.align||[])slots=Math.max(slots,t.slot-9);
  return {p,noise,q,slots,design};
 }
 function estimator(env,x){
  const {p,noise,q,slots}=env,e=p.effects;
  const inc={q:(noise.clock*x.clock)**2+(noise.height*x.radial)**2+(noise.velocity*x.speed)**2};
  const variance=[0,(e.orbit*x.radial)**2*(1+e.rho)/2,2*(e.orbit*x.radial)**2*(1-e.rho),
    2*(e.speed*x.speed)**2*(1-e.rho),...Array(6).fill(q.qFloor*x.floor**2)];
  const decay=[1,q.decay[0],q.decay[0],q.decay[0],...q.decay.slice(1)];
  return joint().filter(0,variance,decay,inc,p.filter,slots);
 }
 // Reuse the AFS-only covariance and nuisance fit. For a forecast, no
 // observed signal enters the filter. Keep the simulated slip/lock schedule.
 function forecast(env,x,from,to,trace=null){
  const fn=estimator(env,x),s=env.design,r2=x.ranging*x.ranging;
  let z=0,start=null;
  for(let i=from;i<to;i++){
   const t=s[i],first=i===from||t.first;
   if(first)start=t;
   const a=t.range;
   const m=t.model.slice();
   if(from>0){
    m[1]=(t.tdb-start.tdb)/3600;m[2]=m[1]**2;
    for(let j=3;j<m.length;j++)m[j]-=start.model[j];
   }
   const range=a?{terms:a.terms,mean:a.mean,diff:a.diff,value:a.value==null?null:0,r:(a.r||0)*(x.rangeVariance??r2),
    align:a.align.map(b=>({slot:b.slot,value:0,reset:b.reset||first,r:b.r*(x.offsetVariance??r2)}))}:null;
   const v=fn(first,null,false,0,m,range,true);
   z=v.se==null?0:1/v.se;
   if(!Number.isFinite(z))throw Error('The requested precision exceeds numerical resolution.');
   if(trace)trace.push(i-from>=9?z:0);
  }
  return z;
 }
 function spans(s,cap){
  const arcs=[];
  for(let i=0;i<s.length;){
   if(s[i].range?.value==null){i++;continue;}
   let j=i+1;
   while(j<s.length&&!s[j].first&&s[j].tdb-s[j-1].tdb===60&&s[j].range?.value!=null)j++;
   for(let k=i;k+10<=j;k+=cap+1)arcs.push({from:k,to:Math.min(j,k+cap+1)});
   i=j;
  }
  return arcs;
 }
 function thresholds(env,arc){
  const p=env.p,x=scales(p.requirements),target=goal(p.requirements);
  const {from,to}=arc;
  const reference=physical(p,base),candidate=physical(p,x);
  const fields={clock:['adev_1s'],floor:['adev_1h_floor'],radial:['radial_mm','radial_white_mm'],speed:['speed_um_s','speed_white_um_s'],ranging:['code_um','phase_um']};
  const limits=[];
  for(const k of keys){
   const cache=new Map([[x[k],arc.candidate_z]]);
   function score(v){
    if(!cache.has(v))cache.set(v,forecast(env,{...x,[k]:v},from,to));
    return cache.get(v);
   }
   // The covariance is the sum of independent positive semidefinite
   // components. Refit all nuisance terms at every bisection step.
   function solve(t){
    if(fields[k].every(f=>!reference[f]))return {factor:null,status:'disabled'};
    let lo=1e-6,hi=1e3;
    if(score(lo)<t)return {factor:null,status:'out of reach'};
    if(score(hi)>=t)return {factor:hi,status:'at least'};
    for(let i=0;i<17;i++){
     const mid=Math.sqrt(lo*hi);
     if(score(mid)>=t)lo=mid;else hi=mid;
    }
    return {factor:lo,status:'limit'};
   }
   const a=solve(5),b=solve(target);
   for(const name of fields[k])limits.push({name,group:k,reference:reference[name],candidate:candidate[name],
    limit_5:a.factor===null?null:a.factor*reference[name],status_5:a.status,
    limit_power:b.factor===null?null:b.factor*reference[name],status_power:b.status});
  }
  const z=[],nom=[],ceiling=[];
  forecast(env,x,from,to,z);forecast(env,base,from,to,nom);forecast(env,ideal,from,to,ceiling);
  const curve=z.map((candidate_z,i)=>({elapsed_min:i,utc_minute:env.design[from+i].minute,
   candidate_z,reference_z:nom[i],ideal_z:ceiling[i]}));
  const tests=[['Reference',base],['Ideal clocks and orbits',ideal],
   ['Only ranging improved',{...base,ranging:x.ranging}],['Only orbit improved',{...base,radial:x.radial,speed:x.speed}],
   ['Only clocks improved',{...base,clock:x.clock,floor:x.floor}],['Candidate',x]];
  const cases=tests.map(([name,y])=>({name,expected_z:forecast(env,y,from,to),...physical(p,y)}));
  // Scale radial uncertainty and code/phase noise together relative to
  // the reference, leaving clock and speed at the candidate settings.
  const shared=new Map();
  function joint(t){
   const test=f=>{
    if(!shared.has(f))shared.set(f,forecast(env,{...x,radial:1/f,ranging:1/f},from,to));
    return shared.get(f);
   };
   let lo=1,hi=1e6;
   if(test(lo)>=t)return 1;
   if(test(hi)<t)return null;
   for(let i=0;i<19;i++){
    const mid=Math.sqrt(lo*hi);
    if(test(mid)>=t)hi=mid;else lo=mid;
   }
   return hi;
  }
  return {arc,limits,curve,cases,joint_5:joint(5),joint_power:joint(target)};
 }
 function confirm(p,s,gain,study){
  if(!study?.detail||p.requirements.fusion)return;
  const {arc}=study.detail,rows=s.slice(arc.from,arc.to),d=p.requirements,e=p.effects;
  // Generate fresh AFS samples with the proposed noise settings.
  // No information is pooled across these Monte Carlo repetitions.
  const {requirements,...source}=p;
  const candidate={...source,adev:p.adev/d.clock,velocity:p.velocity/d.speed,radial:p.radial/d.radial,afs:p.afs/d.ranging,
   effects:{...e,orbit:e.orbit/d.radial,speed:e.speed/d.speed,floor:e.floor/d.floor},
   carrier:{...p.carrier,phase:p.carrier.phase/d.ranging},filter:{...p.filter,scale:1}};
  const key=(rows[0][6]+971)>>>0;
  const test=joint().run(rows,candidate,gain,key,null,p.filter.trials).isolation;
  const a=test.rows[2];
  study.detail.check={key,trials:a.tested,estimable:a.estimable,hits:a.hits,null_hits:a.null_hits,
    scale_rmse:a.scale_rmse,mean_sigma:a.mean_sigma,results:test.trials[2]};
 }
 function analyze(p,design,selected){
  const env=prepare(p,design),d=p.requirements,x=scales(d),target=goal(d);
  if(d.fusion)return fusion().analyze(env,spans(design,d.minutes),selected,target);
  const arcs=spans(design,d.minutes).map(({from,to})=>{
   const tr=[],z=forecast(env,x,from,to,tr);
   const first=t=>{const i=tr.findIndex(v=>v>=t);return i<0?null:i;};
   return {...(d.technology?technology().assess(env,{from,to},d.technology,{prepare,forecast,base},target):{}),from,to,start:design[from].minute,end:design[to-1].minute,minutes:to-from-1,
    reference_z:forecast(env,base,from,to),ideal_z:forecast(env,ideal,from,to),candidate_z:z,first_5min:first(5),first_target_min:first(target)};
  });
  const top=arcs.slice().sort((a,b)=>b.candidate_z-a.candidate_z)[0];
  const daily_ideal=forecast(env,ideal,0,design.length),daily_candidate=forecast(env,x,0,design.length);
  const detail=selected&&top?.candidate_z>0?thresholds(env,top):null;
  if(detail&&d.technology)detail.technology=technology().compare(env,detail,d.technology,{prepare,forecast,base,physical,scales},target);
  return {arcs,daily_ideal,daily_candidate,detail};
 }
 function pool(daily,p){
  const all=daily.flatMap(d=>d.isolation.requirements.arcs.map(r=>({...r,day:d.day,hour:d.hour,hours:d.hours}))).sort((a,b)=>b.candidate_z-a.candidate_z);
  if(p.requirements.fusion)return fusion().pool(all,goal(p.requirements),p.requirements.fusion);
  const pooled=k=>Math.sqrt(daily.reduce((s,d)=>s+d.isolation.requirements[k]**2,0));
  const fastest=k=>all.filter(t=>t[k]!=null).sort((a,b)=>a[k]-b[k])[0]||null;
  const peak=k=>all.reduce((v,r)=>Math.max(v,r[k]),0);
  const tech=p.requirements.technology?{technology:{peak:peak('technology_z'),ceiling:peak('receiver_ceiling_z'),
   meets5:all.filter(x=>x.technology_5min!=null).length,meetsPower:all.filter(x=>x.technology_target_min!=null).length,
   fastest:fastest('technology_target_min')}}:{};
  return {...tech,all,fastest5:fastest('first_5min'),fastestPower:fastest('first_target_min'),target:goal(p.requirements),
   reference:physical(p,base),candidate:physical(p,scales(p.requirements)),peak_ideal:peak('ideal_z'),peak_reference:peak('reference_z'),
   meets5:all.filter(r=>r.first_5min!=null).length,meetsPower:all.filter(r=>r.first_target_min!=null).length,
   method:'Expected AFS-only unit gravity scale divided by its formal error. The geometry and detected slips are held fixed. Continuous runs restart at gaps, loss of contrast, arc changes or the coherence cap. Daily pooling assumes independent days. Limits vary one error group at a time.',
   pooled_ideal:pooled('daily_ideal'),pooled_candidate:pooled('daily_candidate')};
 }
 return {keys,confirm,thresholds,defaults,validate,analyze,pool,forecast,base,ideal,scales,prepare,goal,physical,spans};
})();
if(typeof module==='object')module.exports=Requirements;
