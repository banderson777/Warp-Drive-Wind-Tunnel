'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),zlib=require('node:zlib'),crypto=require('node:crypto');
const F=require('./dist/flight-lab'),S=require('./dist/grail-survey'),meta=require('./dist/grail-manifest.json');
const dir=process.argv[2],site=process.argv[3];
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const bytes=fs.readFileSync(dir+'/survey.gz');assert.equal(hash(bytes),meta.id);assert.equal(bytes.length,meta.size);
async function seed(){
 const url=new URL('/grail-data/'+meta.id,site);assert.equal(url.protocol,'https:');
 const put=await fetch(url,{method:'PUT',body:bytes,redirect:'error'});assert.equal(put.status,204);
 const get=await fetch(url);assert.equal(hash(Buffer.from(await get.arrayBuffer())),meta.id);
 console.log('Published and verified',meta.size,'bytes of public derived GRAIL observations.');
}
async function test(){
 assert.throws(()=>S.validate({...S.defaults,count:4}));
 const worker=(await import('./dist/server/index.js')).default;
 const res=await worker.fetch(new Request('https://test.invalid/grail-data/'+meta.id,{method:'PUT',headers:{'content-length':meta.size},body:Buffer.alloc(meta.size)}),{});
 assert.equal(res.status,422);
 const index=JSON.parse(zlib.gunzipSync(bytes)),settings={...S.defaults,digest:meta.id};
 assert.equal(index.days.reduce((n,d)=>n+d.rows.length,0),280129);
 for(const d of index.days){
  assert.equal(Object.keys(d.hashes).length,7);
  for(const [name,id] of Object.entries(d.hashes))assert.equal(hash(fs.readFileSync(dir+'/'+name)),id);
 }
 const result=S.search(index,settings);
 assert.equal(result.counts.tested,15563);assert.equal(result.rows.length,7290);
 assert.equal(result.counts.consistent,0);assert(result.coverage.every(d=>d.eligible>0));
 const local=async u=>new Response(fs.readFileSync(dir+'/'+u.split('/').at(-1)));
 for(const k of ['score','afs_gravity_mm','afs_independent_mm','gravity_ps']){
  const r=result.rows.reduce((x,y)=>y[k]>x[k]?y:x);
  const {lat,lon,count,mask,drift}=settings,{day,hour,hours}=r;
  const digest=index.days.find(d=>d.day===day).digest;
  const replay=await F.run({...F.defaults,mission:'raw',phaseClock:1,lat,lon,count,mask,drift,day,hour,hours,digest},undefined,local);
  const s=replay.summary,f=replay.isolation;
  console.log(k,day,hour,hours,r.gravity_ps,f.independent_rms_ns*1000,r.afs_gravity_mm,s.afs_position_m.rms*1000);
  assert(Math.abs(r.gravity_ps-f.independent_rms_ns*1000)<1e-6);
  assert(Math.abs(r.afs_gravity_mm-s.afs_position_m.rms*1000)<1e-6);
  assert(Math.abs(r.afs_after_mm-s.after_position_m.rms*1000)<1e-4);
 }
 const toy=Array.from({length:180},(_,i)=>{
  const g=Math.sin(i*.13),k=Math.cos(i*.11);
  return [i,1,g+3*k+i*i*.05+Math.sin(i*1.25)*.02,g,k,1,i*60];
 });
 const trial=S.windowFit({day:'synthetic'},0,3,toy,2,null);
 assert(trial.consistent&&Math.abs(trial.gravity_scale-1)<.01);
 for(const t of toy)t[4]=t[3]*4;
 assert.equal(S.windowFit({day:'synthetic'},0,3,toy,1,null),null);
 if(process.env.SURVEY_EXAMPLE){
  const f=process.env.SURVEY_EXAMPLE,keys=Object.keys(result.rows[0]);
  fs.writeFileSync(f+'.json',JSON.stringify(result));
  fs.writeFileSync(f+'.csv',[keys.join(','),...result.rows.map(r=>keys.map(k=>r[k]).join(','))].join('\r\n'));
 }
 console.log('Verified 1,379 inputs, raw replays, synthetic signal and rank-deficient case.');
}
(site?seed():test()).catch(e=>{console.error(e.stack);process.exitCode=1});
