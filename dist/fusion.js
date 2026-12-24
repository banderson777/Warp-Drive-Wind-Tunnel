'use strict';
const Fusion=(()=>{
 const node=typeof module==='object',P=node?require('./precision'):Precision,E=node?require('./error-study'):ErrorStudy;
 const T=node?require('./technology'):Technology,joint=()=>node?require('./joint-filter'):JointFilter;
 const defaults={laser:true,rate:true,exchange:true,laser_mm:50,laser_step:5,rate_um_s:1,link_step:1,time_fs:10,bias_fs:20,memory_min:30};
 const fields={
  laser_mm:['Radial error · mm',.001,1e4],laser_step:['Laser interval · min',1,120],
  rate_um_s:['Speed error · µm/s',.001,1e6],link_step:['Link interval · min',1,120],
  time_fs:['Time transfer · fs',.1,1e6],bias_fs:['Correlated error · fs',0,1e5],memory_min:['Error memory · min',1,1440]
 };
 const flags={laser:'Laser ranging',rate:'Crosslink range rate',exchange:'Two-way clock transfer'};
 function validate(f){
  if(!f||Object.keys(f).length!==Object.keys(defaults).length||
   Object.keys(flags).some(k=>typeof f[k]!=='boolean')||
   Object.entries(fields).some(([k,[,lo,hi]])=>!Number.isFinite(f[k])||f[k]<lo||f[k]>hi||k.endsWith('step')&&!Number.isInteger(f[k])))
    throw Error('Check laser and crosslink inputs.');
 }
 const comparison=f=>f.time_fs===100?10:100;
 const method='GRAIL templates and simulated AFS geometry. Each stretch fits a free gravity coefficient alongside velocity, quadratic clock drift and active periodic errors. Reciprocal clock exchange has its own intercept and slope, plus a correlated timing residual. Two laser normal points constrain radial states and an independent crosslink Doppler product constrains differential speed. All tracking errors are effective uncertainties after geometric projection. No external time or gravity constraint.';
 const none={laser:false,rate:false,exchange:false};
 const h=60*1.6e12/299792458**2,v=-60*1650e9/299792458**2;
 function build(env,arc,t){
  const e={...env.p.effects,floor:t.adev_1h_floor,orbit:t.radial_mm,speed:t.speed_um_s};
  const n=P.noise({...env.p,adev:t.adev_1s,radial:t.radial_white_mm,velocity:t.speed_white_um_s});
  const q=E.model(e),variance=[0,e.orbit**2*(1+e.rho)/2,2*e.orbit**2*(1-e.rho),
   2*e.speed**2*(1-e.rho),...Array(6).fill(q.qFloor)];
  const decay=[1,q.decay[0],q.decay[0],q.decay[0],...q.decay.slice(1)];
  const [vr,va]=T.variances(t.code_um,t.phase_um);
  const rows=env.design.slice(arc.from,arc.to),start=rows[0];
  const data=rows.map((row,i)=>{
   const m=row.model.map((x,j)=>j>2?x-start.model[j]:x);
   m[1]=i/60;m[2]=m[1]**2;
   const a=row.range;
   const range={mean:a.mean,diff:a.diff,terms:a.terms,r:vr*a.terms.reduce((s,[,w])=>s+w*w,0),
    align:a.align.map(b=>({slot:b.slot,reset:!i||b.reset,r:va,value:0})),value:0};
   return {minute:row.minute,m,both:[0,0,...m],time:[1,m[1],...m],range};
  });
  return {variance,decay,n,data,slots:env.slots,k:env.p.filter,epoch:start.tdb};
 }
 // All sensors see the same latent oscillator, flicker, and orbit errors.
 // Tracking updates contain no gravity or kinematic template coefficients.
 function fit(b,f,radio=true,trace=null,draw=null,injection=1){
  const {variance,decay,n,data,slots,k}=b;
  if(!radio&&!f.exchange)return {z:0,scale:null,se:null};
  const exchange=f.exchange?{separate:radio,variance:f.bias_fs**2,decay:Math.exp(-1/f.memory_min)}:null;
  const fn=joint().filter(0,variance,decay,n,k,radio?slots:0,exchange);
  const linkSlot=10+(radio?slots:0);
  const x=new Float64Array(linkSlot+1);
  let end,laser=0,rate=0,exchangeCount=0;
  for(let i=0;i<data.length;i++){
   const {m,both,time,range,minute}=data[i],tracking=[];
   let phase=0;
   if(draw){
    for(let j=1;j<10;j++){
     const d=i?decay[j]:0;
     x[j]=d*x[j]+Math.sqrt(variance[j]*(1-d*d))*draw();
    }
    if(i){
     x[0]+=h*x[2]+v*x[3]+Math.sqrt(n.q)*draw();
     for(let j=4;j<10;j++)x[0]+=x[j];
    }
    if(exchange){
     const d=i?exchange.decay:0;
     x[linkSlot]=d*x[linkSlot]+f.bias_fs*Math.sqrt(1-d*d)*draw();
    }
    phase=x[0]+injection*m[8]+m[7]+110+8*m[1]-4*m[2]+.6*m[3]-.8*m[4]+.4*m[5]+.3*m[6];
   }
   const track=(j,r)=>tracking.push([j,draw?x[j]+Math.sqrt(r)*draw():0,r]);
   if(f.laser&&i%f.laser_step===0){
    // Equal independent radial normal points for the two spacecraft.
    track(1,f.laser_mm**2/2);track(2,2*f.laser_mm**2);laser++;
   }
   const link=i%f.link_step===0;
   if(f.rate&&link){track(3,f.rate_um_s**2);rate++;}
   let transfer=null;
   if(exchange&&link){
    exchangeCount++;
    transfer={mean:0,diff:0,r:f.time_fs**2,terms:[[linkSlot,1]],model:radio?time:m,
     value:draw?phase+60-15*m[1]+x[linkSlot]+f.time_fs*draw():0};
   }
   let obs=radio?range:null;
   if(draw&&radio){
    // Independent transformed phase/code measurements. Marginalize a
    // new offset on each reset rather than fixing an integer from truth.
    const align=range.align.map(a=>{
     if(a.reset)x[a.slot]=Math.sqrt(a.r)*draw();
     return {...a,value:a.reset?0:x[a.slot]+Math.sqrt(a.r)*draw()};
    });
    const value=phase+range.mean*x[1]+range.diff*x[2]+Math.sqrt(range.r)*draw()+
      range.terms.reduce((s,[slot,w])=>s+w*x[slot],0);
    obs={...range,align,value};
   }
   end=fn(!i,null,false,0,exchange&&radio?both:m,obs,true,{tracking,time:transfer});
   if(trace)trace.push({elapsed_min:i,utc_minute:minute,z:i<9||!end.se?0:1/end.se,laser_pair:!!(f.laser&&i%f.laser_step===0),rate:!!(link&&f.rate),time:!!transfer});
  }
  const z=end?.se&&data.length>=10?1/end.se:0;
  if(!Number.isFinite(z)||draw&&end?.scale!=null&&!Number.isFinite(end.scale))throw Error('Unable to resolve this noise combination.');
  return {z,se:z?end.se:null,scale:z?end.scale:null,laser,rate,exchangeCount};
 }
 function assess(env,arc,t,f,target){
  const b=build(env,arc,t),trace=[],full=fit(b,f,true,trace);
  const first=level=>trace.find(r=>r.z>=level)?.elapsed_min??null;
  return {from:arc.from,to:arc.to,start:b.data[0].minute,end:b.data.at(-1).minute,minutes:b.data.length-1,
   alternate_z:f.exchange?fit(b,{...f,time_fs:comparison(f)}).z:null,fused_z:full.z,afs_z:fit(b,{...f,...none}).z,tracking_z:f.exchange?fit(b,{...f,exchange:false}).z:full.z,
   no_afs_z:fit(b,f,false).z,first_5min:first(5),first_target_min:first(target)};
 }
 function details(env,a,t,f,target){
  const b=build(env,a,t),trace=[],base=[],cross=[],full=fit(b,f,true,trace);
  fit(b,{...f,...none},true,base);fit(b,f,false,cross);
  const rows=[];
  function scenario(name,changes={},radio=true,design=b){
   const result=fit(design,{...f,...changes},radio);
   rows.push({name,expected_z:result.z,scale_se:result.se,meets5:result.z>=5,meets_target:result.z>=target});
  }
  scenario('Selected system');scenario('AFS alone',none);
  scenario('AFS and laser only',{...none,laser:f.laser});
  scenario('AFS and range rate only',{...none,rate:f.rate});
  scenario('No clock transfer',{exchange:false});
  scenario('No laser',{laser:false});scenario('No range rate',{rate:false});
  scenario('No AFS',{},false);
  if(f.exchange)scenario(comparison(f)+' fs exchange',{time_fs:comparison(f)});
  for(const key of ['dsac','yb'])scenario(T.catalog.clock[key][0],{},true,build(env,a,{...t,...T.catalog.clock[key][1]}));
  const curve=trace.map((r,i)=>({...r,afs_z:base[i].z,no_afs_z:cross[i]?.z||0}));
  const limits=[];
  for(const [key,flag] of [['time_fs','exchange'],['bias_fs','exchange'],['laser_mm','laser'],['rate_um_s','rate']]){
   if(!f[flag])continue;
   const [,low,high]=fields[key],cache=new Map();
   const score=x=>{if(!cache.has(x))cache.set(x,fit(b,{...f,[key]:x}).z);return cache.get(x);};
   function solve(level){
    let lo=low||1e-6,hi=high;
    if(score(lo)<level)return [null,'unreachable in scan'];
    if(score(hi)>=level)return [hi,'at least'];
    for(let i=0;i<16;i++){
     const mid=Math.sqrt(lo*hi);
     if(score(mid)>=level)lo=mid;else hi=mid;
    }
    return [lo,'limit'];
   }
   const [limit_5,status_5]=solve(5),[limit_target,status_target]=solve(target);
   limits.push({key,selected:f[key],limit_5,status_5,limit_target,status_target});
  }
  const trials=[],seed=(b.epoch^env.p.seed^0x6721fc)>>>0;
  if(full.z)for(let i=0;i<b.k.trials;i++){
   const key=(seed+Math.imul(i,2654435761))>>>0;
   const injected=fit(b,f,true,null,P.random(key),1),zero=fit(b,f,true,null,P.random(key),0);
   trials.push({trial:i+1,seed:key,scale:injected.scale,se:injected.se,z:injected.scale/injected.se,null_scale:zero.scale,null_z:zero.scale/zero.se});
  }
  return {arc:a,rows,curve,limits,trials,seed,laser:full.laser,rate:full.rate,transfers:full.exchangeCount,
   hits:trials.filter(r=>r.z>=5).length,nulls:trials.filter(r=>r.null_z>=5).length};
 }
 function analyze(env,spans,selected,target){
  const {technology:t,fusion:f}=env.p.requirements;
  const arcs=spans.map(a=>assess(env,a,t,f,target)).sort((a,b)=>b.fused_z-a.fused_z);
  const detail=selected&&arcs[0]?.fused_z>0?details(env,arcs[0],t,f,target):null;
  return {arcs,detail};
 }
 // Invert the one-sided Gaussian tail by the continued fraction for
 // Mills' ratio. Count even unresolved prefixes for a conservative bound.
 function familyThreshold(n){
  if(n<=1)return 5;
  function tail(z){
   let r=0;
   for(let j=48;j>=1;j--)r=j/(z+r);
   return Math.exp(-z*z/2)/(z+r);
  }
  let lo=5,hi=12;
  for(let i=0;i<50;i++){
   const mid=(lo+hi)/2;
   if(tail(mid)*n>tail(5))lo=mid;else hi=mid;
  }
  return hi;
 }
 function pool(all,target,f){
  all.sort((a,b)=>b.fused_z-a.fused_z);
  const count=(key,level)=>all.filter(a=>a[key]>=level).length;
  const peak=key=>all.reduce((s,r)=>Math.max(s,r[key]),0);
  const fastest=key=>all.filter(r=>r[key]!=null).sort((a,b)=>a[key]-b[key])[0]||null;
  const prefixes=all.reduce((s,r)=>s+Math.max(0,r.minutes-8),0);
  const family=familyThreshold(prefixes);
  return {fusion:true,all,target,method,prefixes,family,family5:count('fused_z',family),familyWithout:count('no_afs_z',family),alternate:f.exchange?comparison(f):null,alternate5:count('alternate_z',5),peakAlternate:peak('alternate_z'),meets5:count('fused_z',5),meetsPower:count('fused_z',target),
   afs5:count('afs_z',5),tracking5:count('tracking_z',5),without5:count('no_afs_z',5),
   needsAFS:all.filter(a=>a.fused_z>=5&&a.no_afs_z<5).length,
   peak:peak('fused_z'),peakAFS:peak('afs_z'),peakTracking:peak('tracking_z'),peakWithout:peak('no_afs_z'),
   fastest5:fastest('first_5min'),fastestPower:fastest('first_target_min')};
 }
 return {familyThreshold,defaults,fields,flags,validate,build,fit,analyze,pool,method};
})();
if(typeof module==='object')module.exports=Fusion;
