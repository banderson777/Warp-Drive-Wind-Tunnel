'use strict';
function RequirementsView(){
 const $=k=>document.getElementById('rq-'+k);
 const add=(el,tag,t='')=>{const n=document.createElement(tag);n.textContent=t;el.append(n);return n;};
 const num=(v,n=4)=>Number.isFinite(v)?String(+v.toPrecision(n)):'—';
 const time=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
 const span=r=>time(r.start)+'–'+time(r.end)+' UTC';
 const duration=m=>m==null?'Not reached':m+' min';
 const fields={clock:'1 s clock factor',floor:'1 h floor factor',radial:'Radial factor',speed:'Speed factor',ranging:'Code + phase factor'};
 const labels={adev_1s:'Clock σy · 1 s',adev_1h_floor:'Floor σy · 1 h',radial_mm:'Radial · µm',radial_white_mm:'White radial · µm',speed_um_s:'Speed · µm/s',speed_white_um_s:'White speed · µm/s',code_um:'Code · µm',phase_um:'Phase · µm'};
 for(const [k,t] of Object.entries(fields))Object.assign(add(add($('factors'),'label',t),'input'),{type:'number',step:'any',required:true,min:.001,max:1e6,id:'rq-'+k});
 const tech=TechnologyView(add,num,table,csv),fu=FusionView(add,num,table,csv,time);
 const keys=Object.keys(Requirements.defaults);
 for(const opt of $('power').options){const n=opt.value;opt.value=n;opt.textContent=n+'%';}
 function fill(d){
  tech.fill(d?.technology);fu.fill(d?.fusion);
  document.getElementById('gs-panel').classList.toggle('rq-active',!!d);
  $('options').hidden=$('options').disabled=$('report').hidden=!d;
  $('reference').open=$('reference').firstElementChild.hidden=!d;
  if(d)for(const k of keys)$(k).value=d[k];
 }
 for(const k of ['reset','example'])$(k).onclick=()=>{
  for(const name of Requirements.keys)$(name).value=k==='reset'?1:Requirements.defaults[name];
  $('options').dispatchEvent(new Event('input',{bubbles:true}));
 };
 const read=()=>$('options').disabled?{}:{requirements:{...Object.fromEntries(keys.map(k=>[k,+$(k).value])),...tech.read(),...fu.read()}};
 function table(parent,titles,rows){
  const box=add(parent,'div');box.className='fl-scroll';
  const t=add(box,'table'),h=add(add(t,'thead'),'tr'),b=add(t,'tbody');
  for(const v of titles)add(h,'th',v);
  for(const row of rows){const tr=add(b,'tr');for(const v of row)add(tr,'td',v);}
 }
 function csv(name,rows){
  const cols=Object.keys(rows[0]);
  EHTView.download('requirements-'+name+'.csv',[cols.join(','),...rows.map(row=>cols.map(k=>row[k]).join(','))].join('\r\n'),'text/csv');
 }
 let draw=()=>{};
 const observer=new ResizeObserver(()=>draw());
 function render(d,p,sweep){
  const el=$('report'),m=sweep.requirements,power=p.requirements.power,b=d.detail;
  observer.disconnect();el.replaceChildren();
  document.getElementById('pc-status').textContent=b?'Strongest continuous stretch in this window · '+span(b.arc)+' · '+duration(b.arc.minutes)+' elapsed':'No estimable continuous stretch in this window. Check the channel count, PDOP limit and cap.';
  const bar=add(el,'div');bar.className='hb-actions';
  function button(k,t,fn){const b=add(bar,'button',t);b.id='rq-'+k;b.onclick=fn;return b;}
  const choose=arc=>el.dispatchEvent(new CustomEvent('windowchoice',{detail:arc}));
  if(m.all.length)button('arcs','All stretches CSV',()=>csv('stretches',m.all));
  button('json','Study JSON',()=>document.getElementById('gs-json').click());
  button('share','Share study',()=>document.getElementById('gs-share').click());
  if(m.fusion){
   const plot=fu.render(el,b,m,power,button,choose);
   if(plot){draw=plot.draw;observer.observe(plot.box);draw();}
   return;
  }
  if(b?.technology)tech.render(el,b,m,power,button);
  if(m.fastestPower){
   const f=m.fastestPower;
   add(el,'p','Shortest time to '+power+'% power among the tested starts was '+f.first_target_min+' min on '+f.day+' from '+time(f.start)+' UTC. The detailed limits below use the strongest stretch of the selected window.');
   button('fast','Open shortest passing window',()=>choose(f));
  }
  if(!b)return;
  if(b.technology)add(el,'h4','Design candidate · grouped error reductions');
  const a=b.arc,cards=add(el,'div');cards.className='cp-cards';
  for(const [title,t] of [['Reference',num(a.reference_z)+'σ'],['Candidate',num(a.candidate_z)+'σ'],['Time to expected 5σ',duration(a.first_5min)],['Time to '+power+'% power',duration(a.first_target_min)]])add(add(cards,'div',title),'strong',t);
  add(el,'h4','Signal recovery over uninterrupted observation');
  const box=add(el,'div');box.className='rq-plot';
  const graph=add(box,'canvas');graph.setAttribute('aria-label','Expected signal strength versus elapsed minutes. Inspect a sample with the slider.');
  const key=add(el,'div');key.className='rq-key';
  for(const t of ['● Candidate','● Reference','● Ideal clocks and orbits','— 5σ and power target',...(b.technology?['● Selected combination']:[])])add(key,'span',t);
  const slider=add(el,'input');Object.assign(slider,{id:'rq-cursor',type:'range',min:9,max:a.minutes,value:a.first_target_min??a.minutes,step:1});slider.setAttribute('aria-label','Coherent time in minutes');
  const readout=add(el,'p');readout.id='rq-reading';
  const max=Math.max(m.target,a.reference_z,a.ideal_z,a.candidate_z,a.technology_z||0)*1.12;
  draw=()=>{
   const w=graph.clientWidth,h=graph.clientHeight;if(!w)return;
   const ctx=graph.getContext('2d'),dpr=window.devicePixelRatio||1;
   graph.width=w*dpr;graph.height=h*dpr;ctx.scale(dpr,dpr);
   const x=v=>48+(w-64)*v/a.minutes,y=z=>h-28-(h-45)*z/max,r=b.curve[+slider.value];
   ctx.font='11px system-ui';
   for(let j=0;j<=4;j++){
    const z=max*j/4;ctx.fillStyle='#2a4055';ctx.fillRect(47,y(z),w-63,1);
    ctx.fillStyle='#bfd8f0';ctx.textAlign='right';ctx.fillText(num(z,2)+'σ',43,y(z)+4);
    ctx.textAlign=j===4?'right':'left';ctx.fillText(Math.round(a.minutes*j/4)+' min',x(a.minutes*j/4),h-7);
   }
   ctx.setLineDash([6,4]);ctx.strokeStyle='#ffc17a';
   for(const z of [5,m.target]){ctx.beginPath();ctx.moveTo(48,y(z));ctx.lineTo(w-16,y(z));ctx.stroke();}
   ctx.setLineDash([]);ctx.lineWidth=2;
   for(const [k,color] of [['ideal_z','#c7a3ff'],['reference_z','#79baff'],['candidate_z','#75f0ca'],...(b.technology?[['technology_z','#ff94cd']]:[])]){
    ctx.strokeStyle=color;ctx.beginPath();
    b.curve.slice(9).forEach((t,i)=>{const at=x(t.elapsed_min);if(i)ctx.lineTo(at,y(t[k]));else ctx.moveTo(at,y(t[k]));});ctx.stroke();
   }
   ctx.fillStyle='#fff';ctx.fillRect(x(r.elapsed_min),10,1,h-38);
   ctx.beginPath();ctx.arc(x(r.elapsed_min),y(r.candidate_z),4,0,2*Math.PI);ctx.fill();
   readout.textContent=time(r.utc_minute)+' UTC · '+duration(r.elapsed_min)+' · Candidate '+num(r.candidate_z)+'σ · Reference '+num(r.reference_z)+'σ · Ideal clocks and orbits '+num(r.ideal_z)+'σ'+(b.technology?' · Selected '+num(r.technology_z)+'σ':'');
  };
  graph.onclick=e=>{slider.value=Math.round(a.minutes*(e.offsetX-48)/(graph.clientWidth-64));draw();};
  slider.oninput=draw;observer.observe(box);draw();
  add(el,'h4','Required accuracy over the full '+a.minutes+' minutes');
  const fac=v=>v==null?'beyond the tested range':Math.ceil(v*100)/100+'×';
  add(el,'p','Reducing radial and ranging uncertainties together, with candidate clocks and speed held fixed, requires '+fac(b.joint_5)+' for expected 5σ and '+fac(b.joint_power)+' for '+power+'% power.');
  const fmt=(r,v)=>num(v*(r.name.endsWith('_mm')?1000:1),5);
  const limit=(r,k)=>r['limit_'+k]==null?r['status_'+k]:(r['status_'+k]==='at least'?'≥ ':'')+fmt(r,r['limit_'+k]);
  table(el,['Parameter','Reference','Candidate','5σ limit',power+'% limit'],b.limits.map(r=>[labels[r.name],fmt(r,r.reference),fmt(r,r.candidate),limit(r,'5'),limit(r,'power')]));
  add(el,'p','Limits are maximum one-sigma errors when only one group varies. White and correlated radial errors move together, as do the two speed errors and the code and phase errors. Combining all limits would exceed the budget.');
  const q=b.check;
  add(el,'p','Fresh candidate simulations crossed 5σ in '+q.hits+' of '+q.estimable+' estimable trials ('+q.trials+' attempted). Paired null crossings · '+q.null_hits+'. These trials check the model and cannot establish a rare false-alarm probability.');
  button('limits','Limits CSV',()=>csv('limits',b.limits));
  button('curve','Duration CSV',()=>csv('duration',b.curve));
  button('trials','Candidate trials CSV',()=>csv('trials',q.results));
  const more=add(el,'details');add(more,'summary','Error sources, daily pooling and assumptions');
  table(more,['Scenario','Expected signal / σ'],b.cases.map(row=>[row.name,num(row.expected_z,6)]));
  add(more,'p','Across separate daily windows, unit-scale sensitivity is '+num(sweep.isolation.rows[2].expected_z)+'σ for the reference, '+num(m.pooled_ideal)+'σ with ideal clocks and orbits, and '+num(m.pooled_candidate)+'σ for the candidate. Pooling assumes independent days and can use gaps within an arc. It is a different experiment from one uninterrupted observation.');
  add(more,'p',m.method+' The ideal comparison retains the reference receiver noise. The forecast fits velocity, clock drift and active periodic terms using the AFS-only filter. Each continuous stretch begins with fresh offset states. Satellite changes and detected cycle slips restart the affected link. At least ten samples are required.');
  add(more,'p','Expected 5σ gives a 50% probability of crossing the positive threshold under Gaussian noise. The selected power target requires '+num(m.target,6)+'σ. The search uses eligible daily windows and tests prefixes from the beginning of each stretch. No detection is inferred by choosing the best forecast. Receiver and orbital accuracies are hypothetical.');
 }
 return {read,fill,render};
}
RequirementsView.findings=(data,txt)=>{
 const m=data.comparison.requirements,n=x=>Number(x.toPrecision(4)),p=data.settings.precision.requirements;
 if(m.fusion&&m.all.length){
  txt('finding',m.meets5+' of '+m.all.length+' stretches reach expected 5σ with the selected measurements');
  txt('counts',m.meetsPower+' reach '+p.power+'% power. The strongest forecast is '+n(m.peak)+'σ. '+m.without5+' pass without AFS, '+m.tracking5+' pass without clock transfer and '+m.afs5+' pass with AFS alone.');
  txt('impact','Removing AFS changes '+m.needsAFS+' joint passes to misses.'+(m.alternate?' Changing only the white transfer noise to '+m.alternate+' fs gives '+m.alternate5+' passes and a peak of '+n(m.peakAlternate)+'σ.':'')+' These are synthetic measurements.');
  return;
 }
 if(m.technology&&m.all.length){
  const t=m.technology;
  txt('finding',t.meets5+' of '+m.all.length+' stretches reach expected 5σ with the selected technologies');
  txt('counts',t.meetsPower+' reach '+p.power+'% power. The combination peaks at '+n(t.peak)+'σ. With perfect clocks and orbits the same receiver peaks at '+n(t.ceiling)+'σ.');
  txt('impact','Synthetic AFS measurements with GRAIL sampling. The separate design candidate reaches expected 5σ in '+m.meets5+' stretches. The detailed comparison opens on its strongest stretch.');
  return;
 }
 txt('finding',m.all.length?m.meets5+' of '+m.all.length+' continuous stretches reach expected 5σ':'No continuous AFS clock contrast for at least ten samples');
 txt('counts',m.meetsPower+' reach '+p.power+'% detection probability. The strongest reference stretch reaches '+n(m.peak_reference)+'σ, or '+n(m.peak_ideal)+'σ with ideal clocks and orbits at reference ranging precision.');
 txt('impact',m.fastest5?'The earliest modeled crossing takes '+m.fastest5.first_5min+' min from '+m.fastest5.day+' '+String(Math.floor(m.fastest5.start/60)).padStart(2,'0')+':'+String(m.fastest5.start%60).padStart(2,'0')+' UTC. The values are forecasts for synthetic AFS measurements.':'No tested start reaches expected 5σ. Try improving ranging or reducing radial orbit errors.');
};
