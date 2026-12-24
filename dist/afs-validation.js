'use strict';
const AFSValidation=(()=>{
 const fields={
  fixture:['Radio pair / fixture ID'],standard:['Reference record ID'],
  expected_ns:['Reference delay · ns',null],uncertainty_ns:['Uncertainty bound · ns',null],
  accuracy_ns:['Max. guarded error · ns',10],scatter_ns:['Max. probe σ · ns',3],
  rms_ns:['Max. RMS · ns',10],jitter_ns:['Max. residual σ · ns',5],
  drift_ns_s:['Max. |drift| · ns/s',1],coverage_pct:['Min. tracking · %',99]
 };
 const num=Number.isFinite;
 function profile(input,options){
  if(options.seconds!==12)throw Error('Choose the 12 s signal duration for a stability run.');
  const p={};
  for(const [k,[title]] of Object.entries(fields)){
   const v=input?.[k];
   if(k==='fixture'||k==='standard'){
    if(typeof v!=='string'||!/^[A-Za-z0-9][A-Za-z0-9 ._-]{0,47}$/.test(v))throw Error('Enter '+title+' using letters, numbers, spaces, periods, hyphens or underscores.');
   }else if(!num(v)||Math.abs(v)>100000||(k!=='expected_ns'&&v<=0))throw Error('Check '+title+'. Use a finite value within ±100,000 and positive bounds.');
   p[k]=v;
  }
  if(Math.abs(p.expected_ns)>=252e9/options.rate)throw Error('Reference delay outside the receiver search window.');
  if(p.uncertainty_ns>p.accuracy_ns)throw Error('Reference uncertainty exceeds the allowed calibration error.');
  if(p.coverage_pct<90||p.coverage_pct>100)throw Error('Minimum tracking must be between 90 and 100%.');
  return p;
 }
 function clean(raw,options){
  const pair=v=>Array.isArray(v)&&v.length===2&&v.every(x=>Number.isSafeInteger(x)&&x>=0);
  const stages=['setup','reference','calibration','stability','finished'];
  if(!raw||!pair(raw.checks)||!pair(raw.edges)||!pair(raw.grid_ns)||!num(raw.dwell_s)||raw.dwell_s<0||
    ![0,1,2].includes(raw.bursts)||!stages.includes(raw.stage)||![null,'canceled',...stages].includes(raw.fault)||
    !['PASS','FAIL','INCOMPLETE','DEMO','PENDING'].includes(raw.outcome)||
    (raw.side!=null&&!['TX','RX'].includes(raw.side))||
    ['tx_gain_db','rx_gain_db','margin_db'].some(k=>raw[k]!=null&&!num(raw[k])))throw Error('Malformed validation evidence.');
  const keys=['checks','edges','grid_ns','dwell_s','bursts','stage','fault','outcome','side','tx_gain_db','rx_gain_db','margin_db'];
  return {...Object.fromEntries(keys.filter(k=>Object.hasOwn(raw,k)).map(k=>[k,raw[k]])),profile:profile(raw.profile,options)};
 }
 const mean=xs=>xs.reduce((a,x)=>a+x,0)/xs.length;
 const square=x=>x*x;
 const sd=xs=>{const m=mean(xs);return Math.sqrt(mean(xs.map(x=>square(x-m))));};
 function evaluate(r){
  const a=r.validation,p=a.profile,tests=[];
  const complete=r.phase==='complete',stopped=r.phase==='stopped',demo=r.mode==='demo';
  const end=complete||stopped,canceled=a.fault==='canceled';
  function test(name,value,criterion,ok,unit=''){
   const status=demo?'DEMO':ok==null?'PENDING':ok?'PASS':'FAIL';
   tests.push({name,value:num(value)?value:value??null,unit,criterion,status});
  }
  const verified=r.reference==='external-pps'&&a.dwell_s>=5&&a.fault!=='reference';
  for(const [i,side] of ['TX','RX'].entries()){
   const active=verified||a.fault==='reference'||complete;
   test(side+' external 10 MHz',a.checks[i],'≥ 30 lock reads',active?verified&&a.checks[i]>=30:null,'reads');
   test(side+' 1 PPS',a.edges[i],'≥ 5 consecutive edges',active?verified&&a.edges[i]>=5&&a.edges[i]<a.checks[i]:null,'edges');
  }
  test('Clock observation',a.dwell_s,'≥ 5 s before RF',complete||verified||a.fault==='reference'?verified:null,'s');
  test('PPS time register',Math.max(...a.grid_ns),'≤ 100 ns off grid',verified||complete?Math.max(...a.grid_ns)<=100:null,'ns');
  const probes=r.probes.filter(num).sort((x,y)=>x-y),n=probes.length;
  const median=n?(probes[Math.floor(n/2)]+probes[Math.floor((n-1)/2)])/2:null;
  const scatter=n?sd(probes):null,delta=n?median-p.expected_ns:null,guard=n?Math.abs(delta)+p.uncertainty_ns:null;
  const cal=complete||a.bursts>=1||a.fault==='calibration';
  const valid=n>=14&&r.probes.length===17&&num(r.offset_ns)&&Math.abs(median-r.offset_ns)<1e-5&&
    num(r.scatter_ns)&&Math.abs(scatter-r.scatter_ns)<.00001&&Math.abs(median)<252e9/r.rate&&scatter<.4e9/r.rate;
  test('Calibration peaks',n,'≥ 14 of 17 · consistent summary',cal?valid:null);
  test('Guarded error',guard,'≤ '+p.accuracy_ns+' ns',cal&&n?guard<=p.accuracy_ns:null,'ns');
  test('Probe scatter',scatter,'≤ '+p.scatter_ns+' ns',cal&&n?r.scatter_ns<=p.scatter_ns&&num(r.scatter_ns):null,'ns');
  const usable=r.rows.filter(row=>row[2]!==null),xs=usable.map(row=>row[0]),ys=usable.map(row=>row[2]-row[1]);
  const mx=mean(xs),my=mean(ys),slope=ys.length>1?mean(xs.map((x,i)=>(x-mx)*(ys[i]-my)))/mean(xs.map(x=>square(x-mx))):null;
  const measured=complete||a.fault==='stability';
  const coverage=ys.length/6;
  test('Tracking',coverage,'≥ '+p.coverage_pct+'% of 600',measured?r.rows.length===600&&coverage>=p.coverage_pct&&usable.every(row=>row[3]>=.12):null,'%');
  for(const [name,value,limit,unit] of [['Residual RMS',ys.length?Math.sqrt(mean(ys.map(square))):null,p.rms_ns,'ns'],
    ['Residual σ',ys.length?sd(ys):null,p.jitter_ns,'ns'],['Signed drift',slope,p.drift_ns_s,'ns/s']]){
   test(name,value,(name==='Signed drift'?'± ':'≤ ')+limit+' '+unit,measured&&num(value)?Math.abs(value)<=limit:null,unit);
  }
  test('Timed bursts',a.bursts,'2 acknowledged · valid RX',end&&!canceled?a.bursts===2&&num(r.probe_ns)&&r.start_ns>r.probe_ns:null);
  test('Input margin',a.margin_db,'≥ 10 dB · fixed gains',complete||verified?num(a.margin_db)&&a.margin_db>=10&&num(a.tx_gain_db)&&num(a.rx_gain_db):null,'dB');
  let verdict='INCOMPLETE';
  if(demo)verdict='DEMO';
  else if(complete)verdict=a.stage==='finished'&&a.outcome==='PASS'&&!a.fault&&tests.every(t=>t.status==='PASS')?'PASS':'FAIL';
  else if(stopped&&!canceled)verdict='FAIL';
  return {verdict,offset_ns:median,calibration_error_ns:delta,bias_ns:ys.length?my:null,tests};
 }
 return {profile,fields,clean,evaluate};
})();
if(typeof module==='object')module.exports=AFSValidation;
