'use strict';
function ReconstructionView({$,txt,table,add,span,pick,csv,num}){
 const el=k=>$('od-'+k),say=(k,s)=>txt('od-'+k,s),pct=x=>Number.isFinite(x)?(100*x).toFixed(2)+'%':'—';
 let states;
 function fill(p){
  $('od').hidden=el('controls').hidden=!p;
  for(const k of ['pad','rms','min','inflation']){
   el(k).disabled=!p;el(k).value=p?.[k]??'';
  }
  if(p){
   txt('heading','Can independent GRAIL orbit fits calibrate velocity?');
   txt('run','Evaluate orbit solutions');
  }
 }
 function read(){
  return {...OrbitStudy.settings().reconstruction,...Object.fromEntries(['pad','min','rms','inflation'].map(k=>[k,+el(k).value]))};
 }
 function render(study,o){
  const t=study.orbits,m=t.summary[0],d=study.selectedDesign,p=o.reconstruction;
  txt('title','Independent 5σ reliability unverified · '+o.mitigation.reliability+'% goal');
  $('cards').replaceChildren();
  for(const [name,value] of [['Paired orbit fits',m.paired+' / '+m.intervals],['Qualifying pairs',m.screened],['Conditional detections',pct(m.detect_rate)],['Lower bound',pct(m.detect_lower)]])
   add(add($('cards'),'div',name),'strong',value);
  say('finding','The conditional forecast '+(t.conditionalMet?'meets':'misses')+' the reliability goal. The orbit fits use one-minute sampling from '+t.records.toLocaleString()+' two-way Doppler records in '+t.files+' files. The optical detections are simulated.');
  table('od-coverage',['Phase','Windows','Paired orbits','Enough checks','RMS passed','Qualifying pairs'],t.summary.map(r=>[r.population,r.intervals,r.paired,r.checked,r.passed,r.screened]));
  say('screen','Each spacecraft needs '+p.min+' withheld samples per band and RMS residuals at or below '+p.rms+' m/s.'+(d.sigma?' The formal kinetic phase uncertainty multiplied by '+p.inflation+' must also stay within '+pct(d.sigma)+'.':' The design selected a free fit, so no calibration is applied.'));
  table('od-power',['Phase','Free fit','Conditional','Lower bound','Perfect on paired windows'],t.summary.map(r=>[r.population,pct(r.free),pct(r.detect_rate),pct(r.detect_lower),pct(r.perfect)]));
  say('note',(d.sigma?'Qualifying pairs receive an assumed '+pct(d.sigma)+' velocity-scale uncertainty and '+pct(d.bias)+' bias bound. Other windows use the free fit. ':'All windows use the free fit. ')+'The perfect case grants every paired fit a detection and keeps the same free-fit results elsewhere. Bounds cover simulation noise only.');
  const list=study.rows.slice().sort((a,b)=>a.key.localeCompare(b.key));
  el('window').replaceChildren(...list.map(a=>new Option(span(a),a.key)));
  el('window').onchange=()=>pick(list.find(a=>a.key===el('window').value));
  for(const [name,test] of [['example',r=>r.screened],['failed',r=>r.checked&&!r.passed],['gap',r=>!r.paired]]){
   const a=t.rows.find(test);
   el(name).disabled=!a;el(name).onclick=()=>pick(list.find(b=>b.key===a?.key));
  }
  el('summary').onclick=()=>csv('orbit-summary',t.summary);
  el('rows').onclick=()=>csv('orbit-intervals',t.rows.map(({a_q,b_q,...r})=>r));
  el('trace').onclick=()=>csv('state-vectors',states);
 }
 function inspect(study,arc){
  const r=study.orbits.rows.find(x=>x.key===arc.key);
  el('window').value=r.key;
  say('status',span(arc)+' · '+(!r.paired?'Missing orbit solution':!r.checked?'Insufficient withheld data':!r.passed?'Withheld Doppler exceeds limit':r.screened?'Qualifies for conditional forecast':'Calibration withheld')+' · Formal phase uncertainty '+pct(r.formal_fraction));
  table('od-values',['GRAIL','Fit samples','Axis · km','Eccentricity','Inclination','Fit RMS · m/s','S check · n / m/s','X check · n / m/s'],['a','b'].map(k=>[
   k.toUpperCase(),r[k+'_train'],num(r[k+'_axis_km'],7),num(r[k+'_eccentricity']),num(r[k+'_inclination_deg'],5),num(r[k+'_train_rms']),
   r[k+'_s_count']+' / '+num(r[k+'_s_rms']),r[k+'_x_count']+' / '+num(r[k+'_x_rms'])]));
  states=OrbitStudy.trace(r);
  const empty=!r.a_q&&!r.b_q;
  el('trace').disabled=el('chart').hidden=el('probe').hidden=el('read').hidden=empty;
  el('cursor').max=r.minutes;el('cursor').value=0;
  if(!empty)draw();
 }
 function draw(){
  const canvas=el('chart'),ctx=canvas.getContext('2d'),i=+el('cursor').value,point=states[i];
  const width=canvas.width=Math.max(340,canvas.clientWidth),h=canvas.height;
  const vals=states.flatMap(r=>[r.a_speed_m_s,r.b_speed_m_s]).filter(Number.isFinite);
  const lo=Math.floor(Math.min(...vals))-1,hi=Math.ceil(Math.max(...vals))+1;
  const x=j=>56+(width-72)*j/(states.length-1),y=v=>h-26-(h-66)*(v-lo)/(hi-lo);
  ctx.fillStyle='#071824';ctx.fillRect(0,0,width,h);ctx.font='12px system-ui';
  for(let j=0;j<=4;j++){
   const v=lo+(hi-lo)*j/4;
   ctx.fillStyle='#aec9da';ctx.fillText(v.toFixed(1),5,y(v)+4);
   ctx.fillStyle='#274359';ctx.fillRect(55,y(v),width-70,1);
  }
  ctx.fillStyle='#bfd3df';ctx.fillText('m/s',8,21);ctx.fillText('0 min',54,h-6);ctx.fillText(states.length-1+' min',width-65,h-6);
  for(const [k,color,left] of [['a','#7bf0ce',60],['b','#ffbe69',196]]){
   const field=k+'_speed_m_s';
   if(point[field]==null)continue;
   ctx.fillStyle=ctx.strokeStyle=color;ctx.fillText('GRAIL '+k.toUpperCase(),left,21);
   ctx.beginPath();ctx.lineWidth=2;ctx.setLineDash(k==='a'?[]:[6,4]);
   states.forEach((r,j)=>ctx.lineTo(x(j),y(r[field])));ctx.stroke();
  }
  ctx.fillStyle='white';ctx.fillRect(x(i),34,1,h-59);
  say('read',i+' min · GRAIL A '+num(point.a_speed_m_s,8)+' m/s · GRAIL B '+num(point.b_speed_m_s,8)+' m/s');
 }
 el('cursor').oninput=draw;
 new ResizeObserver(()=>{if(states&&el('chart').clientWidth&&!el('chart').hidden)draw();}).observe(el('chart'));
 return {fill,read,render,inspect};
}
