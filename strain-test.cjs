'use strict';
const assert=require('node:assert/strict'),G=require('./dist/strain.js');
const ids=Object.keys(G.sets),s=G.defaults();
assert.equal(ids.length,6);
assert.deepEqual([...new Set(ids.map(id=>G.sets[id].detector))],['H1','L1','V1','K1']);
for(const id of ids){
  for(const channel of ['white','strain']){
    const x=G.samples(id,channel);
    assert.equal(x.length,1280);assert.ok(x.every(Number.isFinite));
    for(const length of [256,512,1024])for(const window of [64,128]){
      const state={...s,channel,length,window},p=G.analyze(id,state);
      assert.equal(p.frames.length,length/8);assert.equal(p.trace.length,length);
      assert.equal(p.trace[-p.start],x[896]);assert.equal(p.trace[p.peakSample-p.start]**2,p.peak**2);
      assert.ok(p.max>0&&p.rms>0&&p.peak>p.rms);
      for(const probe of [p.start,p.start+length-1]){
        const q=G.probe(id,{...state,probe});
        assert.equal(q.value,p.trace[probe-p.start]);
        assert.ok(q.strongest.hz>=35&&q.strongest.hz<=400&&q.strongest.amplitude>0);
      }
    }
  }
}
for(const n of [64,128]){
  const sine=Float64Array.from({length:n},(_,i)=>2.3*Math.sin(2*Math.PI*160*i/1024));
  const bins=G.spectrum(sine,n/2,n);
  const peak=bins.reduce((a,b)=>a.amplitude>b.amplitude?a:b);
  assert.equal(peak.hz,160);assert.ok(Math.abs(peak.amplitude-2.3)<1e-10);
}
const a=Float64Array.from({length:256},(_,i)=>Math.sin(i*i/234)),b=a.map((_,i)=>3-4*(a[i-9]||0));
const match=G.correlate(a,b,48,148);
assert.equal(match.lag,9);assert.ok(Math.abs(match.r+1)<1e-12);
const report=G.report(s);
assert.equal(report.correlation.lag,-7);assert.ok(Math.abs(report.correlation.r+.36785)<.0001);
assert.equal(G.compare({...s,ids:[...s.ids].reverse()}).lag,7);
assert.equal(G.compare({...s,ids:[ids[0],ids[0]]}),null);
assert.equal(G.compare({...s,ids:[ids[0],ids[4]]}),null);
assert.equal(G.compare({...s,ids:[ids[4],ids[5]]}),null);
assert.deepEqual(report.panels[0],G.report({...s,ids:[ids[0],ids[5]]}).panels[0]);
for(const bad of [{revision:'old'},{ids:['__proto__',ids[0]]},{channel:'raw'},{length:-1},{window:256},
  {spatial:1},{probe:128},{probe:-385},{pitch:NaN},{yaw:99}])assert.throws(()=>G.validate({...s,...bad}));
console.log('GWOSC samples, spectra, correlation, panel independence and replay validation passed');
