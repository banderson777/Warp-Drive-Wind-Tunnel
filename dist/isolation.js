'use strict';
const Isolation=(()=>{
 const node=typeof module==='object',C=node?require('./carrier'):Carrier,P=node?require('./precision'):Precision;
 const defaults={pdop:12};
 const labels=['Integer only','Bias corrected','Corrected + geometry'];
 const sq=x=>x*x;
 function validate(p){
  const o=p.isolation;
  if(!o||Object.keys(o).length!==1||!Number.isFinite(o.pdop)||o.pdop<1||o.pdop>100||!(p.afs>0))
   throw Error('Use positive code noise and a PDOP limit between 1 and 100.');
 }
 const info=g=>g?.contrast?1/g.contrast.b.reduce((s,x)=>s+x*x,0):0;
 // Backward subset selection using the rank-one loss of residual clock
 // information and increase in position covariance on deleting each row.
 function plan(frame,cap,maxPDOP){
  const sky=frame?.links||[],regular=sky.slice(0,cap);
  const nominal=sky.length<=cap?frame?.all:C.geometry(regular);
  const ref=nominal?.pdop<=maxPDOP?{links:regular,g:nominal}:null;
  let links=sky.slice(),g=frame?.all;
  while(g&&links.length>cap&&g.pdop<=maxPDOP){
   const I=info(g);let best=-1,loss=Infinity,dop=Infinity;
   for(let i=0;i<links.length;i++){
    const a=g.gain[i],h=links[i].h;
    const free=1-a[0]*h[0]-a[1]*h[1]-a[2]*h[2]-a[3]*h[3];
    if(free<1e-10)continue;
    const p=g.pdop*g.pdop+(sq(a[0])+sq(a[1])+sq(a[2]))/free;
    if(p>maxPDOP**2)continue;
    const cost=I?sq(I*g.contrast.b[i])/free:0;
    if(cost<loss-1e-22||Math.abs(cost-loss)<=1e-22&&p<dop){best=i;loss=cost;dop=p;}
   }
   if(best<0)break;
   links.splice(best,1);g=C.geometry(links);
  }
  const legal=g&&links.length<=cap&&g.pdop<=maxPDOP;
  const optimized=legal&&(!ref||info(g)>info(ref.g)*(1+1e-9))?{links,g}:ref;
  return {sky,ref,optimized};
 }
 // Two independent observables from the same phase and code sample.
 // D = phase - code estimates the offset. Z = code + gamma D retains
 // the range. Their white noises have zero covariance by construction.
 function align(a,code,phi,codeVar,phaseVar,o){
  const sum=codeVar+phaseVar,gamma=codeVar/sum,d=phi-code;
  const t=C.track(a,code,phi,o,Math.sqrt(sum));
  const reset=a.n===1;
  if(reset)a.origin=d;
  const residual=gamma*(d-a.origin),offset=a.avg-Math.round(a.avg);
  return {reset,offset,n:a.n,sd:Math.sqrt(sum/a.n)/C.wavelength,raw:t.value,fixed:t.fixed,
   corrected:code+gamma*(d-a.avg*C.wavelength),centered:code+residual,
   constraint:{slot:10+a.slot,reset,value:residual,r:gamma*gamma*sum}};
 }
 function stream(cap){
  const states=new Map();
  return (group,samples,p,first)=>{
   if(first||!group)states.clear();
   if(!group)return [];
   const ids=new Set(group.links.map(l=>l.id));
   for(const id of states.keys())if(!ids.has(id))states.delete(id);
   const used=new Set(Array.from(states.values(),s=>s.slot));
   return group.links.map(l=>{
    let s=states.get(l.id);
    if(!s){
     let slot=0;while(used.has(slot))slot++;
     if(slot>=cap)throw Error('Receiver channel limit exceeded.');
     s={slot,n:0,avg:0};states.set(l.id,s);used.add(slot);
    }
    const {code,phase}=samples[l.id];
    return align(s,code,phase,p.afs**2,(p.carrier.phase*C.wavelength/1000)**2,p.carrier);
   });
  };
 }
 function measurement(group,a,p,correct){
  if(!group)return null;
  const v=p.afs**2,w=(p.carrier.phase*C.wavelength/1000)**2;
  if(!correct){
   const vars=a.map(s=>s.fixed?w:v),min=Math.min(...vars);
   const g=a.some(s=>s.fixed)&&a.some(s=>!s.fixed)?C.geometry(group.links,vars.map(x=>min/x)):group.g;
   return C.observe(g,a.map(s=>s.raw),vars,0);
  }
  const z=C.observe(group.g,a.map(s=>s.centered),v*w/(v+w),0);
  const result={align:a.map(s=>s.constraint)};
  if(z)Object.assign(result,z,{terms:a.map((s,i)=>[s.constraint.slot,group.g.contrast.b[i]])});
  return result;
 }
 function summarize(t){
  const n=t.length,valid=t.filter(x=>x.scale!=null);
  let den=0,num=0,nul=0,error=0,formal=0,hits=0,falseHits=0,predicted=0;
  for(const r of valid){
   const w=1/sq(r.sigma);
   den+=w;num+=r.scale*w;nul+=r.null_scale*w;
   error+=sq(r.null_scale);formal+=r.sigma;
   hits+=+(r.scale>=5*r.sigma);falseHits+=+(r.null_scale>=5*r.sigma);predicted+=+(r.sigma<=.2);
  }
  return {tested:n,estimable:valid.length,hits,null_hits:falseHits,expected_5sigma:predicted,
   scale_rmse:den?Math.sqrt(error/valid.length):null,mean_sigma:den?formal/valid.length:null,
   scale:den?num/den:null,sigma:den?1/Math.sqrt(den):null,z:den?num/Math.sqrt(den):null,
   null_z:den?nul/Math.sqrt(den):null,expected_z:den?Math.sqrt(den):null};
 }
 function experiment(p,key,frames,reps,makeFilter,series){
  const cap=p.carrier.channels,max=p.isolation.pdop,plans=frames.map(f=>plan(f?.carrier,cap,max));
  const draw=P.random((key^p.seed^0x1547ad3)>>>0);
  let seed=(p.seed^key^0xc07af3)>>>0;
  function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return (seed+.5)/4294967296;}
  const design=p.requirements?[]:null;
  const trials=labels.map(()=>[]),logs=[],truth=new Map();
  const totals=labels.map(()=>({epochs:0,usable:0,signal:0,links:0,resets:0,sum:0}));
  let filters,tracks;
  function step(rep,i,first,model,phase,state,record){
   if(!i){
    filters=[makeFilter(0),makeFilter(cap),makeFilter(cap)];
    tracks=[stream(cap),stream(cap)];
   }
   if(first)truth.clear();
   const {sky,ref,optimized}=plans[i],samples=[];
   // Only the generator and diagnostics see simulated truth. Both
   // selection policies see identical samples for every shared satellite.
   for(const l of sky){
    const slip=random()<p.carrier.slips/6000,sign=random()<.5?1:-1;
    const bias=p.carrier.bias*(2*random()-1),N=Math.floor(20000*random())-10000;
    let a=truth.get(l.id);
    if(!a||a.i!==i-1){a={bias,N};truth.set(l.id,a);}
    else if(slip)a.N+=sign;
    a.i=i;
    const y=l.q?l.q*phase+l.los*(state[1]+(l.id===1?.5:-.5)*state[2]):0;
    samples[l.id]={code:y+p.afs*draw(),phase:y+(a.N+a.bias)*C.wavelength+draw()*C.wavelength*p.carrier.phase/1000};
   }
   const nominal=tracks[0](ref,samples,p,first),chosen=tracks[1](optimized,samples,p,first);
   for(let j=0;j<3;j++){
    const group=j===2?optimized:ref,aligned=j===2?chosen:nominal,total=totals[j];
    const range=measurement(group,aligned,p,j>0);
    if(design&&!rep&&j===2)design.push({first,model,range,minute:series[i][0],tdb:series[i][6]});
    // No transfer, auxiliary orbit observations or fitted navigation residuals.
    const fit=filters[j](first,null,false,0,model,range,true);
    total.epochs++;if(group)total.usable++;
    if(range?.value!=null)total.signal++;
    for(let m=0;m<aligned.length;m++){
     const link=group.links[m],a=aligned[m],trueBias=truth.get(link.id).bias;
     total.links++;total.resets+=+a.reset;
     const diff=(j?a.offset:0)-trueBias;total.sum+=sq(diff-Math.round(diff));
     if(record&&j>0)logs.push({minute:record.minute,policy:labels[j],sv:link.id,lock:a.n,estimate_cycles:a.offset,
      sigma_cycles:a.sd,simulated_cycles:trueBias,corrected_mm:a.corrected,code_mm:samples[link.id].code,phase_mm:samples[link.id].phase});
    }
    if(record){
     const k='iso_'+j+'_';
     record[k+'pdop']=group?.g.pdop??null;record[k+'information']=info(group?.g);
     record[k+'sv']=group?group.links.map(l=>l.id).join(' '):'';
     record[k+'scale']=fit.scale;record[k+'sigma']=fit.se;
    }
    if(i===frames.length-1)trials[j].push({scale:fit.scale,sigma:fit.se,null_scale:fit.scale==null?null:fit.scale-p.filter.scale});
   }
  }
  function finish(){
   const rows=labels.map((name,j)=>({name,...totals[j],...summarize(trials[j])}));
   const result={rows,trials,logs};
   if(design)result.requirements=(node?require('./requirements'):Requirements).analyze(p,design,logs.length>0);
   return result;
  }
  return {step,finish};
 }
 function pool(daily,p){
  if(!daily.length)return null;
  const rows=labels.map((name,j)=>{
   const all=daily.map(d=>d.isolation.rows[j]),fits=daily.map(d=>d.isolation.trials[j][0]);
   const r={name,...summarize(fits)};
   for(const k of ['epochs','usable','signal','links','resets','sum'])r[k]=all.reduce((s,v)=>s+v[k],0);
   return r;
  });
  const paired=daily.filter(d=>d.isolation.trials.every(t=>t[0].sigma!=null));
  return {rows,matched:labels.map((name,j)=>({name,...summarize(paired.map(d=>d.isolation.trials[j][0]))})),
   threshold:5,injection:p.filter.scale,method};
 }
 const method='AFS-only simulation. No precision transfer or auxiliary orbit telemetry. Unknown per-lock offsets estimated from code and carrier. Joint covariance with orbit, clock and offset states. Geometry selects channels before observing data. One independent simulation per day, pooled by inverse variance. One-sided 5 sigma and paired null checks.';
 return {defaults,labels,validate,align,plan,info,experiment,pool,summarize,method};
})();
if(typeof module==='object')module.exports=Isolation;
