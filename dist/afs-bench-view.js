'use strict';
const HILView=(()=>{
 const B=AFSBench,M=AFSRF,$=k=>document.getElementById('hil-'+k);
 const text=(k,v)=>$(k).textContent=v;
 const add=(box,tag,label)=>{const e=document.createElement(tag);if(label!=null)e.textContent=label;box.append(e);return e;};
 const fmt=(x,n=5)=>Number.isFinite(x)?String(+x.toPrecision(n)):'—';
 const fields=Object.keys(B.defaults),modes=['recording','radio','test'];
 let model={...M.defaults},mode='recording',report=null,trace=null,ref=null,refBlob=null,raw=null,files=null;
 let worker=null,seq=0,ctrl=null,busy=false,loading=0;
 const note=(t,bad=false)=>{text('note',t);$('note').classList.toggle('warn',bad);};
 const status=(t,bad=false)=>{text('status',t);$('status').classList.toggle('warn',bad);};
 function toggle(){
  for(const k of ['save','share','report','table','log','remove'])$(k).disabled=busy||!report;
  $('series').disabled=!trace?.length||busy;$('cancel').hidden=!busy;$('progress').hidden=!busy;
  for(const k of ['run','quick','files','load','model','data','meta','recording','radio','test'])$(k).disabled=busy;
  $('view').disabled=busy||!report;
  $('retain').hidden=!raw||busy;
  $('results').hidden=!report;$('intro').hidden=!!report;
  $('data').disabled=$('meta').disabled=!refBlob||busy;
  $('ref').textContent='Model · '+model.eirp+' dBW EIRP · '+model.orbit+' km orbit · Seed '+model.seed;
 }
 function stop(){
  seq++;ctrl?.abort();ctrl=null;worker?.terminate();worker=null;busy=false;toggle();
 }
 function clear(){
  stop();report=raw=trace=null;$('metrics').replaceChildren();$('view').value='psd';
  text('heading','Reference spectrum');text('input-key','');text('caption','');
  toggle();note('');status('Ready to compare. Samples stay on this computer.');draw();
 }
 function populate(s){
  for(const k of fields)if(k==='swap')$(k).checked=s[k];else $(k).value=s[k];
 }
 function select(k){
  mode=k;
  modes.forEach(id=>$(id).setAttribute('aria-pressed',id===k));
  $('upload').hidden=$('manual').hidden=k!=='recording';$('live').hidden=k!=='radio';$('loop').hidden=$('aid').hidden=k==='test';
  $('duration').max=k==='recording'?24000:100;if(k!=='recording'&&+$('duration').value>100)$('duration').value=40;
  for(const el of $('form').querySelectorAll('input,select'))el.disabled=!!el.closest('[hidden]:not(#hil-lab)');
  text('run',({recording:'Analyze capture',radio:'Capture & compare',test:'Run software test'})[k]);
 }
 modes.forEach(k=>$(k).onclick=()=>{clear();select(k);});
 function form(){
  const s={...B.defaults};
  for(const k of fields)if(!$(k).disabled)s[k]=k==='format'?$(k).value:k==='swap'?$(k).checked:+$(k).value;
  return s;
 }
 $('form').oninput=()=>{if(report||busy)clear();};
 $('files').onchange=async e=>{
  const list=Array.from(e.target.files);clear();files=null;text('fileinfo','');
  const token=++loading;
  try{
   if(!list.length)return;
   const meta=list.find(f=>/\.sigmf-meta$/i.test(f.name)),data=list.filter(f=>f!==meta);
   if(data.length!==1)throw Error('Select one data file, optionally with its SigMF metadata.');
   let blob=data[0],desc={},label='Recorded I/Q',fixed=false;
   if(meta){
    if(meta.size>2e6||meta.name.replace(/-meta$/i,'-data')!==blob.name)throw Error('Select a matching .sigmf-meta and .sigmf-data pair.');
    const doc=JSON.parse(await meta.text());desc=B.metadata(doc);label='SigMF recording';
    if(/simulated|synthetic|demo/i.test(doc.global['core:description']||''))label='SigMF · synthetic';
    fixed=true;
   }else if(/\.wav$/i.test(blob.name)){
    const parsed=await B.waveHeader(blob);desc={rate:parsed.rate,format:parsed.format};blob=parsed.data;label='WAV recording';fixed=true;
   }else if(/\.csv$/i.test(blob.name)){
    if(blob.size>32e6)throw Error('Use binary I/Q for recordings larger than 32 MB.');
    blob=new Blob([B.csvIQ(await blob.text())]);desc.format='cf32_le';label='I/Q CSV';fixed=true;
   }else{
    const ext=blob.name.split('.').pop().toLowerCase();
    const f=({cf32:'cf32_le',fc32:'cf32_le',cs16:'ci16_le',sc16:'ci16_le',cs8:'ci8',u8:'cu8'})[ext]||ext;
    if(Object.hasOwn(B.formats,f))desc.format=f;
   }
   if(token!==loading)return;
   files={blob,label};populate({...form(),...desc,offset:0,swap:false});
   text('fileinfo',label+' · '+(blob.size/1e6).toFixed(3)+' MB · '+(fixed?'Settings loaded. Verify tuning.':'Check rate, format and tuning.'));
  }catch(err){if(token===loading)status(err.message,true);}
 };
 $('unpair').onclick=()=>{$('key').value='';stop();status('Key cleared. Stop the helper with Ctrl+C to end the session.');};
 $('guide').onclick=()=>{$('setup').open=true;$('setup').scrollIntoView();};
 async function live(s){
  const key=$('key').value.trim();
  if(!key)throw Error('Paste the pairing key from your local bridge first.');
  ctrl=new AbortController();
  const session=ctrl,timer=setTimeout(()=>session.abort(),30000);
  try{
   const res=await fetch('http://127.0.0.1:48673/capture',{method:'POST',targetAddressSpace:'loopback',
    credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',cache:'no-store',signal:ctrl.signal,
    headers:{Authorization:'Bearer '+key,'Content-Type':'text/plain'},body:String(s.duration)});
   if(!res.ok)throw Error(res.status===403?'Pairing rejected. Verify the session key and site origin.':res.status===409?'The radio is busy.':'Radio capture failed. Check the bridge console.');
   const info=JSON.parse(res.headers.get('X-AFS-Info'));
   if(!info||!['radio','demo'].includes(info.source)||!Number.isInteger(info.samples)||info.samples>8000000||info.samples<1024||
      info.samples!==Math.round(s.duration*info.rate/1000)||+res.headers.get('Content-Length')!==info.samples*8)throw Error('Invalid bridge response.');
   Object.assign(s,{center:info.center,rate:info.rate,format:'cf32_le',swap:false,offset:0});B.validate(s);
   const blob=await res.blob();
   if(blob.size!==info.samples*8)throw Error('Incomplete capture. Retry.');
   return {blob,source:info.source==='demo'?'Bridge · synthetic tone':'Live SoapySDR RX',stamp:typeof info.timeNs==='string'&&/^-?\d{1,24}$/.test(info.timeNs)?info.timeNs:null};
  }catch(e){
   if(e instanceof TypeError||e.name==='AbortError')throw Error('Bridge unavailable. Check loopback permission and the local helper, or import a SigMF pair.');
   throw e;
  }finally{clearTimeout(timer);}
 }
 function execute(data,id){
  return new Promise((resolve,reject)=>{
   const update=async(n,total)=>{
    if(id!==seq)throw Error('Canceled');
    $('progress').max=Math.max(total,1);$('progress').value=n;
    status('Processing '+n.toLocaleString()+' of '+total.toLocaleString()+' complete epochs…');
    if(!worker)await new Promise(r=>setTimeout(r,0));
   };
   function local(){worker?.terminate();worker=null;B.compare(data,update).then(resolve,reject);}
   if(location.protocol==='file:')return local();
   try{
    worker=new Worker('afs-bench-worker.js');
    worker.onerror=e=>{e.preventDefault();if(id===seq)local();};
    worker.onmessage=({data:v})=>{if(id!==seq)return;if(v.result)resolve(v.result);else if(v.error)reject(Error(v.error));else update(v.n,v.total);};
    worker.postMessage(data);
   }catch{local();}
  });
 }
 async function run(){
  stop();const id=seq;busy=true;toggle();note('');$('progress').removeAttribute('value');
  try{
   const s=form();
   if(mode==='recording'&&!files)throw Error('Select a recorded I/Q file first.');
   status(mode==='radio'?'Requesting a receive-only burst…':'Preparing reference waveform…');
   const {blob,source,stamp}=mode==='radio'?await live(s):mode==='test'?{blob:null,source:'Software loopback'}:{blob:files.blob,source:files.label};
   if(seq!==id)return;
   B.validate(s);
   const r=await execute({blob,settings:s,source,model,synthetic:mode==='test'},id);
   if(seq!==id)return;
   B.checkReport(r.report);report=r.report;trace=r.trace;ref=report.reference;refBlob=r.ref;
   if(stamp)report.hardware_ns=stamp;
   raw=mode==='radio'?blob:r.blob;
   stop();render();
   if(innerWidth<=840)$('status').scrollIntoView();
  }catch(e){if(seq===id){stop();status(e.message+(report?' Previous results remain displayed.':''),true);}}
 }
 $('form').onsubmit=e=>{e.preventDefault();run();};
 $('quick').onclick=()=>{select('test');populate(B.defaults);run();};
 $('cancel').onclick=()=>{stop();status('Capture canceled.');};
 const labels=[['Input duration · ms','duration_ms'],['Sample rate · MS/s','rate',1e-6],['Relative power · dB','power_dB'],['Near full scale · %','clip_pct'],['DC magnitude','dc'],['Spectrum peak · Hz','peak_Hz'],['Acquisition ratio','peak_ratio'],['Good epochs · %','lock_pct'],['C/N₀ proxy · dB-Hz','cn0_dBHz'],['Carrier offset · Hz','frequency_Hz'],['Code phase · ns','delay_ns'],['Phase RMS · °','phase_deg']];
 function rows(){
  return labels.map(([label,k,m=1])=>{
   const a=report.input[k],b=report.reference[k],both=Number.isFinite(a)&&Number.isFinite(b);
   const diff=both?(k==='delay_ns'?a-b-2e6*Math.round((a-b)/2e6):a-b)*m:null;
   return [label,Number.isFinite(a)?a*m:null,Number.isFinite(b)?b*m:null,diff];
  });
 }
 function table(box,headers,rows){
  const div=add(box,'div');div.className='hb-table';const t=add(div,'table'),tr=add(t,'tr');
  headers.forEach(h=>add(tr,'th',h));
  for(const row of rows){const line=add(t,'tr');row.forEach(x=>add(line,'td',typeof x==='number'?fmt(x,6):x??'—'));}
 }
 function solution(){
  const box=$('solutions'),z=report.solution,v=report.pvt;box.replaceChildren();add(box,'h3','Receiver position & timing');
  $('remove').hidden=!v;
  if(!v)add(box,'p','Import a receiver log to compare measured errors with the simulated preview fix.');
  else add(box,'p',v.fixes+' receiver fixes · Mean signed time error '+fmt(v.bias_ns)+' ns');
  table(box,['Error','Receiver RMS','Model magnitude','Difference'],[['3D · m',v?.position_m,z?.position_m],['Clock · ns',v?.time_ns,z?Math.abs(z.time_error_ns):null]].map(([k,a,b])=>[k,a,b,Number.isFinite(a)&&Number.isFinite(b)?a-b:null]));
 }
 function render(){
  const x=report.input;
  status(report.source+' · PRN '+x.prn+' · '+x.reason+' · '+x.epochs+' epochs'+(report.hardware_ns?' · Hardware timestamp '+report.hardware_ns+' ns':''),!x.locked);
  text('heading','Input vs simulation');text('input-key','━ '+report.source);
  $('metrics').replaceChildren();
  for(const [title,value] of [['Good epochs',x.lock_pct==null?'—':fmt(x.lock_pct)+'%'],['Carrier offset',x.locked?fmt(x.frequency_Hz)+' Hz':'—'],['Code phase',x.locked?fmt(x.delay_ns)+' ns':'—']])add(add($('metrics'),'div',title),'strong',value);
  const box=$('comparison');box.replaceChildren();add(box,'h3','Receiver comparison');
  table(box,['Measurement','Input','Simulation','Input − sim'],rows());
  if(x.rate<15944000||Math.abs(x.center-2492028000)+7972000>x.rate/2)add(box,'p','The sampled band cuts into the nominal AFS bandwidth. Tracking estimates may be biased.').className='warn';
  const msg=$('message'),f=x.frame;msg.replaceChildren();add(msg,'h3','Navigation frame');
  if(!f?.locked)add(msg,'p',!x.epochs?'Under 2 ms. Only sample statistics and spectrum are available.':!x.locked?'No reliable pilot track. Check PRN, tuning, gain and oscillator offset.':x.epochs<6000?'Load at least 12 seconds of aligned I/Q for a complete message. Use 24 seconds for an unknown frame boundary.':'No complete synchronized frame found.');
  else{
   add(msg,'p','Sync '+(68-f.syncErrors)+'/68 · FID '+f.fid+' · TOI '+f.toi+' · Starts at symbol '+f.start);
   if(f.blocks.length)table(msg,['Block','Iterations','Parity faults','CRC'],f.blocks.map((b,i)=>['SB'+(i+2),b.iterations,b.failed,b.crc?'Pass':'Fail']));
   if(f.message)add(msg,'p','GRP1 node '+f.message.id+' · Week '+f.message.week+' · Interval '+f.message.interval+' · '+(f.message.healthy?'Healthy':'Unhealthy'));
  }
  toggle();solution();draw();
 }
 function draw(){
  const canvas=$('graph'),w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!ref)return;
  canvas.width=w*2;canvas.height=h*2;const ctx=canvas.getContext('2d');ctx.scale(2,2);
  const key=$('view').value,spec=key==='psd';
  const sets=[ref,report?.input].filter(Boolean).map(r=>spec?r.psd.map(p=>[p[0]/1e6,p[1]]):r.trace.map(p=>[p.time_s,p[key]]));
  const all=sets.flat().filter(p=>p.every(Number.isFinite)),xs=all.map(p=>p[0]),ys=all.map(p=>p[1]);
  text('caption',spec?'Offset from 2492.028 MHz in MHz. The spectrum uses the first 50 complete 1,024-sample windows or fewer. Levels use the file’s amplitude scale.':'Elapsed seconds from first processed epoch. The report retains a reduced trace. Gaps indicate unusable measurements.');
  if(!ys.length){text('caption','No valid tracking samples. Switch to spectrum.');return;}
  const xmin=Math.min(...xs),xmax=Math.max(xmin+.001,...xs),low=Math.min(...ys),high=Math.max(...ys),pad=Math.max(.01,(high-low)*.1);
  const x=t=>68+(w-94)*(t-xmin)/(xmax-xmin),y=v=>h-30-(h-52)*(v-low+pad)/(high-low+pad*2);
  ctx.font='12px system-ui';ctx.fillStyle='#b4c8df';ctx.strokeStyle='#24344e';
  for(let j=0;j<=4;j++){
   const t=xmin+j*(xmax-xmin)/4,v=low+j*(high-low)/4;
   ctx.beginPath();ctx.moveTo(68,y(v));ctx.lineTo(w-26,y(v));ctx.stroke();
   ctx.textAlign='right';ctx.fillText(fmt(v,4),62,y(v)+4);ctx.textAlign='center';ctx.fillText(fmt(t,4),x(t),h-10);
  }
  sets.forEach((values,j)=>{
   ctx.strokeStyle=j?'#ffc16e':'#80e6da';ctx.lineWidth=1.6;ctx.beginPath();let active=false;
   for(const [t,v] of values){
    if(!Number.isFinite(v)){active=false;continue;}
    ctx[active?'lineTo':'moveTo'](x(t),y(v));if(!spec)ctx.fillRect(x(t)-1,y(v)-1,2,2);active=true;
   }
   ctx.stroke();
  });
 }
 $('view').onchange=draw;new ResizeObserver(draw).observe($('graph'));
 async function prime(){
  const token=seq;
  try{
   const blob=await B.reference(model,1,20),r=await B.analyze(blob,B.defaults);
   if(token!==seq||report)return;
   refBlob=blob;ref=r;toggle();draw();
  }catch(e){status(e.message,true);}
 }
 function snapshot(){if(!report||busy)throw Error('Analyze the capture before saving.');return structuredClone(report);}
 function record(){
  const p=snapshot(),x=p.input;
  return ['AFS SDR',p.source,'PRN '+x.prn,x.reason,fmt(x.duration_ms)+' ms',x.locked?fmt(x.frequency_Hz)+' Hz':'No frequency estimate',p.pvt?p.pvt.fixes+' receiver fixes':''].filter(Boolean).join(' · ');
 }
 function restore(r){
  B.checkReport(r);clear();model=structuredClone(r.model);report=structuredClone(r);ref=report.reference;refBlob=null;
  files=null;$('files').value='';text('fileinfo','');select('recording');populate(r.settings);render();
  note('Saved measurements restored. Select the source file again to reprocess raw samples.');
  const token=seq;
  B.reference(model,r.settings.prn,Math.max(1,Math.min(50,Math.floor(r.settings.duration/2)))).then(b=>{if(token===seq){refBlob=b;toggle();}});
 }
 function save(name,value,type='text/csv'){
  const link=document.createElement('a'),url=URL.createObjectURL(value instanceof Blob?value:new Blob([value],{type}));
  link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),60000);
 }
 function binary(rx,meta){
  const source=rx?raw:refBlob,name=rx?'afs-capture':'afs-reference',r=rx?report.input:ref;
  const doc={global:{'core:datatype':'cf32_le','core:sample_rate':r.rate,'core:version':'1.2.0','core:description':rx&&report.source==='Live SoapySDR RX'?'Recorded SoapySDR RX':'Synthetic AFS bench data'},captures:[{'core:sample_start':0,'core:frequency':r.center}],annotations:[]};
  save(name+(meta?'.sigmf-meta':'.sigmf-data'),meta?JSON.stringify(doc,null,2):source,meta?'application/json':'application/octet-stream');
 }
 for(const [k,rx,meta] of [['data',false,false],['meta',false,true],['rxdata',true,false],['rxmeta',true,true]])$(k).onclick=()=>binary(rx,meta);
 $('report').onclick=()=>save('afs-comparison.json',JSON.stringify(snapshot(),null,2),'application/json');
 $('table').onclick=()=>{
  const items=[['measurement','input','model','difference'],...rows()];
  if(report.pvt)for(const [key,a,b] of [['position_RMS_m',report.pvt.position_m,report.solution?.position_m],['time_RMS_ns',report.pvt.time_ns,report.solution?Math.abs(report.solution.time_error_ns):null]])items.push([key,a,b,b==null?null:a-b]);
  save('afs-metrics.csv',items.map(row=>row.join(',')).join('\r\n'));
 };
 $('series').onclick=()=>save('afs-tracking.csv',[Object.keys(trace[0]),...trace.map(t=>Object.values(t))].map(v=>v.join(',')).join('\r\n'));
 $('template').onclick=()=>save('receiver-template.csv','elapsed_s,east_m,north_m,up_m,time_error_ns\r\n');
 $('log').onclick=()=>$('pvt').click();$('load').onclick=()=>$('json').click();
 for(const k of ['pvt','json'])$(k).onchange=async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  const token=seq;
  try{
   if(f.size>(k==='pvt'?10000000:1000000))throw Error('File too large.');
   const data=await f.text();if(token!==seq)return;
   if(k==='pvt'){report.pvt=B.pvt(data);solution();note('Receiver errors included in this report.');}
   else restore(JSON.parse(data));
  }catch(e){note(e.message,true);}
 };
 $('remove').onclick=()=>{report.pvt=null;solution();note('Receiver log removed.');};
 $('save').onclick=()=>document.getElementById('rn-open').click();
 $('share').onclick=()=>{
  if(!Accounts.data||!Accounts.share)return status('Sign in to share by research ID, or export comparison JSON.',true);
  Accounts.share({mode:'hil-mode',title:'AFS SDR · '+report.source,run:snapshot(),result:record(),date:new Date().toISOString(),notes:'',source:'',question:''});
 };
 $('link').onclick=()=>{
  try{
   AFSView.record();model=AFSView.snapshot();clear();ref=refBlob=null;populate(B.defaults);select('recording');$('mode').click();$('lab').scrollIntoView();
  }catch(e){document.getElementById('rf-status').textContent=e.message;}
 };
 $('model').onclick=()=>{AFSView.restore({...model,full:false});document.getElementById('rf-mode').click();document.getElementById('rf-lab').scrollIntoView();};
 function start(){if(!ref&&!busy)prime();else draw();}
 $('mode').addEventListener('click',start);
 populate(B.defaults);select(mode);clear();
 if(location.hash==='#afs-hil'){start();$('lab').scrollIntoView();}
 function forCable(m,p){
  stop();model=structuredClone(m);clear();select('recording');ref=refBlob=null;
  files=null;$('files').value='';text('fileinfo','');
  populate({...B.defaults,prn:p.source||1,rate:p.rate,duration:Math.round((p.seconds+.06)*1000),span:p.moving?20000:2000});
  $('mode').click();$('lab').scrollIntoView();
  note('Choose the rendered pair or bench recording. The simulated trace here is a short post-ADC reference. Use the cable truth CSV for injected delays.');
 }
 return {snapshot,restore,record,forCable,model:()=>structuredClone(model)};
})();
