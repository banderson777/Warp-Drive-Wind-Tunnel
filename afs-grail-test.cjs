'use strict';
const assert=require('node:assert/strict'),R=require('./dist/afs-reference'),M=require('./dist/afs-mission'),G=require('./dist/gravity'),L=require('./dist/lunar');
const near=(a,b,t)=>assert.ok(Math.abs(a-b)<=t,a+' differs from '+b+' by over '+t);
const p={...M.defaults,orbitSource:'grail',fieldModel:'grgm1200a',utc:R.epoch,hours:6,step:30,lat:-82,lon:170,loss:0,outage:5};
const fixed={s:0,c:1};
const y=R.track(0,4566,fixed);
[1683.38678382562,-167.708989328169,567.66751407577,.52345164687797,-.03987421113256,-1.5765286453699].forEach((v,k)=>near(y[k],v,k<3?5.01e-7:5.01e-10));
near(R.eps(0,65.152048329),152048328.7092,.001);
near(R.eps(1,65.182490167),182490166.0919,.001);
assert.throws(()=>R.track(1,90000,fixed));assert.throws(()=>R.eps(1,0));
const field=(g,lat,lon,h)=>{
 const leg=G.legendre(g.degree,lat),rad=lon*Math.PI/180;
 let n=0,v=0;
 for(let l=2;l<=g.degree;l++)for(let m=0;m<=l;m++){
  v+=leg[l*(l+1)/2+m]*(Math.cos(m*rad)*g.coeff[n++]+Math.sin(m*rad)*g.coeff[n++])*(L.R/(L.R+h))**l;
 }
 return -1e6*g.gm*v/(L.R+h);
};
for(const fieldModel of ['grgm900c','grgm1200a']){
 const g=R.model({...p,fieldModel}),k=R.kernel(g,g.degree);
 for(const [lat,lon,h] of [[-89.99,0,0],[21,173,50],[0,-37,0],[90,90,0]]){
  const pos=L.unitSite(lat,lon).map(x=>x*(L.R+h)),out=[0,0,0,0,0,0];
  near(k(pos,fixed,out),field(g,lat,lon,h),1e-6);
  for(let i=0;i<3;i++){
   const at=d=>k(pos.map((x,j)=>j===i?x+d:x),fixed,[0,0,0,0,0,0]);
   near((at(-.001)-at(.001))/.002,out[i+3]*1e6,2e-5);
  }
 }
}
const test=M.run(p);
assert.deepEqual(R.parse('elapsed_s,east_m,north_m,up_m,time_error_ns\n1.235,-3,4,0,-6',p.utc),[[p.utc+1235,-6,5]]);
assert.equal(test.summary.held.length,180);assert.ok(test.summary.orbit_rms_m>0);
assert.equal(test.summary.grail.matched,42);assert.equal(test.rows[0].grail_ab_clock_ns,0);
near(test.rows.at(-1).grail_ab_clock_ns,318828.84,.01);
assert.ok(test.rows.some(r=>r.grail_a_orbit_diff_m>1));
for(const r of test.rows.filter(r=>!r.grail_a_visible))near(r.position_m,r.grail_projected_position_m,1e-7);
const text='utc,time_error_ns,position_m\n2012-04-01T00:00:00Z,-3,4\n2012-04-01T00:00:40.025Z,3,8\n2012-04-01T12:00:00Z,3,8';
const samples=R.parse(text);
const a=M.run({...p,hours:1,samples,outage:0});
const obs=a.summary.observations;
assert.equal(obs.total,3);assert.equal(obs.overlap,2);assert.equal(obs.matched,2);
near(obs.position_m.rmse,Math.sqrt(40),1e-9);near(obs.time_ns.bias,0,1e-9);near(obs.time_ns.rmse,3,1e-9);
assert.equal(a.rows.find(r=>r.time_s===40.025).delta_position_m,-8);
const empty=M.run({...p,hours:1,count:2,planes:2,samples});
assert.equal(empty.summary.grail.matched,0);assert.equal(empty.summary.observations.time_ns,null);
for(const bad of [text.replace('-3,4','-3,-4'),text.replace('Z,3,8','Z,,8'),text.replace('40.025','00'),text.replace('Z,','+01:00,')])assert.throws(()=>R.parse(bad));
for(const cfg of [{hours:24},{utc:p.utc-1e5},{fieldModel:'bad'},{orbitSource:'bad'},{samples:[[p.utc-10,1,0]]}])assert.throws(()=>M.validate({...p,...cfg}));
console.log('JPL state, CLK1B mapping, degree 90/180 gravity and gradient, orbit replay, matched errors, gap handling and bounds passed.');
