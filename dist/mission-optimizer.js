'use strict';
const MissionOptimizer=(()=>{
 const node=typeof module==='object',O=node?require('./optical'):Optical,S=node?require('./stabilization'):Stabilization;
 const groups=[['correction','authority','noise'],['dose','events'],['mount','damping']];
 const defaults={levels:2,training:2,draws:4,correction:99,authority:4,noise:.001,dose:10,events:10,mount:6,damping:.08};
 const fields={levels:['Levels per subsystem',2,3,1],training:['Search draws per interval',1,4,1],draws:['Validation draws per interval',1,16,1],
  ...Object.fromEntries(groups.flat().map(k=>[k,S.fields[k]]))};
 const method='Fixed design for both GRAIL phases. Optimize protected target crossings over paired search draws. Score separate validation draws with equal weight per interval. One-sided simultaneous Hoeffding lower bounds across three populations, three designs and three thresholds. These bounds apply to the pooled probability under independent simulated draws, not continuous operation or every interval. The ideal link retains clock, orbit, delay covariance, receiver floor, sample mismatch and nuisance terms.';
 function validate(o){
  const p=o.optimization;
  if(!o.mitigation||o.phase!=='both'||!p||Object.keys(p).length!==Object.keys(fields).length||
   Object.entries(fields).some(([k,[,lo,hi,int]])=>!Number.isFinite(p[k])||p[k]<lo||p[k]>hi||int&&!Number.isInteger(p[k])))
   throw Error('Choose both mission phases and valid design limits.');
 }
 function candidates(o){
  const p=o.optimization,n=p.levels,grid=[];
  for(let i=0;i<n**3;i++){
   const d={id:i+1};
   groups.forEach((keys,j)=>{
    const level=Math.floor(i/n**j)%n;
    d[['thermal','shield','mountLevel'][j]]=level+1;
    for(const k of keys)d[k]=level===0?o.mitigation[k]:level===n-1?p[k]:(p[k]+o.mitigation[k])/2;
   });
   grid.push(d);
  }
  return grid;
 }
 const design=(o,d)=>({...o,mitigation:{...o.mitigation,...Object.fromEntries(groups.flat().map(k=>[k,d[k]]))}});
 // Relax to an uninterrupted link with no acquisition offsets or systematic
 // leakage, and the minimum possible receiver noise. Any achievable data
 // set deletes observations and/or adds positive semidefinite error covariance.
 function ceiling(day,arc,geo,o){
  const {optimization,mitigation,environment,...settings}=o;
  const bare={...settings,step:0},b=O.build(day,arc,geo,bare);
  for(const x of b.data){
   x.locked=true;x.relock=false;x.link.received_pW=Infinity;
  }
  return O.fit(b,bare).z;
 }
 const phase=a=>a.day<'2012-06'?'Primary':'Extended';
 const thresholds=o=>({five:5,target:5+O.powers[o.power],power90:5+O.powers[90]});
 function bounds(k,n){
  return Math.max(0,k/n-Math.sqrt(Math.log(27/.05)/(2*n)));
 }
 function summarize(rows,threshold,draws){
  const summary=[];
  for(const population of ['Mission','Primary','Extended']){
   const list=rows.filter(a=>population==='Mission'||phase(a)===population);
   if(!list.length)continue;
   for(const [key,name] of [['raw','No mitigation'],['base','Starting design'],['best','Optimized']]){
    const n=list.length*draws,r={population,name,intervals:list.length,trials:n};
    for(const [metric,t] of Object.entries(threshold)){
     const k=list.reduce((sum,a)=>sum+a[key+'_'+metric],0);
     r[metric+'_hits']=k;r[metric+'_rate']=k/n;r[metric+'_lower']=bounds(k,n);
     r[metric+'_ceiling']=list.filter(a=>a.ideal_z>=t).length/list.length;
    }
    summary.push(r);
   }
  }
  return summary;
 }
 function scan(index,geo,o,h,notify=()=>{}){
  O.validate(o);
  const p=o.optimization,targets=thresholds(o),days=new Map(index.days.map(d=>[d.day,d]));
  const arcs=O.windows(index,o);
  if(!arcs.length)throw Error('No eligible GRAIL intervals.');
  const durations=[];
  for(const minutes of [...new Set([60,360,720,1440,o.minutes])].sort((a,b)=>a-b)){
   notify('Calculating ideal link · '+minutes+' min cap');
   const windows=minutes===o.minutes?arcs:O.windows(index,{...o,minutes});
   for(const a of windows)a.ideal_z=ceiling(days.get(a.day),a,geo,o);
   const count=t=>windows.filter(a=>a.ideal_z>=t).length;
   const required=Math.ceil(windows.length*o.mitigation.reliability/100);
   const z=windows.map(a=>a.ideal_z).sort((a,b)=>b-a)[required-1];
   durations.push({minutes,intervals:windows.length,five:count(5),target:count(targets.target),power90:count(targets.power90),
    required,minimum_gain:z?Math.max(1,targets.target/z):null});
  }
  const entries=candidates(o).map(d=>({o:design(o,d),d:{...d,trials:p.training*arcs.length,five:0,target:0,power90:0,margin:0}}));
  const train=S.random(o.seed^0x4f890bef),holdout=S.random(o.seed^0x8638fb43);
  const pair=(a,next)=>S.forcing(o,h,a,Math.floor(next()*4294967296));
  const viable=arcs.filter(a=>a.ideal_z>=5-1e-7);
  // Every screened interval contributes a known failure to all denominators.
  for(const [i,a] of viable.entries()){
   if(i%5===0)notify('Searching '+entries.length+' designs · '+(i+1)+' / '+viable.length+' viable intervals');
   for(let j=0;j<p.training;j++){
    const f=pair(a,train);
    for(const entry of entries){
     const z=S.evaluate(days.get(a.day),a,geo,entry.o,h,f,7).protected_z,d=entry.d;
     for(const [metric,t] of Object.entries(targets))d[metric]+=Number(z>=t);
     d.margin+=Math.min(z,targets.target+1);
    }
   }
  }
  entries.sort((a,b)=>b.d.target-a.d.target||b.d.five-a.d.five||b.d.margin-a.d.margin||a.d.id-b.d.id);
  const winner=entries[0],comparison=entries.map(x=>x.d),starting=entries.find(x=>x.d.id===1);
  const checks=[];
  for(const [i,a] of arcs.entries()){
   if(i%10===0)notify('Validating on fresh exposures · '+(i+1)+' / '+arcs.length);
   for(const k of ['raw','base','best'])for(const m of Object.keys(targets))a[k+'_'+m]=0;
   a.screened=a.ideal_z<5-1e-7;
   if(a.screened)continue;
   for(let j=0;j<p.draws;j++){
    const f=pair(a,holdout),day=days.get(a.day),run=(cfg,mask)=>S.evaluate(day,a,geo,cfg,h,f,mask).protected_z;
    const base=run(o,7),scores={raw:run(o,0),base,best:winner===starting?base:run(winner.o,7)};
    checks.push({key:a.key,draw:j+1,seed:f.seed,raw_z:scores.raw,base_z:base,best_z:scores.best});
    for(const [k,z] of Object.entries(scores)){
     if(z>a.ideal_z+1e-5)throw Error('Sensitivity exceeds the ideal-link check. Review the noise model.');
     for(const [m,t] of Object.entries(targets))a[k+'_'+m]+=Number(z>=t);
    }
   }
  }
  const validation=summarize(arcs,targets,p.draws),v=validation[2],goal=o.mitigation.reliability/100;
  const verdict=v.target_ceiling<goal?'Goal exceeds the ideal-link ceiling':v.target_lower>=goal?'Pooled goal met':'Pooled goal unproven';
  const reference=S.scan(index,geo,winner.o,h,msg=>notify('Selected design · '+msg)),byKey=new Map(arcs.map(a=>[a.key,a]));
  const rows=reference.rows.map(a=>({...a,...byKey.get(a.key)}));
  const daily=[];
  for(const [day] of days){
   const items=arcs.filter(a=>a.day===day);
   if(!items.length)continue;
   const n=items.length*p.draws,total=k=>items.reduce((s,a)=>s+a[k],0);
   daily.push({day,phase:phase(items[0]),intervals:items.length,trials:n,raw:total('raw_target')/n,base:total('base_target')/n,
    selected:total('best_target')/n,ideal:items.filter(a=>a.ideal_z>=targets.target).length/items.length});
  }
  return {...reference,rows,comparison,validation,daily,checks,durations,verdict,selectedDesign:winner.d,
   referenceComparison:reference.comparison,method:O.method+' '+method};
 }
 function inspect(day,a,geo,o,h,study,notify){
  return S.inspect(day,a,geo,design(o,study.selectedDesign),h,notify);
 }
 return {defaults,fields,validate,candidates,design,ceiling,scan,inspect,bounds,summarize,thresholds};
})();
if(typeof module==='object')module.exports=MissionOptimizer;
