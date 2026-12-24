'use strict';
const assert=require('node:assert/strict'),S=require('./dist/stabilization'),C=require('./dist/comb'),O=require('./dist/optical'),M=require('./dist/mission-optimizer');
const o={...O.defaults,power:50,environment:C.defaults,mitigation:S.defaults,optimization:M.defaults};
require('./dist/grail-survey').validate({version:1,optical:o});
for(const patch of [{draws:0},{levels:4},{training:1.5},{authority:-2},{mount:0},{dose:NaN},{extra:1}])
 assert.throws(()=>O.validate({...o,optimization:{...M.defaults,...patch}}));
assert.throws(()=>O.validate({...o,phase:'primary'}));
assert.throws(()=>O.validate({...O.defaults,optimization:M.defaults}));
const grid=M.candidates({...o,optimization:{...M.defaults,levels:3}});
assert.equal(grid.length,27);assert.equal(grid[13].mount,10.5);
assert.equal(new Set(grid.map(x=>[x.correction,x.dose,x.mount].join('/'))).size,27);
assert.deepEqual(M.design(o,grid[0]).mitigation,o.mitigation);
assert.equal(M.bounds(0,3),0);assert(M.bounds(90,100)<.9);
const index={days:['2012-05-10','2012-10-10'].map((day,j)=>({day,rows:Array.from({length:60},(_,i)=>[i,1,0,(j?1e-3:0)*Math.sin(i/6),.001*Math.cos(i/13),15,390000000+j*86400+60*i])}))};
const geo=[120,1,50,16].map((x,j)=>Array.from({length:120},(_,i)=>j===1?Math.sin(i/9):x));
const h=C.history(index,new Uint8Array(30).fill(3),o);
const s=M.scan(index,geo,o,h);
assert.deepEqual(s,M.scan(index,geo,o,h));
assert.equal(s.validation[2].trials,8);assert.equal(s.daily.length,2);
assert(s.rows.some(r=>r.screened)&&s.rows.some(r=>!r.screened));
assert.equal(s.checks.length,4);assert.equal(s.validation[5].target_hits,0);
assert.equal(s.validation[2].target_hits,s.validation[5].target_hits+s.validation[8].target_hits);
const blocked=M.scan(index,geo,{...o,outage:90},h);
assert.equal(blocked.validation[2].target_hits,0);
assert.equal(blocked.selectedDesign.id,1);
console.log('Mission validation, grid, reproducibility, no-lock, tie break, ceiling and denominator tests passed.');
async function replay(){
 const fs=require('fs'),m=require('./dist/grail-manifest.json'),raw=fs.readFileSync(process.argv[2]+'/survey.gz');
 assert.equal(require('crypto').createHash('sha256').update(raw).digest('hex'),m.id);
 const idx=JSON.parse(require('zlib').gunzipSync(raw)),g=await O.unpack(idx,m,require('./dist/optical-geometry.json'));
 const h=await C.prepare(idx,m,require('./dist/comb-shadow.json'),o);
 const study=M.scan(idx,g,o,h),a=study.rows.find(r=>r.key===S.example),day=idx.days.find(d=>d.day===a.day);
 const detail=M.inspect(day,a,g,o,h,study);
 assert.equal(study.rows.length,838);assert.equal(study.daily.length,197);
 assert.equal(study.selectedDesign.id,8);assert.equal(study.comparison[0].target,711);
 assert.deepEqual(study.validation.slice(0,3).map(r=>r.target_hits),[1312,1401,1424]);
 assert.deepEqual(study.durations.map(r=>r.five),[45,382,227,141]);
 assert.equal(study.validation[2].trials,3352);
 assert.equal(study.validation[2].target_hits,study.checks.filter(r=>r.best_z>=5).length);
 assert.equal(study.checks.length,study.rows.filter(r=>!r.screened).length*o.optimization.draws);
 assert.equal(detail.trace.at(-1).expected_z,a.expected_z);
 assert(study.rows.every(r=>r.expected_z<=r.ideal_z+1e-5));
 assert.equal(study.referenceComparison[0].meets5,328);
 assert.equal(study.referenceComparison[1].meets5,356);
 console.log(study.durations,study.verdict,study.selectedDesign,study.validation[2]);
 const prefix=process.env.OPTIMIZER_EXAMPLE;
 if(prefix){
  for(const [file,rows] of Object.entries({intervals:study.rows,designs:study.comparison,validation:study.validation,days:study.daily,checks:study.checks,durations:study.durations})){
   const keys=Object.keys(rows[0]);
   fs.writeFileSync(prefix+'-'+file+'.csv',[keys.join(','),...rows.map(r=>keys.map(k=>r[k]).join(','))].join('\n')+'\n');
  }
  fs.writeFileSync(prefix+'.json',JSON.stringify({...study,settings:{version:1,optical:o,geometry:O.geometryId,digest:m.id,focus:a.key},detail}));
 }
}
if(require.main===module&&process.argv[2])replay().catch(e=>{console.error(e);process.exitCode=1;});
