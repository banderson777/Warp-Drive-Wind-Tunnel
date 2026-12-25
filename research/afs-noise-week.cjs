'use strict';
// Each day shares the same archived reference, random streams and message trials across profiles.
const C=require('../dist/afs-corrections'),R=require('../dist/afs-reality');
(async()=>{
 let header=true;
 for(let day=1;day<=7;day++){
  const scenarios={};
  const r=await C.run({...C.defaults,day,noise:R.defaults},()=>{},simulate=>{
   for(const key of ['precise','stretch'])scenarios[key]=simulate({...R.defaults,...R.profiles[key]});
  });
  for(const [profile,e] of Object.entries({baseline:r.experiment,...scenarios})){
   for(const s of e.sweep){
    const row={day,profile,...s};
    if(s.interval_s===300)Object.assign(row,e.components_p95_m);
    else for(const k of Object.keys(e.components_p95_m))row[k]=null;
    row.instant_p95_m=s.interval_s===300?e.instant.p95_m:null;
    if(header)console.log(Object.keys(row).map(k=>Object.hasOwn(e.components_p95_m,k)?k+'_p95_m':k).join(','));
    header=false;console.log(Object.values(row).join(','));
   }
  }
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
