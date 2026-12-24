'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),K=require('./dist/kepler-fit'),T=require('./dist/orbit-study');
const m=require('./dist/grail-manifest.json'),O=require('./dist/optical'),R=require('./dist/redshift'),C=require('./dist/comb');
const d=require('./dist/grail-orbits.json'),o=T.settings(),hash=b=>require('node:crypto').createHash('sha256').update(b).digest('hex');
assert.equal(d.sources,hash(fs.readFileSync('research/orbit-sources.json','utf8').replaceAll('\r\n','\n')));
assert.equal(hash(JSON.stringify(d)),o.reconstruction.digest);assert.equal(d.records,11346517);assert.equal(d.files,377);
assert.equal(d.index,m.id);assert.equal(d.rows.length,838);
require('./dist/grail-survey').validate({version:1,optical:o});
for(const delta of [{min:9},{pad:42},{rms:NaN},{inflation:0},{junk:1},{digest:'x'}])
 assert.throws(()=>O.validate({...o,reconstruction:{...o.reconstruction,...delta}}));
assert.throws(()=>O.validate({...o,minutes:40}));
assert.throws(()=>O.validate({...o,tracking:require('./dist/tracking').settings().tracking}));
const q=[.995,.005,.003,.4,2.2,1.568];
for(const node of [1,2.2,3,3.5,4,5]){
 q[4]=node;
 const input=Array.from({length:201},(_,i)=>{
  const t=(i-100)*60,r={t,g:[379000+5000*Math.cos(t/14000),1000+t,25000+3000*Math.sin(t/14000),-.35*Math.sin(t/14000),1,.2*Math.cos(t/14000)]};
  return {...r,y:K.predict(q,r)};
 });
 const fit=K.solve(input);
 assert(fit&&fit.err<1e-6);
 assert(Math.abs(fit.q[0]-q[0])<1e-8);
 assert.equal(K.solve(input.slice(0,30)),null);
 const held=input.slice(0,20).map(r=>({...r,kind:'hold',y:r.y+2}));
 assert(Math.abs(K.test(fit,held).sRms-2)<1e-6);
 const v=K.state(q,320),r=Math.hypot(...v.slice(0,3)),speed=Math.hypot(...v.slice(3));
 assert(Math.abs(speed**2-4902.8*(2/r-1/(q[0]*1800)))<1e-10);
}
assert.equal(K.inverse([[1,1],[1,1]]),null);
const sample={rows:d.rows.map(([key])=>({key,day:key.slice(0,10),minutes:360,free_detect:0,best_detect:3,free_target:0,best_target:3,free_five:0,best_five:3})),
 selectedDesign:{sigma:.05},validation:Array(9).fill({detect_rate:0}),met:true};
const result=T.audit(sample,d,o);
assert.deepEqual(result.orbits.summary.map(x=>[x.paired,x.checked,x.passed,x.screened]),[[576,343,181,30],[282,158,95,30],[294,185,86,0]]);
assert.equal(result.orbits.measuredReliability,null);
assert.equal(result.met,false);
assert.equal(T.trace(result.orbits.rows.find(r=>r.paired)).length,361);
assert.equal(T.audit({...sample,selectedDesign:{sigma:0}},d,o).orbits.summary[0].screened,0);
assert.throws(()=>T.audit(sample,{...d,rows:d.rows.slice(1)},o));
console.log('Orbit fitting, held-out Doppler checks, provenance, state vectors and eligibility passed.');
async function replay(dir){
 await T.verify(d,m.id);await assert.rejects(T.verify({...d,files:42},m.id));
 const read=file=>fs.readFileSync(require('path').join(dir,file)),bytes=read('survey.gz');
 assert.equal(hash(bytes),m.id);
 const {ephemeris,odf}=require('./research/sband.cjs');
 const moon=ephemeris(read('de440s.bsp')),v=moon(390000000);
 assert(Math.hypot(...v.slice(0,3))>350000&&Math.hypot(...v.slice(0,3))<410000);
 for(let i=0;i<3;i++)assert(Math.abs((moon(390000001)[i]-moon(389999999)[i])/2-v[i+3])<1e-7);
 const check=odf(read('gralugf2012_065_1101smmmv1.odf'),'a',z=>{assert.equal(new Date(z.ms).getUTCSeconds(),30);});
 assert.deepEqual(check,{total:23636,sampled:394});
 const idx=JSON.parse(require('node:zlib').gunzipSync(bytes)),g=await O.unpack(idx,m,require('./dist/optical-geometry.json'));
 const h=await C.prepare(idx,m,require('./dist/comb-shadow.json'),o),base=R.scan(idx,g,o,h);
 for(const pad of [0,180]){
  const optical={...o,reconstruction:{...o.reconstruction,pad}},s=T.audit(base,d,optical),r=s.orbits.summary[0];
  assert.equal(r.detect_hits,pad?1096:1093);
  assert(!s.orbits.conditionalMet&&!s.met);
  console.log(pad,r);
  const prefix=process.env.ORBIT_EXAMPLE;
  if(prefix){
   const csv=(file,rows)=>{
    const keys=Object.keys(rows[0]);
    fs.writeFileSync(prefix+'-'+file+'.csv',[keys.join(','),...rows.map(r=>keys.map(k=>r[k]).join(','))].join('\n')+'\n');
   };
   csv('summary-'+pad,s.orbits.summary);
   if(pad){
    csv('intervals',s.orbits.rows.map(({a_q,b_q,...rest})=>rest));
    const a=s.orbits.rows.find(r=>r.screened);
    csv('states',T.trace(a));
    fs.writeFileSync(prefix+'.json',JSON.stringify({...s,settings:{version:1,optical,geometry:O.geometryId,digest:m.id,focus:a.key}}));
   }
  }
 }
}
if(require.main===module&&process.argv[2])replay(process.argv[2]).catch(e=>{console.error(e);process.exitCode=1;});
