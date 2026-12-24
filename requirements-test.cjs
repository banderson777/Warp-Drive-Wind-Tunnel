'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),zlib=require('node:zlib'),crypto=require('node:crypto');
const S=require('./dist/grail-survey'),P=require('./dist/precision'),E=require('./dist/error-study'),J=require('./dist/joint-filter'),C=require('./dist/carrier'),I=require('./dist/isolation'),R=require('./dist/requirements'),meta=require('./dist/grail-manifest.json');
const p={...P.defaults,effects:E.defaults,filter:J.defaults,carrier:{...C.defaults,bias:.05,channels:6},isolation:I.defaults,requirements:R.defaults};
const close=(a,b,tol=1e-7)=>assert(Math.abs(a-b)<tol,a+' differs from '+b);
for(const option of [{power:0},{speed:0},{minutes:1441},{floor:Infinity},{clock:-1},{ranging:1e7}]){
 assert.throws(()=>P.validate({...p,requirements:{...R.defaults,...option}}));
}
close(R.goal({power:50}),5);close(R.goal({power:90}),6.281551566);
const s=Array.from({length:120},(_,i)=>({first:i===0||i===61,minute:i,tdb:i*60+(i>=90?60:0),
 model:[1,i,i*i,0,0,0,0,Math.sin(i/8),Math.sin(i/4)*10],
 range:i===30?null:{mean:.1,diff:.2,value:1,r:4,align:[{slot:10,reset:i%20===0,value:1,r:2}],terms:[[10,1]]}}));
const arcs=R.spans(s,1440);assert.deepEqual(arcs.map(r=>[r.from,r.to]),[[0,30],[31,61],[61,90],[90,120]]);
assert(R.spans(s,12).every(r=>r.to-r.from<=13));
const env=R.prepare(p,s);
const z=R.forecast(env,R.base,31,61);
assert(z>0);close(R.forecast(env,Object.fromEntries(R.keys.map(k=>[k,.5])),31,61),2*z);
assert(R.forecast(env,R.ideal,31,61)>=z);
const u=R.analyze({...p,requirements:{...R.defaults,...R.base}},s,true);
assert(u.arcs.every(a=>a.candidate_z===a.reference_z));
assert(u.detail.curve.every((r,i,v)=>!i||r.candidate_z>=v[i-1].candidate_z-1e-7));
assert(!R.analyze(p,s.map(t=>({...t,range:null})),true).detail);
console.log('Validation, independent arc resets, time cap, signal-free forecast, scaling and zero coverage passed.');
if(require.main===module&&process.argv[2]){
 const b=fs.readFileSync(process.argv[2]+'/survey.gz');assert.equal(crypto.createHash('sha256').update(b).digest('hex'),meta.id);
 const index=JSON.parse(zlib.gunzipSync(b)),settings={...S.defaults,digest:meta.id,precision:p};
 const data=S.search(index,settings),m=data.comparison.requirements;
 assert.equal(m.all.length,344);assert.equal(m.meets5,16);assert.equal(m.meetsPower,8);
 assert(m.pooled_ideal<5);assert.equal(m.fastest5.first_5min,69);assert.equal(m.fastestPower.first_target_min,147);
 const best=m.all[0],selected=data.rows.find(r=>r.day===best.day&&r.hour===best.hour&&r.hours===best.hours);
 const detail=S.inspect(index,settings,selected),test=detail.precision.filter.isolation.requirements.detail;
 const {arc,limits,check}=test;
 close(best.candidate_z,arc.candidate_z);assert.equal(check.null_hits,0);
 assert(arc.candidate_z>9&&arc.candidate_z<10);
 assert(test.joint_5>75&&test.joint_5<76);assert(test.joint_power>94&&test.joint_power<96);
 assert(test.curve[arc.first_5min-1].candidate_z<5&&test.curve[arc.first_5min].candidate_z>=5);
 assert(test.curve[arc.first_target_min-1].candidate_z<m.target&&test.curve[arc.first_target_min].candidate_z>=m.target);
 const day=index.days.find(d=>d.day===best.day);
 const at=factor=>{
  const pp={...p,requirements:{...p.requirements,radial:factor,ranging:factor}};
  return S.replayDay(day,{...settings,precision:pp},selected).isolation.requirements.arcs.find(a=>a.start===arc.start).candidate_z;
 };
 assert(at(test.joint_5)>=5&&at(test.joint_5*.999)<5);
 assert(at(test.joint_power)>=m.target&&at(test.joint_power*.999)<m.target);
 const same=S.replayDay(day,{...settings,precision:{...p,requirements:{...p.requirements,...R.base}}},selected).isolation;
 close(same.requirements.daily_candidate,1/same.trials[2][0].sigma);
 const verify=[];
 for(const factor of [test.joint_5,test.joint_power]){
  const precision={...p,requirements:{...p.requirements,radial:factor,ranging:factor},filter:{...p.filter,trials:128}};
  const v=S.inspect(index,{...settings,precision},selected).precision.filter.isolation.requirements.detail;
  assert.equal(v.arc.start,arc.start);assert.equal(v.check.null_hits,0);
  verify.push({factor,expected_z:v.arc.candidate_z,trials:v.check.trials,hits:v.check.hits,null_hits:v.check.null_hits,mean_sigma:v.check.mean_sigma,scale_rmse:v.check.scale_rmse});
 }
 console.log(best,m.pooled_ideal,verify);
 if(process.env.REQ_EXAMPLE){
  const prefix=process.env.REQ_EXAMPLE;
  function write(suffix,rows){
   const keys=Object.keys(rows[0]);
   fs.writeFileSync(prefix+suffix+'.csv',[keys.join(','),...rows.map(r=>keys.map(k=>r[k]).join(','))].join('\r\n'));
  }
  write('-stretches',m.all);write('-limits',limits);write('-duration',test.curve);write('-verification',verify);
  fs.writeFileSync(prefix+'.json',JSON.stringify({...data,selected,trace:detail.trace,experiment:detail.precision,verify}));
 }
}
