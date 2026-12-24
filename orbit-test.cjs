'use strict';
const O=require('./dist/orbits'),assert=require('node:assert/strict');
const s={...O.defaults(),ms:Date.UTC(2024,3,8,18),origin:0,xyz:[0,0,0]};
const near=(a,b,t)=>assert.ok(Math.abs(a-b)<t,a+' vs '+b);
O.validate(s);
const origin=O.measure(s);
// JPL Horizons geometric vectors from 500@399, ecliptic J2000, UT, km.
const lunar=[340487.1697170317,116215.7713361246,2059.447421594312];
const solar=[141613922.1747265,48911859.78234918,-3540.109782438725];
assert.ok(O.norm(O.sub(origin.pos[1],lunar))<20);
assert.ok(O.norm(O.sub(origin.pos[2],solar))<600);
assert.ok(O.norm(origin.g)>.005);
assert.equal(O.norm(origin.tide),0);
assert.equal(O.norm(origin.relative),0);
assert.equal(O.surface(origin.pos,'tide')(0,0,0),0);
for(const [i,b] of O.bodies.entries()){
  const m=O.measure({...s,origin:i,xyz:[b.r,0,0]});
  near(m.parts[i].g[0],-1000*b.gm/b.r**2,1e-9);
  near(m.parts[i].phi,-1e6*b.gm/b.r,.01);
  const center=O.measure({...s,origin:i});
  assert.equal(O.norm(center.parts[i].g),0);
  assert.ok(Number.isFinite(center.phi));
}
for(const xyz of [[7000,200,10],[184000,-32000,-13400],[1000,200,300],lunar,solar]){
  const m=O.measure({...s,xyz});
  for(const layer of ['total','relative','tide']){
    const F=O.surface(m.pos,layer),g=layer==='total'?m.g:m[layer];
    if(layer==='total')near(F(...xyz),m.phi,.001);
    for(let i=0;i<3;i++){
      // Use a longer baseline deep inside the Sun, where the constant
      // potential is very large compared with the axial increment.
      const h=xyz===solar?100:.1,a=xyz.slice(),b=xyz.slice();a[i]+=h;b[i]-=h;
      near((F(...b)-F(...a))/(2000*h),g[i],Math.max(1e-8,Math.abs(g[i])*1e-7));
    }
  }
}
const ground={...s,origin:3,xyz:[45,-42,2]};
near(O.norm(O.measure(ground).p),6373,1e-8);
assert.ok(O.norm(O.sub(O.measure(ground).p,O.measure({...ground,ms:s.ms+O.day/2}).p))>8000);
for(const ms of [O.min,O.max])assert.ok(Number.isFinite(O.measure({...s,ms}).phi));
for(const bad of [{origin:3,xyz:[91,0,0]},{ms:O.max+1000},{xyz:[NaN,0,0]},{view:'invalid'}])assert.throws(()=>O.validate({...s,...bad}));
console.log('Orbital vectors, interior and exterior gravity, gradients, rotating locations and date limits passed.');
