'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),z=require('node:zlib');
const T=require('./dist/multiday'),O=require('./dist/optical'),B=require('./dist/orbit-study');
const m=require('./dist/grail-manifest.json'),d=require('./dist/segmented.json'),old=require('./dist/joint-orbits.json'),base=require('./dist/grail-orbits.json');
const o=T.segmented(),hash=b=>require('node:crypto').createHash('sha256').update(b).digest('hex');
const file=f=>fs.readFileSync('research/segment-data/'+f.name);
const data=JSON.parse(z.gunzipSync(file(d.files[0])));
assert.equal(d.index,m.id);assert.equal(hash(JSON.stringify(d)),o.multiday.digest);
assert.deepEqual(d.files.slice(1),data.files);
assert.deepEqual(data.training.slice(0,-1),old.training);
assert.equal(data.sources,old.sources);
for(const f of d.files){
 const b=file(f);assert.equal(hash(b),f.id);assert.equal(b.length,f.size);
 const raw=z.gunzipSync(b);assert.equal(raw.length,f.raw);
 if(f.reference){
  const ref=z.gunzipSync(file(d.files.find(x=>x.id===f.reference)));
  for(let i=0;i<raw.length;i++)raw[i]^=ref[i];
 }
 for(const mode of Object.values(data.models))for(const field of Object.values(mode)){
  for(const a of field.arcs.filter(x=>data.files[x.block].id===f.id)){
   for(let i=0;i<=a.minutes;i++)for(let k=0;k<2;k++){
    const offset=a.offset+i*48+k*24;
    const radius=Math.hypot(raw.readFloatLE(offset),raw.readFloatLE(offset+4),raw.readFloatLE(offset+8));
    assert(radius>=1727.99&&radius<1840.01);
   }
  }
 }
}
require('./dist/grail-survey').validate({version:1,optical:o});
for(const change of [{noise:'bad'},{noise:undefined},{digest:T.joint().multiday.digest},{link:0},{scope:'all'}])
 assert.throws(()=>O.validate({...o,multiday:{...o.multiday,...change}}));
const trial={rows:base.rows.map(([key])=>({key,day:key.slice(0,10),free_detect:0,best_detect:3,free_target:0,best_target:3,free_five:0,best_five:3})),
 method:'',selectedDesign:{sigma:.05},validation:Array(9).fill({detect_rate:0}),met:true};
const run=(study,opt)=>T.audit(B.audit(study,base,opt),data,opt,null,old);
const s=run(trial,o),t=s.orbits;
assert.equal(t.measuredReliability,null);assert(!s.met);
assert.deepEqual(t.recovered,{windows:146,qualified:61,parents:13,excluded:16,unpaired:0,lost:0});
assert.equal(t.arcs.length,79);assert.equal(t.arcs.filter(a=>a.restart).length,2);
assert.equal(new Set(t.rows.map(r=>r.key)).size,838);
assert(t.rows.every(r=>!r.boundary||!r.screened&&!r.checked&&!r.paired&&r.detect_hits===0));
assert(t.rows.every(r=>!r.screened||r.passed&&r.checked&&r.paired));
assert.deepEqual(t.comparison.filter(r=>r.population==='Mission').map(r=>r.screened),[314,535,376,629,357,594,318,522,374,616,359,601]);
for(const [i,a] of t.arcs.entries()){
 assert(!i||a.start_tdb_s>=t.arcs[i-1].start_tdb_s+60*t.arcs[i-1].minutes);
 for(const k of ['a','b','kbr'])assert(a[k+'_lag_r']==null||Math.abs(a[k+'_lag_r'])<=1);
}
const control=run(trial,{...o,multiday:{...o.multiday,noise:'white'}}).orbits;
assert.equal(control.summary[0].screened,376);
assert.notEqual(control.rows[0].formal_fraction,t.rows[0].formal_fraction);
console.log('Segment archive, paired recovery, tracking scenarios and boundary safeguards passed.');
async function replay(dir){
 const request=async url=>new Response(file(d.files.find(x=>url.endsWith(x.id))));
 await assert.rejects(T.loadSegments(d,m.id,async()=>new Response(Buffer.alloc(30))));
 const archive=await T.loadSegments(d,m.id,request);
 for(const mode of ['serial','white']){
  const rows=await T.trace(archive,'glgm3',75,request,mode);
  assert.equal(rows.length,1941);assert(rows.every(r=>r.a_speed_m_s>1300&&r.b_speed_m_s>1300));
 }
 const b=fs.readFileSync(dir+'/survey.gz');assert.equal(hash(b),m.id);
 const idx=JSON.parse(z.gunzipSync(b)),geo=await O.unpack(idx,m,require('./dist/optical-geometry.json'));
 const h=await require('./dist/comb').prepare(idx,m,require('./dist/comb-shadow.json'),o);
 const result=run(require('./dist/redshift').scan(idx,geo,o,h),o),t=result.orbits;
 const hits=t.comparison.filter(r=>r.population==='Mission').map(r=>r.detect_hits);
 assert.deepEqual(hits,[1599,2049,1662,2129,1643,2094,1604,2037,1661,2117,1643,2097]);
 assert(t.comparison.filter(r=>r.population==='Mission').every(r=>r.detect_lower<.95));
 console.log('Full optical replay passed',hits);
 const prefix=process.env.SEGMENT_EXAMPLE;
 if(prefix){
  for(const [name,rows] of Object.entries({comparison:t.comparison,windows:t.rows,segments:t.arcs,recovered:t.rows.filter(r=>r.recovered),maneuvers:t.maneuvers})){
   const keys=Object.keys(rows[0]);
   fs.writeFileSync(prefix+'-'+name+'.csv',[keys.join(','),...rows.map(r=>keys.map(k=>r[k]).join(','))].join('\n')+'\n');
  }
  fs.writeFileSync(prefix+'.json',JSON.stringify({...result,settings:{version:1,optical:o,geometry:O.geometryId,digest:m.id}}));
 }
}
if(require.main===module&&process.argv[2])replay(process.argv[2]).catch(e=>{console.error(e);process.exitCode=1;});
