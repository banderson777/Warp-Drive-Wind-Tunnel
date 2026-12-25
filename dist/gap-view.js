'use strict';
function GapView({$,txt,table,add,span,pick,csv,num}){
 const el=k=>$('gap-'+k),say=(k,s)=>txt('gap-'+k,s),fmt=v=>Number.isFinite(v)?num(v,4):'—';
 const pct=x=>(100*x).toFixed(2)+'%';
 let current=null;
 function fill(m){
  current=null;
  el('input').hidden=el('results').hidden=!m?.afs;
  el('fields').replaceChildren();
  if(!m?.afs)return;
  for(const [k,[title,min,max]] of Object.entries(GapAFS.fields)){
   const c=add(add(el('fields'),'label',title),'input','');
   Object.assign(c,{type:'number',min,max,step:['nodes','syncHours'].includes(k)?'1':'any',required:true,id:'ot-gap-'+k,value:m.afs[k]});
  }
 }
 function settings(){
  const afs=Object.fromEntries(Object.keys(GapAFS.fields).map(k=>[k,+el(k).value]));
  return {digest:GapAFS.digest,noise:'adaptive',afs};
 }
 function render(t,list){
  const {counts:c,nav}=t;
  say('note',c.ground_qualified+' windows qualify with ground checks. '+c.gap_measured+' additional windows have enough reserved ranging data and overlap estimates for testing. '+c.gap_qualified+' of those qualify. Gaps require at least ten consecutive one-minute samples with neither spacecraft tracked from the ground within 60 seconds.');
  table('gap-sensitivity',['Remaining disagreement','Qualify','5σ detections','Detection lower bound','Minimum bound'],
   t.projection.map(a=>[pct(a.remaining_fraction),a.screened,pct(a.detect_rate),pct(a.detect_lower),pct(a.minimum_bound)]));
  for(const [key,test] of [['good',r=>r.gap_qualified],['bad',r=>r.gap_measured&&!r.gap_qualified]]){
   const r=t.rows.find(test);
   el(key).disabled=!r;
   el(key).onclick=()=>{pick(list.find(a=>a.key===r.key));el('window').scrollIntoView({block:'start'});};
  }
  table('gap-cadence',['Update interval','Gravity omitted · range m','Both omitted · range m','Both omitted · position m','Both omitted · receiver ns'],
   nav.cadence.map(v=>[v.hours+' h',fmt(v.gravity_range_m),fmt(v.both_range_m),fmt(v.both_position_m),fmt(v.both_clock_ns)]));
  el('updates').onclick=()=>csv('afs-update-intervals',nav.cadence);
  el('rows').onclick=()=>csv('grail-velocity-checks',t.rows);
  el('projection').onclick=()=>csv('overlap-sensitivity',t.projection);
 }
 function inspect(study,r,arc){
  const t=study.orbits,nav=t.nav,a=t.arcs[r.arc_id],p=study.settings.optical.multiday,x=p.afs;
  say('window',span(arc)+' · '+r.gap_count+' ground gaps · '+fmt(r.gap_minutes)+' minutes in gaps');
  el('cards').replaceChildren();
  for(const [k,y] of [['Gravity RMS · ps',r.gravity_ps],['Motion RMS · ps',r.motion_ps],['Distinct gravity · ps',r.distinct_gravity_ps],['Overlap phase spread · ps',r.phase_difference_ps]])
   add(add(el('cards'),'div',k),'strong',fmt(y));
  say('scenario',x.nodes+' simulated satellites near '+x.altitude+' km altitude · '+x.latitude+'° latitude, '+x.longitude+'° longitude · '+x.syncHours+' h between clock updates · '+nav.fixes+' / '+nav.rows.length+' fixes. Receiver gravity is '+fmt(nav.receiver_g)+' m/s².');
  const labels=['Gravity omitted','Motion omitted','Both omitted','Both corrected · speed uncertainty'];
  table('gap-nav',['Clock model','Transmitter ns','Range m','3D position m','Receiver ns'],nav.effects.map((e,i)=>[labels[i],
   ...(i===3?[r.afs_tx_ns,r.afs_range_m,r.afs_position_m,r.afs_clock_ns]:[e.tx_clock_ns,e.range_m,e.position_m,e.clock_ns]).map(fmt)]));
  say('speed',r.speed_spread_m_s==null?'No paired overlap estimate for this window. The corrected case is unavailable.':
   'For this sensitivity test, each AFS transmitter inherits the selected window’s RMS speed disagreement of '+fmt(r.speed_spread_m_s)+' m/s as an assumed 1σ error. The simulation uses this assumption because GRAIL did not transmit AFS.');
  el('afs').onclick=()=>csv('afs-clock-effects',nav.rows.map(({residual_position_m,residual_clock_ns,...v})=>({...v,
   assumed_speed_m_s:r.speed_spread_m_s,corrected_position_m:v.fix&&r.speed_spread_m_s!=null?residual_position_m*r.speed_spread_m_s:null,
   corrected_clock_ns:v.fix&&r.speed_spread_m_s!=null?residual_clock_ns*r.speed_spread_m_s:null})));
  table('gap-weights',['Training channel','σ m/s','Lag ρ','Pairs','Even / odd samples'],['a','b','kbr'].map((k,i)=>[
   ['S-band A','S-band B','Ka-band'][i],fmt(a[k+'_sigma_m_s']),fmt(a[k+'_rho']),a[k+'_pairs'],(a[k+'_even']??'—')+' / '+(a[k+'_odd']??'—')]));
  table('gap-checks',['Gap check','RMS','Limit'],[
   ['Ka rate · m/s ('+r.gap_ka+')',fmt(r.gap_rate_m_s),p.link],['Range change · m ('+r.gap_changes+')',fmt(r.gap_change_m),x.changeLimit],
   ['3D velocity A · m/s',fmt(r.overlap_a_m_s),x.speedLimit],['3D velocity B · m/s',fmt(r.overlap_b_m_s),x.speedLimit],
   ['Kinetic phase disagreement',r.phase_fraction==null?'—':pct(r.phase_fraction),pct(study.selectedDesign.sigma/study.settings.optical.reconstruction.inflation)]]);
  say('decision',r.boundary?'A maneuver buffer or fit boundary interrupts this window.':r.ground_qualified?'Ground checks qualify this window. The gap checks are diagnostic.':
   r.gap_qualified?'This window gains conditional calibration through the gap checks.':r.ground_enough?'Ground validation failed. A gap check cannot replace a failed ground test.':
   r.gap_measured?'A residual, velocity or phase check failed. The forecast keeps the free velocity fit.':'Insufficient gap measurements or overlapping fits. The forecast keeps the free velocity fit.');
  current=null;el('clocks').disabled=true;
  const canvas=el('chart');canvas.getContext('2d').clearRect(0,0,canvas.width,canvas.height);
 }
 function draw(rows){
  current=rows;el('clocks').disabled=false;
  el('clocks').onclick=()=>csv('differential-clock-signatures',rows);
  const c=el('chart'),ctx=c.getContext('2d'),w=c.width=Math.max(280,Math.round(c.clientWidth)),h=c.height;
  ctx.fillStyle='#071824';ctx.fillRect(0,0,w,h);
  const x=i=>12+(w-24)*i/(rows.length-1);
  ctx.font='12px system-ui';
  for(const [mid,keys] of [[61,['gravity_ps','motion_ps']],[165,['distinct_gravity_ps']]]){
   const range=Math.max(1e-15,...rows.flatMap(r=>keys.map(k=>Math.abs(r[k]))));
   ctx.fillStyle='#203c50';
   rows.forEach((r,i)=>{if(r.gap)ctx.fillRect(x(i),mid-37,Math.ceil(x(1)-x(0)),74);});
   ctx.fillStyle='#527384';ctx.fillRect(12,mid,w-24,1);
   keys.forEach((k,j)=>{
    ctx.fillStyle=ctx.strokeStyle=j?'#ffc266':'#6ce8d6';
    ctx.fillText(j?'Motion':keys.length===2?'Gravity':'Distinct gravity',12+65*j,mid-43);
    ctx.beginPath();ctx.setLineDash(j?[5,4]:[]);
    rows.forEach((v,i)=>ctx.lineTo(x(i),mid-35*v[k]/range));ctx.lineWidth=j?1.5:2.5;ctx.stroke();
   });
   ctx.fillStyle='#ccdce8';ctx.textAlign='right';ctx.fillText('±'+fmt(range)+' ps',w-12,mid-43);ctx.textAlign='left';
  }
  ctx.fillText('0 min',12,h-7);ctx.textAlign='right';ctx.fillText(rows.at(-1).elapsed_min+' min',w-12,h-7);
 }
 new ResizeObserver(()=>{if(current&&el('chart').clientWidth)draw(current);}).observe(el('chart'));
 return {fill,settings,render,inspect,draw};
}
