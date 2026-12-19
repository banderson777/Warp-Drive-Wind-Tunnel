'use strict';
const assert=require('node:assert/strict'),S=require('./dist/spacetime.js');
function close(a,b,tol=1e-8){assert.ok(Math.abs(a-b)<tol,a+' vs '+b);}
const p={id:'step',high:2,at:2,duration:.5,period:.875,duty:4/7,speed:.58,width:.85,spacing:4};
for(const id of ['uniform','step','matched','slab','crystal']){
  const s={...p,id},list=S.events(s);
  for(const [t] of list){
    const left=S.temporal(s,t-1e-9),right=S.temporal(s,t);
    for(const key of ['dr','di','br','bi'])close(left[key],right[key],1e-6);
  }
  for(let i=0;i<=60;i++){
    const r=S.temporal(s,i/10);
    close(r.z*(r.plus**2-r.minus**2),S.z0);
    if(id==='uniform'||id==='matched')close(r.minus,0);
  }
}
const switched=S.temporal(p,3);
close(switched.plus,7/6);close(switched.minus,1/6);close(switched.frequency,.75);
close(switched.energy,.78125);
close(S.temporal({...p,id:'matched'},3).energy,.75);
close(S.temporal({...p,id:'slab'},4).minus,7/24);
close(S.temporal({...p,id:'slab',duration:1},4).minus,0);
close(S.floquet(p).growth,Math.log(4/3)/p.period);
close(S.floquet({...p,period:1.25,duty:.57}).growth,0);
// Two full periods of the quarter-wave crystal give a diagonal D,B propagator.
const crystal=S.temporal({...p,id:'crystal'},2*p.period);
close(crystal.dr,(3/4)**2);close(crystal.br,S.z0*(4/3)**2);
for(const id of ['pulse','front','grating']){
  const s={...p,id},r=S.solve(s);
  assert.ok(r.horizons.length>0);
  for(const h of r.horizons){
    const [n,dn]=S.profile(s,h.q);close(1/n,s.speed);
    const m=S.characteristic(s,h.q+s.speed*3,6,.025);
    close(m.x0,h.q-s.speed*3);close(m.J,Math.exp(6*dn/n**2),1e-7);
    assert.equal(m.J>1,h.type==='converging');
  }
  for(const speed of [.42,.5,.7])assert.deepEqual(S.horizons({...s,speed}),[]);
  for(const j of [0,17,71,120])for(const i of [0,61,126,152,213,288,320]){
    const x=S.position(i),t=S.time(j),m=S.characteristic(s,x,t,.0125);
    close(m.D,r.rows[j].D[i],.00001);
    // Conserved comoving frequency and independent finite-difference phase gradient.
    const initial=S.profile(s,m.x0+s.speed*3)[0];
    close((1/m.n-s.speed)*m.J,1/initial-s.speed,1e-7);
    const delta=1e-5;
    const at=x=>S.characteristic(s,x,t,.025).x0;
    close((at(x+delta)-at(x-delta))/(2*delta),m.J,1e-6);
    close(S.characteristic({...s,high:1.5},x,t).D,Math.cos(2*Math.PI*(x-t/1.5)));
  }
}
console.log('Temporal continuity, impedance matching, interference, Floquet growth, horizons, characteristic refinement and comoving frequency passed.');
