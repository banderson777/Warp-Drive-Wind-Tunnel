'use strict';
function CorrectionView(){
 const C=AFSCorrections,$=k=>document.getElementById('cc-'+k);
 const fmt=(x,n=4)=>Number.isFinite(x)?String(+x.toPrecision(n)):'—';
 const add=(el,tag,s='')=>{const n=document.createElement(tag);n.textContent=s;el.append(n);return n;};
 let job=null,data=null;
 const check=LROView($,add,table,fmt,download);
 const fields=[];
 function input(group,k,label,values,min,max){
  const l=add($(group),'label',label),el=add(l,values?'select':'input');
  el.id='cc-'+k;fields.push(k);
  if(values)for(const [v,name] of values)add(el,'option',name).value=v;
  else Object.assign(el,{type:'number',required:true,min,max,step:'any'});
 }
 const options=(list,u='')=>list.map(v=>[v,v+u]);
 input('orbit','day','UTC start',Array.from({length:7},(_,j)=>[j+1,(j+1)+' Apr 2012 · 00:00']));
 input('orbit','hours','Duration',options([6,12,24],' h'));
 input('orbit','step','Integration step',options([5,10],' s'));
 input('orbit','lat','Latitude · °',null,-90,90);
 input('orbit','lon','East longitude · °',null,-180,180);
 input('orbit','mask','Elevation mask · °',null,0,90);
 input('orbit','count','Simulated relays',options([12,24,36]));
 input('budget','field','Clock model',[['grgm1200a','GRGM1200A · 180'],['grgm900c','GRGM900C · 90'],['sphere','Spherical Moon']]);
 input('budget','order','Trace method',C.methods.map((m,i)=>[i,m]));
 input('budget','interval','Update interval',options(C.intervals,' s'));
 input('bounds','phase_ps','Phase · ps',null,0,1e6);
 input('bounds','rate_e15','Fractional rate · 10⁻¹⁵',null,0,1e6);
 input('bounds','orbit_mm','Orbit along link · mm',null,0,1e6);
 const R=AFSReality;
 const labels={orbit_mm:'Orbit σ/axis · mm',sync_ps:'Clock sync σ · ps',white_e15:'Allan σ at 1 s · 10⁻¹⁵',
  walk_e15:'Frequency walk at 1 s · 10⁻¹⁵',tracking_mm:'Zenith tracking σ · mm',multipath_mm:'Multipath σ · mm',
  correlation_h:'Orbit & sync correlation · h',latency_s:'Latency · s',jitter_s:'Jitter σ · s',loss_pct:'Loss · %',valid_s:'Expiry · s',trials:'Trials',seed:'Random seed'};
 for(const [key,label] of Object.entries(labels)){
  const l=add($(Object.hasOwn(R.profiles.baseline,key)||key==='correlation_h'?'errors':'delivery'),'label',label);
  const el=add(l,'input'),[min,max,int]=R.limits[key]||[0,1e7];
  Object.assign(el,{id:'cc-n-'+key,type:'number',min,max,step:int?1:'any',required:true});
 }
 function profileMode(){
  const mode=$('profile').value;
  $('noise').disabled=$('noise').hidden=mode==='off';
  $('assumptions').textContent=mode==='baseline'?'Orbit and synchronization errors use scales from the LANS simulation study. Delivery and oscillator settings are illustrative.':
   mode==='custom'?'Enter one standard deviation for each error source.':'This is a hypothetical engineering target. It assumes much tighter orbit tracking, time transfer and ranging.';
 }
 function fillNoise(noise){
  const values=noise||R.defaults;
  for(const k of Object.keys(labels))$('n-'+k).value=values[k];
  $('profile').value=!noise?'off':Object.keys(R.profiles).find(k=>Object.entries(R.profiles[k]).every(([a,b])=>noise[a]===b))||'custom';
  profileMode();
 }
 $('profile').onchange=()=>{
  const preset=R.profiles[$('profile').value];
  if(preset)for(const [k,v] of Object.entries(preset))$('n-'+k).value=v;
  profileMode();
 };
 $('errors').oninput=e=>{if(e.target.id!=='cc-n-correlation_h'){$('profile').value='custom';profileMode();}};
 const G=AFSRanging,trackingLabels={spacing:'Track every · s',ground_mm:'Radio σ · mm',cross_mm:'Crosslink σ · mm',
  laser:'Laser stations',laser_mm:'Laser σ · mm',return_pct:'Laser returns · %',bias_pct:'Bias σ · % of range σ'};
 for(const [k,name] of Object.entries(trackingLabels)){
  const l=add($('ranging'),'label',name),options=k==='spacing'?[60,120,300,600]:k==='laser'?['earth','lunar']:null;
  const el=add(l,options?'select':'input');el.id='cc-g-'+k;
  if(options)for(const v of options)add(el,'option',v==='earth'?'Earth':v==='lunar'?'Lunar surface':v).value=v;
  else Object.assign(el,{type:'number',required:true,min:k.endsWith('pct')?0:.01,max:k.endsWith('pct')?100:1e6,step:'any'});
 }
 const S=AFSSpace;
 const spaceLabels={reach_km:'Optical reach · km',availability_pct:'Optical returns · %',terminals:'Terminals per craft',acquire_s:'Lock time · s',cal_mm:'Calibration σ · mm',common_mm:'Shared orbit σ · mm'};
 for(const [k,label] of Object.entries(spaceLabels)){
  const [min,max,int]=S.limits[k];
  Object.assign(add(add($('space-fields'),'label',label),'input'),{id:'cc-s-'+k,type:'number',required:true,min,max,step:int?1:'any'});
 }
 $('network').onchange=()=>{
  const mode=$('network').value,space=mode==='space';
  $('sensors').disabled=$('sensors').hidden=mode==='off';
  $('space-input').disabled=$('space-input').hidden=!space;
  $('g-laser').disabled=space;
  if(space)$('g-laser').value='earth';
 };
 function fillTracking(p,space){
  for(const k of Object.keys(spaceLabels))$('s-'+k).value=(space||S.defaults)[k];
  for(const k of Object.keys(trackingLabels))$('g-'+k).value=(p||G.defaults)[k];
  $('network').value=space?'space':p?'on':'off';$('network').onchange();
 }
 function spacecraft(d){
  const science=d.lro,rows=science.series,last=rows.at(-1),alt=rows.map(v=>v.altitude_km);
  $('kernel').href=science.kernel;
  $('lro-read').textContent='LRO altitude ranged from '+fmt(Math.min(...alt))+' to '+fmt(Math.max(...alt))+
   ' km. Over '+d.config.hours+' h the modeled gravity term reached '+fmt(last.gravity_ns,6)+' ns and motion contributed '+fmt(last.kinetic_ns,6)+
   ' ns. The peak clock difference between gravity models was '+fmt(science.peak_difference_ps)+' ps ('+fmt(science.peak_difference_ps*.299792458)+' mm of one-way light travel).';
  const f=d.experiment?.tracking,space=f?.space;
  $('space-results').hidden=!space;if(!space)return;
  const {designs,links}=space,base=f.summary[0],perfect=f.summary.at(-1);
  const rate=x=>x==null?'—':x.toFixed(2)+'%',mm=x=>x==null?'—':fmt(1000*x);
  const passes=v=>v.cm_pass&&v.cross_ranges>0;
  const flight=designs.filter(s=>['ka','code'].includes(s.id)),only=designs.filter(v=>v.mask===2);
  $('space-title').textContent=!base.archive_scheduled||!base.fixes?'Insufficient geometry or updates for a verdict':
   base.cm_pass?'The starting orbit already meets the 1 cm criterion':
   flight.some(passes)?'A published benchmark scale meets the simulated 1 cm target':
   only.some(passes)?'Only finer crosslinks meet 1 cm without Earth support':
   designs.some(passes)?'The 1 cm target requires Earth support in this run':'No tested crosslink meets the 1 cm target';
  $('space-context').textContent='Clock updates every '+d.config.interval+' s · '+d.config.noise.trials+' trials · '+d.config.noise.orbit_mm+
   ' mm independent and '+d.config.space.common_mm+' mm shared orbit uncertainty per axis. Each pair compares spacecraft alone with the same crosslinks plus Earth radio and laser ranges.';
  const view=designs.slice().sort((a,b)=>b.range_mm-a.range_mm||a.id.localeCompare(b.id)||a.mask-b.mask);
  table('space-table',['Technology','Input scale','Range σ · mm','Earth support','3D P95 · mm','Within 1 cm','Archive ≤1 cm','Result'],
   view.map(v=>[v.technology,v.evidence,v.range_mm,v.mask===2?'None':'Radio + laser',mm(v.p95_m),rate(v.cm_pct),rate(v.archive_cm_pct),
    !v.cross_ranges?'No links':!v.archive_scheduled?'No geometry':v.cm_pass?'Pass':'Miss']));
  $('space-table').querySelectorAll('tbody tr').forEach((tr,i)=>tr.lastElementChild.className=passes(view[i])?'cc-yes':'cc-no');
  $('space-note').textContent='Within 1 cm without tracking · '+rate(base.cm_pct)+'   /   With perfect orbits · '+rate(perfect.cm_pct)+
   '. Each trial had '+links.optical+' optical returns from '+links.cross+' candidate crosslink opportunities. No lunar surface lasers were used.';
 }
 $('space-csv').onclick=()=>download('technology',data.experiment.tracking.space.designs);
 $('lro-csv').onclick=()=>download('lro-gravity',data.lro.series);
 $('lro-plot').onclick=()=>{$('metric').selectedIndex=5;jump(data.lro.series.map(v=>Math.abs(v.field_difference_ps)));$('chart').scrollIntoView({block:'center'});};
 $('space-save').onclick=()=>$('save').click();
 for(const [k,interval] of [['short',120],['long',300]])$(k).onclick=()=>{
  open({...data.config,interval});$('status').scrollIntoView({block:'center'});
 };
 for(const id of ['base','precision','frontier'])$(id).onclick=()=>{
  const preset=$('network').value==='space'?S.preset(id,R,G):G.preset(id,R);
  clear();fillNoise(preset.noise);fillTracking(preset.tracking,preset.space);
  $('status').textContent='Design loaded. Calculate to compare tracking options.';
 };
 function networkResults(d){
  const results=d.experiment?.tracking;
  $('fusion').hidden=!results;if(!results)return;
  const {totals,summary}=results,all=summary.find(s=>s.mask===7),base=summary[0],ideal=summary.at(-1);
  const pct=x=>x==null?'—':x.toFixed(2)+'%',metres=x=>x==null?'—':fmt(x)+' m';
  const pass=s=>!s.archive_scheduled?'No geometry':s.cm_pass?'Both':s.meter_pass?'1 m':'Neither';
  $('find').textContent=(results.space?'Custom optical design · ':'')+(!all.archive_scheduled?'No archive-assisted reference fixes':!all.fixes?'No usable AFS corrections':
   all.cm_pass?'Combined tracking meets both targets':all.meter_pass?'Combined tracking meets the meter target':'Combined tracking misses both targets');
  const cards=$('benefit');cards.replaceChildren();
  function card(label,value,note){
   const box=add(cards,'div');add(box,'span',label);add(box,'strong',value);add(box,'span',note);
  }
  card('Orbit RMS per axis',metres(all.axis_rms_m),'Without tracking '+metres(base.axis_rms_m));
  card('3D position error · P95',metres(all.p95_m),'Without tracking '+metres(base.p95_m));
  card('Within 1 meter',pct(all.meter_pct),'With archive '+pct(all.archive_meter_pct));
  card('Within 1 centimeter',pct(all.cm_pct),'With archive '+pct(all.archive_cm_pct));
  const best=summary.filter(s=>s.mask&&s.mask<8).sort((a,b)=>a.p95_m-b.p95_m)[0];
  $('conclusion').textContent=all.fixes?'At '+d.config.interval+' s between clock updates, the lowest P95 came from '+best.network+
   ' ('+metres(best.p95_m)+'). Removing orbit error entirely gave '+metres(ideal.p95_m)+
   ' with the same clocks, range noise and delivery history. '+(ideal.meter_pass?'':all.archive_scheduled?'Clock, receiver and delivery errors alone prevent meter accuracy in this run.':''):
   'Check satellite visibility, message expiry and delivery settings.';
  table('networks',['Tracking','Orbit RMS · m','Orbit effect P95 · m','3D P95 · m','Clock P95 · ps','Within 1 m','Within 1 cm','Pass'],
   summary.map(s=>[s.network,s.axis_rms_m,s.orbit_p95_m,s.p95_m,s.clock_p95_ps,pct(s.meter_pct),pct(s.cm_pct),pass(s)]),summary.indexOf(all));
  $('opportunities').textContent='Each trial used '+totals.ground+' ground ranges, '+totals.cross+' inter-satellite ranges and '+totals.laser+
    ' laser returns across '+results.samples.length+' tracking epochs. The orbit effect column isolates the position error from the remaining orbit uncertainty.';
 }
 $('inspect').onclick=()=>{$('metric').selectedIndex=4;$('worst').click();$('chart').scrollIntoView({block:'center'});};
 $('study').onclick=()=>$('save').click();$('data').onclick=()=>$('json').click();
 for(const [id,key] of [['networkcsv','summary'],['orbitcsv','samples'],['fixcsv','trace']])
  $(id).onclick=()=>download('ranging-'+key,data.experiment.tracking[key]);
 function simulation(d){
  const e=d.experiment;$('real').hidden=!e;if(!e)return;
  const p=d.config,s=e.selected,instant=e.instant;
  const rate=x=>x===null?'—':x.toFixed(2)+'%',period=x=>x===null?'none':x+' s';
  $('real-title').textContent=(e.tracking?'Without tracking · ':'Simulated navigation · ')+C.methods[p.order]+' every '+p.interval+' s · '+p.noise.trials+' trials';
  $('cards').replaceChildren();
  const card=(heading,value,pass)=>{
   const box=add($('cards'),'div');add(box,'span',heading);
   add(box,'strong',value);if(pass!=null)add(box,'span',!s.archived_epochs?'No archived geometry':pass?'Meets 95% criterion':'Below 95% criterion').className=pass?'cc-met':'cc-missed';
  };
  card('Within 1 meter',rate(s.meter_pct),s.meter_pass);
  card('Within 1 centimeter',rate(s.cm_pct),s.cm_pass);
  card('3D error · P95',s.p95_m===null?'—':fmt(s.p95_m)+' m');
  card('Fix availability',rate(s.availability_pct));
  const conclusion=!s.archived_epochs?'No archived trajectory contributed to a valid reference fix.':
   !e.max_meter_s?'No tested interval met either target.':
   'The longest passing interval was '+period(e.max_meter_s)+' for 1 m'+(e.max_cm_s?' and '+period(e.max_cm_s)+' for 1 cm.':'. No interval met the centimeter target.');
  $('verdict').textContent=conclusion+' '+s.valid+' of '+s.epochs+' samples yielded fixes. '+s.archived_valid+' included an archived trajectory. '+
   'The lowest individual trial success rates were '+rate(s.worst_trial_meter_pct)+' for 1 m and '+rate(s.worst_trial_cm_pct)+' for 1 cm.';
  const names={relativity:'Relativity after correction',clock:'Transmitter clock',orbit:'Orbit error',receiver:'Receiver & multipath'};
  const scale=Math.max(1e-15,...Object.values(e.components_p95_m));
  $('bars').replaceChildren();
  for(const [key,value] of Object.entries(e.components_p95_m)){
   const bar=add($('bars'),'div');add(bar,'span',names[key]);
   add(add(bar,'div'),'i').style.width=100*value/scale+'%';
   add(bar,'strong',value==null?'—':fmt(value)+' m');
  }
  $('delays').textContent='With instant, lossless delivery, P95 was '+fmt(instant.p95_m)+' m and availability was '+rate(instant.availability_pct)+
   '. With the selected delivery settings, '+s.lost+' of '+s.issued+' updates were lost and '+s.missing_update+' samples had no current message. P95 message age was '+fmt(s.p95_age_s)+' s. Absolute receiver timing error at P95 was '+fmt(s.receiver_p95_ps)+' ps.';
  table('comparison',['Interval · s','Availability','P95 · m','Peak · m','Within 1 m','Within 1 cm','Archive ≤1 m','Archive ≤1 cm','Age P95 · s'],
   e.sweep.map(v=>[v.interval_s,rate(v.availability_pct),v.p95_m,v.peak_m,rate(v.meter_pct),rate(v.cm_pct),rate(v.archive_meter_pct),rate(v.archive_cm_pct),v.p95_age_s]),e.sweep.indexOf(s));
 }
 function table(k,head,rows,active=-1){
  $(k).replaceChildren();
  const tbl=add($(k),'table'),headers=add(add(tbl,'thead'),'tr'),body=add(tbl,'tbody');
  for(const label of head)add(headers,'th',label).scope='col';
  rows.forEach((row,i)=>{
   const tr=add(body,'tr');if(i===active)tr.className='cc-active';
   for(const x of row)add(tr,'td',typeof x==='string'?x:fmt(x,5));
  });
 }
 function plot(){
  if(!data)return;
  const index=+$('cursor').value,trace=data.traces[$('craft').selectedIndex],r=trace[index],fix=data.timeline[index];
  const metric=$('metric').selectedIndex;
  const trial=data.experiment?.trace;
  const series=metric===5?[data.lro.series.map(v=>v.field_difference_ps)]:metric===4?['all_m','no_tracking_m'].map(k=>data.experiment.tracking.trace.map(v=>v[k])):metric===3?[trial,data.timeline].map(rows=>rows.map(v=>v.position_m===null?null:v.position_m*1000)):metric===0?[trace.map(a=>a.residual_ps)]:metric===1?[trace.map(a=>a.gravity_ps/1000),trace.map(a=>a.motion_ps/1000)]:
   ['position_m','position_bound_m'].map(k=>data.timeline.map(a=>a[k]===null?null:a[k]*1000));
  $('legend').textContent=['Mint · residual after correction','Mint · gravity    /    Gold · motion','Mint · 3D error    /    Gold · with uncertainty','Mint · noisy trial 1    /    Gold · reference','Mint · combined tracking    /    Gold · no tracking','LRO clock · GRGM1200A minus spherical Moon'][metric];
  const c=$('chart'),w=Math.max(210,c.clientWidth),h=236;
  c.width=w*2;c.height=h*2;
  const ctx=c.getContext('2d');ctx.scale(2,2);
  const a=series.flat().filter(Number.isFinite),lo=Math.min(0,...a),hi=Math.max(0,...a)||(!lo?1:0);
  const X=i=>66+i*(w-80)/(trace.length-1),Y=v=>14+(hi-v)/(hi-lo)*(h-44);
  ctx.font='11px system-ui';ctx.fillStyle='#afc7dc';
  for(let j=0;j<=4;j++){
   const v=lo+(hi-lo)*j/4;
   ctx.fillText(fmt(v,3),4,Y(v)+4);ctx.fillStyle='#1f3a50';ctx.fillRect(66,Y(v),w-80,1);ctx.fillStyle='#afc7dc';
   if(j%2===0)ctx.fillText(data.config.hours*j/4+'h',X((trace.length-1)*j/4)-10,h-9);
  }
  series.forEach((line,j)=>{
   ctx.strokeStyle=j?'#ffc677':'#83efd9';ctx.lineWidth=1.25;ctx.beginPath();
   let gap=true;
   line.forEach((v,i)=>{if(v===null){gap=true;return;}if(gap)ctx.moveTo(X(i),Y(v));else ctx.lineTo(X(i),Y(v));gap=false;});
   ctx.stroke();
  });
  ctx.fillStyle='#ffffff';ctx.fillRect(X(index),10,1,h-36);
  if(metric===5){
   const v=data.lro.series[index];
   $('read').textContent=v.utc+' · LRO · '+fmt(v.altitude_km)+' km altitude · gravity '+fmt(v.gravity_ns,7)+' ns · spherical gravity '+fmt(v.spherical_gravity_ns,7)+' ns · difference '+fmt(v.field_difference_ps,6)+' ps · motion '+fmt(v.kinetic_ns,7)+' ns';
   return;
  }
  if(metric===4){
   const v=data.experiment.tracking.trace[index];
   $('read').textContent=r.utc+' · trial 1 · '+(v.issue_s==null?'No fix':'tracking age '+(v.time_s-v.tracking_s)+' s · message age '+(v.time_s-v.issue_s)+' s · combined '+fmt(v.all_m)+' m · no tracking '+fmt(v.no_tracking_m)+' m · perfect orbit '+fmt(v.perfect_m)+' m');
   return;
  }
  if(metric===3){
   const v=trial[index];
   $('read').textContent=r.utc+' · '+v.status+' · update age '+fmt(v.age_s)+' s · noisy 3D error '+fmt(v.position_m)+' m · receiver time '+fmt(v.receiver_ps)+' ps · clock '+fmt(v.clock_m)+' m · orbit '+fmt(v.orbit_m)+' m · receiver '+fmt(v.receiver_m)+' m · relativistic residual '+fmt(v.relativity_m)+' m';
   return;
  }
  $('read').textContent=r.utc.slice(0,19).replace('T',' ')+' UTC · '+r.spacecraft+(r.visible?' in view':' below mask')+
   ' · age '+fix.age_s+' s · gravity '+fmt(r.gravity_ps/1000,7)+' ns · motion '+fmt(r.motion_ps/1000,7)+' ns · additive clock correction '+
   fmt(r.correction_ps/1000,8)+' ns · residual '+fmt(r.residual_ps)+' ps · path delay '+fmt(r.shapiro_ps)+' ps · '+
   fix.links+' links · '+(fix.position_m===null?'no fix':'3D error '+fmt(fix.position_m*1000)+' mm · receiver bias '+fmt(fix.receiver_ps)+' ps');
 }
 function render(d){
  data=d;$('results').hidden=false;check.render(d);spacecraft(d);networkResults(d);simulation(d);
  const p=d.config,index=d.sweep.findIndex(s=>s.order===p.order&&s.interval_s===p.interval),s=d.sweep[index];
  $('outcome').replaceChildren();
  const coverage=d.fixes+' of '+d.epochs+' epochs yielded a fix. '+d.hybrid+' included an archived trajectory.';
  add($('outcome'),'strong',s.method+' every '+p.interval+' s · '+(!d.hybrid?'Insufficient archived visibility':s.cm_pass?'Meets both sampled targets':s.m_pass?'Meets the meter target only':'Exceeds both targets'));
  add($('outcome'),'p','Peak clock range error on archived trajectories changed from '+fmt(d.raw.archive_peak_m)+' m uncorrected to '+
   fmt(s.archive_peak_m)+' m. '+(d.fixes?'Simulated 3D error at the 95th percentile changed from '+fmt(d.raw.fix_p95_m)+' m to '+fmt(s.fix_p95_m)+' m. The peak with uncertainty was '+fmt(s.fix_bound_m)+' m. ':'')+coverage);
  table('guide',['Prediction','Target','Seconds','mHz','Peak bound · m','Max phase · ps','Max orbit · mm','Max rate · 10⁻¹⁵'],
   d.guidance.map(g=>[g.method,g.target_m===1?'1 m':'1 cm',g.interval_s,g.update_Hz===null?null:g.update_Hz*1000,g.peak_bound_m,g.max_phase_ps,g.max_los_mm,g.max_rate_e15]));
  table('all',['Prediction','Seconds','Archive peak','Archive bound','3D P95','With archive P95','3D peak','3D bound','1 m','1 cm'],
   d.sweep.map(v=>[v.method,v.interval_s,v.archive_peak_m,v.archive_bound_m,v.fix_p95_m,v.hybrid_p95_m,v.fix_peak_m,v.fix_bound_m,
    ...[v.m_pass,v.cm_pass].map(pass=>!d.hybrid?'—':pass?'Pass':'Fail')]),index);
  $('sources').replaceChildren();
  for(const url of [...d.ephemeris.files,d.ephemeris.orientation,...Object.keys(d.gravity)])add(add($('sources'),'div'),'a',url.split('/').at(-1)).href=url;
  $('craft').replaceChildren();
  $('craft').onchange=()=>{if($('metric').selectedIndex>=3){$('metric').selectedIndex=0;plot();}};
  for(const a of d.traces)add($('craft'),'option',a[0].spacecraft);
  $('metric').options[3].disabled=!d.experiment;
  $('metric').options[4].disabled=!d.experiment?.tracking;
  $('metric').selectedIndex=d.experiment?.tracking?4:d.experiment?3:0;
  $('view').textContent=s.method+' · '+s.interval_s+' s';
  $('cursor').max=d.epochs-1;$('cursor').value=p.interval/p.step;$('worst').disabled=!d.fixes;
  $('status').textContent='Completed '+d.epochs+' epochs · '+d.sweep.length+' update tests · '+d.ephemeris.mode;
  plot();
 }
 for(const k of ['cursor','metric','craft'])$(k).oninput=plot;
 function jump(arr){
  $('cursor').value=arr.reduce((best,x,i)=>x>arr[best]?i:best,0);plot();
 }
 $('peak').onclick=()=>{$('metric').selectedIndex=0;jump(data.traces[$('craft').selectedIndex].map(r=>Math.abs(r.residual_ps)));};
 $('worst').onclick=()=>$('metric').selectedIndex===5?$('lro-plot').click():$('metric').selectedIndex===4?jump(data.experiment.tracking.trace.map(r=>r.all_m??-1)):jump(($('metric').selectedIndex===3?data.experiment.trace:data.timeline).map(r=>r.position_m??-1));
 new ResizeObserver(()=>{if(data&&!$('panel').hidden)plot();}).observe($('chart'));
 function clear(){
  job?.terminate();job=null;data=null;$('results').hidden=true;$('cancel').hidden=true;$('run').disabled=false;$('notice').textContent='';
 }
 function open(p){
  clear();$('panel').hidden=false;
  try{
   C.validate(p);
   for(const k of fields)$(k).value=p[k];fillNoise(p.noise);fillTracking(p.tracking,p.space);check.fill(p.validation);
   $('status').textContent='Loading the archived spacecraft ephemerides…';
   const w=job=new Worker('correction-worker.js?v=85');
   $('cancel').hidden=false;$('run').disabled=true;
   w.onerror=e=>{if(w===job){clear();$('status').textContent=e.message||'Could not load the correction study.';}};
   w.onmessage=({data:a})=>{
    if(w!==job)return;
    if(a.progress!=null){$('status').textContent=(p.tracking&&a.progress>=86?'Comparing tracking networks · ':p.noise&&a.progress>=65?'Sampling clock, orbit and receiver errors · ':'Integrating clock rates and testing updates · ')+a.progress+'%';return;}
    clear();if(a.error)$('status').textContent=a.error;else render(a.result);
   };
   w.postMessage(p);
  }catch(e){clear();$('status').textContent=e.message;}
 }
 $('form').oninput=()=>{clear();$('status').textContent='Inputs changed. Calculate to refresh results.';};
 $('step').onchange=()=>{if($('step').value==='5'&&$('hours').value==='24')$('hours').value='12';};
 $('hours').onchange=()=>{if($('hours').value==='24')$('step').value='10';};
 $('form').onsubmit=e=>{
  e.preventDefault();const p={revision:1};for(const k of fields)p[k]=k==='field'?$(k).value:+$(k).value;
  if($('profile').value!=='off')p.noise=Object.fromEntries(Object.keys(labels).map(k=>[k,+$('n-'+k).value]));
  if(p.noise&&$('network').value!=='off')p.tracking=Object.fromEntries(Object.keys(trackingLabels).map(k=>[k,k==='laser'?$('g-'+k).value:+$('g-'+k).value]));
  if(p.tracking&&$('network').value==='space')p.space=Object.fromEntries(Object.keys(spaceLabels).map(k=>[k,+$('s-'+k).value]));
  if(check.active())p.validation=check.read();
  open(p);
 };
 $('cancel').onclick=()=>{clear();$('status').textContent='Calculation stopped.';};
 $('reset').onclick=()=>open(check.active()?LROValidation.preset(C,S,R,G):$('network').value==='space'?{...C.defaults,interval:120,...S.preset('frontier',R,G)}:{...C.defaults,noise:R.defaults,tracking:G.defaults});
 $('full').onclick=()=>$('json').click();
 $('noisecsv').onclick=()=>download('simulated-cadence',data.experiment.sweep);
 $('trialcsv').onclick=()=>download('trials',data.experiment.trials);
 $('samplecsv').onclick=()=>download('first-trial',data.experiment.trace);
 function download(name,rows){
  const keys=name==='lro-rows'?Array.from(new Set(rows.flatMap(Object.keys))):Object.keys(rows[0]);
  EHTView.download('afs-'+name+'.csv',[keys.join(','),...rows.map(r=>keys.map(k=>r[k]).join(','))].join('\r\n'),'text/csv');
 }
 $('json').onclick=()=>EHTView.download('afs-corrections.json',JSON.stringify(data),'application/json');
 $('epochs').onclick=()=>download('fixes',data.timeline);
 $('sweep').onclick=()=>download('sweep',data.sweep);
 $('traces').onclick=()=>download('clocks',data.traces.flat());
 $('save').onclick=()=>document.getElementById('tx-save').click();
 $('share').onclick=()=>{
  if(!Accounts.data||!Accounts.share){$('notice').textContent='Sign in to share by research ID or export the results as JSON.';return;}
  document.getElementById('tx-share').click();
 };
 return {open,hide(){clear();$('panel').hidden=true;},shown:()=>!$('panel').hidden,
  snapshot:()=>data?{corrections:data.config}:{},summary:()=>data?.config.validation?'LRO tracking · 2 Apr 2012 · '+(data.config.validation.pass?'pass '+data.config.validation.pass:'all passes')+' · '+data.config.validation.stress+' · '+data.config.interval+' s':data?(data.config.space?'AFS space ranging · ':'AFS clock corrections · ')+data.config.day+' Apr 2012 · '+C.methods[data.config.order]+' · '+data.config.interval+' s'+(data.experiment?.tracking?' · combined tracking P95 '+fmt(data.experiment.tracking.summary.find(s=>s.mask===7).p95_m)+' m':data.experiment?' · '+data.config.noise.trials+' trials · P95 '+fmt(data.experiment.selected.p95_m)+' m':''):''};
}
