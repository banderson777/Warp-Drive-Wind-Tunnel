'use strict';
function HoldoverView({read,model,append,replaceExamples}){
 const H=ClockStudy,$=k=>document.getElementById('hc-'+k),st=k=>document.getElementById('stab-'+k);
 const text=(k,v)=>$(k).textContent=v,f=(v,d=5)=>Number.isFinite(v)?String(+v.toPrecision(d)):'—';
 const add=(el,tag,s)=>{const b=document.createElement(tag);b.textContent=s;el.append(b);return b;};
 const label=r=>r.radio+' / '+r.clock;
 const note=(v='',err=false)=>{text('note',v);$('note').classList.toggle('warn',err);};
 let report=null;
 for(const [k,title] of Object.entries(H.types)){
  $('hardware').add(new Option(title,k));
  if(H.profiles[k])$('type').add(new Option(title,k));
 }
 for(let i=1;i<=8;i++)$('prn').add(new Option('PRN '+i,i));
 const fields=['rate','aging','jitter','recovery'];
 function preset(){fields.forEach((key,i)=>$(key).value=H.profiles[$('type').value][i]);}
 $('reset').onclick=$('type').onchange=preset;preset();
 const run=(type,params)=>H.trial({type,outage:$('length').valueAsNumber,...Object.fromEntries(fields.map((k,i)=>[k,params[i]]))},Stability.analyze);
 $('demo').onclick=()=>{
  try{replaceExamples(Object.entries(H.profiles).map(([type,params])=>run(type,params)));
   note('Illustrative 1 Hz trials · '+$('length').value+' s of holdover. These values are editable assumptions.');}
  catch(e){$('simulation').open=true;note(e.message,true);}
 };
 $('add').onclick=()=>{
  try{append([run($('type').value,fields.map(k=>$(k).valueAsNumber))]);note('Added a simulated trial.');}
  catch(e){note(e.message,true);}
 };
 $('setup').onclick=()=>{st('setup').open=true;st('setup').scrollIntoView({block:'start'});};
 $('save').onclick=()=>st('save').click();
 function update(replaceModel){
  const s=read();if(!s)return;
  try{
   const p={...s.impact,role:$('role').value,prn:+$('prn').value,time_ns:$('time').valueAsNumber,position_m:$('position').valueAsNumber};
   if(replaceModel)p.model=H.defaults(model()).model;
   H.validate(p);H.geometry(p);
   s.impact=p;note();render();
  }catch(e){note(e.message+' Previous settings remain active.',true);}
 }
 for(const key of ['role','prn','time','position'])$(key).onchange=()=>update(false);
 $('model').onclick=()=>update(true);
 function trace(){
  const s=read(),canvas=$('chart'),w=canvas.clientWidth,h=canvas.clientHeight;
  if(!s||!w||!report)return;
  const index=+$('focus').value,r=s.runs[index],t=r?.timing,a=report.results[index];
  if(!t)return;
  const limit=s.impact.time_ns;
  const points=t.trace.map(([i,x])=>[i*r.dt,x]),T=(r.n-1)*r.dt;
  const top=Math.max(...points.map(p=>Math.abs(p[1])),t.peak_ns,1e-9)*1.12;
  const x=v=>64+(w-92)*v/T,y=v=>h/2-7-(h-56)*v/(2*top);
  canvas.width=w*2;canvas.height=h*2;
  const c=canvas.getContext('2d');c.scale(2,2);c.font='11px system-ui';
  c.fillStyle='#102b32';c.fillRect(64,14,w-92,h-42);
  if(t.start){
   const u=x(t.start*r.dt),v=x(Math.min(t.end,r.n-1)*r.dt);
   c.fillStyle='#352936';c.fillRect(u,14,v-u,h-42);
   c.fillStyle='#ffce8c';c.textAlign='center';if(v-u>70)c.fillText('HOLDOVER',(u+v)/2,26);
   if(t.relock!=null){c.fillStyle='#92c7ff';c.fillRect(x(t.relock*r.dt),14,1,h-42);}
  }
  const ticks=w<500?3:5,unit=T>=7200?3600:T>=180?60:1;
  c.fillStyle='#becde3';c.strokeStyle='#33445b';
  for(let j=-2;j<=2;j++){
   const v=top*j/2;c.beginPath();c.moveTo(64,y(v));c.lineTo(w-28,y(v));c.stroke();
   c.textAlign='right';c.fillText(f(v,3),59,y(v)+4,56);
  }
  c.textAlign='center';for(let j=0;j<=ticks;j++)c.fillText(f(T*j/ticks/unit,3)+(unit===3600?' h':unit===60?' m':' s'),x(T*j/ticks),h-9,(w-85)/ticks);
  if(limit<=top){
   c.strokeStyle='#ffb665';c.setLineDash([4,4]);
   for(const v of [-limit,limit]){c.beginPath();c.moveTo(64,y(v));c.lineTo(w-28,y(v));c.stroke();}
  }
  c.strokeStyle='#72e6d4';c.setLineDash([]);c.lineWidth=1.8;c.beginPath();
  points.forEach(([at,q],i)=>c[i?'lineTo':'moveTo'](x(at),y(q)));c.stroke();
  const profile=r.trial?' · '+r.trial.rate+' ppb initial · '+r.trial.aging+' ppb/day · '+r.trial.jitter+' ns noise σ · recovery constant '+r.trial.recovery+' s':'';
  const events=t.start?'Loss '+f(a.start_s)+' s · '+(a.restored_s==null?'no restoration recorded':'return '+f(a.restored_s)+' s')+
   (a.relock_delay_s==null?' · relock unconfirmed':' · relock after '+f(a.relock_delay_s)+' s (blue line)'):'Full record · no holdover markers';
  text('detail',H.types[r.clock_type||'other']+' · '+r.source+profile+'. '+events+'. Peak '+f(t.peak_ns)+' ns at '+f(t.peak_index*r.dt)+' s. '+
   (a.first_breach_s?'First limit breach '+a.first_breach_s.map(v=>f(v,8)).join('–')+' s after the last baseline sample. ':'')+
   (a.restored_s!==null?(a.within_by_s==null?'Sustained recovery unconfirmed. ':'Back within '+(!report.geometry.issue?'both limits':'the time limit')+' by '+f(a.within_by_s)+' s after return. '):'')+
   (a.enu_final_m?'Final east, north, up · '+a.enu_final_m.map(v=>f(v)).join(', ')+' m.':''));
 }
 $('focus').onchange=trace;new ResizeObserver(trace).observe($('chart'));
 function results(){
  const s=read(),events=$('view').value==='events';
  if(!s||!report)return;
  $('grid').replaceChildren();
  const table=add($('grid'),'table',''),head=add(table,'tr','');
  const headers=events?['Clock','Interval','Span s','Before ppb','During ppb','End ns','Excess ns','Relock s','Within by s','Post-lock peak ns']:
   ['Clock','Limits','Peak ns','Range RMS m','Solved time RMS ns','3D RMS m','3D peak m','First breach s'];
  headers.forEach(v=>add(head,'th',v));
  s.runs.forEach((r,i)=>{
   const h=r.timing,a=report.results[i],row=add(table,'tr','');
   const b=add(row,'td',(i+1)+' · '+r.clock);
   add(b,'small',H.types[r.clock_type||'other']+' · '+r.source);
   if(!h){add(row,'td','Reimport clock data').colSpan=7;return;}
   const vals=events?[h.start?h.origin:'Full log',f(a.span_s),f(h.pre_ppb),f(h.slope_ppb),f(h.final_ns),f(h.excess_ns),f(a.relock_delay_s),f(a.within_by_s),f(h.post_peak_ns)]:
    [a.status,f(h.peak_ns),f(a.range_rms_m),f(a.clock_rms_ns),f(a.position_rms_m),f(a.position_peak_m),a.first_breach_s?.map(x=>f(x,8)).join('–')||'—'];
   vals.forEach((v,j)=>{
    const td=add(row,'td',v);
    if(!events&&!j){
     td.dataset.state=a.status;
     if(a.status==='EXCEEDS')add(td,'small',[!a.timeOK?'Clock':'',!a.positionOK?'3D':''].filter(Boolean).join(' + '));
    }
   });
  });
  text('summary',events?'Before and during are fitted frequency offsets. Excess is final error beyond the pre-outage trend. Post-lock peaks start at confirmed relock.':
   'Limits compare input clock peaks and modeled 3D peaks. First breach is an interval in seconds since the last locked sample or log start. Unmarked records cover the entire log. Synthetic rows are illustrative.');
 }
 $('view').onchange=results;

 function render(){
  const s=read(),idx=$('focus').value;note();report=null;
  $('results').hidden=!s?.runs.some(r=>r.timing);
  if($('results').hidden)return;
  if(!s.impact)s.impact=H.defaults(model());
  report=H.report(s);
  const p=s.impact,g=report.geometry,m=p.model;
  $('time').value=p.time_ns;$('position').value=p.position_m;$('role').value=p.role;$('prn').value=p.prn;
  $('prn').disabled=p.role!=='transmitter';
  $('focus').replaceChildren();
  s.runs.forEach((r,i)=>{if(r.timing)$('focus').add(new Option((i+1)+' · '+label(r),i));});
  if(s.runs[idx]?.timing)$('focus').value=idx;
  text('geometry','Saved lunar frame '+m.frame+' · '+m.lat+'° N, '+m.lon+'° E · '+g.ids.length+' healthy links above '+m.mask+'°'+(g.prn?' · PRN '+g.prn:'')+
   (g.issue?' · '+g.issue+'.':' · PDOP '+f(g.pdop)+'. '+(p.role==='transmitter'?'Each ns on this link contributes '+f(g.meters_per_ns)+' m of modeled 3D error.':'A common offset shifts solved time with no first-order position error.')));
  results();trace();
 }
 $('report').onclick=()=>{
  const s=read(),p=s.impact,g=report.geometry,m=p.model;
  const rows=['radio,clock,clock_type,source,standard,method,utc,markers,window,start_s,span_s,reference_return_s,relock_delay_s,within_by_s,baseline_ppb,during_ppb,final_ns,excess_ns,rms_ns,peak_ns,postlock_peak_ns,recovery_end_ns,role,prn,frame,lat_deg,lon_deg,healthy_prns,pdop,range_rms_m,range_peak_m,solved_clock_rms_ns,solved_clock_peak_ns,solved_clock_final_ns,position_rms_m,position_peak_m,final_east_m,final_north_m,final_up_m,time_limit_ns,position_limit_m,breach_from_s,breach_to_s,limits'];
  s.runs.forEach((r,i)=>{
   const a=report.results[i],h=r.timing;if(!h)return;
   rows.push([r.radio,r.clock,r.clock_type,r.source,r.standard,r.kind,new Date(r.utc).toISOString(),h.origin,a.window,a.start_s,a.span_s,a.restored_s,a.relock_delay_s,a.within_by_s,
    h.pre_ppb,h.slope_ppb,h.final_ns,h.excess_ns,h.rms_ns,h.peak_ns,h.post_peak_ns,h.recovery_end_ns,p.role,g.prn,m.frame,m.lat,m.lon,g.ids.join(' '),g.pdop,
    a.range_rms_m,a.range_peak_m,a.clock_rms_ns,a.clock_peak_ns,a.clock_final_ns,a.position_rms_m,a.position_peak_m,...(a.enu_final_m||[null,null,null]),
    p.time_ns,p.position_m,...(a.first_breach_s||[null,null]),a.status].join(','));
  });
  EHTView.download('afs-clock-impact.csv',rows.join('\r\n'),'text/csv');
 };
 return {render};
}
