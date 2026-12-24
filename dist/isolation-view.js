'use strict';
function IsolationView(){
 const $=k=>document.getElementById('iso-'+k),get=k=>document.getElementById(k);
 const add=(el,tag,t='')=>{const n=document.createElement(tag);n.textContent=t;el.append(n);return n;};
 const num=(v,n=4)=>Number.isFinite(v)?String(+v.toPrecision(n)):'—';
 const count=n=>n.toLocaleString();
 const bias=r=>r.links?num(1000*Math.sqrt(r.sum/r.links)):'—';
 function fill(p){
  const on=!!p?.isolation;
  $('options').hidden=$('options').disabled=$('report').hidden=!on;
  get('gs-panel').classList.toggle('iso-active',on);
  get('pc-afs').min=on?'0.000001':'0';
  if(!on)return;
  get('cp-extra').parentElement.open=true;
  $('pdop').value=p.isolation.pdop;
  $('scale').value=p.filter.scale;$('trials').value=p.filter.trials;
 }
 function read(k){
  if($('options').disabled)return {};
  return {isolation:{pdop:+$('pdop').value},filter:{...k.filter,scale:+$('scale').value,trials:+$('trials').value}};
 }
 function table(parent,head,rows){
  const el=add(parent,'div');el.className='fl-scroll';
  const t=add(el,'table'),h=add(add(t,'thead'),'tr'),b=add(t,'tbody');
  head.forEach(v=>add(h,'th',v));
  for(const row of rows){const tr=add(b,'tr');for(const v of row)add(tr,'td',v);}
 }
 function csv(name,items){
  if(!items.length)return;
  const keys=Object.keys(items[0]);
  EHTView.download('isolation-'+name+'.csv',[keys.join(','),...items.map(r=>keys.map(k=>r[k]).join(','))].join('\r\n'),'text/csv');
 }
 function render(d,p,sweep,trace){
  const el=$('report'),m=sweep.isolation,a=m.rows[2],pairs=m.matched;
  el.replaceChildren();
  get('pc-status').textContent='Selected interval · '+p.filter.trials+' simulated trials. Mission results below use the daily replay across '+sweep.daily.length+' days.';
  const cards=add(el,'div');cards.className='cp-cards';
  for(const [name,v] of [['Mission gravity scale',num(a.scale)+' ± '+num(a.sigma)],['Expected signal / σ',num(a.expected_z)],['Observed signal / σ',num(a.z)],['Paired null / σ',num(a.null_z)]])add(add(cards,'div',name),'strong',v);
  add(el,'h4','Mission comparison · one run per day');
  table(el,['Processing','Bias RMS · mcycles','Clock samples','Fits','≥ 5σ','Null ≥ 5σ','Pooled z','Expected z'],m.rows.map(r=>[r.name,bias(r),count(r.signal),r.estimable,r.hits,r.null_hits,num(r.z),num(r.expected_z)]));
  add(el,'p',pairs[2].estimable?'On the same '+pairs[2].estimable+' estimable days, the expected signal for a unit gravity scale changed from '+num(pairs[1].expected_z)+'σ to '+num(pairs[2].expected_z)+'σ after geometry selection. A positive 5σ result requires an estimate at least five standard errors above zero.':'No jointly estimable days. Use at least five channels and a less restrictive PDOP limit.');
  if(m.rows[0].null_hits||a.null_hits)add(el,'p','The paired null crossed 5σ on '+m.rows[0].null_hits+' days before correction and '+a.null_hits+' days after correction and selection. Any null crossing calls the affected model into question.').className='cp-warning';
  const h=add(el,'div');h.className='hb-row';add(h,'h4','Selected trials and first-trial geometry');
  const mode=add(h,'select');mode.id='iso-mode';mode.setAttribute('aria-label','Channel selection policy');
  mode.add(new Option('Optimized geometry','2'));mode.add(new Option('Reference geometry','1'));
  table(el,['Processing','Bias RMS · mcycles','Scale RMSE','Mean σ','Hits / fits','Null hits'],d.rows.map(r=>[r.name,bias(r),num(r.scale_rmse),num(r.mean_sigma),r.hits+' / '+r.estimable,r.null_hits]));
  const box=add(el,'div');box.className='iso-plot';
  const graph=add(box,'canvas');graph.setAttribute('aria-label','Clock sensitivity by epoch. Use the slider to inspect selected satellites.');
  add(el,'div','Blue · reference geometry     Teal · optimized geometry     Gold · inspected epoch').className='iso-key';
  const slider=add(el,'input');Object.assign(slider,{id:'iso-cursor',type:'range',min:0,max:trace.length-1,value:trace.reduce((i,r,k)=>r.iso_2_information>trace[i].iso_2_information?k:i,0)});
  slider.setAttribute('aria-label','Inspect geometry epoch');
  const readout=add(el,'p'),channels=add(el,'div');
  const groups=new Map();
  for(const l of d.logs){const k=l.minute+l.policy;if(!groups.has(k))groups.set(k,[]);groups.get(k).push(l);}
  const peak=Math.max(1e-22,...trace.map(r=>r.iso_2_information)),start=trace[0].tdb_s,span=trace.at(-1).tdb_s-start;
  const draw=()=>{
   const w=graph.clientWidth,h=graph.clientHeight;if(!w)return;
   const ctx=graph.getContext('2d'),ratio=window.devicePixelRatio||1,r=trace[+slider.value];
   graph.width=w*ratio;graph.height=h*ratio;ctx.scale(ratio,ratio);
   const x=v=>10+(w-20)*(v.tdb_s-start)/span;
   ctx.font='11px system-ui';ctx.fillStyle='#c6daef';ctx.fillText('Clock sensitivity · relative to peak',10,15);
   for(let j=0;j<=4;j++){
    const v=(w-20)*j/4+10;ctx.textAlign=j===4?'right':'left';ctx.fillText(num(span*j/14400,3)+' h',v,h-6);
    ctx.fillStyle='#27415a';ctx.fillRect(v,24,1,h-48);ctx.fillStyle='#c6daef';
   }
   for(const k of [2,1]){
    ctx.fillStyle=k===1?'#82adfa':'#6ae8c5';
    for(const q of trace){
     const v=(h-50)*Math.sqrt(q['iso_'+k+'_information']/peak);
     ctx.fillRect(x(q),h-24-v,Math.max(1,(w-20)*60/span),v);
    }
   }
   ctx.fillStyle='#ffcc7c';ctx.fillRect(x(r),19,2,h-42);
   const key='iso_'+mode.value+'_',title=Isolation.labels[+mode.value];
   readout.textContent=String(Math.floor(r.minute/60)).padStart(2,'0')+':'+String(r.minute%60).padStart(2,'0')+' UTC · PDOP '+num(r[key+'pdop'])+' · Satellites '+(r[key+'sv']||'unavailable')+' · Gravity scale '+num(r[key+'scale'])+' ± '+num(r[key+'sigma']);
   channels.replaceChildren();
   const rows=groups.get(r.minute+title)||[];
   if(rows.length)table(channels,['Satellite','Lock samples','Estimated cycles','Simulated cycles','σ · cycles','Corrected · mm'],rows.map(l=>[l.sv,l.lock,num(l.estimate_cycles),num(l.simulated_cycles),num(l.sigma_cycles),num(l.corrected_mm)]));
   else add(channels,'p','No usable channel set at this epoch.');
  };
  slider.oninput=mode.onchange=draw;
  graph.onclick=e=>{const t=start+span*(e.offsetX-10)/(graph.clientWidth-20);slider.value=trace.reduce((i,q,k)=>Math.abs(q.tdb_s-t)<Math.abs(trace[i].tdb_s-t)?k:i,0);draw();};
  observer.disconnect();paint=draw;observer.observe(box);draw();
  const bar=add(el,'div');bar.className='hb-actions';
  function btn(id,t,action){const b=add(bar,'button',t);b.id='iso-'+id;b.onclick=action;return b;}
  btn('daily','Daily fits CSV',()=>csv('daily',sweep.daily.flatMap(day=>day.isolation.rows.map(r=>({day:day.day,hour:day.hour,hours:day.hours,...r})))));
  btn('logs','Bias estimates CSV',()=>csv('bias',d.logs)).disabled=!d.logs.length;
  btn('trials-csv','Trial CSV',()=>csv('trials',d.trials.flatMap((t,i)=>t.map((r,j)=>({policy:Isolation.labels[i],trial:j+1,...r})))));
  btn('json','Study JSON',()=>get('gs-json').click());btn('share','Share study',()=>get('gs-share').click());
  const more=add(el,'details');add(more,'summary','What the 5σ test measures');
  for(const t of [m.method,sweep.selection,
   'Code and phase share the same geometric range. Their difference estimates each lock offset modulo one cycle. The filter tracks offset uncertainty and its correlations with orbit and clock states. A slip or a lost channel starts a new estimate. Simulated offsets are used only to score the result.',
   'The reference uses a diverse quartet followed by high-elevation links. The optimizer removes one satellite at a time to preserve differential clock sensitivity after solving for three position coordinates and receiver time. It enforces the PDOP limit and retains the reference if that scores better. The chart shows the square root of geometry information relative to peak. It excludes noise and lock duration.',
   'The fit estimates gravity and velocity coefficients with quadratic drift and active harmonics per arc. The daily estimates use known simulated dynamics and stochastic orbit priors. Only AFS code and carrier enter the fit. Receiver noise and geometry are hypothetical. The daily pooled estimate assumes independent errors and a common gravity scale. The null removes the known injection with identical noise. A few hundred trials cannot validate a 5σ false-alarm probability.',
   'The original mission map and window order below use the earlier precision benchmark. They do not determine the daily selection or the AFS-only result.'])add(more,'p',t);
  Object.assign(add(more,'a','NASA AFS signal specification'),{href:'https://www.nasa.gov/wp-content/uploads/2025/02/lunanet-signal-in-space-recommended-standard-augmented-forward-signal-vol-a.pdf',target:'_blank',rel:'noopener'});
 }
 let paint=()=>{};const observer=new ResizeObserver(()=>paint());
 return {read,fill,render};
}
IsolationView.findings=(data,txt)=>{
 const a=data.comparison.isolation.rows[2],p=data.settings.precision;
 const n=x=>Number.isFinite(x)?String(+x.toPrecision(4)):'—';
 txt('finding',!a.estimable?'No independent AFS gravity fit':p.filter.scale===0?'Zero-signal control · '+n(a.z)+'σ':a.null_hits||Math.abs(a.null_z)>=5?'Null control flagged · check the noise model':a.z>=5?'Simulated AFS-only fit crossed 5σ':'AFS alone fell short of 5σ');
 txt('counts','Pooled estimate '+n(a.z)+'σ across '+a.estimable+' estimable days. '+a.hits+' individual fits crossed 5σ. The injection was '+p.filter.scale+' and the expected sensitivity for scale 1 was '+n(a.expected_z)+'σ.');
 txt('impact','This simulation uses GRAIL epoch coverage with synthetic AFS observations. The original GRAIL data screen found '+data.counts.consistent+' candidates.');
};
