'use strict';
const assert=require('node:assert/strict'),M=require('./dist/matched.js'),data=require('./dist/filter-data.js');
const s=M.defaults(),p=s.panels[0];
const close=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b);
// Independent NumPy FFTs of the 74.6 solar-mass template and the released spectra.
const expected={
  'GW150914-H1':[24,20.061421558823486],'GW150914-L1':[16,14.694950113258495],
  'GW170814-H1':[-2,7.734044696204835],'GW170814-L1':[-11,10.235340968943946],
  'GW170814-V1':[4,4.558586222279858],'O3GK-K1':[2,4.0738016152092165]
};
for(const [id,[sample,rho]] of Object.entries(expected)){
  const rec=data.sets[id],asd=M.decode(rec.asd);
  assert.ok(asd.length===731&&asd.every(a=>a>0&&Number.isFinite(a)));
  const actual=M.solve({...p,id});
  assert.equal(actual.peak.sample,sample);close(actual.peak.rho,rho);
  const background=M.solve({...p,id,input:'noise'});
  assert.equal(actual.origin-background.origin,8);
  const empty=M.solve({...p,id,input:'inject',strength:0});
  assert.deepEqual(empty.bank,background.bank);assert.deepEqual(empty.trace,background.trace);
  assert.equal(empty.recovery.errorSamples,null);
  for(const family of Object.keys(M.names)){
    for(const index of [0,4,8]){
      const h=M.normalized(M.template(family,index),asd);
      close(h.reduce((sum,x)=>sum+2*x*x,0),1);
      for(const lag of [-128,0,128]){
        const result=M.filter(M.shift(h,lag,6,8),h);
        assert.equal(result.peak.sample,lag);close(result.peak.rho,10);
        close(result.peak.re,6);close(result.peak.im,8);
      }
    }
    const q={...p,id,signal:family,family,input:'inject',at:50,strength:18,index:3};
    const a=M.solve(q);
    const b=M.solve({...q,family:family==='nr'?'fall':'nr'});
    assert.deepEqual(a.trace,b.trace);assert.deepEqual(a.injected,b.injected);
    close(a.recovery.overlap,1);
    assert.ok(b.recovery.overlap<1&&b.recovery.overlap>=0);
    const projected=q.strength*b.recovery.overlap;
    assert.ok(Math.abs(b.recovery.rhoAt-projected)<=b.recovery.noiseAt+1e-7);
    assert.ok(a.recovery.rhoAt>=q.strength-a.recovery.noiseAt-1e-7);
    assert.ok(a.recovery.rhoAt<=q.strength+a.recovery.noiseAt+1e-7);
    const ref=M.solve({...q,input:'noise'});
    assert.deepEqual(ref.bank[q.index].scores,a.baseline.scores);
    a.trace.forEach((v,i)=>close(v,ref.trace[i]+a.injected[i]));
  }
}
// Direct quadrature check independent of FFT shift and sign conventions.
const record=data.sets[p.id],asd=M.decode(record.asd),x=M.decode(record.reference);
const norm=M.normalized(M.template('nr',5),asd);
const row=M.solve(p).bank[5];
for(const sample of [-192,-29,0,24,151,192]){
  let re=0,im=0;
  for(let k=0;k<731;k++){
    const theta=2*Math.PI*(35+k/2)*sample/1024;
    const a=(x[2*k]*norm[2*k]+x[2*k+1]*norm[2*k+1])/asd[k];
    const b=(x[2*k+1]*norm[2*k]-x[2*k]*norm[2*k+1])/asd[k];
    re+=2*(a*Math.cos(theta)-b*Math.sin(theta));im+=2*(a*Math.sin(theta)+b*Math.cos(theta));
  }
  close(row.scores[sample+192],Math.hypot(re,im));
}
assert.deepEqual(M.report(s).results[0],M.report({...s,panels:[p,{...p,id:'O3GK-K1',input:'inject'}]}).results[0]);
for(const bad of [{id:'__proto__'},{index:9},{family:'flat'},{signal:'unknown'},{input:'fake'},
  {shape:-1},{strength:31},{at:-129},{at:1.5}]){
  assert.throws(()=>M.validate({...s,panels:[p,{...p,...bad}]}));
}
for(const bad of [{revision:'old'},{probe:193},{yaw:NaN},{pitch:0},{spatial:1},{panels:[]}]){
  assert.throws(()=>M.validate({...s,...bad}));
}
console.log('Matched filter, PSD weights, direct quadrature, injections, controls and replay validation passed');
