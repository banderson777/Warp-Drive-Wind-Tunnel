'use strict';
const AFSImpact=(()=>{
 // Pearson r is descriptive. Closely spaced epochs are not independent measurements.
 function correlation(pairs){
  if(pairs.length<3)return null;
  const n=pairs.length,x=pairs.reduce((s,v)=>s+v[0],0)/n,y=pairs.reduce((s,v)=>s+v[1],0)/n;
  let xx=0,yy=0,xy=0;
  for(const [a,b] of pairs){xx+=(a-x)**2;yy+=(b-y)**2;xy+=(a-x)*(b-y);}
  return xx&&yy?Math.max(-1,Math.min(1,xy/Math.sqrt(xx*yy))):null;
 }
 function analyze(rows,samples=[]){
  const pairs=[],matches=[];
  let peak=0,peakPosition=null,peakRate=0,maxInterval=0;
  for(const [i,r] of rows.entries()){
   peak=Math.max(peak,Math.abs(r.rover_vs_start_ps));peakRate=Math.max(peakRate,Math.abs(r.local_rate_ps_day));
   if(i)maxInterval=Math.max(maxInterval,r.time_s-rows[i-1].time_s);
   if(r.frozen_position_delta_m!=null){
    pairs.push([r.delta_potential_J_kg,r.clock_ns]);
    peakPosition=Math.max(peakPosition||0,r.frozen_position_delta_m);
   }
  }
  let j=0;
  for(const [t,ns,m] of samples){
   if(t<Date.parse(rows[0].utc)||t>Date.parse(rows.at(-1).utc))continue;
   while(j+1<rows.length&&Date.parse(rows[j+1].utc)<=t)j++;
   const a=rows[j],b=t===Date.parse(a.utc)?a:rows[j+1];
   if(a.clock_ns==null||b.clock_ns==null||a.pdop==null||b.pdop==null)continue;
   const f=a===b?0:(t-Date.parse(a.utc))/(Date.parse(b.utc)-Date.parse(a.utc));
   const interp=k=>a[k]+(b[k]-a[k])*f;
   const predicted=interp('clock_ns'),position=interp('position_m');
   matches.push({utc:new Date(t).toISOString(),distance_km:interp('distance_km'),delta_potential_J_kg:interp('delta_potential_J_kg'),
    clock_observed_ns:ns,clock_model_ns:predicted,clock_residual_ns:ns-predicted,
    position_observed_m:m,position_model_m:position,position_residual_m:m-position,bracket_s:b.time_s-a.time_s});
  }
  const rms=k=>matches.length?Math.sqrt(matches.reduce((s,v)=>s+v[k]**2,0)/matches.length):null;
  return {peak_gravity_ps:peak,peak_rate_ps_day:peakRate,peak_position_change_m:peakPosition,max_interval_s:maxInterval,
   model_r:correlation(pairs),model_n:pairs.length,observation_count:samples.length,matches,
   residual_r:correlation(matches.map(m=>[m.delta_potential_J_kg,m.clock_residual_ns])),
   clock_residual_rms_ns:rms('clock_residual_ns'),position_residual_rms_m:rms('position_residual_m')};
 }
 return {analyze,correlation};
})();
if(typeof module==='object')module.exports=AFSImpact;
