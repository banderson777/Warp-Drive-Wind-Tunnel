'use strict';
const assert=require('node:assert/strict'),T=require('./dist/technology'),R=require('./dist/requirements'),C=require('./dist/carrier');
const F=require('./dist/fusion'),P=require('./dist/precision'),S=require('./dist/grail-survey'),I=require('./dist/isolation'),E=require('./dist/error-study'),J=require('./dist/joint-filter');
const close=(a,b,tol=1e-6)=>assert(Math.abs(a-b)<=tol*Math.max(Math.abs(b),1e-8),a+' vs '+b);
const t=T.defaults,f=F.defaults;
const p={...P.defaults,effects:E.defaults,filter:{...J.defaults,trials:128},carrier:{...C.defaults,bias:.05,channels:6},isolation:I.defaults,requirements:{...R.defaults,technology:t,fusion:f}};
P.validate(p);
close(F.familyThreshold(1),5);
close(F.familyThreshold(100),5.824364,1e-4);
for(const change of [{laser:null},{link_step:1.5},{time_fs:0},{memory_min:0},{laser_mm:Infinity},{rate_um_s:-1},{extra:1}]){
 assert.throws(()=>P.validate({...p,requirements:{...p.requirements,fusion:{...f,...change}}}));
}
const [v,w]=T.variances(1000,C.wavelength);
const series=Array.from({length:128},(_,i)=>({first:i===0,minute:i,tdb:i*60,
 model:[1,i/60,(i/60)**2,Math.sin(i/8),Math.cos(i/8),Math.sin(i/4),Math.cos(i/4),Math.sin(i/6)*120,Math.sin(i/9)*140],
 range:{mean:4,diff:2,value:1,r:v*1e7,align:[{slot:10,reset:i%35===0,value:1,r:w}],terms:[[10,Math.sqrt(1e7)]]}}));
const env=R.prepare(p,series),a={from:10,to:125},design=F.build(env,a,t);
const off={...f,laser:false,rate:false,exchange:false},radio=F.fit(design,off);
close(radio.z,T.run(env,a,t,R));
assert.equal(F.fit(design,off,false).z,0);
const full=F.fit(design,f);
assert(full.z>=radio.z&&full.z>=F.fit(design,f,false).z);
assert(full.z>=F.fit(design,{...f,bias_fs:100}).z);
assert(full.z>=F.fit(design,{...f,laser:false}).z);
assert(full.z>=F.fit(design,{...f,link_step:3}).z);
assert.equal(full.laser,23);assert.equal(full.rate,115);
const single=F.fit(design,{...off,exchange:true,link_step:120});
close(single.z,radio.z,1e-5);
for(const seed of [17,100,4253]){
 const fit=scale=>F.fit(design,f,true,null,P.random(seed),scale);
 close(fit(1).scale-fit(0).scale,1);close(fit(2).scale-fit(0).scale,2);
 close(fit(0).se,full.se);
}
const singular=series.map(s=>({...s,model:s.model.slice(0,8).concat(s.model[7])}));
assert.equal(F.fit(F.build(R.prepare(p,singular),a,t),f).z,0);
assert.equal(F.analyze(env,[],true,5).detail,null);
assert.equal(F.pool([],5,f).meets5,0);
console.log('Matched AFS control, zero coverage, measurement cadence, rank loss, bias covariance, sensor removal and paired injections passed.');
if(require.main===module&&process.argv[2]){
 const fs=require('fs'),b=fs.readFileSync(process.argv[2]+'/survey.gz'),meta=require('./dist/grail-manifest.json');
 assert.equal(require('crypto').createHash('sha256').update(b).digest('hex'),meta.id);
 const index=JSON.parse(require('zlib').gunzipSync(b)),settings={...S.defaults,digest:meta.id,precision:p};
 const result=S.search(index,settings),m=result.comparison.requirements;
 const best=m.all[0],selected=result.rows.find(r=>r.day===best.day&&r.hour===best.hour&&r.hours===best.hours);
 const detail=S.inspect(index,settings,selected),d=detail.precision.filter.isolation.requirements.detail;
 const {all,...summary}=m;
 console.log(summary,d.arc,d.limits,d.hits,d.nulls);
 assert.equal(all.length,344);assert.equal(m.meets5,22);assert.equal(m.meetsPower,10);
 assert.equal(m.without5,22);assert.equal(m.needsAFS,0);assert.equal(m.alternate5,0);assert.equal(m.tracking5,0);
 assert.equal(m.fastest5.first_5min,142);
 close(best.fused_z,9.607906);close(d.rows[0].expected_z,best.fused_z);
 assert(all.every(x=>x.fused_z+1e-7>=Math.max(x.no_afs_z,x.tracking_z,x.afs_z)));
 assert.equal(d.nulls,0);assert.equal(d.trials.length,128);
 for(const r of d.trials)close(r.scale-r.null_scale,1);
 const rms=Math.sqrt(d.trials.reduce((s,r)=>s+r.null_z**2,0)/d.trials.length);
 assert(rms>.75&&rms<1.25);
 const day=index.days.find(x=>x.day===best.day);
 const verify=time_fs=>{
  const precision={...p,requirements:{...p.requirements,fusion:{...f,time_fs}}};
  return S.replayDay(day,{...settings,precision},selected).isolation.requirements.arcs.find(x=>x.start===best.start).fused_z;
 };
 for(const [field,z] of [['limit_5',5],['limit_target',m.target]]){
  const limit=d.limits.find(x=>x.key==='time_fs')[field];
  assert(verify(limit)>=z&&verify(limit*1.001)<z);
 }
 const dir=process.env.FUSION_EXAMPLE;
 if(dir){
  function save(name,rows){
   const keys=Object.keys(rows[0]);
   fs.writeFileSync(dir+'-'+name+'.csv',[keys.join(','),...rows.map(r=>keys.map(k=>r[k]).join(','))].join('\r\n'));
  }
  for(const [key,rows] of Object.entries({stretches:all,controls:d.rows,limits:d.limits,duration:d.curve,trials:d.trials}))save(key,rows);
  fs.writeFileSync(dir+'.json',JSON.stringify({...result,selected,trace:detail.trace,experiment:detail.precision}));
 }
}
