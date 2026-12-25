'use strict';
function FlightView(){
 const $=k=>document.getElementById('fl-'+k),D=FlightLab.defaults;
 const add=(parent,tag,text)=>{const n=document.createElement(tag);n.textContent=text;parent.append(n);return n;};
 const fmt=(v,n=4)=>Number.isFinite(v)?String(+v.toPrecision(n)):'—';
 const colors=['#79ead4','#ffbf78','#b5a0fc'];
 let active=null,job=null,points=[];
 const atLead='Only complete forecasts enter the RMS. Each starts from the archived position and velocity. Errors are relative to the reconstructed orbit.';
 const plots=[
  ['Position error','m',{orbit_error_m:'GRGM',point_error_m:'Spherical'},atLead],
  ['Radial error','m',{radial_error_m:'Predicted − archive'},'Positive values point away from the lunar center. '+atLead],
  ['Velocity error','mm/s',{velocity_error_mm_s:'GRGM'},atLead],
  ['Navigation timing bound','ns',{range_time_bound_ns:'Position error / c'},'Upper bound on one-way geometric delay error due to orbit position alone. This excludes clock, receiver and link errors.'],
  ['Local gravity','m/s²',{gravity_m_s2:'Modeled magnitude'},'Modeled lunar acceleration plus differential Earth and Sun tides at the reconstructed state.'],
  ['Range acceleration','µm/s²',{measured_accel_um_s2:'Ka-band',modeled_accel_um_s2:'GRGM',point_accel_um_s2:'Spherical'},'Measured and predicted relative acceleration along the inter-spacecraft link, including the changing direction of the link.'],
  ['Acceleration residual','µm/s²',{accel_residual_um_s2:'Ka-band − GRGM',point_accel_residual_um_s2:'Ka-band − spherical'},'Both models use the same GRAIL A and B states. Compare the remaining acceleration after accounting for lunar harmonics.'],
  ['Range rate','m/s',{measured_rate_m_s:'Ka-band',modeled_rate_m_s:'Orbit geometry'},'The reconstructed range rate is the relative velocity projected along the link. Close matches overlap.'],
  ['Range rate residual','µm/s',{range_rate_residual_um_s:'Ka-band − geometry'},'Measured minus reconstructed range rate at matched epochs.'],
  ['Light-time residual','ns',{range_time_residual_ns:'Ka-band − geometry'},'Difference between measured and reconstructed range changes divided by c. Each clean arc starts at an arbitrary range bias.'],
  ['Clock change A − B','ns',{observed_ab_ns:'CLK1B estimate',model_ab_ns:'Gravity + motion'},'Change since each arc began. The processed clock estimates include hardware drift and modeled relativity.'],
  ['Detrended clocks','ns',{detrended_observed_ab_ns:'CLK1B estimate',detrended_model_ab_ns:'Gravity + motion'},'Both traces lose a fitted offset and slope per arc of at least four samples. The residual includes instrumental and processing effects.'],
  ['Proper time model','ns',{gravity_ab_ns:'Gravity',motion_ab_ns:'Motion',model_ab_ns:'Total'},'Integrated model terms for A minus B, reset at the start of each clock arc. Compare the scale with the detrended clock estimates.'],
  ['Clock separation','ns',{after_motion_ns:'Code minus motion',gravity_signature_ns:'Predicted gravity'},'Both series have the selected drift removed. The code trace also contains clock noise and unmodeled delays.'],
  ['Separate gravity and motion','ps',{gravity_signature_ns:'Gravity',kinetic_signature_ns:'Motion',independent_gravity_ns:'Gravity beyond motion'},'The third trace is the part of the gravity model that cannot be reproduced by a scaled motion term.'],
  ['AFS position · gravity alone','mm',{afs_position_m:'Position shift',afs_link_m:'Half clock difference × c'},'Modeled gravity accumulated from each arc start. This isolates the simulated effect of omitting the gravitational correction.'],
  ['AFS position · raw replay','m',{before_position_m:'Before gravity correction',after_position_m:'After correction'},'The paired code replay removes drift and motion in both cases. The remaining error includes instrument noise.'],
  ['AFS receiver time','ns',{before_time_ns:'Before correction',after_time_ns:'After correction',afs_time_ns:'Gravity alone'},'Clock bias in the simulated solution. No fix is plotted where fewer than four links are visible or PDOP exceeds 100.'],
  ['S-band clock change','ns',{observed_ab_ns:'Code A − B',model_ab_ns:'Gravity + motion'},'Cumulative clock offset relative to each arc start, with hardware frequency drift retained.'],
  ['AFS geometry','',{visible:'Visible',pdop:'PDOP'},'Higher PDOP increases sensitivity to range errors. Satellite IDs 1 and 2 carry the injected clock error.'],
  ['Time tag support','s',{clock_tag_age_a_s:'A',clock_tag_age_b_s:'B'},'Distance to nearby CLK1A correlations used to timestamp the raw observations. Endpoints use the closest available offset.'],
  ['Motion removed · independent test','ns',{motion_projected_code_ns:'Projected code',independent_gravity_ns:'Remaining gravity'},'Both series exclude the part that follows the modeled motion term. Other clock and instrument effects remain.']
 ];
 function draw(){
  if(!active||$('results').hidden)return;
  const ix=+$('plot').value,[,unit,series,note]=plots[ix],keys=Object.keys(series);
  const canvas=$('chart'),w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!points.length)return;
  const factor=ix===14||ix===15?1000:1;
  const cursor=points[+$('time').value],dpr=window.devicePixelRatio||1;
  canvas.width=w*dpr;canvas.height=h*dpr;
  const ctx=canvas.getContext('2d');ctx.scale(dpr,dpr);
  $('utc').textContent=cursor.utc.slice(11,23)+' UTC';
  $('values').replaceChildren();
  keys.forEach((k,j)=>add($('values'),'span',series[k]+'  '+fmt(cursor[k]==null?null:cursor[k]*factor,8)+' '+unit).style.color=colors[j]);
  const vals=keys.flatMap(k=>points.map(p=>p[k]).filter(Number.isFinite));
  $('note').textContent=vals.length?note:'No matching valid samples for this quantity. Try another interval.';
  if(!vals.length)return;
  const low=Math.min(...vals),high=Math.max(...vals),pad=(high-low||1)*.08;
  const x=p=>68+(w-90)*(p.elapsed_s-points[0].elapsed_s)/(points.at(-1).elapsed_s-points[0].elapsed_s||1);
  const y=v=>14+(h-46)*(high+pad-v)/(high-low+2*pad);
  ctx.font='11px monospace';ctx.fillStyle='#aac2dc';ctx.textAlign='right';
  for(let i=0;i<=4;i++){
   const v=low-pad+(high-low+2*pad)*i/4;
   ctx.fillText(fmt(v*factor,3),62,y(v)+4);ctx.fillStyle='#20364c';ctx.fillRect(68,y(v),w-90,1);ctx.fillStyle='#aac2dc';
  }
  const ticks=Math.min(points.length-1,Math.max(1,Math.floor((w-95)/90)));
  ctx.textAlign='center';
  for(let i=0;i<=ticks;i++){
   const p=points[Math.round(i*(points.length-1)/(ticks||1))];ctx.fillText(p.utc.slice(11,16),x(p),h-8);
  }
  keys.forEach((k,j)=>{
   ctx.strokeStyle=ctx.fillStyle=colors[j];ctx.lineWidth=1.7;
   ctx.setLineDash(j===1?[5,3]:[]);ctx.beginPath();let last;
   for(const p of points){
    if(!Number.isFinite(p[k])){last=null;continue;}
    if(last&&last.segment===p.segment&&(ix<5||(ix>=10?last.clock_arc===p.clock_arc:last.kbr_arc===p.kbr_arc)))ctx.lineTo(x(p),y(p[k]));
    else{ctx.moveTo(x(p),y(p[k]));ctx.fillRect(x(p)-1,y(p[k])-1,2,2);}
    last=p;
   }
   ctx.stroke();
   if(Number.isFinite(cursor[k])){ctx.beginPath();ctx.arc(x(cursor),y(cursor[k]),4,0,Math.PI*2);ctx.fill();}
  });
  ctx.fillStyle='#d8faff99';ctx.fillRect(x(cursor),10,1,h-38);
 }
 function plot(){
  points=active.rows.filter(r=>+$('plot').value>=4||Math.abs(r.lead_s-active.config.lead*60)<.1);
  $('time').max=Math.max(0,points.length-1);$('time').value=Math.floor(points.length/2);draw();
 }
 $('plot').onchange=plot;$('time').oninput=draw;
 $('chart').onpointermove=e=>{
  if(!points.length)return;
  const target=points[0].elapsed_s+(e.offsetX-68)/($('chart').clientWidth-90)*(points.at(-1).elapsed_s-points[0].elapsed_s);
  $('time').value=points.reduce((n,p,i)=>Math.abs(target-p.elapsed_s)<Math.abs(target-points[n].elapsed_s)?i:n,0);draw();
 };
 new ResizeObserver(draw).observe($('chart'));
 function display(result){
  active=result;
  const {config:p,summary:s,sources}=active,grail=p.mission!=='lro',packet=p.mission==='raw';
  $('results').hidden=false;$('rows').replaceChildren();$('cards').replaceChildren();$('sources').replaceChildren();
  const stats=[['GRGM position','orbit_m','m'],['Spherical position','point_m','m'],['Velocity','velocity_mm_s','mm/s'],['Delay bound','time_bound_ns','ns']];
  $('detection').hidden=$('stream').hidden=!packet;
  if(packet){
   const f=active.isolation;
   $('verdict').textContent=f.retained_percent<1?'Gravity and motion are nearly indistinguishable in this window':'Check clock systematics before interpreting the fitted scale';
   $('fit').textContent='Removing the motion signature leaves '+fmt(f.independent_rms_ns*1000)+' ps RMS of predicted gravity against '+fmt(f.projected_code_rms_ns*1000)+' ps RMS in the tracking data. Gravity and motion correlation is '+fmt(f.gravity_motion_correlation,10)+'.';
   $('scales').textContent='The independent fit retains '+fmt(f.retained_percent)+'% of modeled gravity power. '+(f.retained_percent<1?'The joint scale is unstable and should not be interpreted as a measurement.':'Joint gravity scale '+fmt(f.joint_gravity_scale)+'.')+' With the motion coefficient fixed at 1, the fitted gravity scale is '+fmt(f.scale)+' (approximate 95% interval '+f.ci95_approx.map(v=>fmt(v)).join(' to ')+').';
   $('fixes').textContent=f.n+' paired epochs · '+s.afs_position_m.n+' AFS fixes · '+f.exposed_fixes+' with an affected link. '+(f.exposed_fixes?'Position RMS includes all valid fixes.':'Change the site, mask or time window to observe a clock effect.');
   stats.push(['Gravity after drift removal','gravity_signature_ns','ns'],['Code minus motion','after_motion_ns','ns'],['Clock residual','clock_ns','ns'],['AFS gravity alone','afs_position_m','m'],['AFS receiver time · gravity','afs_time_ns','ns'],['AFS before correction','before_position_m','m'],['AFS after correction','after_position_m','m'],['Receiver time before','before_time_ns','ns'],['Receiver time after','after_time_ns','ns'],['AFS gravity · affected fixes only','affected_position_m','m']);
  }else if(grail)stats.push(['Range rate residual','rate_um_s','µm/s'],['GRGM acceleration residual','acceleration_um_s2','µm/s²'],['Spherical acceleration residual','point_acceleration_um_s2','µm/s²'],['Light-time residual','tracking_ns','ns'],['Detrended clock residual','clock_ns','ns'],['Modeled gravity term','gravity_ns','ns']);
  stats.forEach(([title,key,unit],i)=>{
   const a=s[key],row=add($('rows'),'tr','');
   for(const t of [title+' ('+unit+')',a.n,fmt(a.bias),fmt(a.rms),fmt(a.peak)])add(row,'td',t);
   if((packet?[4,6,9,10]:grail?[0,1,5,8]:[0,1,2,3]).includes(i)){
    const box=add($('cards'),'div',title+' · RMS');add(box,'strong',fmt(a.rms)+' '+unit);
   }
  });
  $('method').textContent='Navigation statistics use '+p.lead+' min endpoints. '+(grail?'Tracking and clock quantities use matched samples at 60 s intervals across '+s.clock_arcs+(s.clock_arcs===1?' clock arc.':' clock arcs.')+' The modeled gravity term is a prediction. CLK1B already includes relativistic modeling.':'LRO has no clock or inter-spacecraft measurements in this comparison.');
  if(packet)$('method').textContent='Orbit errors use full '+p.lead+' minute forecasts. Clock comparisons use matched 60 s samples with drift removed per arc. AFS replay compares the same receiver and constellation with and without the modeled gravity correction.';
  for(const src of sources){
   const block=add($('sources'),'p','');
   for(const url of src.files||[src.url]){
    const a=add(block,'a',url.split('/').at(-1));a.href=url;a.target='_blank';a.rel='noopener';
    block.append(' ');
   }
   block.append(' · '+src.via+(src.device_cache?' · cached on device':'')+' · '+src.records+' records · '+src.excluded+' flagged');
   add(block,'code',(grail?'File':'SPK block manifest')+' SHA-256 · '+src.sha256);
  }
  $('plot').replaceChildren();plots.forEach(([t],i)=>{if(i<5||(packet?i>=13:grail&&i<13))add($('plot'),'option',t).value=i;});
  $('plot').value=packet?13:s.orbit_m.n?0:4;
  status((packet?'GRAIL · Level 0':grail?'GRAIL':'LRO')+' · '+p.day+' · '+s.epochs+' epochs · '+s.arcs+(s.arcs===1?' orbit arc':' orbit arcs')+' · degree '+p.degree+(s.orbit_m.n?'':' · No complete forecast windows.'));
  plot();
 }
 function status(t,error=false){$('status').textContent=t;$('status').style.color=error?'#ffb699':'#9fddda';}
 function stop(){
  job?.terminate();job=null;$('stop').hidden=true;$('run').disabled=$('fresh').disabled=false;
 }
 function reset(){corrections.hide();stop();active=null;points=[];$('results').hidden=true;status('Choose an interval and retrieve the mission data.');}
 function fill(p){
  for(const k of ['day','hour','hours','mission','degree','lead'])$(k).value=p[k];
  const grail=p.mission!=='lro',packet=p.mission==='raw';
  $('raw').disabled=$('raw').hidden=!packet;
  for(const k of Object.keys(RawTiming.params))$(k).value=p[k]??RawTiming.params[k];
  $('day').min=grail?'2012-03-01':'2010-01-02';$('day').max=grail?'2012-12-14':'2026-09-13';
  $('help').textContent=packet?'March 1 – May 29 or August 30 – December 14, 2012. Seven files including two Level 0 science streams. Clock differences come from reciprocal S-band code. AFS reception is simulated.':grail?'March 1 – May 29 or August 30 – December 14, 2012. Retrieves five PDS files per day for orbits, clocks and Ka-band ranging.':'January 2, 2010 – September 13, 2026. Retrieves JPL SPICE orbit data only. Coverage depends on the available kernels.';
  $('fresh').hidden=!grail;
 }
 function read(){
  const p={...D,mission:$('mission').value,day:$('day').value};
  for(const k of ['hour','hours','degree','lead'])p[k]=Number($(k).value);
  if(p.mission==='raw')for(const k of Object.keys(RawTiming.params))p[k]=Number($(k).value);
  return p;
 }
 function launch(p,refresh=false){
  optical.hide();survey.hide();reset();fill(p);
  try{
   FlightLab.validate(p);
   $('run').disabled=$('fresh').disabled=true;$('stop').hidden=false;
   status('Connecting to the archive…');
   const w=job=new Worker('flight-worker.js?v=61');
   w.onerror=e=>{if(w===job){stop();status(e.message||'Unable to load flight comparison.',true);}};
   w.onmessage=({data})=>{
    if(w!==job)return;
    if(data.status)return status(data.status);
    stop();
    if(data.error)return status(data.error,true);
    display(data.result);
   };
   w.postMessage({config:p,refresh});
  }catch(e){stop();status(e.message,true);}
 }
 const survey=SurveyView(p=>{launch(p);show();});
 const optical=OpticalView(),corrections=CorrectionView();
 const openCorrections=p=>{
  reset();optical.hide();survey.clear();show();corrections.open(p);
 };
 const openValidation=()=>openCorrections(LROValidation.preset(AFSCorrections,AFSSpace,AFSReality,AFSRanging));
 for(const id of ['cc-check-open','cc-check-jump'])document.getElementById(id).onclick=openValidation;
 const openSpace=()=>openCorrections({...AFSCorrections.defaults,interval:120,...AFSSpace.preset('frontier',AFSReality,AFSRanging)});
 for(const id of ['cc-space-open','cc-space-jump'])document.getElementById(id).onclick=openSpace;
 for(const id of ['cc-open','cc-jump','cc-gap'])document.getElementById(id).onclick=()=>openCorrections({...AFSCorrections.defaults,noise:AFSReality.defaults,tracking:AFSRanging.defaults});
 const openSurvey=settings=>{
  reset();
  if(settings?.optical){survey.clear();optical.open(settings);}
  else{optical.hide();survey.open(settings);}
  show();
 };
 document.getElementById('adaptive-open').onclick=()=>openSurvey({version:1,optical:MultiDay.adaptive()});
 document.getElementById('segments-open').onclick=()=>openSurvey({version:1,optical:MultiDay.segmented()});
 document.getElementById('jointorbits-open').onclick=()=>openSurvey({version:1,optical:MultiDay.joint()});
 document.getElementById('multiday-open').onclick=()=>openSurvey({version:1,optical:MultiDay.settings()});
 document.getElementById('orbits-open').onclick=()=>openSurvey({version:1,optical:OrbitStudy.settings()});
 document.getElementById('tracking-open').onclick=()=>openSurvey({version:1,optical:Tracking.settings()});
 document.getElementById('redshift-open').onclick=()=>openSurvey({version:1,optical:Redshift.settings()});
 document.getElementById('optimize-open').onclick=()=>openSurvey({version:1,optical:{...Optical.defaults,power:50,environment:Comb.defaults,mitigation:Stabilization.defaults,optimization:MissionOptimizer.defaults}});
 document.getElementById('mit-open').onclick=()=>openSurvey({version:1,optical:{...Optical.defaults,environment:Comb.defaults,mitigation:Stabilization.defaults}});
 document.getElementById('env-open').onclick=()=>openSurvey({version:1,optical:{...Optical.defaults,environment:Comb.defaults}});
 document.getElementById('ot-open').onclick=()=>openSurvey({version:1,optical:Optical.defaults});
 for(const id of ['rq-open','tech-open','fu-open'])document.getElementById(id).onclick=()=>openSurvey({...GrailSurvey.defaults,precision:{...Precision.defaults,effects:ErrorStudy.defaults,filter:JointFilter.defaults,carrier:{...Carrier.defaults,bias:.05,channels:6},isolation:Isolation.defaults,requirements:id==='fu-open'?{...Requirements.defaults,technology:Technology.defaults,fusion:Fusion.defaults}:id==='tech-open'?{...Requirements.defaults,technology:Technology.defaults}:Requirements.defaults}});
 document.getElementById('iso-open').onclick=()=>openSurvey({...GrailSurvey.defaults,precision:{...Precision.defaults,effects:ErrorStudy.defaults,filter:JointFilter.defaults,carrier:{...Carrier.defaults,bias:.05,channels:6},isolation:Isolation.defaults}});
 document.getElementById('cp-open').onclick=()=>openSurvey({...GrailSurvey.defaults,precision:{...Precision.defaults,effects:ErrorStudy.defaults,filter:JointFilter.defaults,carrier:Carrier.defaults}});
 document.getElementById('kf-open').onclick=()=>openSurvey({...GrailSurvey.defaults,precision:{...Precision.defaults,effects:ErrorStudy.defaults,filter:JointFilter.defaults}});
 document.getElementById('es-open').onclick=()=>openSurvey({...GrailSurvey.defaults,precision:{...Precision.defaults,effects:ErrorStudy.defaults}});
 document.getElementById('pc-open').onclick=()=>openSurvey({...GrailSurvey.defaults,precision:Precision.defaults});
 document.getElementById('gs-open').onclick=()=>openSurvey();
 const packetStudy={...D,mission:'raw',...RawTiming.params};
 $('packets').onclick=()=>launch(packetStudy);
 const lro={...D,mission:'lro',day:'2022-11-25'};
 $('form').oninput=reset;
 $('mission').onchange=()=>fill($('mission').value==='raw'?packetStudy:$('mission').value==='grail'?D:lro);
 $('form').onsubmit=e=>{e.preventDefault();launch(read());};
 $('fresh').onclick=()=>{if($('form').reportValidity())launch(read(),true);};
 $('stop').onclick=()=>{stop();status('Stopped. No comparison was saved.');};
 $('primary').onclick=()=>launch(D);$('extended').onclick=()=>launch({...D,day:'2012-10-01'});$('orbiter').onclick=()=>launch(lro);
 const show=()=>{$('panel').hidden=false;requestAnimationFrame(()=>$('panel').scrollIntoView({block:'start'}));};
 $('open').onclick=()=>{show();if(!corrections.shown()&&!active&&!job&&!survey.shown()&&!optical.shown())launch(read());};
 $('close').onclick=()=>{corrections.hide();stop();$('panel').hidden=true;$('open').focus();};
 const file=()=>active.config.mission+'-'+active.config.day;
 $('stream').onclick=()=>{
  const keys=['tag','t','metres','snr','phase','channel','arc','nearest'];
  const lines=active.raw.flatMap((a,i)=>a.map(r=>[i?'B':'A',...keys.map(k=>r[k])].join(',')));
  EHTView.download(file()+'-sband.csv',['spacecraft,lgrs_s,tdb_s,pseudorange_m,snr_v_v,phase_cycles,channel,arc,nearest_clk1a_s',...lines].join('\r\n'),'text/csv');
 };
 $('csv').onclick=()=>{
  const keys=Object.keys(active.rows[0]);
  EHTView.download(file()+'.csv',[keys.join(','),...active.rows.map(r=>keys.map(k=>r[k]).join(','))].join('\r\n'),'text/csv');
 };
 $('json').onclick=()=>EHTView.download(file()+'.json',JSON.stringify(active),'application/json');
 $('save').onclick=()=>document.getElementById('tx-save').click();
 $('share').onclick=()=>{if(!Accounts.data||!Accounts.share)return status('Sign in to share a study or export its JSON.',true);document.getElementById('tx-share').click();};
 fill(new URLSearchParams(location.search).get('source')==='raw'?packetStudy:D);
 if(location.hash==='#afs-tx'&&new URLSearchParams(location.search).get('lab')==='flight')window.addEventListener('load',()=>setTimeout(()=>{const mode=new URLSearchParams(location.search).get('source');if(mode==='lrocheck')openValidation();else if(mode==='space')openSpace();else if(mode==='corrections')openCorrections({...AFSCorrections.defaults,noise:AFSReality.defaults,tracking:AFSRanging.defaults});else if(mode==='adaptive')document.getElementById('adaptive-open').click();else if(mode==='segments')document.getElementById('segments-open').click();else if(mode==='jointorbits')document.getElementById('jointorbits-open').click();else if(mode==='multiday')document.getElementById('multiday-open').click();else if(mode==='orbits')document.getElementById('orbits-open').click();else if(mode==='tracking')document.getElementById('tracking-open').click();else if(mode==='redshift')document.getElementById('redshift-open').click();else if(mode==='optimize')document.getElementById('optimize-open').click();else if(mode==='stabilization')document.getElementById('mit-open').click();else if(mode==='environment')document.getElementById('env-open').click();else if(mode==='optical')document.getElementById('ot-open').click();else if(mode==='fusion')document.getElementById('fu-open').click();else if(mode==='technology')document.getElementById('tech-open').click();else if(mode==='requirements')document.getElementById('rq-open').click();else if(mode==='isolation')document.getElementById('iso-open').click();else if(mode==='carrier')document.getElementById('cp-open').click();else if(mode==='kalman')document.getElementById('kf-open').click();else if(mode==='errors')document.getElementById('es-open').click();else if(mode==='precision')document.getElementById('pc-open').click();else if(mode==='survey')openSurvey();else $('open').click();},200));
 return {
  snapshot:()=>corrections.shown()?corrections.snapshot():optical.shown()?optical.snapshot():active?{flight:active.config}:survey.snapshot(),
  summary:()=>corrections.summary()||optical.summary()||survey.summary()||(active&&!$('panel').hidden?active.isolation?'GRAIL raw · '+active.config.day+' · AFS RMS '+fmt(active.summary.after_position_m.rms)+' m':active.config.mission.toUpperCase()+' · '+active.config.day+' · '+active.config.lead+' min orbit RMS '+fmt(active.summary.orbit_m.rms)+' m':''),
  restore(p,scan,cc){if(cc)return openCorrections(cc);optical.hide();survey.clear();if(scan)return openSurvey(scan);reset();$('panel').hidden=!p;if(p){show();launch(p);}else fill(D);}
 };
}
