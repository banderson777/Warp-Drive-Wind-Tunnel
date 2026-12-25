'use strict';
const assert=require('node:assert/strict'),G=require('./dist/afs-ranging'),S=require('./dist/afs-space');
const C=require('./dist/afs-corrections'),R=require('./dist/afs-reality');
const config={...C.defaults,...S.preset('frontier',R,G),hours:6,interval:120};
assert.equal(config.tracking.laser,'earth');
assert.throws(()=>C.validate({...config,tracking:{...config.tracking,laser:'lunar'}}));
for(const bad of [{common_mm:-1},{availability_pct:101},{terminals:1.5},{reach_km:0},{acquire_s:NaN}]){
 assert.throws(()=>C.validate({...config,space:{...config.space,...bad}}));
}
const row=(j,peer,distance)=>({j,peer,key:j+'-'+peer,kind:2,distance});
const schedule=S.schedule({...config.space,terminals:1,availability_pct:100},60,4,R.random(123));
const a=row(0,1,100),b=row(2,1,110),c=row(3,2,16000);
assert.equal(schedule([a,b,c]).size,0);
assert.deepEqual([...schedule([a,b,c])],['0-1']);
assert.equal(schedule([b,c]).size,0);
assert.deepEqual([...schedule([b,c])],['2-1']);
(async()=>{
 const p={...config,tracking:{...config.tracking,cross_mm:1},noise:{...config.noise,trials:2}};
 const d=await C.run(p),r=d.experiment.tracking,s=r.space;
 assert.equal(s.designs.length,12);assert(s.links.optical>0&&s.links.optical<s.links.cross);
 for(const v of s.designs){
  assert.equal(v.lunar_laser_ranges,0);
  if(v.mask===2)assert.equal(v.earth_laser_ranges+v.ground_ranges,0);
  if(v.id==='custom')assert.equal(v.p95_m,s.designs.find(o=>o.mask===v.mask&&o.id==='opt1').p95_m);
  assert.equal(v.cm_pass,v.cm_pct>=95&&v.archive_cm_pct>=95);
 }
 assert.match(d.lro.kernel,/lrorg_2012076_2012169_v01.bsp/);assert.equal(d.lro.series.length,d.epochs);
 assert(Math.abs(d.lro.peak_difference_ps-69.84035)<.001);
 d.lro.series.forEach((v,i)=>{
  assert.equal(v.gravity_ns*1000,d.traces[0][i].gravity_ps);
  assert.equal(v.kinetic_ns*1000,d.traces[0][i].motion_ps);
  assert.equal(v.field_difference_ps,(v.gravity_ns-v.spherical_gravity_ns)*1000);
 });
 // Pure common shift cannot be recovered from differences between craft.
 const shared=await C.run({...p,noise:{...p.noise,orbit_mm:0,trials:1},space:{...p.space,common_mm:10,availability_pct:0}});
 const f=shared.experiment.tracking;
 assert.equal(f.space.links.optical,0);
 for(const v of f.space.designs.filter(x=>x.mask===2)){
  assert(Math.abs(v.axis_rms_m-f.summary[0].axis_rms_m)<1e-10);
  assert(Math.abs(v.p95_m-f.summary[0].p95_m)<1e-10);
 }
 console.log('Space-only ranging, visibility, acquisition, translation, trial pairing and LRO gravity checks passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});
