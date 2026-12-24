'use strict';
const AFSView=(()=>{
 const M=AFSRF,A=AFSCodec,by=id=>document.getElementById(id),$=k=>by('rf-'+k),fmt=(x,n=5)=>Number.isFinite(x)?String(+x.toPrecision(n)):'—';
 const add=(parent,tag,str)=>{const el=document.createElement(tag);if(str!=null)el.textContent=str;parent.append(el);return el;};
 const text=(k,v)=>$(k).textContent=v;
 const experiments={normal:{},clock:{gravity:false,pair:true},speed:{motion:false,pair:true},weak:{eirp:-34},echo:{echo:-6,echoNs:83,phase:12},burst:{burst:3500},terrain:{mask:45}};
 const groups=[
  ['Timing corrections',{pair:'Compare with relativity off',all:'Full RF on every visible link',gravity:'Gravitational clock rate',motion:'Velocity time dilation',path:'Shapiro delay',orbitFix:'Correct orbital position',delayFix:'Calibrate group delay',age:'Clock age · s',bias:'Rx bias · ns',tx:'Tx bias · ns',group:'Delay · ns'}],
  ['RF link budget',{eirp:'EIRP · dBW',gain:'Rx gain · dBi',loss:'Loss · dB',temp:'Antenna · K',nf:'NF · dB',band:'BW · MHz'}],
  ['Receiver & multipath',{adc:'ADC bits',lo:'LO error · Hz',jitter:'Jitter · ° rms',seed:'Noise seed',echo:'Echo · dB',echoNs:'Echo · ns',phase:'Phase · °',burst:'Erasures'}],
  ['Pass & geometry',{count:'Links',mask:'Mask · °',lat:'Lat · °N',lon:'Lon · °E',height:'Site · km',orbit:'Orbit · km',minutes:'Pass · min',frame:'Sample 0–96',degree:'Degree',perturb:'Include lunar harmonics in orbit'}],
  ['Frame & health',{week:'Week',itow:'Interval',toi:'TOI',unhealthy:'Bad ID · 0 off'}]
 ];
 const fields={};
 for(const [i,[name,defs]] of groups.entries()){
  const box=add($('settings'),'details');box.open=i<2;add(box,'summary',name);
  const grid=add(box,'div');grid.className='rf-inputs';
  for(const [k,label] of Object.entries(defs)){
   const el=add(grid,'label',label),input=add(el,'input');
   input.id='rf-'+k;fields[k]=input;
   if(M.limits[k]){
    const [min,max,int]=M.limits[k];
    Object.assign(input,{type:'number',min,max,step:int||'any',required:true,title:min+' to '+max});
   }else{input.type='checkbox';el.prepend(input);el.className='check';}
  }
 }
 let current=null,out=null,job=0,worker=null,pending=false,changed=true,external=null;
 function setForm(s){
  for(const [k,f] of Object.entries(fields))if(f.type==='checkbox')f.checked=s[k];else f.value=s[k];
 }
 function getForm(full){
  const s={...M.defaults,full};
  for(const [k,f] of Object.entries(fields)){
   if(!f.validity.valid){f.closest('details').open=true;f.reportValidity();throw Error('Check the highlighted setting.');}
   s[k]=f.type==='checkbox'?f.checked:f.valueAsNumber;
  }
  M.validate(s);return s;
 }
 function status(t,warn=false){text('status',t);$('status').classList.toggle('warn',warn);}
 function buttons(){
  for(const key of ['save','share','export','csv','trace','iq','soft','cite'])$(key).disabled=!out||pending||changed;
  $('cancel').hidden=!pending;$('progress').hidden=!pending;
  $('full').disabled=$('fast').disabled=pending;
 }
 function stop(){
  job++;worker?.terminate();worker=null;pending=false;buttons();
 }
 function dirty(){
  changed=true;stop();$('example').value='custom';$('results').hidden=true;$('wait').hidden=false;
  status('Settings changed. Run a preview or a full frame to update the results.',true);
 }
 $('settings').oninput=dirty;$('settings').onsubmit=e=>e.preventDefault();
 $('cancel').onclick=dirty;
 function launch(s){
  M.validate(s);stop();const id=job;current=structuredClone(s);changed=false;pending=true;out=null;buttons();text('feedback','');
  $('results').hidden=true;$('wait').hidden=false;$('progress').value=0;
  status(s.full?'Sampling 12 seconds at 20.46 MS/s on PRN 1…':'Acquiring pilots and decoding navigation messages…');
  function progress(n,prn,physics){
   if(job!==id)return;
   $('progress').value=n;status((physics?'Signal':'Control')+' · PRN '+prn+' · '+n.toLocaleString()+' of 6,000 symbols sampled at 20.46 MS/s');
  }
  function fail(e){if(job!==id)return;stop();status('Simulation stopped. '+e.message,true);}
  function done(data){
   if(job!==id)return;
   stop();out=data;buttons();$('wait').hidden=true;$('results').hidden=false;
   status((s.full?(s.all?'Full RF · 245.52 million samples per processed link':'Full RF · 245.52 million complex samples on PRN 1'):'Preview · sampled acquisition and projected tracking')+' · '+s.count+' links · '+fmt(out.geometry.pass_s)+' s into pass');
   render();
  }
  function fallback(){
   worker?.terminate();worker=null;
   setTimeout(()=>M.run(s,async (n,prn,physics)=>{if(job!==id)throw Error('Canceled');progress(n,prn,physics);await new Promise(r=>setTimeout(r,0));}).then(done,fail),10);
  }
  if(location.protocol==='file:')return fallback();
  try{
   worker=new Worker('afs-worker.js');
   worker.onerror=e=>{e.preventDefault();if(job===id)fallback();};
   worker.onmessage=({data})=>{if(data.out)done(data.out);else if(data.error)fail(Error(data.error));else progress(data.n,data.prn,data.physics);};
   worker.postMessage(s);
  }catch{fallback();}
 }
 function run(full){try{launch(getForm(full));}catch(e){status(e.message,true);}}
 function restore(s){M.validate(s);setForm(s);$('example').value='custom';launch(s);}
 function snapshot(){
  if(!current||changed)throw Error('Run the current settings first.');
  return structuredClone(current);
 }
 function record(){
  if(!out||changed||pending)throw Error('Complete the RF study before saving.');
  const p=out.selected;
  return ['AFS · '+(current.full?(current.all?'Full RF · all links':'Full RF · PRN 1'):'Preview'),out.links.filter(x=>x.status==='Used').length+'/'+current.count+' used',
   'PRN 1 '+out.links[0].status,p?'3D '+fmt(p.position_m)+' m · Time error '+fmt(p.time_error_ns)+' ns':'No position fix'].join(' · ');
 }
 $('fast').onclick=()=>run(false);$('full').onclick=()=>run(true);
 $('example').onchange=()=>{
  const k=$('example').value;if(k==='custom')return;
  setForm({...M.defaults,...experiments[k]});run(false);
 };
 function table(parent,title,head,rows){
  if(title)add(parent,'h4',title);
  const div=add(parent,'div');div.className='rf-table';
  const t=add(div,'table'),r=add(t,'tr');head.forEach(v=>add(r,'th',v));
  rows.forEach(row=>{const tr=add(t,'tr');for(const v of row)add(tr,'td',typeof v==='number'?fmt(v,6):v??'—');});
 }
 function bits(d){
  return d.blocks.map((b,i)=>'SB'+(i+2)+' · '+b.bits.length+' bits · CRC '+b.crcHex+(b.valid?' · valid':' · INVALID')+'\n'+b.bits.join('')).join('\n\n')||'No payload recovered.';
 }
 function decoded(el,d){
  el.replaceChildren();
  if(!d){add(el,'p','Link below the elevation mask.');return;}
  if(!d.locked){add(el,'p','Sync failed. No subframe accepted.').className='failed';return;}
  add(el,'p','Sync '+(68-d.syncErrors)+'/68 · Offset '+d.start+' · '+(d.polarity<0?'Inverted':'Normal')+' · FID '+d.fid+' · TOI '+d.toi+' · BCH distance '+d.headerErrors);
  if(!d.blocks.length){add(el,'p','Unsupported frame or unreliable header.');return;}
  table(el,'',['Block','Data bits','Iterations','Failed checks','CRC-24'],d.blocks.map((x,i)=>['SB'+(i+2),x.bits.length,x.iterations,x.failed,x.crc?'Pass':'Fail']));
  const m=d.message;
  if(!m){add(el,'p',d.blocks[0].valid?'Unrecognized payload layout. Raw bits are available.':'SB2 invalid. Navigation data withheld.');return;}
  add(el,'p','GRP1 research payload · Node '+m.id+' · '+(m.healthy?'Healthy':'Unhealthy')+' · Week '+m.week+' · Interval '+m.interval+' · Next frame '+m.next_node_s+' s (node time)');
  table(el,'',['Gravity · ns','Motion · ns','Tx bias · ns','Age · s'],[[m.gravity_ns,m.motion_ns,m.tx_ns,m.age_s]]);
  add(el,'p','Moon-centered X, Y, Z · '+m.xyz.map(x=>x.toFixed(3)).join(', ')+' m');
 }
 function inspect(){
  const link=out.links[+$('node').value],d=link.frame;
  text('summary',link.status+(d?' · '+link.sampled_symbols+' sampled epochs · '+link.errors+' hard-decision errors / 6,000 symbols · '+fmt(link.clipped_pct)+'% ADC clipping':''));
  decoded($('blocks'),d);text('bits',d?bits(d):'No received data.');
 }
 $('node').onchange=inspect;
 const variants={selected:'Selected',corrected:'All three on',noGravity:'Gravity off',noMotion:'Motion off',noPath:'Path off',uncorrected:'All three off'};
 function render(){
  const m=out.links[0],p=out.selected,g=out.geometry.links[0],count=out.links.filter(x=>x.status==='Used').length;
  text('title','PRN 1 · '+m.status);text('quality',fmt(m.cn0_dBHz)+' dB-Hz · '+fmt(m.elevation_deg)+'° elevation');
  $('stats').replaceChildren();
  for(const [k,v] of [['Links used',count+' / '+current.count],['3D error',p?fmt(p.position_m)+' m':'No fix'],['Time error',p?fmt(p.time_error_ns)+' ns':'No fix']])add(add($('stats'),'div',k),'strong',v);
  $('budget').replaceChildren();
  if(out.control){
   table($('budget'),'Paired reception test · identical noise seeds',['Relativity','Lock %','Phase RMS °','Errors','3D · m','Time · ns'],[out,out.control].map((r,i)=>{
    const x=r.links[0];return [i?'Off':'On',x.lock_pct,x.phase_rms_deg,x.errors,r.selected?.position_m??'No fix',r.selected?.time_error_ns];
   }));
   add($('budget'),'p','Lock, phase and symbol errors refer to PRN 1. The control removes gravitational and motion clock shifts and Shapiro delay. Orbits and receiver settings stay fixed.');
  }
  table($('budget'),'PRN 1 · link budget',['Range · km','Loss · dB¹','Power · dBW','N₀ · dBW/Hz','Lock %'],[[g.range_m/1000,g.fspl_dB,g.power_dBW,g.N0_dBW_Hz,m.lock_pct]]);
  table($('budget'),'Frequency & propagation',['Doppler · Hz','Gravity · Hz','Motion · Hz','Shapiro · ps','PLL · Hz'],[[g.doppler_Hz,g.gravity_Hz,g.motion_Hz,g.shapiro_ns*1000,m.frequency_Hz]]);
  add($('budget'),'p','¹ Free-space path loss. Orbital departure '+fmt(out.geometry.orbit_m)+' m. Tracking error '+(m.tracking_ns==null?'unavailable':fmt(m.tracking_ns)+' ns')+'.');
  $('node').replaceChildren();for(const [i,x] of out.links.entries())$('node').add(new Option('PRN '+x.id,i));
  inspect();
  const position=$('position');position.replaceChildren();add(position,'h3','Position & receiver time');
  add(position,'p',p?'Same measurements with three relativistic corrections varied. Signed time error is relative to the injected receiver bias.':'A fix requires at least four independent healthy links with a valid SB2. Inspect link exclusions below.');
  table(position,'',['Corrections','3D · m','East · m','North · m','Up · m','Time · ns'],Object.entries(variants).map(([k,name])=>{
   const v=out[k];return [name,v?v.position_m:'No fix',v?.east_m,v?.north_m,v?.up_m,v?.time_error_ns];
  }));
  if(p)add(position,'p','PDOP '+fmt(p.pdop)+' · Fitted clock '+fmt(p.clock_ns)+' ns · Injected '+current.bias+' ns');
  $('links').replaceChildren();
  table($('links'),'Receiver decisions',['PRN','Status','El · °','C/N₀','Errors','Range · km','Track · ns'],out.links.map(x=>[x.id,x.status,x.elevation_deg,x.cn0_dBHz,x.errors,x.measured_m==null?null:x.measured_m/1000,x.tracking_ns]));
  draw();
 }
 function draw(){
  if(!out||$('lab').hidden||$('results').hidden)return;
  const t=out.trace,v=out.capture;
  const [data,x,y,unit,desc]=({
   spectrum:[v.spectrum,'offset_MHz',['psd_dB'],'MHz · dB/Hz','Averaged 1,024-point Hann spectra after aided downconversion. Power is relative to the received direct signal.'],
   rf:[v.rf.slice(0,160),'ns',['voltage'],'ns · normalized voltage','First 40 carrier cycles at 2492.028 MHz, reconstructed from the delayed composite envelope before thermal noise.'],
   adc:[v.adc.slice(0,180),'sample',['i','q'],'sample · normalized voltage','I in teal and Q in amber. The ADC runs at 20.46 million complex samples per second.'],
   search:[v.search,'lag_samples',['power'],'sample lag · power','Coarse delay '+out.links[0].coarse_samples+' samples. Strongest pilot correlation at lag '+out.links[0].peak_samples+'.'],
   loop:[t,'time_s',['loop_Hz'],'seconds · Hz','Carrier loop estimate after geometric Doppler removal. Residual input '+fmt(out.geometry.links[0].residual_Hz,7)+' Hz.'],
   phase:[t,'time_s',['phase_error_deg'],'seconds · degrees','Pilot phase innovation before each tracking update.'],
   soft:[t,'time_s',['soft'],'seconds · soft value','Positive favors zero. Negative favors one. Erased symbols carry zero soft information.'],
   errors:[t.map(a=>({...a,error:+(a.tx!==a.decision)})),'time_s',['error'],'seconds · 0 or 1','Hard symbol mismatches before error correction.']
  })[$('plot').value];
  text('unit',unit);text('caption',desc);
  const canvas=$('graph'),w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w)return;
  canvas.width=2*w;canvas.height=2*h;const ctx=canvas.getContext('2d');ctx.scale(2,2);
  const values=data.flatMap(a=>y.map(k=>a[k])),lo=Math.min(...values),hi=Math.max(...values,lo+1e-8),left=68,right=w-27;
  const top=20,bottom=h-32,start=data[0][x],end=data.at(-1)[x],a=hi-lo<1e-7?lo-1:lo,b=hi-lo<1e-7?hi+1:hi;
  ctx.font='12px system-ui';ctx.fillStyle='#b8c7db';ctx.strokeStyle='#243450';
  for(let j=0;j<=4;j++){
   const f=j/4,Y=top+(bottom-top)*f,X=left+(right-left)*f;
   ctx.beginPath();ctx.moveTo(left,Y);ctx.lineTo(right,Y);ctx.stroke();
   ctx.textAlign='right';ctx.fillText(fmt(b-(b-a)*f,4),left-8,Y+4);
   ctx.textAlign='center';ctx.fillText(fmt(start+(end-start)*f,4),X,bottom+21);
  }
  y.forEach((key,i)=>{
   ctx.strokeStyle=i?'#ffc06e':'#75e6d7';ctx.lineWidth=1.4;ctx.beginPath();
   data.forEach((row,j)=>ctx[j?'lineTo':'moveTo'](left+(row[x]-start)/(end-start)*(right-left),bottom-(row[key]-a)/(b-a)*(bottom-top)));
   ctx.stroke();
  });
 }
 $('plot').onchange=draw;new ResizeObserver(draw).observe($('graph'));
 const sources=()=>Array.from($('lab').querySelectorAll('a'),a=>a.href);
 const save=(name,body,type='text/csv')=>EHTView.download('afs-'+name,body,type);
 function csv(name,rows){
  const keys=Object.keys(rows[0]);save(name+'.csv',[keys,...rows.map(row=>keys.map(k=>row[k]??''))].map(row=>row.join(',')).join('\r\n'));
 }
 $('export').onclick=()=>save('study.json',JSON.stringify({format:'afs-study-1',settings:snapshot(),summary:record(),model:$('method').textContent,sources:sources(),results:out}),'application/json');
 $('iq').onclick=()=>csv('iq',out.capture.adc);
 $('trace').onclick=()=>csv('symbols',out.trace);
 $('soft').onclick=()=>save('soft.txt',out.trace.map(x=>x.soft).join('\n'),'text/plain');
 $('csv').onclick=()=>csv('position',Object.keys(variants).map(k=>({corrections:k,fix:!!out[k],position_m:null,east_m:null,north_m:null,up_m:null,clock_ns:null,time_error_ns:null,pdop:null,...out[k]})));
 $('save').onclick=()=>by('rn-open').click();
 $('cite').onclick=()=>ResearchNotebook.cite(sources().join(' | '));
 $('share').onclick=()=>{
  if(!Accounts.data||!Accounts.share)return status('Sign in to share by research ID, or send a Results JSON file for replay.',true);
  Accounts.share({mode:'rf-mode',title:'AFS receiver · '+(current.full?(current.all?'Full RF · all links':'Full RF · PRN 1'):'Preview'),run:snapshot(),result:record(),date:new Date().toISOString(),notes:'',source:sources().join(' | '),question:''});
 };
 let importing=false;
 $('decode').onclick=()=>{importing=true;$('file').click();};
 $('open').onclick=()=>{importing=false;$('file').click();};
 $('file').onchange=async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  try{
   if(f.size>(importing?500000:10000000))throw Error('File too large.');
   const src=(await f.text()).trim();
   if(importing){
    const vals=/^[01\s,]+$/.test(src)?Array.from(src.replace(/[\s,]/g,''),x=>+x?-12:12):src.split(/[\s,]+/).map(Number);
    external=A.read(vals);$('external').hidden=false;const el=$('inspect');decoded(el,external);
    if(external.blocks.length)add(el,'pre',bits(external));
    text('feedback','Imported symbols are separate from the simulation. Export the decoded JSON to retain this analysis.');
   }else{
    const v=JSON.parse(src);if(v.format!=='afs-study-1')throw Error('Choose an AFS study JSON.');
    restore(v.settings);text('feedback','Recomputing from saved settings.');
   }
  }catch(e){text('feedback','Could not read file. '+e.message);}
 };
 $('download').onclick=()=>save('decoded.json',JSON.stringify(external,null,2),'application/json');
 $('pass').onclick=()=>{
  try{
   const p=LunarView.snapshot(),s={...M.defaults};
   for(const k of ['lat','lon','height','orbit','minutes','frame','degree','mask','perturb','gravity','motion','tx','group','seed'])s[k]=p[k];
   s.orbitFix=p.ephemeris;s.age=Math.round(p.minutes*60*p.frame/96);
   const link=M.geometry(s).links[0];
   s.eirp=Math.max(-60,Math.min(60,+(s.eirp+p.cn0+3.0103-link.cn0_dBHz).toFixed(3)));
   restore(s);$('mode').click();$('lab').scrollIntoView();
  }catch(e){by('lun-status').textContent=e.message;}
 };
 $('back').onclick=()=>{
  const p=Lunar.defaults('signal'),s=current||M.defaults;
  for(const k of ['lat','lon','height','orbit','minutes','frame','degree','mask','perturb','gravity','motion','tx','group','seed'])p[k]=s[k];
  p.ephemeris=s.orbitFix;p.cn0=Math.max(10,Math.min(65,M.geometry(s).links[0].cn0_dBHz-3.0103));
  LunarView.restore(p);by('lun-mode').click();by('lun-lab').scrollIntoView();
 };
 setForm(M.defaults);$('example').value='normal';buttons();
 function start(){if(!current)run(false);else draw();}
 $('mode').addEventListener('click',start);
 if(location.hash==='#afs-rf'){start();$('lab').scrollIntoView();}
 return {snapshot,restore,record};
})();
