'use strict';
const assert=require('node:assert/strict'),E=require('./dist/eht'),build=require('./research/build-eht.cjs');
function close(a,b,tol=1e-9){assert.ok(Math.abs(a-b)<tol,a+' vs '+b);}
assert.equal(E.data.ref,build.ref);assert.equal(Object.keys(E.data.sets).length,8);
let total=0,kept=0;
for(const [id,set] of Object.entries(E.data.sets)){
  assert.deepEqual([set.file,set.sha],build.sources[id]);
  assert.equal(set.mjd,57843+parseInt(id,10));
  assert.equal(set.ghz,id.endsWith('hi')?229.0707:227.0707);
  total+=set.total;kept+=set.kept;
  for(const rows of [set.radial,set.uv]){
    assert.equal(rows.reduce((s,b)=>s+b.at(-1),0),set.kept);
    assert.ok(rows.flat().every(Number.isFinite));
  }
  for(const [q,a,low,high] of set.radial){
    assert.ok(q>=1&&q<=8.5&&low<=a&&a<=high);
  }
  for(const [u,v,z] of set.uv)assert.ok(Math.hypot(u,v)<=8.5&&z>=0&&z<.55);
}
assert.equal(total,51119);assert.equal(kept,45623);
const sample=build.reduce(['#SRC:M87,DATE(MJD):57848,FREQ:229.0707GHz',
 '#time(UTC),T1,T2,U(lambda),V(lambda),Iamp(Jy),Iphase(d),Isigma(Jy)',
 '0,A,B,0,0,1.1,0,0','1,A,B,600000000,800000000,0.1,0,0','2,A,B,0,-1100000000,0.3,0,0'].join('\n'));
assert.deepEqual(sample.radial,[[1.05,.2,.15,.25,2]]);
const r=E.solve(E.defaults),g=E.solve({...E.defaults,model:'gaussian'});
close(r.rms,.02691202445187);close(g.rms,.06566421785964);
close(r.visibility(r.firstNull),0);assert.equal(g.firstNull,null);
assert.equal(E.nearest(r.bins,3.8).q,r.bins.find(b=>b.q>3.7).q);
// Independently integrate normalized sky brightness and its Fourier cosine projection.
for(const model of ['ring','gaussian']){
  const p={...E.defaults,model},m=E.model(p);
  close(m.visibility(0),p.flux);let flux=0,second=0,v=0;
  const q=5.4;
  for(let i=0;i<3000;i++){
    const r=(i+.5)*.05,df=2*Math.PI*r*.05*m.brightness(r);
    flux+=df;second+=df*r*r;
    for(let j=0;j<160;j++)v+=df*Math.cos(2*Math.PI*r*q*1e9*Math.cos(j*Math.PI/80)*Math.PI/648000000000)/160;
  }
  close(flux,p.flux,1e-6);close(second/p.flux,21**2+11**2/(4*Math.log(2)),1e-5);
  close(Math.abs(v),m.visibility(q),1e-6);
}
const s={version:1,release:E.data.ref,panels:[r.p,g.p],spatial:true,camera:{yaw:0,pitch:.1},probe:3.8};
assert.equal(E.report(s).crossCheck.length,8);
close(E.report(s).crossCheck[0].rmsJy[1],g.rms);
assert.equal(E.report(s).results[0].bins.length,27);
assert.throws(()=>E.validate({...s,release:'other'}));
assert.throws(()=>E.check({...E.defaults,dataset:'__proto__'}));
assert.throws(()=>E.check({...E.defaults,blur:NaN}));
console.log('EHT release, selection, bins, Fourier projections, equal moments, RMS and snapshot checks passed.');
