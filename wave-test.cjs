'use strict';
const assert=require('node:assert/strict'),W=require('./dist/waves');
const near=(x,y,t=1e-9)=>assert.ok(Math.abs(x-y)<t,x+' vs '+y);
const p={id:'plus',radius:1,amplitude:1,speed:.1,tail:.2};
near(1000/W.unit,299.792458);
near(W.project(W.wave(p,0),0),1);
near(W.project(W.wave(p,0),Math.PI/4),0);
near(W.project(W.wave({...p,id:'cross'},0),Math.PI/4),1);
near(W.wave(p,.95,.7).plus,W.wave(p,.25).plus);
const series=W.series(p,0);
near(series.spectrum[26].amplitude,1);
near(series.spectrum[26].kHz,299.792458);
near(W.series({...p,radius:2},0).spectrum[13].amplitude,1);
for(const id of Object.keys(W.names)){
  const s={...p,id};
  for(let i=-10;i<200;i++){
    const t=i/10,h=W.wave(s,t);
    assert.ok(Number.isFinite(h.plus+h.cross));
    near(h.plus,W.wave({...s,radius:2},t*2).plus);
    if(id==='circle')near(Math.hypot(h.plus,h.cross),1);
    if(id==='fall'&&t<0)near(h.plus,0);
    if(id==='cycle')near(h.plus,W.wave({...s,id:'rise'},t).plus+W.wave({...s,id:'fall'},t-4).plus);
  }
  if(W.bubble(id)){
    const probe=W.wallMetric(s);
    for(const t of [-1,0,.75,1,2,3,5,6,8]){
      const f=W.envelope(id,t),result=probe(t);
      near(W.density(s,f,0,1,0),result.rho,2e-7);
      near(result.wallShift,-.5*f*s.speed);
      near(result.rho,-((s.speed*f*1.875/.5)**2)/(32*Math.PI),2e-7);
    }
  }
}
near(W.envelope('cycle',-1),0);
near(W.envelope('cycle',3),1);
near(W.envelope('cycle',7),0);
near(W.wallMetric({...p,id:'cycle',radius:2})(6).rho,W.wallMetric({...p,id:'cycle'})(3).rho/4);
near(W.deform(1,0,W.wave(p,0),.2)[0],1.1);
console.log('Polarization, propagation, inverse radius scaling, spectrum, lifecycle and numerical wall checks passed.');
