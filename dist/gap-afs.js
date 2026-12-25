'use strict';
const GapAFS=(()=>{
 const node=typeof module==='object',L=node?require('./lunar'):Lunar,K=node?require('./kepler-fit'):KeplerFit;
 const O=node?require('./orbit-study'):OrbitStudy;
 const digest='489ca8d510baf609b5b0aaff649e494a73fcc639d68e0f6464997d56fdbe101b';
 const fields={
  speedLimit:['Overlap velocity RMS limit · m/s',.001,10,.1],
  changeLimit:['60 s range change RMS limit · m',.001,100,3],
  latitude:['Receiver latitude · °',-90,90,-89.5],longitude:['Receiver longitude · °',-180,180,35],
  altitude:['Nominal AFS orbit altitude · km',500,16000,4800],syncHours:['Clock update interval · h',1,24,6],
  elevation:['Elevation mask · °',0,85,5],nodes:['AFS transmitters',4,36,24]
 };
 const defaults=()=>Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v[3]]));
 function valid(p){
  const x=p.afs;
  return p.digest===digest&&p.noise==='adaptive'&&Object.keys(p).length===6&&x&&Object.keys(x).length===Object.keys(fields).length&&
   Object.entries(fields).every(([k,[label,min,max]])=>Number.isFinite(x[k])&&x[k]>=min&&x[k]<=max)&&
   Number.isInteger(x.nodes)&&Number.isInteger(x.syncHours);
 }
 const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),rms=v=>Math.sqrt(dot(v,v)/v.length);
 const p95=v=>v.length?v.slice().sort((a,b)=>a-b)[Math.ceil(.95*v.length)-1]:null;
 function signature(day,w,spans,trace=false){
  const samples=day.rows.slice(w.from,w.from+w.minutes+1);
  const t=samples.map(v=>v[6]-samples[0][6]);
  const curve=i=>K.quadratic(samples.map(r=>1000*(r[i]-samples[0][i])),t);
  const g=curve(3),v=curve(4),vv=dot(v,v),a=vv?dot(g,v)/vv:0;
  const separate=g.map((x,i)=>x-a*v[i]);
  if(trace)return samples.map((r,i)=>({tdb_s:r[6],elapsed_min:t[i]/60,gravity_ps:g[i],motion_ps:v[i],
   distinct_gravity_ps:separate[i],gap:spans.some(([l,h])=>l<=r[6]&&r[6]<=h)}));
  return {gravity_ps:rms(g),motion_ps:rms(v),distinct_gravity_ps:rms(separate),gravity_range_mm:rms(g)*L.C*1e-9};
 }
 // Isolate clock terms. Other RF, ephemeris and receiver errors are off.
 // Response columns propagate independent one-sigma satellite speed errors.
 function navigation(x){
  const cfg={...L.defaults('nav'),lat:x.latitude,lon:x.longitude,height:0,count:x.nodes,mask:x.elevation,
   navHours:24,alt:x.altitude,gravity:false,motion:false,sys:true,ephemeris:true,bias:0,sigma:0};
  const site=L.site(cfg),rows=[],C=L.C,scenarios=['gravity','motion','both','residual'];
  const perNode=Array.from({length:x.nodes},()=>[]);
  for(let minute=0;minute<1440;minute+=5){
   const age=minute%(x.syncHours*60)*60,t=minute*60;
   const links=L.linksAt(cfg,site,t,()=>0),visible=[];
   for(const v of links){
    const r=L.R+cfg.alt*(1+((v.id-1)%3-1)*.09),gm=(node?require('./gravity'):Gravity).models.moon.gm;
    const speed=1000*Math.sqrt(gm/r);
    const gravity=age*(-gm*1e6/r-site.phi)/C;
    const motion=age*(site.v**2-speed**2)/(2*C);
    const residual=age*speed/C;
    perNode[v.id-1].push({gravity,motion,both:gravity+motion,residual});
    if(v.visible)visible.push({...v,gravity,motion,both:gravity+motion,residual});
   }
   const fit=key=>L.solve(visible.map(v=>({...v,bias_m:-v[key]})));
   const full=fit('both'),ok=full&&full.pdop<=100;
   const row={minute,age_s:age,visible:visible.length,pdop:full?.pdop??null,fix:!!ok};
   for(const k of scenarios){
    const sol=ok&&k!=='residual'?fit(k):null;
    row[k+'_position_m']=sol?sol.position_m:null;
    row[k+'_clock_ns']=sol?Math.abs(sol.clock_ns):null;
   }
   if(ok){
    let r2=0,c2=0;
    for(const sat of visible){
     const d=L.solve(visible.map(v=>({...v,bias_m:v.id===sat.id?sat.residual:0})));
     r2+=d.position_m**2;c2+=d.clock_ns**2;
    }
    row.residual_position_m=Math.sqrt(r2);row.residual_clock_ns=Math.sqrt(c2);
   }
   rows.push(row);
  }
  const good=rows.filter(r=>r.fix);
  const effects=scenarios.map(k=>{
   const range=Math.max(...perNode.map(v=>p95(v.map(z=>Math.abs(z[k])))));
   return {term:k,tx_clock_ns:range*1e9/C,range_m:range,position_m:p95(good.map(r=>r[k+'_position_m'])),clock_ns:p95(good.map(r=>r[k+'_clock_ns']))};
  });
  return {effects,rows,fixes:good.length,site_phi:site.phi,receiver_g:site.g};
 }
 function scale(nav,speed){
  const q=nav.effects[3],product=v=>speed==null||v==null?null:v*speed;
  return {afs_tx_ns:product(q.tx_clock_ns),afs_range_m:product(q.range_m),afs_position_m:product(q.position_m),afs_clock_ns:product(q.clock_ns)};
 }
 function gate(r,g,o,design){
  const p=o.multiday,c=o.reconstruction;
  const enoughGround=['a_s','a_x','b_s','b_x'].every(k=>r[k+'_count']>=c.min);
  const groundClear=['a_s','a_x','b_s','b_x'].every(k=>r[k+'_rms']==null||r[k+'_rms']<=c.rms);
  const measured=r.paired&&!enoughGround&&g.ka>=c.min&&g.changes>=c.min&&[g.rate,g.range,g.va,g.vb,g.phase].every(Number.isFinite);
  const pass=measured&&groundClear&&Number.isFinite(r.kbr_rms_m_s)&&r.kbr_rms_m_s<=p.link&&g.rate<=p.link&&
    g.range<=p.afs.changeLimit&&Math.max(g.va,g.vb)<=p.afs.speedLimit&&g.phase*c.inflation<=design.sigma;
  return {enoughGround,measured,pass};
 }
 function audit(study,data,o,baseline,index,multi){
  const p=o.multiday,x=p.afs,comparison=[],days=new Map(index.days.map(d=>[d.day,d]));
  let selected;
  const one=(field,scope,mode)=>{
   const ref=mode==='fixed',record=(ref?baseline.models.serial:data.models.adaptive)[field];
   const result=multi.model(study,{...record,noise:ref?'serial':'adaptive'},o,field,scope);
   if(mode==='gaps'){
    const byKey=new Map(record.rows.map(r=>[r[0],r[7]]));
    result.rows.forEach((r,i)=>{
     const w=study.rows[i],g=byKey.get(r.key)??{spans:[],ka:0,changes:0},before=r.screened;
     const q=gate(r,g,o,study.selectedDesign);
     if(q.measured){
      r.checked=true;r.passed=q.pass;
      O.score(r,r.formal_fraction,w,o,study.selectedDesign);
     }
     Object.assign(r,{ground_enough:q.enoughGround,ground_qualified:before,gap_measured:q.measured,gap_qualified:!before&&r.screened,
      gap_count:g.spans.length,gap_minutes:g.spans.reduce((s,[u,v])=>s+1+(v-u)/60,0),gap_ka:g.ka,gap_rate_m_s:g.rate??null,
      gap_changes:g.changes,gap_change_m:g.range??null,overlap_a_m_s:g.va??null,overlap_b_m_s:g.vb??null,
      phase_difference_ps:g.phase_ps??null,phase_fraction:g.phase??null,speed_spread_m_s:g.speed??null});
    });
    for(const a of result.arcs){
     const r=record.arcs[a.id],items=result.rows.filter(w=>w.arc_id===a.id);
     for(const key of ['checked','passed','screened','gap_qualified'])a[key]=items.filter(z=>z[key]).length;
     a.updates=r.updates;
     for(const [k,key] of ['a','b','kbr'].entries()){
      const [sigma,rho,n]=r.weights[k];
      Object.assign(a,{[key+'_sigma_m_s']:sigma,[key+'_rho']:rho,[key+'_pairs']:n,
       [key+'_even']:r.folds[0]?.[k]??null,[key+'_odd']:r.folds[1]?.[k]??null});
     }
    }
    Object.assign(result,O.summarize(result.rows,o,study));
   }
   comparison.push(...result.summary.map(s=>({model:({fixed:'Fixed',adaptive:'Adaptive',gaps:'Adaptive + gap checks'})[mode]+' · '+multi.labels[field],scope,...s})));
   if(field===p.field&&scope===p.scope&&mode==='gaps')selected=result;
  };
  for(const k of Object.keys(multi.labels))for(const mode of ['fixed','adaptive','gaps'])for(const scope of ['window','arc'])one(k,scope,mode);
  // Sensitivity only. No additional observations or waived ground/range
  // checks. The scale applies to velocity and phase disagreement alone.
  const projection=[1,.5,.1,0].map(f=>{
   const values=data.models.adaptive[p.field].rows,map=new Map(values.map(v=>[v[0],v[7]]));
   const rows=selected.rows.map((src,i)=>{
    const g=map.get(src.key),r={...src};
    if(r.gap_measured&&!r.screened){
     const q=gate(r,{...g,va:f*g.va,vb:f*g.vb,phase:f*g.phase},o,study.selectedDesign);
     r.passed=q.pass;O.score(r,r.formal_fraction,study.rows[i],o,study.selectedDesign);
    }
    return r;
   });
   const {summary,conditionalMet}=O.summarize(rows,o,study);
   return {remaining_fraction:f,...summary[0],minimum_bound:Math.min(...summary.flatMap(r=>[r.target_lower,r.detect_lower])),conditionalMet};
  });
  const nav=navigation(x);
  nav.cadence=[...new Set([1,6,12,24,x.syncHours])].sort((a,b)=>a-b).map(hours=>{
   const q=hours===x.syncHours?nav:navigation({...x,syncHours:hours});
   return {hours,gravity_range_m:q.effects[0].range_m,gravity_position_m:q.effects[0].position_m,
    both_range_m:q.effects[2].range_m,both_position_m:q.effects[2].position_m,both_clock_ns:q.effects[2].clock_ns};
  });
  selected.rows.forEach((r,i)=>Object.assign(r,signature(days.get(r.day),study.rows[i],[]),scale(nav,r.speed_spread_m_s)));
  const keys=['gap_count','gap_measured','gap_qualified','ground_qualified'];
  const counts=Object.fromEntries(keys.map(k=>[k,selected.rows.filter(r=>r[k]).length]));
  const method='GRAIL tracking covariance is estimated by segment using training residuals. Overlap fits use alternating training hours and share initial conditions. Reserved Ka-band rates and range changes check relative motion. AFS geometry is synthetic. The 5σ test uses simulated optical clocks and an assumed velocity calibration.';
  const orbits={...selected,noise:p.noise,field:p.field,scope:p.scope,digest,counts,projection,nav,method,comparison,measuredReliability:null,
   sources:data.sources,training:data.training,files:data.files};
  return {...study,orbits,method:method+' '+study.method.slice(study.orbits.method.length).trim(),met:false,verdict:'Flight reliability unverified'};
 }
 return {digest,fields,defaults,valid,navigation,scale,signature,gate,audit};
})();
if(typeof module==='object')module.exports=GapAFS;
