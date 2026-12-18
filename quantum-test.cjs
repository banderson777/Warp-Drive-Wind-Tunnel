'use strict';
const assert=require('node:assert/strict'),Q=require('./dist/quantum');
function near(a,b,t=1e-8){assert.ok(Math.abs(a-b)<=t*Math.max(1e-50,Math.abs(b)),a+' vs '+b);}
const p={id:'plates',gapNm:100,areaCm2:1},r=Q.evaluate(p);
near(r.rho,-4.33375257748);near(r.force,-.00130012577324);
near(Q.plate({...p,gapNm:50}).pressure/r.pressure,16);
near(Q.plate({...p,gapNm:50}).energy/r.energy,8);
near(Q.plate({...p,id:'mixed'}).rho/r.rho,-7/8);
near(2*r.parallel+r.pressure,r.rho);
assert.equal(Q.plate({...p,id:'vacuum'}).rho,0);
const d=.001;
near(-(Q.plate({...p,gapNm:100+d}).energy-Q.plate({...p,gapNm:100-d}).energy)/(2*d*1e-9),r.force);
near(Q.bound(1),.0185889811762);near(Q.bound(2)/Q.bound(1),1/16);
const pulse={id:'pair',depth:.01,widthFs:1,delay:1,repayment:1.5,center:0,window:1};
const late={...pulse,delay:2};
assert.equal(Q.pulse(pulse).timeIntegral,Q.pulse(late).timeIntegral);
assert.ok(Q.pulse(pulse).worst<1&&Q.pulse(late).worst>1);
assert.ok(Q.pulse({id:'pulse',widthFs:1,depth:.01,center:0,window:1}).worst>1);
near(Q.sample({...pulse,id:'pulse'},0,1),-.01/Math.sqrt(2));
// Independent numerical integration of the Gaussian test and g'' norm.
let norm=0,avg=0;
for(let i=0;i<40000;i++){
  const x=(i-20000)*.0005,weight=Math.exp(-x*x)/Math.sqrt(Math.PI);
  norm+=.0005*(x*x-1)**2*weight;
  avg+=.0005*Q.sample(late,.7+1.8*x,0)*weight;
}
near(norm,.75);near(avg,Q.sample(late,.7,1.8));
for(const id of ['alcubierre','natario']){
  const params={id,width:.2,radiusM:100,speed:.1};
  const w=Q.wall(params),fine=Q.wall(params,640),large=Q.wall({...params,radiusM:200});
  near(w.energy,fine.energy,1e-5);
  near(w.rho,fine.rho,.005);
  near(w.rho/large.rho,4);near(w.energy/large.energy,.5);
  near(Q.wall({...params,speed:.2}).energy/w.energy,4);
  near(Q.plate({...p,gapNm:w.equalGap*1e9}).rho,w.rho);
  assert.equal(Q.wall({...params,speed:0}).equalGap,null);
}
console.log('Plate stress, force derivative, QEI normalization, pulse convolution, timing, wall refinement and SI scaling passed.');

