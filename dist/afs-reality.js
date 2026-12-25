'use strict';
const AFSReality=(()=>{
 const c=299792458,ps=c*1e-12;
 const profiles={
  baseline:{orbit_mm:4000,sync_ps:3335.64,white_e15:5000,walk_e15:10,tracking_mm:100,multipath_mm:20},
  precise:{orbit_mm:50,sync_ps:100,white_e15:1000,walk_e15:1,tracking_mm:30,multipath_mm:10},
  stretch:{orbit_mm:.5,sync_ps:1,white_e15:10,walk_e15:.01,tracking_mm:.5,multipath_mm:.2}
 };
 const defaults={...profiles.baseline,correlation_h:5,latency_s:12,jitter_s:3,loss_pct:1,valid_s:3600,trials:8,seed:1701};
 const limits={correlation_h:[.01,100],latency_s:[0,3600],jitter_s:[0,600],loss_pct:[0,100],valid_s:[1,86400],
  trials:[1,24,1],seed:[1,2147483647,1]};
 function validate(p){
  if(!p||Object.keys(p).length!==Object.keys(defaults).length)throw Error('Incomplete noise settings.');
  for(const k of Object.keys(defaults)){
   const [a,b,int]=limits[k]||[0,1e7];
   if(!Number.isFinite(p[k])||p[k]<a||p[k]>b||(int&&!Number.isInteger(p[k])))throw Error('Check '+k+' ('+a+' to '+b+').');
  }
  return p;
 }
 // Separate streams keep link histories identical across cadence and delivery experiments.
 function random(seed){
  let spare=null;
  function uniform(){
   let t=seed=(seed+0x6D2B79F5)|0;
   t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);
   return ((t^t>>>14)>>>0)/4294967296;
  }
  function normal(){
   if(spare!==null){const v=spare;spare=null;return v;}
   const r=Math.sqrt(-2*Math.log(1-uniform())),a=2*Math.PI*uniform();
   spare=r*Math.sin(a);return r*Math.cos(a);
  }
  return {uniform,normal};
 }
 // One shared upload. Out-of-order arrivals cannot replace a newer issue.
 function schedule(p,dt,interval,delay,drop){
  const N=delay.length,arrivals=new Int32Array(N).fill(-1);
  let lost=0,issued=0;
  for(let j=0;j<N-1;j+=interval/dt){
   issued++;
   if(drop[j]<p.loss_pct/100){lost++;continue;}
   // Prior issue remains in force at the exact boundary, as in the reference sweep.
   const i=j+Math.floor(Math.max(0,p.latency_s+p.jitter_s*delay[j])/dt)+1;
   if(i<N)arrivals[i]=Math.max(arrivals[i],j);
  }
  let current=-1;
  for(let i=0;i<N;i++){
   current=Math.max(current,arrivals[i]);
   arrivals[i]=current<0||(i-current)*dt>p.valid_s?-1:current;
  }
  return {arrivals,lost,issued};
 }
 function quantile(a,q=.95){
  if(!a.length)return null;
  a.sort((x,y)=>x-y);return a[Math.ceil(q*a.length)-1];
 }
 const percent=(n,d)=>d?100*n/d:null;
 function newStats(interval){
  return {interval,errors:[],archive:[],time:[],ages:[],m:0,cm:0,am:0,acm:0,issued:0,lost:0,missing:0,peak:0,counts:[]};
 }
 function summarize(s,total,assisted){
  const n=s.errors.length;
  return {interval_s:s.interval,epochs:total,valid:n,availability_pct:percent(n,total),
   archived_epochs:assisted,archived_valid:s.archive.length,missing_update:s.missing,lost:s.lost,issued:s.issued,
   p95_age_s:quantile(s.ages),p95_m:quantile(s.errors),peak_m:n?s.peak:null,archive_p95_m:quantile(s.archive),
   receiver_p95_ps:quantile(s.time),meter_pct:percent(s.m,total),cm_pct:percent(s.cm,total),
   archive_meter_pct:percent(s.am,assisted),archive_cm_pct:percent(s.acm,assisted),
   meter_pass:assisted>0&&s.m>=.95*total&&s.am>=.95*assisted,
   cm_pass:assisted>0&&s.cm>=.95*total&&s.acm>=.95*assisted,
   worst_trial_meter_pct:Math.min(...s.counts.map(r=>r.meter_pct)),worst_trial_cm_pct:Math.min(...s.counts.map(r=>r.cm_pct))};
 }
 function analyze(config,geometry,history,correct,notify=()=>{}){
  const p=validate(config.noise),dt=config.step,N=geometry.length,n=history.length;
  const tracking=config.tracking?(typeof module==='object'?require('./afs-ranging'):AFSRanging).study(config,geometry,n,random,quantile):null;
  const periods=[...new Set([10,30,60,120,150,160,300,600,900,1500,1800,config.interval])].sort((a,b)=>a-b);
  const stats=[...periods,config.interval].map(newStats),trace=[],trials=[];
  const parts={relativity:[],clock:[],orbit:[],receiver:[]};
  const assisted=geometry.filter(g=>g.valid&&g.archived).length;
  const rho=Math.exp(-dt/(3600*p.correlation_h)),innovation=Math.sqrt(1-rho*rho);
  const mp=Math.exp(-dt/60),mpScale=Math.sqrt(1-mp*mp);
  const walk=c*1e-15*p.walk_e15*Math.sqrt(dt),white=c*1e-15*p.white_e15*Math.sqrt(dt);
  for(let trial=0;trial<p.trials;trial++){
   notify((tracking?.6:1)*trial/p.trials);
   const seed=(p.seed+Math.imul(trial+1,0x9e3779b1)+Math.imul(config.day,0x85ebca6b))|0;
   const {normal}=random(seed),delivery=random(seed^0x4f15c021);
   const delay=Float64Array.from({length:N},delivery.normal),drop=Float64Array.from({length:N},delivery.uniform);
   const plans=periods.map(period=>schedule(p,dt,period,delay,drop));
   plans.push(schedule({...p,latency_s:0,jitter_s:0,loss_pct:0},dt,config.interval,delay,drop));
   const hits=plans.map(()=>({m:0,cm:0,n:0}));
   const common=random(seed^0x1ccafc15),shared=new Float64Array(3);
   const nodes=history.map(()=>({axis:[0,0,0],sync:0,multi:0,phase:new Float64Array(N),frequency:new Float64Array(N),
    residual:new Float64Array(N)}));
   for(let i=0;i<N;i++){
    const g=geometry[i];
    for(let j=0;j<n;j++){
     const a=nodes[j],prev=i?rho:0,scale=i?innovation:1;
     for(let k=0;k<3;k++)a.axis[k]=prev*a.axis[k]+scale*normal();
     a.sync=prev*a.sync+scale*normal();a.residual[i]=ps*p.sync_ps*a.sync;
     a.multi=i?mp*a.multi+mpScale*normal():normal();
     a.tracking=normal();
     if(i){
      const dy=walk*normal();
      a.frequency[i]=a.frequency[i-1]+dy;
      // Integrate Brownian frequency, including the within-step bridge variance.
      a.phase[i]=a.phase[i-1]+white*normal()+dt*(a.frequency[i-1]+.5*dy+walk*normal()/Math.sqrt(12));
     }
    }
    if(config.space)for(let d=0;d<3;d++)shared[d]=(i?rho*shared[d]:0)+(i?innovation:1)*common.normal()*config.space.common_mm*.001;
    tracking?.orbit(trial,i,nodes,shared);
    if(g.valid)for(const l of g.links){
     const a=nodes[l.j],u=l.u;
     a.orbit=u[0]*shared[0]+u[1]*shared[1]+u[2]*shared[2]+p.orbit_mm*.001*(u[0]*a.axis[0]+u[1]*a.axis[1]+u[2]*a.axis[2]);
     a.receiver=.001*(p.tracking_mm*a.tracking/Math.max(.25,l.sine)+p.multipath_mm*a.multi);
    }
    for(let h=0;h<plans.length;h++){
     const s=stats[h],hit=hits[h],selected=h<periods.length&&s.interval===config.interval,k=plans[h].arrivals[i];
     const age=k<0?null:(i-k)*dt;
     let r;
     if(selected&&!trial){
      r={time_s:i*dt,issue_s:k<0?null:k*dt,age_s:age,archive_links:g.archived,
       status:!g.valid?'geometry':k<0?'no update':'fix',position_m:null,receiver_ps:null,
       relativity_m:null,clock_m:null,orbit_m:null,receiver_m:null};trace.push(r);
     }
     if(k<0){s.missing++;continue;}
     if(!g.valid)continue;
     let x=0,y=0,z=0,b=0,orbitClock=0;
     const component=selected?Array(12).fill(0):null;
     for(const l of g.links){
      const a=nodes[l.j],v=l.col;
      const rel=-ps*(l.truth+correct(history[l.j][k],age-l.delay,config.order));
      const clk=-(a.residual[k]+a.phase[i]-a.phase[k]-a.frequency[k]*age);
      const e=rel+clk+a.orbit+a.receiver;
      x+=v[0]*e;y+=v[1]*e;z+=v[2]*e;b+=v[3]*e;
      if(selected)orbitClock+=v[3]*a.orbit;
      if(selected)for(let d=0;d<3;d++){
       component[d]+=v[d]*rel;component[3+d]+=v[d]*clk;
       component[6+d]+=v[d]*a.orbit;component[9+d]+=v[d]*a.receiver;
      }
     }
     const pos=Math.hypot(x,y,z),m=+(pos<=1),cm=+(pos<=.01);
     s.errors.push(pos);s.time.push(Math.abs(b/ps));s.ages.push(age);s.peak=Math.max(s.peak,pos);
     s.m+=m;s.cm+=cm;hit.m+=m;hit.cm+=cm;hit.n++;
     if(g.archived){s.archive.push(pos);s.am+=m;s.acm+=cm;}
     if(selected){
      tracking?.record(trial,i,k,x,y,z,b,component,orbitClock);
      if(r){r.position_m=pos;r.receiver_ps=b/ps;}
      let d=0;
      for(const name of Object.keys(parts)){
       const value=Math.hypot(component[d],component[d+1],component[d+2]);d+=3;
       parts[name].push(value);if(r)r[name+'_m']=value;
      }
     }
    }
   }
   stats.forEach((s,j)=>{
    s.lost+=plans[j].lost;s.issued+=plans[j].issued;
    const h=hits[j],row={delivery:j===periods.length?'instant':'simulated',trial:trial+1,interval_s:s.interval,valid:h.n,epochs:N,meter_pct:percent(h.m,N),cm_pct:percent(h.cm,N)};
    trials.push(row);s.counts.push(row);
   });
  }
  const sweep=stats.map(s=>summarize(s,N*p.trials,assisted*p.trials));
  const instant=sweep.pop();
  const best=key=>sweep.filter(s=>s[key]).at(-1)?.interval_s??null;
  return {model:'afs-noise-1',...(tracking?{tracking:tracking.run(f=>notify(.6+.4*f))}:{}),instant,sweep,trials,trace,selected:sweep.find(s=>s.interval_s===config.interval),
   max_meter_s:best('meter_pass'),max_cm_s:best('cm_pass'),
   components_p95_m:Object.fromEntries(Object.entries(parts).map(([k,a])=>[k,quantile(a)]))};
 }
 return {defaults,profiles,limits,validate,random,schedule,analyze};
})();
if(typeof module==='object')module.exports=AFSReality;
