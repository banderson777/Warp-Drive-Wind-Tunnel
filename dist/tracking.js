'use strict';
const Tracking=(()=>{
 const R=typeof module==='object'?require('./redshift'):Redshift;
 const digest='d5591cd4ba0c0ac992ec2484571e1484f794cc52a1371a7232300e19427e4fe0';
 const settings=()=>({...R.settings(),tracking:{digest,min:10,tolerance:5}});
 function validate(o){
  const p=o.tracking;
  if(!o.redshift||o.minutes!==360||!p||Object.keys(p).length!==3||p.digest!==digest||
    !Number.isInteger(p.min)||p.min<10||p.min>361||!Number.isFinite(p.tolerance)||p.tolerance<0||p.tolerance>100)
   throw Error('Invalid tracking study. Check the archive version, duration and fit thresholds.');
 }
 async function verify(data,id){
  const bytes=new TextEncoder().encode(JSON.stringify(data));
  const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
  if(sha!==digest||data.index!==id)throw Error('Tracking or survey data changed. Refresh to load a consistent version.');
  return data;
 }
 const method='Same-station X-band A/B receive frequencies and KBR1C range rates compared with GNV1B projections. Each fit removes offset and drift within continuous passes of at least ten epochs. Squared speed gains test only a common-scale submodel. Shared orbit inputs and unobserved velocity directions preclude an independent calibration from these fits. The conditional forecast substitutes the assumed calibration on screened intervals only. Other intervals retain the free velocity fit.';
 function audit(study,data,o){
  validate(o);
  const map=new Map(data.rows.map(r=>[r[0],r])),p=o.tracking;
  if(map.size!==study.rows.length||map.size!==data.rows.length)throw Error('Tracking interval count mismatch.');
  const rows=study.rows.map(a=>{
   const row=map.get(a.key);
   if(!row||row[1]!==a.minutes+1)throw Error('Tracking epochs do not match this interval.');
   const [key,epochs,doppler,kbr,joint,fit_epochs,kbr_fit_epochs,doppler_gain,kbr_gain,kbr_mae_um_s,hidden_fraction]=row;
   const fitted=fit_epochs>=p.min&&kbr_fit_epochs>=p.min&&[doppler_gain,kbr_gain].every(Number.isFinite);
   const consistent=fitted&&[doppler_gain,kbr_gain].every(x=>x>0&&Math.abs(x*x-1)<=p.tolerance/100);
   const forecast=consistent&&study.selectedDesign.sigma>0?'best':'free';
   const r={key,day:a.day,start:a.start,end:a.end,epochs,doppler,kbr,joint,fit_epochs,kbr_fit_epochs,doppler_gain,kbr_gain,kbr_mae_um_s,hidden_fraction,fitted,consistent,forecast};
   for(const k of ['five','target','detect'])r['conditional_'+k]=a[forecast+'_'+k];
   r.perfect_overlap_detect=joint?o.redshift.draws:a.free_detect;
   return r;
  });
  const summary=['Mission','Primary','Extended'].map(population=>{
   const items=rows.filter(r=>population==='Mission'||(r.day<'2012-06'?'Primary':'Extended')===population);
   const n=items.length*o.redshift.draws,sum=k=>items.reduce((s,a)=>s+Number(a[k]),0);
   const r={population,intervals:items.length,epochs:sum('epochs'),joint:sum('joint'),overlap:items.filter(x=>x.joint>0).length,
    fitted:sum('fitted'),consistent:sum('consistent'),trials:n,perfect_overlap_rate:sum('perfect_overlap_detect')/n};
   for(const k of ['five','target','detect']){
    const hits=sum('conditional_'+k);
    r[k+'_hits']=hits;r[k+'_rate']=hits/n;r[k+'_lower']=R.lower(hits,n);
   }
   return r;
  });
  const goal=o.mitigation.reliability/100;
  const tracking={digest,sourceDigest:data.sourceDigest,tdm:data.tdm,kbr:data.kbr,method,rows,summary,
   conditionalMet:summary.every(x=>Math.min(x.target_lower,x.detect_lower)>=goal),
   independentSigma:null,independentReliability:null,independentCalibration:false};
  return {...study,method:method+' '+study.method,tracking,assumedCalibrationMet:study.met,met:false,
   verdict:'Independent velocity calibration remains unverified'};
 }
 return {settings,validate,verify,audit};
})();
if(typeof module==='object')module.exports=Tracking;
