'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),zlib=require('node:zlib'),crypto=require('node:crypto');
const S=require('./dist/grail-survey'),P=require('./dist/precision'),E=require('./dist/error-study'),J=require('./dist/joint-filter'),C=require('./dist/carrier'),I=require('./dist/isolation'),meta=require('./dist/grail-manifest.json');
const p={...P.defaults,effects:E.defaults,filter:J.defaults,carrier:{...C.defaults,bias:.05,channels:6},isolation:I.defaults};
const close=(a,b,tol=1e-7)=>assert(Math.abs(a-b)<tol,a+' differs from '+b);
for(const v of [{pdop:0},{pdop:101},{pdop:NaN}])assert.throws(()=>P.validate({...p,isolation:v}));
const state={avg:0,n:0,slot:0};
for(let i=0;i<15;i++){
 const a=I.align(state,i*3,i*3+C.wavelength*(123+.042+(i>=10?1:0)),1,.01,C.defaults);
 close(a.offset,.042);close(a.corrected,i*3);assert.equal(a.reset,i===0||i===10);
}
const links=Array.from({length:12},(_,j)=>{
 const z=.08+j*.07,r=Math.sqrt(1-z*z);
 return {id:j+1,h:[r*Math.cos(1.7*j),r*Math.sin(1.7*j),z,1],elevation_deg:z,range_m:2e6,radial_los:.98};
});
const frame=C.prepare(links,12);
for(let cap=4;cap<=12;cap++){
 const {ref,optimized}=I.plan(frame,cap,12);
 assert(optimized&&optimized.g.pdop<=12);assert.equal(optimized.links.length,cap);
 assert(I.info(ref?.g)<=I.info(optimized.g)+1e-16);
 if(cap===4)assert.equal(I.info(optimized.g),0);
 if(cap===12)close(I.info(optimized.g),I.info(frame.all),1e-14);
}
const pooled=I.summarize([{sigma:1,scale:1,null_scale:0},{sigma:.5,scale:2,null_scale:1}]);
close(pooled.scale,1.8);close(pooled.expected_z,Math.sqrt(5));
assert.equal(I.summarize([]).z,null);
console.log('Bias, slip reset, selection, PDOP limit and pooling checks passed.');
if(process.argv[2]){
 const b=fs.readFileSync(process.argv[2]+'/survey.gz');assert.equal(crypto.createHash('sha256').update(b).digest('hex'),meta.id);
 const index=JSON.parse(zlib.gunzipSync(b)),settings={...S.defaults,digest:meta.id,precision:p};
 const data=S.search(index,settings),selected=data.rows[0],detail=S.inspect(index,settings,selected),m=data.comparison.isolation;
 assert.equal(data.comparison.daily.length,197);assert.equal(m.rows[2].estimable,192);
 assert.equal(m.rows[2].hits,0);assert.equal(m.rows[2].null_hits,0);assert(m.rows[0].null_hits>0);
 for(const t of detail.trace)assert(t.iso_2_information+1e-16>=t.iso_1_information);
 const check=(name,q)=>{
  const result=S.comparison(index,{...settings,precision:q},data.rows).isolation;
  console.log(name,result.rows.map(r=>[r.hits,r.null_hits,r.z,r.expected_z]));
  return result;
 };
 const nullRun=check('Zero signal',{...p,filter:{...p.filter,scale:0}});
 const clean=check('No phase bias',{...p,carrier:{...p.carrier,bias:0}});
 for(let j=0;j<3;j++){
  close(nullRun.rows[j].z,m.rows[j].null_z,1e-5);
  assert.equal(nullRun.rows[j].hits,m.rows[j].null_hits);
  if(j)close(clean.rows[j].z,m.rows[j].z,1e-5);
 }
 const full=check('All channels',{...p,carrier:{...p.carrier,channels:36}});
 close(full.rows[1].z,full.rows[2].z);
 const day=index.days.find(t=>t.day===selected.day);
 const alt=S.replayDay(day,{...settings,precision:{...p,range:100,filter:{...p.filter,radial:1000,speed:1e5,outage:1440}}},selected);
 const same=S.replayDay(day,settings,selected);
 assert.deepEqual(alt.isolation,same.isolation);
 console.log('No dependency on auxiliary orbit tracking or precision transfer.');
 if(process.env.ISO_EXAMPLE){
  const prefix=process.env.ISO_EXAMPLE;
  function write(suffix,rows){
   const keys=Object.keys(rows[0]);
   fs.writeFileSync(prefix+suffix+'.csv',[keys.join(','),...rows.map(r=>keys.map(k=>r[k]).join(','))].join('\r\n'));
  }
  const controls={nominal:m,nullRun,clean,full};
  write('-comparison',Object.entries(controls).flatMap(([scenario,x])=>x.rows.map(r=>({scenario,...r}))));
  write('-daily',data.comparison.daily.flatMap(d=>d.isolation.rows.map(r=>({day:d.day,hour:d.hour,hours:d.hours,...r}))));
  write('-channels',detail.precision.filter.isolation.logs);
  fs.writeFileSync(prefix+'.json',JSON.stringify({...data,selected,trace:detail.trace,experiment:detail.precision,controls}));
 }
}
