'use strict';
const assert=require('node:assert/strict'),N=require('./dist/network.js'),M=require('./dist/matched.js');
const data=require('./dist/filter-data.js');
const s=N.defaults(),p=s.panels[1],ctx=N.prepare(p),result=N.solve(ctx,s);
const close=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b);
assert.equal(N.grid.length,2522);
N.grid.forEach((g,i)=>assert.equal(N.cell(g.ra,g.dec),i));
close(N.angle({ra:359,dec:0},{ra:1,dec:0}),2);
close(N.gmst(630763213,13),280.46061837,1e-7); // J2000 noon UTC
for(const [a,b,ms] of [['H1','L1',10.012846],['H1','V1',27.287980],['L1','V1',26.448341]]){
  const u=N.sites[a],v=N.sites[b],dr=u.r.map((x,i)=>x-v.r[i]);
  const ra=Math.atan2(dr[1],dr[0])*180/Math.PI,dec=Math.asin(dr[2]/Math.hypot(...dr))*180/Math.PI;
  const delta=N.geometry(u,ra,dec,0).delay-N.geometry(v,ra,dec,0).delay;
  close(delta*1000,-ms,1e-6);
}
for(const site of Object.values(N.sites)){
  const g=N.geometry(site,0,0,0);
  close(g.delay,-site.r[0]/299792458);
  close(g.plus,(site.x[1]**2-site.y[1]**2-site.x[2]**2+site.y[2]**2)/2);
  close(g.cross,site.x[1]*site.x[2]-site.y[1]*site.y[2]);
}
assert.ok(result.peak.rho<=result.quadrature+1e-10);
close(result.peak.rho**2+result.residual**2,result.quadrature**2);
assert.equal(result.peak.rho,Math.max(...result.scores));
// Direct frequency-domain coherent projection without FFTs or normalized per-site filters.
const h=M.template(p.family,p.index);
let power=0,re=0,im=0;
for(const det of result.detectors){
  const d=data.sets[ctx.event+'-'+det.id],x=M.decode(d.reference),asd=M.decode(d.asd);
  const time=result.peak.sample/1024+det.delayTicks/4096;
  for(let k=0;k<asd.length;k++){
    const a=det.plus,b=result.peak.hand*det.cross;
    const u=a*h[2*k]-b*h[2*k+1],v=a*h[2*k+1]+b*h[2*k];
    const w=2/asd[k]**2,phase=2*Math.PI*(35+k/2)*time;
    const r=w*(x[k*2]*u+x[k*2+1]*v),j=w*(x[k*2+1]*u-x[k*2]*v);
    re+=r*Math.cos(phase)-j*Math.sin(phase);im+=r*Math.sin(phase)+j*Math.cos(phase);
    power+=w*(u*u+v*v);
  }
}
close(result.peak.rho,Math.hypot(re,im)/Math.sqrt(power));
for(const model of Object.keys(N.models)){
  const c=N.prepare({...p,model,family:'fall',index:3,input:'inject'});
  for(const hand of [1,-1]){
    const signal=N.signal(c,s,.43,hand);
    close(signal.scale,1);
    const streams=N.streams(c,false,null,signal,17),noise=N.streams(c,false);
    const pure=streams.map((z,i)=>z.map((v,j)=>v-noise[i][j]));
    const recovered=N.scan(c,pure,c.off,true);
    close(recovered.peak.rho,17);close(recovered.residual,0,1e-5);
    assert.equal(recovered.peak.sample,0);assert.equal(recovered.peak.cellId,N.cell(s.ra,s.dec));
    if(model==='circular')assert.equal(recovered.peak.hand,hand);
  }
}
const sub=N.prepare(s.panels[0]),full=N.signal(ctx,s),two=N.signal(sub,s);
assert.deepEqual(two.traces,full.traces.slice(0,2));
assert.ok(two.scale<=1);
for(const key of Object.keys(N.networks)){
  const c=N.prepare({...p,network:key,input:'noise'});
  const a=N.solve(c,s);c.p={...c.p,input:'inject',strength:0};
  assert.deepEqual(N.solve(c,s).scores,a.scores);
  assert.ok(a.detectors.every(d=>d.id!=='K1'));
}
const slides=N.slidesFor(ctx);
assert.equal(new Set(slides.map(q=>q.shifts.join(','))).size,32);
for(const row of slides)for(const a of row.shifts)for(const b of row.shifts)if(a!==b)assert.ok(Math.abs(a-b)/1024>2*.02729);
assert.ok(slides.every(r=>new Set(r.shifts).size===3));
assert.equal(N.background(slides,{peak:{rho:0}}).rank,1);
assert.equal(N.background(slides,{peak:{rho:Infinity}}).rank,1/33);
const run=()=>{
  const g=N.campaign(ctx,s);let r;do{r=g.next();}while(!r.done);
  return r.value;
};
const test=run();assert.deepEqual(test,run());
assert.equal(test.rows.length,56);
assert.equal(test.counts[0].recovered,0);
assert.ok(test.counts.at(-1).recovered>0);
for(const r of test.rows){
  assert.equal(r.recovered,r.target>0&&r.peak.rho>=s.threshold&&Math.abs(r.peak.sample)<=5);
  assert.equal(r.localized,r.recovered&&r.error<=20);
}
for(const bad of [{revision:'old'},{trials:10000},{threshold:2},{probe:2522},{dec:90},{run:1},{pitch:NaN}]){
  assert.throws(()=>N.validate({...s,...bad}));
}
for(const bad of [{network:'K1'},{input:'__proto__'},{index:9},{model:'fake'},{strength:31}]){
  assert.throws(()=>N.validate({...s,panels:[p,{...p,...bad}]}));
}
console.log('Network geometry, direct coherent sum, injections, time slides, campaign and validation passed');
