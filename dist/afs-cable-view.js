'use strict';
const CableView=(()=>{
 const X=AFSCable,M=AFSRF,$=k=>document.getElementById('tx-'+k);
 const add=(box,tag,t)=>{const n=document.createElement(tag);if(t!=null)n.textContent=t;box.append(n);return n;};
 const text=(k,v)=>$(k).textContent=v,fmt=(v,n=6)=>Number.isFinite(v)?String(+v.toPrecision(n)):'—';
 const id=()=>Array.from(crypto.getRandomValues(new Uint8Array(8)),n=>n.toString(16).padStart(2,'0')).join('');
 const colors=['#76e6d7','#ffc06e','#b5a1fa','#88b6ff','#ff8996','#c8db85','#7fd3fa','#ebb2e2'];
 const buttons=['save','share','download','csv','export','analyze','receipt','log'];
 const cases={reference:[true,true,true,false],null:[false,false,false,false],gravity:[true,false,false,false],motion:[false,true,false,false],fly:[true,true,true,true]};
 const physics=['gravity','motion','path','moving'];
 const modelFields={lat:'Lat · °N',lon:'Lon · °E',height:'Site · km',orbit:'Orbit · km',minutes:'Pass · min',frame:'Sample 0–96',degree:'Degree',age:'Clock age · s',mask:'Mask · °',count:'Links',tx:'Tx bias · ns',week:'Week',itow:'Interval',toi:'TOI',unhealthy:'Bad ID · 0 off'};
 let model={...M.defaults},opts={...X.defaults},tag=id(),result=null,receipt=null,pvt=null,kind='',last=null;
 const sync=SyncView(()=>({model,options:opts,tag,result}));
 const stability=StabilityView(()=>sync.data,()=>model);
 const corridor=CorridorView();
 const flight=FlightView();
 const mission=MissionView(()=>model,()=>stability.snapshot().stability);
 for(let i=1;i<=8;i++)$('source').add(new Option('PRN '+i+(i===1?' · lunar pass':' · relay'),i));
 for(const rate of [16,20,20.46,24,25,30.72])$('rate').add(new Option(rate+' MS/s',Math.round(rate*1e6)));
 function input(box,key,label,check=false){
  const lab=add($(box),'label',label),n=add(lab,'input');
  n.type=check?'checkbox':'number';n.id='tx-'+key;
  if(check){lab.className='check';lab.prepend(n);}
  else {const [min,max,int]=M.limits[key]||[-200,200];Object.assign(n,{min,max,step:int||'any',required:true,title:min+' to '+max});}
 }
 for(const [k,label] of Object.entries({moving:'Move spacecraft during burst',gravity:'Gravitational clock shift',motion:'Velocity time dilation',path:'Shapiro delay',rangePower:'Scale link power by range'}))input('physics',k,label,true);
 input('harmonics','perturb','Use lunar harmonics',true);
 for(const k in modelFields)input(['tx','week','itow','toi','unhealthy'].includes(k)?'clock':'site',k,modelFields[k]);
 for(const [k,label] of Object.entries({max:'Maximum TX output · dBm',loss:'Minimum path loss · dB',limit:'Receiver ceiling · dBm'}))input('budget',k,label);
 function fill(){
  for(const k in X.defaults)if(typeof opts[k]==='boolean')$(k).checked=opts[k];else $(k).value=opts[k];
  for(const k in modelFields)$(k).value=model[k];$('perturb').checked=model.perturb;
 }
 function planName(){return 'afs-'+tag;}
 function budget(){
  const [a,b,c]=['max','loss','limit'].map(k=>$(k).valueAsNumber);
  const valid=[a,b,c].every(Number.isFinite)&&a>=-120&&a<=50&&b>0&&b<=200&&c>=-150&&c<=50;
  const margin=c-a+b,ok=valid&&margin>=10&&!!result;
  $('command').hidden=$('pair').hidden=!ok;
  text('pair',ok?'python afs-sync.py '+planName()+'.json --transmit --tx-serial TX_SERIAL --rx-serial RX_SERIAL --rx-gain GAIN_DB --cabled --max-output-dbm '+a+' --min-loss-db '+b+' --rx-limit-dbm '+c:'Fill in all three power limits.');
  $('margin').classList.toggle('warn',!ok);
  sync.guide.budget();
  text('margin',!result?'Fix plan settings first.':!valid?'Enter verified values for all three limits.':('Worst-case input '+fmt(a-b)+' dBm · '+fmt(margin)+' dB margin. '+(ok?'Recheck the fixture before use.':'Insufficient headroom.')));
  text('command',ok?'python afs-cable.py '+planName()+'.json --transmit --device driver=DRIVER,serial=SERIAL --cabled --max-output-dbm '+a+' --min-loss-db '+b+' --rx-limit-dbm '+c:'');
 }
 $('budget').oninput=budget;
 function evidence(){
  const box=$('evidence');box.replaceChildren();
  if(receipt)add(box,'p',({rendered:'Offline render only', 'driver-accepted':'Samples submitted · completion unconfirmed','burst-acknowledged':'Driver acknowledged end of burst'})[receipt.outcome]+' · '+receipt.utc);
  else add(box,'p','No player receipt attached.');
  if(pvt)add(box,'p',pvt.fixes+' fixes · 3D RMS '+fmt(pvt.position_m)+' m · Time RMS '+fmt(pvt.time_ns)+' ns · Signed bias '+fmt(pvt.bias_ns)+' ns');
  if(pvt&&result?.exposure){
   const f=result.exposure;
   add(box,'p','Measured RMS minus initial uncompensated magnitude · 3D '+fmt(pvt.position_m-f.position_m)+' m · Clock '+fmt(pvt.time_ns-Math.abs(f.clock_ns))+' ns. The initial estimate excludes receiver noise and hardware delays.');
  }
  $('previous').hidden=!last;
 }
 function draw(){
  const canvas=$('graph'),w=canvas.clientWidth,h=canvas.clientHeight;
  if(!result||!w)return;
  canvas.width=w*2;canvas.height=h*2;const c=canvas.getContext('2d');c.scale(2,2);
  const key=$('variable').value,m=key==='path_ns'?1000:key==='range_m'?.001:1;
  const series=result.channels.map(x=>x.points.map(z=>z[key]*m)),all=series.flat(),lo=Math.min(...all),hi=Math.max(...all),mid=(lo+hi)/2;
  const relative=hi>lo&&hi-lo<Math.abs(mid)*.001;
  const dif=relative?mid:0,spread=Math.max(hi-lo,Math.abs(hi)*1e-8,1e-12);
  const x=t=>86+(w-114)*t,y=v=>h/2-4-(v-mid)*(h-64)/(1.18*spread);
  c.font='12px system-ui';c.fillStyle='#b6c6db';c.strokeStyle='#24364e';
  for(let j=0;j<=4;j++){
   const t=j/4,v=mid+spread*(t-.5);
   c.beginPath();c.moveTo(86,y(v));c.lineTo(w-28,y(v));c.stroke();
   c.textAlign='right';if(hi!==lo||j===2)c.fillText(fmt(v-dif,5),80,y(v)+4);
   c.textAlign='center';c.fillText(fmt(t*(opts.seconds+.06),4),x(t),h-10);
  }
  $('legend').replaceChildren();
  series.forEach((row,j)=>{
   const id=result.channels[j].id;c.beginPath();c.lineWidth=1.9;c.strokeStyle=colors[id-1];
   row.forEach((v,i)=>c[i?'lineTo':'moveTo'](x(i/(row.length-1)),y(v)));c.stroke();
   add($('legend'),'span','━ PRN '+id).style.color=colors[id-1];
  });
  text('time',(relative?'Deviation from '+fmt(mid,10)+' · ':'')+'Elapsed seconds');
 }
 function render(){
  const {channels,samples,exposure}=result;
  $('metrics').replaceChildren();const l=channels[0],a=l.points[0];
  for(const [k,v] of [['PRN '+l.id+' · Δ time',fmt(a.rel_ns)+' ns'],['Range equivalent',fmt(a.rel_ns*.299792458)+' m'],['Relativistic shift',fmt(a.rel_Hz)+' Hz']])add(add($('metrics'),'div',k),'strong',v);
  text('info',channels.length+' '+(channels.length>1?'links':'link')+' · '+fmt(result.pass_s)+' s into pass');
  for(const b of $('cases').querySelectorAll('button'))b.setAttribute('aria-pressed',cases[b.dataset.case].every((v,i)=>opts[physics[i]]===v));
  const box=$('channels');box.replaceChildren();add(box,'h4','Start of burst · transmitter relative to station');
  const div=add(box,'div');div.className='hb-table';const t=add(div,'table'),tr=add(t,'tr');
  for(const k of ['PRN','Gravity · ns','Motion · ns','Path · ps','Offset · Hz','Relative dB'])add(tr,'th',k);
  for(const l of channels){
   const a=l.points[0],r=add(t,'tr');
   for(const v of [l.id+(l.msg.healthy?'':' ⚠'),a.gravity_ns,a.motion_ns,a.path_ns*1000,a.doppler_Hz,20*Math.log10(l.weight)])add(r,'td',typeof v==='number'?fmt(v):v);
  }
  text('position',exposure?'If the receiver omits all injected relativistic terms, estimated initial 3D error is '+fmt(exposure.position_m)+' m and clock bias is '+fmt(exposure.clock_ns)+' ns. This estimate assumes noiseless, independent ranges.':'Select at least four independent healthy links for a modeled position comparison. Single signals support acquisition and timing tests.');
  text('tag','Plan '+tag);
  text('size',fmt(samples/1e6)+' million complex samples · '+fmt(samples*8/1e6)+' MB for I/Q · 2492.028 MHz. '+(opts.seconds<12?'Partial frame for acquisition or tracking.':'One 6,000-symbol FID 0 frame plus guards.'));
  text('render','python afs-cable.py '+planName()+'.json --render '+planName());
  text('warning',opts.source&&l.elevation_deg<model.mask?'Forced PRN below the elevation mask.':'');
  budget();draw();evidence();
 }
 function refresh(saved){
  buttons.forEach(k=>$(k).disabled=true);result=null;
  $('graph').hidden=true;
  try{
   result=X.plan(model,opts);$('graph').hidden=false;buttons.forEach(k=>$(k).disabled=false);render();
  }catch(e){text('warning',e.message+' Fix settings before export.');text('metrics','');text('channels','');text('position','');text('info','');text('size','');text('legend','');text('time','');text('tag','Plan unavailable');text('render','');budget();}
  sync.reset(saved);
 }
 function change(){
  if(receipt||pvt||sync.data)last=snapshot();
  tag=id();receipt=pvt=null;text('status','');evidence();
  for(const k in opts)opts[k]=typeof X.defaults[k]==='boolean'?$(k).checked:+$(k).value;
  for(const k in modelFields)model[k]=$(k).valueAsNumber;
  model.perturb=$('perturb').checked;
  refresh();
 }
 $('controls').oninput=change;$('controls').onsubmit=e=>e.preventDefault();
 for(const b of $('cases').querySelectorAll('button'))b.onclick=()=>{physics.forEach((k,i)=>$(k).checked=cases[b.dataset.case][i]);change();};
 $('variable').onchange=draw;new ResizeObserver(draw).observe($('graph'));
 function snapshot(){
  if(!result)throw Error('Check waveform settings before saving.');
  return structuredClone({version:'tx-1',tag,model,options:opts,receipt,pvt,timing:sync.data,...stability.snapshot(),...mission.snapshot(),...corridor.snapshot(),...flight.snapshot()});
 }
 function restore(run){
  X.check(run);
  ({model,options:opts,tag,receipt,pvt}=structuredClone(run));stability.restore(run.stability);fill();refresh(run.timing);text('status','Plan restored. Hardware remains disconnected.');
  mission.restore(run.mission);corridor.restore(run.corridor);flight.restore(run.flight,run.survey,run.corrections);
 }
 function record(){
  snapshot();
  if(flight.summary())return flight.summary();
  if(corridor.summary())return corridor.summary();
  if(mission.summary())return ['AFS cable · '+tag,mission.summary(),stability.summary()].filter(Boolean).join(' · ');
  if(stability.summary())return ['AFS cable · '+tag,stability.summary(),sync.data?.validation?'Short validation '+AFSValidation.evaluate(sync.data).verdict:''].filter(Boolean).join(' · ');
  if(sync.data?.validation)return ['AFS cable · '+tag,'Validation '+AFSValidation.evaluate(sync.data).verdict,sync.data.validation.profile.fixture,sync.data.utc].join(' · ');
  return ['AFS cable · '+tag,result.channels.length+' links',opts.seconds+' s',opts.moving?'Moving':'Static',receipt?.outcome||(sync.data?sync.data.mode+' timing · '+sync.data.phase+' · '+sync.data.rows.length+' epochs':'Plan only'),pvt?fmt(pvt.position_m)+' m RMS':''].filter(Boolean).join(' · ');
 }
 function begin(m){
  if(result&&(receipt||pvt||sync.data||stability.summary()||mission.summary()||corridor.summary()||flight.summary()))last=snapshot();
  mission.restore();corridor.restore();flight.restore();
  stability.restore();
  model={...m};opts={...X.defaults};tag=id();receipt=pvt=null;text('status','');fill();refresh();
 }
 $('previous').onclick=()=>{const prev=last;last=null;restore(prev);};
 $('reset').onclick=()=>begin(M.defaults);
 $('frombench').onclick=()=>{begin(HILView.model());$('mode').click();$('lab').scrollIntoView();};
 $('fromrf').onclick=()=>{
  try{AFSView.record();begin(AFSView.snapshot());$('mode').click();$('lab').scrollIntoView();}
  catch(e){document.getElementById('rf-status').textContent=e.message;}
 };
 $('analyze').onclick=()=>HILView.forCable(model,{...opts,source:result.channels[0].id});
 $('back').onclick=()=>{document.getElementById('hil-mode').click();document.getElementById('hil-lab').scrollIntoView();};
 const save=(suffix,obj)=>EHTView.download(planName()+suffix,JSON.stringify(obj,null,2),'application/json');
 $('download').onclick=()=>save('.json',X.pack(model,opts,tag,result));
 $('csv').onclick=()=>{
  const keys=Object.keys(result.channels[0].points[0]);
  const rows=result.channels.flatMap(l=>l.points.map(z=>[l.id,...keys.map(k=>z[k])]));
  EHTView.download(planName()+'-truth.csv',[['prn',...keys],...rows].map(a=>a.join(',')).join('\r\n'),'text/csv');
 };
 $('export').onclick=()=>save('-study.json',snapshot());
 $('save').onclick=()=>document.getElementById('rn-open').click();
 $('share').onclick=()=>{
  if(!Accounts.data||!Accounts.share)return text('status','Sign in to share by research ID or export the study JSON.');
  Accounts.share({mode:'tx-mode',title:flight.summary()||corridor.summary()||'AFS cable test · '+tag,run:snapshot(),result:record(),date:new Date().toISOString(),notes:'',source:'',question:''});
 };
 for(const k of ['receipt','log','load'])$(k).onclick=()=>{kind=k;$('file').accept=k==='log'?'.csv':'.json';$('file').click();};
 $('file').onchange=async e=>{
  const f=e.target.files[0],before=tag,action=kind;e.target.value='';if(!f)return;
  try{
   if(f.size>(action==='log'?10000000:1000000))throw Error('File too large.');
   const data=await f.text();if(tag!==before)throw Error('Plan changed. Choose the file again.');
   if(action==='load'){
    let v=JSON.parse(data);
    if(v.format==='afs-cable-1'){
     if(v.validation)sync.guide.load(AFSValidation.profile(v.validation,v.options));
     v={version:'tx-1',model:v.model,tag:v.tag,options:v.options,receipt:null,pvt:null};
    }
    X.check(v);if(result&&(receipt||pvt||sync.data||stability.summary()||mission.summary()||corridor.summary()||flight.summary()))last=snapshot();restore(v);return;
   }
   if(action==='log')pvt=AFSBench.pvt(data);else receipt=X.receipt(snapshot(),JSON.parse(data));
   evidence();text('status','Attached to plan '+tag+'. Save this study to keep the update.');
  }catch(e){text('status',e.message);}
 };
 function start(){if(!result)refresh();else draw();}
 $('mode').addEventListener('click',start);fill();budget();
 if(location.hash==='#afs-tx'){start();$('lab').scrollIntoView();}
 return {snapshot,record,restore};
})();
