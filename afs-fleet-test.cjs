'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),M=require('./dist/afs-mission'),Q=require('./dist/afs-spice'),F=require('./dist/afs-fleet');
const local=process.argv[2];
const fetchBlock=async(f,i)=>{
 const path=local+'/'+f,size=fs.statSync(path).size,b=new ArrayBuffer(Math.min(size-i*Q.block,Q.block)),h=fs.openSync(path,'r');
 try{assert.equal(fs.readSync(h,new Uint8Array(b),0,b.byteLength,i*Q.block),b.byteLength);}finally{fs.closeSync(h);}
 return {b,size};
};
const settings={...M.defaults,orbitSource:'spice-fleet',fleet:F.missions.first.keys.slice(0,4),count:10,lat:-35,lon:-80,
 utc:Date.UTC(2022,10,23),hours:72,loss:0,outage:12,repeat:24,clock:'cesium',rate:.0015,aging:.00005,jitter:.25,recovery:120};
async function model(p){
 M.validate(p);
 const data=await Q.load(p,M.schedule(p),()=>{},fetchBlock);
 return M.run(p,()=>{},1,data);
}
(async()=>{
 const p=settings;
 for(const fleet of [['grailA','capstone'],['orion1','orion2'],['p1','p1'],[],['unknown']])assert.throws(()=>M.validate({...p,fleet}));
 assert.throws(()=>M.validate({...p,utc:Date.UTC(2024,0,1)}));
 const a=await model(p),b=await model({...p,count:4});
 assert.ok(a.summary.spice.max_archived_links===4);
 assert.ok(a.rows.some(r=>r.archived_links===4&&r.archived_position_m!=null));
 for(const [i,r] of a.rows.entries()){
  assert.equal(r.archived_links,r.capstone_used+r.orion1_used+r.p1_used+r.p2_used);
  assert.equal(r.position_m,r.combined_position_m);
  assert.equal(r.archived_position_m,b.rows[i].position_m);
  assert.equal(r.archived_time_ns,b.rows[i].time_error_ns);
  if(r.archived_links<4)assert.equal(r.archived_position_m,null);
 }
 const inactive=await model({...p,hours:6,unhealthy:1,prn:2});
 assert.ok(inactive.rows.every(r=>!r.capstone_used&&r.altitude_km===r.orion1_altitude_km));
 const hh=await model({...p,utc:Date.UTC(2022,10,16),hours:1440,step:450,fleet:['capstone'],count:1,planes:1});
 assert.equal(hh.summary.spice.periods.length,240);
 assert.equal(hh.summary.fixes,0);
 if(local){
  // CSPICE N0067, DE440s, NAIF Artemis II BET Rev F, principal axes, including a gap-fill segment.
  for(const [stamp,expected] of [['2026-04-06T21:00:00Z',[-6664.781743057131,-9552.805910782568,110.38689061700514]],['2026-04-07T00:54:55Z',[-6654.747164552759,9154.948245324147,-717.129650009479]]]){
   const d=await Q.load({...p,fleet:['orion2'],utc:Date.parse(stamp),hours:1},[0,60],()=>{},fetchBlock);
   assert.ok(Math.hypot(...expected.map((v,i)=>v-d.tracks.orion2[i]))<.002);
  }
  for(const k of ['first','second']){
   const {start,hours,keys}=F.missions[k];
   const s=await model({...p,hours,fleet:keys,utc:Date.parse(start),lat:k==='second'?-60:-35,lon:k==='second'?-45:-80});
   const c=s.summary.spice;
   assert.equal(c.max_archived_links,5);assert.ok(c.overlap_fix_s>0);
   assert.ok(s.rows.some(r=>r.archived_links===5&&r.archived_position_m!=null));
   console.log(k,c.statistics.map(v=>v.coverage_pct.toFixed(2)).slice(0,2));
  }
 }
 console.log('Simultaneous navigation, geometry, dates, dropout, 60-day CAPSTONE and overlap checks passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});
