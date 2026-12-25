'use strict';
function ReconstructionView({$,txt,table,add,span,pick,csv,num}){
 const el=k=>$('od-'+k),say=(k,s)=>txt('od-'+k,s),pct=x=>Number.isFinite(x)?(100*x).toFixed(2)+'%':'—';
 const gap=GapView({$,txt,table,add,span,pick,csv,num});
 let states,highlight=null;
 function fill(p,multi){
  states=null;highlight=null;
  for(const k of ['model-box','scope-box','model-note','multi','multi-limit'])el(k).hidden=!multi;
  for(const k of ['pad-box','kepler-note','kepler-limit','kepler-phase'])el(k).hidden=!!multi;
  el('scope').value=multi?.scope??'window';el('field').value=multi?.field??'glgm3';
  const joint=!!multi?.link,seg=!!multi?.noise;
  for(const k of ['segment-intro','segment-limit','noise-box','recovery','serial'])el(k).hidden=!seg;
  gap.fill(multi);
  if(multi?.afs)for(const k of ['segment-intro','segment-limit','noise-box','recovery','serial'])el(k).hidden=true;
  el('noise').value=multi?.noise??'serial';
  el('scope').options[1].text=seg?'Entire fitted segment':'Entire multi-day arc';
  say('map-title',seg?'Explore 79 fitted intervals':'Explore 66 continuous arcs');
  for(const k of ['joint-intro','joint-limit','link-box','joint-panel'])el(k).hidden=!joint;
  el('joint-intro').hidden=seg||!joint;
  el('original').hidden=joint;el('multi-limit').hidden=joint||!multi;
  el('link').disabled=!joint;el('link').value=multi?.link??.05;
  say('compare-title',multi?.afs?'Which velocity checks improve 5σ detection?':seg?'How do segmentation and correlated errors change the forecast?':joint?'How much does joint estimation improve detection?':'Does a longer fit change the result?');
  say('heading',multi?.afs?'Adaptive tracking and lunar clock corrections':seg?'Maneuver-aware orbit recovery':joint?'Joint GRAIL orbit estimator':multi?'Continuous multi-day orbit reconstruction':'Independent orbit reconstruction');
  $('od').hidden=el('controls').hidden=!p;
  for(const k of ['pad','rms','min','inflation']){
   el(k).disabled=!p;el(k).value=p?.[k]??'';
  }
  if(p){
   txt('heading',multi?.afs?'How does gravitational time dilation affect AFS navigation?':seg?'Can recovered GRAIL orbits support 95% reliability at 5σ?':joint?'Can spacecraft forces and ranging improve the 5σ forecast?':multi?'Can multi-day trajectories improve velocity calibration?':'Can independent GRAIL orbit fits calibrate velocity?');
   txt('run','Evaluate orbit solutions');
  }
 }
 function read(){
  return {...OrbitStudy.settings().reconstruction,...Object.fromEntries(['pad','min','rms','inflation'].map(k=>[k,+el(k).value]))};
 }
 function compare(t,list){
  if(t.nav)gap.render(t,list);
  if(t.recovered){
   const r=t.recovered;
   const cards=el('counts');cards.replaceChildren();
   for(const [label,value] of [['Recovered windows',r.windows],['Newly qualified',r.qualified],['Across breaks',r.excluded],['Unsolved windows',r.unpaired]])
    add(add(cards,'div',label),'strong',value);
   say('recovery-text',r.parents+' original arcs gained coverage. '+r.lost+' previously paired windows lost coverage. '+
    (t.noise==='serial'?'The selected fit accounts for serial correlation.':'The selected control treats samples as independent.')+
    ' The original rows use the earlier joint solution without segmentation.');
   const recovered=t.rows.filter(r=>r.recovered);
   el('export-recovered').disabled=!recovered.length;
   el('export-recovered').onclick=()=>csv('recovered-windows',recovered);
   for(const [tag,item] of [['restored',recovered.find(x=>x.screened)||recovered[0]],['boundary',t.rows.find(x=>x.boundary)]]){
    el(tag).disabled=!item;el(tag).onclick=()=>pick(list.find(w=>w.key===item.key));
   }
  }
  const paired=t.arcs.filter(a=>a.paired).length;
  say('finding',MultiDay.labels[t.field]+' · '+paired+' of '+t.arcs.length+' arcs have both trajectories. '+(t.scope==='arc'?'Each check pools withheld Doppler over the full arc.':'Each window needs its own withheld observations.')+' The conditional forecast '+(t.conditionalMet?'reaches':'misses')+' the reliability goal. Flight reliability remains unknown.');
  table('od-compare',['Gravity model','Checks','Qualifying windows','Detections','Lower bound','Perfect if paired'],
   t.comparison.filter(r=>r.population==='Mission').map(r=>[r.model,r.scope==='arc'?((t.nav||r.model.startsWith('Split'))?'Segment':'Full arc'):'Window',r.screened+' / '+r.intervals,pct(r.detect_rate),pct(r.detect_lower),pct(r.perfect)]));
  say('independence','GLGM-3 is the independent gravity control. GRGM1200A uses GRAIL tracking, so its results share information with the mission. The two fields also differ in resolution. Every row uses the same simulated optical trials and keeps missing fits in the denominator.');
  if(t.maneuvers)el('burns').onclick=()=>csv('grail-maneuvers',t.maneuvers);
  el('comparison').onclick=()=>csv('multiday-models',t.comparison);
  el('arcs').onclick=()=>csv('multiday-arcs',t.arcs);
  const map=el('map');map.replaceChildren();
  for(const phase of ['Primary','Extended']){
   add(map,'strong',phase+' science phase');
   const group=add(map,'div','');
   for(const a of t.arcs.filter(r=>(r.first<'2012-06'?'Primary':'Extended')===phase)){
    const b=add(group,'button',a.paired?String(a.id+1):'–');
    b.dataset.arc=a.id;
    b.title='Arc '+(a.id+1)+' · '+a.first+' to '+a.last+' · '+a.screened+' / '+a.windows+' qualifying windows'+(a.paired?'':' · Missing fit');
    b.setAttribute('aria-label',b.title);
    if(a.paired)b.style.backgroundColor='hsl('+(208-42*a.screened/a.windows)+' 60% '+(20+23*a.screened/a.windows)+'%)';
    b.onfocus=b.onmouseenter=()=>say('arc-read',b.title);
    b.onclick=()=>{
     const options=t.rows.filter(r=>r.arc_id===a.id).sort((x,y)=>x.key.localeCompare(y.key));
     pick(list.find(w=>w.key===(options.find(x=>x.screened)||options.find(x=>!x.boundary)||options[0]).key));
    };
   }
  }
 }
 function render(study,o){
  const t=study.orbits,m=t.summary[0],d=study.selectedDesign,p=o.reconstruction;
  txt('title','Independent 5σ reliability unverified · '+o.mitigation.reliability+'% goal');
  $('cards').replaceChildren();
  for(const [name,value] of [['Paired orbit fits',m.paired+' / '+m.intervals],['Qualifying pairs',m.screened],['Conditional detections',pct(m.detect_rate)],['Lower bound',pct(m.detect_lower)]])
   add(add($('cards'),'div',name),'strong',value);
  if(!t.field)say('finding','The conditional forecast '+(t.conditionalMet?'meets':'misses')+' the reliability goal. The orbit fits use one-minute sampling from '+t.records.toLocaleString()+' two-way Doppler records in '+t.files+' files. The optical detections are simulated.');
  table('od-coverage',['Phase','Windows','Paired orbits','Enough checks','RMS passed','Qualifying pairs'],t.summary.map(r=>[r.population,r.intervals,r.paired,r.checked,r.passed,r.screened]));
  say('screen','Each spacecraft needs '+p.min+' withheld samples per band and RMS residuals at or below '+p.rms+' m/s.'+(t.maneuvers?' The link also needs '+p.min+' withheld rates with RMS at or below '+o.multiday.link+' m/s.':'')+(d.sigma?' The formal kinetic phase uncertainty multiplied by '+p.inflation+' must also stay within '+pct(d.sigma)+'.':' The design selected a free fit, so no calibration is applied.'));
  table('od-power',['Phase','Free fit','Conditional','Lower bound','Perfect on paired windows'],t.summary.map(r=>[r.population,pct(r.free),pct(r.detect_rate),pct(r.detect_lower),pct(r.perfect)]));
  say('note',(d.sigma?'Qualifying pairs receive an assumed '+pct(d.sigma)+' velocity-scale uncertainty and '+pct(d.bias)+' bias bound. Other windows use the free fit. ':'All windows use the free fit. ')+'The perfect case grants every paired fit a detection and keeps the same free-fit results elsewhere. Bounds cover simulation noise only.');
  const list=study.rows.slice().sort((a,b)=>a.key.localeCompare(b.key));
  if(t.field)compare(t,list);
  el('window').replaceChildren(...list.map(a=>new Option(span(a),a.key)));
  el('window').onchange=()=>pick(list.find(a=>a.key===el('window').value));
  for(const [name,test] of [['example',r=>r.screened],['failed',r=>r.checked&&!r.passed],['gap',r=>!r.paired&&!r.boundary]]){
   const a=t.rows.find(test);
   el(name).disabled=!a;el(name).onclick=()=>pick(list.find(b=>b.key===a?.key));
  }
  el('summary').onclick=()=>csv('orbit-summary',t.summary);
  el('rows').onclick=()=>csv('orbit-intervals',t.rows.map(({a_q,b_q,...r})=>r));
  el('trace').onclick=()=>csv('state-vectors',states);
 }
 function inspect(study,arc){
  const r=study.orbits.rows.find(x=>x.key===arc.key);
  el('window').value=r.key;
  say('status',span(arc)+' · '+(r.boundary?'Window crosses a fit boundary':!r.paired?'Missing orbit solution':!r.checked?'Insufficient withheld data':!r.passed?'Withheld rate exceeds limit':r.screened?'Qualifies for conditional forecast':'Calibration withheld')+' · Formal phase uncertainty '+pct(r.formal_fraction));
  highlight=null;
  if(study.orbits.nav)gap.inspect(study,r,arc);
  if(study.orbits.recovered){
   const a=study.orbits.arcs[r.arc_id],serial=study.orbits.noise==='serial';
   say('segment-info','Original arc '+(a.parent_id+1)+' · '+a.split+' · '+(a.minutes/60).toFixed(2)+' hours'+
    (a.restart?' · Seeded from the previous endpoint':'')+(r.recovered?' · Recovered window':'')+
    (a.paired?' · '+(a.removed_a+a.removed_b)+' training samples rejected':' · Fit unavailable'));
   table('od-lag',['Series','Assumed ρ','Measured r','Pairs'],['a','b','kbr'].map((k,i)=>[
    ['S-band A','S-band B','Ka-band'][i],serial?(i===2?.95:.8):0,num(a[k+'_lag_r'],3),a[k+'_lag_pairs']]));
  }
  if(study.orbits.maneuvers){
   const a=study.orbits.arcs[r.arc_id],burns=study.orbits.maneuvers.filter(e=>e.arc_id===a.id);
   say('link-result','Arc '+(a.id+1)+' · '+a.first+' to '+a.last+' · '+(r.boundary?'This window spans a break. Only segment statistics are available.':a.paired?
    a.kbr_fit+' Ka-band rates fitted across the arc. The selected '+(r.scope==='window'?'window':'arc')+' has '+r.kbr_count+
    ' withheld rates (RMS '+num(r.kbr_rms_m_s,4)+' m/s) and '+r.change_count+' range changes (RMS '+num(r.change_rms_m,4)+' m).':'No paired solution. Recorded thruster activity remains available.'));
   table('od-forces',['Craft','Initial kg','Radiation scale','Thermal scale','Events'],['a','b'].map(k=>[
    'GRAIL '+k.toUpperCase(),num(a[k+'_mass_kg'],6),num(a[k+'_srp'],4),num(a[k+'_thermal'],4),a[k+'_events']]));
   table('od-events',['Craft','Event time','Thruster ms','Prior m/s','Fitted |Δv| m/s'],burns.map(e=>[
    e.craft,e.tdb_s,e.acs_ms,e.prior_m_s,num(e.speed_change_norm_m_s,4)]));
  }
  if(r.field){
   for(const b of el('map').querySelectorAll('button')){
    const active=+b.dataset.arc===r.arc_id;
    b.setAttribute('aria-pressed',String(active));
    if(active)say('arc-read',b.title);
   }
   table('od-values',['GRAIL','Arc fit samples','Arc RMS · m/s','S check · n / m/s','X check · n / m/s'],['a','b'].map(k=>[
    k.toUpperCase(),r[k+'_train']??'—',num(r[k+'_train_rms']),r[k+'_s_count']+' / '+num(r[k+'_s_rms']),r[k+'_x_count']+' / '+num(r[k+'_x_rms'])]));
   states=null;
   el('trace').disabled=el('chart').hidden=el('probe').hidden=el('read').hidden=true;
   return;
  }
  table('od-values',['GRAIL','Fit samples','Axis · km','Eccentricity','Inclination','Fit RMS · m/s','S check · n / m/s','X check · n / m/s'],['a','b'].map(k=>[
   k.toUpperCase(),r[k+'_train'],num(r[k+'_axis_km'],7),num(r[k+'_eccentricity']),num(r[k+'_inclination_deg'],5),num(r[k+'_train_rms']),
   r[k+'_s_count']+' / '+num(r[k+'_s_rms']),r[k+'_x_count']+' / '+num(r[k+'_x_rms'])]));
  states=OrbitStudy.trace(r);
  const empty=!r.a_q&&!r.b_q;
  el('trace').disabled=el('chart').hidden=el('probe').hidden=el('read').hidden=empty;
  el('cursor').max=r.minutes;el('cursor').value=0;
  if(!empty)draw();
 }
 function trajectory(detail){
  if(detail.clockEffects)gap.draw(detail.clockEffects);
  states=detail.trajectory;
  if(!states?.length){
   if(detail.trajectoryError)say('status',el('status').textContent+' · '+detail.trajectoryError);
   return;
  }
  const offset=(+detail.selected.key.split('/')[1]-states[0].tdb_s)/60;
  highlight=[offset,offset+detail.selected.minutes];
  el('cursor').max=states.length-1;el('cursor').value=Math.round(offset);
  el('trace').disabled=el('chart').hidden=el('probe').hidden=el('read').hidden=false;
  draw();
 }
 function draw(){
  const canvas=el('chart'),ctx=canvas.getContext('2d'),i=+el('cursor').value,point=states[i];
  const width=canvas.width=Math.max(340,canvas.clientWidth),h=canvas.height;
  const vals=states.flatMap(r=>[r.a_speed_m_s,r.b_speed_m_s]).filter(Number.isFinite);
  const lo=Math.floor(Math.min(...vals))-1,hi=Math.ceil(Math.max(...vals))+1;
  const x=j=>56+(width-72)*j/(states.length-1),y=v=>h-26-(h-66)*(v-lo)/(hi-lo);
  ctx.fillStyle='#071824';ctx.fillRect(0,0,width,h);ctx.font='12px system-ui';
  for(let j=0;j<=4;j++){
   const v=lo+(hi-lo)*j/4;
   ctx.fillStyle='#aec9da';ctx.fillText(v.toFixed(1),5,y(v)+4);
   ctx.fillStyle='#274359';ctx.fillRect(55,y(v),width-70,1);
  }
  if(highlight){
   ctx.fillStyle='rgba(120,209,255,.17)';
   ctx.fillRect(x(highlight[0]),34,x(highlight[1])-x(highlight[0]),h-59);
  }
  ctx.fillStyle='#bfd3df';ctx.fillText('m/s',8,21);ctx.fillText('0 min',54,h-6);ctx.fillText(states.length-1+' min',width-65,h-6);
  for(const [k,color,left] of [['a','#7bf0ce',60],['b','#ffbe69',196]]){
   const field=k+'_speed_m_s';
   if(point[field]==null)continue;
   ctx.fillStyle=ctx.strokeStyle=color;ctx.fillText('GRAIL '+k.toUpperCase(),left,21);
   ctx.beginPath();ctx.lineWidth=2;ctx.setLineDash(k==='a'?[]:[6,4]);
   states.forEach((r,j)=>ctx.lineTo(x(j),y(r[field])));ctx.stroke();
  }
  ctx.fillStyle='white';ctx.fillRect(x(i),34,1,h-59);
  say('read',(highlight?'Full arc · shaded window · '+point.tdb_s+' s TDB · ':'')+i+' min · GRAIL A '+num(point.a_speed_m_s,8)+' m/s · GRAIL B '+num(point.b_speed_m_s,8)+' m/s');
 }
 el('cursor').oninput=draw;
 new ResizeObserver(()=>{if(states&&el('chart').clientWidth&&!el('chart').hidden)draw();}).observe(el('chart'));
 return {fill,read,render,inspect,trajectory,gapSettings:gap.settings};
}
