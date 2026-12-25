'use strict';
function CorrectionView(){
 const C=AFSCorrections,$=k=>document.getElementById('cc-'+k);
 const fmt=(x,n=4)=>Number.isFinite(x)?String(+x.toPrecision(n)):'—';
 const add=(el,tag,s='')=>{const n=document.createElement(tag);n.textContent=s;el.append(n);return n;};
 let job=null,data=null;
 const fields=[];
 function input(group,k,label,values,min,max){
  const l=add($(group),'label',label),el=add(l,values?'select':'input');
  el.id='cc-'+k;fields.push(k);
  if(values)for(const [v,name] of values)add(el,'option',name).value=v;
  else Object.assign(el,{type:'number',required:true,min,max,step:'any'});
 }
 const options=(list,u='')=>list.map(v=>[v,v+u]);
 input('orbit','day','UTC start',Array.from({length:7},(_,j)=>[j+1,(j+1)+' Apr 2012 · 00:00']));
 input('orbit','hours','Duration',options([6,12,24],' h'));
 input('orbit','step','Integration step',options([5,10],' s'));
 input('orbit','lat','Latitude · °',null,-90,90);
 input('orbit','lon','East longitude · °',null,-180,180);
 input('orbit','mask','Elevation mask · °',null,0,90);
 input('orbit','count','Simulated relays',options([12,24,36]));
 input('budget','field','Clock model',[['grgm1200a','GRGM1200A · 180'],['grgm900c','GRGM900C · 90'],['sphere','Spherical Moon']]);
 input('budget','order','Trace method',C.methods.map((m,i)=>[i,m]));
 input('budget','interval','Update interval',options(C.intervals,' s'));
 input('budget','phase_ps','Phase · ps',null,0,1e6);
 input('budget','rate_e15','Fractional rate · 10⁻¹⁵',null,0,1e6);
 input('budget','orbit_mm','Orbit along link · mm',null,0,1e6);
 function table(k,head,rows,active=-1){
  $(k).replaceChildren();
  const tbl=add($(k),'table'),headers=add(add(tbl,'thead'),'tr'),body=add(tbl,'tbody');
  for(const label of head)add(headers,'th',label).scope='col';
  rows.forEach((row,i)=>{
   const tr=add(body,'tr');if(i===active)tr.className='cc-active';
   for(const x of row)add(tr,'td',typeof x==='string'?x:fmt(x,5));
  });
 }
 function plot(){
  if(!data)return;
  const index=+$('cursor').value,trace=data.traces[$('craft').selectedIndex],r=trace[index],fix=data.timeline[index];
  const metric=$('metric').selectedIndex;
  const series=metric===0?[trace.map(a=>a.residual_ps)]:metric===1?[trace.map(a=>a.gravity_ps/1000),trace.map(a=>a.motion_ps/1000)]:
   ['position_m','position_bound_m'].map(k=>data.timeline.map(a=>a[k]===null?null:a[k]*1000));
  $('legend').textContent=['Mint · residual after correction','Mint · gravity    /    Gold · motion','Mint · 3D error    /    Gold · with uncertainty'][metric];
  const c=$('chart'),w=Math.max(210,c.clientWidth),h=236;
  c.width=w*2;c.height=h*2;
  const ctx=c.getContext('2d');ctx.scale(2,2);
  const a=series.flat().filter(Number.isFinite),lo=Math.min(0,...a),hi=Math.max(0,...a)||(!lo?1:0);
  const X=i=>66+i*(w-80)/(trace.length-1),Y=v=>14+(hi-v)/(hi-lo)*(h-44);
  ctx.font='11px system-ui';ctx.fillStyle='#afc7dc';
  for(let j=0;j<=4;j++){
   const v=lo+(hi-lo)*j/4;
   ctx.fillText(fmt(v,3),4,Y(v)+4);ctx.fillStyle='#1f3a50';ctx.fillRect(66,Y(v),w-80,1);ctx.fillStyle='#afc7dc';
   if(j%2===0)ctx.fillText(data.config.hours*j/4+'h',X((trace.length-1)*j/4)-10,h-9);
  }
  series.forEach((line,j)=>{
   ctx.strokeStyle=j?'#ffc677':'#83efd9';ctx.lineWidth=1.25;ctx.beginPath();
   let gap=true;
   line.forEach((v,i)=>{if(v===null){gap=true;return;}if(gap)ctx.moveTo(X(i),Y(v));else ctx.lineTo(X(i),Y(v));gap=false;});
   ctx.stroke();
  });
  ctx.fillStyle='#ffffff';ctx.fillRect(X(index),10,1,h-36);
  $('read').textContent=r.utc.slice(0,19).replace('T',' ')+' UTC · '+r.spacecraft+(r.visible?' in view':' below mask')+
   ' · age '+fix.age_s+' s · gravity '+fmt(r.gravity_ps/1000,7)+' ns · motion '+fmt(r.motion_ps/1000,7)+' ns · additive clock correction '+
   fmt(r.correction_ps/1000,8)+' ns · residual '+fmt(r.residual_ps)+' ps · path delay '+fmt(r.shapiro_ps)+' ps · '+
   fix.links+' links · '+(fix.position_m===null?'no fix':'3D error '+fmt(fix.position_m*1000)+' mm · receiver bias '+fmt(fix.receiver_ps)+' ps');
 }
 function render(d){
  data=d;$('results').hidden=false;
  const p=d.config,index=d.sweep.findIndex(s=>s.order===p.order&&s.interval_s===p.interval),s=d.sweep[index];
  $('outcome').replaceChildren();
  const coverage=d.fixes+' of '+d.epochs+' epochs yielded a fix. '+d.hybrid+' included an archived trajectory.';
  add($('outcome'),'strong',s.method+' every '+p.interval+' s · '+(!d.hybrid?'Insufficient archived visibility':s.cm_pass?'Meets both sampled targets':s.m_pass?'Meets the meter target only':'Exceeds both targets'));
  add($('outcome'),'p','Peak clock range error on archived trajectories changed from '+fmt(d.raw.archive_peak_m)+' m uncorrected to '+
   fmt(s.archive_peak_m)+' m. '+(d.fixes?'Simulated 3D error at the 95th percentile changed from '+fmt(d.raw.fix_p95_m)+' m to '+fmt(s.fix_p95_m)+' m. The peak with uncertainty was '+fmt(s.fix_bound_m)+' m. ':'')+coverage);
  table('guide',['Prediction','Target','Seconds','mHz','Peak bound · m','Max phase · ps','Max orbit · mm','Max rate · 10⁻¹⁵'],
   d.guidance.map(g=>[g.method,g.target_m===1?'1 m':'1 cm',g.interval_s,g.update_Hz===null?null:g.update_Hz*1000,g.peak_bound_m,g.max_phase_ps,g.max_los_mm,g.max_rate_e15]));
  table('all',['Prediction','Seconds','Archive peak','Archive bound','3D P95','With archive P95','3D peak','3D bound','1 m','1 cm'],
   d.sweep.map(v=>[v.method,v.interval_s,v.archive_peak_m,v.archive_bound_m,v.fix_p95_m,v.hybrid_p95_m,v.fix_peak_m,v.fix_bound_m,
    ...[v.m_pass,v.cm_pass].map(pass=>!d.hybrid?'—':pass?'Pass':'Fail')]),index);
  $('sources').replaceChildren();
  for(const url of [...d.ephemeris.files,d.ephemeris.orientation,...Object.keys(d.gravity)])add(add($('sources'),'div'),'a',url.split('/').at(-1)).href=url;
  $('craft').replaceChildren();
  for(const a of d.traces)add($('craft'),'option',a[0].spacecraft);
  $('view').textContent=s.method+' · '+s.interval_s+' s';
  $('cursor').max=d.epochs-1;$('cursor').value=p.interval/p.step;$('worst').disabled=!d.fixes;
  $('status').textContent='Completed '+d.epochs+' epochs · '+d.sweep.length+' update tests · '+d.ephemeris.mode;
  plot();
 }
 for(const k of ['cursor','metric','craft'])$(k).oninput=plot;
 function jump(arr){
  $('cursor').value=arr.reduce((best,x,i)=>x>arr[best]?i:best,0);plot();
 }
 $('peak').onclick=()=>jump(data.traces[$('craft').selectedIndex].map(r=>Math.abs(r.residual_ps)));
 $('worst').onclick=()=>jump(data.timeline.map(r=>r.position_m??-1));
 new ResizeObserver(()=>{if(data&&!$('panel').hidden)plot();}).observe($('chart'));
 function clear(){
  job?.terminate();job=null;data=null;$('results').hidden=true;$('cancel').hidden=true;$('run').disabled=false;$('notice').textContent='';
 }
 function open(p){
  clear();$('panel').hidden=false;
  try{
   C.validate(p);
   for(const k of fields)$(k).value=p[k];
   $('status').textContent='Loading the archived spacecraft ephemerides…';
   const w=job=new Worker('correction-worker.js?v=81');
   $('cancel').hidden=false;$('run').disabled=true;
   w.onerror=e=>{if(w===job){clear();$('status').textContent=e.message||'Could not load the correction study.';}};
   w.onmessage=({data:a})=>{
    if(w!==job)return;
    if(a.progress!=null){$('status').textContent='Integrating clock rates and testing updates · '+a.progress+'%';return;}
    clear();if(a.error)$('status').textContent=a.error;else render(a.result);
   };
   w.postMessage(p);
  }catch(e){clear();$('status').textContent=e.message;}
 }
 $('form').oninput=()=>{clear();$('status').textContent='Inputs changed. Calculate to refresh results.';};
 $('step').onchange=()=>{if($('step').value==='5'&&$('hours').value==='24')$('hours').value='12';};
 $('hours').onchange=()=>{if($('hours').value==='24')$('step').value='10';};
 $('form').onsubmit=e=>{
  e.preventDefault();const p={revision:1};for(const k of fields)p[k]=k==='field'?$(k).value:+$(k).value;open(p);
 };
 $('cancel').onclick=()=>{clear();$('status').textContent='Calculation stopped.';};
 $('reset').onclick=()=>open(C.defaults);
 function download(name,rows){
  const keys=Object.keys(rows[0]);
  EHTView.download('afs-'+name+'.csv',[keys.join(','),...rows.map(r=>keys.map(k=>r[k]).join(','))].join('\r\n'),'text/csv');
 }
 $('json').onclick=()=>EHTView.download('afs-corrections.json',JSON.stringify(data),'application/json');
 $('epochs').onclick=()=>download('fixes',data.timeline);
 $('sweep').onclick=()=>download('sweep',data.sweep);
 $('traces').onclick=()=>download('clocks',data.traces.flat());
 $('save').onclick=()=>document.getElementById('tx-save').click();
 $('share').onclick=()=>{
  if(!Accounts.data||!Accounts.share){$('notice').textContent='Sign in to share by research ID or export the results as JSON.';return;}
  document.getElementById('tx-share').click();
 };
 return {open,hide(){clear();$('panel').hidden=true;},shown:()=>!$('panel').hidden,
  snapshot:()=>data?{corrections:data.config}:{},summary:()=>data?'AFS clock corrections · '+data.config.day+' Apr 2012 · '+C.methods[data.config.order]+' · '+data.config.interval+' s':''};
}
