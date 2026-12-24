'use strict';
function CorridorView(){
 const C=AFSCorridor,$=k=>document.getElementById('cr-'+k),text=(k,v)=>$(k).textContent=v;
 const mint='#7ff4db',gold='#ffc574',lilac='#bba4ff',fmt=(v,d=2)=>Number.isFinite(v)?v.toFixed(d):'—';
 const plots={
  'Gravity rate · ps/day':[['local_rate_ps_day','Potential vs departure']],
  'Proper time · ps':[['proper_vs_start_ps','Net'],['rover_vs_start_ps','Gravity'],['motion_vs_start_ps','Motion']],
  'Fixed potential · ps':[['frozen_clock_delta_ps','Fitted clock bias change']],
  'ID 1 acceleration · µm/s²':[['id1_minus_point_mass_um_s2','Magnitude minus point mass']],
  'Surface gravity · m/s²':[['surface_g_m_s2','Acceleration']],
  'Gravity clock · ps':[['rover_vs_start_ps','Rover minus stationary clock']],
  'Potential · J/kg':[['delta_potential_J_kg','Relative to departure']],
  'AFS timing · ns':[['clock_ns','Corrected'],['without_gravity_ns','Gravity off'],['uncorrected_ns','All off']],
  'Position error · m':[['position_m','Corrected'],['without_gravity_m','Gravity off'],['uncorrected_m','All off']],
  'Signal availability':[['links','Usable links'],['blocked','Terrain blocked']],
  'ID 1 Doppler · Hz':[['id1_doppler_hz','When visible']],
  'Height · m':[['terrain_m','LOLA']],
  'Battery · %':[['charge_pct','Charge']]
 };
 for(const k in plots)$('plot').add(new Option(k,k));
 const base=document.createElement('canvas'),map=$('map'),chart=$('chart');
 let worker,active=false,busy=false,config,result,grid,selected,index=0,marker,seq=0,delay,points={};
 const status=(t,warn=false)=>{text('status',t);$('status').classList.toggle('warn',warn);};
 const show=()=>{$('panel').hidden=false;$('panel').scrollIntoView({block:'start'});};
 const Region=AFSRegion,regional=()=>+$('region').value===2;
 let overview,picking='start',samples=null;
 const named=C.networks[2].sites.slice(0,9);
 const locationOf=k=>$(k).value==='custom'?points[k]:+$(k).value;
 function setPick(k){
  picking=k;
  for(const key of ['start','end'])$('set-'+key).setAttribute('aria-pressed',String(key===k));
 }
 function paint(){
  if(!regional())return;
  const c=$('globe').getContext('2d');
  c.clearRect(0,0,608,608);
  if(overview)c.putImageData(overview,0,0);
  const xy=([x,y])=>[304+x/1000,304-y/1000];
  const [a,b]=['start','end'].map(k=>xy(C.coords(locationOf(k))));
  c.strokeStyle='#8bd9ec55';c.lineWidth=1;
  for(const miles of [2,4,6,8,10]){
   c.beginPath();c.arc(304,304,Math.hypot(...Region.project(90-miles,0))/1000,0,2*Math.PI);c.stroke();
  }
  c.beginPath();c.moveTo(...a);c.lineTo(...b);c.strokeStyle='white';c.lineWidth=2;c.setLineDash([6,6]);c.stroke();c.setLineDash([]);
  c.textAlign='center';c.textBaseline='middle';c.font='bold 18px system-ui';
  const placed=[];
  for(const [i,k] of named.entries()){
   const [x,y]=xy(C.coords(k));
   let t=y;
   while(placed.some(([u,v])=>Math.hypot(x-u,t-v)<29))t+=30;
   placed.push([x,t]);c.beginPath();c.moveTo(x,y);c.lineTo(x,t);c.strokeStyle='#fff';c.stroke();
   c.beginPath();c.arc(x,t,13,0,Math.PI*2);c.fillStyle='#091829';c.fill();c.stroke();c.fillStyle='#fff';c.fillText(i+1,x,t);
  }
  for(const [point,color] of [[a,mint],[b,gold]]){
   c.beginPath();c.arc(...point,16,0,2*Math.PI);c.strokeStyle=color;c.lineWidth=4;c.stroke();
   if(!named.some(k=>{const [u,v]=xy(C.coords(k));return Math.hypot(u-point[0],v-point[1])<2;})){
    c.beginPath();c.arc(...point,5,0,2*Math.PI);c.fillStyle=color;c.fill();
   }
  }
  text('span','Mint start · Gold finish · '+fmt(Math.hypot(a[0]-b[0],a[1]-b[1]),1)+' km projected separation. The dashed line is a reference.');
 }
 async function backdrop(){
  if(!overview)try{
   const atlas=await (await fetch('/polar-region.json')).json();
   const image=await (await Region.reader(atlas)).read('overview');
   overview=new ImageData(608,608);
   image.forEach((v,i)=>{
    if(Math.hypot(i%608-303.5,Math.floor(i/608)-303.5)>304)return;
    const a=i*4;overview.data[a]=v*.84+10;overview.data[a+1]=v*.9+15;overview.data[a+2]=v+26;overview.data[a+3]=255;
   });
  }catch{status('Overview image unavailable. Coordinates and route tiles can still be used.',true);}
  paint();
 }
 function applyCoordinate(k){
  const ll=Region.degrees(C.coords(locationOf(k)));
  $(''+k+'lat').value=Math.max(80,ll[0]).toFixed(6);
  $(k+'lon').value=ll[1].toFixed(6);
 }
 for(const k of ['start','end']){
  $('set-'+k).onclick=()=>setPick(k);
  $(k).onchange=()=>{if(regional()){applyCoordinate(k);paint();}};
  for(const field of ['lat','lon'])$(k+field).oninput=()=>{
   try{
    const point=Region.project($(k+'lat').valueAsNumber,$(k+'lon').valueAsNumber);
    setPoint(k,point);paint();
   }catch{text('span','Check latitude 80–90° S and longitude −180–180° E.');}
  };
 }
 function place(k){
  setPoint(picking,k);applyCoordinate(picking);edited();paint();setPick(picking==='start'?'end':'start');
 }
 for(const [i,k] of named.entries()){
  const b=document.createElement('button');b.textContent=(i+1)+' · '+C.label(k);b.type='button';b.onclick=()=>place(k);$('legend').append(b);
 }
 $('globe').onclick=e=>{
  const b=$('globe').getBoundingClientRect(),a=Math.round(((e.clientX-b.left)/b.width-.5)*608000),y=Math.round((.5-(e.clientY-b.top)/b.height)*608000);
  if(!Region.valid([a,y]))return status('Pick a point inside the 80°S boundary.',true);
  const key=named.find(i=>{const [x,v]=C.coords(i);return Math.hypot(a-x,y-v)<9000;});
  place(key??[a,y]);
 };
 function regionalSetup(){
  const active=regional();
  $('cap').hidden=!active;$('rough').max=active?150:10;
  $('auto').parentElement.hidden=$('pin').parentElement.hidden=active;
  for(const k of ['start','end']){
   if(active)applyCoordinate(k);
   for(const f of ['lat','lon']){
    $(k+f).required=active;
    if(!active)$(k+f).value='';
   }
  }
  text('imagery',active?'LROC WAC · 100 m':'1 m imagery');text('across',active?'30 km across':'300 m across');
  if(active){setPick('start');backdrop();}
 }
 const missionDefaults=()=>({...C.defaults,region:2,start:6,end:11,speed:3,rough:25,capacity:15000});
 $('all').onclick=()=>{
  show();if(regional()&&(busy||result))return;
  stop();const p=missionDefaults();controls(p);run(p);
 };
 function science(){
  const a=selected.impact;
  text('impact','Peak gravity-only offset from a stationary departure clock · '+fmt(a.peak_gravity_ps/1000,4)+' ns. That is '+fmt(a.peak_gravity_ps*.299792458,2)+' mm of equivalent one-way range. With the same offset on every link, the four-state solution absorbs it as clock bias. '+(a.peak_position_change_m==null?'No position fix for comparison.':'Largest fitted position change · '+a.peak_position_change_m.toExponential(2)+' m, including numerical noise.'));
  text('correlation','Potential difference vs corrected clock error · Pearson r = '+fmt(a.model_r,3)+' across '+a.model_n+' valid waypoints. Shared geometry, terrain, elapsed time and noise can affect this association. Samples are correlated in time. Longest sampling interval · '+fmt(a.max_interval_s,0)+' s. Shorter outages may be missed.');
  $('difference').disabled=!a.matches.length;$('detach').disabled=!samples;
  text('fit',samples?a.matches.length+' of '+samples.length+' rows matched. Observed minus simulated RMS · '+fmt(a.clock_residual_rms_ns,3)+' ns and '+fmt(a.position_residual_rms_m,3)+' m. Residual time vs potential · r = '+fmt(a.residual_r,3)+'. A dash indicates insufficient variation or overlap.':'No observations attached. Results above are simulated.');
 }
 function updateLog(data){
  samples=data;if(data)config.samples=data;else delete config.samples;
  for(const opt of result.options)opt.impact=AFSImpact.analyze(opt.rows,data||[]);
  science();
 }
 $('observe').onchange=async()=>{
  const f=$('observe').files[0],current=config;if(!f)return;
  try{
   if(f.size>200000)throw Error('Use up to 600 rows in a file smaller than 200 kB.');
   const data=AFSReference.parse(await f.text(),current.utc);
   if(current!==config)return;
   if(!result.options.some(o=>data.some(([t])=>t>=config.utc&&t<=Date.parse(o.rows.at(-1).utc))))throw Error('No observations overlap either route.');
   updateLog(data);
  }catch(e){text('fit',e.message+(samples?' Previous measurements retained.':''));}
  finally{$('observe').value='';}
 };
 $('detach').onclick=()=>updateLog(null);
 $('difference').onclick=()=>{
  const rows=selected.impact.matches,keys=Object.keys(rows[0]);
  EHTView.download('mission-residuals.csv',[keys.join(','),...rows.map(r=>keys.map(k=>r[k]).join(','))].join('\r\n'),'text/csv');
 };
 $('example').onclick=()=>EHTView.download('observations.csv','utc,time_error_ns,position_m\r\n'+selected.rows.slice(0,3).map(r=>r.utc+',,').join('\r\n'),'text/csv');
 for(const b of $('connections').querySelectorAll('[data-lab]'))b.onclick=()=>document.getElementById(b.dataset.lab+'-mode').click();
 function controls(p){
  for(const k of ['region','mask','count','alt','priority','capacity','solar','speed','slope','rough'])$(k).value=p[k];
  $('flight').value=p.liveLro?2:+p.flight;$('utc').value=new Date(p.utc).toISOString().slice(0,16);
  for(const k of ['start','end']){
   $(k).replaceChildren();for(const i of C.networks[p.region].sites)$(k).add(new Option(C.label(i),i));
   setPoint(k,p[k]);
  }
  regionalSetup();
 }
 function setPoint(k,q){
  points[k]=q;
  $(k).querySelector('option[value="custom"]')?.remove();
  if(Array.isArray(q))$(k).add(new Option(C.label(q),'custom'));
  $(k).value=Array.isArray(q)?'custom':q;
 }
 function settings(){
  const p={...C.defaults,priority:$('priority').value,utc:Date.parse($('utc').value+'Z'),flight:!!+$('flight').value};
  for(const k of ['region','mask','count','alt','capacity','solar','speed','slope','rough'])p[k]=+$(k).value;
  for(const k of ['start','end'])p[k]=$(k).value==='custom'?points[k]:+$(k).value;
  if(+$('flight').value===2)p.liveLro=true;
  return C.validate(p);
 }
 function lock(v){
  busy=v;for(const el of $('form').elements)el.disabled=v&&el!==$('cancel');
  $('cap').inert=v;$('cancel').hidden=!v;$('pin').disabled=v;
 }
 function clear(){
  selected=result=config=null;$('results').hidden=true;active=false;
  clearTimeout(delay);seq++;text('storage','');
 }
 function stop(){
  worker?.terminate();worker=null;lock(false);clear();grid=null;
 }
 function run(p){
  try{
   C.validate(p);clear();lock(true);status('Reading the verified tile index…');
   if(!worker){
    worker=new Worker('afs-corridor-worker.js');
    worker.onmessage=receive;
    worker.onerror=()=>{stop();status('The route worker stopped. Reload the study and retry.',true);};
   }
   worker.postMessage({action:'plan',config:p});
  }catch(e){lock(false);status(e.message,true);}
 }
 function receive({data:d}){
  if(d.storage){text('storage',d.storage);return;}
  if(d.status){status(d.status);return;}
  if(d.pinned){text('storage','');lock(false);status('Full-resolution images cached on this device.');return;}
  if(d.action==='fine'||d.fine!==undefined){
   if(d.seq!==seq)return;
   $('fine').disabled=false;
   const r=selected?.rows[index],g=r&&Math.hypot(marker[0]-r.grid_x_m,marker[1]-r.grid_y_m)<1?r.surface_g_m_s2:1.62;
   text('resolution',d.error||('10 m grid · '+fmt(d.fine,2)+' m. 80 m grid · '+fmt(d.base,2)+' m. At g ≈ '+fmt(g,3)+' m/s² the height difference alone changes the predicted clock rate by about '+fmt((d.fine-d.base)*g*86400e12/299792458**2,3)+' ps/day. This check leaves the route unchanged.'));
   return;
  }
  if(d.error){
   if(d.action==='pin')text('storage','');
   if(d.action==='detail'){if(d.seq===seq)text('location','Image detail unavailable. Select the map to retry.');return;}
   lock(false);status(d.error,true);return;
  }
  if(d.pixels){
   if(d.seq!==seq)return;
   const c=$('close').getContext('2d'),img=c.createImageData(300,300);
   d.pixels.forEach((v,i)=>{const k=i*4;img.data[k]=img.data[k+1]=img.data[k+2]=v;img.data[k+3]=v?255:0;});
   c.putImageData(img,0,0);c.beginPath();c.arc(150,150,9,0,2*Math.PI);c.lineWidth=2;c.strokeStyle=mint;c.stroke();
   c.fillStyle='white';c.fillRect(14,280,50,3);c.font='bold 14px system-ui';c.fillText(regional()?'5 km':'50 m',14,273);
   return;
  }
  lock(false);grid=d.map;result=d.result;
  const {w,h,stats}=grid;
  base.width=w;base.height=h;
  const img=new ImageData(d.image,w,h);
  for(let i=0;i<img.data.length;i+=4)if(img.data[i+3]===125){
   img.data[i]=img.data[i]*.61+86;img.data[i+1]*=.44;img.data[i+2]*=.42;img.data[i+3]=255;
  }
  base.getContext('2d').putImageData(img,0,0);
  $('results').hidden=false;$('analysis').hidden=!!result.error;
  text('cache',stats.images+' image tiles · '+stats.dem+' terrain blocks · '+stats.hits+' reused from device cache · '+fmt(stats.bytes/1e6,1)+' MB retrieved on first load.');
  if(stats.hits+stats.stored<(regional()?stats.images:stats.images+stats.dem))text('storage','Device cache limited. Some tiles may need to be downloaded again.');
  text('pin','Cache 1 m imagery · '+Math.ceil(grid.bytes/1e6)+' MB');
  $('metrics').hidden=!!result.error;
  if(result.error){
   status(result.error,true);text('offset','Choose a different departure or arrival on the map, then plan again.');
   $('settings').open=true;inspect(...C.coords(settings().start));return;
  }
  config=result.config;samples=config.samples||null;active=true;
  $('route').replaceChildren();
  result.options.forEach((a,i)=>$('route').add(new Option((i?'':'Selected · ')+a.name+' · '+fmt(a.summary.distance_km)+' km',i)));
  text('offset','Start and finish are '+result.offsets.map(v=>fmt(v,1)+' m').join(' and ')+' from the requested points. '+(regional()?'Route screen · '+grid.step+' m. Gravity and horizon samples · 80 m. '+(grid.step===320?'Coarse terrain can conceal steep slopes. Native-grade detours · '+result.detours+'. ':'')+'Use detailed local surveys before judging traversability.':'Grid spacing is 1.92 km.'));
  status('Route comparison complete.');choose();
 }
 function cells(k,list){
  $(k).replaceChildren();
  for(const [name,value] of list){
   const d=document.createElement('div'),s=document.createElement('strong');d.textContent=name;s.textContent=value;d.append(s);$(k).append(d);
  }
 }
 function choose(){
  selected=result.options[+$('route').value];const s=selected.summary;
  cells('metrics',[['Distance',fmt(s.distance_km)+' km'],['Travel time',fmt(s.hours,1)+' h'],['AFS fixes',fmt(s.coverage_pct,1)+'%'],['3D RMS',fmt(s.rms_m)+' m'],['Clock RMS',fmt(s.rms_ns)+' ns'],['Lowest charge',fmt(s.minimum_pct,1)+'%']]);
  $('time').max=selected.rows.length-1;
  $('risk').hidden=!selected.warnings.length;
  $('notes').classList.toggle('warn',s.minimum_pct<15||selected.warnings.length>0);
  if(selected.warnings.length)status(selected.warnings.length+' segments exceed the slope limit at native resolution. Timing projection only.',true);
  else status('Route comparison complete.');
  text('notes',(selected.warnings.length?selected.warnings.length+' grade flags. The native elevation check exceeds the route limit. ':'')+(s.minimum_pct<15?'Below the 15% reserve. This projected route needs a revised power plan. ':'')+'Longest fix gap · '+fmt(s.longest_gap_s,0)+' s. Clock RMS without gravitational correction · '+fmt(s.no_gravity_rms_ns)+' ns. Final gravity offset from departure clock · '+fmt(s.rover_vs_start_ps,1)+' ps.');
  science();select(0);automatic();
 }
 function automatic(){
  if(regional()||!worker||!selected||busy)return;
  text('storage','');
  worker.postMessage({action:'auto',route:$('auto').checked?+$('route').value:null});
 }
 $('auto').checked=!navigator.connection?.saveData;
 $('auto').onchange=automatic;
 function inspect(x,y){
  marker=[x,y];drawMap();clearTimeout(delay);const id=++seq;
  $('close').getContext('2d').clearRect(0,0,300,300);
  const [south,east]=Region.degrees([x,y]);
  $('fine').hidden=!regional()||south<83;$('fine').disabled=false;text('resolution','');
  text('location',fmt(south,5)+'° S · '+fmt(east,5)+'° E · grid '+Math.round(x)+', '+Math.round(y)+' m');
  delay=setTimeout(()=>worker?.postMessage({action:'detail',x,y,seq:id}),200);
 }
 function drawMap(){
  if(!grid||!result)return;
  const {left,top,w,h}=grid;
  const width=Math.max(320,map.clientWidth||560),height=width*h/w;
  map.width=2*width;map.height=2*height;
  const c=map.getContext('2d');c.scale(2,2);c.drawImage(base,0,0,width,height);
  const scale=width/(w*grid.step),xy=([x,y])=>[(x-left)*scale,(top-y)*scale];
  c.strokeStyle='#b3d3e52e';c.lineWidth=.8;c.beginPath();
  const span=regional()?(grid.step===320?76000:10000):1920;
  for(let i=0;i<w*grid.step;i+=span){c.moveTo(i*scale,0);c.lineTo(i*scale,height);}
  for(let j=0;j<h*grid.step;j+=span){c.moveTo(0,j*scale);c.lineTo(width,j*scale);}
  c.stroke();
  const layer=$('layer').value,s=selected?.summary;
  const legend={signal:'Mint · fix available   /   Gold · no fix',gravity:s?'Blue to gold · '+fmt(s.min_g,5)+' to '+fmt(s.max_g,5)+' m/s²':'Gravity',light:'Gold · sunlight   /   Blue · shadow',image:regional()?'WAC regional mosaic':'1 m imagery averaged over 10 m cells'};
  text('key',(s?legend[layer]+'   ·   ':'')+'Red · excluded   /   Dark · outside mosaic'+(selected?.warnings.length?'   /   Pink · grade flag':''));
  if(s&&layer!=='image'){
   let prev;
   for(const r of selected.rows){
    const p=xy([r.grid_x_m,r.grid_y_m]);
    if(prev){
     const v=(r.surface_g_m_s2-s.min_g)/(s.max_g-s.min_g||1);
     c.beginPath();c.moveTo(...prev);c.lineTo(...p);c.lineWidth=4;c.lineCap='round';
     c.strokeStyle=r.native_grade_flag?'#ff5384':layer==='signal'?(r.position_m==null?gold:mint):layer==='light'?(r.illuminated?gold:'#83a7ff'):'hsl('+(212-v*174)+' 96% 65%)';c.stroke();
    }
    prev=p;
   }
  }
  c.font='600 14px system-ui';
  for(const k of ['start','end']){
   const q=$(k).value==='custom'?points[k]:+$(k).value;
   const [u,v]=xy(C.coords(q)),name=Array.isArray(q)?(k==='start'?'Start':'Finish'):C.label(q);
   const l=c.measureText(name).width+16,a=Math.max(4,Math.min(width-l-4,u-l/2)),b=v>40?v-36:v+10;
   c.fillStyle='#071725';c.fillRect(a,b,l,25);c.fillStyle=k==='start'?mint:gold;c.fillText(name,a+8,b+17);
   c.beginPath();c.arc(u,v,5,0,Math.PI*2);c.fill();
  }
  if(marker){
   c.beginPath();c.arc(...xy(marker),7,0,Math.PI*2);c.strokeStyle='#071320';c.lineWidth=5;c.stroke();c.strokeStyle='white';c.lineWidth=2;c.stroke();
  }
  const bar=regional()?(w*grid.step>200000?50:w*grid.step>60000?10:2):1;
  c.fillStyle='#fff';c.fillRect(14,height-16,scale*1000*bar,2);c.fillText(bar+' km',14,height-22);
 }
 function plot(){
  if(!selected)return;
  const rows=selected.rows,series=plots[$('plot').value],w=Math.max(270,chart.clientWidth||600),h=195;
  chart.width=w*2;chart.height=h*2;
  const c=chart.getContext('2d');c.scale(2,2);c.font='13px system-ui';
  const values=series.flatMap(([k])=>rows.map(r=>r[k]).filter(Number.isFinite));
  if(!values.length){c.fillStyle='white';c.fillText('No usable observations',12,40);text('chartkey','');return;}
  let lo=Math.min(...values),hi=Math.max(...values);if(lo===hi){lo-=1;hi+=1;}
  const x=r=>78+(w-92)*r.distance_km/rows.at(-1).distance_km,y=v=>14+148*(hi-v)/(hi-lo);
  const digits=Math.max(0,Math.min(7,Math.ceil(-Math.log10(hi-lo))+1));
  for(let i=0;i<=4;i++){
   const v=lo+i*(hi-lo)/4;c.fillStyle='#203349';c.fillRect(78,y(v),w-92,1);c.fillStyle='#bdd2e4';c.fillText(fmt(v,digits),4,y(v)+4,71);
  }
  c.fillText('0 km',78,184);c.fillText(fmt(rows.at(-1).distance_km)+' km',w-83,184);
  $('chartkey').replaceChildren();
  series.forEach(([k,n],i)=>{
   const span=document.createElement('span');span.style.color=c.strokeStyle=[mint,gold,lilac][i];span.textContent=n+' · '+fmt(rows[index][k],Math.max(2,digits));$('chartkey').append(span);
   c.lineWidth=1.7;c.beginPath();let gap=true;
   for(const r of rows){
    if(r[k]==null){gap=true;continue;}
    if(gap)c.moveTo(x(r),y(r[k]));else c.lineTo(x(r),y(r[k]));gap=false;
   }
   c.stroke();
  });
  c.fillStyle='white';c.fillRect(x(rows[index]),10,1,155);
 }
 function select(i){
  index=i;$('time').value=i;const r=selected.rows[i];
  inspect(r.grid_x_m,r.grid_y_m);plot();
  text('invariant','At this waypoint ΔΦ/c² = '+(r.delta_potential_J_kg/299792458**2).toExponential(4)+'. That corresponds to '+fmt(r.local_rate_ps_day,2)+' ps per day if maintained. The comparisons below share physical concepts. They do not establish a measured correlation with exotic spacetimes.');
  text('stamp',fmt(r.distance_km)+' km   ·   '+r.utc.slice(0,19).replace('T',' ')+' UTC');
  cells('measures',[['Height',fmt(r.terrain_m,1)+' m'],['Gravity',fmt(r.surface_g_m_s2,6)+' m/s²'],['Clock vs start',fmt(r.rover_vs_start_ps,2)+' ps'],['AFS links',r.links+' / '+config.count],['Terrain blocked',r.blocked],['PDOP',fmt(r.pdop)],['Clock error',fmt(r.clock_ns)+' ns'],['3D error',fmt(r.position_m)+' m'],['Net vs start',fmt(r.proper_vs_start_ps,1)+' ps'],['Range equivalent',fmt(r.range_equivalent_mm,2)+' mm'],['ID 1 gravity',fmt(r.id1_acceleration_m_s2,6)+' m/s²'],['ID 1 altitude',fmt(r.id1_altitude_km,2)+' km'],['Battery',fmt(r.charge_pct,1)+'%'],['Solar input',fmt(r.panel_w,1)+' W']]);
  const table=$('signals');table.replaceChildren();
  const row=(values,tag)=>{const tr=table.insertRow();for(const v of values){const td=document.createElement(tag);td.textContent=v;tr.append(td);}};
  row(['ID','Link','Elevation °','Horizon °','Range km','Gravity ns','Velocity ns','Path ps','Doppler Hz'],'th');
  for(const [id,el,az,used,blocked,d,g,k,path,dop,horizon] of selected.links[i])row([id===1&&config.flight?'LRO':id,used?'Used':blocked?'Terrain':'Masked',fmt(el),fmt(horizon),fmt(d,1),fmt(g,3),fmt(k,3),fmt(path==null?null:path*1000,3),used?fmt(dop,1):'—'],'td');
 }
 function exportCSV(links){
  const rows=selected.rows,keys=Object.keys(rows[0]);
  const csv=links?[['utc','distance_km',...C.linkNames],...selected.links.flatMap((set,i)=>set.map(s=>[rows[i].utc,rows[i].distance_km,...s]))]:[keys,...rows.map(r=>keys.map(k=>r[k]))];
  EHTView.download(links?'traverse-afs.csv':'traverse-waypoints.csv',csv.map(v=>v.join(',')).join('\r\n'),'text/csv');
 }
 function edited(){
  if(!grid||!result)return;
  if(!regional())worker?.postMessage({action:'auto',route:null});text('storage','');selected=config=null;active=false;
  $('metrics').hidden=$('analysis').hidden=true;
  text('offset','Plan again to apply the new settings. The screening overlay still shows the previous limits.');
  status('Settings changed. Plan again to update the route.',true);drawMap();
 }
 map.onclick=e=>{
  if(busy||!grid)return;
  const b=map.getBoundingClientRect(),u=Math.floor((e.clientX-b.left)*grid.w/b.width),v=Math.floor((e.clientY-b.top)*grid.h/b.height);
  if(!base.getContext('2d').getImageData(u,v,1,1).data[3])return status('Choose a point inside the imaged corridor.',true);
  const x=grid.left+grid.step*(u+.5),y=grid.top-grid.step*(v+.5);
  if($('tool').value!=='inspect'){
   const k=$('tool').value;
   if(regional()&&!Region.valid([x,y]))return status('Pick inside 80° S.',true);
   setPoint(k,[x,y]);if(regional()){applyCoordinate(k);paint();}
   edited();$('tool').value='inspect';
  }
  inspect(x,y);
 };
 $('form').oninput=e=>{if(e.target!==$('region'))edited();};
 $('region').onchange=()=>{
  const region=+$('region').value,[start,end]=C.networks[region].sites;
  if(region===2){stop();const p=missionDefaults();controls(p);run(p);return;}
  const p={...C.defaults,region,start,end};
  for(const k of ['speed','slope','rough','mask','alt','count','capacity','solar'])if($(k).validity.valid)p[k]=+$(k).value;
  p.priority=$('priority').value;p.flight=!!+$('flight').value;
  if(+$('flight').value===2)p.liveLro=true;
  if(p.rough>10)p.rough=C.defaults.rough;
  p.utc=Date.parse($('utc').value+'Z')||p.utc;
  stop();controls(p);run(p);
 };
 $('form').onsubmit=e=>{e.preventDefault();try{run(settings());}catch(e){status(e.message,true);}};
 $('reverse').onclick=()=>{
  const read=k=>$(k).value==='custom'?points[k]:+$(k).value;
  const a=read('start'),b=read('end');setPoint('start',b);setPoint('end',a);if(regional()){applyCoordinate('start');applyCoordinate('end');paint();}edited();
 };
 $('time').oninput=()=>select(+$('time').value);
 $('route').onchange=choose;$('layer').onchange=drawMap;$('plot').onchange=plot;
 chart.onclick=e=>{
  const d=(e.offsetX-78)/(chart.clientWidth-92)*selected.summary.distance_km;
  select(selected.rows.reduce((j,r,i,a)=>Math.abs(r.distance_km-d)<Math.abs(a[j].distance_km-d)?i:j,0));
 };
 $('risk').onclick=()=>select(selected.warnings[0].waypoint);
 $('fine').onclick=()=>{
  $('fine').disabled=true;text('resolution','Retrieving the local 10 m terrain block…');
  worker.postMessage({action:'fine',seq,x:marker[0],y:marker[1]});
 };
 $('gap').onclick=()=>select(selected.rows.reduce((j,r,i,a)=>(r.pdop??Infinity)>(a[j].pdop??Infinity)?i:j,0));
 $('pin').onclick=()=>{lock(true);worker.postMessage({action:'pin'});};
 $('cancel').onclick=()=>{stop();status('Stopped. Verified cache entries were kept.');};
 $('csv').onclick=()=>exportCSV(false);$('links').onclick=()=>exportCSV(true);
 $('json').onclick=()=>EHTView.download('lunar-traverse.json',JSON.stringify({format:'moonbase-corridor-1',viewing:selected.name,...result}),'application/json');
 $('save').onclick=()=>document.getElementById('tx-save').click();
 $('share').onclick=()=>{if(!Accounts.data||!Accounts.share)return status('Sign in to share a study, or export its JSON.',true);document.getElementById('tx-share').click();};
 $('hide').onclick=()=>{$('panel').hidden=true;};
 $('open').onclick=()=>{show();if(!busy&&!result)try{run(settings());}catch(e){status(e.message,true);}};
 new ResizeObserver(()=>{if(!$('panel').hidden&&result){drawMap();plot();}}).observe($('panel'));
 function restore(p){
  stop();controls(p||C.defaults);$('panel').hidden=!p;if(p)run(p);
 }
 controls(C.defaults);
 return {restore,snapshot:()=>active?{corridor:config}:{},summary:()=>active?'Moonbase · '+C.label(config.start)+' to '+C.label(config.end)+' · '+fmt(result.options[0].summary.distance_km)+' km':''};
}
