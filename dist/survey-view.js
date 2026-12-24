'use strict';
function SurveyView(replay){
 const $=id=>document.getElementById('gs-'+id),D=GrailSurvey.defaults;
 const txt=(id,t)=>$(id).textContent=t,num=x=>Number.isFinite(x)?String(+x.toPrecision(4)):'—';
 const label=r=>r.day+' '+String(r.hour).padStart(2,'0')+':00';
 const add=(n,tag,t)=>{const el=document.createElement(tag);el.textContent=t;n.append(el);return el;};
 let worker,result,choice,trace,rows=[],page=0,seq=0,grid=[];
 const pc=PrecisionView();
 let experiment,focus;
 const keyOf=r=>r.day+'/'+r.hour+'/'+r.hours;
 const config=()=>result?.settings.precision&&choice?{...result.settings,precision:{...result.settings.precision,focus:keyOf(choice)}}:result?.settings;
 const shown=()=>!$('panel').hidden;
 function stop(){
  worker?.terminate();worker=null;$('stop').hidden=true;$('run').disabled=false;
 }
 function reset(){
  pc.reset();experiment=null;stop();result=choice=trace=null;rows=[];grid=[];$('results').hidden=true;txt('status','');
 }
 function draw(){
  if(!result||!shown())return;
  const c=$('map'),w=c.clientWidth,h=c.clientHeight;
  if(!w)return;
  const dpr=window.devicePixelRatio||1;
  c.width=w*dpr;c.height=h*dpr;
  const ctx=c.getContext('2d');ctx.scale(dpr,dpr);
  const days=result.coverage,dx=(w-32)/days.length,dy=(h-28)/24,key=$('sort').value;
  const max=grid.reduce((m,col)=>col.reduce((n,r)=>Math.max(n,r?.[key]||0),m),0);
  ctx.font='11px monospace';ctx.fillStyle='#c1d6ee';
  for(let j=0;j<24;j+=6)ctx.fillText(String(j).padStart(2,'0'),4,12+j*dy);
  const interval=Math.ceil(days.length/Math.max(1,Math.floor(w/85)));
  for(const [i,d] of days.entries()){
   const x=26+i*dx;
   if(i%interval===0&&x<w-33){ctx.fillStyle='#bfd7ee';ctx.fillText(d.day.slice(5),x,h-4);}
   for(let j=0;j<24;j++){
    const r=grid[i][j],v=r?.[key],y=4+j*dy;
    const t=Math.sqrt(Math.max(0,v||0)/(max||1));
    ctx.fillStyle=v==null?'#273242':'rgb('+Math.round(21+107*t)+','+Math.round(59+183*t)+','+Math.round(105+104*t)+')';
    ctx.fillRect(x,y,Math.max(1,dx-.3),dy-.6);
   }
   if(d.day==='2012-08-30'){ctx.fillStyle='#ffd498';ctx.fillRect(x,4,1,h-27);}
  }
  if(choice){
   const i=days.findIndex(d=>d.day===choice.day);
   ctx.strokeStyle='#ffcf73';ctx.lineWidth=2;ctx.strokeRect(25+i*dx,3+choice.hour*dy,dx+2,dy+1);
  }
 }
 function hit(e){
  const c=$('map'),i=Math.floor((e.offsetX-26)*grid.length/(c.clientWidth-32)),j=Math.floor((e.offsetY-4)*24/(c.clientHeight-28));
  return grid[i]?.[j];
 }
 $('map').onpointermove=e=>{const r=hit(e);txt('hover',r?label(r)+' UTC · '+r.hours+' h · '+num(r[$('sort').value]):'Select a cell to inspect a window.');};
 $('map').onclick=e=>{const r=hit(e);if(r){$('date').value=r.day;sort(r);}};
 new ResizeObserver(draw).observe($('map'));
 function select(r){
  choice=r;focus=r?keyOf(r):null;trace=null;$('trace').disabled=true;$('json').disabled=!!r;$('detail').hidden=!r;draw();
  for(const tr of $('list').children)tr.classList.toggle('gs-selected',tr.row===r);
  experiment=null;if(result.settings.precision)pc.pending(r);
  if(!r)return;
  txt('when',label(r)+' UTC · '+r.hours+' h');
  $('stats').replaceChildren();
  for(const [name,value] of [['Separable gravity',num(r.gravity_ps)+' ps'],['Projected code',num(r.code_ps)+' ps'],['Full AFS shift',num(r.afs_gravity_mm)+' mm'],['Separable AFS shift',num(r.afs_independent_mm)+' mm']]){
   const el=add($('stats'),'div',name);add(el,'strong',value);
  }
  txt('clock',r.epochs+' usable epochs · '+r.arcs+' continuous '+(r.arcs===1?'arc':'arcs')+' · '+num(r.retained_pct)+'% of gravity power remains. Fitted gravity scale '+num(r.gravity_scale)+' with standard error '+num(r.hac_se)+'. '+(r.consistent?'Passes both drift screens. Independent confirmation is needed.':'Gravity is unresolved under the two drift tests.'));
  txt('nav',r.fixes?r.affected_fixes+' of '+r.fixes+' simulated fixes see an affected transmitter. Full gravity timing shift '+num(r.afs_gravity_ps)+' ps RMS. Position RMS in the code replay changes from '+num(r.afs_before_mm)+' to '+num(r.afs_after_mm)+' mm after the gravity correction.':'No valid navigation fixes. Try a lower mask or more satellites.');
  worker.postMessage({window:r,seq:++seq});
 }
 function render(preferred){
  const n=Math.ceil(rows.length/8);
  txt('page',n?(page+1)+' / '+n:'No matches');$('prev').disabled=page===0;$('next').disabled=page+1>=n;
  $('list').replaceChildren();
  for(const r of rows.slice(8*page,8*page+8)){
   const tr=add($('list'),'tr','');tr.row=r;
   const button=add(add(tr,'td',''),'button',label(r));button.onclick=()=>select(r);
   for(const v of [r.hours,...(result.settings.precision?.effects?[num(r.robust_margin),num(r.calibrated_margin),num(r.combined_after_mm),num(r.calibrated_after_mm)]:result.settings.precision?[num(r.design_snr),num(r.clock_only_adev),num(r.tracking_only_um),num(r.expected_after_mm)]:[num(r.score*1e6),num(r.gravity_ps),num(r.code_ps),num(r.afs_gravity_mm)]),r.fixes])add(tr,'td',v);
  }
  select(preferred||rows[page*8]);
 }
 function sort(preferred){
  const k=$('sort').value,days=result.coverage;
  const sorted=k===(result.settings.precision?.effects?'robust_margin':result.settings.precision?'design_snr':'score')?result.rows:[...result.rows].sort((a,b)=>(b[k]??-1)-(a[k]??-1));
  const columns=new Map(days.map(d=>[d.day,Array(24).fill(null)]));
  for(const r of sorted)columns.get(r.day)[r.hour]??=r;
  grid=[...columns.values()];
  rows=sorted.filter(r=>!$('date').value||r.day===$('date').value);
  page=preferred?Math.floor(rows.indexOf(preferred)/8):0;
  render(preferred);
 }
 $('prev').onclick=()=>{page--;render();};$('next').onclick=()=>{page++;render();};
 $('sort').onchange=$('date').onchange=()=>sort();
 document.getElementById('pc-best').onclick=()=>{ if(result.comparison?.requirements)return designChoice(result.comparison.requirements.all[0]); $('date').value='';$('sort').value=result.settings.precision.effects?'robust_margin':'design_snr';sort(); };
 function display(data){
  stopBusy();result=data;$('results').hidden=false;
  const c=result.counts,p=data.settings.precision;pc.configure(p);
  txt('status',data.coverage.length+' days searched · '+data.rows.length.toLocaleString()+' eligible windows');
  txt('finding',!data.rows.length?'No windows meet these coverage filters':c.consistent?c.consistent+' windows passed both drift tests':'No eligible window isolated gravity under both drift tests');
  txt('counts',c.tested.toLocaleString()+' windows tested. Excluded '+c.coverage+' for coverage, '+c.tagAge+' for clock tag age and '+c.degenerate+' for insufficient variation. '+(c.consistent?'Candidates require independent confirmation.':'The ranking shows sensitivity to gravity.'));
  const valid=data.rows.filter(r=>r.fixes).sort((a,b)=>a.afs_gravity_mm-b.afs_gravity_mm);
  const mid=Math.floor(valid.length/2),last=valid.at(-1);
  const median=last?(valid[mid].afs_gravity_mm+valid[Math.floor((valid.length-1)/2)].afs_gravity_mm)/2:0;
  txt('impact',last?'Across '+valid.length.toLocaleString()+' overlapping windows with fixes, the median simulated gravity shift is '+num(median)+' mm RMS. The largest is '+num(last.afs_gravity_mm)+' mm at '+label(last)+' UTC over '+last.hours+' h.':'No valid AFS fixes in this selection.');
  if(p){
   const passing=data.rows.filter(r=>r.design_pass).length;
   txt('finding',passing.toLocaleString()+' of '+data.rows.length.toLocaleString()+' eligible windows meet the simulated precision target');
   txt('counts',c.tested.toLocaleString()+' overlapping intervals screened · '+c.consistent+' passed the original GRAIL observation test. The forecasts substitute new clock and tracking noise for the measured residuals.');
   txt('impact',last?'With the simulated clocks, the largest full gravity shift is '+num(last.afs_gravity_mm)+' mm RMS. The separate navigation noise budget below includes AFS ranging.':'No valid receiver fixes in this selection.');
  }
  if(p?.requirements&&data.rows.length)RequirementsView.findings(data,txt);
  else if(p?.isolation&&data.rows.length)IsolationView.findings(data,txt);
  else if(p?.carrier&&data.rows.length)CarrierView.findings(data,txt);
  else if(p?.filter&&data.rows.length)JointView.findings(data,txt);
  else if(p?.effects)ErrorView.findings(data,valid,txt);
  $('date').replaceChildren(new Option('All dates',''));
  for(const d of data.coverage)$('date').append(new Option(d.day+' · '+d.eligible,d.day));
  txt('message','The search saves its settings and mission fingerprint. Export JSON to preserve every ranked result.');
  if(!p?.requirements)document.getElementById('pc-best').disabled=false;
  else document.getElementById('pc-best').disabled=!data.comparison.requirements?.all?.length;
  const preferred=result.rows.find(r=>keyOf(r)===p?.focus);
  sort(preferred||designWindow(result.comparison?.requirements?.all[0]));
 }
 function designWindow(arc){
  return arc&&result.rows.find(r=>r.day===arc.day&&r.hour===arc.hour&&r.hours===arc.hours);
 }
 function designChoice(arc){
  const r=designWindow(arc);if(!r)return;
  $('date').value='';sort(r);
 }
 document.getElementById('rq-report').addEventListener('windowchoice',event=>designChoice(event.detail));
 function stopBusy(){$('run').disabled=false;$('stop').hidden=true;}
 function start(settings){
  reset();pc.fill(settings.precision);$('panel').hidden=false;$('single').hidden=true;
  for(const k of Object.keys(D))if(k!=='version')$(k).value=settings[k];
  $('run').disabled=true;$('stop').hidden=false;
  txt('status','Preparing the search…');
  const w=worker=new Worker('survey-worker.js?v=69');
  const fail=m=>{if(w===worker){reset();txt('status',m);}};
  w.onerror=e=>fail(e.message||'Search failed. Please try again.');
  w.onmessage=({data})=>{
   if(w!==worker)return;
   if(data.error)fail(data.error);
   else if(data.status)txt('status',data.status);
   else if(data.result)display(data.result);
   else if(data.seq===seq){trace=data.detail.trace;$('trace').disabled=false;$('json').disabled=false;experiment=data.detail.precision;if(experiment){
     experiment.selected.windows_met=result.counts.selected_passes;
     experiment.compare.forEach((v,i)=>v.windows_met=result.counts.profile_passes[i]);
     experiment.effects?.rows.forEach((v,i)=>{
      const {name,passes,...stats}=result.counts.error_cases[i];
      Object.assign(v,{windows_met:passes,...stats});
     });
     pc.render(experiment,result.settings.precision,result.rows.length,result.comparison,trace);
    }}
  };
  w.postMessage({settings});
 }
 $('form').oninput=()=>{reset();txt('status','Settings changed. Search again to update results.');};
 $('form').onsubmit=e=>{
  e.preventDefault();
  const p={...D};
  for(const k of Object.keys(D))if(k!=='version')p[k]=k==='phase'?$(k).value:Number($(k).value);
  if(pc.read())p.precision={...pc.read(),...(focus?{focus}:{})};
  start(p);
 };
 $('stop').onclick=()=>{reset();txt('status','Search stopped.');};
 $('replay').onclick=()=>{
  const {lat,lon,count,mask,drift}=result.settings,{hour,hours,day}=choice;
  const digest=result.coverage.find(d=>d.day===day).digest;
  replay({...FlightLab.defaults,mission:'raw',lat,lon,count,mask,drift,day,hour,hours,phaseClock:1,digest});
 };
 function csv(name,items){
  if(!items.length)return txt('message','No eligible windows to export.');
  const keys=Object.keys(items[0]);
  EHTView.download(name+'.csv',[keys.join(','),...items.map(r=>keys.map(k=>r[k]).join(','))].join('\r\n'),'text/csv');
 }
 $('csv').onclick=()=>csv('grail-search',result.rows);
 $('trace').onclick=()=>csv('grail-'+choice.day+'-'+choice.hour+'h',trace);
 $('json').onclick=()=>EHTView.download('grail-search.json',JSON.stringify({...result,settings:config(),selected:choice,trace,experiment}),'application/json');
 $('save').onclick=()=>document.getElementById('tx-save').click();
 $('share').onclick=()=>{if(!Accounts.data||!Accounts.share)return txt('message','Sign in to share or download the search JSON.');document.getElementById('tx-share').click();};
 return {open(settings){
   if(settings||!result&&!worker)start(settings||D);
   else if(result?.settings.precision)start(D);
   else{$('panel').hidden=false;$('single').hidden=true;draw();}
  },hide(){if(!result)reset();$('panel').hidden=true;$('single').hidden=false;},
  clear(){reset();this.hide();},shown,
  snapshot:()=>shown()&&result?{survey:config()}:{},
  summary:()=>shown()&&result?result.comparison?.requirements?.fusion?'AFS joint study · '+result.comparison.requirements.meets5+' of '+result.comparison.requirements.all.length+' stretches reach expected 5σ':result.comparison?.requirements?.technology?'AFS technology · '+result.comparison.requirements.technology.meets5+' of '+result.comparison.requirements.all.length+' stretches reach expected 5σ':result.comparison?.requirements?'AFS requirements · '+result.comparison.requirements.all.length+' stretches · '+result.settings.precision.requirements.power+'% power':result.comparison?.isolation?'AFS-only 5σ test · '+result.comparison.daily.length+' days · '+result.settings.precision.carrier.channels+' channels':result.comparison?.carrier?'AFS carrier tracking · '+result.comparison.daily.length+' days · '+result.settings.precision.carrier.channels+' channels':result.comparison?'Joint Kalman filter · '+result.comparison.daily.length+' days · '+result.settings.precision.filter.trials+' trials per selected window':result.settings.precision?.effects?'AFS error budget · '+result.counts.error_cases[5].passes+' windows meet target · '+result.counts.error_cases[6].passes+' with calibration':result.settings.precision?'Clock design · '+result.settings.precision.adev+' at 1 s · '+result.rows.filter(r=>r.design_pass).length+' windows meet target':'GRAIL search · '+result.coverage.length+' days · '+result.rows.length+' eligible · '+result.counts.consistent+' candidates':''};
}
