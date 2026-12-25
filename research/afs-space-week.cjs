'use strict';
// Compare the same advanced receiver and orbit prior for all technologies.
const C=require('../dist/afs-corrections'),R=require('../dist/afs-reality'),G=require('../dist/afs-ranging'),S=require('../dist/afs-space');
(async()=>{
 let header=true;
 const intervals=process.argv[2]?[Number(process.argv[2])]:[300,120];
 for(const interval of intervals){
  if(![300,120].includes(interval))throw Error('Choose a 300 s or 120 s message interval.');
  for(let day=1;day<=7;day++){
   const r=await C.run({...C.defaults,...S.preset('frontier',R,G),interval,day});
   const {summary,space}=r.experiment.tracking;
   for(const s of [summary[0],...space.designs,summary.at(-1)]){
    const row={day,interval_s:interval,technology:s.technology||s.network,evidence:s.evidence||'Control',range_mm:s.range_mm,
     support:s.support||'None',cross_ranges:s.cross_ranges||0,ground_ranges:s.ground_ranges||0,earth_laser_ranges:s.earth_laser_ranges||0,
     lunar_laser_ranges:0,axis_rms_m:s.axis_rms_m,position_p95_m:s.p95_m,peak_m:s.peak_m,clock_p95_ps:s.clock_p95_ps,
     scheduled:s.scheduled,valid:s.fixes,archive_scheduled:s.archive_scheduled,cm_pct:s.cm_pct,archive_cm_pct:s.archive_cm_pct,cm_pass:s.cm_pass,
     lro_peak_field_delta_ps:r.lro.peak_difference_ps};
    if(header)console.log(Object.keys(row).join(','));
    header=false;console.log(Object.values(row).join(','));
   }
  }
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
