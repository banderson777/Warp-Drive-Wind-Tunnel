'use strict';
const LROValidation=(()=>{
 function preset(C,S,R,G){
  const p={...C.defaults,interval:120,day:2,lat:15,lon:35,...S.preset('frontier',R,G),validation:{...defaults}};
  p.tracking.cross_mm=5;
  return p;
 }
 const defaults={version:1,pass:0,training:60,clock:1,shots:5,stress:'paired'};
 function validate(p){
  if(!p||Object.keys(p).length!==6||p.version!==1||![0,1,2,3].includes(p.pass)||
    ![50,60,70].includes(p.training)||![1,2].includes(p.clock)||![1,5,10].includes(p.shots)||
    !['paired','radio','laser'].includes(p.stress))throw Error('Check the LRO validation settings.');
  return p;
 }
 const rms=a=>a.length?Math.sqrt(a.reduce((s,x)=>s+x*x,0)/a.length):null;
 const p95=a=>a.length?a.map(Math.abs).sort((a,b)=>a-b)[Math.ceil(.95*a.length)-1]:null;
 const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
 // Project onto calibration columns using the chronological training subset only.
 function residual(rows,values,columns){
  const train=rows.filter(r=>r.training).length;
  if(train<=columns.length)throw Error('Too few LRO calibration samples.');
  const inner=(a,b)=>dot(a.slice(0,train),b);
  const basis=[];
  function reject(v){
   let a=v.slice();
   for(const b of basis){
    const alpha=inner(a,b);a=a.map((x,i)=>x-alpha*b[i]);
   }
   return a;
  }
  for(const col of columns){
   const a=reject(col),size=Math.sqrt(inner(a,a));
   if(size<1e-11)throw Error('Degenerate LRO calibration.');
   basis.push(a.map(x=>x/size));
  }
  return reject(values);
 }
 function fit(rows,degree,fraction){
  const n=Math.floor(rows.length*fraction/100);
  if(n<=degree+2||n>=rows.length)throw Error('Insufficient held-out LRO data.');
  const x=rows.map(r=>(r.time_s-rows[0].time_s)/1000);
  rows.forEach((r,i)=>r.training=i<n);
  const basis=Array.from({length:degree+1},(_,j)=>x.map(v=>v**j));
  const apply=(name,fn,cols=basis)=>{
   const values=residual(rows,rows.map(fn),cols);
   rows.forEach((r,i)=>r[name]=values[i]);
  };
  apply('spk_residual_m',r=>r.observed_m-r.clock_m);
  apply('detailed_m',r=>r.observed_m-r.clock_m-r.grgm_shift_m);
  apply('spherical_m',r=>r.observed_m-r.clock_m-r.sphere_shift_m);
  if(rows[0].channel!=='radio'){
   apply('no_lunar_clock_m',r=>r.observed_m-r.clock_m+r.lunar_m);
   apply('gravity_signature_m',r=>r.lunar_m);
   // Remove kinetic variation as an additional unknown, leaving a conditional signature.
   const extra=[...basis,rows.map(r=>r.kinetic_m)];
   apply('separable_m',r=>r.lunar_m,extra);
   apply('conditional_residual_m',r=>r.observed_m-r.clock_m,extra);
  }
 }
 function reduce(config,input){
  const p=validate(config.validation),archive=input||(typeof module==='object'?require('./lro-rss-data'):LRORSSData);
  const rows=[],counts=[];
  for(const pass of archive.passes){
   if(p.pass&&p.pass!==pass.id)continue;
   const radio=[],laser=[],paired=[];
   for(const [bin,kind,n,t,value,grgm,point,g,h,ext,kin] of pass.rows){
    if(kind&&n<p.shots)continue;
    const r={pass:pass.id,channel:kind?'laser':'radio',bin,time_s:t,count:n,observed_m:value,
     grgm_shift_m:grgm,sphere_shift_m:point,clock_m:kind?g+h+ext+kin:0,lunar_m:kind?g+h:0,
     harmonics_m:kind?h:0,external_m:kind?ext:0,kinetic_m:kind?kin:0};
    (kind?laser:radio).push(r);
   }
   const map=new Map(radio.map(r=>[r.bin,r]));
   for(const l of laser){
    const r=map.get(l.bin);if(!r)continue;
    paired.push({...l,channel:'paired',observed_m:l.observed_m-r.observed_m,radio_time_s:r.time_s,
     grgm_shift_m:l.grgm_shift_m-r.grgm_shift_m,sphere_shift_m:l.sphere_shift_m-r.sphere_shift_m});
   }
   fit(radio,0,p.training);fit(laser,p.clock,p.training);fit(paired,p.clock,p.training);
   rows.push(...radio,...laser,...paired);
   counts.push({pass:pass.id,radio_total:pass.totalRadio,radio_valid:pass.radio,laser_shots:pass.laser,
    radio_bins:radio.length,laser_bins:laser.length,paired_bins:paired.length});
  }
  const summary=[];
  for(const id of [0,...counts.map(r=>r.pass)])for(const channel of ['radio','laser','paired']){
   const sample=rows.filter(r=>r.channel===channel&&(!id||r.pass===id)&&!r.training);
   const values=k=>sample.map(r=>r[k]);
   const timing=channel!=='radio';
   summary.push({pass:id,channel,n:sample.length,grgm_rms_m:rms(values('detailed_m')),sphere_rms_m:rms(values('spherical_m')),
    spk_rms_m:rms(values('spk_residual_m')),spk_p95_m:p95(values('spk_residual_m')),
    omit_lunar_rms_m:timing?rms(values('no_lunar_clock_m')):null,
    lunar_signal_rms_m:timing?rms(values('gravity_signature_m')):null,
    separable_rms_m:timing?rms(values('separable_m')):null,
    conditional_rms_m:timing?rms(values('conditional_residual_m')):null});
  }
  return {version:1,date:archive.date,counts,rows,summary,sources:archive.sources,independent_clock_detection:false,measured_afs:false};
 }
 function stress(config,result,geometry,issues,solutions){
  const trials=config.noise.trials,N=geometry.length,selected=result.rows.filter(r=>!r.training&&r.channel===config.validation.stress);
  const out=[];
  // A single range error is added in turn to each visible link. Solve via its
  // pseudoinverse column, keeping the same simulated clock and tracking history.
  for(const mode of ['one-at-a-time','LRO']){
   const nominal=[],injected=[],effects=[];
   let epochs=0,possible=0,hits=0,before=0;
   for(const r of selected){
    const i=Math.round(r.time_s/config.step),g=geometry[i];
    if(!g?.valid)continue;
    const links=g.links.filter(l=>mode!=='LRO'||l.j===0);
    if(!links.length)continue;
    epochs++;possible+=trials*links.length;
    for(let t=0;t<trials;t++){
     const j=t*N+i;if(issues[j]<0)continue;
     const a=3*j,x=solutions[a],y=solutions[a+1],z=solutions[a+2],original=Math.hypot(x,y,z);
     for(const {col:v} of links){
      const e=r.spk_residual_m;
      const test=Math.hypot(x+v[0]*e,y+v[1]*e,z+v[2]*e);
      nominal.push(original);injected.push(test);effects.push(Math.hypot(v[0],v[1],v[2])*Math.abs(e));
      hits+=+(test<=.01);before+=+(original<=.01);
     }
    }
   }
   out.push({mode,selected_bins:selected.length,geometry_bins:epochs,opportunities:possible,valid:injected.length,
    nominal_p95_m:p95(nominal),injected_p95_m:p95(injected),effect_p95_m:p95(effects),
    nominal_cm_pct:possible?100*before/possible:null,injected_cm_pct:possible?100*hits/possible:null});
  }
  return out;
 }
 return {defaults,validate,reduce,stress,preset};
})();
if(typeof module==='object')module.exports=LROValidation;
