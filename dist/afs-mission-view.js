'use strict';
function MissionView(model,study){
 const M=AFSMission,H=ClockStudy,$=k=>document.getElementById('msn-'+k),tx=k=>document.getElementById('tx-'+k);
 const text=(k,v)=>$(k).textContent=v,fmt=(x,n=5)=>Number.isFinite(x)?String(+x.toPrecision(n)):'—';
 const add=(el,tag,t='')=>{const x=document.createElement(tag);x.textContent=t;el.append(x);return x;};
 const stamp=ms=>new Date(Math.round(ms)).toISOString().replace('T',' ').replace(/(\.000)?Z$/,' UTC');
 const note=(msg='',warn=false)=>{text('status',msg);$('status').classList.toggle('warn',warn);};
 const mint='#76e6d7',gold='#ffc16e',blue='#a6baff',dim='#a6bdd4';
 const plots={
  '3D error · m':[['position_m','Selected'],['no_corrections_m','None'],['all_corrections_m','All']],
  'Clock error · ns':[['time_error_ns','Selected'],['no_corrections_ns','None'],['all_corrections_ns','All']],
  'Holdover input · ns':[['clock_input_ns','Input']],
  'Satellite visibility & PDOP':[['visible','In use'],['pdop','PDOP']],
  'Position components · m':[['east_m','East'],['north_m','North'],['up_m','Up']],
  'Tracked altitude & range · km':[['altitude_km','Altitude'],['range_km','Range']],
  'Tracked elevation · °':[['elevation_deg','Elevation']],
  'Tracked Doppler · Hz':[['doppler_hz','Doppler']],
  'Tracked gravity · m/s²':[['gravity_m_s2','Acceleration']],
  'Potential · J/kg':[['potential_J_kg','Satellite'],['site_potential_J_kg','Station']],
  'Station tides · J/kg':[['tide_site_J_kg','Earth + Sun']],
  'Relative clock rates · ns/day':[['gravity_rate_ns_day','Gravity'],['motion_rate_ns_day','Velocity']],
  'Integrated clock shift · ns':[['gravity_ns','Gravity'],['motion_ns','Velocity']],
  'Tracked Shapiro delay · ps':[['shapiro_ns','Path',1000]],
  'Tracked relativity · ns':[['relativity_ns','Before correction'],['relativity_residual_ns','Residual']]
 };
 const extraPlots={
  grail:{
   'GRAIL · position comparison · m':[['position_m','Model'],['grail_projected_position_m','Replay']],
   'GRAIL · time comparison · ns':[['time_error_ns','Model'],['grail_projected_time_ns','Replay']],
   'GRAIL · A−B clock change · ns':[['grail_ab_clock_ns','CLK1B']],
   'GRAIL · orbital altitude · km':[['grail_a_alt_km','GRAIL A'],['grail_b_alt_km','GRAIL B']],
   'GRAIL · orbit differences · m':[['grail_a_orbit_diff_m','3D'],['grail_a_range_diff_m','Projected']]
  },
  observations:{
   'Receiver · position comparison · m':[['position_m','Model'],['measured_position_m','Observed']],
   'Receiver · time comparison · ns':[['time_error_ns','Model'],['measured_time_ns','Observed']],
   'Receiver · position difference · m':[['delta_position_m','Model − observed']],
   'Receiver · timing difference · ns':[['delta_time_ns','Model − observed']]
  }
 };
 Object.assign(plots,extraPlots.grail,extraPlots.observations);
 let samples=null;
 const Fleet=AFSFleet;
 const selected=()=>Object.keys(Fleet.names).filter(k=>$('member-'+k).checked);
 const joint=()=> $('source').value==='spice-fleet';
 function syncMembers(){
  const keys=selected(),windows=Fleet.coverage(keys);
  for(const k of Object.keys(Fleet.names)){
   const i=keys.indexOf(k);text('key-'+k,(i>=0?(i+1)+' · ':'')+Fleet.names[k]);
  }
  const extra=$('count').valueAsNumber-keys.length;
  text('mapping',keys.length+' selected · '+(extra<0?'increase total satellites':extra+' simulated relays')+'. IDs follow list order. Track ID sets the clock under test.');
  text('dates',windows.length?'UTC coverage · '+windows.map(w=>w.join(' to ')).join(' or ')+'. End at 00:00 on the last date.':'Select spacecraft with overlapping flight dates.');
  for(const k of ['utc','end']){
   if(windows.length){$(k).min=windows[0][0]+'T00:00';$(k).max=windows.at(-1)[1]+'T00:00';}
   else {$(k).removeAttribute('min');$(k).removeAttribute('max');}
  }
 }
 function chooseSize(extra){
  const n=selected().length+extra;if(!n)return;
  $('count').value=n;$('planes').value=Math.min(n,4);$('prn').value=Math.min(n,+$('prn').value||1);
  if(+$('unhealthy').value>n)$('unhealthy').value=0;
  syncMembers();edited();
 }
 for(const [k,title] of Object.entries(Fleet.names)){
  const label=add($('members'),'label');label.className='check';
  const el=add(label,'input');el.type='checkbox';el.id='msn-member-'+k;
  add(label,'span',title).id='msn-key-'+k;el.onchange=()=>{syncMembers();edited();};
 }
 function siteFor(keys){
  return keys.includes('orion2')?[-60,-45]:keys.some(k=>k.startsWith('grail'))?[-82,170]:[-35,-80];
 }
 function loadFleet(key,network=false,keep=false){
  show();const preset=Fleet.missions[key],[lat,lon]=siteFor(preset.keys);
  const p={...M.defaults,orbitSource:'spice-fleet',fleet:preset.keys,utc:Date.parse(preset.start),
   hours:preset.hours,step:120,lat,lon,count:key==='early'?16:10,loss:0,outage:12,repeat:24,
   clock:'cesium',rate:.0015,aging:.00005,jitter:.25,recovery:120,fieldModel:'legacy'};
  if(keep&&joint()&&$('network').checked){
   networkView.read(p);p.count=16;p.mask=$('mask').valueAsNumber;
   try{M.validate(p);}catch(e){note(e.message,true);return;}
  }
  if(network)Object.assign(p,{surface:AFSTerrain.experiment(network==='plan'),fleet:preset.keys.slice(0,4),lat:0,lon:0,hours:24,count:16,step:90,mask:2});
  if(network==='nac')Object.assign(p,{surface:AFSTraverse.example(),utc:Date.UTC(2022,11,1,8),hours:6,step:60});
  fill(p);run(p);
 }
 const P=AFSPolar;
 for(const [i,[name]] of P.places.entries())$('area').add(new Option(name,i));
 $('area').add(new Option('Custom center','custom'));
 function setArea(area){
  const i=P.places.findIndex(([,lat,lon])=>lat===area.lat&&lon===area.lon);
  $('area').value=i<0?'custom':String(i);
  $('south').value=-area.lat;$('eastlon').value=area.lon;$('window-size').value=area.span;
 }
 function loadPolar(saved){
  show();cancel();
  $('polar-panel').hidden=false;$('polar-preview').hidden=true;
  const area=saved?.surface.area||{lat:-$('south').valueAsNumber,lon:$('eastlon').valueAsNumber,span:+$('window-size').value};
  const reset=msg=>{cancel();text('fetching',msg);note(msg,true);};
  try{P.check(area);}catch(e){reset(e.message);return;}
  setArea(area);busy(true);dirty=true;
  text('fetching','Requesting LROC imagery and LOLA elevations…');note('Retrieving polar data…');
  const w=worker=new Worker('afs-polar-worker.js');
  w.onerror=()=>{if(w===worker)reset('Cannot load the polar archive. Retry the download.');};
  w.onmessage=({data})=>{
   if(w!==worker)return;
   if(data.error){reset(data.error);return;}
   if(!data.raster){
    $('progress').value=data.done/data.total;
    text('fetching','Loading archive blocks · '+data.done+' / '+data.total);return;
   }
   try{
    cancel();
    const d=data.raster,grid=AFSTerrain.install(d);
    const v=saved?.surface||P.preset(d.area);
    const cells=AFSRoutes.hazards(grid,0,v.plan),r=saved?v.sites.find(a=>a.rover):P.example(grid,cells);
    if(!saved&&r)v.sites=[r];
    const p=saved||{...M.defaults,surface:v,orbitSource:'spice-fleet',fleet:Fleet.missions.first.keys.slice(0,4),
     utc:Date.UTC(2022,10,25),hours:14,count:16,step:60,lat:0,lon:0,mask:2,loss:0,outage:12,
     clock:'cesium',rate:.0015,aging:.00005,jitter:.25,recovery:120,fieldModel:'legacy'};
    fill(p);$('polar-preview').hidden=false;
    networkView.drawRoute($('overview'),r||{region:0},v.plan,null,grid);
    $('output').hidden=true;
    $('cellcsv').onclick=()=>networkView.cells(grid,cells);
    const missing=grid.polar.detection.missing_count,blocked=cells.filter(x=>x.blocked).length;
    text('area-name',grid.regions[0].name+' · '+(-area.lat)+'°S, '+area.lon+'°E');
    text('area-info',area.span+' m between edge cell centers · '+(d.sources.length-1)+' image products · '+missing+' of '+cells.length+' cells unavailable · '+fmt(100*(1-blocked/cells.length),4)+'% pass the initial screens.');
    text('fetching',saved?'Verified archived samples for this study.':'Area loaded. The dashed line connects the initial endpoints.');
    if(!r){text('fetching','No connected corridor under these settings. Try another center or review the terrain limits.');edited();return;}
    run(p);
   }catch(e){reset(e.message);}
  };
  w.postMessage(area);
 }
 $('polar').onclick=()=>{setArea({lat:-90,lon:0,span:960});loadPolar();};
 $('fetch-polar').onclick=()=>loadPolar();
 $('area').onchange=()=>{
  const loc=P.places[$('area').value];
  if(!loc){$('south').focus();return;}
  setArea({lat:loc[1],lon:loc[2],span:+$('window-size').value});loadPolar();
 };
 $('window-size').onchange=()=>loadPolar();
 $('south').oninput=$('eastlon').oninput=()=>{
  if(worker)cancel();
  $('area').value='custom';text('fetching','Choose Load area to apply this center.');
 };
 $('area-edit').onclick=()=>{
  const el=[...$('list').children].find(e=>e.rover);
  if(el){el.open=true;el.scrollIntoView({block:'center'});}
 };
 $('nac').onclick=()=>loadFleet('first','nac');
 $('switch').onclick=()=>loadFleet('first',$('resolution').value==='nac-v1'?'plan':'nac');
 $('plan').onclick=()=>loadFleet('first','plan');
 $('terrain').onclick=()=>loadFleet('first',true);
 for(const k of Object.keys(Fleet.missions))$(k).onclick=()=>loadFleet(k,false,true);
 $('join').onclick=()=>loadFleet('first');
 $('only').onclick=()=>chooseSize(0);$('support').onclick=()=>chooseSize(5);
 $('pole').onclick=()=>{$('lat').value=-89.5;$('lon').value=0;edited();};
 $('landing').onclick=()=>{const [lat,lon]=siteFor(selected());$('lat').value=lat;$('lon').value=lon;edited();};
 function jointCharts(p,s,box){
  const ids=p.fleet;
  add(box,'h3','Moonbase · simultaneous AFS');
  add(box,'p',s.mode+' · '+ids.length+' archived orbits + '+(p.count-ids.length)+' simulated relays. Clock and receiver performance are modeled.');
  const metrics=add(box,'div');metrics.id='msn-overlap';
  for(const [key,val] of [['Peak archived links',s.max_archived_links],['2+ links in use',fmt(s.overlap_s/3600,4)+' h'],['Fix with 2+ links',fmt(s.overlap_fix_s/3600,4)+' h']])add(add(metrics,'div',key),'strong',val);
  const btn=add(box,'button','Inspect best overlap');btn.id='msn-inspect';
  btn.onclick=()=>{stop();const series=output.rows;
   const score=r=>r.archived_links+(r.position_m!=null ? .5 : 0);
   select(series.reduce((best,r,i)=>score(r)>score(series[best])?i:best,0));};
  add(box,'p','Combined uses every enabled link. Archived only removes simulated relays. Each spacecraft row keeps that trajectory and simulates all other slots. Visibility counts the named link, any archived link for the first two rows, and ID 1 for the baseline.');
 }
 const missionNames={...Fleet.names,combined:'Combined',archived:'Archived only',synthetic:'Baseline'};
 const flightPlots=['SPICE · 3D error · m','SPICE · time error · ns','SPICE · altitude · km','SPICE · ID 1 in use','Available archived links','Elevation by spacecraft · °','Doppler by spacecraft · Hz','Range by spacecraft · km'];
 function showFlight(p,s,pane){
  for(const k of flightPlots)delete plots[k];
  if(!s)return;
  const keys=s.statistics.map(x=>x.mission);
  if(s.joint){
   const options=['combined','archived','synthetic'];
   for(const [i,k] of ['position_m','time_ns'].entries())plots[flightPlots[i]]=options.map(id=>[id+'_'+k,missionNames[id]]);
   plots[flightPlots[4]]=[['archived_links','Archived'],['visible','All']];
   for(const [i,k] of [[2,'altitude_km'],[5,'elevation_deg'],[6,'doppler_hz'],[7,'range_km']])
    plots[flightPlots[i]]=p.fleet.map(id=>[id+'_'+k,missionNames[id]]);
  }else{
  if(keys.length>3)keys.pop();
  ['position_m','time_ns','altitude_km','used'].forEach((k,i)=>plots[flightPlots[i]]=keys.map(id=>[id+'_'+k,missionNames[id]]));
  }
  const box=add(pane,'section');box.id='msn-flights';
  if(s.joint)jointCharts(p,s,box);else{
  add(box,'h3','SPICE mission comparison');
  add(box,'p',s.mode==='NAIF SPK'?'NASA/JPL · '+s.files.length+' SPK files · '+fmt(s.bytes/1048576,4)+' MiB read':
    'Bundled CSPICE week · archived April 2012 vectors. Live kernels were unavailable or this study uses the backup.');
  add(box,'p','Each row changes the orbit of ID 1. Other links are simulated. The sky and top metrics follow '+missionNames[keys[0]]+'. RMS uses valid fixes. Visibility shows when ID 1 was in use.');
  }
  const wrap=add(box,'div');wrap.className='hb-table';
  const table=add(wrap,'table'),header=add(table,'tr');
  for(const h of ['Orbit','Visibility','Fixes','Time RMS · ns','3D RMS · m','Within limits'])add(header,'th',h);
  for(const v of s.statistics){
   const tr=add(table,'tr');add(tr,'th',missionNames[v.mission]);
   for(const val of [fmt(v.visible_pct,4)+'%',fmt(v.coverage_pct,4)+'%',fmt(v.rms_time_ns),fmt(v.rms_position_m),fmt(v.within_pct,4)+'%'])add(tr,'td',val);
  }
  if(s.joint){
   const m=s.matched;
   add(box,'p',m.duration_s?'During '+fmt(m.duration_s/3600,4)+' h with fixes in both cases, combined RMS was '+fmt(m.combined_m)+' m and '+fmt(m.combined_ns)+' ns. Archived-only RMS was '+fmt(m.archived_m)+' m and '+fmt(m.archived_ns)+' ns.':'No common fix intervals. RMS in each row uses only its own valid fixes.');
  }
  const actions=add(box,'div');actions.className='hb-actions';
  for(const [k,label] of [['statistics','Mission totals CSV'],['periods','Daily CSV']]){
   const btn=add(actions,'button',label);btn.id='msn-'+k;
   btn.onclick=()=>csv('spice-'+k,s[k].map(a=>({...a,start_utc:utc(a.start_s),end_utc:utc(a.end_s)})));
  }
  const daily=add(box,'details');add(daily,'summary','Daily performance by orbit');
  const scroll=add(daily,'div');scroll.className='hb-table';scroll.style.maxHeight='320px';
  const grid=add(scroll,'table'),head=add(grid,'tr');
  for(const label of ['From UTC','Orbit','Visibility','Fixes','Time RMS · ns','3D RMS · m'])add(head,'th',label);
  for(const v of [...s.periods].sort((a,b)=>a.start_s-b.start_s)){
   const tr=add(grid,'tr');
   for(const val of [stamp(p.utc+1000*v.start_s).slice(0,16),missionNames[v.mission],fmt(v.visible_pct,4)+'%',fmt(v.coverage_pct,4)+'%',fmt(v.rms_time_ns),fmt(v.rms_position_m)])add(tr,'td',val);
  }
  const details=add(box,'details');add(details,'summary','Kernels and dates');
  add(details,'p',stamp(p.utc)+' – '+stamp(p.utc+p.hours*3600000)+' · '+s.samples.toLocaleString()+' integration epochs');
  for(const v of s.vectors||[])add(details,'p',(missionNames[v.body]||'Earth • DE440s')+' · '+v.interval_s+' s source interval · '+(v.body==='earth'?'Moon-to-Earth vector':'JPL Horizons '+Fleet.ids[v.body]));
  for(const href of [...s.files,s.orientation,s.leapSeconds]){
   const a=add(add(details,'p'),'a',href.split('/').pop());Object.assign(a,{href,target:'_blank',rel:'noopener'});
  }
 }
 $('spice').onclick=()=>{
  show();
  const p={...M.defaults,orbitSource:'spice-all',utc:AFSReference.epoch,hours:168,step:120,
   lat:-84,lon:59,loss:0,outage:12,repeat:24,fieldModel:'legacy'};
  fill(p);run(p);
 };
 for(const [id,days] of [['week',7],['long',30],['max',60]])$(id).onclick=()=>{
  $('hours').value=days*24;$('step').value=days===7?120:days===30?300:450;syncEnd();edited();
 };
 function syncEnd(){
  const start=Date.parse($('utc').value+'Z'),hours=$('hours').valueAsNumber;
  if(!Number.isFinite(start+hours)||hours<0||hours>1440)return;
  $('end').value=new Date(start+Math.round(hours*3600000)).toISOString().slice(0,19);
 }
 $('end').oninput=()=>{
  const dt=Date.parse($('end').value+'Z')-Date.parse($('utc').value+'Z');
  if(!Number.isFinite(dt))return;
  const hours=dt/3600000;$('hours').value=hours;
  if(hours>0&&hours<=1440)$('step').value=Math.max(+$('step').value,Math.ceil(hours*.3));
 };

 function archive(){
  const value=$('source').value,active=value.startsWith('spice-'),lro=value==='spice-lro';
  $('fleet').hidden=!joint();networkView.sync();
  for(const k of ['lat','lon','height','mask'])(joint()?$('station'):$('orbits')).append($(k).parentElement);
  $('preset').hidden=$('month').hidden=joint();
  $('archive').hidden=!active;$('end').disabled=!active;$('end').required=active;$('prn').readOnly=active;
  if(joint()){$('prn').readOnly=false;syncMembers();syncEnd();return;}
  if(!active){$('utc').removeAttribute('min');$('utc').removeAttribute('max');return;}
  $('prn').value=1;
  $('utc').min=(lro?'2010-01-02':'2012-03-02')+'T00:00';
  $('utc').max=(lro?'2026-09-14':'2012-12-17')+'T00:00';
  $('end').min=$('utc').min;$('end').max=$('utc').max;syncEnd();
  text('dates',(lro?'2 Jan 2010 to 14 Sep 2026':'2 Mar to 17 Dec 2012')+' UTC. End by 00:00 on the last date. ID 1 follows the selected orbit.');
 }
 function sourceInfo(){
  archive();$('window').hidden=$('source').value!=='grail';
  $('field').disabled=!$('harmonics').checked;
  $('drop').hidden=!samples;
  text('fileinfo',samples?samples.length+' observations · '+stamp(samples[0][0])+' – '+stamp(samples.at(-1)[0]):'No receiver file attached.');
 }
 $('source').onchange=()=>{sourceInfo();if(joint()){
   const windows=Fleet.coverage(selected()),now=$('utc').value.slice(0,10);
   if(windows.length&&!windows.some(([a,b])=>now>=a&&now<b))$('utc').value=windows[0][0]+'T00:00';
   syncEnd();return;
  }if(!$('archive').hidden&&($('utc').value<$('utc').min||$('utc').value>=$('utc').max))$('utc').value='2012-04-01T00:00';syncEnd();};
 $('template').onclick=()=>EHTView.download('receiver-errors.csv','utc,time_error_ns,position_m\r\n','text/csv');
 $('attach').onclick=()=>$('file').click();
 $('file').onchange=async()=>{
  const file=$('file').files[0];$('file').value='';
  if(!file)return;
  try{
   if(file.size>100000)throw Error('Choose a CSV under 100 kB.');
   const next=AFSReference.parse(await file.text(),Date.parse($('utc').value+'Z'));
   samples=next;edited();sourceInfo();note('Check the mission interval and run again to compare observations.');
  }catch(e){note(e.message,true);}
 };
 $('drop').onclick=()=>{samples=null;edited();sourceInfo();};
 $('grail').onclick=$('preset').onclick=()=>{
  show();
  const p={...M.defaults,orbitSource:'grail',fieldModel:'grgm1200a',utc:AFSReference.epoch,
   hours:6,step:30,lat:-82,lon:170,loss:0,outage:5};
  fill(p);run(p);
 };
 function comparisons(p,s){
  const pane=$('comparisons'),plot=$('plot'),before=plot.value;
  const replay=p.orbitSource==='grail';
  text('provenance',(s.surface?'Receiver '+(p.surface.focus+1)+' · '+s.spice.station.name+' · sky, clock, orbit comparisons and top metrics · coral marks blocked links':s.spice?.joint?'Moonbase · '+Math.abs(p.lat)+'° '+(p.lat<0?'S':'N')+', '+Math.abs(p.lon)+'° '+(p.lon<0?'W':'E')+' · '+p.fleet.length+' archived links':s.spice?s.spice.mode+' · '+s.spice.targets[0].name+' + '+(p.count-1)+' simulated':replay?'NASA/JPL GRAIL A + B · '+(p.count-2)+' simulated':'Simulated orbits')+' · '+
   (!p.harmonics?'Spherical Moon':p.fieldModel==='grgm1200a'?'GRGM1200A · 180':p.fieldModel==='grgm900c'?'GRGM900C · 90':'GRGM900C · original'));
  pane.replaceChildren();plot.replaceChildren();showFlight(p,s.spice,pane);
  const networkPlot=networkView.show(p,output);
  const options=Object.keys(plots).filter(k=>(s.grail||!extraPlots.grail[k])&&(s.observations||!extraPlots.observations[k]));
  for(const name of options)plot.add(new Option(name,name));
  plot.value=networkPlot||(s.observations?Object.keys(extraPlots.observations)[0]:s.spice?flightPlots[0]:replay?Object.keys(extraPlots.grail)[0]:options.includes(before)?before:options[0]);
  $('pairs').hidden=!s.grail&&!s.observations;
  for(const type of ['observations','grail']){
   const r=s[type];if(!r)continue;
   const flight=type==='grail',box=add(pane,'section');
   add(box,'h3',flight?'GRAIL impact on simulated AFS':'Model vs. receiver');
   add(box,'p',flight?'Both solutions simulate AFS. Replay replaces the test clock with unsteered A−B drift on A and uses a coarser orbit for A. GRAIL did not broadcast AFS.':
    r.overlap+' of '+r.total+' records fall inside the mission. '+(r.overlap-r.matched)+' have no fix.');
   if(flight&&s.held.length){
    const control=add(box,'details');add(control,'summary','Check the orbit against '+s.held.length+' withheld JPL positions');
    add(control,'p','GRAIL A · '+fmt(s.orbit_rms_m)+' m RMS interpolation error. Every other 60 s position is withheld and compared with a four-point prediction from the remaining 120 s data. These checks are independent of station visibility.');
    add(control,'button','JPL comparison CSV').onclick=()=>csv('jpl-orbit-clock',s.held);
   }
   add(box,'strong',flight?r.matched+' of '+r.total+' epochs with A in the fix':r.matched+' paired observations');
   if(!r.matched){add(box,'p',flight?'No paired fixes. Try the six-hour preset for a station near the south pole.':'Check time overlap and satellite visibility.');continue;}
   const grid=add(box,'div');grid.className='hb-table';
   const table=add(grid,'table'),header=add(table,'tr');
   for(const c of ['Metric','Model RMS',flight?'Replay RMS':'Observed RMS','Mean Δ','RMS Δ','Peak |Δ|'])add(header,'th',c);
   for(const [k,label] of [['time_ns','Time · ns'],['position_m','3D · m']]){
    const tr=add(table,'tr');add(tr,'th',label);
    for(const key of ['sim_rms','reference_rms','bias','rmse','max_abs'])add(tr,'td',fmt(r[k][key],5));
   }
   const btn=add(box,'button','Inspect first pair');
   btn.onclick=()=>{stop();plot.value=Object.keys(extraPlots[type])[0];select(output.rows.findIndex(a=>a.position_m!=null&&(flight?a.grail_a_visible:a.measured_time_ns!=null)));};
  }
 }
 $('pairs').onclick=()=>{
  const rows=[];
  for(const a of output.rows){
   if(a.position_m==null)continue;
   for(const [source,time,pos] of [['receiver',a.measured_time_ns,a.measured_position_m],['grail_projection',a.grail_projected_time_ns,a.grail_projected_position_m]]){
    if(time==null||source==='grail_projection'&&!a.grail_a_visible)continue;
    rows.push({utc:utc(a.time_s),source,model_time_ns:a.time_error_ns,reference_time_ns:time,delta_time_ns:a.time_error_ns-time,
     model_position_m:a.position_m,reference_position_m:pos,delta_position_m:a.position_m-pos});
   }
  }
  if(rows.length)csv('comparisons',rows);else note('No matched fixes to export.',true);
 };
 for(const name of Object.keys(plots))$('plot').add(new Option(name,name));
 for(const [k,title] of Object.entries({...H.types,custom:'User defined'}))if(k!=='other')$('clock').add(new Option(title,k));
 const presets={
  duration:{hours:'Length · h',step:'Output · s',count:'Satellites',prn:'Track ID'},
  orbits:{lat:'Lat · °N',lon:'Lon · °E',height:'Site · km',mask:'Mask · °',planes:'Planes',alt:'Altitude · km',ecc:'Eccentricity',inc:'Inclination · °',phase:'Phase · °',unhealthy:'Unhealthy ID'},
  forces:{harmonics:'Lunar gravity harmonics',tides:'Earth & Sun tides'},
  corrections:{gravity:'Gravitational clock shift',motion:'Velocity time dilation',path:'Shapiro delay'},
  outages:{loss:'Loss at · h',outage:'Outage · h',repeat:'Repeat every · h'},
  osc:{rate:'Rate · ppb',aging:'Drift · ppb/day',jitter:'Noise σ · ns',recovery:'Recovery · s'},
  limits:{timeLimit:'Time limit · ns',positionLimit:'3D limit · m'}
 };
 for(const [group,items] of Object.entries(presets))for(const [k,title] of Object.entries(items)){
  const label=add($(group),'label',title),el=add(label,'input');el.id='msn-'+k;
  if(typeof M.defaults[k]==='boolean'){el.type='checkbox';label.className='check';label.prepend(el);}
  else{
   const [min,max,int]=M.bounds[k];Object.assign(el,{type:'number',min,max,step:int?'1':'any',title:min+' to '+max,required:true});
  }
 }
 let record=null,config=null,output=null,worker=null,index=0,timer=null,dirty=false;
 function show(){ $('panel').hidden=false;$('panel').scrollIntoView({block:'start'}); }
 function fill(p){
  $('polar-panel').hidden=p.surface?.model!=='polar-v1';
  networkView.fill(p.surface);
  record=p.record;
  for(const k of Object.keys(Fleet.names))$('member-'+k).checked=(p.fleet||Fleet.missions.first.keys).includes(k);
  samples=p.samples||null;$('import').open=!!samples;
  $('source').value=p.orbitSource||'synthetic';$('field').value=p.fieldModel||'legacy';
  for(const k in M.defaults){
   if(k==='record'||k==='revision')continue;
   if(k==='utc')$(k).value=new Date(p.utc).toISOString().slice(0,19);
   else if(typeof p[k]==='boolean')$(k).checked=p[k];else $(k).value=p[k];
  }
  sourceInfo();$('profile').hidden=!!record;$('log').hidden=!record;
  for(const el of $('profile').querySelectorAll('input,select'))el.disabled=!!record;
  text('origin',record?record.label+' · '+record.source+' · reduced trace · '+fmt((record.n-1)*record.dt,10)+' s available':'');
 }
 function read(){
  const p={...M.defaults,record,orbitSource:$('source').value,fieldModel:$('field').value,samples};
  for(const [k,v] of Object.entries(M.defaults)){
   if(k==='record'||k==='revision')continue;
   p[k]=k==='utc'?Date.parse($(k).value+'Z'):typeof v==='boolean'?$(k).checked:typeof v==='number'?$(k).valueAsNumber:$(k).value;
  }
  if(joint())p.fleet=selected();
  networkView.read(p);
  return M.validate(p);
 }
 function stop(){clearInterval(timer);timer=null;text('play','Play');}
 function busy(yes){$('progress').hidden=$('cancel').hidden=!yes;$('run').disabled=yes;}
 function cancel(){worker?.terminate();worker=null;busy(false);stop();}
 function edited(){
  cancel();dirty=true;note(config?'Settings changed. Run again to update the displayed and saved results.':'Run the mission to calculate changing geometry and timing.',!!config);
 }
 $('count').oninput=()=>{if(joint())syncMembers();};
 $('utc').oninput=$('hours').oninput=syncEnd;
 $('harmonics').onchange=sourceInfo;
 $('form').oninput=edited;
 $('clock').onchange=()=>{
  const profile=H.profiles[$('clock').value];
  if(profile)['rate','aging','jitter','recovery'].forEach((k,i)=>$(k).value=profile[i]);
 };
 $('osc').oninput=()=>$('clock').value='custom';
 $('month').onclick=()=>{
  const m=model(),p={...M.defaults,lat:m.lat,lon:m.lon,height:m.height,mask:m.mask,hours:720,step:300,outage:12,repeat:24};
  fill(p);$('form').requestSubmit();
 };
 $('default').onclick=()=>{fill(M.defaults);edited();};
 $('detach').onclick=()=>{record=null;$('profile').hidden=false;$('log').hidden=true;for(const e of $('profile').querySelectorAll('input,select'))e.disabled=false;edited();};
 $('site').onclick=()=>{const m=model();for(const key of ['lat','lon','height','mask'])$(key).value=m[key];edited();};
 function run(p){
  cancel();M.validate(p);dirty=false;busy(true);$('progress').value=0;
  note('Propagating '+p.count+' orbits…');
  const w=worker=new Worker('afs-mission-worker.js');
  function fail(msg){cancel();note(msg+(config?' Previous results retained.':''),true);}
  w.onerror=()=>{if(worker===w)fail('Mission calculation failed.');};
  w.onmessage=({data})=>{
   if(worker!==w)return;
   if(data.error)return fail(data.error);
   if(data.status){note(data.status);return;}
   if(data.progress!=null){$('progress').value=data.progress;return;}
   cancel();config=p;output=data.result;
   const {rows,summary:s}=output;
   if(s.spice)config={...p,spiceCache:s.spice.mode==='Bundled CSPICE week'?'week':'naif'};
   comparisons(p,s);
   if(p.surface?.model==='polar-v1'){
    const grid=AFSTerrain.model(p.surface),id=s.surface.routes.findIndex(Boolean),r=p.surface.sites[id];
    networkView.drawRoute($('overview'),r,p.surface.plan,s.surface.routes[id].path,grid);
    const cells=AFSRoutes.hazards(grid,0,p.surface.plan);
    $('cellcsv').onclick=()=>networkView.cells(grid,cells);
    text('area-info',grid.polar.area.span+' m between edge cell centers · '+(grid.polar.raw.sources.length-1)+' image products · '+grid.polar.detection.missing_count+' of '+cells.length+' cells unavailable · '+fmt(100*cells.filter(c=>!c.blocked).length/cells.length,4)+'% pass screening.');
    text('fetching','Rover '+(id+1)+' · mint planned route · dashed direct line');
   }
   $('output').hidden=false;$('slider').max=rows.length-1;
   text('label',p.hours.toLocaleString(undefined,{maximumFractionDigits:4})+' h · '+p.count+' satellites · '+p.planes+' planes');
   text('clockinfo',(p.record?p.record.label+' · '+p.record.source:(H.types[p.clock]||'Custom')+' · simulated')+' · '+({transmitter:'ID '+p.prn,receiver:'receiver',shared:'all transmitters'})[p.role]);
   $('metrics').replaceChildren();
   for(const [name,val] of [['Fix coverage',fmt(s.coverage_pct,4)+'%'],['3D RMS',fmt(s.rms_position_m)+' m'],['Time RMS',fmt(s.rms_time_error_ns)+' ns'],['Within both limits',fmt(s.within_pct,4)+'%']])add(add($('metrics'),'div',name),'strong',val);
   text('coverage','Tracked ID '+p.prn+' in use '+fmt(s.tracked_pct,4)+'% · longest gap '+fmt(s.longest_gap_s/60)+' min · holdover '+fmt(s.holdover_s/3600)+' h. 3D RMS without relativistic corrections '+fmt(s.rms_no_corrections_m)+' m · with all corrections '+fmt(s.rms_all_corrections_m)+' m. Time RMS without corrections '+fmt(s.rms_no_corrections_ns)+' ns · with all '+fmt(s.rms_all_corrections_ns)+' ns. Limits '+p.timeLimit+' ns and '+p.positionLimit+' m.');
   text('span',rows.length.toLocaleString()+' epochs');
   $('peak').disabled=!s.fixes;
   note(!s.fixes?'No position fixes. Check constellation size, mask and station latitude.':'',!s.fixes);
   const first=s.surface?0:s.spice?.joint?rows.findIndex(r=>r.archived_links===s.spice.max_archived_links&&r.position_m!=null):s.observations?rows.findIndex(r=>r.measured_time_ns!=null&&r.position_m!=null):s.grail?rows.findIndex(r=>r.grail_a_visible&&r.position_m!=null):rows.findIndex(r=>r.phase==='holdover'&&r.tracked&&r.position_m!=null&&Math.abs(r.clock_input_ns)>1);
   select(first<0?0:first);
  };
  if(p.surface?.model==='polar-v1'){
   const raster=AFSTerrain.model(p.surface).polar.raw;
   if(!raster){cancel();loadPolar(p);return;}
   w.postMessage({...p,polarRaster:raster});
  }else w.postMessage(p);
 }
 $('form').onsubmit=e=>{e.preventDefault();try{run(read());}catch(err){note(err.message,true);}};
 $('open').onclick=()=>{show();if(!config&&!worker&&!dirty){const m=model();const p={...M.defaults,lat:m.lat,lon:m.lon,height:m.height,mask:m.mask};fill(p);$('form').requestSubmit();}};
 $('hide').onclick=()=>{stop();$('panel').hidden=true;};
 $('cancel').onclick=()=>{cancel();dirty=true;note('Calculation canceled.');};
 $('clear').onclick=()=>{restore();show();note('Mission detached from the current study.');};
 $('use').onclick=()=>{
  show();
  try{
   const s=study(),r=s?.runs[+document.getElementById('hc-focus').value],t=r?.timing,a=s?.impact;
   if(!t||!a)throw Error('Select a clock trace in the stability lab first.');
   const {lat,lon,height,mask,unhealthy}=a.model;
   const length=Math.min((r.n-1)*r.dt,1440*3600);
   if(length<1)throw Error('Use at least one second of recorded data.');
   const rec={label:r.radio+' / '+r.clock,source:r.source,trace:t.trace,start:t.start,end:t.end,relock:t.relock,n:r.n,dt:r.dt};
   const epoch=Math.floor(Date.parse(r.utc)/1000)*1000;
   const utc=r.source!=='demo'&&epoch>=M.bounds.utc[0]&&epoch<=M.bounds.utc[1]?epoch:M.defaults.utc;
   const p={...M.defaults,utc,lat,lon,height,mask,unhealthy,record:rec,role:a.role,prn:a.prn||1,
    timeLimit:a.time_ns,positionLimit:a.position_m,hours:length/3600,step:Math.max(1,Math.ceil(length/2200))};
   fill(p);run(p);
  }catch(e){note(e.message,true);}
 };

 const colors=[mint,gold,blue,'#ff9fd5','#c6f78b','#ff9582'];
 const networkView=AFSTerrainView({$,add,fmt,edited,joint,plots,colors,csv,utc:t=>utc(t),select,stop});
 function surface(id){
  const canvas=$(id),w=canvas.clientWidth,h=canvas.clientHeight,d=Math.min(devicePixelRatio||1,2);
  if(!w||!h)return null;
  if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);}
  const c=canvas.getContext('2d');c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,w,h);
  c.font='12px system-ui';c.textBaseline='middle';c.fillStyle=dim;
  return {c,w,h};
 }
 const hours=t=>t/3600;
 function timeline(){
  const ctx=surface('graph');if(!ctx)return;
  const {w,h,c}=ctx,{rows}=output,lines=plots[$('plot').value];
  let lo=Infinity,hi=-Infinity;
  for(const [k,,scale=1] of lines)for(const r of rows)if(Number.isFinite(r[k])){lo=Math.min(lo,r[k]*scale);hi=Math.max(hi,r[k]*scale);}
  if(!Number.isFinite(lo)){lo=0;hi=1;}else if(lo===hi){lo--;hi++;}
  const x=t=>72+(w-86)*hours(t)/config.hours,y=v=>h-32-(h-52)*(v-lo)/(hi-lo);
  for(let i=0;i<rows.length-1;i++){
   const a=rows[i],l=x(a.time_s),width=x(rows[i+1].time_s)-l;
   if(a.phase==='holdover'){c.fillStyle='#ffc16e20';c.fillRect(l,12,width,h-38);}
   if(a.position_m==null){c.fillStyle='#ff7e9430';c.fillRect(l,12,width,h-38);}
  }
  c.fillStyle=dim;c.textAlign='right';
  for(let j=0;j<=4;j++){
   const v=lo+(hi-lo)*j/4;
   c.fillStyle='#263d56';c.fillRect(72,y(v),w-86,1);
   c.fillStyle=dim;c.fillText(fmt(v,4),67,y(v),65);
  }
  const div=w<450?2:5,unit=config.hours<1?'s':'h';
  for(let j=0;j<=div;j++){
   c.textAlign=j===div?'right':j===0?'left':'center';
   const t=j*config.hours*3600/div;
   c.fillText(fmt(unit==='s'?t:hours(t),4)+' '+unit,x(t),h-12);
  }
  for(let j=lines.length-1;j>=0;j--){
   const [k,,scale=1]=lines[j];c.beginPath();c.lineWidth=1.6;c.strokeStyle=colors[j];
   let drawing=false;
   for(const r of rows){
    if(!Number.isFinite(r[k])){drawing=false;continue;}
    const a=x(r.time_s),b=y(r[k]*scale);
    if(k.startsWith('measured_')||k.startsWith('delta_')){c.fillStyle=colors[j];c.fillRect(a-2,b-2,4,4);continue;}
    if(drawing)c.lineTo(a,b);else{c.moveTo(a,b);c.lineTo(a+.55,b);}
    drawing=true;
   }
   c.stroke();
  }
  const a=rows[index],now=x(a.time_s);
  c.fillStyle='#edfaff99';c.fillRect(now,10,1,h-36);
  $('legend').replaceChildren();
  lines.forEach(([k,label,scale=1],j)=>{
   add($('legend'),'span',label+' '+fmt(a[k]==null?null:a[k]*scale,7)).style.color=colors[j];
   if(a[k]!=null){c.beginPath();c.arc(now,y(a[k]*scale),3,0,2*Math.PI);c.fillStyle=colors[j];c.fill();}
  });
  add($('legend'),'span','Holdover').className='hold';
  add($('legend'),'span',config.surface?'No fix · '+(config.surface.focus+1):'No fix').className='gap';
 }
 function links(){
  const data=[],n=M.skyKeys.length;
  for(let i=0;i<config.count;i++){
   const start=(index*config.count+i)*n,a={id:i+1};
   M.skyKeys.forEach((k,j)=>a[k]=output.sky[start+j]);
   if(config.fleet)a.spacecraft=missionNames[config.fleet[i]]||'Simulated relay';
   a.used=!!a.used;
   if(config.surface)a.blocked=!!a.blocked;
   else {delete a.blocked;delete a.horizon_deg;}
   data.push(a);
  }
  return data;
 }
 function drawSky(data){
  const ctx=surface('sky');if(!ctx)return;
  const {w,h,c}=ctx,u=w/2,v=h/2,R=Math.min(u,v)-20;
  if(R<2)return;
  c.textAlign='center';c.strokeStyle='#334f69';c.lineWidth=1;
  const ring=r=>{c.beginPath();c.arc(u,v,r,0,Math.PI*2);c.stroke();};
  for(const r of [1,2/3,1/3])ring(R*r);
  c.beginPath();c.moveTo(u-R,v);c.lineTo(u+R,v);c.moveTo(u,v-R);c.lineTo(u,v+R);c.stroke();
  c.fillText('N',u,v-R-12);c.fillText('S',u,v+R+12);c.fillText('E',u+R+12,v);c.fillText('W',u-R-12,v);
  c.setLineDash([3,3]);c.strokeStyle=dim;ring(R*(1-config.mask/90));c.setLineDash([]);
  for(const a of [...data].sort((a,b)=>(a.id===config.prn)-(b.id===config.prn))){
   if(a.el<0)continue;
   const r=R*(1-a.el/90),ang=a.az*Math.PI/180;
   const x=u+Math.sin(ang)*r,y=v-Math.cos(ang)*r;
   c.beginPath();c.arc(x,y,9,0,2*Math.PI);
   c.fillStyle=a.used?mint:a.blocked?'#ff9582':'#798a9e';c.fill();
   if(a.id===config.prn){c.strokeStyle=gold;c.lineWidth=2.5;c.stroke();}
   c.fillStyle='#071427';c.font='bold 10px system-ui';c.fillText(a.id,x,y);
  }
 }
 function table(data){
  const el=$('table');if(!el.parentElement.open)return;
  el.replaceChildren();const t=add(el,'table'),head=add(t,'tr');
  for(const k of Object.keys(data[0]))add(head,'th',k);
  for(const a of data){
   const row=add(t,'tr');
   for(const v of Object.values(a))add(row,'td',typeof v==='string'?v:typeof v==='boolean'?v?'Yes':'No':fmt(v,7));
  }
 }
 function select(i){
  if(!output)return;
  index=Math.min(output.rows.length-1,Math.max(0,i));$('slider').value=index;
  const a=output.rows[index],data=links();
  text('time',stamp(config.utc+a.time_s*1000));
  networkView.update(a,$('time').textContent);
  text('phase',a.phase+' · '+(a.position_m==null?'No fix':a.clock_exceeded||a.position_exceeded?'Outside limits':'Within limits'));
  $('reading').replaceChildren();
  for(const [label,value] of [
   ['Healthy links',a.visible+' / '+config.count],['PDOP',fmt(a.pdop)],
   ['3D error · m',fmt(a.position_m)],['Time error · ns',fmt(a.time_error_ns)],
   ['Clock input · ns',fmt(a.clock_input_ns)],['ID '+config.prn,a.tracked?'In use':a.elevation_deg<0?'Below horizon':'Excluded'],
   ['Elevation · °',fmt(a.elevation_deg)],['Doppler · Hz',fmt(a.doppler_hz)],
   ['Gravity · ns',fmt(a.gravity_ns)],['Velocity · ns',fmt(a.motion_ns)]
  ])add(add($('reading'),'div',label),'strong',value);
  if(config.fleet){
   const holder=$('live');holder.replaceChildren();
   for(const sat of data.slice(0,config.fleet.length)){
    const card=add(holder,'div');card.className=sat.used?'in-view':'';
    add(card,'strong',sat.id+' · '+sat.spacecraft);
    add(card,'span',fmt(sat.el,4)+'° · '+fmt(sat.altitude_km,5)+' km · '+(sat.used?'In use':sat.blocked?'Terrain blocked':sat.el<0?'Below horizon':'Excluded'));
   }
  }
  $('live').hidden=!config.fleet;
  timeline();drawSky(data);table(data);
 }
 $('table').parentElement.ontoggle=()=>{if(output)table(links());};
 const resize=new ResizeObserver(()=>{if(output&&!$('panel').hidden){timeline();drawSky(links());}});
 resize.observe($('graph'));resize.observe($('sky'));
 $('slider').oninput=()=>{stop();select(+$('slider').value);};
 $('plot').onchange=()=>{if(output)timeline();};
 $('graph').onclick=e=>{
  stop();const t=(e.offsetX-72)/($('graph').clientWidth-86)*config.hours*3600;
  const r=output.rows;select(r.reduce((best,a,i)=>Math.abs(a.time_s-t)<Math.abs(r[best].time_s-t)?i:best,0));
 };
 $('peak').onclick=()=>{stop();select(output.rows.findIndex(r=>r.position_m===output.summary.peak_position_m));};
 $('play').onclick=()=>{
  if(timer)return stop();
  if(index===output.rows.length-1)select(0);
  text('play','Pause');
  timer=setInterval(()=>{select(index+Math.max(1,Math.floor(output.rows.length/500)));if(index===output.rows.length-1)stop();},80);
 };
 function csv(name,rows){
  const keys=Object.keys(rows[0]);
  EHTView.download('afs-mission-'+name+'.csv',[keys.join(','),...rows.map(r=>keys.map(k=>Number.isNaN(r[k])?'':r[k]).join(','))].join('\r\n'),'text/csv');
 }
 const utc=t=>new Date(config.utc+Math.round(t*1000)).toISOString();
 $('csv').onclick=()=>csv('timeline',output.rows.map(r=>({utc:utc(r.time_s),...r})));
 $('epoch').onclick=()=>csv('satellites',links().map(a=>({utc:utc(output.rows[index].time_s),...a})));
 $('json').onclick=()=>EHTView.download('afs-mission.json',JSON.stringify({format:'afs-mission-results-1',config,summary:output.summary,rows:output.rows}),'application/json');
 $('save').onclick=()=>tx('save').click();
 $('share').onclick=()=>{tx('share').click();if(!Accounts.data||!Accounts.share)note(tx('status').textContent,true);};
 function restore(p){
  cancel();output=config=null;dirty=false;note();$('output').hidden=true;$('panel').hidden=!p;
  if(p?.surface?.model==='polar-v1'){config=structuredClone(p);loadPolar(config);return;}
  fill(p||M.defaults);
  if(p){config=structuredClone(p);run(config);}
 }
 fill(M.defaults);
 return {snapshot:()=>config?{mission:config}:{},summary:()=>config?'Lunar mission '+(config.orbitSource?.startsWith('spice-')?'SPICE '+(config.fleet?'Moonbase '+(config.surface?config.surface.sites.length+' receivers · ':'')+config.fleet.length+' spacecraft':config.orbitSource==='spice-all'?'comparison':missionNames[config.orbitSource.slice(6)])+' · ':'')+fmt(config.hours)+' h · '+config.count+' satellites'+(output?' · '+fmt(output.summary.coverage_pct,4)+'% fix coverage':'' ):'',restore};
}
