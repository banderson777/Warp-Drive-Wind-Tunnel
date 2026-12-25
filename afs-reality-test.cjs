'use strict';
const assert=require('node:assert/strict'),R=require('./dist/afs-reality'),C=require('./dist/afs-corrections');
const config={...C.defaults,hours:6,interval:300,noise:{...R.defaults,trials:2}};
for(const bad of [{seed:0},{trials:1.2},{loss_pct:101},{valid_s:0},{tracking_mm:NaN},{walk_e15:-1},{other:1}])
 assert.throws(()=>C.validate({...config,noise:{...config.noise,...bad}}));
const plan=(opts,delay=[0,0,0,0,0,0,0])=>Array.from(R.schedule({...R.defaults,jitter_s:0,loss_pct:0,...opts},10,20,delay,Array(7).fill(.5)).arrivals);
assert.deepEqual(plan({latency_s:0}),[-1,0,0,2,2,4,4]);
assert.deepEqual(plan({latency_s:10}),[-1,-1,0,0,2,2,4]);
assert.deepEqual(plan({latency_s:0,valid_s:10}),[-1,0,-1,2,-1,4,-1]);
assert.deepEqual(plan({latency_s:0,jitter_s:1},[35,0,0,0,0,0,0]),[-1,-1,-1,2,2,4,4]);
assert.deepEqual(plan({loss_pct:100}),Array(7).fill(-1));
(async()=>{
 let idealTraceForNoiseTest;
 const result=await C.run(config,()=>{},simulate=>{
  const ideal=simulate({...config.noise,...Object.fromEntries(Object.keys(R.profiles.baseline).map(k=>[k,0])),latency_s:0,jitter_s:0,loss_pct:0});
  const none=simulate({...config.noise,loss_pct:100});
  assert.equal(none.selected.valid,0);assert.equal(none.selected.p95_m,null);assert.equal(none.max_meter_s,null);
  assert(none.trace.every(x=>x.status==='no update'));
  assert.equal(ideal.selected.valid,4320);
  assert.equal(ideal.selected.p95_m,ideal.instant.p95_m);
  assert.equal(ideal.components_p95_m.clock,0);
  assert.equal(ideal.components_p95_m.orbit,0);
  assert.equal(ideal.components_p95_m.receiver,0);
  const precise=simulate({...config.noise,...R.profiles.precise}),stretch=simulate({...config.noise,...R.profiles.stretch});
  assert(precise.selected.meter_pass&&!precise.selected.cm_pass);
  assert(stretch.selected.cm_pass);
  const repeat=simulate({...config.noise,...R.profiles.precise});
  assert.deepEqual(precise,repeat);
  const delayed=simulate({...config.noise,...R.profiles.precise,latency_s:500,valid_s:300,jitter_s:0});
  assert.deepEqual(delayed.instant,precise.instant);assert.equal(delayed.selected.valid,0);
  idealTraceForNoiseTest=ideal.trace;
 });
 for(const [i,r] of idealTraceForNoiseTest.entries())if(i)
  assert(Math.abs(r.position_m-result.timeline[i].position_m)<1e-9);

 const e=result.experiment;
 assert.equal(e.max_meter_s,null);assert.equal(e.selected.epochs,4322);
 assert(e.selected.p95_m>5&&e.selected.p95_m<40);
 assert(e.components_p95_m.orbit>e.components_p95_m.clock);
 console.log('AFS error simulation, seed replay, stale updates, geometry and zero-noise equivalence passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});
