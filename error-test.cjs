'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),zlib=require('node:zlib'),crypto=require('node:crypto');
const P=require('./dist/precision'),S=require('./dist/grail-survey'),E=require('./dist/error-study'),meta=require('./dist/grail-manifest.json');
const p={...P.defaults,effects:E.defaults};
const close=(x,y,tol=1e-7)=>assert(Math.abs(x-y)<tol,x+' vs '+y);
for(const invalid of [{memory:0},{rho:1.01},{calibration:101},{floor:-1},{orbit:Infinity},{ripple:null}])
 assert.throws(()=>P.validate({...p,effects:{...E.defaults,...invalid}}));
const s=Array.from({length:180},(_,i)=>[i,i<90?1:2,0,Math.sin(i/8)*1e-5,Math.cos(i/15)*1e-5,0,383832000+60*(i<90?i:i+30)]);
const w=s.map((_,i)=>Math.sin(i/70)),m=E.model(p.effects);
for(const r of m.decay){
 const brute=s.reduce((v,a,i)=>v+w[i]*s.reduce((u,b,j)=>u+w[j]*r**(Math.abs(a[6]-b[6])/60),0),0);
 close(E.weighted(w,s,r),brute);
}
const meanDiff=s.slice(0,120).map((_,i)=>(i>=60?1:-1)/60),seq=s.map((a,i)=>[...a.slice(0,6),i*60]).slice(0,120);
close(m.decay.slice(1).reduce((v,r)=>v+E.weighted(meanDiff,seq,r),0)*m.qFloor/4,(60e15*p.effects.floor)**2);
close(E.model({...E.defaults,rho:1}).qOrbit,0);
close(E.model({...E.defaults,rho:-1}).qOrbit,5*m.qOrbit);
const gain=()=>({m:.2,t:.5,pdop:2,tdop:1,affected:true,orbitTerms:E.geometryTerms(p.effects,[1,0,0,.1],[0,1,0,.3],[.2,0,0],.2,.5)});
const zero={orbit:0,speed:0,floor:0,offset:0,ripple:0,amplitude:0};
const run=(x={},g=gain)=>E.evaluate(s,{...p,effects:{...p.effects,...x}},g,s.map(()=>({})));
const a=run(),ref=run(zero),n=P.navigation(s,p,gain);
for(const r of ref.rows){
 close(r.margin,P.screen(s,p).design_snr);close(r.before_mm,n.expected_before_mm);close(r.after_ps,n.expected_after_ps);
}
const fixed=run({...zero,offset:5});
close(fixed.summary.robust_margin,ref.summary.robust_margin);close(fixed.summary.combined_after_mm**2-n.expected_after_mm**2,1);
close(run({calibration:100}).summary.calibrated_margin,run({offset:0,ripple:0,amplitude:0}).summary.robust_margin);
close(run({orbit:0,speed:0,floor:0,calibration:100}).summary.calibrated_margin,ref.summary.robust_margin);
close(run({calibration:0}).summary.calibrated_margin,a.summary.robust_margin);
assert.equal(run({},()=>null).summary.combined_after_mm,null);
assert.deepEqual(a.simulation,run().simulation);
assert(Math.abs(a.simulation[0].quadratic_sd/a.rows[5].quadratic_sd-1)<.1);
console.log('Covariance across gaps, Allan normalization, calibration, bias cancellation, AFS and seeded trials passed.');
if(process.argv[2]){
 const b=fs.readFileSync(process.argv[2]+'/survey.gz');assert.equal(crypto.createHash('sha256').update(b).digest('hex'),meta.id);
 const d=JSON.parse(zlib.gunzipSync(b)),settings={...S.defaults,digest:meta.id,precision:p};
 const result=S.search(d,settings),selected=result.rows[0],detail=S.inspect(d,settings,selected);
 assert.deepEqual(result.counts.error_cases.map(r=>r.passes),[5517,5322,5079,5257,4122,3560,5036]);
 assert.equal(result.rows.length,7290);
 for(const r of result.rows){
  assert(!r.robust_pass||r.calibrated_pass);
  assert(!r.calibrated_pass||r.design_pass);
  assert.equal(r.calibrated_pass,r.required_calibration_pct!==null&&r.required_calibration_pct<=p.effects.calibration);
 }
 console.log(result.counts.error_cases,selected.day,selected.hours,detail.trace.length);
 if(process.env.ERROR_EXAMPLE){
  const base=process.env.ERROR_EXAMPLE;
  const keys=Object.keys(selected);
  fs.writeFileSync(base+'.csv',[keys.join(','),...result.rows.map(r=>keys.map(k=>r[k]).join(','))].join('\r\n'));
  detail.precision.effects.rows.forEach((r,i)=>{
   const {name,passes,...stats}=result.counts.error_cases[i];
   Object.assign(r,{windows_met:passes,...stats});
  });
    fs.writeFileSync(base+'.json',JSON.stringify({...result,selected,trace:detail.trace,experiment:detail.precision}));
 }
}
