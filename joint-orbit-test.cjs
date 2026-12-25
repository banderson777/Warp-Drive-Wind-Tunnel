'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),zlib=require('node:zlib');
const T=require('./dist/multiday'),O=require('./dist/optical'),R=require('./dist/redshift'),C=require('./dist/comb'),B=require('./dist/orbit-study');
const ref=require('./dist/multiday.json'),d=require('./dist/joint-orbits.json'),base=require('./dist/grail-orbits.json'),m=require('./dist/grail-manifest.json'),o=T.joint();
const hash=b=>require('node:crypto').createHash('sha256').update(b).digest('hex');
assert.equal(d.index,m.id);assert.equal(hash(JSON.stringify(d)),o.multiday.digest);
assert.equal(d.sources,hash(JSON.stringify(require('./research/joint-sources.json'))));
assert.equal(hash(JSON.stringify(require('./dist/afs-grail-data').models.grgm1200a)),d.grgmHash);
const file=f=>fs.readFileSync('research/joint-data/'+f.name);
for(const f of d.files){
 const bytes=file(f);assert.equal(hash(bytes),f.id);assert.equal(bytes.length,f.size);
 const raw=zlib.gunzipSync(bytes);assert.equal(raw.length,f.raw);
 for(const record of Object.values(d.models))for(const a of record.arcs.filter(a=>d.files[a.block]===f)){
  for(const [id,k] of ['a','b'].entries()){
   let prev;
   for(let i=0;i<=a.minutes;i++){
    const p=Array.from({length:6},(_,j)=>raw.readFloatLE(a.offset+48*i+id*24+j*4));
    if(!a[k]){assert(p.every(x=>x===0));continue;}
    const r=Math.hypot(...p.slice(0,3)),v=Math.hypot(...p.slice(3));
    assert(r>=1727.99&&r<=1840.01&&v>1.3&&v<2);
    if(prev)for(let j=0;j<3;j++)assert(Math.abs(p[j]-prev[j]-30*(p[j+3]+prev[j+3]))<1);
    prev=p;
   }
  }
 }
}
require('./dist/grail-survey').validate({version:1,optical:o});
for(const delta of [{field:'bad'},{link:0},{link:'1'},{link:51},{digest:'x'},{scope:'time'},{other:1}])assert.throws(()=>O.validate({...o,multiday:{...o.multiday,...delta}}));
assert.throws(()=>O.validate({...o,reconstruction:{...o.reconstruction,pad:0}}));
assert.throws(()=>O.validate({...O.defaults,multiday:o.multiday}));
const trial={rows:base.rows.map(([key])=>({key,day:key.slice(0,10),free_detect:0,best_detect:3,free_target:0,best_target:3,free_five:0,best_five:3})),
 method:'',selectedDesign:{sigma:.05},validation:Array(9).fill({detect_rate:0}),met:true};
const old=B.audit(trial,base,o),s=T.audit(old,d,o,ref);
assert.equal(s.orbits.arcs.length,66);assert.equal(s.orbits.arcs.filter(a=>a.paired).length,53);
assert.equal(s.orbits.arcs.reduce((x,a)=>x+a.minutes,0),197*1440);
assert.deepEqual(s.orbits.comparison.filter(r=>r.population==='Mission').map(r=>r.screened),[30,172,313,208,379,314,535,318,522]);
assert.equal(s.orbits.summary[0].detect_hits,942);
assert.equal(s.orbits.measuredReliability,null);assert(!s.met);
assert(s.orbits.rows.every(r=>!r.screened||r.passed&&r.checked&&r.paired));
const strict=T.audit(old,d,{...o,reconstruction:{...o.reconstruction,inflation:10}},ref);
assert(strict.orbits.summary[0].screened<s.orbits.summary[0].screened);
assert.equal(s.orbits.maneuvers.length,198);
assert.equal(s.orbits.maneuvers.filter(e=>e.dvx_m_s!==null).length,160);
assert(s.orbits.rows.every(r=>!r.screened||r.kbr_count>=10&&r.kbr_rms_m_s<=.05));
assert.equal(T.audit(old,d,{...o,multiday:{...o.multiday,link:.000001}},ref).orbits.summary[0].screened,0);
console.log('Joint arc continuity, data integrity, model comparison and withheld checks passed.');
async function replay(dir){
 await T.verify(d,m.id,o.multiday.digest);
 await assert.rejects(T.verify({...d,sources:'x'},m.id,o.multiday.digest));
 await assert.rejects(T.trace(d,'glgm3',0,async()=>new Response(new Uint8Array(2))));
 const worker=(await import('./dist/server/index.js')).default;
 const store=new Map(),env={BUCKET:{put:(k,v)=>store.set(k,v),head:k=>store.has(k),get:k=>({body:store.get(k)})}};
 const get=(path,opts)=>worker.fetch(new Request('https://test.invalid'+path,opts),env);
 for(const f of d.files){
  const url='/multiday-data/'+f.id,opts={method:'PUT',headers:{'content-length':f.size}};
  assert.equal((await get(url,{...opts,body:Buffer.alloc(f.size)})).status,422);
  assert.equal((await get(url,{...opts,body:file(f)})).status,204);
  assert.equal(hash(Buffer.from(await (await get(url)).arrayBuffer())),f.id);
 }
 const raw=fs.readFileSync(dir+'/survey.gz');assert.equal(hash(raw),m.id);
 const idx=JSON.parse(zlib.gunzipSync(raw)),geo=await O.unpack(idx,m,require('./dist/optical-geometry.json'));
 const h=await C.prepare(idx,m,require('./dist/comb-shadow.json'),o);
 const study=T.audit(B.audit(R.scan(idx,geo,o,h),base,o),d,o,ref),t=study.orbits;
 const counts=t.comparison.filter(r=>r.population==='Mission').map(r=>r.detect_hits);
 assert.deepEqual(counts,[1096,1471,1853,1499,1917,1599,2049,1604,2037]);
 assert(t.comparison.every(x=>x.detect_lower<.95));
 const a=t.rows.find(r=>r.screened),trace=await T.trace(d,t.field,a.arc_id,get);
 assert.equal(trace.length,4321);
 console.log('Verified default trial counts',counts);
 const prefix=process.env.JOINT_EXAMPLE;
 if(prefix){
  const csv=(name,rows)=>{
   const keys=Object.keys(rows[0]);
   fs.writeFileSync(prefix+'-'+name+'.csv',[keys.join(','),...rows.map(r=>keys.map(k=>r[k]).join(','))].join('\n')+'\n');
  };
  csv('comparison',t.comparison);csv('windows',t.rows);csv('arcs',t.arcs);csv('states',trace);csv('maneuvers',t.maneuvers);
  fs.writeFileSync(prefix+'.json',JSON.stringify({...study,settings:{version:1,optical:o,geometry:O.geometryId,digest:m.id,focus:a.key},trajectory:trace}));
 }
}
if(require.main===module&&process.argv[2])replay(process.argv[2]).catch(e=>{console.error(e);process.exitCode=1;});
