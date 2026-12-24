'use strict';
const M=require('./dist/afs-mission'),Q=require('./dist/afs-spice'),fs=require('node:fs'),assert=require('node:assert/strict');
const folder=process.argv[2];
const read=async(f,i)=>{
 const path=folder+'/'+f,size=fs.statSync(path).size,b=new ArrayBuffer(Math.min(size-i*Q.block,Q.block)),h=fs.openSync(path,'r');
 try{assert.equal(fs.readSync(h,new Uint8Array(b),0,b.byteLength,i*Q.block),b.byteLength);}finally{fs.closeSync(h);}
 return {b,size};
};
const p={...M.defaults,utc:Date.UTC(2012,3,1),orbitSource:'spice-all',hours:168,step:120,lat:-84,loss:0,outage:12,repeat:24};
const near=(a,b,limit)=>assert.ok(Math.abs(a-b)<limit,a+' vs '+b);
// Values from CSPICE N0067 spkgeo relative to 301 followed by pxform from J2000 to MOON_PA_DE421.
const ref=[
 ['2012-04-01T00:00:00Z','grailA',-448.42852864402585,50.43142955934096,-1736.1348144190536,-1.5959823105814783,.13235907474081743,.4071172899555516],
 ['2012-04-01T00:00:00Z','grailB',-650.6052299647213,67.41314144090924,-1671.4928003425703,-1.5357731166258837,.12613648172735223,.5937174833492664],
 ['2012-04-01T00:00:00Z','lro',909.4619747252807,1285.202744540375,-877.4855132342437,.45561307989059996,.7373077775297656,1.4285029193157484],
 ['2012-05-29T20:00:00Z','grailA',-752.6936362176098,1366.4404630178396,-812.9841802045348,-.4023080363810688,.6604175394894648,1.49718063906645],
 ['2012-08-30T16:29:50Z','grailB',1578.4851004192087,-738.9178633026684,290.3753292685924,-.254090773901853,.1175194175150268,1.6394610600912278],
 ['2012-12-14T10:20:11Z','grailA',312.8390562358888,106.40059770656194,1711.3939740605397,-1.5482833798591769,-.5678264937950416,.3213212354555877],
 ['2025-05-01T00:00:00Z','lro',-924.9149187140986,101.18203228418152,-1598.4894956750354,-1.4056665493280338,-.16389833017585545,.7839349545426089]
];
(async()=>{
 const offline=async()=>{throw Error('Failed download');};
 const schedule=M.schedule(p);
 const week=await Q.load(p,schedule,()=>{},offline);
 assert.equal(week.meta.mode,'Bundled CSPICE week');
 for(const [,k,...vector] of ref.slice(0,3))vector.forEach((v,i)=>near(week.tracks[k][i],v,i<3?1e-6:1e-9));
 assert.throws(()=>M.run(p));
 assert.throws(()=>M.validate({...p,utc:Date.UTC(2021,0)}));
 assert.throws(()=>M.validate({...p,utc:Date.UTC(2012,11,15)}));
 await assert.rejects(Q.load({...p,spiceCache:'naif'},schedule,()=>{},offline),/No synthetic substitution/);
 await assert.rejects(Q.load({...p,utc:Date.UTC(2012,4)},schedule,()=>{},offline),/No synthetic substitution/);
 const w=M.run(p,()=>{},1,week),stats=w.summary.spice.statistics;
 assert.equal(w.summary.spice.periods.length,28);assert.equal(stats.length,4);
 near(stats[0].rms_position_m,w.summary.rms_position_m,1e-7);
 near(stats[0].rms_time_ns,w.summary.rms_time_error_ns,1e-7);
 assert.ok(stats.every(v=>v.active_fix_s>0)&&stats[0].rms_position_m!==stats[1].rms_position_m);
 const base=M.run({...p,orbitSource:'synthetic'});
 near(stats[3].rms_position_m,base.summary.rms_position_m,1e-6);
 if(folder){
  for(const [utc,k,...expected] of ref){
   const cfg={...p,orbitSource:'spice-'+k,utc:Date.parse(utc)-120000,hours:1,spiceCache:'naif'};
   const v=await Q.load(cfg,[0,120,180],()=>{},read);
   expected.forEach((x,i)=>near(x,v.tracks[k][24+i],i<3?1e-6:1e-9));
  }
  const direct=await Q.load({...p,spiceCache:'naif'},schedule,()=>{},read);
  for(const k of direct.keys){
   const a=direct.tracks[k],b=week.tracks[k];let peak=0,rms=0;
   for(let i=0;i<a.length;i+=6){const d=1000*Math.hypot(a[i]-b[i],a[i+1]-b[i+1],a[i+2]-b[i+2]);peak=Math.max(peak,d);rms+=d*d;}
   console.log(k,'week backup vs kernel meters RMS',Math.sqrt(6*rms/a.length),'peak',peak);
   assert.ok(peak<.001);
  }
  const extended={...p,hours:1440,step:450,spiceCache:'naif'};
  const paths=await Q.load(extended,M.schedule(extended),()=>{},read);
  const run=M.run(extended,()=>{},1,paths);
  assert.equal(run.summary.spice.periods.length,240);assert.equal(run.rows.at(-1).time_s,5184000);
  console.log('60 days,',run.rows.length,'epochs,',run.summary.spice.files.length,'files.');
 }
 console.log('SPICE timing, comparisons, bounds, baseline and backup passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});
