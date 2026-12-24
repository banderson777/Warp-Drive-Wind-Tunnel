'use strict';
function FusionView(add,num,table,csv,time){
 const $=k=>document.getElementById('fu-'+k),host=$('options'),F=Fusion;
 for(const [k,label] of Object.entries(F.flags)){
  const box=add($('switches'),'label');
  Object.assign(add(box,'input'),{type:'checkbox',id:'fu-'+k});
  box.append(label);
 }
 for(const [k,[label,min,max]] of Object.entries(F.fields)){
  Object.assign(add(add($('fields'),'label',label),'input'),{id:'fu-'+k,type:'number',min,max,step:k.endsWith('step')?1:'any',required:true});
 }
 function sync(){
  for(const k of Object.keys(F.fields)){
   const off=k.startsWith('laser')?!$('laser').checked:k==='rate_um_s'?!$('rate').checked:
    k==='link_step'?!$('rate').checked&&!$('exchange').checked:!$('exchange').checked;
   $(k).readOnly=off;$(k).parentElement.classList.toggle('fu-muted',off);
  }
 }
 $('switches').oninput=sync;
 function fill(f){
  host.hidden=host.disabled=!f;
  document.getElementById('gs-panel').classList.toggle('fu-active',!!f);
  document.getElementById('tech-legend').textContent=f?'Clock pair, orbit prior and AFS receiver':'Technology feasibility · AFS alone';
  document.getElementById('rq-legend').textContent=f?'Observation and power target':'AFS-only experiment design';
  document.getElementById('pc-legend').textContent=f?'Reference diagnostics and noise model':'Prospective clock and tracking experiment';
  if(!f)return;
  for(const k of Object.keys(F.flags))$(k).checked=f[k];
  for(const k of Object.keys(F.fields))$(k).value=f[k];
  sync();
 }
 const read=()=>host.disabled?{}:{fusion:Object.fromEntries(Object.keys(F.defaults).map(k=>[k,F.flags[k]?$(k).checked:+$(k).value]))};
 for(const k of ['default','slow','orbit'])$(k).onclick=()=>{
  fill({...F.defaults,time_fs:k==='slow'?100:10,exchange:k!=='orbit'});
  host.dispatchEvent(new Event('input',{bubbles:true}));
 };
 const z=x=>x?num(x,6)+'σ':'Unresolved';
 const duration=v=>v==null?'Not reached':v+' min';
 function render(el,b,m,power,button,choose){
  if(!b){add(el,'p','No independent gravity estimate in this window. Check clock contrast, geometry and duration.');return;}
  const a=b.arc;
  const box=add(el,'section');box.id='fu-report';
  const cards=add(box,'div');cards.className='cp-cards';
  for(const [name,value] of [['Joint fit',z(a.fused_z)],['Without AFS',z(a.no_afs_z)],['Without clock transfer',z(a.tracking_z)],['AFS alone',z(a.afs_z)]])
   add(add(cards,'div',name),'strong',value);
  const note=add(box,'p',a.fused_z<5?'The joint fit falls short of expected 5σ.':a.no_afs_z>=5?'The joint fit reaches expected 5σ. The same stretch also passes without AFS.':'The joint fit reaches expected 5σ. Removing AFS takes this stretch below threshold.');
  note.id='fu-verdict';
  add(box,'p','First expected 5σ crossing · '+duration(a.first_5min)+'   /   '+power+'% power · '+duration(a.first_target_min)+'   /   Required mean for that power · '+z(m.target));
  const best=m.fastest5;
  if(best){
   add(box,'p','Fastest tested start · '+best.day+' at '+time(best.start)+' UTC, reaching expected 5σ after '+duration(best.first_5min)+'.');
   button('fast','Open fastest window',()=>choose(best));
  }
  add(box,'h4','Sensitivity during the selected stretch');
  const key=add(box,'div');key.className='fu-key';
  for(const t of ['Joint fit','Without AFS','AFS alone','5σ and power target'])add(key,'span',t);
  const canvas=add(box,'canvas');canvas.setAttribute('aria-label','Expected significance by minute. Use the slider for values.');
  const slider=add(box,'input');Object.assign(slider,{id:'fu-cursor',type:'range',min:9,max:a.minutes,value:a.first_target_min??a.minutes,step:1});
  slider.setAttribute('aria-label','Elapsed observation minutes');
  const reading=add(box,'p');reading.id='fu-reading';
  const max=Math.max(m.target,a.fused_z,a.afs_z,a.no_afs_z)*1.12;
  const draw=()=>{
   const w=canvas.clientWidth,h=canvas.clientHeight;
   if(!w)return;
   const ctx=canvas.getContext('2d'),ratio=window.devicePixelRatio||1;
   canvas.width=w*ratio;canvas.height=h*ratio;ctx.scale(ratio,ratio);
   const x=i=>46+(w-60)*i/a.minutes,y=n=>h-28-(h-42)*n/max;
   ctx.font='11px system-ui';
   for(let i=0;i<=4;i++){
    ctx.fillStyle='#29455d';ctx.fillRect(46,y(i*max/4),w-60,1);
    ctx.fillStyle='#bed8ed';ctx.textAlign='right';ctx.fillText(num(i*max/4,2)+'σ',40,y(i*max/4)+4);
    ctx.textAlign=i===4?'right':'left';ctx.fillText(Math.round(i*a.minutes/4)+' min',x(i*a.minutes/4),h-7);
   }
   for(const n of [5,m.target]){ctx.setLineDash([6,4]);ctx.strokeStyle='#ffc476';ctx.beginPath();ctx.moveTo(46,y(n));ctx.lineTo(w-14,y(n));ctx.stroke();}
   for(const [k,color,dash] of [['afs_z','#8bbdff',[]],['z','#6de6c7',[]],['no_afs_z','#edaffd',[4,6]]]){
    ctx.strokeStyle=color;ctx.lineWidth=2;ctx.setLineDash(dash);ctx.beginPath();
    b.curve.slice(9).forEach((r,i)=>{if(i)ctx.lineTo(x(r.elapsed_min),y(r[k]));else ctx.moveTo(x(r.elapsed_min),y(r[k]));});ctx.stroke();
   }
   const r=b.curve[+slider.value];
   ctx.fillStyle='white';ctx.fillRect(x(r.elapsed_min),10,1,h-38);ctx.beginPath();ctx.arc(x(r.elapsed_min),y(r.z),4,0,Math.PI*2);ctx.fill();
   reading.textContent=time(r.utc_minute)+' UTC · '+r.elapsed_min+' min · Joint '+z(r.z)+' · Without AFS '+z(r.no_afs_z)+' · AFS alone '+z(r.afs_z);
  };
  slider.oninput=draw;
  canvas.onclick=e=>{slider.value=Math.round((e.offsetX-46)*a.minutes/(canvas.clientWidth-60));draw();};
  add(box,'h4','Which measurements matter?');
  add(box,'p',b.laser+' laser pairs · '+b.rate+' range rates · '+b.transfers+' clock exchanges. All comparisons use the same stretch and lock history. Controls remove measurements from the selected set. The two clock substitutions change only the short-term coefficient.');
  table(box,['Configuration','Expected signal / σ','Gravity scale error (1σ)','5σ','Power target'],b.rows.map(r=>[r.name,z(r.expected_z),num(r.scale_se,5),r.meets5?'Yes':'No',r.meets_target?'Yes':'No']));
  if(b.limits.length){
   add(box,'h4','Maximum error with other settings fixed');
   const format=(v,s)=>v==null?'Unreachable in scan':(s==='at least'?'≥ ':'')+num(v,5);
   table(box,['Measurement','Selected','Expected 5σ',power+'% power'],b.limits.map(r=>[F.fields[r.key][0],num(r.selected),format(r.limit_5,r.status_5),format(r.limit_target,r.status_target)]));
   add(box,'p','Each row varies one uncertainty. A ≥ sign marks the upper scan bound. Do not combine these limits.');
   button('limits','Link limits CSV',()=>csv('link-limits',b.limits));
  }
  add(box,'h4','Search-wide check');
  add(box,'p','The 5σ criterion applies to one prespecified observation. For '+m.prefixes.toLocaleString()+' tested durations in this configuration, a one-sided Bonferroni correction raises the threshold to '+z(m.family)+'. At full duration '+m.family5+' stretches reach that expected signal, or '+m.familyWithout+' without AFS. This correction excludes other user-selected configurations.');
  add(box,'h4','Paired signal and null trials');
  add(box,'p',b.hits+' of '+b.trials.length+' injected signals crossed 5σ. '+b.nulls+' paired trials without gravity crossed. These simulated trials test the fit and cannot establish the rare false-alarm probability.');
  add(box,'p',m.method+' Stretches begin at AFS lock and restart after a gap, loss of clock contrast or coherence cap. A mean signal of 5σ gives 50% power under the Gaussian model. Results assume known noise statistics and do not establish a flight detection.');
  button('controls','Sensor comparison CSV',()=>csv('joint-controls',b.rows));
  button('curve','Joint duration CSV',()=>csv('joint-duration',b.curve));
  if(b.trials.length)button('trials','Paired trials CSV',()=>csv('joint-trials',b.trials));
  return {box,draw};
 }
 return {read,fill,render};
}
