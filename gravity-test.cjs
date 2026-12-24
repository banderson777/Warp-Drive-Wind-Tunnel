'use strict';
const assert=require('node:assert/strict');
const G=require('./dist/gravity.js');
function near(x,y,tol=1e-12){
  assert.ok(Math.abs(x-y)<=tol,x+' vs '+y+' tolerance '+tol);
}
const p=G.legendre(64,30);
near(p[3],-Math.sqrt(5)/8);
near(p[5],3*Math.sqrt(15)/8);
for(const [id,b] of Object.entries(G.models)){
  const s=G.defaults(id);
  G.validate(s);
  assert.equal(b.coeff.length,(b.L+1)*(b.L+2)-6);
  assert.throws(()=>G.validate({...s,degree:b.L+1}));
  assert.throws(()=>G.validate({...s,frame:G.history(id).length}));
  for(const layer of ['full','regional','time']){
    const f=G.field(s,layer),v=G.point(f,30,40),grid=G.grid(f,36,19);
    near(grid.values[6*36+22],v.g,1e-15);
    near(grid.potentials[6*36+22],v.phi,1e-9);
    near(G.point(f,90,30).g,G.point(f,90,-75).g);
    assert.ok(G.rms(f)>0);
    const phi=h=>G.point({...f,r:f.r+h},30,40).phi;
    near((phi(.001)-phi(-.001))/2,v.g,1e-10);
  }
  const rows=G.series(s);
  near(rows.reduce((a,r)=>a+r.g,0)/rows.length,0,1e-14);
  assert.ok(rows.every(r=>Number.isFinite(r.rms)&&r.rms>0));
}
// Direct unnormalized Park case 2 calculation on the equator at longitude zero.
const enc=G.field({...G.defaults('enceladus'),height:0});
near(G.point(enc,0,0).g,3*1000*7.210443/256.6**2*(.5*5477.45e-6+3*1517.90e-6),1e-12);
// Independent integration of the squared field with a four-point Gauss rule in sin(latitude).
let meanSquare=0;
for(const [x,w] of [[.3399810435848563,.6521451548625461],[.8611363115940526,.3478548451374538]]){
  for(const sign of [-1,1])for(let j=0;j<8;j++)
    meanSquare+=w*G.point(enc,sign*Math.asin(x)*180/Math.PI,45*j).g**2/16;
}
near(G.rms(enc),Math.sqrt(meanSquare));
const lunar=G.series({...G.defaults(),lon:0,lat:0});
const scale=-.02416*398600.44*1738**2*(1738/1763)**3*1e6;
near(lunar[0].phi-lunar[60].phi,scale*((384400*(1-.0549))**-3-(384400*(1+.0549))**-3));
const weeks=G.slr.epochs;
assert.equal(weeks.length,157);
assert.equal(weeks[0].date,'2023-01-01');
assert.equal(weeks.at(-1).date,'2025-12-28');
assert.ok(weeks.every((v,i)=>v.coeff.length===36&&v.mjd===59945+7*i));
// At the north pole only zonal terms contribute. Differencing cancels the mean.
const series=G.series({...G.defaults('earth'),height:0,lat:90});
let pole=0;
for(let n=2;n<=5;n++){
  const i=n*(n+1)-6;
  pole+=(n+1)*Math.sqrt(2*n+1)*(weeks[0].coeff[i]-weeks.at(-1).coeff[i]);
}
near(series[0].g-series.at(-1).g,pole*398600.4415e3/6378.1363**2,1e-19);
console.log('Seven gravity fields, gradients, RMS, tides and weekly Earth solutions passed.');
