'use strict';
const assert=require('node:assert/strict'),C=require('./dist/comb'),O=require('./dist/optical'),S=require('./dist/grail-survey');
const o={...O.defaults,environment:C.defaults},e=o.environment;
S.validate({version:1,optical:o});
for(const change of [{lag:0},{daily:-1},{duration:91},{lock:NaN},{upsets:Infinity},{extra:1},{period:1.1}]){
 assert.throws(()=>O.validate({...o,environment:{...e,...change}}));
}
for(const change of [{environment:null},{environment:undefined},{model:'pulse'}])assert.throws(()=>O.validate({...o,...change}));
const day={day:'2012-05-10',rows:Array.from({length:180},(_,i)=>[i,1,0,1e-4*Math.sin(i/6),.001*Math.cos(i/13),15,390000000+60*i])};
const geo=[120,1,50,16].map((x,j)=>day.rows.map((_,i)=>j===1?Math.sin(i/9):x));
const index={days:[day]},arc=O.windows(index,o)[0],mask=new Uint8Array(45);
mask[0]=4; // A enters shadow in the second minute and leaves in the third.
const history=C.history(index,mask,o);
assert(Math.abs(history.a[1]+1-Math.exp(-1/e.lag))<1e-12);
assert.equal(history.b[1],0);assert(history.a[1]<history.a[2]);
const build=change=>{
 const p={...o,environment:{...e,...change}};
 return O.build(day,arc,geo,p,C.history(index,mask,p));
};
const quiet=build({swing:0,upsets:0,daily:0,burst:0,quiet:0});
const original=O.build(day,arc,geo,O.defaults);
assert.deepEqual(O.fit(quiet,o),O.fit(original,O.defaults));
assert.equal(C.score(quiet,o).protected_z,O.stress(original,O.defaults,O.fit(original,O.defaults).z).protected_z);
assert.equal(build({initial:1000}).count,0);assert.equal(build({lock:0}).count,0);
assert.equal(C.score(build({lock:0}),o).protected_z,0);
assert.equal(build({upsets:1440,recovery:15}).data.filter(r=>r.link.reset).length,180);
assert.deepEqual(build({upsets:200}),build({upsets:200}));
assert(O.fit(build({response:1e4}),o).z<O.fit(build({response:0}),o).z);
assert.equal(build({daily:1440}).data[100].link.dose_Gy,.1);
console.log('Comb lag, zero-stress equivalence, lock gates, dose, seeded resets and timing jitter passed.');
async function replay(){
 const fs=require('fs'),crypto=require('crypto'),raw=fs.readFileSync(process.argv[2]+'/survey.gz');
 const m=require('./dist/grail-manifest.json'),record=require('./dist/comb-shadow.json');
 assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),m.id);
 const index=JSON.parse(require('zlib').gunzipSync(raw)),g=await O.unpack(index,m,require('./dist/optical-geometry.json'));
 const h=await C.prepare(index,m,record,o);
 await assert.rejects(C.prepare(index,m,{...record,data:'XX'+record.data.slice(2)},o));
 const s=C.scan(index,g,o,h),a=s.rows[0],day=index.days.find(d=>d.day===a.day);
 assert.equal(s.rows.length,838);assert.equal(s.protectedFamily,90);
 assert.deepEqual(s.comparison.map(r=>r.meets5),[356,343,354,342,328]);
 assert(s.rows.every(r=>r.thermal_z===r.baseline_z&&r.protected_z<=r.expected_z&&r.samples<=r.baseline_samples));
 assert.equal(Object.values(s.reasons).reduce((a,b)=>a+b),s.rows.reduce((n,r)=>n+r.minutes+1,0));
 const detail=O.inspect(day,a,g,o,h);
 assert.equal(a.day,'2012-12-06');assert.equal(detail.trace.at(-1).expected_z,a.expected_z);
 assert.equal(detail.trace.filter(t=>t.relock).length,a.locks);
 for(const k of ['thermal_protected_z','dose_protected_z','vibration_protected_z'])
  assert.equal(detail.sweep[0][k],a.protected_z);
 assert.equal(detail.sweep.at(-1).dose_samples,0);
 assert(detail.sweep.at(-1).vibration_samples<a.samples);
 for(const t of detail.trials)assert(Math.abs(t.scale-t.null_scale-1)<1e-6);
 const b=O.build(day,a,g,o,h),limit=a.thermal_limit_fs_K;
 const score=thermal=>C.score(b,{...o,environment:{...e,thermal}}).protected_z;
 assert(Math.abs(score(limit)-5)<1e-9);assert(score(limit*.999)>5&&score(limit*1.001)<5);
 console.log(s.comparison,s.reasons,a.day,a.start,a.end,s.family);
 const prefix=process.env.COMB_EXAMPLE;
 if(prefix){
  for(const [name,rows] of Object.entries({intervals:s.rows,comparison:s.comparison,trace:detail.trace,sweep:detail.sweep})){
   const keys=Object.keys(rows[0]);
   fs.writeFileSync(prefix+'-'+name+'.csv',[keys.join(','),...rows.map(r=>keys.map(k=>r[k]).join(','))].join('\n')+'\n');
  }
  fs.writeFileSync(prefix+'.json',JSON.stringify({...s,settings:{version:1,optical:o,geometry:O.geometryId,digest:m.id,focus:a.key},detail}));
 }
}
if(require.main===module&&process.argv[2])replay().catch(e=>{console.error(e);process.exitCode=1;});
