'use strict';
const assert=require('node:assert/strict'),O=require('./dist/optical'),P=require('./dist/precision'),S=require('./dist/grail-survey');
const close=(a,b,tol=1e-6)=>assert(Math.abs(a-b)<=tol*Math.max(1,Math.abs(b)),a+' vs '+b);
const o={...O.defaults,trials:128};
S.validate({version:1,optical:o});
for(const value of [{outage:91},{period:0},{seed:-1},{trials:3.2},{model:'unknown'},{jitter:NaN},{minutes:10000},{threshold:0},{extra:1}])
 assert.throws(()=>O.validate({...o,...value}));
assert.throws(()=>S.validate({version:1,optical:o,geometry:'stale'}));
const flat=[[120],[1.55],[90],[12]],cfg={...o,outage:0};
const link=O.channel(cfg,flat,0,0,()=>0);
close(link.doppler_MHz,-1);close(link.point_ahead_urad,90e6/299792458);
for(const [reason,options] of [['limb',{guard:15}],['blackout',{outage:1}],['capture',{doppler:.7}],['power',{loss:120}]]){
 assert.equal(O.channel({...cfg,...options},flat,0,0,()=>0).reason,reason);
}
close(O.instrument('pulse',1,o),2000/Math.sqrt(60));
const day={day:'2012-05-02',rows:Array.from({length:180},(_,i)=>[i,1,0,1e-4*Math.sin(i/6),.001*Math.cos(i/13),15,390000000+60*i])};
const geo=[120,1,50,16].map((x,j)=>day.rows.map((_,i)=>j===1?Math.sin(i/9):x));
const arc=O.windows({days:[day]},o)[0],b=O.build(day,arc,geo,o);
assert(b.locks>1&&b.count<180);
const fit=(opt,scale)=>O.fit(b,opt,opt.model,null,P.random(6),scale);
close(fit(o,1).scale-fit(o,0).scale,1);
assert(O.fit(b,o).z>=O.fit(b,{...o,step:200}).z);
assert(O.fit(b,o).z>=O.fit(b,{...o,bias:100}).z);
assert.equal(O.fit(O.build(day,arc,geo,{...o,outage:90}),o).z,0);
const same={...day,rows:day.rows.map(r=>[...r.slice(0,3),r[4],...r.slice(4)])};
assert.equal(O.fit(O.build(same,arc,geo,o),o).z,0);
const z=O.fit(b,o).z;
close(O.stress(b,{...o,systematic:0},z).protected_z,z);
assert(O.stress(b,o,z).protected_z<=z);
console.log('Optical geometry, loss gates, signal recovery, clock holdover, rank loss, systematic bound and validation passed.');
async function replay(){
 const fs=require('fs'),crypto=require('crypto'),data=fs.readFileSync(process.argv[2]+'/survey.gz');
 const m=require('./dist/grail-manifest.json'),record=require('./dist/optical-geometry.json');
 assert.equal(crypto.createHash('sha256').update(data).digest('hex'),m.id);
 const index=JSON.parse(require('zlib').gunzipSync(data)),g=await O.unpack(index,m,record);
 await assert.rejects(O.unpack(index,m,{...record,data:'AB'+record.data.slice(2)}));
 const summary=O.scan(index,g,o),a=summary.rows[0],day=index.days.find(d=>d.day===a.day);
 assert.equal(summary.rows.length,838);assert.equal(summary.protectedFamily,103);
 assert.deepEqual(summary.comparison.map(r=>r.meets5),[359,361,0,0,67]);
 assert.equal(summary.comparison[0].family_hits,105);assert.equal(a.day,'2012-12-06');
 const detail=O.inspect(day,a,g,o),best=O.build(day,a,g,o);
 close(detail.trace.at(-1).expected_z,a.expected_z);
 assert.equal(detail.hits,128);assert.equal(detail.nulls,0);
 for(const trial of detail.trials)close(trial.scale-trial.null_scale,1);
 const rms=Math.sqrt(detail.trials.reduce((n,r)=>n+r.null_z**2,0)/o.trials);
 assert(rms>.75&&rms<1.25);
 for(const [key,target] of [['limit5',5],['limitPower',summary.target]]){
  const white=detail.limits[0][key];
  assert(O.fit(best,{...o,white},'custom').z>=target);
  assert(O.fit(best,{...o,white:white*1.001},'custom').z<target);
 }
 const scans=[];
 for(const minutes of [60,360,720,1440]){
  const s=minutes===360?summary:O.scan(index,g,{...o,minutes});
  for(const r of s.comparison)scans.push({minutes,intervals:s.rows.length,search_z:s.family,...r});
 }
 assert(scans.filter(r=>r.model==='pulse').every(r=>r.peak<5));
 console.log(summary.comparison,summary.reasons,summary.protectedFamily,a,detail.limits,detail.controls,detail.hits,detail.nulls,rms);
 if(process.env.OPTICAL_EXAMPLE){
  const prefix=process.env.OPTICAL_EXAMPLE;
  for(const [name,rows] of Object.entries({intervals:summary.rows,durations:scans,trace:detail.trace,controls:detail.controls,limits:detail.limits,trials:detail.trials})){
   const keys=Object.keys(rows[0]);
   fs.writeFileSync(prefix+'-'+name+'.csv',[keys.join(','),...rows.map(r=>keys.map(k=>r[k]).join(','))].join('\r\n'));
  }
  fs.writeFileSync(prefix+'.json',JSON.stringify({...summary,settings:{version:1,optical:o,geometry:O.geometryId,digest:m.id,focus:a.key},detail}));
 }
}
if(require.main===module&&process.argv[2])replay().catch(e=>{console.error(e);process.exitCode=1;});
