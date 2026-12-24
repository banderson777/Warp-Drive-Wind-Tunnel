'use strict';
function SyncView(context){
 const guide=ValidationView(context);
 const $=k=>document.getElementById('tx-'+k),text=(k,v)=>$(k).textContent=v;
 const label=r=>r.mode==='demo'?'Synthetic':'Hardware';
 const fmt=x=>Number.isFinite(x)?x.toFixed(2):'—';
 const source='http://127.0.0.1:48674/timing';
 let report=null,connection=null,timer=null;
 function note(message='',warning=false){text('note',message);$('note').classList.toggle('warn',warning);}
 function draw(){
  const canvas=$('trace'),w=canvas.clientWidth,h=canvas.clientHeight,rows=report?.rows;
  if(!w||!rows?.length)return;
  canvas.width=w*2;canvas.height=h*2;
  const c=canvas.getContext('2d');c.scale(2,2);
  const residual=$('plot').value==='residual',mint='#72e6d4',amber='#ffbf70';
  const series=residual?[rows.map(([,p,m])=>m==null?null:m-p)]:[rows.map(r=>r[2]),rows.map(r=>r[1])];
  const values=series.flat().filter(Number.isFinite);
  if(residual)values.push(0);
  const hi=Math.max(...values),lo=Math.min(...values),mid=(hi+lo)/2,span=Math.max(.1,(hi-lo)*1.22);
  const x=t=>67+(w-96)*t/(rows.at(-1)[0]+.01),y=v=>h/2-8-(v-mid)*(h-55)/span;
  c.font='11px system-ui';c.fillStyle='#b5cbe2';c.strokeStyle='#22344c';
  for(let j=0;j<=4;j++){
   const v=mid+span*(j/4-.5),t=rows.at(-1)[0]*j/4;
   c.beginPath();c.moveTo(67,y(v));c.lineTo(w-20,y(v));c.stroke();
   c.textAlign='right';c.fillText(fmt(v),62,y(v)+4,59);
   c.textAlign='center';c.fillText(fmt(t)+' s',x(t),h-10,Math.max(20,(w-96)/4));
  }
  if(residual){c.strokeStyle='#adc0d5';c.setLineDash([4,4]);c.beginPath();c.moveTo(67,y(0));c.lineTo(w-20,y(0));c.stroke();}
  series.forEach((line,k)=>{
   c.setLineDash(k?[6,4]:[]);c.lineWidth=1.8;c.strokeStyle=c.fillStyle=k?amber:mint;
   c.beginPath();let gap=true;
   line.forEach((v,i)=>{
    if(v==null){gap=true;return;}
    const a=x(rows[i][0]),b=y(v);
    c[gap?'moveTo':'lineTo'](a,b);
    if(gap||rows.length<15)c.fillRect(a-1.8,b-1.8,3.6,3.6);
    gap=false;
   });c.stroke();
  });
  const legend=$('lines'),s=document.createElement('span');
  s.textContent='━ '+(residual?'Observed − predicted':report.mode==='demo'?'Simulated':'Measured');
  legend.replaceChildren(s,residual?'':'┄ Predicted');
 }
 function render(){
  const r=report;
  guide.render(r,!!connection);
  text('badge',connection?'Timing monitor · read only':r?label(r)+' timing · '+r.phase:'Offline plan · no radio access');
  text('phase',r?label(r)+' · '+r.phase+(connection?' · live':' · snapshot'):connection?'Connecting…':'Disconnected');
  $('readings').hidden=!r;
  text('clockstate',!r?'':r.mode==='demo'?'Synthetic data · no external clocks':r.phase==='stopped'?'Run stopped · clock status unverified':
   !r.reference?'Waiting for clock verification':connection?'10 MHz locked · shared PPS verified':'10 MHz and PPS verified at setup');
  if(!r)return;
  const rows=r.rows,errors=rows.filter(x=>x[2]!=null).map(x=>x[2]-x[1]);
  const mean=xs=>xs.reduce((a,x)=>a+x,0)/xs.length;
  const ns=x=>x==null?'—':fmt(x)+' ns',bias=mean(errors);
  $('stats').replaceChildren();
  for(const [title,val] of [['Fixture delay',ns(r.offset_ns)],['Probe σ',ns(r.scatter_ns)],['Bias',errors.length?ns(bias):'—'],['Residual RMS',errors.length?ns(Math.sqrt(mean(errors.map(x=>x*x)))):'—'],['Tracked',errors.length+' / '+rows.length]]){
   const box=document.createElement('div'),b=document.createElement('strong');b.textContent=val;box.append(title,b);$('stats').append(box);
  }
  const row=rows.at(-1);
  $('trace').hidden=$('plot').hidden=$('lines').hidden=!row;
  $('timingcsv').disabled=!row;
  text('epochs','PRN '+r.prn+' · '+r.probes.filter(Number.isFinite).length+'/17 calibration peaks'+(r.start_ns?' · TX at '+r.start_ns/1e9+' s on shared clock':''));
  text('latest',row?fmt(row[0])+' s · Predicted '+ns(row[1])+(row[2]==null?' · Tracking gap':' · '+(r.mode==='demo'?'Simulated ':'Measured ')+ns(row[2])+' · Residual '+ns(row[2]-row[1]))+' · Correlation '+row[3].toFixed(3):'Awaiting timing samples.');
  draw();
 }
 function detach(){
  clearTimeout(timer);connection?.abort();connection=null;
  $('key').value='';$('key').disabled=false;text('connect','Connect monitor');render();
 }
 function accept(v){
  const ctx=context();if(!ctx.result)throw Error('Fix the waveform settings first.');
  report=AFSCable.timing(ctx,v,ctx.result);
  render();
 }
 $('connect').onclick=()=>{
  if(connection){detach();note('Monitor disconnected. Check the terminal for radio status.');return;}
  const key=$('key').value.trim();
  if(!/^[a-zA-Z0-9_-]{43}$/.test(key))return note('Paste the temporary key printed by afs-sync.py.',true);
  $('key').value='';$('key').disabled=true;text('connect','Disconnect monitor');
  const request=connection=new AbortController();
  note('Connecting to the local timing monitor…');
  async function poll(){
   if(request!==connection)return;
   const timeout=setTimeout(()=>request.abort(),4000);
   try{
    const res=await fetch(source,{headers:{Authorization:'Bearer '+key},signal:request.signal,cache:'no-store',redirect:'error',credentials:'omit',referrerPolicy:'no-referrer',targetAddressSpace:'loopback'});
    if(!res.ok)throw Error('Monitor rejected the request.');
    const body=await res.text();
    if(request!==connection)return;
    if(body.length>100000)throw Error('Timing report too large.');
    accept(JSON.parse(body));
    if(['complete','stopped'].includes(report.phase)){
     detach();
     if(report.validation){
      const status=AFSValidation.evaluate(report).verdict;
      note('Validation · '+status+'. See the report above. Save the study to retain the evidence.',status==='FAIL');
     }else note(report.phase==='complete'?'Run complete. Save the study to retain this trace.':'Stopped. See the local terminal for the cause. Results are incomplete.',report.phase==='stopped');
     return;
    }
    note(report.phase==='waiting'?'Connected. Press Enter in the local terminal to continue.':report.phase==='aligning'?'Complete confirmations in the terminal and check reference lock.':'Read-only monitor · refreshing four times per second.');
    timer=setTimeout(poll,250);
   }catch(e){
    if(request!==connection)return;
    detach();note(e.message.includes('different plan')?e.message:'Monitor unavailable. Check the helper, key and loopback permissions. Verify radio status locally.',true);
   }finally{clearTimeout(timeout);}
  }
  poll();
 };
 $('import').onclick=()=>$('report').click();
 $('report').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';if(!file)return;
  try{
   if(file.size>100000)throw Error('Timing report too large.');
   const v=JSON.parse(await file.text());
   accept(v);detach();note('Imported '+label(report).toLowerCase()+' snapshot. '+(v.phase==='complete'?'Save the study to retain it.':'Results are incomplete.'),v.phase!=='complete');
  }catch(e){note(e.message,true);}
 };
 $('limits').onclick=()=>{$('hardware').open=true;$('max').focus();};
 $('jump').onclick=()=>{$('sync').scrollIntoView({block:'start'});$('setup').open=true;};
 $('plot').onchange=draw;new ResizeObserver(draw).observe($('trace'));
 $('timingcsv').onclick=()=>{
  const r=report;
  const rows=r.rows.map(([t,p,m,q])=>[r.tag,r.mode,r.phase,r.prn,r.rate,r.start_ns,r.offset_ns,r.scatter_ns,t,p,m,m==null?'':+(m-p).toFixed(6),q].join(','));
  EHTView.download('afs-'+r.tag+'-timing.csv',['plan,mode,status,prn,rate_hz,tx_epoch_ns,calibration_ns,probe_sigma_ns,elapsed_s,predicted_ns,observed_ns,residual_ns,correlation',...rows].join('\r\n'),'text/csv');
 };
 function reset(saved){
  detach();note();report=null;
  const {result,tag}=context();
  $('connect').disabled=$('import').disabled=!result;
  text('track',result?'PRN '+result.channels[0].id:'the first PRN');
  text('demo',result?'python afs-sync.py afs-'+tag+'.json --demo':'Fix signal settings first.');
  if(saved)accept(saved);else render();
 }
 return {reset,guide,get data(){return report;}};
}
