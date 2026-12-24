'use strict';
function StabilityView(timing,model){
 const S=Stability,$=k=>document.getElementById('stab-'+k),tx=k=>document.getElementById('tx-'+k);
 const add=(box,tag,t)=>{const el=document.createElement(tag);el.textContent=t;box.append(el);return el;};
 const fmt=(x,d=4)=>Number.isFinite(x)?String(+x.toPrecision(d)):'—';
 const colors=['#73e4d0','#ffbf73','#b59bfd','#87b6ff','#fd8d99','#bede82'];
 const label=r=>r.radio+' / '+r.clock;
 const text=(k,s)=>$(k).textContent=s;
 const note=(s='',bad=false)=>{text('status',s);$('status').classList.toggle('warn',bad);};
 const jump=()=>$('lab').scrollIntoView({block:'start'});
 $('jump').onclick=$('link').onclick=jump;
 let study=null,worker=null,undo=null,version=0;
 const clocks=HoldoverView({read:()=>study,model,append,replaceExamples:runs=>replace(fresh(runs),'Four simulated clock trials. Hardware status has not been measured.')});
 const limits={duration:'Minimum span · s',adev:'Maximum Allan deviation',slope:'Max. |time slope| · ns/s',aging:'Max. |drift| · ppb/day',noise:'Max. L(f) · dBc/Hz'};
 for(const [k,title] of Object.entries(limits)){
  const el=add(add($('thresholds'),'label',title),'input','');
  el.id='stab-limit-'+k;el.type='number';el.step='any';el.placeholder='Optional';
 }
 const labels=()=>({radio:$('radio').value.trim(),clock:$('clock').value.trim(),standard:$('standard').value.trim(),hz:$('hz').valueAsNumber,clock_type:document.getElementById('hc-hardware').value});
 function command(){
  const q=labels(),cw=$('kind').value==='cw',seconds=$('seconds').valueAsNumber;
  const rate=cw?+$('rate').value:1;
  $('ratebox').hidden=!cw;
  text('instructions',cw?'Feed a known independent sine wave through an attenuated, DC-protected cable. Verify input power and fixed gain before connecting. Use channel 0 at 1 MS/s. Keep the tone within 100 Hz of nominal. Average 1 ms phase observations at the selected rate for '+Math.ceil(128/rate)+' to '+Math.floor(1209600/rate)+' seconds. Choose 1 sample/s for up to 14 days, or 1,000 for wider offsets.':'Connect an independent external PPS with the correct level and polarity. Use a different source from the clock under test. Last-edge timestamps are recorded at 1 Hz for 128 s to 14 days. Carrier sets the equivalent phase scale for external logs. The PPS recorder uses 10 MHz.');
  if(![q.radio,q.clock,q.standard].every(x=>/^[A-Za-z0-9][A-Za-z0-9 ._-]{0,39}$/.test(x)))return text('command','Enter three lab aliases to generate the local command. Use letters, digits, spaces, periods, hyphens or underscores.');
  if(!Number.isInteger(seconds)||seconds*rate<128||seconds*rate>1209600||cw&&!(q.hz>=1e6&&q.hz<=6e9))return text('command','Check duration and input frequency (1 MHz to 6 GHz for a tone).');
  const name=(q.radio+'-'+q.clock).replaceAll(' ','_');
  const flags=' --clock-type '+q.clock_type+(document.getElementById('hc-mark').checked?' --holdover':'');
  text('command','python afs-stability.py '+name+'-'+$('kind').value+'.csv --input '+$('kind').value+' --radio "'+q.radio+'" --clock "'+q.clock+'" --standard "'+q.standard+'" --seconds '+seconds+(cw?' --carrier '+q.hz+' --phase-rate '+rate+' --gain GAIN_DB':'')+flags+' --serial SERIAL');
 }
 $('setup').oninput=command;$('kind').onchange=()=>{$('seconds').value=$('kind').value==='pps'?86400:60;command();};command();
 $('rate').onchange=()=>{$('seconds').value=+$('rate').value===1?86400:60;command();};
 function fresh(runs,previous){
  if(!runs.length)return null;
  const b=runs[0],m=b.noise;
  return S.study({format:'sdr-stability-study-1',runs,limits:previous?.limits||{...S.limits},impact:structuredClone(previous?.impact||ClockStudy.defaults(model())),
    tau:b.adev.find(p=>p[0]===previous?.tau)?.[0]??(b.adev.find(p=>p[0]>=Math.min(10,b.n*b.dt/20))||b.adev[0])[0],
    offset:m?(previous&&previous.runs[0].dt===b.dt&&previous.runs[0].noise?.size===m.size?previous.offset:10/(m.size*b.dt)):1});
 }
 function chart(){
  const canvas=$('chart'),w=canvas.clientWidth,h=canvas.clientHeight;
  if(!study||!w)return;
  canvas.width=w*2;canvas.height=h*2;
  const c=canvas.getContext('2d');c.scale(2,2);
  const kind=$('plot').value,log=kind!=='trend',allan=kind==='adev';
  const curves=study.runs.map(r=>allan?r.adev.map(([t,v])=>[t,v>0?v:null]):log?(r.noise?.levels||[]).map((v,i)=>[(i+2)/(r.noise.size*r.dt),v]):
    r.trend.map((v,i)=>[(i+.5)*(r.n-1)*r.dt/r.trend.length,v]));
  const points=curves.flat().filter(p=>p[1]!=null);
  text('axis',allan?'Averaging time τ · seconds  /  fractional frequency deviation · log scales':log?'Offset frequency · Hz (log)  /  L(f) · dBc/Hz'+(study.runs.some(r=>r.kind==='pps')?' · PPS curves show equivalent phase noise':''):'Elapsed seconds  /  change in time error · ns');
  c.font='11px system-ui';c.fillStyle='#a7bed4';
  if(!points.length){c.fillText('No resolved values for this plot.',16,30);return;}
  const X=x=>log?Math.log10(x):x,Y=y=>allan?Math.log10(y):y;
  const xs=points.map(p=>X(p[0])),ys=points.map(p=>Y(p[1])),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
  const dx=x1-x0||1,dy=y1-y0||1;
  const px=x=>68+(X(x)-x0)*(w-99)/dx,py=y=>h-38-(Y(y)-y0)*(h-59)/dy;
  const ticks=w<460?3:5;
  for(let i=0;i<=ticks;i++){
   const k=i/ticks,v=y0+(y1-y0)*k,u=x0+(x1-x0)*k,top=h-38-k*(h-59);
   c.strokeStyle='#243749';c.beginPath();c.moveTo(68,top);c.lineTo(w-29,top);c.stroke();
   c.textAlign='right';if(y1!==y0||!i)c.fillText(fmt(allan?10**v:v,3),60,top+4,57);
   c.textAlign='center';if(x1!==x0||!i)c.fillText(fmt(log?10**u:u,3),68+k*(w-99),h-12,(w-92)/ticks-3);
  }
  if(log){
   const at=px(allan?study.tau:study.offset);
   c.strokeStyle='#d1dcea';c.setLineDash([4,4]);c.beginPath();c.moveTo(at,12);c.lineTo(at,h-32);c.stroke();c.setLineDash([]);
  }
  curves.forEach((line,j)=>{
   c.strokeStyle=c.fillStyle=colors[j];c.lineWidth=log&&!allan?1.15:2;c.beginPath();let gap=true;
   for(const [x,y] of line){
    if(y==null){gap=true;continue;}
    c[gap?'moveTo':'lineTo'](px(x),py(y));gap=false;
    if(allan)c.fillRect(px(x)-2.2,py(y)-2.2,4.4,4.4);
   }
   c.stroke();
  });
 }
 new ResizeObserver(chart).observe($('chart'));$('plot').onchange=chart;
 function render(){
  const runs=study?.runs||[],base=runs[0];
  clocks.render();
  text('count',runs.length+' / 6 configurations');
  $('work').hidden=!base;$('undo').hidden=!undo;
  if(!base)return;
  const result=S.compare(study),first=result[0];
  const legend=$('legend');legend.replaceChildren();$('base').replaceChildren();
  const grid=$('grid');grid.replaceChildren();const table=add(grid,'table',''),head=add(table,'tr','');
  for(const t of ['SDR / Clock','Comparison','Result','Allan σᵧ','Ratio','L(f) dBc/Hz','Δ dB','Slope ns/s','Drift ppb/day','Span s',''])add(head,'th',t);
  const details=[];
  runs.forEach((r,i)=>{
   const a=result[i],name=label(r),match=i&&a.change!=='Unmatched';
   add(legend,'span','━ '+(i+1)+' · '+name).style.color=colors[i];$('base').add(new Option((i+1)+' · '+name,i));
   const row=add(table,'tr','');
   const vals=[(i+1)+' · '+name,a.change,a.status,fmt(a.adev),match&&first.adev&&a.adev?fmt(a.adev/first.adev)+'×':'—',
    fmt(a.noise,5),match&&a.noise!=null&&first.noise!=null?fmt(a.noise-first.noise):'—',fmt(r.slope),fmt(r.aging),fmt(a.duration,8)];
   vals.forEach((s,j)=>{const cell=add(row,'td',s);if(!j)cell.style.color=colors[i];if(j===2)cell.dataset.state=a.status;});
   const remove=add(add(row,'td',''),'button','Remove');remove.setAttribute('aria-label','Remove '+name);
   remove.onclick=()=>replace(fresh(runs.filter((_,k)=>k!==i),study),'Removed '+name+'.');
   const parts=[(i+1)+' · '+r.source+' · '+r.standard+' · '+r.n+' samples · '+a.terms+' Allan terms',
    r.noise?(r.kind==='pps'?'Equivalent PPS':'Carrier')+' · '+fmt(r.hz/1e6,8)+' MHz · '+r.noise.windows+' windows · '+fmt(1/(r.dt*r.noise.size))+' Hz/bin':'Code residual only',
    a.mismatches.length?'Different '+a.mismatches.join(', '):'',a.fails.length?'Outside limits · '+a.fails.join(', '):'',!a.adev?'No resolved Allan estimate':''];
   details.push(parts.filter(Boolean).join(' · '));
  });
  $('quality').replaceChildren();for(const line of details)add($('quality'),'div',line);
  const comparable=result.map((x,i)=>({...x,i})).filter(x=>x.change!=='Unmatched'&&x.adev>0);
  function lowest(name,get,unit){
   const order=comparable.map(x=>[get(x),x.i]).filter(([y])=>Number.isFinite(y)).sort((a,b)=>a[0]-b[0]);
   if(order.length<2||order[0][0]===order[1][0]||!first.adev)return '';
   const [y,i]=order[0];return name+' · '+label(runs[i])+' ('+fmt(y)+unit+'). ';
  }
  const winner=lowest('Lowest Allan deviation at '+fmt(study.tau)+' s',x=>x.adev,'')+
   lowest('Lowest L(f) at '+fmt(study.offset)+' Hz',x=>x.noise,' dBc/Hz')+
   lowest('Smallest absolute drift',x=>Math.abs(runs[x.i].aging),' ppb/day');
  text('insight',winner+'Ratios and Δ dB use row 1 as the baseline. Changing both the SDR and its clock prevents attributing the difference to either one alone.');
  $('tau').replaceChildren();for(const [t] of base.adev)$('tau').add(new Option(fmt(t,8)+' s',t));$('tau').value=study.tau;
  $('offset').replaceChildren();$('offset').disabled=!base.noise;
  if(base.noise)base.noise.levels.forEach((_,i)=>{const f=(i+2)/(base.dt*base.noise.size);$('offset').add(new Option(fmt(f,7)+' Hz',f));});
  else $('offset').add(new Option('Unavailable',1));
  $('offset').value=study.offset;
  for(const k in limits)$('limit-'+k).value=study.limits[k]??'';
  chart();
 }

 function replace(next,msg){
  if(worker){worker.terminate();worker=null;}
  undo=study;study=next;version++;render();note(msg);
 }
 function append(runs){
  if((study?.runs.length||0)+runs.length>6)throw Error('Up to six records. Export or remove a configuration first.');
  replace(fresh([...(study?.runs||[]),...runs],study),'Added '+runs.length+' record(s). Keep the source files for reanalysis.');
 }
 $('base').onchange=()=>{
  const order=study.runs.slice(),i=+$('base').value;
  order.unshift(...order.splice(i,1));replace(fresh(order,study),'Row 1 is the baseline.');
 };
 for(const k of ['tau','offset'])$(k).onchange=()=>{study[k]=+$(k).value;render();};
 $('apply').onclick=()=>{
  try{
   const q={};for(const k in limits){const el=$('limit-'+k);q[k]=k==='noise'&&!el.value&&!el.validity.badInput?null:el.valueAsNumber;}
   S.settings(q);study.limits=q;render();note('Updated comparison limits.');
  }catch(e){note(e.message,true);}
 };
 $('example').onclick=()=>replace(fresh(S.example()),'Synthetic 24 h data · one sample per second. These runs cannot qualify equipment.');
 $('reset').onclick=()=>replace(null,'Comparison cleared.');
 $('undo').onclick=()=>replace(undo,'Previous comparison restored.');
 $('short').onclick=()=>{
  jump();
  try{
   const r=timing(),p=r?.validation?.profile;
   if(!p||r.phase!=='complete'||r.rows.length!==600||r.rows.some(row=>row[2]==null))throw Error('Use a complete validation with all 600 epochs. Gaps cannot be bridged.');
   append([S.analyze({radio:p.fixture.slice(0,40),clock:'Shared reference',standard:p.standard.slice(0,40),source:r.mode==='demo'?'demo':'bench',utc:r.utc,kind:'code',hz:2492028000},r.rows.map(row=>row[2]-row[1]),.02)]);
   note('12 s code residual · short-run diagnostic only. Carrier phase noise requires a separate log.');
  }catch(e){note(e.message,true);}
 };
 $('add').onclick=()=>$('csv').click();
 $('csv').onchange=e=>{
  const files=[...e.target.files];e.target.value='';if(!files.length)return;
  if(files.length+(study?.runs.length||0)>6)return note('Choose up to six records including existing runs.',true);
  if(worker)worker.terminate();
  const task=worker=new Worker('afs-stability-worker.js');
  note('Analyzing '+files.length+' local file(s)…');
  function finish(){task.terminate();worker=null;}
  task.onmessage=({data})=>{
   if(worker!==task)return;
   finish();
   try{if(data.error)throw Error(data.error);append(data.runs);}catch(e){note(e.message,true);}
  };
  task.onerror=()=>{finish();note('Analysis failed. Verify the file and try a shorter record.',true);};
  task.postMessage({files,labels:labels()});
 };
 $('open').onclick=()=>$('file').click();
 $('file').onchange=async e=>{
  const f=e.target.files[0],key=version;e.target.value='';if(!f)return;
  try{
   if(f.size>400000)throw Error('Comparison too large.');
   const v=JSON.parse(await f.text());if(key!==version)return;
   delete v.assessment;
   delete v.afs;
   replace(S.study(v),'Comparison reopened. Limits can be changed without modifying the original.');
  }catch(e){note(e.message,true);}
 };
 const download=(name,body,type='text/csv')=>EHTView.download('sdr-stability-'+name,body,type);
 $('download').onclick=()=>download('comparison.json',JSON.stringify({...study,assessment:S.compare(study),afs:ClockStudy.report(study)}),'application/json');
 const common=r=>[r.radio,r.clock,r.standard,r.source,r.kind,r.utc,r.hz,r.gain_db,r.clock_type||'other'];
 const columns='sdr,clock,standard,source,method,utc,carrier_hz,gain_db,clock_type';
 $('table').onclick=()=>{
  const metrics=S.compare(study),first=metrics[0];
  const rows=study.runs.map((r,i)=>{
   const a=metrics[i],match=a.change!=='Unmatched';
   return [...common(r),a.change,a.status,r.n,r.dt,a.duration,r.slope,r.aging,r.scatter,r.span,study.tau,a.adev,a.terms,
    match&&a.adev&&first.adev?a.adev/first.adev:null,study.offset,a.noise,match&&a.noise!=null&&first.noise!=null?a.noise-first.noise:null,
    ...Object.keys(limits).map(k=>study.limits[k]),a.fails.join(' / ')].join(',');
  });
  download('metrics.csv',[columns+',comparison,status,n,sample_s,span_s,slope_ns_s,frequency_drift_ppb_day,linear_residual_sigma_ns,peak_to_peak_ns,tau_s,oadev,terms,adev_ratio,offset_hz,ssb_dbc_hz,delta_db,min_duration_s,max_oadev,max_abs_slope_ns_s,max_abs_drift_ppb_day,max_ssb_dbc_hz,outside_limits',...rows].join('\r\n'));
 };
 $('curves').onclick=()=>{
  const rows=[columns+',series,x,value,terms_or_windows'];
  for(const r of study.runs){
   const push=(...a)=>rows.push([...common(r),...a].join(','));
   r.adev.forEach(p=>push('oadev_tau_s',...p));
   r.noise?.levels.forEach((v,i)=>push('ssb_offset_hz_dbc_hz',(i+2)/(r.noise.size*r.dt),v,r.noise.windows));
   r.trend.forEach((v,i)=>push('time_s_error_ns',(i+.5)*(r.n-1)*r.dt/r.trend.length,v,''));
  }
  download('curves.csv',rows.join('\r\n'));
 };
 $('save').onclick=()=>tx('save').click();$('share').onclick=()=>{tx('share').click();if(tx('status').textContent.includes('Sign in'))note(tx('status').textContent);};
 render();
 return {snapshot:()=>study?{stability:study}:{},summary:()=>study?'Stability · '+study.runs.length+' record(s) · '+label(study.runs[0])+' · τ '+fmt(study.tau)+' s':'',
  restore:v=>{replace(v?structuredClone(S.study(v)):null,'');undo=null;$('undo').hidden=true;}};
}
