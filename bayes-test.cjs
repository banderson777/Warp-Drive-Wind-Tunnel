'use strict';
const assert=require('node:assert/strict'),B=require('./dist/bayes.js'),N=require('./dist/network.js');
const close=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b);
const sum=a=>a.reduce((x,y)=>x+y,0);
assert.equal(B.grid.length,41472);
close(sum(B.grid.map(q=>q.area)),4*Math.PI*(180/Math.PI)**2,1e-6);
B.grid.forEach((q,i)=>assert.equal(B.cell(q.ra,q.dec),i));
const flat=B.normalize(B.grid.map(()=>10000));
close(sum(flat.mass),1);close(flat.r90.probability,1);
assert.ok(flat.mass[0]<flat.mass[20736]);
const delta=B.normalize(B.grid.map((_,i)=>i===72?1e6:0));
assert.equal(delta.r50.cells,1);assert.equal(delta.map.index,72);
// Six-point interpolation against analytic tones at the upper band edge.
const wave=Float64Array.from({length:1026},(_,j)=>{
  const theta=(Math.floor(j/2)-256)*2*Math.PI*400/4096;
  return j%2?Math.sin(theta):Math.cos(theta);
});
const refined=B.refine(wave);
for(let i=-245*8;i<=245*8;i++){
  const theta=i*2*Math.PI*400/32768;
  close(refined[4096+2*i],Math.cos(theta),.0003);
  close(refined[4096+2*i+1],Math.sin(theta),.0003);
}
// Compare the marginal likelihood to an explicit independent sum for a known delay.
const a=Float64Array.from(wave,v=>v*2),b=Float64Array.from(wave,(_,i)=>Math.cos(i/73));
const w=[{re:.6,im:0,delay:5/4096},{re:0,im:.8,delay:-2/4096}];
let value=0;
for(let t=-160;t<=160;t++)for(const sign of [1,-1]){
  const i=2*(256+t+5),j=2*(256+t-2);
  const re=.6*a[i]+sign*.8*b[j+1],im=.6*a[i+1]-sign*.8*b[j];
  value+=Math.exp(.45*(re**2+im**2))/10;
}
close(B.logWeight([B.refine(a),B.refine(b)],w,true,3),Math.log(value/642));
const s=N.defaults();
for(const p of [...s.panels,{...s.panels[0],network:'first',index:5}]){
  const c=N.prepare(p),r=B.posterior(c,s,8);
  close(sum(r.mass),1);
  assert.ok(r.r50.area<=r.r90.area&&r.r50.probability>=.5&&r.r90.probability>=.9);
  close(sum(r.mass.filter((_,i)=>r.density[i]>=r.r90.cutoff)),r.r90.probability);
  for(const id of c.ids){
    const f=B.archive(c.event,id);
    assert.equal(f.gps.length,128);
    assert.deepEqual(f.gps,B.archive(c.event,'H1').gps);
    assert.ok(f.gps.every((v,i)=>Math.abs(c.gps-v)>100&&(!i||v-f.gps[i-1]>=2)));
    assert.ok(f.masks.every(([dq,inj])=>(dq&7)===7&&(inj&3)===3));
    for(let i=0;i<128;i++)assert.ok(B.spectrum(f,i).every(Number.isFinite));
  }
  const rows=[...B.calibration(c)];
  const tail=B.estimate(rows,N.solve(c,s).peak.rho);
  assert.equal(rows.length,128);assert.equal(new Set(rows.map(q=>q.gps)).size,128);
  assert.ok(rows.every(q=>q.peak.rho>0&&Number.isFinite(q.peak.rho)));
  close(tail.seconds,10.125);close(tail.sourceSeconds,256);
  const excluded=B.estimate(rows,rows[0].peak.rho,1);
  assert.equal(excluded.n,127);assert.ok(!excluded.trials.some(q=>q.window===1));
  assert.equal(B.estimate(rows,0).rank,1);close(B.estimate(rows,Infinity).rank,1/129);
  close(B.estimate(rows,Infinity).interval[1],.02913695627);
  const win=B.windowAt(c,0);win.p={...p,input:'noise'};
  close(N.solve(win,s).peak.rho,rows[0].peak.rho);
  console.log(p.network,'50% / 90% areas',r.r50.area,r.r90.area,'exceedances',tail.exceed,'of',tail.n);
}
B.validate(B.defaults());
for(const bad of [{sigma:[0,8]},{layers:['x','posterior']},{windows:[-1,15]},{probe:41472},{zoom:5},{calibrate:1}]){
  assert.throws(()=>B.validate({...B.defaults(),...bad}));
}
console.log('Sky measure, likelihood, regions, held-out trials, spectral data and ranks passed');
