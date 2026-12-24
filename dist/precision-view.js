'use strict';
function PrecisionView(){
 const $=k=>document.getElementById('pc-'+k),gs=k=>document.getElementById('gs-'+k);
 const text=(k,t)=>$(k).textContent=t;
 const add=(el,tag,t)=>{const n=document.createElement(tag);n.textContent=t;el.append(n);return n;};
 const num=(v,n=4)=>Number.isFinite(v)?String(+v.toPrecision(n)):'—';
 const es=ErrorView(),kf=JointView(),cp=CarrierView(),iso=IsolationView(),rq=RequirementsView();
 const setFields=Object.keys(Precision.defaults).filter(k=>k!=='version');
 const baseIntro=gs('explain').textContent;
 let detail,settings;
 Precision.profiles.forEach(([name,d])=>$('profile').append(new Option(name,d)));
 $('profile').append(new Option('Custom stability',''));
 function sync(){
  $('profile').value=Precision.profiles.some(([,v])=>v===+$('adev').value)?$('adev').valueAsNumber.toString():'';
 }
 $('profile').onchange=()=>{
  if($('profile').value)$('adev').value=$('profile').value;
  else{$('adev').focus();$('adev').select();}
 };
 $('adev').oninput=sync;
 const scroll=()=>{if(!$('result').hidden)$('result').scrollIntoView({block:'start'});};
 $('up').onclick=scroll;
 $('windows').onclick=()=>gs('map').parentElement.scrollIntoView({block:'start'});
 $('save').onclick=()=>gs('save').click();
 function fill(p){
  es.fill(p?.effects);kf.fill(p?.filter);cp.fill(p?.carrier);iso.fill(p);rq.fill(p?.requirements);
  $('form').hidden=$('form').disabled=!p;
  gs('title').textContent=p?.requirements?.fusion?'AFS, laser ranging and optical clocks':p?.requirements?.technology?'Can available technology reach 5σ with AFS alone?':p?.requirements?'Clock, orbit and observation requirements for AFS':p?.isolation?'Can AFS alone isolate time dilation at 5σ?':p?.carrier?'Carrier tracking and multi-satellite ranging':p?.filter?'Joint clock and orbit estimation':p?.effects?'Gravitational time dilation and AFS error budget':p?'Clock and tracking requirements':'GRAIL mission search';
  gs('intro').hidden=!!p;
  gs('run').textContent=p?'Simulate mission':'Search mission';
  gs('drift').parentElement.hidden=!!p;
  if(p){for(const k of setFields)$(k).value=p[k];sync();}
 }
 function read(){
  if($('form').disabled)return;
  return {...Precision.defaults,...es.read(),...kf.read(),...cp.read(),...iso.read(kf.read()),...rq.read(),...Object.fromEntries(setFields.map(k=>[k,Number($(k).value)]))};
 }
 function configure(p){
  $('result').hidden=true;$('up').hidden=!p;
  const opts=gs('sort');
  for(const o of [...opts.options])if(o.dataset.design)o.remove();
  if(p){
   for(const [key,name] of p.effects?[['combined_after_mm','Largest corrected position RMS'],['calibrated_margin','Calibrated margin'],['robust_margin','Combined margin']]:[['clock_only_adev','Clock-only tolerance'],['tracking_only_um','Range-only tolerance'],['design_snr','Predicted gravity SNR']]){
    const opt=new Option(name,key);opt.dataset.design='yes';opts.prepend(opt);
   }
  }
  opts.value=p?.effects?'robust_margin':p?'design_snr':'score';
  gs('head').replaceChildren();
  for(const t of ['Start · UTC','Hours',...(p?.effects?['Margin','Cal. margin','After · mm','Cal. · mm']:p?['SNR','Clock only · σy','Range only · µm','After · mm']:['Score × 10⁶','Gravity · ps','Code · ps','AFS · mm']),'Fixes'])add(gs('head'),'th',t);
  gs('explain').textContent=p?.effects?'Larger margins favor isolation. Position RMS includes gravity correction in both columns. Cal. includes thermal and link calibration.':p?'Clock-only and range-only limits assume every other source of noise is zero. Select a start time for joint requirements and the simulated AFS position after correction.':baseIntro;
 }
 function pending(r){
  detail=null;$('result').hidden=!r;$('body').hidden=true;
  if(!r)return;
  text('title',r.day+' · '+String(r.hour).padStart(2,'0')+':00 UTC · '+r.hours+' h');
  text('status',gs('panel').classList.contains('rq-active')?'Solving conditional error limits and testing the candidate design…':'Computing precision limits and simulating 1,000 clock pairs…');
 }
 function plot(){
  if(!detail||$('body').hidden)return;
  const el=$('frontier'),w=el.clientWidth,h=el.clientHeight;
  if(!w)return;
  const dpr=window.devicePixelRatio||1;
  el.width=w*dpr;el.height=h*dpr;
  const ctx=el.getContext('2d');ctx.scale(dpr,dpr);
  const {curve,clock_only_adev,tracking_only_um}=detail.limits;
  const maxX=clock_only_adev*1.07,maxY=tracking_only_um*1.07;
  const x=v=>66+(w-94)*v/maxX,y=v=>h-52-(h-85)*v/maxY;
  ctx.fillStyle='#b8d4e9';ctx.font='11px system-ui';ctx.fillText('One-way range error (µm)',10,16);
  for(let i=0;i<=3;i++){
   const a=i*maxX/3,b=i*maxY/3;
   ctx.fillStyle='#223c55';ctx.fillRect(66,y(b),w-94,1);ctx.fillRect(x(a),33,1,h-85);
   ctx.fillStyle='#b8d4e9';ctx.textAlign='right';ctx.fillText(num(b,3),60,y(b)+4);
   ctx.textAlign='center';ctx.fillText(i?a.toExponential(1):'0',x(a),h-32);
  }
  ctx.fillText('Fractional Allan deviation at 1 s',w/2+10,h-8);
  const valid=curve.filter(t=>t.range_um!=null);
  if(valid.length){
   ctx.beginPath();ctx.moveTo(x(0),y(0));
   for(const v of valid)ctx.lineTo(x(v.adev),y(v.range_um));
   ctx.lineTo(x(valid.at(-1).adev),y(0));ctx.closePath();ctx.fillStyle='#1b685e';ctx.fill();
   ctx.strokeStyle='#77f0d2';ctx.lineWidth=2;ctx.stroke();
  }
  if(settings.adev<=maxX&&settings.range<=maxY){
   ctx.fillStyle='#ffd078';ctx.beginPath();ctx.arc(x(settings.adev),y(settings.range),5,0,Math.PI*2);ctx.fill();
  }
  text('range-note',(valid.length?'Teal meets the design target. ':'Orbit uncertainty alone exceeds the budget. ')+(settings.adev<=maxX&&settings.range<=maxY?'Gold marks your settings.':'Your settings fall outside this chart.'));
 }
 new ResizeObserver(plot).observe($('frontier'));
 function render(d,p,total,comparison,trace){
  detail=d;settings=p;$('body').hidden=false;
  const {limits:l,selected:r,simulation:s}=detail;
  text('status',(r.design_pass?'Meets':'Misses')+' the modeled '+p.threshold+'σ threshold at '+p.power+'% joint power. Expected SNR is '+num(r.linear_snr)+' with linear drift and '+num(r.quadratic_snr)+' with quadratic drift. Both must reach '+num(r.required_snr)+'.');
  $('limits').replaceChildren();$('compare').replaceChildren();$('cards').replaceChildren();
  for(const [title,val] of [['Clock · σy (1 s)',p.adev.toExponential(2)],['Link timing · fs',num(l.noise_fs.link)],['AFS before · mm',num(r.expected_before_mm)],['AFS after · mm',num(r.expected_after_mm)]]){
   add(add($('cards'),'div',title),'strong',val);
  }
  for(const [name,key,limit] of [['Clock · σy','adev',l.max_adev],['Range · µm','range',l.max_range_um],['Speed · µm/s','velocity',l.max_velocity_um_s],['Radial · mm','radial',l.max_radial_mm]]){
   const row=add($('limits'),'tr','');
   for(const v of [name,limit===null?'Blocked':num(limit),num(l.balanced[key])])add(row,'td',v);
  }
  for(const v of [{name:'Your settings',adev:p.adev,...r},...detail.compare]){
   const tr=add($('compare'),'tr','');
   for(const t of [v.name,num(v.adev),num(v.design_snr),v.design_pass?'Meets':'Misses',v.windows_met.toLocaleString()+' / '+total.toLocaleString(),num(v.expected_before_mm,6),num(v.expected_after_mm,6),num(v.expected_after_ps,6)])add(tr,'td',t);
  }
  text('afsnote',r.fixes?r.fixes+' simulated fixes, '+r.affected+' with an affected link. Receiver timing RMS changes from '+num(r.expected_before_ps)+' to '+num(r.expected_after_ps)+' ps after gravity correction. '+(!r.affected?'Both test clocks were below the mask throughout.':'The AFS range setting applies to all visible satellites.'):'No valid AFS fixes for this geometry. Try lowering the mask or increasing the constellation.');
  text('trials',s?'Seed '+p.seed+' · '+s.passes+' of '+s.trials+' injected signals cleared both thresholds. '+s.null_passes+' null trials also cleared them. This sample checks the noise model and cannot establish rare false-alarm rates.':'The gravity term is degenerate with motion or drift.');
  es.render(d.effects,p,total,r.required_snr);
  if(d.filter?.isolation)iso.render(d.filter.isolation,p,comparison,trace);
  else if(d.filter)kf.render(d.filter,p,comparison,trace);
  if(d.filter?.carrier)cp.render(d.filter,p,comparison,trace);
  if(d.filter?.isolation?.requirements)rq.render(d.filter.isolation.requirements,p,comparison);
  plot();
 }
 $('apply').onclick=()=>{
  const p={...settings,...detail.limits.balanced};
  for(const k of ['adev','range','velocity','radial'])p[k]=+(p[k]*.99).toPrecision(7);
  fill(p);gs('form').scrollIntoView();gs('form').requestSubmit();
 };
 function csv(name,rows){
  const keys=Object.keys(rows[0]);
  EHTView.download('precision-'+name+'.csv',[keys.join(','),...rows.map(r=>keys.map(k=>r[k]).join(','))].join('\r\n'),'text/csv');
 }
 $('curve').onclick=()=>csv('limits',detail.limits.curve);
 $('csv').onclick=()=>csv('comparison',[{name:'Selected',adev:settings.adev,...detail.selected},...detail.compare]);
 return {fill,read,configure,pending,render,scroll,reset(){detail=null;$('result').hidden=true;}};
}
