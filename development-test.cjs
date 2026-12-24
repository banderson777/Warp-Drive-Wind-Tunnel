'use strict';
const assert=require('node:assert/strict');
const {analyze,defaults,paths}=require('./dist/development');
const Warp=require('./dist/physics');
const {c,G}=require('./dist/quantum');
const run=(path,values={},data='')=>analyze({version:1,path,params:{...defaults(path),...values},data});
for(const key of Object.keys(paths)){
  const a=run(key);
  assert.equal(a.sweep.length,101);
  assert.ok(a.sweep.flat().every(Number.isFinite));
  assert.ok(a.columns.length===4);
}
const phase=run('gradient').selected[1];
assert.equal(run('gradient',{time:.2}).selected[1],4*phase);
assert.equal(run('gradient',{gradient:0}).selected[1],0);
assert.ok(Math.abs(run('clock',{height:1}).selected[1]-1.0911e-16)<1e-20);
assert.ok(Math.abs(run('flow',{speed:Math.sqrt(9.80665*.02)}).selected[1])<1e-15);
const rho=Warp.field(0,1,{model:'alcubierre',radius:1,width:.1,speed:.5}).rho*c**4/(G*100**2);
assert.ok(Math.abs(run('wall').selected[1]/rho-1)<1e-12);
assert.equal(run('lens',{geometry:1,scale:2}).selected[1],3*Math.sqrt(3));
assert.equal(run('lens',{},'x,y\n1,1\n2,3').rms,1/Math.sqrt(2));
for(const input of ['=1,0','2,','1,NaN','0,5','1,2,3','1,2\n'.repeat(401)])assert.throws(()=>run('clock',{},input));
assert.throws(()=>run('lens',{geometry:2}));
assert.throws(()=>run('wall',{width:0}));
console.log('Development models, reference values, sweeps and pair validation passed.');
