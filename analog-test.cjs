'use strict';
const assert=require('node:assert/strict'),A=require('./dist/analog');
function close(a,b,t=1e-8){assert.ok(Math.abs(a-b)<=t*Math.max(1,Math.abs(b)),a+' vs '+b);}
const flow={id:'tray',depth:24,span:100,flow:24},tray=A.evaluate(flow);
close(tray.mid.u,1/6);close(tray.mid.fr,tray.mid.u/tray.mid.c);
assert.equal(tray.horizonM,null);
for(const {branch,path} of tray.paths){
  close(path.at(-1),path[0]+tray.mid[branch]*(path.length-1)/400);
}
const ramp=A.evaluate({...flow,id:'ramp',end:8});
const h=(24-16*ramp.horizonM)/1000;
close(.004/h,Math.sqrt(9.80665*h));
for(const {branch,path} of ramp.paths){
  if(branch==='minus')assert.ok(path.every(x=>(x-ramp.horizonM)*(path[0]-ramp.horizonM)>0));
}
close(A.evaluate({...flow,id:'ramp',depth:8,end:24}).horizonM,1-ramp.horizonM);
assert.equal(A.evaluate({...flow,id:'ramp',end:24}).horizonM,null);
const bottle={id:'bottle',diameter:20,neck:40,volume:500,correction:1.5,quality:10,tone:185};
const f=A.evaluate(bottle).f0;
close(f,184.5112457761);close(A.evaluate({...bottle,tone:f}).gain,1);
close(A.evaluate({...bottle,volume:250}).f0/f,Math.SQRT2);
close(A.evaluate({...bottle,tone:f*2}).gain,A.evaluate({...bottle,tone:f/2}).gain);
const line={inductance:220,capacitance:10,load:150,cells:8,freq:107.5};
for(const id of ['rh','lh']){
  const lh=id==='lh',p={...line,id},r=A.evaluate(p);
  assert.ok(lh?r.k<0:r.k>0);
  close(r.edge,lh?53.65112037145:214.6044814858);
  const stop=A.evaluate({...p,freq:lh?40:300});
  assert.equal(stop.k,null);assert.ok(stop.target<.001);
  const w=2*Math.PI*107500,L=.00022,C=1e-8;
  const x=lh?-1/(w*C):w*L,b=lh?-1/(w*L):w*C;
  close(A.evaluate({...p,cells:1}).target,1/Math.hypot(1-x*b,x/150));
  // Real power through every series element must equal dissipation at the load.
  for(let j=1;j<=8;j++){
    const [a,b]=r.nodes[j-1],[c,d]=r.nodes[j];
    close((b*c-a*d)/x,r.target**2/150,1e-12);
  }
  for(const freq of [2,500])for(const capacitance of [1,100])for(const inductance of [100,1000]){
    const v=A.evaluate({...p,freq,capacitance,inductance,cells:16});
    assert.ok(v.nodes.flat().every(Number.isFinite));assert.ok(v.target>0);
  }
}
assert.equal(A.stats([],1),null);
assert.equal(A.stats([1],1).sd,null);
assert.deepEqual(A.stats([1,2,3],1),{mean:2,n:3,sd:1,residual:1});
console.log('Wave trajectories, blocking depth, resonance scaling, circuit power, cutoff and trial statistics passed.');
