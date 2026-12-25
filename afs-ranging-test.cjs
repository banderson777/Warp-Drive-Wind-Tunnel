'use strict';
const assert=require('node:assert/strict'),F=require('./dist/afs-ranging'),C=require('./dist/afs-corrections'),R=require('./dist/afs-reality');
const config={...C.defaults,...F.preset('precision',R),hours:6};
assert.throws(()=>C.validate({...C.defaults,tracking:F.defaults}));
for(const bad of [{spacing:0},{return_pct:-1},{cross_mm:0},{laser_mm:NaN},{laser:'unknown'},{bias_pct:105}]){
 assert.throws(()=>C.validate({...config,tracking:{...F.defaults,...bad}}));
}
assert(!F.clear([2,0,0],[-2,0,0],1));
assert(F.clear([2,0,0],[2,1,0],1));
// A differential observation leaves the common translation unconstrained.
const q={j:0,peer:1,u:[1,0,0],values:[3],variance:1};
const x=new Float64Array(6),P=new Float64Array(36),tmp=new Float64Array(6);
for(let j=0;j<6;j++)P[j*7]=1;
assert.equal(F.observation([2,3,4,2,3,4],0,q),0);
F.update(P,x,6,q,tmp);
assert.deepEqual(Array.from(x),[1,0,0,-1,0,0]);
assert(Math.abs(P[0]-2/3)<1e-12);assert.equal(P[3],P[18]);assert.equal(P[0]+P[3],1);
F.update(P,x,6,{...q,peer:-1,values:[2]},tmp);
assert(x[0]>1&&x[3]>-1);
(async()=>{
 const result=await C.run(config);
 const e=result.experiment,f=e.tracking;
 assert.equal(f.summary.length,9);assert.equal(f.trials.length,9*config.noise.trials);
 assert.equal(f.summary[0].p95_m,e.selected.p95_m);
 assert.equal(f.summary[0].clock_p95_ps,e.selected.receiver_p95_ps);
 assert.equal(f.summary[0].meter_pct,e.selected.meter_pct);
 assert(f.summary[7].axis_rms_m<f.summary[0].axis_rms_m);
 assert(!f.summary[0].meter_pass&&f.summary[7].meter_pass&&!f.summary[7].cm_pass);
 assert.equal(f.summary[8].orbit_p95_m,0);
 assert(f.trace.every(v=>v.all_m==null||(v.tracking_s<=v.issue_s&&v.issue_s<v.time_s)));
 assert(f.trace.every((v,i)=>v.no_tracking_m===e.trace[i].position_m));
 const outage=await C.run({...config,tracking:{...config.tracking,return_pct:0},noise:{...config.noise,trials:1,loss_pct:100}});
 const off=outage.experiment.tracking;
 assert.equal(off.totals.laser,0);
 assert(off.summary.every(s=>!s.meter_pass&&s.p95_m===null));
 assert.equal(off.summary.find(s=>s.mask===3).axis_rms_m,off.summary.find(s=>s.mask===7).axis_rms_m);
 const [header,...rows]=require('node:fs').readFileSync(require.resolve('./research/afs-ranging-week.csv'),'utf8').trim().split(/\r?\n/);
 assert.equal(rows.length,189);
 const columns=header.split(',');
 for(const line of rows){
  const s=Object.fromEntries(line.split(',').map((v,j)=>[columns[j],v]));
  if(s.mask==='7'){
   assert.equal(s.meter_pass,String(s.profile!=='baseline'));
   assert.equal(s.cm_pass,String(s.profile==='frontier'));
  }
 }
 console.log('Joint tracking covariance, occultation, delivery causality, outages and seven-day comparisons passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});
