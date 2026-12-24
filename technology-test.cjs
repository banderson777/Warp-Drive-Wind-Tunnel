'use strict';
const assert=require('node:assert/strict'),T=require('./dist/technology'),R=require('./dist/requirements'),C=require('./dist/carrier');
const P=require('./dist/precision'),S=require('./dist/grail-survey'),I=require('./dist/isolation'),E=require('./dist/error-study'),J=require('./dist/joint-filter');
const close=(a,b,tol=1e-7)=>assert(Math.abs(a-b)<=tol*Math.max(Math.abs(b),1e-10),a+' vs '+b);
const t=T.defaults;
const p={...P.defaults,effects:E.defaults,filter:J.defaults,carrier:{...C.defaults,bias:.05,channels:6},isolation:I.defaults,requirements:{...R.defaults,technology:t}};
P.validate(p);
for(const edit of [{adev_1s:1e-15},{orbit:'bogus'},{phase_um:0},{code_um:Infinity},{floor:1},{speed_um_s:-1},{receiver:null}]){
 assert.throws(()=>P.validate({...p,requirements:{...p.requirements,technology:{...t,...edit}}}));
}
T.validate({...t,clock:'custom',adev_1s:1e-15});
close(t.code_um,10700.7554);close(t.phase_um,5.5467972);
const data=Array.from({length:90},(_,i)=>({first:i===0,minute:i,tdb:i*60,model:[1,i,i*i,0,0,0,0,Math.sin(i/8),Math.sin(i/4)*10]}));
function env(p){
 const [r,a]=T.variances(p.afs*1000,p.carrier.phase*C.wavelength);
 return R.prepare(p,data.map((v,i)=>({...v,range:{mean:.1,diff:.2,value:1,r,align:[{slot:10,reset:i%20===0,value:1,r:a}],terms:[[10,1]]}})));
}
const arc={from:13,to:82};
const design=env(p),original=R.forecast(design,R.base,13,82);
close(T.run(design,arc,R.physical(p,R.base),R),original);
const varied={...p,afs:33,carrier:{...p.carrier,phase:.3},effects:{...p.effects,orbit:0,speed:4,floor:1e-17},velocity:2,radial:0};
close(T.run(design,arc,R.physical(varied,R.base),R),R.forecast(env(varied),R.base,13,82));
assert(T.assess(design,arc,t,R,5).receiver_ceiling_z>=T.run(design,arc,t,R));
assert(!R.pool([],p).technology.meets5);
console.log('Technology presets, unit conversions, independent receiver variances and absolute noise substitutions passed.');
if(require.main===module&&process.argv[2]){
 const fs=require('fs'),b=fs.readFileSync(process.argv[2]+'/survey.gz'),meta=require('./dist/grail-manifest.json');
 assert.equal(require('crypto').createHash('sha256').update(b).digest('hex'),meta.id);
 const index=JSON.parse(require('zlib').gunzipSync(b)),settings={...S.defaults,digest:meta.id,precision:p};
 const result=S.search(index,settings),m=result.comparison.requirements;
 const a=m.all[0],selected=result.rows.find(r=>r.day===a.day&&r.hour===a.hour&&r.hours===a.hours);
 const detail=S.inspect(index,settings,selected),d=detail.precision.filter.isolation.requirements.detail;
 const v=d.technology;
 console.log(m.technology,m.all.length,a,v.rows.map(x=>[x.label,x.expected_z]));
 assert.equal(m.all.length,344);assert.equal(m.meets5,16);
 assert.equal(m.technology.meets5,0);
 close(a.technology_z,v.rows[0].expected_z);close(a.candidate_z,v.rows[1].expected_z);
 assert(v.rows[4].meets_target&&!v.rows[2].meets_5&&!v.rows[8].meets_5);
 const dir=process.env.TECH_EXAMPLE;
 if(dir){
  function save(name,rows){
   const keys=Object.keys(rows[0]);
   fs.writeFileSync(dir+'-'+name+'.csv',[keys.join(','),...rows.map(r=>keys.map(k=>r[k]).join(','))].join('\r\n'));
  }
  save('stretches',m.all);save('benchmarks',v.rows);save('limits',v.limits);save('duration',d.curve);
  fs.writeFileSync(dir+'.json',JSON.stringify({...result,selected,trace:detail.trace,experiment:detail.precision}));
 }
}
