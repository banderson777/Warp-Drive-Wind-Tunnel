'use strict';
function ValidationView(context){
 const $=k=>document.getElementById('qa-'+k),tx=k=>document.getElementById('tx-'+k),A=AFSValidation;
 const tabs=[...$('lab').querySelectorAll('nav button')],pages=['fixture','limits','run','results'];
 const boxes=[...$('fixture').querySelectorAll('input')];
 let step=0,current=null,lastRun='',live=false,lastPlan='',lastPower='';
 const text=(k,v)=>$(k).textContent=v;
 const num=x=>Number.isFinite(x)?String(+x.toFixed(5)):'—';
 function add(box,tag,s){const n=document.createElement(tag);n.textContent=s;box.append(n);return n;}
 for(const [k,[title,value]] of Object.entries(A.fields)){
  const input=add(add($('inputs'),'label',title),'input','');
  input.id='qa-field-'+k;input.required=true;
  if(value===undefined){input.maxLength=48;input.placeholder=k==='fixture'?'Lab pair A':'Record ID';}
  else{input.type='number';input.step='any';input.value=value??'';input.placeholder='Required';}
 }
 function load(p){for(const k of Object.keys(A.fields))$('field-'+k).value=p[k];}
 function read(){
  return A.profile(Object.fromEntries(Object.keys(A.fields).map(k=>{
   const n=$('field-'+k);return [k,n.type==='number'?n.valueAsNumber:n.value.trim()];
  })),context().options);
 }
 function budget(){
  const {result,options,tag}=context(),power=!tx('pair').hidden;
  const command=tx('pair').textContent;
  if(lastPlan!==tag||lastPower!==command){
   boxes.forEach(b=>b.checked=false);
   lastPlan=tag;lastPower=command;
  }
  $('duration').hidden=options.seconds===12;
  text('ready',options.seconds+' s · '+options.rate/1e6+' MS/s · '+(power?'Power margin accepted':'Power bounds required'));
  let hint='',valid=false;
  if(!result||options.seconds!==12)hint='Select a valid 12 s waveform.';
  else if(!power)hint='Enter all three verified power limits in Cable setup.';
  else if(!boxes.every(b=>b.checked))hint='Confirm the three fixture checks.';
  else if(step!==0){
   try{read();valid=true;}catch(e){hint=e.message;}
  }
  text('hint',step===3?'':hint);
  $('next').disabled=step!==3&&!!hint;
  $('download').disabled=!valid;
  $('command').hidden=!valid;
  text('command',valid?command.replace('afs-'+tag+'.json','afs-'+tag+'-validation.json --validate'):'');
 }
 function select(n){
  step=n;pages.forEach((k,i)=>{$(k).hidden=n!==i;tabs[i].setAttribute('aria-pressed',String(n===i));});
  text('step','Step '+(step+1)+' of 4');
  $('back').hidden=step===0;
  text('next',['Set limits','Prepare run','View report','New validation'][n]);budget();
 }
 function open(show){
  $('lab').hidden=!show;$('guide').setAttribute('aria-expanded',String(show));
  if(show)select(step);
 }
 $('guide').onclick=()=>open($('lab').hidden);
 tabs.forEach((t,i)=>t.onclick=()=>select(i));
 $('back').onclick=()=>select(Math.max(0,step-1));
 $('next').onclick=()=>{
  if(step===3){boxes.forEach(b=>b.checked=false);select(0);}
  else select(step+1);
 };
 $('budget').onclick=()=>tx('limits').click();
 $('duration').onclick=()=>{tx('seconds').value='12';tx('seconds').dispatchEvent(new Event('input',{bubbles:true}));};
 $('lab').oninput=budget;
 $('monitor').onclick=()=>{select(3);tx('key').focus();};
 $('download').onclick=()=>{
  budget();if($('download').disabled)return;
  const {model,options,tag,result}=context();
  const plan={...AFSCable.pack(model,options,tag,result),validation:read()};
  EHTView.download('afs-'+tag+'-validation.json',JSON.stringify(plan,null,2),'application/json');
 };
 const advice={
  setup:'Check the serials, channel 0, supported sample rate and gain readback.',
  reference:'Check the reference distribution, lock sensors, PPS polarity and common epoch. Repeat the full procedure.',
  calibration:'Check the independent path delay, fixed gain, attenuation, clipping and probe quality. Recalibrate after changes.',
  stability:'Inspect the residual trace, tracking gaps, timestamp continuity and driver errors.',
  canceled:'The operator stopped this run. Repeat the full procedure for a verdict.'
 };
 function render(r,connected){
  live=connected;current=r?.validation?r:null;
  const a=current?.validation;
  $('table').replaceChildren();text('meta','');
  $('files').hidden=!a||!['complete','stopped'].includes(r.phase);
  if(!a){
   delete $('verdict').dataset.state;
   lastRun='';text('summary','10 MHz + PPS · calibration · stability');text('verdict','Awaiting test');
   text('advice',r?'This run has no hardware validation profile. Use the guided plan to capture the required evidence.':'Connect the read-only monitor or import a validation report.');return;
  }
  const p=a.profile,result=A.evaluate(r),verdict=result.verdict;
  const state=live&&verdict==='INCOMPLETE'&&r.phase!=='stopped'?'RUNNING':verdict;
  if(lastRun!==r.utc){
   lastRun=r.utc;load(p);boxes.forEach(b=>b.checked=false);select(3);open(true);
  }
  text('verdict',state);$('verdict').dataset.state=state;
  text('summary',p.fixture+' · '+state+' · '+a.stage);
  text('advice',verdict==='DEMO'?'Synthetic evidence cannot qualify hardware.':
   a.fault?(a.side?a.side+' · ':'')+advice[a.fault]+' See the local terminal for details.':
   verdict==='PASS'?'All checks passed for this configuration and 12 s observation.':
   verdict==='FAIL'?'Outside the recorded limits or missing evidence. '+advice.stability:
   live?'Monitoring '+a.stage+'. Check the local terminal for prompts.':'Partial snapshot. Import the final timing report for a verdict.');
  text('meta',p.fixture+' · '+r.utc+' · PRN '+r.prn+' · '+r.rate/1e6+' MS/s · '+a.bursts+'/2 bursts · TX/RX gains '+num(a.tx_gain_db)+' / '+num(a.rx_gain_db)+' dB. Reference '+p.standard+' · '+num(p.expected_ns)+' ± '+num(p.uncertainty_ns)+' ns · Probe median '+num(result.offset_ns)+' ns · Signed error '+num(result.calibration_error_ns)+' ns.');
  const table=add($('table'),'table',''),head=add(table,'tr','');
  table.setAttribute('aria-label','Hardware validation checks');
  for(const name of ['Check','Observed','Criterion','Result'])add(head,'th',name);
  for(const t of result.tests){
   const row=add(table,'tr','');
   for(const s of [t.name,t.value==null?'—':num(t.value)+' '+t.unit,t.criterion])add(row,'td',s);
   add(row,'td',t.status).dataset.state=t.status;
  }
 }
 $('json').onclick=()=>{
  if(!current)return;
  EHTView.download('afs-'+current.tag+'-validation-report.json',JSON.stringify({...current,assessment:A.evaluate(current)},null,2),'application/json');
 };
 $('csv').onclick=()=>{
  if(!current)return;
  const r=current,p=r.validation.profile,result=A.evaluate(r);
  const rows=result.tests.map(t=>[r.tag,r.utc,p.fixture,p.standard,r.mode,r.prn,r.rate,p.expected_ns,p.uncertainty_ns,result.verdict,t.name,t.value,t.unit,t.criterion,t.status]);
  EHTView.download('afs-'+r.tag+'-checks.csv',['plan,utc,fixture,reference,mode,prn,rate_hz,reference_ns,uncertainty_ns,verdict,check,value,unit,criterion,status',...rows.map(row=>row.join(','))].join('\r\n'),'text/csv');
 };
 $('save').onclick=()=>tx('save').click();
 select(0);render(null,false);
 return {render,budget,load};
}
