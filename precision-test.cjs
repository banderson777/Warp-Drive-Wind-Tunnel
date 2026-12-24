'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),zlib=require('node:zlib'),crypto=require('node:crypto');
const P=require('./dist/precision'),S=require('./dist/grail-survey'),meta=require('./dist/grail-manifest.json'),p=P.defaults;
const close=(x,y,tol=1e-7)=>assert(Math.abs(x-y)<tol, x+' differs from '+y);
assert.throws(()=>P.validate({...p,range:-1}));
assert.throws(()=>P.validate({...p,focus:'bad'}));
assert.throws(()=>P.validate({...p,seed:1.2}));
const s=Array.from({length:180},(_,i)=>[i,i<90?1:2,0,Math.sin(i/8)*1e-5,Math.cos(i/15)*1e-5,0,383832000+60*i]);
const design=P.design(s);
const n=P.noise(p);
const fit=design(n.q,n.r,2,true);
const dot=k=>s.reduce((sum,r,i)=>i&&r[1]===s[i-1][1]?sum+fit.w[i]*(k(r)-k(s[i-1])):sum,0);
close(dot(r=>r[3]*1e6),1);close(dot(r=>r[4]*1e6),0);
close(dot(r=>r[0]),0);close(dot(r=>r[0]**2),0);
close(design(4,4)*2,design(1,1));
assert(design(n.q,n.r,1)>=fit.snr);
const varFit=fit.w.reduce((total,w,i)=>total+(n.q+2*n.r)*w*w-2*n.r*w*(fit.w[i-1]||0),0);
close(varFit,1/fit.snr**2);
const invalid=s.map(r=>r.map((x,i)=>i===3?2*r[4]:x));
assert.equal(P.design(invalid)(1,1),0);
const l=P.budget(s,p);
for(const [k,limit] of [['adev',l.max_adev],['range',l.max_range_um],['radial',l.max_radial_mm],['velocity',l.max_velocity_um_s]]){
 assert(limit>0);close(P.screen(s,{...p,[k]:limit}).design_snr,P.target(p),1e-5);
 assert(!P.screen(s,{...p,[k]:limit*1.01}).design_pass);
}
const joint={...p,...l.balanced};
close(P.screen(s,joint).design_snr,P.target(p));
const test=P.simulate(s,joint,3000);
assert(test.simulated_power_pct>89&&test.simulated_power_pct<99);
assert(Math.abs(test.quadratic_sd/test.expected_sd-1)<.05);
assert.deepEqual(P.simulate(s,p,10),P.simulate(s,p,10));
assert.equal(P.budget(s,{...p,range:1e6}).max_adev,null);
assert.equal(P.budget(s,{...p,adev:1e-10}).max_range_um,null);
assert.equal(P.navigation(s,p,()=>null).expected_after_mm,null);
const g=()=>({m:.2,t:.5,pdop:2,tdop:1,affected:true});
const afs=P.navigation(s,p,g);
close(afs.expected_before_mm**2-afs.expected_after_mm**2,afs.injected_gravity_mm**2);
assert(P.navigation(s,{...p,afs:0},g).expected_after_mm<afs.expected_after_mm);
console.log('Verified injected scale, nuisance rejection, analytic covariance, conditional limits, seeded power and navigation. Joint pass rate',test.simulated_power_pct);
if(process.argv[2]){
 const b=fs.readFileSync(process.argv[2]+'/survey.gz');assert.equal(crypto.createHash('sha256').update(b).digest('hex'),meta.id);
 const d=JSON.parse(zlib.gunzipSync(b)),settings={...S.defaults,digest:meta.id,precision:p};
 const result=S.search(d,settings),r=result.rows[0],detail=S.inspect(d,settings,r);
 assert.equal(result.rows.length,7290);assert.equal(result.counts.selected_passes,5517);
 assert.equal(r.day,'2012-12-05');assert.equal(r.hour,0);assert.equal(r.hours,12);
 assert.equal(result.counts.profile_passes[2],5517);
 close(r.gravity_ps,.053622961,1e-6);
 close(r.design_snr,141.444845,1e-5);
 close(r.expected_after_mm,detail.precision.selected.expected_after_mm);
 close(r.afs_gravity_mm,r.injected_gravity_mm);
 result.selected=r;result.experiment=detail.precision;result.trace=detail.trace;
 result.experiment.selected.windows_met=result.counts.selected_passes;
 result.experiment.compare.forEach((v,i)=>v.windows_met=result.counts.profile_passes[i]);
 const {curve,...limits}=result.experiment.limits;
 console.log(result.counts,limits);
 if(process.env.PRECISION_EXAMPLE){
  const name=process.env.PRECISION_EXAMPLE,keys=Object.keys(r);
  fs.writeFileSync(name+'.json',JSON.stringify(result));
  fs.writeFileSync(name+'.csv',[keys.join(','),...result.rows.map(v=>keys.map(k=>v[k]).join(','))].join('\r\n'));
 }
}
