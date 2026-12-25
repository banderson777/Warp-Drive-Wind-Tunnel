'use strict';
function LROView($,add,table,fmt,download){
 const fields={
  pass:['Tracking window · UTC',['All three passes','1 · 11:40','2 · 13:29','3 · 15:38'].map((v,i)=>[i,v])],
  training:['Fit first',[50,60,70].map(v=>[v,v+'% of bins'])],
  clock:['Clock fit',[[1,'Linear'],[2,'Quadratic']]],
  shots:['Laser shots per bin',[1,5,10].map(v=>[v,'At least '+v])],
  stress:['AFS perturbation',[['paired','Laser minus radio'],['laser','Laser only'],['radio','Radio only']]]
 };
 const input=k=>$('check-'+k);
 for(const [k,[label,choices]] of Object.entries(fields)){
  const el=add(add(input('fields'),'label',label),'select');el.id='cc-check-'+k;
  for(const [v,s] of choices)add(el,'option',s).value=v;
 }
 $('exit-check').onclick=()=>$('space-open').click();
 function fill(p){
  input('input').hidden=input('input').disabled=!p;
  $('heading').textContent=p?'LRO tracking validation':'Can combined tracking improve AFS navigation?';
  for(const k of ['day','hours','step','network'])$(k).disabled=!!p;
  $('profile').querySelector('[value="off"]').disabled=!!p;
  if(p)for(const k of Object.keys(fields))input(k).value=p[k];
 }
 const read=()=>({version:1,...Object.fromEntries(Object.keys(fields).map(k=>[k,k==='stress'?input(k).value:+input(k).value]))});
 const clock=t=>new Date(Math.round(t)*1000).toISOString().slice(11,19);
 let result;
 function draw(){
  const el=input('chart'),w=el.clientWidth,h=el.clientHeight;
  if(!result||!w||!h)return;
  const rows=result.rows.filter(r=>r.channel==='paired'&&r.pass===+input('plot').value);
  const ctx=el.getContext('2d'),ratio=window.devicePixelRatio||1;
  el.width=w*ratio;el.height=h*ratio;ctx.scale(ratio,ratio);
  const a=rows[0].time_s,b=rows.at(-1).time_s;
  const scale=Math.max(...rows.flatMap(r=>[Math.abs(r.conditional_residual_m),Math.abs(r.separable_m)]));
  const x=r=>52+(w-72)*(r.time_s-a)/(b-a),y=value=>h/2-(h/2-41)*value/scale;
  const boundary=x(rows.find(r=>!r.training));
  ctx.fillStyle='#13293a';ctx.fillRect(52,26,boundary-52,h-52);
  ctx.font='11px monospace';ctx.fillStyle='#bed6ed';ctx.fillText('Fit',55,18);ctx.fillText('Test',boundary+4,18);
  ctx.fillText(clock(a),52,h-9);ctx.textAlign='right';ctx.fillText(clock(b)+' UTC',w-14,h-9);
  for(const v of [-scale,0,scale]){
   ctx.fillText(v?fmt(v,2):'0 m',46,y(v)+4);ctx.fillStyle='#33536b';ctx.fillRect(52,y(v),w-66,1);ctx.fillStyle='#bed6ed';
  }
  for(const [key,color] of [['conditional_residual_m','#60dccf'],['separable_m','#ffbf61']]){
   ctx.fillStyle=color;
   for(const r of rows){ctx.beginPath();ctx.arc(x(r),y(r[key]),2.25,0,2*Math.PI);ctx.fill();}
  }
 }
 input('plot').onchange=draw;
 new ResizeObserver(draw).observe(input('chart'));
 for(const [button,key] of [['rows','rows'],['summary','summary'],['export','stress']])
  input(button).onclick=()=>download('lro-'+key,result[key]);
 for(const key of ['json','save','share'])input(key).onclick=()=>{
  $(key).click();input('message').textContent=key==='share'?$('notice').textContent:'';
 };
 function render(d){
  const f=d.experiment?.tracking,p=d.config.validation;
  result=f?.validation;$('check').hidden=!result;if(!result)return;
  const {counts,summary,stress}=result,[radio,laser,pair]=summary;
  const total=k=>counts.reduce((n,r)=>n+r[k],0),m=v=>fmt(v)+' m',pct=v=>v==null?'—':fmt(v)+'%';
  input('message').textContent='';
  input('title').textContent=[radio,laser].every(r=>r.grgm_rms_m<r.sphere_rms_m)?
   'Detailed gravity fits both tracking channels better':'Gravity models compared against tracking';
  input('scope').textContent=total('radio_valid')+' valid radio ranges · '+total('laser_shots').toLocaleString('en-US')+
   ' recorded laser shots · '+pair.n+' held-out pairs. Each pass uses the first '+p.training+'% of retained bins for calibration.';
  $('highlights').replaceChildren();
  for(const [label,value] of [['Radio · GRGM RMS',radio.grgm_rms_m],['Laser · GRGM RMS',laser.grgm_rms_m],
   ['Paired · SPICE RMS',pair.spk_rms_m],['Separable signal RMS',pair.separable_rms_m]]){
   add(add($('highlights'),'div',label),'strong',m(value));
  }
  table('check-table',['Pass','Channel','Test bins','Sphere','GRGM 180','SPICE','SPICE w/o lunar clock'],
   summary.filter(r=>!p.pass||r.pass).map(r=>[r.pass||'Pooled',r.channel,r.n,r.sphere_rms_m,r.grgm_rms_m,r.spk_rms_m,r.omit_lunar_rms_m]));
  input('clock-note').textContent='On paired bins, adding the lunar clock term changes RMS from '+m(pair.omit_lunar_rms_m)+' to '+m(pair.spk_rms_m)+
   '. Allowing an unknown velocity coefficient leaves a '+m(pair.separable_rms_m)+' RMS lunar signature against '+m(pair.conditional_rms_m)+
   ' RMS residuals. This comparison cannot independently establish gravitational time dilation.';
  input('plot').replaceChildren();
  for(const r of counts)add(input('plot'),'option','Pass '+r.pass+' · '+r.paired_bins+' bins').value=r.pass;
  draw();
  const base=f.summary.find(r=>r.mask===2);
  input('verdict').textContent=!base.fixes?'No usable fixes':base.cm_pct>=95?'Simulation reaches 1 cm on ≥95% of scheduled fixes':'Simulation misses the 1 cm target';
  input('navigation').textContent='Full day · Inter-satellite ranging alone, custom optical links. 3D position P95 '+m(base.p95_m)+
   ' with '+pct(base.cm_pct)+' within 1 cm. Below, each '+p.stress+' SPICE residual perturbs one visible link at a time at the nearest 10 s epoch. Both columns use the same trials and geometry.';
  table('check-impact',['Link tested','Bins in view','Valid / scheduled','Nominal P95 · m','Perturbed P95 · m','Nominal ≤1 cm','Perturbed ≤1 cm'],
   stress.map(r=>[r.mode==='LRO'?'LRO only':'Each visible link',r.geometry_bins+' / '+r.selected_bins,r.valid+' / '+r.opportunities,r.nominal_p95_m,r.injected_p95_m,pct(r.nominal_cm_pct),pct(r.injected_cm_pct)]));
  input('limit').textContent=(!stress[1].geometry_bins?'No usable LRO overlap at this site. ':'')+
   'Bins require solvable geometry. Percentages count unavailable updates as misses. P95 uses valid fixes only.';
  table('check-counts',['Pass','Radio records','Valid ranges','Laser shots','Radio bins','Laser bins','Pairs'],counts.map(r=>Object.values(r)));
 }
 return {fill,read,render,active:()=>!input('input').hidden};
}
