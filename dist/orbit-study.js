'use strict';
const OrbitStudy=(()=>{
 const node=typeof module==='object',R=node?require('./redshift'):Redshift,K=node?require('./kepler-fit'):KeplerFit;
 const digest='cac1530a0e969b3ab65ecc287a7f4918663c60b820c88785f422fd25afe69c29';
 const settings=()=>({...R.settings(),reconstruction:{digest,pad:180,min:10,rms:.5,inflation:1}});
 function validate(o){
  const p=o.reconstruction;
  if(!o.redshift||o.tracking||o.minutes!==360||!p||p.digest!==digest||Object.keys(p).length!==5||
    ![0,180].includes(p.pad)||!Number.isInteger(p.min)||p.min<10||p.min>90||
    !Number.isFinite(p.rms)||p.rms<.001||p.rms>50||!Number.isFinite(p.inflation)||p.inflation<1||p.inflation>100)
    throw Error('Check the reconstruction version, windows and withheld Doppler limits.');
 }
 async function verify(data,id){
  const bytes=new TextEncoder().encode(JSON.stringify(data));
  const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
  if(sha!==digest||data.index!==id)throw Error('Orbit archive mismatch. Refresh and retry.');
  return data;
 }
 function trace(r){
  const start=Number(r.key.split('/')[1]),rows=[];
  for(let i=0;i<=r.minutes;i++){
   const t=(i-r.minutes/2)*60,row={tdb_s:start+i*60,elapsed_min:i};
   for(const id of ['a','b']){
    const q=r[id+'_q'],v=q&&K.state(q,t);
    for(const [j,k] of ['x_km','y_km','z_km','vx_km_s','vy_km_s','vz_km_s'].entries())row[id+'_'+k]=v?.[j]??null;
    row[id+'_speed_m_s']=v?1000*Math.hypot(...v.slice(3)):null;
   }
   rows.push(row);
  }
  return rows;
 }
 const method='Two-body lunar orbit fits use only two-way S-band Doppler. Every UTC hour reserves minutes 45–59. X-band data are held out entirely. No published GRAIL state enters the fit. Formal kinetic phase uncertainty is a linearized diagnostic. Conditional detections assume the selected scale uncertainty and bias wherever the independent screen passes. A free velocity fit applies elsewhere. The optical simulation uses the existing survey templates.';
 function audit(study,data,o){
  validate(o);
  const p=o.reconstruction,map=new Map(data.rows.map(r=>[r[0],r])),design=study.selectedDesign;
  if(map.size!==study.rows.length||map.size!==data.rows.length)throw Error('Orbit interval count mismatch.');
  const rows=study.rows.map(a=>{
   const z=map.get(a.key);
   if(!z)throw Error('Missing orbit interval.');
   const i=p.pad?4:1,u=z[i],v=z[i+1],sigma=z[i+2],r={key:a.key,day:a.day,start:a.start,end:a.end,minutes:a.minutes};
   for(const [id,link] of [['a',u],['b',v]]){
    const [fit,s,x,err,se,xe,q]=link;
    Object.assign(r,{[id+'_train']:fit,[id+'_s_count']:s,[id+'_x_count']:x,[id+'_train_rms']:err,[id+'_s_rms']:se,[id+'_x_rms']:xe,
     [id+'_axis_km']:q?1800*q[0]:null,[id+'_eccentricity']:q?Math.hypot(q[1],q[2]):null,[id+'_inclination_deg']:q?180*q[5]/Math.PI:null,[id+'_q']:q});
   }
   r.paired=!!(u[6]&&v[6]);
   r.checked=r.paired&&[u,v].every(x=>x[1]>=p.min&&x[2]>=p.min&&Number.isFinite(x[4])&&Number.isFinite(x[5]));
   r.passed=r.checked&&[u,v].every(x=>Math.max(x[4],x[5])<=p.rms);
   return score(r,sigma,a,o,design);
  });
  const {summary,conditionalMet}=summarize(rows,o,study);
  const orbits={digest,sources:data.sources,files:data.files,records:data.records,summary,rows,conditionalMet,method,measuredReliability:null};
  return {...study,method:method+' '+study.method,orbits,assumedCalibrationMet:study.met,met:false,verdict:'Independent 5σ reliability remains unverified'};
 }
 function score(r,sigma,a,o,design){
   const p=o.reconstruction;
   r.formal_fraction=sigma;
   r.screened=r.passed&&Number.isFinite(sigma)&&design.sigma>0&&sigma*p.inflation<=design.sigma;
   r.perfect_hits=r.paired?o.redshift.draws:a.free_detect;
   for(const k of ['five','target','detect'])r[k+'_hits']=a[(r.screened?'best':'free')+'_'+k];
   return r;
 }
 function summarize(rows,o,study){
  const summary=['Mission','Primary','Extended'].map((population,i)=>{
   const items=rows.filter(a=>!i||(a.day<'2012-06'?1:2)===i),n=items.length*o.redshift.draws;
   const sum=k=>items.reduce((s,a)=>s+Number(a[k]),0);
   const r={population,intervals:items.length,paired:sum('paired'),checked:sum('checked'),passed:sum('passed'),screened:sum('screened'),
    trials:n,free:study.validation[i*3+1].detect_rate,perfect:sum('perfect_hits')/n};
   for(const k of ['five','target','detect']){
    const hits=sum(k+'_hits');
    r[k+'_hits']=hits;r[k+'_rate']=hits/n;r[k+'_lower']=R.lower(hits,n);
   }
   return r;
  });
  const conditionalMet=summary.every(s=>Math.min(s.target_lower,s.detect_lower)>=o.mitigation.reliability/100);
  return {summary,conditionalMet};
 }
 return {settings,validate,verify,audit,trace,score,summarize};
})();
if(typeof module==='object')module.exports=OrbitStudy;
