'use strict';
const Stability=(()=>{
 const H=typeof module==='object'?require('./afs-holdover'):ClockStudy;
 const fft=(typeof module==='object'?require('./afs-bench'):AFSBench).fft;
 const num=Number.isFinite,round=x=>+x.toPrecision(10);
 const check=(ok,msg='Invalid stability data.')=>{if(!ok)throw Error(msg);};
 const alias=s=>typeof s==='string'&&/^[A-Za-z0-9][A-Za-z0-9 ._-]{0,39}$/.test(s);
 function meta(v){
  check(v&&alias(v.radio)&&alias(v.clock)&&alias(v.standard),'Supply radio, clock and independent standard aliases (up to 40 characters).');
  check(['cw','pps','code'].includes(v.kind)&&['receiver','csv','demo','bench'].includes(v.source)&&
     num(v.hz)&&v.hz>=1&&v.hz<=1e11&&typeof v.utc==='string'&&num(Date.parse(v.utc))&&
     (v.gain_db==null||num(v.gain_db)),'Invalid method, frequency or date.');
  const clock_type=v.clock_type??'other';
  check(Object.hasOwn(H.types,clock_type),'Unknown clock type.');
  return {radio:v.radio,clock:v.clock,standard:v.standard,hz:v.hz,source:v.source,kind:v.kind,utc:new Date(v.utc).toISOString(),gain_db:v.gain_db??null,clock_type};
 }
 function scales(n){
  const values=[];
  for(let b=1;b<=n/4;b*=10)for(const d of [1,2,5])if(b*d<=n/4)values.push(b*d);
  return values;
 }
 // x is time error in ns. Keep deterministic drift in overlapping Allan deviation.
 function allan(x,dt){
  return scales(x.length).map(m=>{
   const count=x.length-2*m;
   let sum=0;
   for(let i=0;i<count;i++)sum+=((x[i+2*m]-x[i+m])-(x[i+m]-x[i]))**2;
   return [round(dt*m),round(Math.sqrt(sum/(2*count))*1e-9/(dt*m)),count];
  });
 }
 function regression(x,start,n){
  let mean=0,b=0,c=0,bb=0,cc=0;
  const center=(n-1)/2,s=(n+1)/(12*(n-1));
  for(let i=0;i<n;i++){
   const u=(i-center)/(n-1),v=u*u-s,y=x[start+i]-x[start];
   mean+=y;b+=u*y;bb+=u*u;c+=v*y;cc+=v*v;
  }
  return {mid:mean/n+x[start],slope:b/bb,curve:c/cc};
 }
 // Welch PSD of residual phase, periodic Hann, remove offset and linear slope per segment.
 // For positive interior bins L(f)=S_phi(f)/2. The two one-sided factors cancel.
 function spectrum(x,dt,hz){
  const size=2**Math.min(10,Math.floor(Math.log2(x.length/2)));
  const a=new Float64Array(size),b=new Float64Array(size),power=new Float64Array(size/2-2);
  const w=Float64Array.from(a,(_,i)=>.5-.5*Math.cos(2*Math.PI*i/size));
  const scale=dt*(2*Math.PI*hz*1e-9)**2/(size*.375);
  let windows=0;
  for(let j=0;j+size<=x.length;j+=size/2){
   const {mid,slope}=regression(x,j,size);
   for(let i=0;i<size;i++)a[i]=(x[j+i]-mid-slope*(i/(size-1)-.5))*w[i];
   b.fill(0);fft(a,b);
   for(let k=2;k<size/2;k++)power[k-2]+=a[k]**2+b[k]**2;
   windows++;
  }
  return {size,windows,levels:Array.from(power,y=>y>0?+((10*Math.log10(y*scale/windows)).toFixed(5)):null)};
 }
 function analyze(info,x,dt){
  const v=meta(info),n=x.length,duration=dt*(n-1);
  check(n>=128&&n<=1500000&&dt>=1e-7&&dt<=86400&&x.every(z=>num(z)&&Math.abs(z)<1e14),'Use 128 to 1,500,000 finite, regularly spaced observations.');
  const {mid,slope,curve}=regression(x,0,n);
  let ss=0,lo=Infinity,hi=-Infinity;
  const trend=[],bins=Math.min(160,n);
  for(let j=0;j<bins;j++){
   let total=0;
   const first=Math.floor(j*n/bins),end=Math.floor((j+1)*n/bins);
   for(let i=first;i<end;i++){
    const y=x[i]-mid-slope*(i/(n-1)-.5);
    total+=x[i]-x[0];ss+=y*y;lo=Math.min(lo,x[i]);hi=Math.max(hi,x[i]);
   }
   trend.push(round(total/(end-first)));
  }
  const timing=v.kind==='code'?null:H.summarize(x,dt,info);
  return {...v,n,dt,trend,timing,...info.trial?{trial:info.trial}:{},slope:round(slope/duration),aging:round(2*curve*86400/duration**2),
   scatter:round(Math.sqrt(ss/n)),span:round(hi-lo),adev:allan(x,dt),noise:v.kind==='code'?null:spectrum(x,dt,v.hz)};
 }
 function csv(raw,labels){
  let s=raw.trim(),info=null;
  if(s.startsWith('#')){
   const at=s.indexOf('\n');
   info=JSON.parse(s.slice(1,at));
   check(info?.format==='sdr-stability-1'&&s.endsWith('\n# complete'),'Recorder file is incomplete or unknown.');
   s=s.slice(at+1,s.lastIndexOf('\n# complete')).trim();
  }
  const sep=s.indexOf('\n'),full=s.slice(0,sep).trim(),marked=full.endsWith(',state'),header=full.replace(/,state$/,'');
  const kind=header==='elapsed_s,phase_rad'?'cw':header==='elapsed_s,time_error_ns'?'pps':null;
  check(kind&&sep>0,'CSV header must be elapsed_s,time_error_ns or elapsed_s,phase_rad.');
  info=info||{...labels,kind,source:'csv',utc:new Date().toISOString()};
  check(info.kind===kind&&(!info.format||['receiver','demo'].includes(info.source)),'Measurement type mismatch.');
  const v=meta(info);
  check(!info.markers||marked,'Expected clock state markers.');
  const events={origin:v.source==='demo'?'demo':v.source==='receiver'?'operator':'instrument'};
  let state='locked';
  let n=1;
  for(let i=sep+1;i<s.length;i++)if(s[i]==='\n')n++;
  check(n>=128&&n<=1500000&&(!info.format||info.expected===n),'Check record count or capture completion (128–1,500,000 samples).');
  const x=new Float64Array(n);
  let first,dt,origin,at=sep+1;
  for(let i=0;i<n;i++){
   let end=s.indexOf('\n',at);if(end<0)end=s.length;
   const row=s.slice(at,end).trim().split(',');at=end+1;
   const t=Number(row[0]),y=Number(row[1]);
   check(row.length===(marked?3:2)&&row.every(c=>c.trim())&&num(t)&&num(y),'Invalid observation '+(i+1)+'. Use decimal values with no gaps.');
   if(marked){
    const next=row[2].trim().toLowerCase();
    if(next!==state){
     if(next==='holdover'&&state==='locked'&&events.start==null)events.start=i;
     else if(next==='recovery'&&state==='holdover')events.end=i;
     else if(next==='locked'&&state==='recovery')events.relock=i;
     else throw Error('Expected one sequence of locked, holdover, recovery and locked. Check row '+(i+1)+'.');
     state=next;
    }
   }
   if(!i){first=t;origin=y;}
   if(i===1)dt=round(t-first);
   if(i)check(dt>0&&Math.abs(t-first-dt*i)<dt*1e-4,'Timing gap or irregular sampling at observation '+(i+1)+'. Analyze a contiguous interval.');
   x[i]=(y-origin)*(kind==='cw'?1e9/(2*Math.PI*v.hz):1);
  }
  return analyze({...v,events},x,dt);
 }
 function example(){
  return [['SDR A','OCXO',.75],['SDR B','OCXO',1.22],['SDR A','Disciplined',.32]].map(([radio,clock,a],j)=>{
   let seed=1477+j,w=0;
   const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)-.5;
   const x=Float64Array.from({length:86401},(_,t)=>{
    w+=rand()*.3*a;
    return w+rand()*a*3+.0008*a*t+1e-8*a*t*t;
   });
   return analyze({radio,clock,standard:'Simulated PPS',kind:'pps',source:'demo',hz:1e7,utc:new Date().toISOString()},x,1);
  });
 }

 function validate(v){
  meta(v);
  H.validateRun(v);
  check(Number.isInteger(v.n)&&v.n>=128&&v.n<=1500000&&num(v.dt)&&v.dt>=1e-7&&v.dt<=86400);
  const size=2**Math.min(10,Math.floor(Math.log2(v.n/2))),ms=scales(v.n);
  check([v.slope,v.aging,v.span,v.scatter].every(num)&&v.span>=0&&v.scatter>=0&&
   Array.isArray(v.trend)&&v.trend.length===Math.min(160,v.n)&&v.trend.every(num)&&
   Array.isArray(v.adev)&&v.adev.length===ms.length&&v.adev.every((p,i)=>Array.isArray(p)&&p.length===3&&p[0]===round(v.dt*ms[i])&&num(p[1])&&p[1]>=0&&p[2]===v.n-2*ms[i]));
  const f=v.noise;
  check(v.kind==='code'?f===null:f?.size===size&&f.windows===Math.floor(2*v.n/size)-1&&Array.isArray(f.levels)&&f.levels.length===size/2-2&&f.levels.every(z=>z===null||num(z)));
 }
 const limits={duration:3600,adev:1e-9,slope:1,aging:1,noise:null};
 function settings(q){
  check(q&&Object.keys(limits).every(k=>k==='noise'?q[k]===null||num(q[k])&&Math.abs(q[k])<=500:num(q[k])&&q[k]>0&&q[k]<=1e12),'Enter positive acceptance limits. Phase noise is optional.');
 }
 function study(v){
  check(v?.format==='sdr-stability-study-1'&&Array.isArray(v.runs)&&v.runs.length>0&&v.runs.length<=6&&JSON.stringify(v).length<97000,'Invalid or oversized stability study.');
  v.runs.forEach(validate);settings(v.limits);
  if(v.impact)H.validate(v.impact);
  check(num(v.tau)&&v.tau>0&&num(v.offset)&&v.offset>0&&v.runs[0].adev.some(p=>p[0]===v.tau));
  const b=v.runs[0],bin=v.offset*b.dt*b.noise?.size;
  check(!b.noise||bin>=2-1e-6&&bin<b.noise.size/2-.5&&Math.abs(bin-Math.round(bin))<1e-6,'Offset is outside the baseline spectrum.');
  return v;
 }
 function compare(v){
  const {runs,tau,offset,limits:q}=study(v),base=runs[0];
  return runs.map(r=>{
   const duration=round(r.dt*(r.n-1)),ade=r.adev.find(p=>p[0]===tau),adev=ade?.[1]??null;
   const bin=r.noise?offset*r.noise.size*r.dt:0,k=Math.round(bin);
   const noise=r.noise&&Math.abs(bin-k)<1e-6?r.noise.levels[k-2]??null:null;
   const mismatches=['source','kind','hz','dt','n','standard','gain_db'].filter(k=>r[k]!==base[k]);
   if((r.timing?.start||0)!==(base.timing?.start||0)||(r.timing?.end??r.n)!==(base.timing?.end??base.n))mismatches.push('outage window');
   const sameClock=r.clock===base.clock&&(r.clock_type??'other')===(base.clock_type??'other');
   const change=r===base?'Baseline':mismatches.length?'Unmatched':r.radio===base.radio?sameClock?'Repeat':'Clock only':sameClock?'SDR only':'Both changed';
   const fails=[];
   if(duration<q.duration)fails.push('duration');
   if(adev>q.adev)fails.push('Allan deviation');
   if(Math.abs(r.slope)>q.slope)fails.push('time slope');
   if(Math.abs(r.aging)>q.aging)fails.push('frequency drift');
   if(q.noise!=null&&noise!=null&&noise>q.noise)fails.push('phase noise');
   const missing=!adev||!r.span||(q.noise!=null&&noise===null);
   const status=r.source==='demo'?'DEMO':r.kind==='code'?'SHORT RUN':missing?'INCOMPLETE':fails.length?'FAIL':'PASS';
   return {duration,adev,terms:ade?.[2]??0,noise,change,mismatches,fails,status};
  });
 }
 return {analyze,allan,spectrum,csv,example,validate,study,compare,limits,settings};
})();
if(typeof module==='object')module.exports=Stability;
