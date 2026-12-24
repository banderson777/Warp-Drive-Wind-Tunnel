'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),zlib=require('node:zlib'),crypto=require('node:crypto');
const S=require('./dist/grail-survey'),P=require('./dist/precision'),E=require('./dist/error-study'),J=require('./dist/joint-filter'),meta=require('./dist/grail-manifest.json');
const p={...P.defaults,effects:{...E.defaults},filter:{...J.defaults,trials:1}};
const close=(a,b,tol=1e-7)=>assert(Math.abs(a-b)<tol,a+' differs from '+b);
const s=Array.from({length:240},(_,i)=>[i,1+(i>=120),0,Math.sin(i/8)*1e-4,Math.cos(i/15)*1e-4,0,383832000+60*(i+(i>=120?20:0))]);
const fake=()=>({tdop:1,pdop:2,affected:true,vectors:{g:[.2,.1,.3,.4],r1:[.1,.2,.3,1],r2:[-.5,-.2,.1,-1]}});
function simulate(k={},effect={},data=s,gain=fake){
 const trace=data.map(()=>({})),params={...p,effects:{...p.effects,...effect},filter:{...p.filter,...k}};
 const result=J.run(data,params,gain,1,trace);
 return {...result,trace};
}
for(const option of [{trials:0},{alpha:-1},{speed:NaN},{burst:0},{outage:-1},{alpha:1.5},{start:200}])
 assert.throws(()=>P.validate({...p,filter:{...J.defaults,...option}}));
const a=simulate(),off=simulate({alpha:0}),zero=simulate({scale:0});
assert.equal(off.rows[2].position_mm,off.rows[3].position_mm);
assert.equal(off.rows[2].scale_rmse,off.rows[3].scale_rmse);
assert(a.trace.some(q=>q.kf_next_noise_factor>3));
assert.equal(simulate({}, {},s,()=>null).rows[3].timing_ps,null);
assert.deepEqual(a,simulate());
const changed=s.map((r,i)=>i<175?r:[...r.slice(0,3),r[3]*2,r[4]*.4,...r.slice(5)]);
assert.deepEqual(a.trace.slice(0,175),simulate({}, {},changed).trace.slice(0,175));
for(let i=40;i<a.trace.length;i++){
 const u=a.trace[i],v=zero.trace[i];
 close(u.kf_scale-v.kf_scale,1,1e-5);
 close(u.kf_sigma,v.kf_sigma);close(u.kf_next_noise_factor,v.kf_next_noise_factor);
}
const blind=simulate({start:0,outage:1440});
assert(blind.trace.every(t=>!t.kf_tracking&&t.kf_diff_obs_mm===null));
close(blind.rows[1].scale_rmse,blind.rows[3].scale_rmse);
const white=simulate({}, {amplitude:0,ripple:0,offset:0,orbit:0,speed:0,floor:0});
close(white.rows[3].mean_sigma,1/P.screen(s,p).quadratic_snr,1e-9);
const stats=simulate({trials:128,burst:1});
assert(Math.abs(stats.rows[3].normalized_rmse-1)<.24);
console.log('Causality, seed, null response, dropout, fixed equivalence, white GLS and dispersion passed.',stats.rows[3].normalized_rmse);
if(process.argv[2]){
 const b=fs.readFileSync(process.argv[2]+'/survey.gz');assert.equal(crypto.createHash('sha256').update(b).digest('hex'),meta.id);
 const index=JSON.parse(zlib.gunzipSync(b)),settings={...S.defaults,digest:meta.id,precision:{...p,filter:{...J.defaults}}};
 const data=S.search(index,settings),selected=data.rows[0],detail=S.inspect(index,settings,selected),cmp=data.comparison;
 assert.equal(cmp.daily.length,197);assert.equal(data.rows.length,7290);
 assert.equal(new Set(cmp.daily.map(r=>r.day)).size,197);
 for(const day of cmp.daily){
  assert(!data.rows.some(r=>r.day===day.day&&(r.hours>day.hours||r.hours===day.hours&&r.hour<day.hour)));
 }
 console.table(cmp.rows);
 const alt=(filter)=>S.comparison(index,{...settings,precision:{...settings.precision,filter:{...J.defaults,...filter}}},data.rows);
 const clean=alt({burst:1}),nullTest=alt({scale:0});
 for(let i=1;i<4;i++){
  assert.equal(cmp.rows[i].null_hits,nullTest.rows[i].hits);
  close(cmp.rows[i].scale_rmse,nullTest.rows[i].scale_rmse,1e-6);
 }
 console.log('No burst',clean.rows.map(r=>[r.position_mm,r.scale_rmse]),'zero-signal hits',nullTest.rows.map(r=>r.hits));
 if(process.env.JOINT_EXAMPLE){
  const prefix=process.env.JOINT_EXAMPLE;
  function write(suffix,rows){
   const keys=Object.keys(rows[0]);
   fs.writeFileSync(prefix+suffix+'.csv',[keys.join(','),...rows.map(r=>keys.map(k=>r[k]).join(','))].join('\r\n'));
  }
  write('-daily',cmp.daily.flatMap(({rows,...day})=>rows.map(row=>({...day,...row}))));
  write('-comparison',[cmp,clean,nullTest].flatMap((u,i)=>u.rows.map(row=>({scenario:['Tracking burst','Steady tracking','No gravity signal'][i],...row}))));
  write('-epochs',detail.trace);
  fs.writeFileSync(prefix+'.json',JSON.stringify({...data,selected,trace:detail.trace,experiment:detail.precision,controls:[{burst:1,comparison:clean},{scale:0,comparison:nullTest}]}));
 }
}
