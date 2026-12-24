'use strict';
const Optical=(()=>{
 const node=typeof module==='object',P=node?require('./precision'):Precision,E=node?require('./error-study'):ErrorStudy;
 const comb=()=>node?require('./comb'):Comb;
 const joint=()=>node?require('./joint-filter'):JointFilter;
 const geometryId='95895265c973e5c9e6b8bb4cc99583746a4241c8a083693dfb6d731b4dacd282';
 const defaults={model:'comb',minutes:360,phase:'both',power:90,adev:6e-17,floor:2e-18,orbit:500,speed:300,
  white:10,bias:20,memory:30,async_us:1,systematic:10,cycle:112,step:15,outage:5,period:90,guard:5,
  mw:4,diameter:50,divergence:30,loss:35,jitter:6,threshold:.27,doppler:5,trials:32,seed:4815};
 const fields={
  minutes:['Maximum duration · min',15,1440,1],trials:['Trial pairs',1,128,1],seed:['Random seed',1,2147483647,1],
  adev:['Clock σy at 1 s',1e-19,1e-11],floor:['Clock floor at 1 h',0,1e-13],orbit:['Radial error · mm',0,10000],speed:['Speed error · µm/s',0,1e6],
  white:['Custom white σ · fs',.01,1e6],bias:['Correlated delay σ · fs',0,1e5],memory:['Delay memory · min',1,1440],
  systematic:['Cyclic delay bound · fs',0,1e5],cycle:['Delay period · min',5,1440],
  async_us:['Sample mismatch σ · µs',0,1e4],step:['Relock offset σ · fs',0,1e5],outage:['Blackout · min',0,1440,1],period:['Repeat every · min',1,1440,1],guard:['Limb clearance · km',0,100],
  mw:['Transmit power · mW',.001,1e3],diameter:['Receive aperture · mm',1,500],divergence:['Beam radius · µrad',2,1000],
  loss:['Other losses · dB',0,120],jitter:['Pointing σ per axis · µrad',0,1000],threshold:['Minimum power · pW',.0001,1e6],doppler:['Doppler capture · MHz',.01,1e4]
 };
 const models={comb:'300 km comb',quantum:'Low-noise comb',pulse:'Space laser · 2 ps',pulse5:'Space laser · 5 ps',custom:'Custom receiver'};
 const powers={50:0,80:.841621234,90:1.281551566,95:1.644853627,99:2.326347874};
 const method='Optical-only unit gravity scale. No AFS, laser orbit updates or auxiliary Doppler. Fit velocity, offset, drift, quadratic drift, periodic nuisance terms and range-rate coupling. GRAIL geometry and clock sampling with synthetic optical observations. Per-stretch forecasting under assumed Gaussian errors.';
 function validate(o){
  if(!o||Object.keys(o).some(k=>!Object.hasOwn(defaults,k)&&!['environment','mitigation','optimization','redshift','tracking','reconstruction','multiday'].includes(k))||!['both','primary','extended'].includes(o.phase)||
   typeof o.model!=='string'||!Object.hasOwn(models,o.model)||!Number.isInteger(o.power)||!Object.hasOwn(powers,o.power)||o.outage>o.period||
   Object.entries(fields).some(([k,[,lo,hi,integer]])=>!Number.isFinite(o[k])||o[k]<lo||o[k]>hi||integer&&!Number.isInteger(o[k])))
   throw Error('Check optical link settings. Blackout cannot exceed its repeat interval.');
  if(Object.hasOwn(o,'environment'))comb().validate(o.environment,o.model);
  if(Object.hasOwn(o,'mitigation'))(node?require('./stabilization'):Stabilization).validate(o);
  if(Object.hasOwn(o,'optimization'))(node?require('./mission-optimizer'):MissionOptimizer).validate(o);
  if(Object.hasOwn(o,'redshift'))(node?require('./redshift'):Redshift).validate(o);
  if(Object.hasOwn(o,'multiday'))(node?require('./multiday'):MultiDay).validate(o);
  if(Object.hasOwn(o,'reconstruction'))(node?require('./orbit-study'):OrbitStudy).validate(o);
  if(Object.hasOwn(o,'tracking'))(node?require('./tracking'):Tracking).validate(o);
  return o;
 }
 async function unpack(index,meta,record){
  if(record.survey!==meta.id||record.sha!==geometryId||record.count!==index.days.reduce((n,d)=>n+d.rows.length,0))throw Error('Optical geometry does not match the survey.');
  const bytes=Uint8Array.from(atob(record.data),x=>x.charCodeAt(0));
  const id=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
  if(id!==geometryId)throw Error('Optical geometry verification failed.');
  let i=0;
  const columns=[10,1000,1,2].map(scale=>{
   let last=0,step=0;
   return Float64Array.from({length:record.count},()=>{
    let n=0,b,base=1;
    do{b=bytes[i++];n+=(b&127)*base;base*=128;}while(b>=128);
    step+=n%2?-(n+1)/2:n/2;last+=step;return last/scale;
   });
  });
  if(i!==bytes.length)throw Error('Unexpected optical geometry length.');
  return columns;
 }
 function windows(index,o){
  validate(o);
  let offset=0;
  const arcs=[];
  for(const day of index.days){
   const s=day.rows,phase=day.day<'2012-06'?'primary':'extended';
   if(o.phase==='both'||o.phase===phase)for(let i=0,j;i<s.length;i=j){
    j=i+1;
    while(j<s.length&&s[j][1]===s[i][1]&&s[j][6]-s[j-1][6]===60&&j-i<=o.minutes)j++;
    if(j-i>=10)arcs.push({day:day.day,from:i,offset:offset+i,start:s[i][0],end:s[j-1][0],minutes:j-i-1,key:day.day+'/'+s[i][6]});
   }
   offset+=s.length;
  }
  return arcs;
 }
 const c=299792458,h=60*1.6e12/c**2,v=-60*1650e9/c**2;
 function channel(o,g,i,epoch,draw){
  const km=g[0][i],rate=g[1][i],cross=g[2][i],limb=g[3][i];
  // Symmetric far-field Gaussian links. Small receive aperture approximation.
  const aim=Math.hypot(draw(),draw())*o.jitter;
  const radius=km*o.divergence*.001;
  const captured=-Math.expm1(-2*(o.diameter*.0005/radius)**2);
  const pw=o.mw*1e9*captured*10**(-o.loss/10)*Math.exp(-2*(aim/o.divergence)**2);
  const shift=rate/1.55;
  const reason=limb<o.guard?'limb':Math.floor(epoch/60)%o.period<o.outage?'blackout':
   Math.abs(shift)>o.doppler?'capture':pw<o.threshold?'power':'locked';
  return {range_km:km,range_rate_m_s:rate,transverse_m_s:cross,clearance_km:limb,point_ahead_urad:cross*1e6/c,
    doppler_MHz:-shift,pointing_urad:aim,received_pW:pw,reason};
 }
 // Instrument projections are scenarios. TDEV and single-epoch measurement
 // variance are distinct. Treat the reported white coefficient as a proxy.
 function instrument(model,pw,o){
  if(model==='pulse'||model==='pulse5')return (model==='pulse'?2000:5000)/Math.sqrt(60);
  if(model==='custom')return o.white;
  const quantum=.246/Math.sqrt(60*pw);
  return model==='comb'?Math.hypot(.32,Math.max(1.6/Math.sqrt(60),quantum)):Math.hypot(.035,quantum);
 }
 function build(day,arc,geo,o,history,mode='combined'){
  const rows=day.rows.slice(arc.from,arc.from+arc.minutes+1),base=rows[0];
  const e={...E.defaults,orbit:o.orbit,speed:o.speed,floor:o.floor},q=E.model(e),sig=E.signals(rows,e,q);
  const n=P.noise({...P.defaults,adev:o.adev});
  const variance=[0,e.orbit**2*(1+e.rho)/2,2*e.orbit**2*(1-e.rho),2*e.speed**2*(1-e.rho),...Array(6).fill(q.qFloor)];
  const decay=[1,q.decay[0],q.decay[0],q.decay[0],...q.decay.slice(1)];
  const seed=(o.seed^base[6]^0xd573fe)>>>0,draw=P.random(seed);
  let prev=false,count=0,locks=0;
  const data=rows.map((r,i)=>{
   const link=channel(o,geo,arc.offset+i,r[6],draw);
   if(o.environment){
    comb().apply(link,arc.offset+i,r[6],o.environment,history,mode);
    if(link.reason==='locked'&&link.received_pW<o.threshold)link.reason='dose';
   }
   const locked=link.reason==='locked',relock=locked&&!prev;
   prev=locked;if(locked)count++;if(relock)locks++;
   const a=sig[i],t=i/60;
   const m=[link.range_rate_m_s,1,t,t*t,a.t1,a.t2,a.l1,a.l2,(r[4]-base[4])*1e6,(r[3]-base[3])*1e6];
   return {minute:r[0],m,locked,relock,link};
  });
  return {variance,decay,n,data,seed,count,locks};
 }
 function fit(b,o,model=o.model,trace=null,draw=null,injection=1,disturbance=null){
  const {variance,decay,n,data}=b;
  const exchange={motion:true,variance:o.bias**2,decay:Math.exp(-1/o.memory)};
  if(o.separation){
   const sigma=o.separation.sigma;
   exchange.separation={sigma,value:draw&&sigma?1+sigma*draw():0};
  }
  const step=joint().filter(0,variance,decay,n,joint().defaults,1,exchange);
  const x=new Float64Array(12);
  let result,z=0,first5=null,firstTarget=null,seen=0;
  for(let i=0;i<data.length;i++){
   const {m,link,locked,relock,minute}=data[i];
   if(draw){
    for(let j=1;j<10;j++){
     const d=i?decay[j]:0;
     x[j]=d*x[j]+Math.sqrt(variance[j]*(1-d*d))*draw();
    }
    if(i){
     x[0]+=h*x[2]+v*x[3]+Math.sqrt(n.q)*draw();
     for(let j=4;j<10;j++)x[0]+=x[j];
    }
    const d=i?exchange.decay:0;
    x[11]=d*x[11]+Math.sqrt(exchange.variance*(1-d*d))*draw();
    if(relock)x[10]=o.step*draw();
   }
   let time=null,white=null;
   if(locked){
    seen++;
    white=Math.hypot(instrument(model,link.received_pW,o),o.async_us*1e9*link.range_rate_m_s/(2*c));
    if(link.jitter_fs)white=Math.hypot(white,link.jitter_fs);
    if(link.control_fs)white=Math.hypot(white,link.control_fs);
    const phase=draw?x[0]+x[10]+x[11]+white*draw()+injection*m[9]+m[8]+10*m[0]+150-5*m[2]+3*m[3]+.5*m[4]-.7*m[5]+.2*m[6]+.4*m[7]:disturbance?disturbance(i):0;
    time={mean:0,diff:0,r:white**2,terms:[[10,1],[11,1]],model:m,value:phase};
   }
   result=step(!i,null,false,0,m,null,true,{tracking:[],time,relock:relock?{slot:10,r:o.step**2}:null});
   z=seen>=10&&result.se?1/result.se:0;
   if(z>=5&&first5==null)first5=i;
   if(z>=5+powers[o.power]&&firstTarget==null)firstTarget=i;
   if(trace)trace.push({elapsed_min:i,utc_minute:minute,expected_z:z,white_fs:white,relock,...link,...(o.separation?{
    gravity_fs:m[9],velocity_fs:m[8],free_z:seen>=10?result.free_z:0,fixed_z:seen>=10?result.fixed_z:0,
    correlation:seen>=10?result.correlation:null}:{})});
  }
  if(!Number.isFinite(z))throw Error('Cannot resolve these uncertainties.');
  return {z,se:z?result.se:null,scale:z?result.scale:null,first5,firstTarget,...(o.separation?{
   free_z:seen>=10?result.free_z:0,fixed_z:seen>=10?result.fixed_z:0,correlation:seen>=10?result.correlation:null,
   qr:seen>=10?result:null,sensitivity:seen>=10?result.sensitivity:0}:{})};
 }
 // Project two 1 fs basis waveforms through the same linear fit. Their
 // Euclidean norm gives the maximum scale leakage over unknown phase.
 function stress(b,o,z){
  if(!z)return {bias_z:0,protected_z:0};
  const rate=2*Math.PI/o.cycle;
  const leak=wave=>fit(b,o,o.model,null,null,0,i=>wave(i*rate)).scale;
  const bias_z=o.systematic*z*Math.hypot(leak(Math.sin),leak(Math.cos));
  return {bias_z,protected_z:Math.max(0,z-2*bias_z)};
 }
 function scan(index,geo,o,notify=()=>{}){
  const days=new Map(index.days.map(d=>[d.day,d])),arcs=windows(index,o),target=5+powers[o.power];
  const prefixes=arcs.reduce((s,a)=>s+a.minutes-8,0);
  const family=(node?require('./fusion'):Fusion).familyThreshold(prefixes*Object.keys(models).length);
  const reasons={locked:0,blackout:0,power:0,limb:0,capture:0};
  const rows=arcs.map((arc,i)=>{
   if(i%50===0)notify('Testing optical transfer · '+(i+1)+' / '+arcs.length);
   const b=build(days.get(arc.day),arc,geo,o);
   for(const r of b.data)reasons[r.link.reason]++;
   const row={...arc,samples:b.count,locks:b.locks};
   for(const model of Object.keys(models)){
    const v=b.count>=10?fit(b,o,model):{z:0,first5:null,firstTarget:null};
    row[model+'_z']=v.z;
    if(model===o.model)Object.assign(row,stress(b,o,v.z),{expected_z:v.z,first5:v.first5,firstTarget:v.firstTarget});
   }
   return row;
  }).sort((a,b)=>b.expected_z-a.expected_z);
  const comparison=Object.entries(models).map(([model,name])=>{
   const k=model+'_z',count=level=>rows.filter(a=>a[k]>=level).length;
   return {model,name,peak:rows.reduce((z,r)=>Math.max(z,r[k]),0),meets5:count(5),power_hits:count(target),family_hits:count(family)};
  });
  return {rows,comparison,protected5:rows.filter(r=>r.protected_z>=5).length,protectedFamily:rows.filter(r=>r.protected_z>=family).length,target,prefixes,family,reasons,method,geometry:geometryId};
 }
 function inspect(day,a,geo,o,history){
  const b=build(day,a,geo,o,history),trace=[],full=fit(b,o,o.model,trace);
  const controls=o.mitigation?[]:o.environment?Object.entries(comb().cases).map(([k,name])=>({name,z:a[k+'_z'],samples:a[k+'_samples'],protected_z:a[k+'_protected']})):Object.entries(models).map(([model,name])=>({name,z:fit(b,o,model).z,samples:b.count}));
  if(!o.environment)for(const [name,change] of [['DSAC coefficient',{adev:7e-13}],['100 fs correlated delay',{bias:100}],['50% blackout',{outage:45,period:90}],['35 µrad pointing jitter',{jitter:35}]]){
   const p={...o,...change},design=build(day,a,geo,p);
   controls.push({name,z:fit(design,p).z,samples:design.count});
  }
  const limit=(key,level)=>{
   const score=x=>fit(b,{...o,[key]:x},key==='white'?'custom':o.model).z;
   let lo=fields[key][1]||.0001,hi=fields[key][2];
   if(score(lo)<level)return null;
   if(score(hi)>=level)return hi;
   for(let j=0;j<16;j++){
    const mid=Math.sqrt(lo*hi);
    if(score(mid)>=level)lo=mid;else hi=mid;
   }
   return lo;
  };
  const limits=['white','bias','step','async_us'].map(key=>({key,limit5:limit(key,5),limitPower:limit(key,5+powers[o.power]),cap:fields[key][2]}));
  const trials=[];
  if(full.z)for(let i=0;i<o.trials;i++){
   const seed=(b.seed+Math.imul(i+1,2654435761))>>>0;
   const run=scale=>fit(b,o,o.model,null,P.random(seed),scale);
   const s=run(1),n=run(0);
   trials.push({seed,scale:s.scale,sigma:s.se,z:s.scale/s.se,null_scale:n.scale,null_z:n.scale/n.se});
  }
  const sweep=o.environment&&!o.mitigation?comb().sweep(day,a,geo,o,history):undefined;
  return {selected:a,trace,controls,limits,trials,sweep,hits:trials.filter(t=>t.z>=5).length,nulls:trials.filter(t=>t.null_z>=5).length};
 }
 return {stress,powers,defaults,fields,geometryId,models,method,validate,unpack,windows,channel,instrument,build,fit,scan,inspect};
})();
if(typeof module==='object')module.exports=Optical;
