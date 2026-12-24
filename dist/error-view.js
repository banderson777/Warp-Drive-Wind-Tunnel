'use strict';
function ErrorView(){
 const $=k=>document.getElementById('es-'+k),e=ErrorStudy,ref=$('reference');
 const add=(el,tag,t)=>{const n=document.createElement(tag);n.textContent=t;el.append(n);return n;};
 const num=(v,n=4)=>Number.isFinite(v)?String(+v.toPrecision(n)):'—';
 const group=(title,fields)=>{
  add($('fields'),'h4',title);
  const row=add($('fields'),'div','');row.className='fl-fields';
  for(const [k,label] of Object.entries(fields)){
   const [min,max]=e.ranges[k];
   Object.assign(add(add(row,'label',label),'input',''),{id:'es-'+k,type:'number',step:'any',min,max,required:true});
  }
 };
 group('Orbit and clock noise',{orbit:'Radial σ · mm',speed:'Speed σ · µm/s',rho:'Pair correlation ρ',memory:'Correlation time · min',floor:'Clock σy floor · 1 h'});
 group('Differential thermal cycle',{amplitude:'Amplitude · K',period:'Period · min',phase:'Phase · °',coefficient:'Clock sensitivity · 1/K',thermalDelay:'Delay · fs/K'});
 group('Differential link and calibration',{offset:'Fixed delay · ps',ripple:'Ripple · fs',linkPhase:'Ripple phase · °',calibration:'Thermal & link removal · %'});
 add($('fields'),'p','Orbit uncertainties are per spacecraft. Use −1 to +1 for the correlation between spacecraft. Link ripple runs at twice the thermal frequency. Calibration reduces both systematic effects proportionally.');
 const keys=Object.keys(e.defaults);
 function fill(x){
  $('options').hidden=$('options').disabled=!x;
  if(x)for(const k of keys)$(k).value=x[k];
  ref.open=!x;ref.firstElementChild.hidden=!x;
  $('csv').hidden=$('report').hidden=!x;
 }
 $('reset').onclick=()=>{fill(e.defaults);$('options').dispatchEvent(new Event('input',{bubbles:true}));};
 function read(){return $('options').disabled?{}:{effects:Object.fromEntries(keys.map(k=>[k,$(k).valueAsNumber]))};}
 function render(d,p,total,goal){
  if(!d)return;
  const r=$('report'),rows=d.rows,a=rows[5],b=rows[6],pct=p.effects.calibration,need=d.summary.required_calibration_pct;
  const status=x=>x.pass?'meets':'misses';
  document.getElementById('pc-status').textContent='Combined margin '+num(a.margin)+' '+status(a)+' the '+num(goal)+' target. After '+pct+'% calibration, the margin is '+num(b.margin)+' and '+status(b)+' the target. '+(need===null?'Random noise alone exceeds the budget.':need?'At least '+Math.ceil(need*100)/100+'% removal is needed.':'No calibration is required for isolation in this window.');
  r.replaceChildren();
  const pair=add(r,'div','');pair.className='pc-pair';
  const left=add(pair,'div',''),right=add(pair,'div','');
  add(left,'h4','Windows meeting the isolation target');
  for(const v of rows){
   const line=add(left,'div','');line.className='es-line';
   add(line,'span',v.name);
   const bar=add(line,'div','');add(bar,'div','').style.width=100*v.windows_met/total+'%';
   add(line,'strong',v.windows_met.toLocaleString());
  }
  add(left,'p','Each single effect adds to the same white reference. Counts use all '+total.toLocaleString()+' eligible, overlapping intervals.');
  add(right,'h4','Selected window · expected AFS RMS');
  function table(parent,headers){
   const box=add(parent,'div','');box.className='fl-scroll';
   const t=add(box,'table',''),tr=add(add(t,'thead',''),'tr','');
   for(const h of headers)add(tr,'th',h);
   const body=add(t,'tbody','');
   return cells=>{const row=add(body,'tr','');for(const v of cells)add(row,'td',v);};
  }
  const step=table(right,['Correction','Position · mm','Time · ps']);
  step(['None',num(a.before_mm,6),num(a.before_ps,6)]);
  step(['Gravity',num(a.after_mm,6),num(a.after_ps,6)]);
  step(['Gravity + calibration',num(b.after_mm,6),num(b.after_ps,6)]);
  add(right,'p',!a.fixes?'No valid fixes. Change the mask or satellite count.':!a.exposed?'Neither test transmitter was visible at a valid fix.':a.exposed+' of '+a.fixes+' fixes see a test transmitter. Opposing biases can cancel, so a correction can increase RMS.');
  const mission=add(r,'details','');
  add(mission,'summary','Compare navigation errors across all windows');
  add(mission,'p','Median expected RMS across '+a.windows_with_fixes.toLocaleString()+' windows with valid fixes. Before and after refer to gravity correction. The last row includes calibration at both steps.');
  const med=table(mission,['Scenario','Before · mm','After · mm','Before · ps','After · ps']);
  for(const v of rows)med([v.name,...['before_mm','after_mm','before_ps','after_ps'].map(k=>num(v['median_'+k],7))]);
  add(r,'h4','Selected window · error contributions');
  const item=table(r,['Scenario','Margin','Target','Linear σ','Quadratic σ','Worst |bias|','After · mm','After · ps']);
  for(const v of rows)item([v.name,num(v.margin),v.pass?'Meets':'Misses',num(v.linear_sd),num(v.quadratic_sd),num(Math.max(v.linear_bound,v.quadratic_bound)),num(v.after_mm,6),num(v.after_ps,6)]);
  add(r,'p','Bias and uncertainty use a gravity scale of 1 for the predicted signal. After includes gravity correction. Only the last row also removes '+pct+'% of thermal and link errors.');
  const [u,v]=d.simulation;
  add(r,'p','At the chosen phases, '+u.injected_pct+'% of '+u.trials.toLocaleString()+' injected trials passed both drift tests, versus '+v.injected_pct+'% with calibration. Null passes were '+u.null_hits+' and '+v.null_hits+'. Seed '+p.seed+'. This sample cannot verify rare false-alarm rates.');
  const more=add(r,'details','');
  add(more,'summary','Model assumptions, detection test and references');
  for(const t of [e.method,
   'The two gravity fits allow free motion and linear or quadratic clock drift per arc. Use the smaller margin. The null threshold is '+p.threshold+'σ + B and the least favorable signal is 1 − B. The joint power goal of '+p.power+'% splits the allowed miss probability across both tests. A negative margin indicates overlapping bias bounds.',
   'Radial and speed errors are independent processes with exponential memory. Common errors cancel in the differential clock, while radial errors also project onto each line of sight. The floor combines six correlated-in-time frequency processes with time constants from 1 to 1,024 minutes, normalized to each clock’s Allan deviation at one hour.',
   'Temperature drives fractional frequency and group delay. Phases start at J2000 + 383832000 TDB seconds. A constant link delay cancels under differencing but biases AFS. AFS uses opposite halves of the differential timing error on two synthetic transmitters and assumes exact gravity correction. These are forecasts using GRAIL sampling, not flight performance measurements.'])add(more,'p',t);
  for(const [name,url] of [['NIST frequency stability handbook','https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication1065.pdf'],['NIST time transfer','https://tf.nist.gov/general/pdf/1288.pdf'],['Laser ranging system delays','https://ilrs.cddis.eosdis.nasa.gov/lw21/docs/2018/papers/Session5_Schreiber_paper.pdf']]){
   Object.assign(add(add(more,'p',''),'a',name),{href:url,target:'_blank',rel:'noopener'});
  }
  $('csv').onclick=()=>{
   const header=Object.keys(rows[0]);
   EHTView.download('afs-error-budget.csv',[header.join(','),...rows.map(r=>header.map(k=>r[k]).join(','))].join('\r\n'),'text/csv');
  };
 }
 return {fill,read,render};
}
ErrorView.findings=(data,valid,txt)=>{
 const c=data.counts,n=i=>c.error_cases[i].passes.toLocaleString();
 txt('finding',n(5)+' of '+data.rows.length.toLocaleString()+' windows meet the target with all errors included');
 txt('counts',n(0)+' meet the white-noise target and '+n(6)+' meet the target after calibration. Of '+c.tested.toLocaleString()+' intervals screened, '+c.consistent+' passed the original GRAIL observation test. The error budget is simulated.');
 if(!valid.length)return;
 const series=u=>[5,5,6].map((i,j)=>c.error_cases[i]['median_'+(j?'after_':'before_')+u].toPrecision(4)).join(' → ');
 txt('impact','Median AFS RMS across '+valid.length.toLocaleString()+' windows with fixes, from uncorrected to gravity correction to gravity plus calibration, is '+series('mm')+' mm in position and '+series('ps')+' ps in time.');
};
