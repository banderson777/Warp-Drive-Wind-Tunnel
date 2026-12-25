'use strict';
// Run all presets, or supply a preset name for a shorter reproduction.
const C=require('../dist/afs-corrections'),R=require('../dist/afs-reality'),F=require('../dist/afs-ranging');
(async()=>{
 let header=true;
 const keys=['baseline','precision','frontier'];
 if(process.argv[2]&&!keys.includes(process.argv[2]))throw Error('Unknown tracking preset.');
 for(const profile of process.argv[2]?[process.argv[2]]:keys){
  const preset=F.preset(profile,R);
  for(let day=1;day<=7;day++){
   const result=await C.run({...C.defaults,...preset,day});
   const f=result.experiment.tracking;
   for(const summary of f.summary){
    const row={profile,day,interval_s:result.config.interval,prior_mm:preset.noise.orbit_mm,...preset.tracking,
     ...summary,ground_ranges:summary.mask&1?f.totals.ground:0,cross_ranges:summary.mask&2?f.totals.cross:0,
     laser_ranges:summary.mask&4?f.totals.laser:0};
    if(header)console.log(Object.keys(row).join(','));
    header=false;console.log(Object.values(row).join(','));
   }
  }
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
