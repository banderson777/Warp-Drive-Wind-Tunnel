'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const T=require('./dist/tracking'),O=require('./dist/optical'),R=require('./dist/redshift'),C=require('./dist/comb');
const {fit,hiddenFraction}=require('./research/build-tracking.cjs');
const o=T.settings(),data=require('./dist/grail-tracking.json'),m=require('./dist/grail-manifest.json');
require('./dist/grail-survey').validate({version:1,optical:o});
for(const delta of [{digest:'x'},{min:9},{min:11.2},{tolerance:Infinity},{extra:1}]){
 assert.throws(()=>O.validate({...o,tracking:{...o.tracking,...delta}}));
}
assert.throws(()=>O.validate({...o,minutes:30}));
assert.throws(()=>O.validate({...O.defaults,tracking:o.tracking}));
const x=[1,0,0],y=[0,1,0],z=[0,0,1];
assert.equal(hiddenFraction(x,x,y,z,z),1);
assert(hiddenFraction(x,x,y,y,y)<1e-12);
const toy=Array.from({length:25},(_,i)=>['p',60*i,Math.sin(i),3*Math.sin(i)+i+5]);
assert(Math.abs(fit(toy).gain-3)<1e-10);
assert.equal(fit([...toy.slice(0,9),...toy.slice(16)]).gain,null);
const source=fs.readFileSync('research/tracking-sources.json','utf8').replaceAll('\r\n','\n');
const hash=b=>require('node:crypto').createHash('sha256').update(b).digest('hex');
assert.equal(hash(source),data.sourceDigest);
assert.equal(JSON.parse(source).length,1391);assert.equal(data.tdm,1186);
assert.equal(hash(JSON.stringify(data)),o.tracking.digest);
const rows=data.rows.map(([key,n])=>({key,day:key.slice(0,10),minutes:n-1,free_detect:0,best_detect:3,free_target:0,best_target:3,free_five:0,best_five:3}));
const example={rows,selectedDesign:{sigma:.05},met:true};
const t=T.audit(example,data,o);
assert.equal(t.met,false);assert.equal(t.tracking.independentSigma,null);
assert.equal(t.tracking.independentReliability,null);
assert.deepEqual(t.tracking.summary.map(x=>[x.overlap,x.fitted,x.consistent]),[[457,439,418],[209,202,191],[248,237,227]]);
assert.equal(t.tracking.summary[0].detect_hits,418*3);
assert.equal(t.tracking.summary[0].perfect_overlap_rate,457/838);
assert.throws(()=>T.audit(example,{...data,rows:data.rows.slice(1)},o));
assert.equal(T.audit({...example,selectedDesign:{sigma:0}},data,o).tracking.summary[0].detect_hits,0);
console.log('GRAIL tracking geometry, coverage, provenance and independence checks passed.');
async function replay(dir){
 await T.verify(data,m.id);
 await assert.rejects(T.verify({...data,tdm:0},m.id));
 const raw=fs.readFileSync(dir+'/survey.gz');assert.equal(hash(raw),m.id);
 const idx=JSON.parse(require('node:zlib').gunzipSync(raw)),g=await O.unpack(idx,m,require('./dist/optical-geometry.json'));
 const h=await C.prepare(idx,m,require('./dist/comb-shadow.json'),o);
 const study=T.audit(R.scan(idx,g,o,h),data,o),a=study.tracking.summary[0];
 assert.equal(a.detect_hits,1729);assert.equal(a.five_hits,1788);assert.equal(a.target_hits,1458);
 assert.equal(study.validation[1].detect_hits,1006);assert.equal(study.validation[2].detect_hits,2507);
 assert(!study.tracking.conditionalMet&&study.assumedCalibrationMet&&!study.met);
 console.log(a);
 if(process.env.TRACKING_EXAMPLE){
  const prefix=process.env.TRACKING_EXAMPLE;
  fs.writeFileSync(prefix+'.json',JSON.stringify({...study,settings:{version:1,optical:o,geometry:O.geometryId,digest:m.id}}));
  for(const name of ['rows','summary']){
   const out=study.tracking[name],keys=Object.keys(out[0]);
   fs.writeFileSync(prefix+'-'+name+'.csv',[keys.join(','),...out.map(r=>keys.map(k=>r[k]).join(','))].join('\n')+'\n');
  }
 }
}
if(require.main===module&&process.argv[2])replay(process.argv[2]).catch(e=>{console.error(e);process.exitCode=1;});
