'use strict';
const assert=require('node:assert/strict'),S=require('./dist/stabilization'),C=require('./dist/comb'),O=require('./dist/optical');
const o={...O.defaults,environment:C.defaults,mitigation:S.defaults};
O.validate(o);
for(const patch of [{histories:0},{histories:5.2},{damping:0},{events:Infinity},{authority:-2},{dose:NaN},{drive:0},{spread:110},{other:2}])
 assert.throws(()=>O.validate({...o,mitigation:{...S.defaults,...patch}}));
assert.throws(()=>O.validate({...O.defaults,mitigation:S.defaults}));
const near=(x,y)=>assert(Math.abs(x-y)<1e-10,x+' vs '+y);
near(S.lower(0,10),0);near(S.lower(10,10),(.05/8)**.1);
near(S.lower(1,10),1-(1-.05/8)**.1);
near(S.lower(2,3,.5),.5);
assert(S.lower(511,512)<S.lower(512,512));
assert(S.transmission(15,S.defaults)>1);assert(S.transmission(60,S.defaults)<.11);
near(S.transmission(0,S.defaults),1);
const day={day:'2012-05-10',rows:Array.from({length:80},(_,i)=>[i,1,0,1e-4*Math.sin(i/6),.001*Math.cos(i/13),15,390000000+60*i])};
const geo=[120,1,50,16].map((x,j)=>day.rows.map((_,i)=>j===1?Math.sin(i/9):x));
const index={days:[day]},arc=O.windows(index,o)[0],mask=new Uint8Array(20).fill(3);
const h=C.history(index,mask,o),f=S.forcing(o,h,arc),all=S.configure(o,h,f,7);
near(all.h.a[0],-.1);near(all.h.b[0],-.08);near(all.h.control_fs,Math.SQRT2*.25);
near(all.o.environment.daily,o.environment.daily*.5);
assert.deepEqual(S.forcing(o,h,arc,421),S.forcing(o,h,arc,421));
assert.deepEqual(S.evaluate(day,arc,geo,o,h,f,0).protected_z,C.score(O.build(day,arc,geo,o,h),o).protected_z);
const limited={...o,mitigation:{...S.defaults,authority:.2},environment:{...C.defaults,initial:2}};
near(S.configure(limited,h,f,7).h.a[0],-.8);
assert.equal(S.configure(limited,h,f,7).o.environment.initial,2);
// Force one event just before a window. Paired thresholding suppresses it only on the shielded link.
const cut={...arc,offset:15,minutes:60,from:15},q=S.forcing(o,h,cut);
q.uniforms.fill(1);q.uniforms[14-q.first]=.0005;
const unshielded=S.configure(o,h,q,0),shielded=S.configure(o,h,q,2);
assert.equal(unshielded.h.down[0],1);assert.equal(unshielded.h.down[9],0);assert.equal(shielded.h.down[0],0);
const failed={...o,environment:{...C.defaults,lock:0},mitigation:{...S.defaults,histories:8}};
const blocked=S.scan(index,geo,failed,h);
assert(blocked.rows[0].samples===0);
assert(S.inspect(day,blocked.rows[0],geo,failed,h).controls.every(r=>r.hits===0&&!r.meets_goal));
console.log('Stabilization bounds, gain, saturation, prior dose, reset carryover, paired draws and no-lock tests passed.');
async function replay(){
 const fs=require('fs'),m=require('./dist/grail-manifest.json'),raw=fs.readFileSync(process.argv[2]+'/survey.gz');
 assert.equal(require('crypto').createHash('sha256').update(raw).digest('hex'),m.id);
 const idx=JSON.parse(require('zlib').gunzipSync(raw)),g=await O.unpack(idx,m,require('./dist/optical-geometry.json'));
 for(const p of [o,{...o,seed:724816,mitigation:{...o.mitigation,histories:512}}]){
  const h=await C.prepare(idx,m,require('./dist/comb-shadow.json'),p),study=S.scan(idx,g,p,h);
  const a=study.rows.find(r=>r.key===S.example),day=idx.days.find(d=>d.day===a.day),detail=S.inspect(day,a,g,p,h);
  const n=p.mitigation.histories;
  assert.equal(study.rows.length,838);assert.equal(detail.histories.length,8*n);
  assert.equal(detail.trace.at(-1).expected_z,a.expected_z);
  assert.equal(study.gained-study.lost,study.comparison[1].meets5-study.comparison[0].meets5);
  for(const r of detail.histories){
   const base=detail.histories[8*(r.trial-1)];
   assert.equal(r.seed,base.seed);assert.equal(r.drive_Hz,base.drive_Hz);
   assert(r.reset_minutes<=base.reset_minutes);
   assert(r.protected_z<=r.expected_z);
  }
  if(n===160){
   assert.deepEqual(study.comparison.map(r=>r.meets5),[328,351]);
   assert.deepEqual(detail.controls.map(r=>r.hits),[54,153,59,157,145,154,152,157]);
   assert(!detail.controls[7].meets_goal);
  }else{
   assert.deepEqual(detail.controls.map(r=>r.hits),[143,498,155,502,466,498,490,502]);
   assert.deepEqual(detail.controls.filter(r=>r.meets_goal).map(r=>r.mask),[3,7]);
   const marginal=study.rows.find(r=>r.key==='2012-09-07/400248126');
   const recovery=S.inspect(idx.days.find(d=>d.day===marginal.day),marginal,g,{...p,power:50},h);
   console.log('September 7 at 5 sigma',recovery.controls.map(r=>[r.name,r.hits,r.lower95]));
   if(process.env.STABILIZATION_EXAMPLE){
    const keys=Object.keys(recovery.controls[0]);
    fs.writeFileSync(process.env.STABILIZATION_EXAMPLE+'-recovery.csv',[keys.join(','),...recovery.controls.map(r=>keys.map(k=>r[k]).join(','))].join('\n')+'\n');
   }
  }
  console.log(n,study.comparison,detail.controls.map(x=>[x.name,x.meets5,x.hits,x.lower95,x.meets_goal]));
  if(process.env.STABILIZATION_EXAMPLE){
   const prefix=process.env.STABILIZATION_EXAMPLE+'-'+n;
   for(const [file,rows] of Object.entries({intervals:study.rows,controls:detail.controls,histories:detail.histories,trace:detail.trace})){
    const keys=Object.keys(rows[0]);
    fs.writeFileSync(prefix+'-'+file+'.csv',[keys.join(','),...rows.map(r=>keys.map(k=>r[k]).join(','))].join('\n')+'\n');
   }
   fs.writeFileSync(prefix+'.json',JSON.stringify({...study,settings:{version:1,optical:p,geometry:O.geometryId,digest:m.id,focus:a.key},detail}));
  }
 }
}
if(require.main===module&&process.argv[2])replay().catch(e=>{console.error(e);process.exitCode=1;});
