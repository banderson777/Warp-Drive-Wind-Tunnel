'use strict';
const assert=require('node:assert/strict'),S=require('./dist/strong-field');
const near=(x,y,t=1e-9)=>assert.ok(Math.abs(x-y)<t,x+' vs '+y);
const flatSpin=S.hole(0,0);
for(const [x,y] of S.boundary(flatSpin))near(Math.hypot(x,y),Math.sqrt(27));
for(const q of [.2,.8,.99]){
  const h=S.hole(0,q),r=(3+Math.sqrt(9-8*q*q))/2;
  near(S.boundary(h)[0][0],r/Math.sqrt(1-2/r+q*q/(r*r)));
}
for(const [a,q] of [[0,0],[.9,0],[.75,.5],[0,.98],[.99,0]]){
  const h=S.hole(a,q),mirror=S.hole(-a,q);
  for(const [x,y] of S.boundary(h,32)){
    assert.ok(S.captured(h,.999*x,.999*y));
    assert.ok(!S.captured(h,1.001*x,1.001*y));
  }
  for(const x of [-7,-5,-4,-2,1,3,6,8])for(const y of [0,1.5,3]){
    const r=S.ray(h,x,y);
    assert.equal(r.capture,S.captured(mirror,-x,y));
    assert.equal(r.stop,r.capture?'near horizon':'escaped');
    assert.ok(r.error<1e-5);
  }
}
const k=S.hole(.9,0);
near(S.boundary(k)[128][0],-2.8444214035);
assert.equal(S.ray(flatSpin,-4,0).capture,true);
assert.equal(S.ray(k,-4,0).capture,false);
assert.throws(()=>S.hole(.9,.8));
console.log('Schwarzschild and charged shadow radii, Kerr reversal and 120 ray classifications passed.');
