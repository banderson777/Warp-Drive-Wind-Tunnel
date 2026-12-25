'use strict';
const assert=require('node:assert/strict'),V=require('./dist/lro-validation'),A=require('./dist/lro-rss-data');
const C=require('./dist/afs-corrections'),S=require('./dist/afs-space'),R=require('./dist/afs-reality'),G=require('./dist/afs-ranging');
const config=V.preset(C,S,R,G);
C.validate(config);
for(const change of [{day:1},{hours:6},{step:5},{validation:{...V.defaults,pass:4}},{validation:{...V.defaults,stress:'bad'}}])
 assert.throws(()=>C.validate({...config,...change}));
assert.equal(Object.keys(A.sources).length,36);
for(const v of Object.values(A.sources)){
 assert.match(v.url,/^https:\/\/(naif.jpl.nasa.gov|pds-geosciences.wustl.edu)\//);
 assert.match(v.sha256,/^[0-9a-f]{64}$/);
}
const baseline=V.reduce(config),[radio,laser,pair]=baseline.summary;
assert.deepEqual(baseline.counts.map(x=>[x.radio_valid,x.laser_shots]),[[243,3772],[495,6786],[172,2276]]);
assert.deepEqual([radio.n,laser.n,pair.n],[129,178,109]);
for(const r of baseline.summary.filter(r=>r.channel!=='paired'))assert(r.grgm_rms_m<r.sphere_rms_m);
assert(Math.abs(pair.separable_rms_m-.01580751)<1e-7);
assert(pair.conditional_rms_m>50*pair.separable_rms_m);
assert(pair.omit_lunar_rms_m>pair.spk_rms_m);
assert.equal(baseline.independent_clock_detection,false);assert.equal(baseline.measured_afs,false);
for(const pass of [1,2,3])for(const clock of [1,2])for(const shots of [1,5,10])for(const training of [50,60,70]){
 const r=V.reduce({validation:{...V.defaults,pass,clock,shots,training}});
 assert(r.summary.every(s=>s.n>0&&Number.isFinite(s.spk_rms_m)));
 assert(r.rows.every(x=>x.pass===pass&&(x.channel==='radio'||x.count>=shots)));
}
const copy=structuredClone(A);
copy.passes[0].rows.filter(x=>!x[1]).at(-1)[4]+=1000;
const altered=V.reduce(config,copy);
assert.deepEqual(altered.rows.filter(r=>r.training),baseline.rows.filter(r=>r.training));
assert(altered.summary[0].spk_rms_m>radio.spk_rms_m);
const one={rows:[{channel:'paired',training:false,time_s:0,spk_residual_m:-.01}]};
const geometry=[{valid:true,links:[{j:1,col:[1,0,0]}]}];
const [all,lro]=V.stress({...config,noise:{trials:2}},one,geometry,[0,-1],[.012,0,0]);
assert.equal(all.nominal_p95_m,.012);assert.equal(all.injected_p95_m,.002);
assert.equal(all.valid,1);assert.equal(all.injected_cm_pct,50);assert.equal(lro.injected_p95_m,null);
console.log('LRO measurement reductions, blind holdouts, sensitivity and visibility passed.');
