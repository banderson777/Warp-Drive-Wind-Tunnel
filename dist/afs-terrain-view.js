'use strict';
function AFSTerrainView({$,add,fmt,edited,joint,plots,colors,csv,utc,select,stop}){
 const T=AFSTerrain,control=$('routes'),list=$('list'),focus=$('focus');
 const E=AFSTraverse;
 let area;
 for(const [k,title] of Object.entries({capacity:'Battery · Wh',initial:'Start · %',reserve:'Reserve · %',solar:'Panel · W',base:'Base · W',drive:'Drive · W'})){
  const input=add(add($('watts'),'label',title),'input'),[min,max]=E.bounds[k];
  Object.assign(input,{type:'number',id:'msn-pw-'+k,required:true,min,max,step:'any'});
 }
 const active=()=>joint()&&$('network').checked;
 function sync(){
  control.disabled=control.hidden=!active();
  for(const k of ['lat','lon','height']){
   $(k).parentElement.hidden=active();$(k).disabled=active();
  }
  $('pole').parentElement.hidden=$('landing').parentElement.nextElementSibling.hidden=$('site').hidden=active();
 }
 function refresh(){
  const old=focus.selectedIndex;
  focus.replaceChildren();
  [...list.children].forEach((el,i)=>{
   const name=(i+1)+' · '+(el.rover?'Rover':'Station')+' · '+gridModel().regions[el.region.selectedIndex].name;
   el.firstChild.textContent=name;focus.add(new Option(name,i));
   el.lastChild.disabled=list.children.length===1;
  });
  focus.selectedIndex=Math.max(0,Math.min(old,list.children.length-1));
  $('addbase').disabled=$('addrover').disabled=list.children.length>=6;
 }
 const controls=()=>({priority:$('priority').value,slope:$('slope').valueAsNumber,rough:$('rough').valueAsNumber,detour:$('detour').valueAsNumber,
  ...(gridModel().nac?{clearance:$('clearance').valueAsNumber}:{}),
  ...($('budget').checked?{power:Object.fromEntries(Object.keys(E.bounds).map(k=>[k,$('pw-'+k).valueAsNumber]))}:{})});
 const gridModel=()=>T.model({model:$('resolution').value,area});
 function refreshPlan(){
  const nac=gridModel().nac,enabled=nac||$('resolution').value==='lola-pa128-v1';
  $('auto').disabled=!enabled||nac;$('resolution').disabled=nac;$('budget').disabled=nac;
  $('margin').hidden=$('clearance').disabled=!nac;
  $('rough').min=nac ? .05:1;
  $('energy').hidden=$('energy').disabled=!$('budget').checked;
  $('switch').textContent=nac?'Load regional example':'Load NAC close-up';
  if(!enabled)$('auto').checked=false;
  const on=$('auto').checked;
  $('rules').hidden=$('rules').disabled=!on;
  $('analyze').textContent=on?'Plan & compare':'Compare receivers';
  for(const el of list.children)if(el.preview){
   el.preview.hidden=!on;
   if(el.open&&on)el.redraw();
  }
 }
 for(const key of ['resolution','auto','slope','rough','clearance','budget'])$(key).oninput=refreshPlan;
 function drawRoute(canvas,r,plan,path,grid=gridModel(),overlay=true){
  const cells=AFSRoutes.hazards(grid,r.region,plan);
  const c=canvas.getContext('2d'),{paper}=relief(r.region,grid);
  const n=grid.polar?.n||97,z=582/n;
  const xx=v=>291+z*v/grid.step,yy=v=>291-z*v/grid.step;
  if(grid.nac){
   const {pixels,low,high}=E.detect(grid,r.region);
   const width=grid.polar?.raw.width||388;
   const image=document.createElement('canvas');image.width=image.height=width;
   const ctx=image.getContext('2d'),raw=ctx.createImageData(width,width);
   for(let i=0;i<pixels.length;i++){
    const v=(pixels[i]-low)*255/(high-low);
    raw.data[4*i]=raw.data[4*i+1]=raw.data[4*i+2]=v;raw.data[4*i+3]=255;
   }
   ctx.putImageData(raw,0,0);c.drawImage(image,0,0,582,582);
  }else c.drawImage(paper,96,96,97,97,0,0,582,582);
  c.fillStyle='rgba(192,45,65,.68)';
  cells.forEach((s,i)=>{
   const missing=grid.polar?.detection.missing[i];if(!missing&&(!overlay||!s.blocked))return;
   c.fillStyle=missing?'#526173':'rgba(192,45,65,.6)';
   c.fillRect(i%n*z,(n-1-Math.floor(i/n))*z,z+.2,z+.2);
  });
  if(grid.nac&&overlay)for(const f of E.detect(grid,r.region).features){
   const x=xx(f.east_m/1000),y=yy(f.north_m/1000),d=z*f.radius_m/(grid.step*1000);
   c.beginPath();
   if(f.depth_m)c.arc(x,y,d,0,Math.PI*2);else {const a=grid.polar?3:5;c.rect(x-a,y-a,2*a,2*a);}
   c.strokeStyle='#0a1729';c.lineWidth=grid.polar?2.5:5;c.stroke();c.strokeStyle=f.depth_m?'#72caff':'#ffcf63';c.lineWidth=grid.polar?1.5:3;c.stroke();
  }
  c.lineCap='round';c.lineJoin='round';
  if(r.rover){
  c.setLineDash([11,10]);c.strokeStyle='#fff';c.lineWidth=4;
  c.beginPath();c.moveTo(xx(r.x),yy(r.y));c.lineTo(xx(r.endX),yy(r.endY));c.stroke();c.setLineDash([]);
  if(path){
   c.beginPath();for(const [x,y] of path)c.lineTo(xx(x),yy(y));
   c.strokeStyle='#062131';c.lineWidth=12;c.stroke();c.strokeStyle='#68ffce';c.lineWidth=6;c.stroke();
  }
  c.font='bold 22px system-ui';c.textAlign='center';c.textBaseline='middle';
  for(const [x,y,label,color] of [[r.x,r.y,'A','#92ffdf'],[r.endX,r.endY,'B','#ffd28d']]){
   const ax=Math.max(18,Math.min(564,xx(x))),ay=Math.max(18,Math.min(564,yy(y)));
   c.beginPath();c.arc(ax,ay,16,0,2*Math.PI);c.fillStyle=color;c.fill();c.strokeStyle='#061324';c.lineWidth=3;c.stroke();
   c.fillStyle='#061324';c.fillText(label,ax,ay);
  }
  }
  c.fillStyle='#081b2acd';c.fillRect(12,535,162,36);c.fillStyle='white';c.fillRect(24,551,grid.polar?z*10:72,4);c.fillText(grid.polar?'100 m':grid.nac?'24 m':'3 km',134,553);
 }
 function preview(el){
  const box=el.preview=add(el,'div'),mode=add(add(box,'label','Click map to set'),'select');
  mode.add(new Option('A · Start','A'));mode.add(new Option('B · Finish','B'));
  const canvas=add(box,'canvas');canvas.className='route-map';canvas.width=canvas.height=582;
  canvas.setAttribute('aria-label',gridModel().polar?'Choose polar grid endpoints, positive Y up.':'Choose endpoints, north up. Coral cells excluded. Use numeric fields for exact coordinates.');
  const status=add(box,'small','24 km across · north up');
  const field=name=>el.querySelector('[name="'+name+'"]');
  el.redraw=()=>{
   if(!el.open||box.hidden)return;
   const r={region:el.region.selectedIndex,rover:true};
   for(const k of ['x','y','endX','endY'])r[k]=field(k).valueAsNumber/(gridModel().nac?1000:1);
   if(![r.x,r.y,r.endX,r.endY].every(x=>Number.isFinite(x)&&Math.abs(x)<=(gridModel().polar?area.span/2000:48*gridModel().step)))return;
   drawRoute(canvas,r,controls());
   const c=AFSRoutes.hazards(gridModel(),r.region,controls());
   const a=AFSRoutes.model(gridModel()).inspect(AFSRoutes.track([[r.x,r.y],[r.endX,r.endY]]),c);
   status.textContent=(gridModel().polar?'Grid Y up':'North up')+' · direct '+(gridModel().nac?fmt(1000*a.distance_km,4)+' m':fmt(a.distance_km,4)+' km')+' · '+a.excluded_cells+' excluded cells';
  };
  mode.oninput=e=>e.stopPropagation();
  el.ontoggle=el.redraw;el.oninput=el.redraw;
  canvas.onclick=e=>{
   const rect=canvas.getBoundingClientRect(),start=mode.value==='A';
   const size=gridModel().polar?.n||97,center=(size-1)/2;
   const coord=(v,span)=>Math.min(center,Math.max(-center,Math.round((v/span-.5)*size)))*(gridModel().polar?10:gridModel().nac?2:.25);
   field(start?'x':'endX').value=coord(e.clientX-rect.left,rect.width);
   field(start?'y':'endY').value=-coord(e.clientY-rect.top,rect.height);
   mode.value=start?'B':'A';el.redraw();edited();
  };
 }
 function showPlans(p,s){
  $('plans').hidden=!s?.routes;$('paths').replaceChildren();
  if(!s?.routes)return;
  const plan=p.surface.plan,grid=T.model(p.surface),redraw=[];
  $('nac-info').hidden=$('evidence').hidden=!grid.nac;$('balance').hidden=!plan.power;
  $('overlay').checked=true;$('overlay').onchange=()=>redraw.forEach(draw=>draw());
  $('features').onclick=()=>csv('hazards',s.routes.flatMap((route,i)=>route?route.features.map(f=>({receiver:i+1,region:s.receivers[i].region,...f,clearance_m:plan.clearance})):[]));
  const pole=grid.polar;
  $('photo-kind').textContent=pole?'1 m LROC mosaic · 10 m LOLA · '+area.span+' m between edge cell centers.':'0.5 m LROC orthophoto · 2 m stereo terrain · 194 m across.';
  $('photo-credit').hidden=!!pole;
  $('features').disabled=!s.routes.some(route=>route?.features?.length);
  $('policy').textContent=(pole?'10 m polar grid · ':grid.nac?'2 m stereo · ':'250 m grid · ')+plan.priority+' priority · '+plan.slope+'° slope · '+plan.rough+' m roughness · up to '+plan.detour+'% extra distance';
  for(const [i,route] of s.routes.entries())if(route){
   const r=p.surface.sites[i],el=add($('paths'),'article');
   add(el,'strong','Rover '+(i+1)+' · '+grid.regions[r.region].name);
   const canvas=add(el,'canvas');canvas.className='route-map';canvas.width=canvas.height=582;
   canvas.setAttribute('aria-label','Planned rover route and direct line, coral cells excluded. '+(grid.polar?'Grid Y up.':'North up.'));
   const paint=()=>drawRoute(canvas,r,plan,route.path,grid,$('overlay').checked);
   paint();redraw.push(paint);
   if(grid.nac){
    const a=route.features,b=a.filter(f=>!f.depth_m).length;
    const hint=add(el,'small',b+' possible boulders · '+(a.length-b)+' possible craters');
    canvas.style.cursor='crosshair';
    canvas.onclick=e=>{
     const rect=canvas.getBoundingClientRect(),span=pole?pole.raw.width:194,x=((e.clientX-rect.left)/rect.width-.5)*span,y=(.5-(e.clientY-rect.top)/rect.height)*span;
     const d=f=>Math.hypot(f.east_m-x,f.north_m-y)-f.radius_m;
     const f=a.reduce((best,f)=>!best||d(f)<d(best)?f:best,null);
     hint.textContent=f&&d(f)<5?f.kind+' · E '+fmt(f.east_m,3)+' m · N '+fmt(f.north_m,3)+' m · '+(f.depth_m?'rim relief '+fmt(f.depth_m,3)+' m':f.bright_px+' bright / '+f.shadow_px+' dark pixels'):'No marked candidate nearby. Unresolved hazards are possible.';
    };
   }
   add(el,'small','Mint planned · dashed direct · coral excluded');
   const table=add(el,'table'),head=add(table,'tr');
   for(const title of ['Trip','Planned','Direct'])add(head,'th',title);
   for(const [key,title] of [['distance_km','Distance · km'],['coverage_pct','Fixes · %'],['rms_time_ns','Time RMS · ns'],['rms_position_m','3D RMS · m'],['max_slope_deg','Peak slope · °'],['max_roughness_m','Roughness · m'],['excluded_cells','Excluded cells'],...(plan.power?[["daylight_pct","Panel lit · %"],["solar_wh","Solar · Wh"],["used_wh","Used · Wh"],["minimum_pct","Min charge · %"],["final_pct","End charge · %"]]:[])]){
    const tr=add(table,'tr');const meters=grid.nac&&key==='distance_km';
    add(tr,'td',meters?'Distance · m':title);
    for(const a of [route.selected,route.direct])add(tr,'td',fmt(meters?1000*a[key]:a[key],4));
   }
   if(plan.power){
    add(el,'small',route.rejected+' paths below '+plan.power.reserve+'% reserve · '+(route.direct.reserve_breach_s==null?'Direct meets reserve':'Direct falls below reserve'));
   }
   add(el,'small',route.method+' · '+route.candidates.length+(route.candidates.length===1?' candidate · ':' candidates · ')+fmt(route.window_s/3600,4)+' h compared');
   add(el,'small','Arrival '+utc(route.waypoints.at(-1).time_s).replace('T',' ').slice(0,19)+' UTC');
  }
  $('waypoints').onclick=()=>csv('waypoints',s.routes.flatMap((a,i)=>a?a.waypoints.map((w,j)=>({receiver:i+1,region:s.receivers[i].region,waypoint:j+1,utc:utc(w.time_s),...w})):[]));
 }
 function append(r,open=false){
  const el=add(list,'details');el.open=open;el.rover=r.rover;add(el,'summary');
  const region=el.region=add(add(el,'label','Region'),'select');
  const nac=gridModel().nac;
  gridModel().regions.forEach(({name},i)=>region.add(new Option(name,i)));
  region.selectedIndex=r.region;region.onchange=refresh;
  const grid=add(el,'div');grid.className='hb-pair';
  const field=(key,title,min=-12,max=12)=>{
   const offset=nac&&['x','y','endX','endY'].includes(key);
   if(offset){max=gridModel().polar?area.span/2:96;min=-max;title=title.replace('km','m');
    if(gridModel().polar)title=title.replace('East','Grid X').replace('North','Grid Y').replace('End E','End X').replace('End N','End Y');}
   const input=add(add(grid,'label',title),'input');
   Object.assign(input,{type:'number',min,max,step:'any',value:r[key]*(offset?1000:1),required:true,name:key});
  };
  field('x','East · km');field('y','North · km');
  if(r.rover){
   preview(el);
   field('endX','End E · km');field('endY','End N · km');field('speed','Speed · km/h',.01,40);
  }
  field('mast','Antenna · m',.1,100);
  const remove=add(el,'button','Remove');remove.type='button';
  remove.onclick=()=>{
   if([...list.children].indexOf(el)<focus.selectedIndex)focus.selectedIndex--;
   el.remove();refresh();edited();
  };
 }
 function fill(v){
  $('network').checked=!!v;v=v||T.experiment();
  area=v.area;
  $('resolution').value=v.model;
  $('budget').checked=!!v.plan?.power;$('clearance').value=v.plan?.clearance??2;
  for(const k of Object.keys(E.bounds))$('pw-'+k).value=(v.plan?.power||E.defaults)[k];
  list.replaceChildren();v.sites.forEach(r=>append(r));refresh();focus.selectedIndex=v.focus;
  $('sigma').value=v.sigma;$('auto').checked=!!v.plan;
  for(const [key,val] of Object.entries(v.plan||T.rules))if(Object.hasOwn(T.rules,key))$(key).value=val;
  refreshPlan();sync();
 }
 $('network').onchange=sync;
 for(const k of ['addbase','addrover'])$(k).onclick=()=>{
  const i=list.children.length,rover=k==='addrover';
  const r=gridModel().polar?{...AFSPolar.preset(area).sites[0],rover}:gridModel().nac?{...E.example().sites[i%2],...(!rover?{rover,x:0,y:0}:{})}:T.receiver(i,rover);
  append(r,true);refresh();refreshPlan();edited();
 };
 function read(p){
  if(!active())return;
  p.lat=p.lon=p.height=0; // common integration origin
  const sites=[...list.children].map(el=>{
   const r=T.receiver(el.region.selectedIndex,el.rover);
   for(const input of el.querySelectorAll('input'))r[input.name]=input.valueAsNumber/(gridModel().nac&&['x','y','endX','endY'].includes(input.name)?1000:1);
   if(gridModel().nac&&!r.rover){r.endX=r.x;r.endY=r.y;}
   return r;
  });
  p.surface={model:$('resolution').value,...(gridModel().polar?{area}:{}),...($('auto').checked?{plan:controls()}:{}),sites,focus:focus.selectedIndex,sigma:$('sigma').valueAsNumber};
 }
 const rasters=new Map();
 function relief(id,grid){
  const key=grid.polar?grid.polar.area.digest:grid.size+'-'+id;
  if(rasters.has(key))return rasters.get(key);
  const m=grid.tile(id),n=grid.size,low=m.reduce((a,b)=>Math.min(a,b)),high=m.reduce((a,b)=>Math.max(a,b));
  const paper=document.createElement('canvas');paper.width=paper.height=n;
  const c=paper.getContext('2d'),pixels=c.createImageData(n,n);
  for(let i=0;i<m.length;i++){
   const f=(m[i]-low)/(high-low);
   const light=1+Math.max(-.55,Math.min(.55,((m[i+1]??m[i])-(m[i-1]??m[i])+(m[i+n]??m[i])-(m[i-n]??m[i]))/750));
   pixels.data.set([(22+184*f*f)*light,(52+153*f)*light,(84+94*f)*light,255],4*i);
  }
  c.putImageData(pixels,0,0);if(rasters.size>=12)rasters.clear();rasters.set(key,{paper,low,high});return rasters.get(key);
 }
 function map(el,r,index,grid,route){
  const {paper,low,high}=relief(r.region,grid),{name,lat,lon}=T.regions[r.region];
  const k='rx'+index+'_',color=colors[index];
  const card=add(el,'div'),title=add(card,'strong',(index+1)+' · '+(r.rover?'Rover':'Station'));title.style.color=color;
  add(card,'span',name);
  const canvas=add(card,'canvas');canvas.width=canvas.height=384;
  canvas.setAttribute('aria-label',name+' lunar relief and receiver position. '+(grid.polar?'Grid Y up, X right.':'North up, east right.'));
  const c=canvas.getContext('2d'),span=grid.step*(grid.size-1),x=v=>192+v*384/span,y=v=>192-v*384/span;
  const coord=(lat,lon)=>Math.abs(lat).toFixed(3)+'°'+(lat<0?'S':'N')+' '+Math.abs(lon).toFixed(3)+'°'+(lon<0?'W':'E');
  const location=add(card,'small');location.title='Map center '+coord(lat,lon);
  add(card,'small',Math.round(low)+' to '+Math.round(high)+' m');
  const energy=add(card,'small');
  const status=add(card,'b'),pos=add(card,'small'),err=add(card,'small');
  return a=>{
   const half=192/(grid.size-1);c.drawImage(paper,-half,-half,384+2*half,384+2*half);
   c.fillStyle='#051426cc';c.fillRect(0,330,384,54);
   c.fillStyle='white';c.fillRect(24,355,grid.polar?50: grid.nac?50:10*384/72,4);c.font='bold 23px system-ui';c.fillText(grid.polar?(grid.polar.area.span===960?'250 m':'500 m'):grid.nac?'50 m':'10 km',88,364);c.fillText(grid.polar?'↑ Y':'↑ N',309,364);
   c.lineCap='round';
   if(r.rover){
    const line=done=>{
     c.beginPath();c.moveTo(x(r.x),y(r.y));
     for(const [east,north,d] of route?.path||[]){
      if(done&&d>a[k+'distance_km'])break;
      c.lineTo(x(east),y(north));
     }
     c.lineTo(x(done?a[k+'east_km']:r.endX),y(done?a[k+'north_km']:r.endY));
    };
    line(false);
    c.strokeStyle='#06192f';c.lineWidth=11;c.stroke();c.strokeStyle='white';c.lineWidth=5;c.stroke();
    c.fillRect(x(r.endX)-7,y(r.endY)-7,14,14);
    line(true);c.strokeStyle=color;c.stroke();
   }
   c.beginPath();c.arc(x(a[k+'east_km']),y(a[k+'north_km']),13,0,Math.PI*2);
   c.lineWidth=6;c.strokeStyle='#07172a';c.stroke();c.fillStyle=color;c.fill();
   if(a[k+'charge_pct']!=null)energy.textContent=fmt(a[k+'charge_pct'],4)+'% · '+(a[k+'illuminated']?'Sun':'Shade')+' · '+fmt(a[k+'panel_w'],3)+' W';
   location.textContent=coord(a[k+'latitude_deg'],a[k+'longitude_deg']);
   status.textContent=a[k+'visible']+' links · '+a[k+'blocked']+' blocked';
   pos.textContent=Math.round(a[k+'terrain_m'])+' m'+(r.rover?' · '+(a[k+'speed_kmh']?fmt(a[k+'distance_km'],3)+' km':'Parked'):' · fixed');
   err.textContent=a[k+'position_m']==null?'No fix':fmt(a[k+'position_m'],3)+' m · '+fmt(a[k+'time_error_ns'],3)+' ns';
  };
 }
 const series={'Receivers · healthy links':'visible','Receivers · 3D error · m':'position_m','Receivers · time error · ns':'time_error_ns','Receivers · links blocked':'blocked','Receivers · terrain · m':'terrain_m','Receivers · PDOP':'pdop'};
 const solarPlots={'Battery · %':'charge_pct','Solar generation · W':'panel_w','Consumption · W':'load_w','Sun elevation · °':'sun_el_deg','Solar horizon · °':'solar_horizon_deg','Panel illumination · 0 / 1':'illuminated'};
 let maps=[];
 function show(p,output){
  for(const label of [...Object.keys(series),...Object.keys(solarPlots)])delete plots[label];
  maps=[];$('maps').replaceChildren();$('regions').replaceChildren();
  showPlans(p,output.summary.surface);
  $('regional').hidden=!p.surface;
  if(!p.surface)return;
  const {sites,focus}=p.surface,{rows,summary}=output,stats=summary.surface.receivers;
  const grid=T.model(p.surface);
  $('polar-note').hidden=!grid.polar;$('lola-note').hidden=grid.nac;$('nac-note').hidden=!grid.nac||!!grid.polar;
  if(p.surface.plan?.power)for(const [label,key] of Object.entries(solarPlots))
   plots[label]=sites.flatMap((r,i)=>r.rover?[['rx'+i+'_'+key,'R'+(i+1)]]:[]);
  $('reslabel').textContent=grid.step*1000+' m';
  maps=sites.map((r,i)=>map($('maps'),r,i,grid,summary.surface.routes?.[i]));
  for(const [label,key] of Object.entries(series)){
   plots[label]=sites.map((r,i)=>['rx'+i+'_'+key,(r.rover?'R':'S')+(i+1)]);
  }
  const table=add($('regions'),'table'),head=add(table,'tr');
  for(const s of ['Receiver','Fixes','Blocked time','3D RMS · m','Time RMS · ns','Within limits','Max gap · min'])add(head,'th',s);
  for(const [i,r] of stats.entries()){
   const tr=add(table,'tr');
   add(tr,'th',(i+1)+' · '+r.region).style.color=colors[i];
   for(const v of [fmt(r.coverage_pct,4)+'%',fmt(r.blocked_pct,4)+'%',fmt(r.rms_position_m,4),fmt(r.rms_time_ns,4),fmt(r.within_pct,4)+'%',fmt(r.longest_gap_s/60,4)])add(tr,'td',v);
   const base=add(table,'tr');base.className='open-sky';
   for(const v of ['Open sky',fmt(r.open_coverage_pct,4)+'%','—',fmt(r.open_rms_position_m,4),fmt(r.open_rms_time_ns,4),fmt(r.open_within_pct,4)+'%',fmt(r.open_longest_gap_s/60,4)])add(base,'td',v);
  }
  $('regcsv').onclick=()=>csv('regions',stats.map(r=>({start_utc:utc(0),end_utc:utc(p.hours*3600),...r})));
  $('routecsv').onclick=()=>csv('receivers',rows.flatMap(a=>stats.map(({receiver,region,type,antenna_m},i)=>{
   const out={utc:utc(a.time_s),time_s:a.time_s,receiver,type,region,antenna_m,clock_input_ns:a.clock_input_ns,phase:a.phase};
   for(const key of T.fields)out[key]=a['rx'+i+'_'+key];
   if(p.surface.plan?.power)for(const mode of ['','direct_'])for(const key of E.fields)out[mode+key]=a['rx'+i+'_'+mode+key]??null;
   if(summary.surface.routes)for(const key of ['time_error_ns','position_m','visible','blocked','terrain_m'])out['direct_'+key]=a['rx'+i+'_direct_'+key]??null;
   return out;
  })));
  const first=rows.findIndex(a=>a.blocked>0);
  $('block').disabled=first<0;
  $('block').onclick=()=>{stop();select(first);};
  $('block').textContent='First blockage · '+(focus+1);
  return p.surface.plan?.power?Object.keys(solarPlots)[0]:Object.keys(series)[0];
 }
 function update(a,time){
  if(!maps.length)return;
  $('map-time').textContent=time;maps.forEach(draw=>draw(a));
 }
 function cells(grid,screen){
  const {n,area,detection}=grid.polar,c=(n-1)/2;
  csv('terrain-cells',screen.map((s,i)=>{
   const x=(i%n-c)/100,y=(Math.floor(i/n)-c)/100;
   const q=grid.polar.locate(x,y);
   return {center_ME_lat:area.lat,center_ME_lon:area.lon,x_m:1000*x,y_m:1000*y,PA_lat:q.lat,PA_lon:q.lon,
    elevation_m:grid.polar.sample(x,y),slope_deg:s.slope,roughness_m:s.rough,image_usable:!detection.missing[i],excluded:s.blocked,feature:s.feature||''};
  }));
 }
 return {sync,fill,read,show,update,drawRoute,cells};
}
