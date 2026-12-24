'use strict';
const assert=require('node:assert/strict');
const T=require('./dist/afs-terrain'),M=require('./dist/afs-mission'),S=require('./dist/afs-spice');
const p={...M.defaults,orbitSource:'spice-fleet',fleet:['capstone','orion1','p1','p2'],surface:T.preset(),hours:24,count:16,step:90,utc:Date.UTC(2022,10,23),mask:2,rate:.0015,aging:.00005,jitter:.25,loss:0,outage:12};
const close=(a,b,tol=1e-7)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b);
const base=T.receiver(0),rover=T.receiver(0,true),finish=3600*T.distance(rover)/rover.speed;
assert.deepEqual(T.regions.map((_,i)=>T.locate(T.receiver(i),0).h),[818,-1943,-5925,-45,-1914,-1585,-1216,-1438]);
assert.ok(T.horizon(base,T.locate(base,0))(90)>15);
assert.ok(T.horizon(T.receiver(1),T.locate(T.receiver(1),0))(90)<1);
assert.equal(T.locate(rover,finish+1).x,rover.endX);
assert.equal(T.locate(rover,finish+1).moving,false);
for(let region=0;region<8;region++){
 const r={...rover,region,x:-12,y:12,endX:12,endY:-12,speed:8};
 const at=t=>T.locate(r,t),xyz=q=>require('./dist/lunar').unitSite(q.lat,q.lon).map(x=>(1737.4+(q.h+r.mast)/1000)*1000*x);
 const start=xyz(at(12)),next=xyz(at(12.1));
 close(Math.hypot(...T.velocity(r,at(12))),Math.hypot(...start.map((x,i)=>10*(next[i]-x))),.002);
 for(const t of [0,1e6]){
  const h=T.horizon(r,at(t));
  for(let a=0;a<360;a++)assert.ok(Number.isFinite(h(a)));
 }
}
for(const bad of [{speed:-1},{x:13},{region:8},{mast:0},{rover:true,endX:0,endY:0}]){
 assert.throws(()=>M.validate({...p,surface:{...p.surface,sites:[{...base,...bad}]}}));
}
assert.throws(()=>M.validate({...p,surface:{...p.surface,focus:6}}));
assert.throws(()=>M.validate({...p,surface:{...p.surface,sites:Array(7).fill(base)}}));
async function simulate(v){
 const d=await S.load(v,M.schedule(v));
 return M.run(v,()=>{},1,d);
}
(async()=>{
 const {rows,summary:s}=await simulate(p),[a,b,c,d]=s.surface.receivers;
 assert.ok(rows.some(r=>r.time_s===finish));
 assert.equal(rows.at(-1).rx2_speed_kmh,0);
 assert.ok(a.blocked_pct>0&&d.coverage_pct<d.open_coverage_pct);
 assert.equal(b.blocked_pct,0);
 close(b.rms_time_ns,b.open_rms_time_ns);
 close(c.distance_km,T.distance(rover));
 close(a.coverage_pct,s.coverage_pct);close(a.rms_position_m,s.rms_position_m);close(a.rms_time_ns,s.rms_time_error_ns);
 for(const r of rows){
  assert.equal(r.visible,r.open_links-r.blocked);
  if(!r.blocked)assert.equal(r.open_position_m,r.position_m);
 }
 const focus=await simulate({...p,surface:{...p.surface,focus:3}});
 assert.deepEqual(focus.summary.surface,s.surface);
 for(const [i,r] of rows.entries())assert.equal(focus.rows[i].position_m,r.rx3_position_m);
 const none=await simulate({...p,hours:1,mask:90,fieldModel:'grgm900c'});
 assert.ok(none.summary.surface.receivers.every(v=>v.coverage_pct===0&&v.rms_position_m===null&&v.longest_gap_s===3600));
 const twins=await simulate({...p,hours:2,surface:{...p.surface,sites:[base,base]}});
 assert.ok(twins.rows.every(r=>r.rx0_time_error_ns===r.rx1_time_error_ns&&r.rx0_position_m===r.rx1_position_m));
 console.log('LOLA tiles, horizon, bounds, ENU motion, arrival, paired fixes, missing fixes and focus independence passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});
