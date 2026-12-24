'use strict';
const Technology=(()=>{
 const node=typeof module==='object',C=node?require('./carrier'):Carrier;
 const sources={
  dsac:['Burt et al. · Nature (2021)','https://doi.org/10.1038/s41586-021-03571-7','The in-space short-term coefficient is estimated. The long-term flight measurements do not specify the one-hour flicker component.'],
  next:['JPL · DSAC-2 concept','https://science.nasa.gov/wp-content/uploads/2023/11/jpl-poster-2-lits-future.pdf','Prototype goal at one second. A daily stability goal does not measure the one-hour noise floor.'],
  yb:['Schioppo et al. · NIST','https://www.nist.gov/publications/ultra-stable-optical-clock-two-cold-atom-ensembles','Interleaved optical ensembles on Earth. Use the reported white-frequency coefficient. Space operation and holdover remain unverified.'],
  lro:['Mazarico et al. · LRO orbit reconstruction','https://www.sciencedirect.com/science/article/abs/pii/S0032063317301435','Typical radial overlap of 50 cm is a consistency measure. Using it as correlated radial uncertainty is a proxy.'],
  laser:['LRO surface retroreflectors · PSJ','https://doi.org/10.3847/PSJ/ae0e0b','Changes between orbit solutions are not absolute radial accuracy. The 1 mm scenario is an engineering assumption.'],
  lri:['JPL · GRACE-FO interferometer','https://gracefo.jpl.nasa.gov/laser-ranging-interferometer/','Precision in changes of intersatellite separation does not specify either satellite’s absolute lunar orbit.'],
  lsis:['NASA · LunaNet signal specification','https://www.nasa.gov/wp-content/uploads/2025/02/lunanet-signal-in-space-recommended-standard-augmented-forward-signal-vol-a.pdf','AFS-Q uses a 5.115 Mchip/s pilot at 2492.028 MHz. The waveform specification alone cannot establish receiver precision.'],
  pilot:['G. Landi · Receiver analysis, §3','https://www.politesi.polimi.it/retrieve/1d34bcdd-4b1d-42e4-9aa4-19e5eca1487d/2026_07_Landi_Executive%20Summary.pdf','Numerical tracking study. Use order-of-magnitude code jitter of 0.01 chip and the pilot thermal phase equation at 39 dB-Hz, 2 Hz bandwidth and 20 ms integration.'],
  nasa:['NASA · AFS performance assessment','https://ntrs.nasa.gov/citations/20260003089','Signal and spreading code analysis. No end-to-end lunar clock isolation result is assumed.']
 };
 const fields={
  adev_1s:['Clock σy · 1 s',1e-19,1e-11],adev_1h_floor:['Floor σy · 1 h',0,1e-13],
  radial_mm:['Radial · mm',0,1e4],radial_white_mm:['White radial · mm',0,1e4],
  speed_um_s:['Speed · µm/s',0,1e6],speed_white_um_s:['White speed · µm/s',0,1e6],
  code_um:['Code · µm',.01,1e7],phase_um:['Phase · µm',.01,1e5]
 };
 // Representative raw loop jitter and a deliberately optimistic independent
 // sample average. Successive PLL outputs are generally correlated.
 const code=299792458e6*.01/5115000,phase=C.wavelength*1000/(2*Math.PI)*Math.sqrt(2/10**3.9);
 function pilot(n){return {code_um:code/Math.sqrt(n),phase_um:phase/Math.sqrt(n)};}
 const catalog={
  clock:{
   dsac:['DSAC · flight estimate',{adev_1s:7e-13}],
   next:['DSAC-2 · design goal',{adev_1s:1e-13}],
   yb:['Yb optical · laboratory',{adev_1s:6e-17}]
  },
  orbit:{
   lro:['LRO · overlap proxy',{radial_mm:500}],
   concept:['Future orbit · hypothetical',{radial_mm:1}]
  },
  receiver:{
   loop:['AFS-Q · loop model',pilot(1)],
   avg:['AFS-Q · ideal 60 s average',pilot(3000)]
  }
 };
 const groups=Object.keys(catalog),names=Object.keys(fields);
 const defaults={clock:'yb',orbit:'lro',receiver:'avg',...catalog.clock.yb[1],...catalog.orbit.lro[1],
  ...catalog.receiver.avg[1],adev_1h_floor:2e-18,radial_white_mm:.0006666666666666666,speed_um_s:300,speed_white_um_s:1};
 function validate(t){
  if(!t||Object.keys(t).length!==names.length+groups.length||
   names.some(k=>!Number.isFinite(t[k])||t[k]<fields[k][1]||t[k]>fields[k][2])||
   groups.some(g=>t[g]!=='custom'&&(!Object.hasOwn(catalog[g],t[g])||typeof t[g]!=='string'||
    Object.entries(catalog[g][t[g]][1]).some(([k,v])=>Math.abs(t[k]-v)>v*1e-10))))
    throw Error('Check technology values and preset selection.');
 }
 // Transform the independent code and carrier variances into the range
 // variance v*w/(v+w) and phase-minus-code prior variance v²/(v+w).
 function variances(code_um,phase_um){
  const v=(code_um/1000)**2,w=(phase_um/1000)**2;
  return [v*w/(v+w),v*v/(v+w)];
 }
 function run(env,arc,t,R,trace){
  const p=env.p,base=variances(p.afs*1000,p.carrier.phase*C.wavelength);
  const [r,a]=variances(t.code_um,t.phase_um);
  const changed={...p,adev:t.adev_1s,velocity:t.speed_white_um_s,radial:t.radial_white_mm,
   effects:{...p.effects,floor:t.adev_1h_floor,orbit:t.radial_mm,speed:t.speed_um_s}};
  const sim=R.prepare(changed,env.design.slice(arc.from,arc.to));
  // Retain the original starting epoch so mid-arc nuisance terms are rebased.
  sim.design=env.design;
  return R.forecast(sim,{...R.base,rangeVariance:r/base[0],offsetVariance:a/base[1]},arc.from,arc.to,trace);
 }
 function assess(env,arc,t,R,target){
  const tr=[],z=run(env,arc,t,R,tr);
  const first=level=>{const i=tr.findIndex(v=>v>=level);return i<0?null:i;};
  const perfect={...t,adev_1s:0,adev_1h_floor:0,radial_mm:0,radial_white_mm:0,speed_um_s:0,speed_white_um_s:0};
  return {technology_z:z,receiver_ceiling_z:run(env,arc,perfect,R),technology_5min:first(5),technology_target_min:first(target)};
 }
 function compare(env,detail,t,R,target){
  const {arc}=detail,candidate=R.physical(env.p,R.scales(env.p.requirements));
  const score=(o,tr)=>run(env,arc,o,R,tr);
  const rows=[];
  function row(group,label,x){
   const z=score(x);
   rows.push({group,label,expected_z:z,meets_5:z>=5,meets_target:z>=target,...Object.fromEntries(names.map(k=>[k,x[k]]))});
  }
  row('System','Selected combination',t);
  row('System','Design candidate',candidate);
  for(const [g,items] of Object.entries(catalog))for(const [label,profile] of Object.values(items))row(g,label,{...candidate,...profile});
  // Independent limits, unlike the linked groups in the design view.
  const limits=names.map(k=>{
   const max=fields[k][2],min=fields[k][1],cache=new Map();
   const test=x=>{if(!cache.has(x))cache.set(x,score({...candidate,[k]:x}));return cache.get(x);};
   function bound(level){
    let lo=min||max*1e-12,hi=max;
    if(test(hi)>=level)return [hi,'at least'];
    if(test(lo)<level)return [null,'below scan or unreachable'];
    for(let i=0;i<18;i++){
     const mid=Math.sqrt(lo*hi);
     if(test(mid)>=level)lo=mid;else hi=mid;
    }
    return [lo,'limit'];
   }
   const [five,status5]=bound(5),[limit,status]=bound(target);
   return {field:k,selected:t[k],design:candidate[k],isolated_z:test(t[k]),limit_5:five,status_5:status5,
    limit_target:limit,status_target:status,ratio:status==='limit'?t[k]/limit:null};
  });
  const tr=[];score(t,tr);
  detail.curve.forEach((v,i)=>v.technology_z=tr[i]);
  return {rows,limits,sources,assumptions:'Only named benchmark fields replace design values. Clock floor, white radial and both speed errors are hypotheses. External tracking supplies no measurements to the filter. Ideal averaging assumes 3000 independent samples. No technology combination here has been validated in lunar flight.'};
 }
 return {catalog,defaults,fields,groups,names,sources,validate,variances,run,assess,compare};
})();
if(typeof module==='object')module.exports=Technology;
