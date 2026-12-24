'use strict';
function CarrierView(){
 const $=k=>document.getElementById('cp-'+k);
 const add=(el,tag,t='')=>{const n=document.createElement(tag);n.textContent=t;el.append(n);return n;};
 const num=(v,n=4)=>Number.isFinite(v)?String(+v.toPrecision(n)):'—';
 const labels={channels:'Receiver channels',phase:'Phase σ · millicycles',lock:'Lock samples',slips:'Slips / 100 link hours',bias:'Bias bound · cycles',gate:'Integer gate · cycles'};
 for(const [key,t] of Object.entries(labels)){
  const [min,max]=Carrier.ranges[key];
  Object.assign(add(add($(['bias','gate'].includes(key)?'extra':'inputs'),'label',t),'input'),
   {type:'number',step:['channels','lock'].includes(key)?1:'any',required:true,id:'cp-'+key,min,max});
 }
 const rate=()=>{$('rate').textContent='One cycle spans '+num(Carrier.wavelength,6)+' mm. The selected phase noise corresponds to '+num(+$('phase').value*Carrier.wavelength/1000)+' mm RMS per link before orbit and clock errors.';};
 $('phase').oninput=rate;
 function fill(k){
  $('report').hidden=$('options').disabled=$('options').hidden=!k;
  $('reference').open=$('reference').firstElementChild.hidden=!k;
  if(k){for(const key in labels)$(key).value=k[key];rate();}
 }
 const read=()=>$('options').disabled?{}:{carrier:Object.fromEntries(Object.keys(labels).map(k=>[k,$(k).valueAsNumber]))};
 function table(parent,head,rows){
  const el=add(parent,'div');el.className='fl-scroll';
  const t=add(el,'table'),h=add(add(t,'thead'),'tr'),b=add(t,'tbody');
  head.forEach(v=>add(h,'th',v));
  for(const row of rows){const tr=add(b,'tr');row.forEach(v=>add(tr,'td',v));}
 }
 function csv(name,items){
  if(!items.length)return;
  const keys=Object.keys(items[0]);
  EHTView.download('carrier-'+name+'.csv',[keys.join(','),...items.map(r=>keys.map(k=>r[k]).join(','))].join('\r\n'),'text/csv');
 }
 const navTable=(el,u)=>table(el,['Receiver','Position · mm','Time · ps'],u.navigation.map(r=>[r.name,num(r.position_mm,5),num(r.timing_ps,5)]));
 const sciTable=(el,u)=>table(el,['Gravity fit','Scale RMSE','Mean σ','Hits / fits','Null hits'],u.gravity.map(r=>[r.name,num(r.scale_rmse,6),num(r.mean_sigma,5),r.count?r.hits+' / '+r.count:'—',r.count?r.null_hits:'—']));
 let draw=()=>{};
 new ResizeObserver(()=>draw()).observe($('report'));
 function render(d,p,sweep,trace){
  const u=d.carrier,c=u.counts,mission=sweep.carrier,el=$('report');
  document.getElementById('pc-status').textContent=d.reps+' paired trials · '+c.observations.toLocaleString()+' link samples · '+u.navigation[0].count.toLocaleString()+' matched fixes. '+(!c.fixes?'No usable fixes. Check satellite count and elevation mask.':!c.contrasts?'No independent AFS clock observations. At least five well-placed links including a test transmitter are needed.':'');
  el.replaceChildren();
  const cards=add(el,'div');cards.className='cp-cards';
  for(const [key,val] of [['Carrier use',c.observations?num(c.locked*100/c.observations)+'%':'—'],['Detected / injected slips',c.detected+' / '+c.slips],['Incorrect integer samples',c.wrong.toLocaleString()],['Clock observations',c.contrasts.toLocaleString()]])add(add(cards,'div',key),'strong',val);
  const pair=add(el,'div');pair.className='pc-pair';
  for(const [name,v] of [['Selected window',u],['Daily replay · '+sweep.daily.length+' days',mission]]){
   const section=add(pair,'div');add(section,'h4',name+' · navigation RMS');navTable(section,v);
  }
  add(el,'p','Each receiver uses the same epochs and joint filter predictions. The all-channel rows use up to '+p.carrier.channels+' visible satellites. Carrier uses code until integer lock. Leveled estimates each pass offset from the running code and phase difference.');
  if(c.wrong||c.slips>c.detected)add(el,'p','Caution — incorrect integers or missed slips can invalidate the formal uncertainty and detection threshold. Check the channel CSV.');
  const header=add(el,'div');header.className='hb-row';
  add(header,'h4','First trial · receiver error');
  const mode=add(header,'select');mode.id='cp-mode';mode.setAttribute('aria-label','Carrier processing');
  mode.add(new Option('Integer carrier','2'));mode.add(new Option('Code-leveled carrier','3'));
  const metric=add(header,'select');metric.id='cp-metric';metric.setAttribute('aria-label','Receiver error units');
  metric.add(new Option('Position · mm','mm'));metric.add(new Option('Timing · ps','ps'));
  const legend=add(el,'div');legend.className='cp-key';
  for(const label of ['Four · code','All · code','All · carrier'])add(legend,'span','● '+label);
  const graph=add(el,'canvas');graph.setAttribute('aria-label','Receiver error over time. Use the slider to inspect each epoch.');
  const slider=add(el,'input');Object.assign(slider,{id:'cp-cursor',type:'range',min:0,max:trace.length-1,value:Math.max(0,trace.findIndex(r=>r.cp_slips))});
  slider.setAttribute('aria-label','Inspect carrier epoch');
  const out=add(el,'div');out.className='cp-values';
  const actions=add(el,'div');actions.className='hb-actions';
  const slip=add(actions,'button','Next slip');slip.id='cp-next';slip.disabled=!trace.some(r=>r.cp_slips);
  const links=add(el,'details');add(links,'summary','Channel lock and ambiguity at this epoch');
  const details=add(links,'div'),byMinute=new Map();
  for(const l of u.logs){if(!byMinute.has(l.minute))byMinute.set(l.minute,[]);byMinute.get(l.minute).push(l);}
  const t0=trace[0].tdb_s,span=trace.at(-1).tdb_s-t0;
  draw=()=>{
   const w=graph.clientWidth,h=graph.clientHeight;if(!w)return;
   const ctx=graph.getContext('2d'),dpr=window.devicePixelRatio||1;
   graph.width=w*dpr;graph.height=h*dpr;ctx.scale(dpr,dpr);
   const i=+slider.value,r=trace[i],keys=[0,1,+mode.value].map(j=>'cp_'+j+'_'+metric.value);
   legend.lastElementChild.textContent=mode.value==='2'?'● All · carrier':'● All · leveled';
   const max=Math.max(.001,...trace.flatMap(t=>keys.map(k=>t[k]||0)))*1.04;
   const x=t=>44+(w-60)*(t.tdb_s-t0)/span,y=v=>h-23-(h-39)*v/max;
   ctx.font='11px system-ui';
   for(let j=0;j<=4;j++){
    const val=max*j/4;ctx.fillStyle='#243e53';ctx.fillRect(44,y(val),w-60,1);
    ctx.fillStyle='#b9d3ef';ctx.fillText(num(val,2),3,y(val)+4);
    ctx.textAlign=j===4?'right':'left';ctx.fillText(num(span*j/14400,2)+' h',44+(w-60)*j/4,h-5);ctx.textAlign='left';
   }
   keys.forEach((k,j)=>{
    ctx.beginPath();ctx.strokeStyle=['#ffb376','#8dbdff','#70f2d2'][j];ctx.lineWidth=1.35;
    trace.forEach((t,m)=>{if(t[k]==null)return;
     if(!m||trace[m-1][k]==null||trace[m-1].arc!==t.arc)ctx.moveTo(x(t),y(t[k]));else ctx.lineTo(x(t),y(t[k]));});
    ctx.stroke();
   });
   ctx.fillStyle='#fc95ae';for(const t of trace)if(t.cp_slips)ctx.fillRect(x(t)-1,3,3,8);
   ctx.fillStyle='#fff';ctx.fillRect(x(r),9,1,h-30);
   out.textContent=String(Math.floor(r.minute/60)).padStart(2,'0')+':'+String(r.minute%60).padStart(2,'0')+' UTC · '+r.cp_fixed+' / '+r.cp_links+' fixed · '+keys.map(k=>num(r[k])).join(' → ')+' '+metric.value+' · '+r.cp_slips+' injected slips';
   details.replaceChildren();const list=byMinute.get(r.minute)||[];
   if(list.length)table(details,['Satellite','Residual · cycles','Lock samples','Integer','Event','Range residual · mm'],list.map(l=>[l.sv,num(l.carrier_residual_cycles,9),l.lock_samples,l.ambiguity_cycles??'Code',l.reset?'Reset':l.slip_injected?'Missed slip':'—',num(mode.value==='2'?l.used_mm:l.leveled_mm)]));
   else add(details,'p','No usable geometry at this epoch.');
  };
  graph.onclick=e=>{const t=t0+span*(e.offsetX-44)/(graph.clientWidth-60);slider.value=trace.reduce((ix,r,i)=>Math.abs(r.tdb_s-t)<Math.abs(trace[ix].tdb_s-t)?i:ix,0);draw();};
  slider.oninput=mode.onchange=metric.onchange=draw;
  slip.onclick=()=>{const next=trace.findIndex((r,i)=>i>+slider.value&&r.cp_slips);slider.value=next<0?trace.findIndex(r=>r.cp_slips):next;links.open=true;draw();};
  draw();
  add(el,'h4','Gravitational time dilation · daily replay');
  sciTable(el,mission);
  if(mission.gravity[2].null_hits||p.carrier.bias>0){
   const warn=add(el,'p','Phase bias can mimic gravity. The AFS carrier null crossed the threshold in '+mission.gravity[2].null_hits+' of '+mission.gravity[2].count+' fits. The formal uncertainty assumes zero fractional bias. Treat positive results as unverified.');
   warn.className='cp-warning';
  }
  add(el,'p',mission.paired?'Across '+mission.paired+' days with both AFS fits, the median absolute scale error changed from '+num(mission.paired_median[0])+' to '+num(mission.paired_median[1])+'. Carrier reduced the error on '+mission.improved+' days. Short arcs with weak geometry can dominate RMSE.':'No paired AFS gravity fits for these settings.');
  const local=add(el,'details');add(local,'summary','Selected window · gravity fits');sciTable(local,u);
  add(el,'p','The gravity fit uses integer carrier observations with code fallback. Leveled observations share errors across epochs and are used only for navigation.');
  add(el,'p','Scale 1 is the modeled signal. A hit requires a positive estimate above '+p.threshold+'σ. Nulls remove the injected signal using the same noise. Only estimable fits count. The precision transfer link is separate from AFS.');
  const bar=add(el,'div');bar.className='hb-actions';
  const button=(key,t,f)=>{const b=add(bar,'button',t);b.id='cp-'+key;b.onclick=f;return b;};
  button('logs','Channel CSV',()=>csv('links',u.logs)).disabled=!u.logs.length;
  for(const key of ['navigation','gravity'])button(key,key==='navigation'?'Navigation CSV':'Gravity CSV',()=>csv(key,sweep.daily.flatMap(day=>day.carrier[key].map(row=>({day:day.day,hour:day.hour,hours:day.hours,...day.carrier.counts,...row})))));
  button('json','Study JSON',()=>document.getElementById('gs-json').click());
  button('share','Share study',()=>document.getElementById('gs-share').click());
  const notes=add(el,'details');add(notes,'summary','Model, assumptions and references');
  for(const t of [Carrier.method,sweep.selection,
    'Each continuous pass has an unknown integer and an optional fractional bias. The gate requires the running phase-minus-code mean within the configured limit including three nominal standard errors. A jump above half a cycle resets the lock. Pink ticks mark injected slips. Each lock sample is one minute. The model assumes continuous phase accumulation between samples.',
    'The leveled solution subtracts the running mean of carrier minus code per continuous lock. This cancels a fixed fractional offset while retaining code noise. A cycle slip restarts the mean.',
   'The receiver solves east, north, up and clock offset with inverse-variance weights. Remaining sensitivity to the test clock comes from redundant ranges after projecting out those four coordinates. The science filter also estimates radial errors, speed, clock noise, drift, motion and active thermal and link harmonics. It does not use the navigation correction as a gravity observation.',
    'AFS-only fits still use orbit tracking. The simulations omit RF acquisition, multipath and satellite-specific clock errors outside the test pair. Formal precision assumes correctly resolved integers. These results are sensitivity estimates, not measured flight performance.'])add(notes,'p',t);
  for(const [name,url] of [['NASA LunaNet AFS signal standard','https://www.nasa.gov/wp-content/uploads/2025/02/lunanet-signal-in-space-recommended-standard-augmented-forward-signal-vol-a.pdf'],['ESA code and carrier alignment','https://gssc.esa.int/navipedia/index.php?title=Carrier-smoothing_of_code_pseudoranges']])Object.assign(add(add(notes,'p'),'a',name),{href:url,target:'_blank',rel:'noopener'});
 }
 return {fill,read,render};
}
CarrierView.findings=(data,txt)=>{
 const m=data.comparison.carrier,[four,b,a]=m.navigation,g=m.gravity;
 const change=(x,y)=>x===y&&x!==null?'unchanged':x?(100*Math.abs(1-y/x)).toFixed(2)+'% '+(y>x?'higher':'lower'):'unavailable';
 txt('finding',a.count?'Carrier position RMS versus all-channel code is '+change(b.position_mm,a.position_mm):'No matched receiver fixes');
 txt('counts',a.count.toLocaleString()+' matched epochs across '+data.comparison.daily.length+' days. Multi-satellite code position RMS versus four-link code is '+change(four.position_mm,b.position_mm)+'. Carrier timing RMS versus multi-satellite code is '+change(b.timing_ps,a.timing_ps)+'.');
 txt('impact','With precision transfer, '+g[4].hits+' of '+g[4].count+' carrier-assisted estimates cross the threshold versus '+g[0].hits+' of '+g[0].count+' with transfer alone. The original GRAIL screen found '+data.counts.consistent+' candidates.');
};
