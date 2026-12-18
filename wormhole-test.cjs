'use strict';
const assert=require('node:assert/strict'),W=require('./dist/wormhole');
const near=(a,b,t=1e-6)=>assert.ok(Math.abs(a-b)<t,a+' vs '+b);
const e=W.geometry('ellis');
near(W.trace(e,0).time,2*e.X);
near(W.embedding(e)(e.X),Math.asinh(e.X));
for(const b of [1.01,1.15,2,3]){
  // Finite-distance Ellis integral after substituting sin θ = b/R.
  const lo=Math.asin(b/8),h=(Math.PI/2-lo)/20000;
  let phi=0;
  for(let j=0;j<20000;j++)phi+=2*h/Math.sqrt(1-(Math.sin(lo+(j+.5)*h)/b)**2);
  const ray=W.trace(e,b);
  assert.equal(ray.exit,'Returned');near(ray.phi,phi,2e-6);
}
assert.equal(W.trace(e,.99).exit,'Traversed');
assert.equal(W.trace(e,1).exit,'Unresolved');
near(W.threshold(e,1).impact,1);
const bounce=W.geometry('bounce',1,0,.4);
near(W.threshold(bounce,1).impact,Math.sqrt(27)*.4);
const t=W.geometry('teo',1,-.18);
for(const sign of [-1,1]){
  const b=sign*W.threshold(t,sign).impact;
  assert.equal(W.trace(t,b*.99).exit,'Traversed');
  assert.equal(W.trace(t,b*1.01).exit,'Returned');
  assert.ok(W.trace(t,b).critical);
}
assert.equal(W.trace(t,1.15).exit,'Traversed');
assert.equal(W.trace(t,-1.15).exit,'Returned');
near(W.trace(t,1.15).phi,-W.trace(W.geometry('teo',1,.18),-1.15).phi);
for(const id of Object.keys(W.models)){
  const g=W.geometry(id,1,-.18);
  for(const b of [.4,.97,1.15,-2,3]){
    const ray=W.trace(g,b),fine=W.trace(g,b,.006);
    assert.equal(ray.exit,fine.exit);near(ray.phi,fine.phi,1e-5);near(ray.time,fine.time,1e-5);
    assert.ok(ray.residual<1e-6);
  }
}
assert.throws(()=>W.geometry('bounce',1,0,.5));
console.log('Ellis quadrature, throat crossing, Teo reflection, parameter bounds and half-step checks passed.');
