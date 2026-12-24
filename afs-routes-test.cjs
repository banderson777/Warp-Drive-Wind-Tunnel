'use strict';
const assert=require('node:assert/strict');
const T=require('./dist/afs-terrain'),M=require('./dist/afs-mission'),S=require('./dist/afs-spice');
const p={...M.defaults,orbitSource:'spice-fleet',fleet:['capstone','orion1','p1','p2'],surface:T.preset(),hours:24,count:16,step:90,utc:Date.UTC(2022,10,23),mask:2,rate:.0015,aging:.00005,jitter:.25,loss:0,outage:12};
const P=require('./dist/afs-routes');
p.surface=T.experiment(true);
const v=p.surface,H=T.model(v);
assert.equal(H.step,.25);
assert.deepEqual(H.regions.map((_,i)=>H.locate(T.receiver(i),0).h),[817,-1944,-5925,-23,-1913,-1585,-1218,-1438]);
for(const patch of [{slope:0},{rough:Infinity},{priority:'other'},{detour:-1}]){
 assert.throws(()=>M.validate({...p,surface:{...v,plan:{...v.plan,...patch}}}));
}
assert.throws(()=>M.validate({...p,step:900}));
assert.throws(()=>M.validate({...p,surface:{...v,model:'lola-pa64-v1'}}));
const dummy=Array.from({length:97*97},()=>({blocked:false,slope:0,rough:0}));
dummy[48*97+49].blocked=true;
assert.equal(P.inspect(P.track([[0,0],[.25,.25]]),dummy).excluded_cells,1);
assert.equal(P.search({x:0,y:0,endX:.25,endY:.25},dummy,()=>0,.36),undefined);
assert.ok(P.search({x:0,y:0,endX:.25,endY:.25},dummy,()=>0,.51));
async function run(p){
 return M.run(p,()=>{},1,await S.load(p,M.schedule(p)));
}
(async()=>{
 const {rows,summary}=await run(p),routes=summary.surface.routes;
 assert.equal(routes[0],null);
 for(const i of [2,3]){
  const route=routes[i],r=v.sites[i],cells=P.hazards(H,r.region,v.plan);
  assert.ok(route.candidates.length>1&&route.candidates.every(c=>c.score>=route.selected.score));
  assert.ok(route.direct.excluded_cells>0&&route.selected.excluded_cells===0);
  assert.ok(route.selected.distance_km<=route.direct.distance_km*1.4&&route.selected.max_slope_deg<=15&&route.selected.max_roughness_m<=25);
  assert.equal(P.inspect(route.path,cells).excluded_cells,0);
  for(const w of route.waypoints){
   const q=H.locate({...r,track:route.path},w.time_s);
   assert.ok(Math.hypot(q.x-w.east_km,q.y-w.north_km)<1e-9);
  }
  assert.equal(rows.at(-1)['rx'+i+'_speed_kmh'],0);
  assert.ok(route.selected.rms_position_m<route.direct.rms_position_m&&route.selected.rms_time_ns<route.direct.rms_time_ns);
 }
 const noPlan=structuredClone(p);delete noPlan.surface.plan;
 const reference=await run(noPlan);
 for(const [i,row] of rows.entries())for(const key of ['time_error_ns','position_m','visible']){
  assert.equal(row['rx2_direct_'+key],reference.rows[i]['rx2_'+key]);
 }
 const strict=structuredClone(p);strict.surface.plan.slope=1;
 await assert.rejects(run(strict),/excluded cell|No path/);
 await assert.rejects(run({...p,hours:1}),/exceeds the mission/);
 console.log('DEM heights, hazard thresholds, corners, distance budget, two route replays, direct reference and infeasibility passed.');
})().catch(e=>{console.error(e.stack);process.exitCode=1;});
