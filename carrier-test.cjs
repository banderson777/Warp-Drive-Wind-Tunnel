'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),zlib=require('node:zlib'),crypto=require('node:crypto');
const S=require('./dist/grail-survey'),P=require('./dist/precision'),E=require('./dist/error-study'),J=require('./dist/joint-filter'),C=require('./dist/carrier'),meta=require('./dist/grail-manifest.json');
const p={...P.defaults,effects:E.defaults,filter:J.defaults,carrier:C.defaults};
const close=(a,b,tol=1e-7)=>assert(Math.abs(a-b)<tol,a+' differs from '+b);
for(const v of [{channels:3},{phase:-1},{lock:0},{gate:.51},{slips:NaN},{channels:7.5}])
 assert.throws(()=>P.validate({...p,carrier:{...C.defaults,...v}}));
close(C.wavelength,120.30059774609);
const st={n:0,avg:0};
for(let i=0;i<6;i++){
 const t=C.track(st,i+1,i+12*C.wavelength,C.defaults,1);
 assert.equal(t.fixed,i>=4);close(t.leveled,i+1);
 if(t.fixed)close(t.value,i);
}
assert(C.track(st,7,6+13*C.wavelength,C.defaults,1).reset);assert.equal(st.n,1);
const links=Array.from({length:9},(_,j)=>{
 const z=.1+j*.1,r=Math.sqrt(1-z*z);
 return {id:j+1,h:[r*Math.cos(1.7*j),r*Math.sin(1.7*j),z,1],elevation_deg:z,range_m:2e6,radial_los:.98};
});
const a=C.prepare(links,8);
assert.equal(a.links.length,8);assert(!a.four.contrast);assert(a.all.contrast);
assert(!C.prepare(links.slice(2),7).all.contrast);
assert(!C.prepare(links.slice(0,3),4).all);
for(const g of [a.all,C.geometry(a.links,a.links.map((_,i)=>1/(1+i)))]){
 const offsets=[4,3,12,1],code=a.links.map(l=>l.h.reduce((u,v,i)=>u+v*offsets[i],0));
 const pos=C.solve(g,code,code.map(()=>0));close(pos.position_mm,13);close(pos.timing_ps,1e9/299792458);
 const mixed=code.map((v,i)=>v+a.links[i].q*1200);
 close(C.observe(g,mixed,1,0).value,1200);
 const orb=mixed.map((v,i)=>v+(a.links[i].id===1?.7:a.links[i].id===2?-.3:0)*a.links[i].los);
 const proj=C.observe(g,orb,1,0);close(proj.value-proj.mean*.2-proj.diff,1200);
}
console.log('Carrier ambiguity, cycle slip, geometry, receiver clock and orbit projection checks passed.');
if(process.argv[2]){
 const b=fs.readFileSync(process.argv[2]+'/survey.gz');assert.equal(crypto.createHash('sha256').update(b).digest('hex'),meta.id);
 const index=JSON.parse(zlib.gunzipSync(b)),settings={...S.defaults,digest:meta.id,precision:p};
 const data=S.search(index,settings),selected=data.rows[0],detail=S.inspect(index,settings,selected),cmp=data.comparison.carrier;
 assert.equal(data.comparison.daily.length,197);assert.equal(data.rows.length,7290);
 assert.equal(cmp.navigation[0].count,111403);assert.equal(cmp.gravity[0].hits,163);
 assert.equal(cmp.counts.wrong,0);assert.equal(cmp.counts.detected,cmp.counts.slips);
 assert(cmp.navigation[2].position_mm<cmp.navigation[1].position_mm);
 const controls=[];
 for(const [name,carrier,filter] of [['Four channels',{channels:4},{}],['Pass bias',{bias:.05},{}],['No gravity',{},{scale:0}],['Code fallback',{lock:1440},{}]]){
  const precision={...p,carrier:{...p.carrier,...carrier},filter:{...p.filter,...filter}};
  const out=S.comparison(index,{...settings,precision},data.rows).carrier;
  if(name==='Pass bias'){
   close(out.navigation[3].position_mm,cmp.navigation[3].position_mm);
   assert(out.gravity[2].null_hits>0);
  }
  if(name==='Four channels'){
   assert.equal(out.gravity[1].count,0);assert.equal(out.gravity[2].count,0);
   close(out.navigation[0].position_mm,out.navigation[1].position_mm);
   close(out.gravity[0].scale_rmse,out.gravity[4].scale_rmse);
  }
  if(name==='No gravity')for(let j=0;j<5;j++){
   assert.equal(out.gravity[j].hits,cmp.gravity[j].null_hits);
   close(out.gravity[j].scale_rmse,cmp.gravity[j].scale_rmse,1e-4);
  }
  if(name==='Code fallback'){
   assert.equal(out.counts.locked,0);
   close(out.navigation[1].position_mm,out.navigation[2].position_mm);
   close(out.gravity[1].scale_rmse,out.gravity[2].scale_rmse);
  }
  controls.push({name,carrier,filter,summary:out});
  console.log(name,out.navigation[2].position_mm,out.gravity.map(v=>v.hits));
 }
 console.log(cmp.paired_median,cmp.counts);
 if(process.env.CARRIER_EXAMPLE){
  const prefix=process.env.CARRIER_EXAMPLE;
  function write(suffix,rows){
   const keys=Object.keys(rows[0]);
   fs.writeFileSync(prefix+suffix+'.csv',[keys.join(','),...rows.map(r=>keys.map(k=>r[k]).join(','))].join('\r\n'));
  }
  for(const key of ['navigation','gravity']){
   write('-daily-'+key,data.comparison.daily.flatMap(d=>d.carrier[key].map(r=>({day:d.day,hour:d.hour,hours:d.hours,...d.carrier.counts,...r}))));
   write('-'+key,[{name:'Default',summary:cmp},...controls].flatMap(u=>u.summary[key].map(r=>({scenario:u.name,...u.summary.counts,...r}))));
  }
  write('-links',detail.precision.filter.carrier.logs);
  fs.writeFileSync(prefix+'.json',JSON.stringify({...data,selected,trace:detail.trace,experiment:detail.precision,controls}));
 }
}
