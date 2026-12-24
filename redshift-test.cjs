'use strict';
const assert=require('node:assert/strict'),R=require('./dist/redshift'),O=require('./dist/optical'),C=require('./dist/comb'),S=require('./dist/stabilization'),P=require('./dist/precision');
const o=R.settings(),close=(a,b,e=1e-7)=>assert(Math.abs(a-b)<e*Math.max(1,Math.abs(b)),a+' vs '+b);
require('./dist/grail-survey').validate({version:1,optical:o});
for(const delta of [{draws:0},{levels:4},{bias:-1},{sigma:NaN},{speed:Infinity},{other:1}]){
 assert.throws(()=>O.validate({...o,redshift:{...o.redshift,...delta}}));
}
assert.throws(()=>O.validate({...o,phase:'extended'}));
assert.throws(()=>O.validate({...o,separation:{sigma:.01,bias:0}}));
close(R.lower(100,100),(.05/36)**.01);
assert.equal(R.lower(0,10),0);assert(R.lower(95,100)<.95);
const grid=R.candidates(o),last=grid.at(-1).at(-1);
assert.equal(grid.flat().length,16);
assert.equal(R.candidates({...o,redshift:{...o.redshift,sigma:0}}).flat().length,4);
const day={day:'2012-05-10',rows:Array.from({length:120},(_,i)=>[i,1,0,1e-4*Math.sin(i/6),.001*Math.cos(i/13),15,390000000+60*i])};
const geo=[120,1,50,16].map((x,j)=>day.rows.map((_,i)=>j===1?Math.sin(i/9):x));
const index={days:[day]},arc=O.windows(index,o)[0],h=C.history(index,new Uint8Array(30).fill(3),o);
const cfg=R.design(o,last),b=O.build(day,arc,geo,cfg,h),q=R.projections(b,cfg);
for(const d of grid.at(-1)){
 const p=R.design(o,d),v=O.fit(b,p),s=R.score(q,o,d),direct=C.score(b,p);
 close(s.expected_z,v.z);close(s.protected_z,direct.protected_z);
 assert(v.z>=v.free_z-1e-9&&v.z<=v.fixed_z+1e-9);
 if(!d.sigma)close(v.z,O.fit(b,o).z);
 close(O.fit(b,p,p.model,null,P.random(8)).scale-O.fit(b,p,p.model,null,P.random(8),0).scale,1);
}
const v=O.fit(b,cfg);
// A pure change in the velocity template projects with the opposite sign
// to an error in the external scale observation.
const leak=O.fit(b,cfg,cfg.model,null,null,0,i=>b.data[i].m[8]);
close(leak.scale*v.z,-v.sensitivity);
const draw=P.random(7411);
let sum=0;
for(let i=0;i<512;i++){
 const nullFit=O.fit(b,cfg,cfg.model,null,draw,0);
 sum+=(nullFit.scale/nullFit.se)**2;
}
assert(sum/512>.8&&sum/512<1.2);
close(v.z**2,v.free_z**2+(v.fixed_z**2-v.free_z**2)/(1+(last.sigma*v.qr.a)**2));
const withBias=R.score(q,o,last),noBias=R.score(q,o,{...last,bias:0});
close(withBias.protected_z,Math.max(0,noBias.protected_z-2*withBias.velocity_bias_z));
const exact={...b,data:b.data.map(x=>({...x,m:[...x.m.slice(0,9),x.m[8]]}))};
const degeneracy=O.fit(exact,cfg);
assert.equal(degeneracy.free_z,0);assert(degeneracy.z>0);close(degeneracy.correlation,1);
close(1/degeneracy.z**2,1/degeneracy.fixed_z**2+last.sigma**2);
const blocked=O.build(day,arc,geo,{...cfg,outage:90},h);
assert.equal(R.score(R.projections(blocked,cfg),o,last).protected_z,0);
const free=R.design(o,grid.at(-1)[0]);
const zFree=O.fit(b,free).z;
const looser={...cfg,separation:{...cfg.separation,sigma:.2}};
assert(v.z>O.fit(b,looser).z&&O.fit(b,looser).z>zFree);
console.log('Clock and orbit grid, velocity rank, independent calibration, bias leakage, signal injection and bounds passed.');
async function replay(){
 const fs=require('fs'),m=require('./dist/grail-manifest.json'),raw=fs.readFileSync(process.argv[2]+'/survey.gz');
 assert.equal(require('crypto').createHash('sha256').update(raw).digest('hex'),m.id);
 const idx=JSON.parse(require('zlib').gunzipSync(raw)),g=await O.unpack(idx,m,require('./dist/optical-geometry.json'));
 const h=await C.prepare(idx,m,require('./dist/comb-shadow.json'),o),study=R.scan(idx,g,o,h);
 const a=study.rows.find(r=>r.key===S.example),d=idx.days.find(r=>r.day===a.day),detail=R.inspect(d,a,g,o,h,study);
 assert.equal(study.daily.length,197);assert.equal(study.rows.length,838);
 assert.equal(study.checks.length,2514);assert.equal(study.selectedDesign.id,16);
 assert.deepEqual(study.validation.slice(0,3).map(r=>r.five_hits),[1068,1121,2505]);
 assert(study.met);assert.equal(study.validation[2].target_hits,2496);
 assert.equal(study.validation[2].detect_hits,2507);
 for(const r of study.validation.filter(r=>r.name==='Selected design'))assert(Math.min(r.target_lower,r.detect_lower)>=.95);
 assert.equal(study.validation[2].target_hits,study.validation[5].target_hits+study.validation[8].target_hits);
 close(detail.trace.at(-1).expected_z,a.expected_z);
 close(detail.calibration.find(c=>c.sigma===study.selectedDesign.sigma).protected_z,a.protected_z);
 for(const r of detail.trials)close(r.scale-r.null_scale,1);
 const prefix=process.env.REDSHIFT_EXAMPLE;
 console.log(study.selectedDesign,study.validation[2],study.rows.filter(x=>x.best_target<o.redshift.draws).length,a.correlation,detail.calibration);
 if(prefix){
  for(const [file,rows] of Object.entries({intervals:study.rows,designs:study.comparison,validation:study.validation,days:study.daily,checks:study.checks,calibration:detail.calibration,trace:detail.trace})){
   const keys=Object.keys(rows[0]);
   fs.writeFileSync(prefix+'-'+file+'.csv',[keys.join(','),...rows.map(r=>keys.map(k=>r[k]).join(','))].join('\n')+'\n');
  }
  fs.writeFileSync(prefix+'.json',JSON.stringify({...study,settings:{version:1,optical:o,geometry:O.geometryId,digest:m.id,focus:a.key},detail}));
 }
}
if(require.main===module&&process.argv[2])replay().catch(e=>{console.error(e);process.exitCode=1;});
