'use strict';
const Carrier=(()=>{
 const P=typeof module==='object'?require('./precision'):Precision;
 const frequency=2492028000,wavelength=299792458000/frequency,mmPerFs=.000299792458;
 const defaults={channels:36,phase:1,lock:5,slips:1,bias:0,gate:.25};
 const ranges={channels:[4,36],phase:[.01,500],lock:[1,1440],slips:[0,100],bias:[0,.5],gate:[.05,.49]};
 function validate(o){
  if(!o||Object.keys(o).length!==6||!Number.isInteger(o.channels)||!Number.isInteger(o.lock)||
    Object.entries(ranges).some(([k,[a,b]])=>!Number.isFinite(o[k])||o[k]<a||o[k]>b))throw Error('Check the carrier tracking settings.');
  return o;
 }
 // Pick a geometrically diverse quartet without inspecting any observations.
 // Append remaining visible links in descending elevation order.
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3];
 function select(visible,cap){
  const links=visible.slice().sort((a,b)=>b.elevation_deg-a.elevation_deg);
  const rem=links.map(l=>l.h.slice());
  for(let j=0;j<Math.min(4,links.length);j++){
   let best=j;
   for(let k=j+1;k<links.length;k++)if(j&&dot(rem[k],rem[k])>dot(rem[best],rem[best]))best=k;
   const v=rem.splice(best,1)[0];rem.splice(j,0,v);
   links.splice(j,0,links.splice(best,1)[0]);
   const q=dot(v,v);if(q<1e-13)break;
   for(let k=j+1;k<rem.length;k++){
    const z=dot(v,rem[k])/q;
    for(let t=0;t<4;t++)rem[k][t]-=z*v[t];
   }
  }
  return links.slice(0,cap).map(l=>({id:l.id,h:l.h,range:l.range_m,los:l.radial_los,
   q:(l.id===1?-.5:l.id===2?.5:0)*mmPerFs}));
 }
 // Invert the weighted range normal matrix. Orthogonalize the test
 // transmitter clock signature against all four receiver columns.
 function geometry(links,weights){
  if(links.length<4)return null;
  const a=Array.from({length:4},(_,i)=>Float64Array.from({length:8},(_,j)=>+(j===i+4)));
  const n=links.length;
  for(let j=0;j<n;j++){
   const h=links[j].h,w=weights?weights[j]:1;
   for(let k=0;k<4;k++)for(let l=0;l<4;l++)a[k][l]+=w*h[k]*h[l];
  }
  for(let k=0;k<4;k++){
   let best=k;
   for(let i=k+1;i<4;i++)if(Math.abs(a[i][k])>Math.abs(a[best][k]))best=i;
   if(Math.abs(a[best][k])<1e-12)return null;
   const row=a[best];a[best]=a[k];a[k]=row;
   const d=row[k];for(let j=k;j<8;j++)row[j]/=d;
   for(let i=0;i<4;i++)if(i!==k){
    const f=a[i][k];for(let j=k;j<8;j++)a[i][j]-=f*row[j];
   }
  }
  const pdop=Math.sqrt(a[0][4]+a[1][5]+a[2][6]);
  if(!weights&&!(pdop<=100))return null;
  const inv=a.map(row=>row.subarray(4)),g=new Float64Array(4),b=new Float64Array(n);
  const gain=links.map(({h,q},i)=>inv.map((row,j)=>{
   const y=dot(row,h)*(weights?weights[i]:1);g[j]+=q*y;return y;
  }));
  let info=0;
  for(let i=0;i<n;i++){
   const r=links[i].q-dot(links[i].h,g);
   b[i]=r*(weights?weights[i]:1);info+=r*b[i];
  }
  let mean=0,diff=0,norm=0;
  if(n>4&&info>1e-17){
   for(let i=0;i<n;i++){
    b[i]/=info;norm+=b[i]*b[i];
    const l=links[i];if(!l.q)continue;
    mean+=b[i]*l.los;diff+=b[i]*l.los*(l.id===1?.5:-.5);
   }
  }
  return {gain,pdop,contrast:norm?{b,mean,diff}:null};
 }
 function prepare(links,cap){
  const l=select(links,cap),all=geometry(l);
  return {links:l,all,four:l.length===4?all:geometry(l.slice(0,4))};
 }
 function observe(geom,raw,variance,readout){
  const contrast=geom?.contrast;if(!contrast)return null;
  const {b,mean,diff}=contrast;
  let value=0,r=readout;
  for(let i=0;i<b.length;i++){value+=b[i]*raw[i];r+=b[i]**2*(typeof variance==='number'?variance:variance[i]);}
  return {value,r,mean,diff};
 }
 function solve(geom,y,correction){
  if(!geom)return null;
  const x=[0,0,0,0];
  for(let i=0;i<geom.gain.length;i++){
   const gain=geom.gain[i],r=y[i]-correction[i];
   for(let j=0;j<4;j++)x[j]+=gain[j]*r;
  }
  return {position_mm:Math.hypot(...x.slice(0,3)),timing_ps:Math.abs(x[3])*.001/mmPerFs};
 }
 // Cycle ambiguity in observed minus computed carrier range. Compare each
 // epoch to the running code-minus-phase alignment, never to the injected N.
 function track(state,code,phase,o,sigma){
  const d=(phase-code)/wavelength;
  const reset=state.n>0&&Math.abs(d-state.avg)>.5;
  if(reset){state.n=0;state.avg=0;}
  state.n++;state.avg+=(d-state.avg)/state.n;
  const integer=Math.round(state.avg),uncertainty=sigma/wavelength/Math.sqrt(state.n);
  const fixed=state.n>=o.lock&&Math.abs(integer-state.avg)+3*uncertainty<=o.gate;
  return {reset,fixed,leveled:phase-state.avg*wavelength,integer:fixed?integer:null,value:fixed?phase-integer*wavelength:code};
 }
 const navNames=['Four · code','All · code','All · carrier','All · leveled'];
 const sciNames=['Transfer only','AFS code','AFS carrier','Transfer + code','Transfer + carrier'];
 const square=x=>x*x;
 function experiment(p,key,frames,reps,makeFilter,readout){
  const o=p.carrier,phaseSigma=wavelength*o.phase/1000,codeVar=p.afs**2,phaseVar=phaseSigma**2;
  const gaussian=P.random((p.seed^key^0x73b1253)>>>0);
  let seed=(key^p.seed^0xcaf4851)>>>0;
  function uniform(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;}
  const nav=navNames.map(name=>({name,pos:0,time:0,count:0}));
  const science=sciNames.map(name=>({name,err:0,count:0,hits:0,nulls:0,sigma:0}));
  const counts={epochs:reps*frames.length,observations:0,locked:0,wrong:0,slips:0,detected:0,resets:0,contrasts:0,fixes:0};
  const logs=[],states=new Map();
  let filters;
  function step(rep,i,first,obs,tracking,transfer,model,truePhase,state,estimate,record){
   if(!i)filters=Array.from({length:4},makeFilter);
   if(first)states.clear();
   const frame=frames[i]?.carrier,links=frame?.links||[],size=links.length;
   const code=[],carrier=[],variance=[],leveled=[],levelVariance=[],correction=[];
   let locked=0,slips=0,resets=0;
   for(const l of links){
    let a=states.get(l.id);
    const slip=uniform()<o.slips/6000,sign=uniform()<.5?-1:1;
    const initial=Math.floor(20000*uniform())-10000,bias=o.bias*(2*uniform()-1);
    const fresh=!a||a.last!==i-1;
    if(fresh){a={n:0,avg:0,N:initial,bias};states.set(l.id,a);}
    else if(slip){a.N+=sign;counts.slips++;slips++;}
    a.last=i;
    const dir=l.id===1?.5:-.5;
    const clean=l.q?l.q*truePhase+l.los*(state[1]+dir*state[2]):0;
    const raw=clean+p.afs*gaussian(),phi=clean+(a.N+a.bias)*wavelength+phaseSigma*gaussian();
    const t=track(a,raw,phi,o,Math.hypot(p.afs,phaseSigma));
    leveled.push(t.leveled);levelVariance.push(phaseVar*(1-1/a.n)+codeVar/a.n);
    code.push(raw);carrier.push(t.value);variance.push(t.fixed?phaseVar:codeVar);
    correction.push(l.q?l.q*(estimate.clock+model[7]+model[8])+l.los*(estimate.mean+dir*estimate.delta):0);
    counts.observations++;
    if(t.fixed){locked++;counts.locked++;if(t.integer!==a.N)counts.wrong++;}
    if(t.reset){resets++;counts.resets++;if(!fresh&&slip)counts.detected++;}
    if(record)logs.push({minute:record.minute,arc:record.arc,sv:l.id,computed_range_m:l.range,code_residual_mm:raw,
      carrier_residual_cycles:phi/wavelength,lock_samples:a.n,ambiguity_cycles:t.integer,slip_injected:!fresh&&slip,reset:t.reset,
      used_mm:t.value,leveled_mm:t.leveled,correction_mm:correction.at(-1),quartet:code.length<=4});
   }
   let fixed=frame?.all;
   if(fixed&&locked&&locked<size){
    const min=Math.max(1e-14,Math.min(codeVar,phaseVar));
    fixed=geometry(links,variance.map(v=>min/Math.max(1e-14,v)))||fixed;
   }
   const observations=[observe(frame?.all,code,codeVar,readout),observe(fixed,carrier,variance,readout)];
   if(observations[0])counts.contrasts++;
   // Running code alignment eliminates constant fractional pass biases.
   // Use only for navigation. Across-epoch correlations preclude treating
   // these ranges as independent rows in the gravity likelihood.
   const low=Math.max(1e-14,Math.min(...levelVariance));
   const levelFit=frame?.all&&(geometry(links,levelVariance.map(v=>low/Math.max(v,1e-14)))||frame.all);
   const fixes=[solve(frame?.four,code,correction),solve(frame?.all,code,correction),solve(fixed,carrier,correction),solve(levelFit,leveled,correction)];
   if(fixes[1])counts.fixes++;
   // Keep the same epochs for the four navigation comparisons.
   if(fixes.every(Boolean))fixes.forEach((v,j)=>{
    nav[j].count++;nav[j].pos+=square(v.position_mm);nav[j].time+=square(v.timing_ps);
   });
   const fits=[estimate];
   for(let j=0;j<4;j++)fits.push(filters[j](first,obs,tracking,transfer,model,observations[j%2],j<2));
   if(record){
    Object.assign(record,{cp_links:size,cp_fixed:locked,cp_slips:slips,cp_resets:resets,cp_pdop:frame?.all?.pdop??null,
     cp_code_fs:observations[0]?.value??null,cp_carrier_fs:observations[1]?.value??null});
    fixes.forEach((v,j)=>{record['cp_'+j+'_mm']=v?.position_mm??null;record['cp_'+j+'_ps']=v?.timing_ps??null;});
    fits.forEach((v,j)=>{record['cp_'+j+'_scale']=v.scale;record['cp_'+j+'_se']=v.se;});
   }
   if(i===frames.length-1)fits.forEach((v,j)=>{
    if(v.se===null)return;
    const r=science[j],d=v.scale-p.filter.scale;r.count++;r.err+=d*d;r.sigma+=v.se;
    if(v.scale>=v.se*p.threshold)r.hits++;
    if(d>=v.se*p.threshold)r.nulls++;
   });
  }
  function finish(){
   const navigation=nav.map(r=>({name:r.name,count:r.count,position_mm:r.count?Math.sqrt(r.pos/r.count):null,timing_ps:r.count?Math.sqrt(r.time/r.count):null}));
   const gravity=science.map(r=>({name:r.name,count:r.count,scale_rmse:r.count?Math.sqrt(r.err/r.count):null,mean_sigma:r.count?r.sigma/r.count:null,hits:r.hits,null_hits:r.nulls}));
   return {navigation,gravity,counts,logs};
  }
  return {step,finish};
 }
 function pool(daily){
  if(!daily.length)return null;
  const studies=daily.map(d=>d.carrier);
  const counts={};
  for(const k of Object.keys(studies[0].counts))counts[k]=studies.reduce((v,s)=>v+s.counts[k],0);
  function summary(key){
   return studies[0][key].map((row,i)=>{
    const a=studies.map(s=>s[key][i]),out={name:row.name};
    for(const k of Object.keys(row)){
     if(k==='name')continue;
     const sum=f=>a.reduce((v,r)=>v+f(r),0);
     if(['hits','null_hits','count'].includes(k))out[k]=sum(r=>r[k]);
     else out[k]=!out.count?null:k==='mean_sigma'?sum(r=>r[k]*r.count)/out.count:Math.sqrt(sum(r=>r[k]**2*r.count)/out.count);
    }
    return out;
   });
  }
  const paired=studies.filter(s=>s.gravity[1].count&&s.gravity[2].count);
  const errors=[1,2].map(j=>paired.map(s=>s.gravity[j].scale_rmse).sort((a,b)=>a-b));
  const paired_median=errors.map(a=>a.length?(a[Math.floor(a.length/2)]+a[Math.floor((a.length-1)/2)])/2:null);
  return {paired_median,improved:paired.filter(s=>s.gravity[2].scale_rmse<s.gravity[1].scale_rmse).length,counts,navigation:summary('navigation'),gravity:summary('gravity'),paired:paired.length,
   paired_rmse:[1,2].map(i=>paired.length?Math.sqrt(paired.reduce((v,s)=>v+s.gravity[i].scale_rmse**2,0)/paired.length):null),frequency,wavelength,method};
 }
 const method='Simulated 60 s AFS observables after geometric range removal. Carrier ambiguity uses code alignment with a three-sigma gate and code fallback. Navigation uses four or all selected links with nominal relativity. Gravity uses the residual clock signature after projecting out position and receiver time. Both differential orbit coefficients enter the innovation covariance. Estimated scale 1 means the predicted signal. Only two test transmitters have clock and orbit errors.';
 return {defaults,ranges,validate,frequency,wavelength,method,prepare,geometry,track,solve,observe,experiment,pool};
})();
if(typeof module==='object')module.exports=Carrier;
