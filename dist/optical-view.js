'use strict';
function OpticalView(){
 const $=k=>document.getElementById('ot-'+k),O=Optical;
 const add=(el,tag,text)=>{const n=document.createElement(tag);n.textContent=text;el.append(n);return n;};
 const txt=(k,t)=>$(k).textContent=t,num=(x,n=4)=>Number.isFinite(x)?String(+x.toPrecision(n)):'—';
 const time=x=>String(Math.floor(x/60)).padStart(2,'0')+':'+String(x%60).padStart(2,'0');
 const z=x=>x?num(x,5)+'σ':'Unresolved';
 const span=a=>a.day+' · '+time(a.start)+'–'+time(a.end)+' UTC';
 const shown=()=>!$('panel').hidden;
 let worker,study,detail,key,retained,seq=0;
 for(const [k,[name,min,max,step]] of Object.entries(O.fields)){
  const group=['minutes','trials','seed'].includes(k)?'main':['adev','floor','orbit','speed','white'].includes(k)?'clock':
   ['mw','diameter','divergence','loss','jitter','threshold','doppler','guard'].includes(k)?'optics':'environment';
  const input=add(add($(group),'label',name),'input');
  Object.assign(input,{type:'number',id:'ot-'+k,min,max,step:step||'any',required:true});
  input.oninvalid=()=>{if(input.closest('details'))input.closest('details').open=true;};
 }
 const metrics={thermal_fs:'Thermal delay · fs',bench_A_K:'Bench A change · K',bench_B_K:'Bench B change · K',
  shadow_A:'A in shadow · 1 = yes',shadow_B:'B in shadow · 1 = yes',dose_Gy:'Absorbed dose · Gy',loss_dB:'Dose loss · dB',accel_g:'Acceleration · g',jitter_fs:'Vibration noise · fs'};
 for(const [k,[name,min,max,step]] of Object.entries(Comb.fields)){
  const group=['swing','ratio','lag','thermal'].includes(k)?'temperature':['initial','daily','loss','upsets','recovery'].includes(k)?'radiation':'vibration';
  const input=add(add($(group),'label',name),'input');
  Object.assign(input,{type:'number',id:'ot-env-'+k,min,max,step:step||'any',required:true,disabled:true});
  input.oninvalid=()=>input.closest('details').open=true;
 }
 const M=Stabilization,Q=MissionOptimizer;
 const R=Redshift,redMetrics={gravity_fs:'Gravity template · fs',velocity_fs:'Velocity template · fs',free_z:'Free velocity fit · σ',fixed_z:'Known velocity limit · σ',correlation:'Template correlation'};
 for(const [k,[name,min,max,step]] of Object.entries(R.fields)){
  const group=['levels','training','draws'].includes(k)?'sampling':['sigma','bias'].includes(k)?'calibration':'clock';
  const input=add(add($('rs-'+group),'label',name),'input');
  Object.assign(input,{type:'number',id:'ot-rs-'+k,min,max,step:step||'any',required:true,disabled:true});
  input.oninvalid=()=>{if(input.closest('details'))input.closest('details').open=true;};
 }
 for(const [k,[name,min,max,step]] of Object.entries(Q.fields)){
  const group=['levels','training','draws'].includes(k)?'sampling':['correction','authority','noise'].includes(k)?'alt-thermal':['dose','events'].includes(k)?'alt-radiation':'alt-mount';
  const input=add(add($(group),'label',name),'input');
  Object.assign(input,{type:'number',id:'ot-opt-'+k,min,max,step:step||'any',required:true,disabled:true});
  input.oninvalid=()=>{if(input.closest('details'))input.closest('details').open=true;};
 }
 const extraMetrics={before_thermal_fs:'Uncontrolled delay · fs',before_g:'Base acceleration · g',before_dose_Gy:'Unshielded dose · Gy',control_fs:'Control noise · fs'};
 for(const [k,[name,min,max,step]] of Object.entries(M.fields)){
  const group=['histories','reliability','spread'].includes(k)?'confidence':['correction','authority','noise'].includes(k)?'regulation':['dose','events'].includes(k)?'shield':'isolator';
  const input=add(add($(group),'label',name),'input');
  Object.assign(input,{type:'number',id:'ot-mit-'+k,min,max,step:step||'any',required:true,disabled:true});
  input.oninvalid=()=>{if(input.closest('details'))input.closest('details').open=true;};
 }
 const od=ReconstructionView({$,txt,table,add,span,pick,csv,num});
 function fill(o){
  const env=!!o.environment;
  $('comb').hidden=$('stress').hidden=$('nominal').hidden=!env;
  $('control-toggle').hidden=env;
  txt('heading',env?'Can a frequency comb hold 5σ in lunar orbit?':'Can an optical link isolate gravitational time dilation?');
  txt('run',env?'Compare environments':'Compare technologies');
  txt('models',env?'Environment CSV':'Technology CSV');
  txt('fast',env?'Fastest nominal 5σ':'Fastest to 5σ');
  const mit=!!o.mitigation;
  $('mit').hidden=$('reliability').hidden=!mit;
  $('comb-note').hidden=mit;$('stress').hidden=!env||mit;
  $('cases').hidden=mit;
  if(mit){
   txt('heading','Can stabilization make 5σ detection reliable?');
   txt('run','Compare mitigations');txt('models','Mission comparison CSV');
  }
  const opt=!!o.optimization,rs=!!o.redshift;
  $('search').hidden=!opt;$('optimized').hidden=!(opt||rs);
  $('phase').disabled=$('mit-note').hidden=$('confirm').hidden=$('ranking').hidden=opt||rs;
  $('redshift').hidden=$('contrast').hidden=!rs;
  $('missed').hidden=true;
  $('duration-panel').hidden=$('durations').hidden=rs;
  txt('design-heading',rs?'Clock, orbit and calibration':'Selected hardware');
  for(const k of Object.keys(R.fields)){
   const input=$('rs-'+k);input.disabled=!rs;input.value=o.redshift?.[k]??R.defaults[k];
  }
  if(rs){
   txt('heading','Can we distinguish gravitational time dilation from motion?');
   txt('run','Optimize clocks and orbits');txt('models','Design grid CSV');
  }
  const tr=o.tracking;
  $('track-controls').hidden=$('tracking').hidden=!tr;
  $('minutes').disabled=!!tr||!!o.reconstruction;
  for(const k of ['min','tolerance']){
   const input=$('track-'+k);input.disabled=!tr;input.value=tr?.[k]??'';
  }
  if(tr){
   txt('heading','Can GRAIL Doppler and ranging independently calibrate velocity?');
   txt('run','Test tracking coverage');
  }
  od.fill(o.reconstruction,o.multiday);
  if(opt){
   txt('heading','Can one comb design reach 95% reliability across GRAIL?');
   txt('run','Optimize mission');txt('models','Design grid CSV');
  }
  for(const k of Object.keys(Q.fields)){
   const input=$('opt-'+k);input.disabled=!opt;input.value=o.optimization?.[k]??Q.defaults[k];
  }
  for(const k of Object.keys(M.fields)){
   const input=$('mit-'+k);input.disabled=!mit;input.value=o.mitigation?.[k]??M.defaults[k];
  }
  $('model').replaceChildren();
  for(const [k,name] of Object.entries(O.models))if(!env||['comb','quantum'].includes(k))$('model').append(new Option(name,k));
  for(const k of Object.keys(O.defaults))$(k).value=o[k];
  for(const k of Object.keys(Comb.fields)){
   const input=$('env-'+k);input.disabled=!env;input.value=o.environment?.[k]??Comb.defaults[k];
  }
  for(const opt of [...$('metric').options])if(metrics[opt.value]||extraMetrics[opt.value]||redMetrics[opt.value])opt.remove();
  if(env)for(const [k,name] of Object.entries(metrics))$('metric').append(new Option(name,k));
  if(mit)for(const [k,name] of Object.entries(extraMetrics))$('metric').append(new Option(name,k));
  if(rs)for(const [k,name] of Object.entries(redMetrics))$('metric').append(new Option(name,k));
  $('metric').value='expected_z';
 }
 function read(){
  const o=Object.fromEntries(Object.keys(O.defaults).map(k=>[k,['model','phase'].includes(k)?$(k).value:+$(k).value]));
  if(!$('comb').hidden)o.environment=Object.fromEntries(Object.keys(Comb.fields).map(k=>[k,+$('env-'+k).value]));
  if(!$('mit').hidden)o.mitigation=Object.fromEntries(Object.keys(M.fields).map(k=>[k,+$('mit-'+k).value]));
  if(!$('search').hidden)o.optimization=Object.fromEntries(Object.keys(Q.fields).map(k=>[k,+$('opt-'+k).value]));
  if(!$('redshift').hidden)o.redshift=Object.fromEntries(Object.keys(R.fields).map(k=>[k,+$('rs-'+k).value]));
  if(!$('od-controls').hidden)o.reconstruction=od.read();
  if(!$('od-model-box').hidden)o.multiday={...($('od-link-box').hidden?MultiDay.settings().multiday:{...($('od-noise-box').hidden?MultiDay.joint().multiday:{...MultiDay.segmented().multiday,noise:$('od-noise').value}),link:+$('od-link').value}),field:$('od-field').value,scope:$('od-scope').value};
  if(!$('gap-input').hidden)o.multiday={...o.multiday,...od.gapSettings()};
  if(!$('track-controls').hidden)o.tracking={...Tracking.settings().tracking,min:+$('track-min').value,tolerance:+$('track-tolerance').value};
  return o;
 }
 function table(id,labels,rows){
  const box=$(id);box.replaceChildren();box.className='fl-scroll';
  const t=add(box,'table',''),head=add(add(t,'thead',''),'tr',''),body=add(t,'tbody','');
  labels.forEach(h=>add(head,'th',h));
  for(const row of rows){const tr=add(body,'tr','');for(const v of row)add(tr,'td',v);}
 }
 function clear(){
  worker?.terminate();worker=study=detail=key=null;
  $('stop').hidden=$('result').hidden=$('detail').hidden=true;$('run').disabled=false;
 }
 function pick(arc){
  if(!arc)return;
  if(study.settings.optical.optimization||study.settings.optical.redshift){
   for(const b of $('days').querySelectorAll('button')){
    const active=b.dataset.day===arc.day;
    b.setAttribute('aria-pressed',String(active));b.disabled=true;
    if(active)txt('day-read',b.title);
   }
  }
  if(study.orbits)od.inspect(study,arc);
  if(study.tracking){
   const r=study.tracking.rows.find(x=>x.key===arc.key);
   $('track-window').value=r.key;
   txt('track-status',span(arc)+' · '+(r.consistent?'Both gains within tolerance':r.fitted?'Outside tolerance':r.joint?'Insufficient fitted samples':'No simultaneous coverage')+' · '+r.joint+' of '+r.epochs+' epochs overlap. Forecast uses '+(r.forecast==='best'?'assumed calibration.':'free velocity.'));
   table('track-values',['Observable','Available','In fit','Speed gain','Diagnostic'],[
    ['Doppler A and B',r.doppler,r.fit_epochs,num(r.doppler_gain,8),r.hidden_fraction==null?'—':num(100*r.hidden_fraction)+'% hidden'],
    ['Ka-band range rate',r.kbr,r.kbr_fit_epochs,num(r.kbr_gain,10),r.kbr_mae_um_s==null?'—':num(r.kbr_mae_um_s)+' µm/s mean absolute residual']]);
  }
  detail=null;retained=key=arc.key;$('window').value=key;$('detail').hidden=true;
  if(study.settings.optical.redshift){
   $('missed-window').value=arc.best_target<study.settings.optical.redshift.draws?key:'';
   $('missed-window').disabled=true;
  }
  if(study.settings.optical.mitigation){
   $('stop').hidden=false;
   for(const k of ['window','fast','best'])$(k).disabled=true;
  }
  txt('status','Solving timing limits and replaying paired trials…');
  worker.postMessage({opticalKey:key,seq:++seq});
 }
 function tracking(o){
  const t=study.tracking,m=t.summary[0],pct=x=>(100*x).toFixed(2)+'%',d=study.selectedDesign;
  txt('title','Independent calibration unverified · '+o.mitigation.reliability+'% reliability goal');
  $('cards').replaceChildren();
  for(const [name,value] of [['Both links available',m.overlap+' / '+m.intervals],['Within tolerance',m.consistent+' / '+m.intervals],['Free fit detections',pct(study.validation[1].detect_rate)],['Conditional detections',pct(m.detect_rate)]])
   add(add($('cards'),'div',name),'strong',value);
  txt('track-finding','JPL used Doppler and inter-satellite ranging in the published GRAIL orbits. Agreement with these orbits cannot independently establish a velocity uncertainty. The optical detections below are simulated. The archive contains '+t.tdm.toLocaleString()+' one-second Doppler files and '+t.kbr+' daily ranging files in this study.');
  table('track-coverage',['Phase','Intervals','Any overlap','Both fits','Within tolerance','Joint epochs'],t.summary.map(r=>[r.population,r.intervals,r.overlap,r.fitted,r.consistent,r.joint.toLocaleString()+' / '+r.epochs.toLocaleString()]));
  table('track-power',['Phase','Free fit','Conditional','Lower bound','Perfect on overlap','All intervals assisted'],t.summary.map((r,i)=>[r.population,pct(study.validation[3*i+1].detect_rate),pct(r.detect_rate),pct(r.detect_lower),pct(r.perfect_overlap_rate),d.sigma?pct(study.validation[3*i+2].detect_rate):'—']));
  txt('track-explain',(d.sigma?'The conditional simulation assumes '+pct(d.sigma)+' scale uncertainty and a '+pct(d.bias)+' bias bound only where both gains pass.':'The selected design fits velocity freely, so the conditional forecast uses no calibration.')+' Elsewhere it fits velocity freely. The perfect case counts every trial with any simultaneous coverage as a detection and keeps the same free-fit outcomes elsewhere. These are 5σ crossing rates for this design. The lower bound covers simulated trials only. The conditional design '+(t.conditionalMet?'meets':'misses')+' the reliability goal across the mission and both phases.');
  const list=study.rows.slice().sort((a,b)=>a.key.localeCompare(b.key));
  $('track-window').replaceChildren(...list.map(a=>new Option(span(a),a.key)));
  $('track-window').onchange=()=>pick(list.find(a=>a.key===$('track-window').value));
  for(const [name,test] of [['example',r=>r.fitted],['gap',r=>!r.joint]]){
   const a=t.rows.find(test);
   $('track-'+name).disabled=!a;$('track-'+name).onclick=()=>pick(list.find(b=>b.key===a?.key));
  }
  for(const k of ['summary','rows'])$('track-'+k).onclick=()=>csv('tracking-'+k,t[k]);
 }
 function mission(o){
  const v=study.validation[2],d=study.selectedDesign,pct=x=>(x*100).toFixed(2)+'%',sigma=x=>num(x,5)+'σ';
  const goal=o.mitigation.reliability;
  if(o.redshift){
   const assisted=d.sigma>0;
   txt('title',study.verdict+' · '+(assisted?'calibration assisted':'free velocity fit')+' · '+goal+'% goal');
   for(const [name,value] of [['Free fit at 5σ',pct(study.validation[1].five_rate)],['Selected fit at 5σ',pct(v.five_rate)],['Simulated detections',pct(v.detect_rate)],['Detection lower bound',pct(v.detect_lower)]])
    add(add($('cards'),'div',name),'strong',value);
   table('phases',['Coverage','Fit','At 5σ','At target','Target lower','Detections','Detection lower'],
    study.validation.map(r=>[r.population,r.name,pct(r.five_rate),pct(r.target_rate),pct(r.target_lower),pct(r.detect_rate),pct(r.detect_lower)]));
   const missed=study.rows.filter(a=>a.best_target<o.redshift.draws).sort((a,b)=>a.key.localeCompare(b.key)),misses=missed.length;
   $('missed').hidden=!misses;
   $('missed-window').replaceChildren(new Option('Select an interval',''),...missed.map(a=>new Option(span(a)+' · '+a.best_target+'/'+o.redshift.draws+' passes',a.key)));
   $('missed-csv').onclick=()=>csv('missed-intervals',missed);
   $('missed-window').onchange=()=>pick(missed.find(a=>a.key===$('missed-window').value));
   txt('evidence',v.target_hits.toLocaleString()+' of '+v.trials.toLocaleString()+' fresh cases reached '+sigma(study.target)+' for '+o.power+'% detection power. '+misses+' of '+v.intervals+' intervals missed that target at least once. '+(assisted?'The selected fit assumes an independent velocity measurement. Compare it with the selected free fit to see how much the result depends on that assumption.':'Both coefficients were estimated from the optical observations alone.'));
   const values=p=>[p.adev+' / '+p.floor,p.orbit+' / '+p.speed,p.sigma?pct(p.sigma)+' / '+pct(p.bias):'Free'];
   table('hardware',['Design','Clock at 1 s / floor at 1 h','Radial mm / speed µm/s','Scale σ / bias'],
    [['Starting',...values(o)],['Selected · '+d.id,...values(d)]]);
   const tied=study.comparison.filter(x=>x.target===d.target).length;
   txt('choice',study.comparison.length+' candidates · '+d.target+' of '+d.trials+' target crossings in the search. '+(tied>1?tied+' designs tied on target crossings. ':'')+'The comb design stays fixed across all cases. Calibration uncertainty applies to the entire velocity template, separately from orbital state errors.');
   table('grid',['ID','Clock / floor','Orbit / speed','Scale σ / bias','At target','At 5σ'],study.comparison.map(c=>[c.id,...values(c),c.target,c.five]));
  }else{
  txt('heading','Can one comb design reach '+goal+'% reliability across GRAIL?');
  txt('title',study.verdict+' · '+goal+'% required at '+sigma(study.target));
  for(const [name,value] of [['Starting design',pct(study.validation[1].target_rate)],['Optimized',pct(v.target_rate)],['95% lower bound',pct(v.target_lower)],['Ideal-link ceiling',pct(v.target_ceiling)]])
   add(add($('cards'),'div',name),'strong',value);
  table('phases',['Coverage','Design','At 5σ','At 90% power','At target','Lower bound','Ideal at target'],
   study.validation.map(r=>[r.population,r.name,pct(r.five_rate),pct(r.power90_rate),pct(r.target_rate),pct(r.target_lower),pct(r.target_ceiling)]));
  txt('evidence',v.target_hits.toLocaleString()+' of '+v.trials.toLocaleString()+' validation cases met the target across '+v.intervals+' intervals on '+study.daily.length+' survey days. '+study.rows.filter(r=>r.screened).length+' intervals fall below even 5σ on an ideal link. Every interval counts equally.');
  const settings=p=>[p.correction+'% / '+p.authority+' K / '+p.noise+' K',p.dose+'% / '+p.events+'%',p.mount+' Hz / '+p.damping];
  table('hardware',['Design','Cooling cancelled / limit / noise','Dose / resets retained','Resonance / damping'],
   [['Starting',...settings(o.mitigation)],['Selected · '+d.id,...settings(d)]]);
  const tied=study.comparison.filter(x=>x.target===d.target).length;
  txt('choice','Design '+d.id+' led '+study.comparison.length+' candidates with '+d.target+' of '+d.trials+' search cases at target. '+(tied>1?tied+' designs tied on that count. Secondary criteria determined the selection. ':'')+'The separate validation sample measures performance after selection.');
  table('grid',['ID','Cooling / limit / noise','Dose / resets','Mount / damping','At target','At 5σ','Capped sum'],
   study.comparison.map(c=>[c.id,...settings(c),c.target,c.five,num(c.margin,7)]));
  table('duration',['Cap','Intervals','Ideal at 5σ','Ideal at target','Needed','Minimum gain'],
   study.durations.map(r=>[r.minutes+' min',r.intervals,r.five,r.target+' · '+pct(r.target/r.intervals),r.required,r.minimum_gain?num(r.minimum_gain,4)+'×':'Unresolved']));
  txt('gain','Minimum gain is the uniform increase in ideal signal-to-uncertainty ratio needed to reach '+goal+'% coverage. It is an optimistic requirement. Every cap restarts at day, clock and data boundaries.');
  }
  const box=$('days');box.replaceChildren();
  for(const phase of ['Primary','Extended']){
   const items=study.daily.filter(r=>r.phase===phase);
   if(!items.length)continue;
   add(box,'strong',phase+' · '+items[0].day+' to '+items.at(-1).day);
   const group=add(box,'div','');
   for(const day of items){
    const b=add(group,'button','');
    b.title=day.day+' · '+day.intervals+' intervals · '+pct(day.selected)+' optimized · '+pct(day.base)+' starting · '+(o.redshift?pct(day.free)+' selected free fit':pct(day.ideal)+' ideal');
    b.setAttribute('aria-label',b.title);b.dataset.day=day.day;
    b.style.backgroundColor='hsl('+(212-45*day.selected)+' 58% '+(18+51*day.selected)+'%)';
    b.onfocus=b.onmouseenter=()=>txt('day-read',b.title);
    b.onclick=()=>pick(study.rows.find(r=>r.day===day.day));
   }
  }
  if(study.orbits)od.render(study,o);
  if(study.tracking)tracking(o);
  $('checks').disabled=!study.checks.length;
  txt('mission','Below, inspect the selected design on a single reference history and run a separate reliability test for that interval. The interval chart shows nominal sensitivity. The mission table uses final scores after systematic penalties.');
 }
 function render(){
  const s=study.settings,o=s.optical,p=study.comparison.find(x=>x.model===(o.environment?'combined':o.model));
  $('result').hidden=false;$('cards').replaceChildren();
  if(o.optimization||o.redshift)mission(o);
  else if(o.mitigation){
   const [raw,all]=study.comparison;
   txt('title',O.models[o.model]+' · '+all.meets5+' of '+study.rows.length+' intervals retain 5σ with mitigation');
   for(const [name,value] of [['Without mitigation',raw.meets5+' at 5σ'],['Intervals gained',study.gained],['Intervals lost',study.lost],['Peak protected',num(all.peak,5)+'σ']])
    add(add($('cards'),'div',name),'strong',value);
   table('ranking',['Mission comparison','Peak protected','Protected 5σ',o.power+'% power','Search threshold'],study.comparison.map(r=>[r.name,num(r.peak,5)+'σ',r.meets5,r.power_hits,r.family_hits]));
   txt('mission','One reference history across the mission. The '+num(study.family,5)+'σ search threshold covers '+study.prefixes.toLocaleString()+' durations and two configurations. Select an interval to test its reliability across repeated histories.');
  }else if(o.environment){
   txt('title',O.models[o.model]+' · '+p.meets5+' of '+study.rows.length+' intervals retain 5σ under combined stress');
   const base=study.comparison[0],r=study.reasons;
   for(const [name,value] of [['Peak protected signal',num(p.peak,5)+'σ'],['Without added stress',base.meets5+' at 5σ'],[o.power+'% power',p.power_hits+' intervals'],['Search threshold',p.family_hits+' at '+num(study.family,4)+'σ']])
    add(add($('cards'),'div',name),'strong',value);
   table('ranking',['Environment','Peak protected','Nominal 5σ','Protected 5σ',o.power+'% power','Search threshold'],study.comparison.map(r=>[r.name,num(r.peak,5)+'σ',r.nominal,r.meets5,r.power_hits,r.family_hits]));
   txt('mission',r.locked.toLocaleString()+' usable minutes. Lost to resets · '+r.reset+' / dose loss · '+r.dose+' / vibration · '+r.vibration+' / scheduled gaps, limb, power or Doppler · '+(r.blackout+r.limb+r.power+r.capture)+'. Counts use protected scores except where marked nominal. The search tests '+study.prefixes.toLocaleString()+' durations across five environments. Each run uses one simulated exposure history.');
  }else{
  txt('title',p.name+' · '+p.meets5+' of '+study.rows.length+' intervals reach expected 5σ');
  for(const [name,value] of [['Peak expected signal',z(p.peak)],[o.power+'% power',p.power_hits+' intervals'],['Search threshold',num(study.family,5)+'σ'],['After cyclic delay test',study.protectedFamily+' at search threshold']])
   add(add($('cards'),'div',name),'strong',value);
  table('ranking',['Projection','Peak','Expected 5σ',o.power+'% power','Search threshold'],study.comparison.map(r=>[r.name,z(r.peak),r.meets5,r.power_hits,r.family_hits]));
  const r=study.reasons;
  txt('mission',r.locked.toLocaleString()+' usable minutes. Lost to scheduled blackout · '+r.blackout.toLocaleString()+' / lunar limb · '+r.limb+' / insufficient power · '+r.power+' / Doppler · '+r.capture+'. The search covers '+study.prefixes.toLocaleString()+' durations across five receiver cases. Counts are sensitivity forecasts.');
  }
  $('window').replaceChildren(...study.rows.map(a=>new Option(span(a)+' · '+(o.environment?num(a.protected_z,5)+'σ protected':z(a.expected_z)),a.key)));
  $('window').disabled=$('best').disabled=false;$('fast').disabled=!study.rows.some(a=>a.first5!=null);
  const a=study.rows.find(r=>r.key===(s.focus||study.orbits?.rows.find(x=>x.screened)?.key||study.orbits?.rows.find(x=>x.paired)?.key||study.tracking?.rows.find(x=>x.consistent)?.key||(o.mitigation&&M.example)))||study.rows[0];
  if(a)pick(a);else txt('status','No eligible intervals.');
 }
 function reliability(a,o){
  const p=o.mitigation,raw=detail.controls[0],all=detail.controls[7],pct=x=>(100*x).toFixed(2)+'%';
  $('confirm').disabled=o.seed===724816&&p.histories===512;
  const goal=p.reliability+'% reliability';
  txt('verdict','All three · '+(all.meets_goal?goal+' supported':goal+' not established'));
  $('bars').replaceChildren();
  for(const r of [raw,all]){
   const row=add($('bars'),'div',r.name),bar=add(row,'span','');
   add(bar,'i','').style.width=pct(r.lower95);
   add(bar,'b','').style.left=p.reliability+'%';
   add(row,'strong',pct(r.lower95));
  }
  txt('confidence-note','Bars show the 95% lower confidence bounds. Gold marks your goal. With all three, '+all.hits+' of '+all.n+' histories ('+pct(all.observed)+') reached '+num(study.target,5)+'σ for '+o.power+'% detection power. '+(M.lower(all.n,all.n)<p.reliability/100?'Even a perfect run needs more histories to support this goal.':'The bounds cover eight configurations for this interval and power setting.'));
  table('outcomes',['Mitigation','Median σ','5th percentile σ','At 5σ','At target','Lower bound','Goal'],detail.controls.map(r=>[r.name,num(r.median_z),num(r.p05_z),r.meets5,r.hits+' / '+r.n,pct(r.lower95),r.meets_goal?'Met':'Unproven']));
  txt('performance','Compared with no mitigation, '+all.gained+' histories gained the target and '+all.lost+' lost it. Reference score · '+num(a.before_z)+'σ → '+num(a.protected_z)+'σ. Dose · '+num(a.before_dose_Gy)+' → '+num(a.end_dose_Gy)+' Gy. Reset minutes · '+a.before_resets+' → '+a.reset_minutes+'. Mount transmission · '+num(a.transmission)+'×.'+(a.transmission>1?' The mount amplifies vibration at this frequency.':''));
 }
 function showDetail(){
  const a=detail.selected,o=study.settings.optical;
  if(o.multiday)od.trajectory(detail);
  $('missed-window').disabled=false;
  $('detail').hidden=false;
  if(o.optimization||o.redshift)for(const b of $('days').querySelectorAll('button'))b.disabled=false;
  $('stop').hidden=true;$('window').disabled=$('best').disabled=false;$('fast').disabled=!study.rows.some(a=>a.first5!=null);
  txt('status','Completed · '+study.rows.length+' intervals');
  txt('interval',span(a)+' · '+z(a.expected_z)+' · '+a.samples+' samples');
  const delay=key=>a[key]==null?'unreached':a[key]+' min';
  txt('risk','Expected 5σ · '+delay('first5')+' / '+o.power+'% power · '+delay('firstTarget')+'. The '+o.systematic+' fs cyclic error can shift this fit by up to '+num(a.bias_z)+'σ. Allowing opposite shifts under signal and null leaves '+num(a.protected_z)+'σ of separation.');
  if(o.environment){
   txt('interval',span(a)+' · '+num(a.protected_z,5)+'σ protected · '+a.samples+' samples');
   txt('risk','Nominal 5σ · '+delay('first5')+' / '+o.power+'% power · '+delay('firstTarget')+'. Thermal leakage is bounded by '+num(a.thermal_bias_z)+'σ and cyclic leakage by '+num(a.cyclic_z)+'σ. We subtract twice their sum from the nominal '+num(a.expected_z)+'σ to allow opposite shifts under signal and null.');
   if(o.redshift){
    const cards=$('separation-cards'),free=detail.calibration[0];
    cards.replaceChildren();
    for(const [name,value] of [['Template correlation',num(a.correlation,7)],['Free · protected',num(free.protected_z)+'σ'],['Selected · protected',num(a.protected_z)+'σ'],['Known velocity · nominal',num(a.fixed_z)+'σ']])
     add(add(cards,'div',name),'strong',value);
    txt('confounding','Correlation is measured after noise whitening and nuisance removal. Near ±1, motion can closely mimic gravity. The known-velocity limit assumes exact calibration. The interval tests below vary environmental mitigation with the selected clock, orbit and calibration fixed.');
    table('curve',['Scale σ','Bias bound','Nominal','Bias penalty · one side','Protected'],detail.calibration.map(r=>[r.sigma?num(r.sigma*100)+'%':'Free',num(r.bias*100)+'%',num(r.expected_z)+'σ',num(r.velocity_bias_z)+'σ',num(r.protected_z)+'σ']));
    txt('risk','Nominal 5σ · '+delay('first5')+' / '+o.power+'% power · '+delay('firstTarget')+'. One-sided leakage from thermal delay · '+num(a.thermal_bias_z)+'σ / cyclic delay · '+num(a.cyclic_z)+'σ / calibration · '+num(a.velocity_bias_z)+'σ. The protected score subtracts twice the sum.');
   }
   if(o.mitigation)reliability(a,o);
   else{
   table('breakdown',['Environment','Usable samples','Nominal','Protected'],detail.controls.map(r=>[r.name,r.samples,z(r.z),num(r.protected_z,5)+'σ']));
   const mark=x=>num(x,5)+'σ '+(x>=5?'· pass':'· below');
   table('sweep-table',['Factor','Cooling','Vibration','Extra dose','Dose effect'],detail.sweep.map(r=>[r.factor+'×',mark(r.thermal_protected_z),mark(r.vibration_protected_z),r.extra_Gy+' Gy',mark(r.dose_protected_z)]));
   const limit=a.thermal_status==='bounded'?'For protected 5σ, keep the residual coefficient at or below '+num(a.thermal_limit_fs_K,5)+' fs/K.':a.thermal_status==='insensitive'?'No differential thermal projection in this interval.':'Even perfect temperature compensation falls short of 5σ in this interval.';
   txt('margin',limit+' Current setting · '+o.environment.thermal+' fs/K. End dose · '+num(a.end_dose_Gy)+' Gy. Link acquisitions · '+a.locks+'.');
   }
  }
  const bound=(v,r)=>v==null?'Unreachable':(v===r.cap?'≥ ':'')+num(v,5);
  table('bounds',['One uncertainty at a time','5σ limit',o.power+'% limit'],detail.limits.map(r=>[O.fields[r.key][0],bound(r.limit5,r),bound(r.limitPower,r)]));
  txt('pairs',detail.trials.length?detail.hits+' of '+detail.trials.length+' gravity injections crossed 5σ. Paired null crossings · '+detail.nulls+'. Trials hold the pointing realization fixed and omit the separate cyclic stress. They cannot validate a 5σ false-alarm rate.':'Insufficient independent optical data for a fit. Try reducing losses or extending the observation.');
  if(o.environment&&detail.trials.length)txt('pairs',detail.hits+' of '+detail.trials.length+' nominal injections crossed 5σ. Null crossings · '+detail.nulls+'. Trials hold the exposure and pointing fixed, omit bounded delays and cannot establish a 5σ false-alarm rate.');
  table('controls',['Configuration','Usable samples','Expected signal'],detail.controls.map(r=>[r.name,r.samples,z(r.z)]));
  $('pairs-csv').disabled=!detail.trials.length;
  $('cursor').max=a.minutes;$('cursor').value=a.firstTarget??a.minutes;draw();
 }
 function open(settings){
  clear();$('panel').hidden=false;document.getElementById('gs-single').hidden=true;
  fill(settings.optical);
  try{GrailSurvey.validate(settings);}catch(e){txt('status',e.message);return;}
  $('stop').hidden=false;$('run').disabled=true;
  txt('status','Preparing optical replay…');
  const w=worker=new Worker('survey-worker.js?v=80');
  const fail=t=>{if(w===worker){clear();txt('status',t);}};
  w.onerror=e=>fail(e.message||'Optical worker stopped.');
  w.onmessage=({data})=>{
   if(w!==worker)return;
   if(data.error)fail(data.error);
   else if(data.status)txt('status',data.status);
   else if(data.study){study=data.study;$('run').disabled=false;$('stop').hidden=true;render();}
   else if(data.selection&&data.seq===seq){detail=data.selection;showDetail();}
  };
  w.postMessage({settings});
 }
 $('form').oninput=()=>{clear();txt('status','Settings changed. Compare again to update the study.');};
 $('form').onsubmit=e=>{
  e.preventDefault();
  const optical=read();
  open({version:1,optical,...(optical.mitigation&&retained?{focus:retained}:{})});
 };
 $('confirm').onclick=()=>{
  const o=read();
  open({version:1,focus:key,optical:{...o,seed:724816,mitigation:{...o.mitigation,histories:512}}});
 };
 $('reset').onclick=()=>open({version:1,optical:!$('gap-input').hidden?MultiDay.adaptive():!$('od-model-box').hidden?($('od-link-box').hidden?MultiDay.settings():$('od-noise-box').hidden?MultiDay.joint():MultiDay.segmented()):!$('od-controls').hidden?OrbitStudy.settings():!$('track-controls').hidden?Tracking.settings():!$('redshift').hidden?R.settings():$('comb').hidden?O.defaults:{...O.defaults,environment:Comb.defaults,...($('mit').hidden?{}:{mitigation:M.defaults}),...($('search').hidden?{}:{power:50,optimization:Q.defaults})}});
 $('stop').onclick=()=>{clear();txt('status','Study stopped.');};
 $('window').onchange=()=>pick(study.rows.find(a=>a.key===$('window').value));
 $('best').onclick=()=>pick(study.rows[0]);
 $('fast').onclick=()=>pick(study.rows.filter(a=>a.first5!=null).sort((a,b)=>a.first5-b.first5)[0]);
 function draw(){
  if(!detail||!shown())return;
  const c=$('chart'),w=c.clientWidth,h=c.clientHeight;
  if(!w)return;
  const ctx=c.getContext('2d'),scale=window.devicePixelRatio||1;
  c.width=w*scale;c.height=h*scale;ctx.scale(scale,scale);
  const k=$('metric').value,rows=detail.trace,values=rows.map(r=>r[k]),gravity=k==='expected_z';
  const lo=Math.min(0,...values),hi=Math.max(gravity?study.family:1e-9,...values);
  const x=i=>59+i*(w-73)/(rows.length-1),y=v=>h-28-(v-lo)*(h-48)/(hi-lo);
  $('metric').parentElement.parentElement.classList.toggle('ot-geometry',!gravity);
  ctx.font='11px system-ui';
  for(let j=0;j<=4;j++){
   const n=lo+(hi-lo)*j/4;
   ctx.fillStyle='#2e475e';ctx.fillRect(59,y(n),w-73,1);
   ctx.fillStyle='#ccdfef';ctx.textAlign='right';ctx.fillText(num(n,3),54,y(n)+3);
   ctx.textAlign=j===4?'right':'left';ctx.fillText(Math.round(j*(rows.length-1)/4)+' min',x(j*(rows.length-1)/4),h-7);
  }
  ctx.fillStyle='#ad779447';
  rows.forEach((r,i)=>{if(r.reason!=='locked')ctx.fillRect(x(i-.5),10,Math.max(1,x(1)-x(0)),h-36);});
  if(gravity)for(const [n,color] of [[5,'#ffca81'],[study.family,'#c7a0ff']]){
   ctx.strokeStyle=color;ctx.setLineDash([5,4]);ctx.beginPath();ctx.moveTo(x(0),y(n));ctx.lineTo(w-14,y(n));ctx.stroke();
  }
  ctx.lineWidth=2;ctx.strokeStyle='#7bf0ce';ctx.setLineDash([]);ctx.beginPath();
  rows.forEach((r,i)=>i?ctx.lineTo(x(i),y(r[k])):ctx.moveTo(x(i),y(r[k])));ctx.stroke();
  const i=+$('cursor').value,r=rows[i];
  ctx.fillStyle='white';ctx.fillRect(x(i),10,1,h-35);ctx.beginPath();ctx.arc(x(i),y(r[k]),4,0,Math.PI*2);ctx.fill();
  txt('reading',time(r.utc_minute)+' UTC · '+i+' min · '+r.reason+' · '+z(r.expected_z)+' · '+r.range_km+' km · '+num(r.range_rate_m_s)+' m/s · '+num(r.doppler_MHz)+' MHz · '+num(r.received_pW)+' pW · '+r.clearance_km+' km clearance'+(metrics[k]||extraMetrics[k]||redMetrics[k]?' · '+(metrics[k]||extraMetrics[k]||redMetrics[k])+' = '+num(r[k],6):''));
 }
 $('cursor').oninput=$('metric').onchange=draw;
 $('chart').onclick=e=>{$('cursor').value=Math.round((e.offsetX-59)*detail.selected.minutes/(e.currentTarget.clientWidth-73));draw();};
 new ResizeObserver(draw).observe($('chart'));
 const config=()=>({...study.settings,focus:key});
 function csv(name,rows){
  const fields=Object.keys(rows[0]);
  EHTView.download((study.settings.optical.environment?'comb-':'optical-')+name+'.csv',[fields.join(','),...rows.map(r=>fields.map(k=>r[k]).join(','))].join('\r\n'),'text/csv');
 }
 $('arcs').onclick=()=>csv('intervals',study.rows);
 for(const k of ['validation','durations','daily','checks'])$(k).onclick=()=>csv(k,study[k]);
 $('models').onclick=()=>csv('comparison',study.comparison);
 $('pairs-csv').onclick=()=>csv('trials',detail.trials);
 $('cases').onclick=()=>csv('controls',detail.controls);
 $('history-csv').onclick=()=>csv('paired-histories',detail.histories);
 $('curve-csv').onclick=()=>csv('calibration',detail.calibration);
 $('summary-csv').onclick=()=>csv('reliability',detail.controls);
 for(const k of ['trace','limits','sweep'])$(k).onclick=()=>csv(k,detail[k]);
 $('json').onclick=()=>EHTView.download('optical-study.json',JSON.stringify({...study,settings:config(),detail}),'application/json');
 $('save').onclick=()=>document.getElementById('tx-save').click();
 $('share').onclick=()=>{if(!Accounts.data||!Accounts.share)return txt('status','Sign in to share or download the study JSON.');document.getElementById('tx-share').click();};
 return {open,shown,hide(){clear();$('panel').hidden=true;},
  snapshot:()=>study&&shown()?{survey:config()}:{},
  summary:()=>shown()&&study?(study.orbits?.field?(study.orbits.nav?'Gravity and AFS · ':study.orbits.noise?'GRAIL segments · '+study.orbits.noise+' · ':study.orbits.maneuvers?'Joint GRAIL · ':'Multi-day GRAIL · ')+MultiDay.labels[study.orbits.field]+' · '+num(100*study.orbits.summary[0].detect_rate)+'% conditional detections · ':study.orbits?'Independent GRAIL orbit study · '+num(100*study.orbits.summary[0].detect_rate)+'% conditional detections · ':study.tracking?'GRAIL tracking · independent calibration unverified · '+num(100*study.tracking.summary[0].detect_rate)+'% conditional detections · ':study.settings.optical.redshift?'Clock and orbit optimizer · '+num(100*study.validation[2].detect_rate)+'% detections · ':study.settings.optical.optimization?'GRAIL optimizer · '+num(100*study.validation[2].target_rate)+'% at target · ':study.settings.optical.mitigation?'Comb stabilization · '+study.comparison[1].meets5+' protected at 5σ · ':study.settings.optical.environment?'Comb environment · '+study.protected5+' protected at 5σ · ':'Optical transfer · ')+O.models[study.settings.optical.model]+' · '+study.rows.length+' intervals':''};
}
