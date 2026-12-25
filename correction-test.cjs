'use strict';
const assert=require('node:assert/strict'),A=require('./dist/afs-corrections'),L=require('./dist/lunar');
const knot={phase:1000,rate:-20,drift:1};
assert.equal(A.correct(knot,10,0),-1000);
assert.equal(A.correct(knot,10,1),-800);
assert.equal(A.correct(knot,10,2),-850);
for(const bad of [{day:0},{day:8},{phase_ps:-1},{rate_e15:Infinity},{order:4},{interval:12},{step:5},{field:'unknown'}])
 assert.throws(()=>A.validate({...A.defaults,...bad}));
const links=[[1,0,0,1],[0,1,0,1],[0,0,1,1],[-1,0,0,1],[0,-1,0,1]].map((h,i)=>({h,bias_m:(i+1)**2,raw_m:0,clean_m:0,rr_m_s:0}));
const fit=L.solve(links,false,true);
for(const [j,want] of [fit.east_m,fit.north_m,fit.up_m,fit.clock_ns*L.C/1e9].entries())
 assert(Math.abs(fit.columns.reduce((v,col,i)=>v+col[j]*links[i].bias_m,0)-want)<1e-10);
(async()=>{
 const p={...A.defaults,hours:6},r=await A.run(p);
 assert.equal(r.epochs,2161);assert.equal(r.fixes,2161);assert.equal(r.hybrid,187);
 assert.deepEqual(r.ephemeris.targets.map(t=>t.name),['LRO','GRAIL A','GRAIL B']);
 assert.equal(r.sweep.length,3*A.intervals.length);
 assert.deepEqual(r.timeline.slice(29,32).map(t=>t.age_s),[290,300,10]);
 for(const t of r.traces.flat()){
  assert(Math.abs(t.gravity_ps+t.motion_ps+t.correction_ps-t.residual_ps)<1e-5);
  assert(Math.abs(t.clock_range_m+t.residual_ps*L.C*1e-12)<1e-11);
 }
 const chosen=r.sweep.find(s=>s.order===1&&s.interval_s===300);
 assert(chosen.archive_peak_m>.02&&chosen.archive_peak_m<.04);
 assert(chosen.m_pass&&!chosen.cm_pass);
 assert.equal(chosen.fix_peak_m,Math.max(...r.timeline.map(t=>t.position_m)));
 for(const s of r.sweep){
  assert.equal(s.cm_pass,Math.max(s.archive_bound_m,s.fix_bound_m)<=.01);
  if(s.cm_pass)assert(s.m_pass&&s.cm_max_phase_ps>=0);
 }
 const fine=await A.run({...p,step:5});
 const delta=Math.max(...r.traces.flatMap((a,j)=>a.map((t,i)=>Math.abs(t.clock_range_m-fine.traces[j][i*2].clock_range_m))));
 assert(delta<.0001,'Check the integration grid and signs');
 const outage=await A.run({...p,field:'sphere',mask:90,orbit_mm:1001});
 assert.equal(outage.fixes,0);assert(outage.guidance.every(g=>g.interval_s===null));
 assert(outage.sweep.every(s=>s.fix_peak_m===null&&s.archive_bound_m>=1.001));
 assert.notEqual(outage.traces[0].at(-1).correction_ps,r.traces[0].at(-1).correction_ps);
 console.log('Continuous AFS sign, cadence, SPICE integration and outage checks passed. Grid sensitivity (m)',delta);
})().catch(e=>{console.error(e);process.exitCode=1;});
