'use strict';
// Run from the repository root. Outputs one row per target, method and replay day.
const C=require('../dist/afs-corrections');
(async()=>{
 let header=true;
 const daily=[];
 for(let day=1;day<=7;day++){
  const r=await C.run({...C.defaults,day});
  daily.push(r.sweep);
  for(const g of r.guidance){
   const row={date_utc:'2012-04-0'+day,epochs:r.epochs,fixes:r.fixes,archive_assisted:r.hybrid,...g};
   if(header)console.log(Object.keys(row).join(','));
   header=false;
   console.log(Object.values(row).join(','));
  }
 }
 // Intersect actual passes. Sampling and geometry can make the sweep non-monotonic.
 for(const order of [0,1,2])for(const unit of ['m','cm']){
  const index=daily[0].findLastIndex((v,j)=>v.order===order&&daily.every(a=>a[j][unit+'_pass']));
  if(index<0)continue;
  const rows=daily.map(a=>a[index]);
  const min=k=>Math.min(...rows.map(r=>r[unit+'_max_'+k]));
  console.error(C.methods[order],unit,rows[0].interval_s,'s',Math.max(...rows.map(r=>Math.max(r.archive_bound_m,r.fix_bound_m))),
   'm peak, limits (ps, mm, 1e-15)',min('phase_ps'),min('los_mm'),min('rate_e15'));
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
