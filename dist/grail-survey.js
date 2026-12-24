'use strict';
const GrailSurvey=(()=>{
 const defaults={version:1,lat:-89.5,lon:35,count:24,mask:5,coverage:95,age:7200,hours:0,phase:'both',drift:1};
 const node=typeof module==='object';
 const isolation=()=>node?require('./isolation'):Isolation;
 const carrier=()=>node?require('./carrier'):Carrier;
 const joint=()=>node?require('./joint-filter'):JointFilter;
 const effects=()=>node?require('./error-study'):ErrorStudy;
 const precision=()=>node?require('./precision'):Precision;
 const R=node?require('./raw-timing'):RawTiming;
 function validate(p){
  if(p?.optical!==undefined){
   const lab=node?require('./optical'):Optical;
   if(p.version!==1||Object.keys(p).some(k=>!['version','optical','focus','digest','geometry'].includes(k))||
     p.digest!==undefined&&!/^[a-f0-9]{64}$/.test(p.digest)||p.geometry!==undefined&&p.geometry!==lab.geometryId||
     p.focus!==undefined&&(typeof p.focus!=='string'||!/^2012-\d\d-\d\d\/\d{9}$/.test(p.focus)))
    throw Error('Check the optical study and data versions.');
   lab.validate(p.optical);return p;
  }
  if(!p||p.version!==1||!Object.keys(p).every(k=>Object.hasOwn(defaults,k)||k==='digest'||k==='precision')||
    !['both','primary','extended'].includes(p.phase)||![0,1,3,6,12,24].includes(p.hours)||
    ![80,95,100].includes(p.coverage)||![0,1800,7200,21600].includes(p.age)||
    p.digest!==undefined&&(typeof p.digest!=='string'||!/^[a-f0-9]{64}$/.test(p.digest)))throw Error('Invalid GRAIL survey settings.');
  R.validate(p);if(p.precision!=null)precision().validate(p.precision);return p;
 }
 function geometry(p,receiver=false){
  const L=node?require('./lunar'):Lunar;
  const cfg={...L.defaults('nav'),height:0,lat:p.lat,lon:p.lon,count:p.count,mask:p.mask},origin=L.site(cfg),memo=new Map();
  return seconds=>{
   if(!memo.has(seconds)){
    const links=L.linksAt(cfg,origin,seconds,()=>0).filter(l=>l.visible);
    const e=p.precision?.effects;
    const fit=L.solve(links.map(l=>({...l,bias_m:(l.id===1?-.5:l.id===2?0.5:0)*.299792458,
      clean_m:l.id===1?l.radial_los:0,raw_m:l.id===2?l.radial_los:0})),!!e);
    const orbitTerms=e&&fit?effects().geometryTerms(e,fit.response1,fit.response2,[fit.east_m,fit.north_m,fit.up_m],fit.position_m,fit.clock_ns):null;
    memo.set(seconds,fit&&fit.pdop<=100?{orbitTerms,carrier:receiver&&p.precision?.carrier?carrier().prepare(links,p.precision.isolation?36:p.precision.carrier.channels):null,vectors:p.precision?.filter?{r1:fit.response1,r2:fit.response2,g:[fit.east_m,fit.north_m,fit.up_m,fit.clock_ns]}:null,m:fit.position_m,t:fit.clock_ns,pdop:fit.pdop,tdop:fit.tdop,affected:links.some(l=>l.id<=2)}:null);
   }
   return memo.get(seconds);
  };
 }
 // Gram-Schmidt on normalized time per arc. A second projection removes motion
 // across the window. Use residual vectors directly to avoid cancellation.
 function remove(v,start,end,order){
  const mid=(end+start-1)/2;
  for(let j=0;j<=order;j++){
   let den=0,num=0;
   const mean2=((end-start)**2-1)/12;
   for(let i=start;i<end;i++){
    const x=i-mid,z=j===0?1:j===1?x:x*x-mean2;
    num+=v[i]*z;den+=z*z;
   }
   const m=num/den;
   for(let i=start;i<end;i++){
    const x=i-mid;
    v[i]-=m*(j===0?1:j===1?x:x*x-mean2);
   }
  }
 }
 function windowFit(day,hour,hours,series,order,gain,details=false){
  const n=series.length,g=new Float64Array(n),k=new Float64Array(n),y=new Float64Array(n),z=new Float64Array(n);
  let age=0,arcs=0;
  for(let a=0,b;a<n;a=b){
   b=a+1;while(b<n&&series[b][1]===series[a][1])b++;
   arcs++;
   for(let i=a;i<b;i++){
    const v=series[i];
    y[i]=v[2]-series[a][2];g[i]=v[3]-series[a][3];k[i]=v[4]-series[a][4];
    age=Math.max(age,v[5]);
   }
   for(const v of [g,k,y])remove(v,a,b,order);
  }
  let gg=0,kk=0,gk=0,ky=0;
  for(let i=0;i<n;i++){
   gg+=g[i]*g[i];kk+=k[i]*k[i];gk+=g[i]*k[i];ky+=k[i]*y[i];
  }
  if(!(gg>1e-18&&kk>1e-18))return null;
  let power=0,rhs=0,noise=0,fixes=0,affected=0,grav=0,projected=0,before=0,after=0,time=0,postTime=0,anchor;
  const trace=details?[]:null;
  for(let i=0;i<n;i++){
   const v=series[i],u=g[i]-k[i]*(gk/kk),obs=y[i]-k[i]*(ky/kk);
   power+=u*u;rhs+=u*obs;noise+=obs*obs;
   if(!gain)continue;
   if(!i||v[1]!==series[i-1][1])anchor=v[3];
   const a=gain(v[6]-383832000),full=v[3]-anchor;
   const raw=y[i]-k[i],corrected=raw-g[i];
   if(a){
    fixes++;if(a.affected)affected++;
    grav+=(a.m*full)**2;time+=(a.t*full)**2;projected+=(a.m*u)**2;
    before+=(a.m*raw)**2;after+=(a.m*corrected)**2;postTime+=(a.t*corrected)**2;
   }
   if(details)trace.push({minute:v[0],tdb_s:v[6],arc:v[1],gravity_ps:u*1000,code_ps:obs*1000,age_s:v[5],
    afs_gravity_mm:a?Math.abs(a.m*full)*1000:null,afs_independent_mm:a?Math.abs(a.m*u)*1000:null,
    afs_before_mm:a?Math.abs(a.m*raw)*1000:null,afs_after_mm:a?Math.abs(a.m*corrected)*1000:null,
    afs_time_ps:a?a.t*full*1000:null,affected:a?.affected??null});
  }
  if(!(power>gg*1e-14&&noise>0))return null;
  const alpha=rhs/power;
  let variance=0;
  for(let i=0;i<n;i++){
   const u=g[i]-k[i]*(gk/kk);
   z[i]=u*(y[i]-k[i]*(ky/kk)-alpha*u);
   variance+=z[i]**2;
   for(let j=1;j<=10&&j<=i&&series[i-j][1]===series[i][1];j++)variance+=2*(1-j/11)*z[i]*z[i-j];
  }
  const se=Math.sqrt(Math.max(0,variance))/power;
  const rms=x=>fixes?1000*Math.sqrt(x/fixes):null;
  return {day:day.day,hour,hours,epochs:n,arcs,max_tag_age_s:age,drift:order,
   retained_pct:100*power/gg,gravity_ps:1000*Math.sqrt(power/n),code_ps:1000*Math.sqrt(noise/n),
   gravity_scale:alpha,hac_se:se,ratio:Math.sqrt(power/noise),
   consistent:se>0&&alpha>5*se&&Math.abs(1-alpha)<=5*se,
   fixes,affected_fixes:affected,afs_gravity_mm:rms(grav),afs_independent_mm:rms(projected),
   afs_before_mm:rms(before),afs_after_mm:rms(after),afs_gravity_ps:rms(time),afs_after_ps:rms(postTime),
   ...(details?{trace}:{})};
 }
 function slice(day,hour,hours){
  const series=day.rows.filter(r=>r[0]>=hour*60&&r[0]<(hour+hours)*60),clean=[];
  for(let i=0,j;i<series.length;i=j){
   j=i+1;while(j<series.length&&series[j][1]===series[i][1])j++;
   if(j-i>=6)for(let k=i;k<j;k++)clean.push(series[k]);
  }
  return clean;
 }
 function search(index,p,notify=()=>{}){
  validate(p);
  if(index.format!==1||index.days.length!==197||index.degree!==90)throw Error('Invalid GRAIL index.');
  const rows=[],coverage=[],lengths=p.hours?[p.hours]:[1,3,6,12,24];
  const counts={tested:0,coverage:0,tagAge:0,degenerate:0,consistent:0};
  const samples=p.precision?.effects?effects().names.map(()=>[]):null;
  if(samples)counts.error_cases=effects().names.map(name=>({name,passes:0}));
  if(p.precision)counts.profile_passes=precision().profiles.map(()=>0);
  for(const d of index.days){
   const phase=d.day<'2012-06'?'primary':'extended';
   if(p.phase!=='both'&&p.phase!==phase)continue;
   if(coverage.length%10===0)notify('Checking '+d.day+' · '+counts.tested.toLocaleString()+' windows');
   const start=rows.length,gain=geometry(p);
   for(const hours of lengths)for(let hour=0;hour<=24-hours;hour++){
    counts.tested++;
    const s=slice(d,hour,hours);
    if(s.length<Math.ceil(hours*60*p.coverage/100)){counts.coverage++;continue;}
    if(p.age&&s.some(r=>r[5]>p.age)){counts.tagAge++;continue;}
    const a=windowFit(d,hour,hours,s,p.drift,gain),b=windowFit(d,hour,hours,s,3-p.drift,null);
    if(!a||!b){counts.degenerate++;continue;}
    a.alternate_retained_pct=b.retained_pct;a.alternate_ratio=b.ratio;
    a.alternate_scale=b.gravity_scale;a.alternate_hac_se=b.hac_se;
    a.score=Math.min(a.ratio,b.ratio);a.consistent=a.consistent&&b.consistent;
    if(a.consistent)counts.consistent++;
    if(p.precision){
     const lab=precision();
     Object.assign(a,lab.screen(s,p.precision),lab.navigation(s,p.precision,gain));
     lab.countProfiles(s,p.precision,a,counts.profile_passes);
     if(p.precision.effects){
      const test=effects().evaluate(s,p.precision,gain);
      Object.assign(a,test.summary);
      test.rows.forEach((t,i)=>{if(t.pass)counts.error_cases[i].passes++;if(t.fixes)samples[i].push(t);});
     }
    }
    rows.push(a);
   }
   coverage.push({day:d.day,phase,matched:d.rows.length,eligible:rows.length-start,digest:d.digest,hashes:d.hashes});
  }
  if(samples)counts.error_cases.forEach((t,i)=>{
   const group=samples[i],n=group.length;
   t.windows_with_fixes=n;
   for(const key of ['before_mm','after_mm','before_ps','after_ps']){
    const v=group.map(r=>r[key]).sort((a,b)=>a-b);
    t['median_'+key]=n?(v[Math.floor(n/2)]+v[Math.floor((n-1)/2)])/2:null;
   }
  });
  if(p.precision)counts.selected_passes=rows.filter(r=>r.design_pass).length;
  if(p.precision?.effects)rows.sort((a,b)=>b.robust_margin-a.robust_margin);
  else if(p.precision)rows.sort((a,b)=>b.design_snr-a.design_snr);
  else rows.sort((a,b)=>Number(b.consistent)-Number(a.consistent)||b.score-a.score);
  return {settings:p,counts,coverage,rows,...(p.precision?.filter?{comparison:comparison(index,p,rows,notify)}:{}),...(p.precision?.effects?{errorMethod:effects().method}:{}),...(p.precision?{precisionMethod:precision().method,benchmarks:precision().profiles}:{}),method:'Degree 90 GRGM1200A. Hourly UTC starts within each mission day. Project drift per arc, then fit free motion. Rank by the smaller independent gravity / projected code RMS ratio across linear and quadratic drift. Approximate 5 SE screen with Bartlett HAC, lag 10. Synthetic AFS clock injection on links 1 and 2, opposite halves, all valid fixes.'};
 }
 function inspect(index,p,row){
  const d=index.days.find(d=>d.day===row.day);
  const s=slice(d,row.hour,row.hours),gain=geometry(p,true);
  const fit=windowFit(d,row.hour,row.hours,s,p.drift,gain,true);
  if(p.precision)fit.precision=precision().analyze(s,p.precision,gain,fit.trace);
  if(p.precision?.effects)fit.precision.effects=effects().evaluate(s,p.precision,gain,fit.trace);
  if(p.precision?.filter)fit.precision.filter=joint().run(s,p.precision,gain,s[0][6],fit.trace);
  if(p.precision?.requirements)(node?require('./requirements'):Requirements).confirm(p.precision,s,gain,fit.precision.filter.isolation.requirements);
  return fit;
 }
 function replayDay(day,p,row){
  const s=slice(day,row.hour,row.hours);
  return joint().run(s,p.precision,geometry(p,true),s[0][6],null,1);
 }
 function comparison(index,p,rows,notify=()=>{}){
  const longest=new Map(),daily=[];
  for(const r of rows){
   const a=longest.get(r.day);
   if(!a||a.hours<r.hours||a.hours===r.hours&&a.hour>r.hour)longest.set(r.day,r);
  }
  for(const d of index.days){
   const r=longest.get(d.day);
   if(!r)continue;
   if(daily.length%10===0)notify('Replaying clock and orbit tracking · '+d.day);
   const u=replayDay(d,p,r);
   daily.push({day:r.day,hour:r.hour,hours:r.hours,epochs:u.epochs,fixes:u.fixes,exposed:u.exposed,rows:u.rows,...(u.carrier?{carrier:u.carrier}:{}),...(u.isolation?{isolation:u.isolation}:{})});
  }
  if(!daily.length)return {daily,rows:[]};
  const summary=daily[0].rows.map(({name},i)=>{
   const out={name};
   for(const key of ['clock_fs','radial_mm','speed_um_s','position_mm','timing_ps','scale_rmse','normalized_rmse']){
    let count=0,total=0;
    for(const d of daily){
     const x=d.rows[i][key];if(x===null)continue;
     const w=key==='position_mm'||key==='timing_ps'?d.fixes:key.endsWith('rmse')?1:d.epochs;
     count+=w;total+=x*x*w;
    }
    out[key]=count?Math.sqrt(total/count):null;
   }
   out.resolved=daily.reduce((a,x)=>a+x.rows[i].resolved,0);
   out.hits=out.resolved?daily.reduce((a,x)=>a+x.rows[i].hits,0):null;
   out.null_hits=out.resolved?daily.reduce((a,x)=>a+x.rows[i].null_hits,0):null;
   return out;
  });
  const study=p.precision.requirements?(node?require('./requirements'):Requirements).pool(daily,p.precision):null;
  return {daily,rows:summary,...(study?{requirements:study}:{}),...(!p.precision.isolation&&p.precision.carrier?{carrier:carrier().pool(daily)}:{}),...(p.precision.isolation?{isolation:isolation().pool(daily,p.precision)}:{}),method:joint().method,selection:'First start of longest eligible window each day, one seeded trial per day. RMS pooled over epochs, valid fixes or estimable days as appropriate.'};
 }
 return {defaults,validate,search,inspect,windowFit,replayDay,comparison};
})();
if(typeof module==='object')module.exports=GrailSurvey;
