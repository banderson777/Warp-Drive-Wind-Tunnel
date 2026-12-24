'use strict';
function JointView(){
 const $=k=>document.getElementById('kf-'+k);
 const add=(el,tag,t='')=>{const n=document.createElement(tag);n.textContent=t;el.append(n);return n;};
 const num=(v,n=4)=>Number.isFinite(v)?String(+v.toPrecision(n)):'—';
 const labels={radial:'Radial σ · mm',speed:'Speed σ · µm/s',burst:'Burst strength · ×',start:'Start · % of window',duration:'Duration · %',outage:'Outage · min',
  scale:'Injected gravity scale',alpha:'Adaptation rate',trials:'Selected trials'};
 for(const [key,label] of Object.entries(labels)){
  const [min,max]=JointFilter.ranges[key];
  const parent=['alpha','scale','trials'].includes(key)?$('extra'):$('inputs');
  Object.assign(add(add(parent,'label',label),'input'),{id:'kf-'+key,type:'number',min,max,step:['outage','trials'].includes(key)?1:'any',required:true});
 }
 function fill(k){
  $('options').disabled=$('options').hidden=$('report').hidden=!k;
  $('budget').open=$('budget').firstElementChild.hidden=$('ref').hidden=!k;
  if(k)for(const key of Object.keys(labels))$(key).value=k[key];
 }
 function read(){
  return $('options').disabled?{}:{filter:Object.fromEntries(Object.keys(labels).map(k=>[k,$(k).valueAsNumber]))};
 }
 const table=(el,rows)=>{
  const box=add(el,'div');box.className='fl-scroll';
  const t=add(box,'table'),header=add(add(t,'thead'),'tr');
  for(const v of ['Estimator','Clock · fs','Radial · mm','Speed · µm/s','AFS · mm','AFS · ps','Scale RMSE','Hits / fits','Null hits'])add(header,'th',v);
  const body=add(t,'tbody');
  for(const r of rows){
   const tr=add(body,'tr');
   for(const v of [r.name,num(r.clock_fs),num(r.radial_mm),num(r.speed_um_s),num(r.position_mm,6),num(r.timing_ps,6),num(r.scale_rmse),r.resolved?r.hits+' / '+r.resolved:'—',r.null_hits??'—'])add(tr,'td',v);
  }
 };
 const csv=(name,items)=>{
  const keys=Object.keys(items[0]);
  EHTView.download('joint-'+name+'.csv',[keys.join(','),...items.map(v=>keys.map(k=>v[k]).join(','))].join('\r\n'),'text/csv');
 };
 let repaint=()=>{},timer;
 new ResizeObserver(()=>repaint()).observe($('report'));
 function render(d,p,sweep,trace){
  clearInterval(timer);timer=null;
  const el=$('report'),status=document.getElementById('pc-status');
  $('ref').textContent=status.textContent;
  status.textContent=d.reps+' matched trials · '+d.epochs+' epochs per trial · '+d.exposed+' of '+d.fixes+' valid AFS fixes see a test transmitter. '+(!d.fixes?'No position solution for this geometry.':!d.exposed?'No visible test link to correct.':'');
  el.replaceChildren();
  add(el,'h4','Selected window · residual RMS');
  table(el,d.rows);
  add(el,'p','Clock is the residual differential time error. Speed is differential. A hit requires a fitted gravity scale above '+p.threshold+'σ with a free motion term, quadratic drift and active harmonics. Null hits remove the injected signal from each paired fit.');
  const row=add(el,'div');row.className='hb-row';
  add(row,'h4','First trial · radial error per spacecraft');
  const legend=add(row,'div');legend.className='kf-key';
  add(legend,'span','● Fixed joint');add(legend,'span','● Adaptive joint');
  const canvas=add(el,'canvas');canvas.setAttribute('aria-label','Fixed and adaptive orbit error in millimeters over time. Use the slider to inspect a sample.');
  const slider=add(el,'input');Object.assign(slider,{type:'range',min:0,max:trace.length-1,value:trace.length-1,id:'kf-cursor'});slider.setAttribute('aria-label','Inspect a replay epoch');
  const player=add(el,'div');player.className='hb-actions';
  const play=add(player,'button','Play replay'),speed=add(player,'select'),metric=add(player,'select');
  play.id='kf-play';speed.setAttribute('aria-label','Epochs per second');metric.id='kf-metric';metric.setAttribute('aria-label','Chart measurement');
  for(const v of [1,10,60])speed.add(new Option(v+' samples/s',v));speed.value='60';
  const choices={radial_mm:'Radial error · mm',mm:'AFS position · mm',ps:'AFS timing · ps'};
  for(const [key,title] of Object.entries(choices))metric.add(new Option(title,key));
  const pause=()=>{clearInterval(timer);timer=null;play.textContent='Play replay';};
  play.onclick=()=>{
   if(timer){pause();return;}
   if(+slider.value===trace.length-1)slider.value=0;
   play.textContent='Pause';
   timer=setInterval(()=>{
    if(!slider.isConnected||!slider.clientWidth||+slider.value===trace.length-1){pause();return;}
    slider.value=+slider.value+1;repaint();
   },1000/Number(speed.value));repaint();
  };
  speed.onchange=()=>{if(timer){pause();play.click();}};
  metric.onchange=()=>{pause();repaint();};
  const readout=add(el,'div');readout.className='kf-readout';
  const heading=row.querySelector('h4');
  const start=trace[0].tdb_s,span=trace.at(-1).tdb_s-start;
  repaint=()=>{
   const fixed='kf_fixed_'+metric.value,adaptive='kf_adaptive_'+metric.value;
   const max=Math.max(.001,...trace.map(r=>Math.max(r[fixed],r[adaptive])))*1.05;
   heading.textContent='First trial · '+choices[metric.value];canvas.setAttribute('aria-label',heading.textContent+'. Compare fixed and adaptive joint filters. Use the slider to inspect a sample.');
   const w=canvas.clientWidth,h=canvas.clientHeight;if(!w)return;
   const ctx=canvas.getContext('2d'),dpr=window.devicePixelRatio||1;
   canvas.width=w*dpr;canvas.height=h*dpr;ctx.scale(dpr,dpr);
   const i=+slider.value,r=trace[i],x=t=>44+(w-59)*(t.tdb_s-start)/span,y=v=>h-23-(h-39)*v/max;
   const k=p.filter,L=(span+60)/span*(w-59),lo=44+L*k.start/100;
   ctx.fillStyle='#53372670';ctx.fillRect(lo,8,Math.max(0,Math.min(w-15-lo,L*k.duration/100)),h-31);
   ctx.font='11px system-ui';
   for(let j=0;j<=3;j++){
    const m=max*j/3;ctx.fillStyle='#2d4357';ctx.fillRect(43,y(m),w-57,1);ctx.fillStyle='#bfdaed';ctx.fillText(num(m,2),4,y(m)+4);
    ctx.textAlign=j===3?'right':'left';ctx.fillText(num(j*span/10800,3)+' h',44+(w-59)*j/3,h-5);ctx.textAlign='left';
   }
   for(const [key,color] of [[fixed,'#ffb676'],[adaptive,'#76ead1']]){
    ctx.strokeStyle=color;ctx.lineWidth=1.4;ctx.beginPath();
    trace.forEach((v,j)=>{if(v[key]==null||timer&&j>i)return;if(!j||trace[j-1][key]==null||v.arc!==trace[j-1].arc)ctx.moveTo(x(v),y(v[key]));else ctx.lineTo(x(v),y(v[key]));});ctx.stroke();
   }
   ctx.fillStyle='#f3f8ff';ctx.fillRect(x(r)-1,8,1.5,h-31);
   readout.replaceChildren();
   for(const [title,value] of [['Elapsed',Math.round((r.tdb_s-start)/60)+' min'],['Fixed → adaptive · '+(metric.value==='ps'?'ps':'mm'),num(r[fixed])+' → '+num(r[adaptive])],['Next tracking σ',r.kf_tracking?num(r.kf_next_noise_factor)+'×':'Outage'],['Gravity scale ± 1σ',r.kf_scale==null?'Collecting data':num(r.kf_scale)+' ± '+num(r.kf_sigma)],['Clock residual',num(r.kf_residual_fs)+' fs']])add(add(readout,'div',title),'strong',value);
  };
  slider.oninput=()=>{pause();repaint();};
  canvas.onclick=event=>{
   pause();const t=start+span*(event.offsetX-44)/(canvas.clientWidth-59);
   slider.value=trace.reduce((i,r,j)=>Math.abs(r.tdb_s-t)<Math.abs(trace[i].tdb_s-t)?j:i,0);repaint();
  };
  repaint();
  add(el,'p','Shading marks the tracking disturbance. Select a point to inspect the estimate available at that minute. The first trial ends at a gravity scale of '+num(trace.at(-1).kf_scale,6)+' for an injected scale of '+p.filter.scale+'.');
  add(el,'h4','Daily replay · '+sweep.daily.length+' selected windows');
  table(el,sweep.rows);
  add(el,'p',sweep.selection+' These are simulated errors. The reference budget and observing window rankings below use the original two-drift screening test.');
  const controls=add(el,'div');controls.className='hb-actions';
  const button=(title,id,action)=>{const n=add(controls,'button',title);n.id='kf-'+id;n.onclick=action;};
  button('Daily CSV','daily',()=>csv('daily',sweep.daily.flatMap(({rows,carrier,...info})=>rows.map(r=>({...info,...r})))));
  button('Trial summary CSV','csv',()=>csv('summary',d.rows));
  button('Epoch CSV','epochs',()=>document.getElementById('gs-trace').click());
  button('Study JSON','json',()=>document.getElementById('gs-json').click());
  button('Share study','share',()=>document.getElementById('gs-share').click());
  const more=add(el,'details');add(more,'summary','How to interpret the filter and gravity test');
  for(const t of [d.method,
   'The operational solution assumes unit gravity and motion, anchors the first transfer of each arc, and predicts the clock using prior transfers and current tracking. The receiver uses an independent timing readout and analytic ranging noise. Only the joint modes apply direct orbit corrections.',
   'The science estimate uses uncorrected phase. Recursive least squares on whitened innovations fits gravity and motion jointly across arcs with independent offset, drift, curvature and active thermal and link sine and cosine terms per arc. The tracker adjusts its measurement variance from earlier orbit-only innovations. The filter restarts its stochastic state across gaps.',
   'Scale RMSE compares each final fit with the injected scale. A paired null uses the linear response to remove that injection with identical noise and tracking gains. Hits are one-sided simulation checks. The sample cannot establish rare false-alarm probabilities or a flight detection. Near-collinear templates can yield large uncertainty.',
   'A clock residual can improve more than a receiver fix because the other AFS links still have independent range noise. All clock, tracking and disturbance settings are hypothetical.'])add(more,'p',t);
  for(const [label,url] of [['Innovation-based adaptive navigation','https://www.ion.org/publications/abstract.cfm?articleID=1263'],['NASA differential orbit determination','https://ntrs.nasa.gov/citations/20070020013']])Object.assign(add(add(more,'p'),'a',label),{href:url,target:'_blank',rel:'noopener'});
 }
 return {fill,read,render};
}
JointView.findings=(data,txt)=>{
 const {daily,rows}=data.comparison,a=rows[3],b=rows[0],single=rows[1];
 const delta=(x,y)=>x?Math.abs(100*(1-y/x)).toFixed(2)+'% '+(y<=x?'lower':'higher'):'unavailable';
 txt('finding',a.position_mm!==null?'Adaptive AFS position RMS is '+delta(b.position_mm,a.position_mm)+' than the calibrated baseline':'No valid AFS fixes in the daily replay');
 txt('counts','Across '+daily.length+' daily replays, clock RMS is '+delta(b.clock_fs,a.clock_fs)+' and radial RMS is '+delta(b.radial_mm,a.radial_mm)+'. The historical GRAIL screen found '+data.counts.consistent+' candidates.');
 txt('impact','Gravity scale RMSE versus clock-only filtering is '+delta(single.scale_rmse,a.scale_rmse)+'. '+(a.resolved?a.hits+' of '+a.resolved+' adaptive fits cross the selected threshold.':'No estimable gravity scales.'));
};
