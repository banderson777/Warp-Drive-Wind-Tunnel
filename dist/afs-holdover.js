'use strict';
const ClockStudy=(()=>{
 const node=typeof module==='object',L=node?require('./lunar'):Lunar,M=node?require('./afs-rf'):AFSRF;
 const ns=L.C*1e-9,finite=Number.isFinite,round=x=>+x.toPrecision(10);
 const types={other:'Other / unspecified',gpsdo:'GPSDO · quartz','gps-rb':'GPSDO · rubidium',rubidium:'Rubidium',cesium:'Cesium'};
 // User-editable examples only. No manufacturer performance is implied.
 const profiles={
  gpsdo:[.12,.035,1.3,300],'gps-rb':[.009,.002,.5,180],
  rubidium:[.018,.004,.6,240],cesium:[.0015,.00005,.25,120]
 };
 function requireValue(ok,msg='Invalid clock study.'){if(!ok)throw Error(msg);}
 function validateTrial(v){
  requireValue(v&&Object.hasOwn(profiles,v.type)&&Number.isInteger(v.outage)&&v.outage>=60&&v.outage<=604800&&
    [v.rate,v.aging,v.jitter,v.recovery].every(finite)&&Math.abs(v.rate)<=1000&&Math.abs(v.aging)<=100&&
    v.jitter>=0&&v.jitter<=10000&&v.recovery>=1&&v.recovery<=86400,'Check trial settings. Use a 60–604800 s outage, ±1000 ppb, ±100 ppb/day, 0–10000 ns noise and 1–86400 s recovery constant.');
 }
 function trial(v,analyze){
  validateTrial(v);
  const start=600,end=start+v.outage,n=end+3600;
  const x=new Float64Array(n);
  let seed=2307;
  const uniform=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)+.5)/4294967296;
  for(let i=0;i<n;i++){
   const t=Math.max(0,Math.min(v.outage,i-start+1)),after=Math.max(0,i-end+1);
   const noise=Math.sqrt(-2*Math.log(uniform()))*Math.cos(2*Math.PI*uniform());
   x[i]=(v.rate*t+.5*v.aging*t*t/86400)*Math.exp(-after/v.recovery)+v.jitter*noise;
  }
  return analyze({source:'demo',kind:'pps',clock_type:v.type,radio:'Model',clock:types[v.type].replace(' · ',' '),
   standard:'Ideal external PPS',utc:new Date().toISOString(),hz:1e7,trial:v,
   events:{start,end,relock:null,origin:'demo'}},x,1);
 }
 function slope(x,a,b,dt){
  const mid=(a+b-1)/2;
  let sum=0,m=0;
  for(let i=a;i<b;i++){sum+=(i-mid)*(x[i]-x[a]);m+=(i-mid)**2;}
  return m?round(sum/m/dt):null;
 }
 function summarize(x,dt,info){
  const n=x.length,e=info.events,marked=e?.start!=null;
  const start=marked?e.start:0,end=marked?e.end??n:n,relock=marked?e.relock??null:null;
  requireValue(!marked||Number.isInteger(start)&&start>=8&&Number.isInteger(end)&&end<=n&&end-start>=8&&
    (relock===null||Number.isInteger(relock)&&relock>end&&relock<n),
    'Provide at least eight locked and eight holdover samples, followed by any recovery and relock markers in order.');
  // An independent tone leading the receiver has the opposite sign to local clock error.
  const sign=info.kind==='cw'?-1:1,origin=marked?start-1:0;
  const error=i=>sign*(x[i]-x[origin]),count=end-start,blocks=Math.min(96,count);
  let sum=0,peak=0,peakAt=start;
  const envelope=[];
  for(let j=0;j<blocks;j++){
   let largest=0;
   for(let i=start+Math.floor(j*count/blocks);i<start+Math.floor((j+1)*count/blocks);i++){
    const q=error(i);
    if(Math.abs(q)>Math.abs(largest))largest=q;
    if(Math.abs(q)>peak){peak=Math.abs(q);peakAt=i;}
    sum+=q*q;
   }
   envelope.push(round(largest));
  }
  const pre=marked?round(sign*slope(x,0,start,dt)):null;
  let postPeak=null;
  const recovery=[];
  const after=n-end,groups=Math.min(40,after);
  for(let j=0;j<groups;j++){
   let maximum=0;
   for(let i=end+Math.floor(j*after/groups);i<end+Math.floor((j+1)*after/groups);i++)maximum=Math.max(maximum,Math.abs(error(i)));
   recovery.push(round(maximum));
  }
  if(relock!=null){
   postPeak=0;for(let i=relock;i<n;i++)postPeak=Math.max(postPeak,Math.abs(error(i)));
  }
  const trace=[];
  for(const [a,b,bins] of [[0,start,12],[start,end,72],[end,n,20]]){
   const size=Math.min(bins,b-a);
   for(let j=0;j<size;j++){
    const i=a+(size===1?0:Math.round(j*(b-a-1)/(size-1)));
    trace.push([i,round(error(i))]);
   }
  }
  return {origin:marked?e.origin:'record',start,end,relock,pre_ppb:pre,slope_ppb:round(sign*slope(x,start,end,dt)),
   rms_ns:round(Math.sqrt(sum/count)),peak_ns:round(peak),peak_index:peakAt,final_ns:round(error(end-1)),
   excess_ns:marked?round(error(end-1)-pre*count*dt):null,post_peak_ns:postPeak===null?null:round(postPeak),
   recovery_end_ns:end<n?round(error(n-1)):null,envelope,recovery,trace};
 }
 function validateRun(r){
  requireValue(Object.hasOwn(types,r.clock_type??'other'));
  if(r.trial){validateTrial(r.trial);requireValue(r.source==='demo'&&r.trial.type===r.clock_type);}
  const h=r.timing;
  if(h==null)return; // Comparisons exported before holdover support lack raw-window statistics.
  const {start,end,relock}=h;
  requireValue(['record','demo','operator','instrument'].includes(h.origin)&&
   Number.isInteger(start)&&Number.isInteger(end)&&start>=0&&end<=r.n&&end-start>=8&&
   (start===0?h.origin==='record'&&end===r.n:start>=8&&h.origin!=='record')&&
   (relock===null||Number.isInteger(relock)&&relock>end&&relock<r.n)&&
   (h.origin!=='demo'||r.source==='demo')&&
   [h.rms_ns,h.peak_ns,h.final_ns,h.slope_ppb].every(finite)&&h.rms_ns>=0&&h.peak_ns>=h.rms_ns&&
   Number.isInteger(h.peak_index)&&h.peak_index>=start&&h.peak_index<end&&
   [h.pre_ppb,h.excess_ns,h.post_peak_ns,h.recovery_end_ns].every(v=>v===null||finite(v))&&
   Array.isArray(h.envelope)&&h.envelope.length===Math.min(96,end-start)&&h.envelope.every(finite)&&
   Math.max(...h.envelope.map(Math.abs))===h.peak_ns&&
   Array.isArray(h.recovery)&&h.recovery.length===Math.min(40,r.n-end)&&h.recovery.every(z=>finite(z)&&z>=0)&&
   Array.isArray(h.trace)&&h.trace.length>1&&h.trace.length<=104&&h.trace.every((p,i)=>Array.isArray(p)&&p.length===2&&
    Number.isInteger(p[0])&&p[0]>=0&&p[0]<r.n&&(!i||p[0]>h.trace[i-1][0])&&finite(p[1])),'Invalid holdover evidence.');
 }
 function defaults(model=M.defaults){
  const m={};for(const k of ['lat','lon','height','orbit','count','mask','unhealthy','degree','perturb','minutes','frame'])m[k]=model[k];
  return {model:m,role:'transmitter',prn:0,time_ns:100,position_m:10};
 }
 function validate(v){
  requireValue(v&&v.model&&Object.keys(defaults().model).every(k=>Object.hasOwn(v.model,k))&&
    ['receiver','transmitter','shared'].includes(v.role)&&Number.isInteger(v.prn)&&v.prn>=0&&v.prn<=8&&
    [v.time_ns,v.position_m].every(x=>finite(x)&&x>0&&x<=1e10),'Choose a clock role and positive time and position limits.');
  M.validate({...M.defaults,...v.model});
 }
 function geometry(v){
  validate(v);
  const m={...M.defaults,...v.model,orbitFix:true},g=M.geometry(m,true,true);
  const links=g.links.filter(l=>l.msg.healthy&&l.elevation_deg>=m.mask);
  const prn=v.prn||links[0]?.id||null;
  const units=links.map(l=>{
   const u=l.msg.xyz.map((x,i)=>(x-g.receiver[i])/l.range_m);
   const dot=a=>-u.reduce((s,x,i)=>s+x*a[i],0);
   const k=v.role==='receiver'?1:v.role==='shared'||l.id===prn?-1:0;
   return {h:[dot(g.a.east),dot(g.a.north),dot(g.a.u),1],bias_m:ns*k,rr_m_s:0,clean_m:0,raw_m:0};
  });
  const missing=v.role==='transmitter'&&!links.some(l=>l.id===prn);
  const fit=missing?null:L.solve(units);
  const common=v.role!=='transmitter';
  return {ids:links.map(l=>l.id),prn:v.role==='transmitter'?prn:null,pass_s:g.pass_s,
    issue:missing?'Selected PRN is masked or unhealthy':!fit?'Need four independent healthy links':'',
    pdop:fit?.pdop??null,clock_gain:!fit?null:common?(v.role==='receiver'?1:-1):fit.clock_ns,
    meters_per_ns:!fit?null:common?0:fit.position_m,
    enu_per_ns:!fit?null:common?[0,0,0]:[fit.east_m,fit.north_m,fit.up_m]};
 }

 function project(r,v,g){
  const h=r.timing;
  if(!h||r.kind==='code')return {status:'NO CLOCK DATA'};
  const ok=!g.issue,scale=g.meters_per_ns,dt=r.dt;
  const anchor=h.start?h.start-1:0;
  const bound=ok&&scale>0?Math.min(v.time_ns,v.position_m/scale):v.time_ns;
  const i=h.envelope.findIndex(x=>Math.abs(x)>bound),n=h.end-h.start,bins=h.envelope.length;
  const interval=i<0?null:[Math.floor(n*i/bins)+h.start-anchor,Math.floor(n*(i+1)/bins)-1+h.start-anchor].map(k=>round(k*dt));
  const timeOK=h.peak_ns<=v.time_ns,positionOK=ok?scale*h.peak_ns<=v.position_m:null;
  const conversion=(gain,x)=>ok?round(gain*x):null;
  const after=r.n-h.end;
  let lastBad=-1;
  h.recovery.forEach((p,j)=>{if(p>bound)lastBad=j;});
  const back=after?Math.floor((lastBad+1)*after/h.recovery.length):0;
  const withinBy=after-back>=10?round(back*dt):null;
  return {status:!ok?'NO FIX':!h.peak_ns?'UNRESOLVED':timeOK&&positionOK?'WITHIN':'EXCEEDS',timeOK,positionOK,within_by_s:withinBy,
   window:h.start?'holdover':'full record',start_s:round(h.start*dt),span_s:round((h.end-1-anchor)*dt),
   restored_s:h.end<r.n?round(h.end*dt):null,relock_delay_s:h.relock===null?null:round((h.relock-h.end)*dt),
   first_breach_s:interval,range_rms_m:round(ns*h.rms_ns),range_peak_m:round(ns*h.peak_ns),
   clock_rms_ns:conversion(Math.abs(g.clock_gain),h.rms_ns),clock_peak_ns:conversion(Math.abs(g.clock_gain),h.peak_ns),
   clock_final_ns:conversion(g.clock_gain,h.final_ns),position_rms_m:conversion(scale,h.rms_ns),
   position_peak_m:conversion(scale,h.peak_ns),enu_final_m:g.enu_per_ns?.map(x=>round(x*h.final_ns))??null};
 }
 function report(study){
  const settings=study.impact||defaults(),geo=geometry(settings);
  return {settings,geometry:geo,results:study.runs.map(r=>project(r,settings,geo))};
 }
 return {types,profiles,trial,summarize,validateRun,defaults,validate,geometry,project,report};
})();
if(typeof module==='object')module.exports=ClockStudy;
