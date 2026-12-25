'use strict';
const fs=require('fs'),assert=require('assert/strict'),z=require('zlib');
const G=require('./dist/gap-afs'),T=require('./dist/multiday'),O=require('./dist/optical'),R=require('./dist/redshift'),B=require('./dist/orbit-study');
const d=require('./dist/adaptive.json'),ref=require('./dist/segmented.json'),m=require('./dist/grail-manifest.json');
const hash=b=>require('crypto').createHash('sha256').update(b).digest('hex');
const read=f=>fs.readFileSync('research/'+(f.name.startsWith('serial-')?'segment':'adaptive')+'-data/'+f.name);
const data=JSON.parse(z.gunzipSync(read(d.files[0]))),o=T.adaptive();
assert.equal(hash(JSON.stringify(d)),G.digest);assert.equal(d.index,m.id);
assert.equal(hash(JSON.stringify(ref)),data.training.at(-1));
assert.deepEqual(data.files,d.files.slice(1));
for(const f of d.files){
 const b=read(f);assert.equal(b.length,f.size);assert.equal(hash(b),f.id);
 if(!f.reference)continue;
 const base=d.refs.find(x=>x.id===f.reference);
 assert.deepEqual(base,ref.files.find(x=>x.id===f.reference));
 const raw=z.gunzipSync(b),orig=z.gunzipSync(read(base));
 assert.equal(raw.length,orig.length);
 for(let i=0;i<raw.length;i++)raw[i]^=orig[i];
 for(let i=0;i<raw.length;i+=24){
  const r=Math.hypot(raw.readFloatLE(i),raw.readFloatLE(i+4),raw.readFloatLE(i+8));
  assert(r>1727.99&&r<1840.01);
 }
}
for(const rec of Object.values(data.models.adaptive)){
 assert.equal(rec.rows.length,838);assert.equal(rec.arcs.length,79);
 for(const a of rec.arcs){
  for(const [s,r,n] of a.weights)assert(s>0&&r>=0&&r<=.98&&n>=0);
  if(a.folds.every(Boolean))for(const [j,count] of [a.a.count,a.b.count,a.link[0]].entries())assert.equal(a.folds[0][j]+a.folds[1][j],count);
 }
 for(const [key,id,,,,,boundary,g] of rec.rows){
  if(boundary){assert(!g);continue;}
  if(!rec.arcs[id].folds.every(Boolean))assert.equal(g.phase,null);
  for(const [l,h] of g.spans)assert(l>=+key.split('/')[1]&&h-l>=540);
 }
}
require('./dist/grail-survey').validate({version:1,optical:o});
for(const delta of [{syncHours:0},{latitude:95},{nodes:4.5},{speedLimit:0},{other:1}])
 assert.throws(()=>O.validate({...o,multiday:{...o.multiday,afs:{...o.multiday.afs,...delta}}}));
const nav=G.navigation(o.multiday.afs);
assert.equal(nav.fixes,288);assert(Math.abs(nav.effects[0].position_m-8.79407246)<1e-6);
assert(Math.abs(nav.effects[0].range_m-nav.effects[0].tx_clock_ns*.299792458)<1e-7);
assert.equal(G.scale(nav,0).afs_position_m,0);
assert.equal(G.scale(nav,null).afs_range_m,null);
assert.equal(G.navigation({...o.multiday.afs,nodes:4,elevation:85}).effects[0].position_m,null);
assert(G.navigation({...o.multiday.afs,syncHours:1}).effects[2].range_m<nav.effects[2].range_m);
console.log('Adaptive covariance, overlap partitions, data integrity and AFS geometry passed.');
async function replay(dir,prefix,draws){
 const request=async url=>new Response(read([...d.files,...d.refs].find(f=>url.endsWith(f.id))));
 await assert.rejects(T.loadSegments(d,m.id,async()=>new Response(Buffer.alloc(1)),G.digest));
 const verified=await T.loadSegments(d,m.id,request,G.digest);
 assert.equal((await T.trace(verified,'glgm3',0,request,'adaptive')).length,4321);
 const b=fs.readFileSync(dir+'/survey.gz');assert.equal(hash(b),m.id);
 const idx=JSON.parse(z.gunzipSync(b)),geo=await O.unpack(idx,m,require('./dist/optical-geometry.json'));
 const opt={...o,redshift:{...o.redshift,draws}};
 const h=await require('./dist/comb').prepare(idx,m,require('./dist/comb-shadow.json'),opt);
 const previous=JSON.parse(z.gunzipSync(fs.readFileSync('research/segment-data/solutions.gz')));
 const study=B.audit(R.scan(idx,geo,opt,h),require('./dist/grail-orbits.json'),opt);
 const result=G.audit(study,verified,opt,previous,idx,T),t=result.orbits;
 const mission=t.comparison.filter(r=>r.population==='Mission');
 if(draws===3)assert.deepEqual(mission.map(r=>r.detect_hits),[1643,2094,1646,2076,1764,2076,1643,2097,1663,2115,2277,2115]);
 assert.equal(t.counts.gap_qualified,53);
 assert(t.rows.every(r=>!r.gap_qualified||!r.ground_enough&&r.gap_measured&&r.gap_ka>=10&&r.gap_changes>=10&&!r.boundary));
 assert.equal(t.projection[0].detect_hits,t.summary[0].detect_hits);
 assert(!t.conditionalMet&&!result.met&&t.measuredReliability===null);
 console.log(draws,mission.map(r=>[r.detect_hits,+r.detect_rate.toFixed(5),+r.detect_lower.toFixed(5)]));
 if(!prefix)return;
 const selected=t.rows.find(r=>r.gap_qualified),w=study.rows.find(r=>r.key===selected.key);
 const day=idx.days.find(d=>d.day===w.day),g=verified.models.adaptive.glgm3.rows.find(a=>a[0]===w.key)[7];
 const trace=G.signature(day,w,g.spans,true);
 for(const [name,rows] of Object.entries({comparison:t.comparison,windows:t.rows,covariance:t.arcs,projection:t.projection,clocks:trace,cadence:t.nav.cadence,afs:t.nav.effects.map((a,i)=>i===3?{term:'residual per m/s',tx_clock_ns:a.tx_clock_ns,range_m:a.range_m,position_m:a.position_m,clock_ns:a.clock_ns}:a)})){
  const keys=Object.keys(rows[0]);
  fs.writeFileSync(prefix+'-'+name+'.csv',[keys.join(','),...rows.map(r=>keys.map(k=>r[k]).join(','))].join('\n')+'\n');
 }
 fs.writeFileSync(prefix+'.json',JSON.stringify({...result,settings:{version:1,optical:opt,geometry:O.geometryId,digest:m.id,focus:w.key}}));
}
if(require.main===module&&process.argv[2])replay(process.argv[2],process.env.AFS_EXAMPLE,+(process.argv[3]||3)).catch(e=>{console.error(e);process.exitCode=1;});
