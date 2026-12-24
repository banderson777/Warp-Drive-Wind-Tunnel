'use strict';
const FlightLab=(()=>{
 const node=typeof module==='object';
 const raw=()=>node?require('./raw-timing'):RawTiming;
 const S=()=>node?require('./afs-spice'):AFSSpice,Ref=()=>node?require('./afs-reference'):AFSReference;
 const root='https://pds-geosciences.wustl.edu/grail/grail-l-lgrs-3-cdr-v1/grail_0101/';
 const defaults={mission:'grail',day:'2012-04-01',hour:0,hours:3,lead:5,degree:90,revision:1};
 const check=(v,t)=>{if(!v)throw Error(t);};
 const hash=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
 const utc=p=>Date.parse(p.day)+3600000*p.hour;
 function validate(p){
  check(p?.revision===1&&['grail','lro','raw'].includes(p.mission)&&Object.keys(p).every(k=>Object.hasOwn(defaults,k)||k==='digest'||(p.mission==='raw'&&Object.hasOwn(raw().params,k))),'Unknown flight study.');
  check(/^\d{4}-\d\d-\d\d$/.test(p.day)&&Number.isFinite(Date.parse(p.day))&&new Date(p.day).toISOString().slice(0,10)===p.day,'Select a valid UTC date.');
  check([1,5,15].includes(p.lead)&&[30,90,180].includes(p.degree)&&Number.isInteger(p.hour)&&p.hour>=0&&Number.isInteger(p.hours)&&p.hours>=1&&p.hour+p.hours<=24,'Keep the study within a single UTC day. Check duration, prediction interval and gravity degree.');
  if(p.mission==='raw')raw().validate(p);
  if(p.mission!=='lro')check(p.day>='2012-03-01'&&p.day<='2012-05-29'||p.day>='2012-08-30'&&p.day<='2012-12-14','GRAIL records span March 1 – May 29 and August 30 – December 14, 2012.');
  else check(p.day>='2010-01-02'&&p.day<='2026-09-14','Select an LRO date from January 2, 2010 through September 13, 2026.');
  if(p.digest!==undefined)check(typeof p.digest==='string'&&/^[a-f0-9]{64}$/.test(p.digest),'Invalid flight data fingerprint.');
  return p;
 }
 const dayCode=p=>p.day.replaceAll('-','_');
 const files=p=>p.mission==='raw'?raw().files(dayCode(p)):['gnv1b-a','gnv1b-b','clk1b-a','clk1b-b','kbr1c-x'].map(f=>{
  const [type,id]=f.split('-');return type+'_'+dayCode(p)+'_'+id+'_04.asc';
 });
 function parse(name,bytes){
  const text=new TextDecoder('ascii').decode(bytes),sep='END OF HEADER',start=text.indexOf(sep),header=text.slice(0,start);
  const orbit=name.startsWith('gnv'),clock=name.startsWith('clk'),id=name.split('_')[4];
  const expected=Number(header.match(/NUMBER OF DATA RECORDS\s*:\s*(\d+)/)?.[1]);
  check(start>0&&start<30000&&header.includes('JPL')&&header.includes('NASA')&&header.toLowerCase().replaceAll('-','_').includes(name)&&expected>0,'Unexpected NASA header for '+name);
  const rows=[],lines=text.slice(start+sep.length).trim().split(/\r?\n/);
  check(lines.length===expected,'Incomplete '+name);
  let rejected=0,last=-Infinity,arc=0;
  const weekday=(Date.parse(name.slice(6,16).replaceAll('_','-'))-Date.UTC(2000,0,1,12))/1000;
  const interval=orbit?60:clock?10:name.slice(6,16)<'2012_08_30'?5:2;
  for(const line of lines){
   const f=line.trim().split(/\s+/),t=+f[0],flag=f[clock?7:15];
   check(f.length===(orbit?16:clock?8:20)&&/^[01]{8}$/.test(flag)&&(t>last||orbit&&t===last)&&t>=weekday-120&&t<=weekday+86520,'Invalid record or ordering in '+name);
   if(t===last){
    if(rows.at(-1)?.v[0]===t){rows.pop();rejected++;}
    rejected++;arc++;continue;
   }
   if(t-last>interval*1.5)arc++;
   last=t;
   if(flag!=='00000000'){rejected++;arc++;continue;}
   let row;
   if(orbit){
    check(f[2]==='M'&&f[1]===(id==='a'?'1':'2'),'Unexpected navigation frame or spacecraft.');
    row=[t,...[3,4,5,9,10,11].map(i=>+f[i]/1000)];
    const r=Math.hypot(...row.slice(1,4));
    check(r>1700&&r<2500&&Math.hypot(...row.slice(4))<3,'Out-of-bounds GNV1B state.');
   }else if(clock){
    check(f[1]===id.toUpperCase()&&f[2]==='1'&&Math.abs(+f[3])<200,'Unexpected clock product.');
    row=[t,+f[3]];
   }else row=[t,...[1,2,3,5,6,7,8,9,10,18,19].map(i=>+f[i])];
   check(row.every(Number.isFinite),'Non-numeric flight data.');
   rows.push({v:row,arc});
  }
  check(rows.length>1,'No usable records in '+name);
  return {rows,rejected,expected};
 }
 async function retrieve(p,notify,request,refresh){
  const products=[],sources=[],cache=typeof caches==='undefined'?null:await caches.open('grp-flight-v1').catch(()=>null);
  for(const name of files(p)){
   const binary=name.startsWith('s73')||name.startsWith('ltb'),early=name.startsWith('clk1a');
   const url='/flight-data/'+name,source=(binary?raw().edr+'level_0/':early?root+'level_1a/':root+'level_1b/')+dayCode(p)+'/'+name;
   notify('Reading '+name+' · '+(products.length+1)+' of '+files(p).length);
   let hit=!refresh&&await cache?.match(url).catch(()=>null),r,b,product,id;
   for(let attempt=0;attempt<2;attempt++)try{
    r=hit||await request(url,{credentials:'omit',cache:refresh?'reload':'default',signal:AbortSignal.timeout(70000)});
    check(r.ok,'Unavailable '+name+' (HTTP '+r.status+'). Choose another date or retry.');
    b=await r.arrayBuffer();check(b.byteLength<=18000000,'Oversized flight file.');
    id=await hash(b);
    if(hit)check(id===r.headers.get('X-Data-Hash'),'Device cache changed.');
    product=binary||early?raw().parse(name,b):parse(name,b);break;
   }catch(e){hit=null;if(attempt)throw e;}
   const via=r.headers.get('X-Flight-Source')||'NASA PDS';
   if(cache&&!hit)await cache.put(url,new Response(b,{headers:{'X-Flight-Source':via,'X-Data-Hash':id}})).catch(()=>{});
   sources.push({name,url:source,sha256:id,bytes:b.byteLength,records:product.expected,excluded:product.rejected,frames:product.frames,via,device_cache:!!hit});
   products.push(product.rows);
  }
  return {products,sources};
 }
 // Transpose the inertial-to-PA rotation for inertial position and velocity components.
 const norm=a=>Math.hypot(...a),dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0);
 const diff=(a,b)=>a.map((v,i)=>v-b[i]);
 function axes(t){
  const rotate=S().frame(t);
  const cols=[0,1,2].map(j=>rotate([+(j===0),+(j===1),+(j===2),0,0,0]).slice(0,3));
  return {rotate,back:v=>cols.map(a=>dot(a,v))};
 }
 function inertial(t,v){
  const frame=axes(t);
  return [...frame.back(v.slice(0,3)),...frame.back(v.slice(3,6))];
 }
 // Ephemeris samples are in TDB. Invert the existing leap-second and periodic conversion.
 function toUTC(t){
  let ms=Date.UTC(2000,0,1,12)+t*1000;
  for(let i=0;i<3;i++)ms+=(t-S().et(ms))*1000;
  return ms;
 }
 function bracket(list,t,clock=false){
  const tag=r=>r.v[0]+(clock?r.v[1]:0);
  let l=0,h=list.length;
  while(l<h){const m=(l+h)>>1;if(tag(list[m])<t)l=m+1;else h=m;}
  if(l<list.length&&tag(list[l])===t)return {v:list[l].v,arc:list[l].arc};
  if(!l||l===list.length||list[l-1].arc!==list[l].arc)return null;
  const a=list[l-1],b=list[l],span=tag(b)-tag(a);
  if(span>(clock?11:5.1)||span<=0)return null;
  const f=(t-tag(a))/span;
  if(clock)return {v:[t,a.v[1]+f*(b.v[1]-a.v[1])],arc:a.arc};
  // Centered four-point interpolation only inside a continuous clean Ka-band arc.
  if(l<2||l+1>=list.length||list[l-2].arc!==a.arc||list[l+1].arc!==a.arc)return null;
  const v=Array(a.v.length).fill(0);
  for(let i=l-2;i<=l+1;i++){
   let w=1;
   for(let j=l-2;j<=l+1;j++)if(i!==j)w*=(t-tag(list[j]))/(tag(list[i])-tag(list[j]));
   for(let k=1;k<v.length;k++)v[k]+=w*list[i].v[k];
  }
  return {v,arc:a.arc};
 }
 function field(p){
  const models=node?require('./afs-grail-data').models:GrailData.models;
  const model=models.grgm1200a,gm=model.gm,correction=Ref().kernel(model,p.degree);
  const astro=node?require('./astronomy.browser.min'):Astronomy,cache=new Map();
  function environment(i){
   if(cache.has(i))return cache.get(i);
   const time=astro.MakeTime(new Date(toUTC(i*300))),m=astro.GeoMoon(time),e=astro.HelioVector('Earth',time);
   const tide=[[m.x,m.y,m.z],[e.x+m.x,e.y+m.y,e.z+m.z]].map((vec,j)=>{
    const r=norm(vec);return {u:vec.map(x=>x/r),k:(j?132712440041.28:398600.435507)/(r*149597870.7)**3};
   });
   cache.set(i,tide);return tide;
  }
  function force(t,y,full){
   const x=y.slice(0,3),r=norm(x);
   const a=x.map(v=>-gm*v/r**3);
   let phi=-gm*1e6/r;
   const i=Math.floor(t/300),f=t/300-i;
   for(const [k,b] of [[1-f,environment(i)],[f,environment(i+1)]])for(const obj of b){
    const s=dot(x,obj.u),w=k*obj.k;
    phi-=5e5*w*(3*s*s-r*r);
    for(let j=0;j<3;j++)a[j]+=w*(3*s*obj.u[j]-x[j]);
   }
   if(full){
    const frame=axes(t),pa=frame.rotate([...x,0,0,0]),out=Array(6).fill(0);
    phi+=correction(pa,{c:1,s:0},out);
    const extra=frame.back(out.slice(3));
    for(let j=0;j<3;j++)a[j]+=extra[j];
   }
   return {a,phi};
  }
  function step(t,y,dt,full){
   const rhs=(time,state)=>[...state.slice(3),...force(time,state,full).a];
   const n=Math.ceil(dt/10),h=dt/n;
   for(let i=0;i<n;i++){
    const plus=(v,k)=>y.map((z,j)=>z+k*v[j]);
    const a=rhs(t,y),b=rhs(t+h/2,plus(a,h/2)),c=rhs(t+h/2,plus(b,h/2)),d=rhs(t+h,plus(c,h));
    y=y.map((z,j)=>z+h*(a[j]+2*b[j]+2*c[j]+d[j])/6);t+=h;
   }
   return y;
  }
  return {force,step};
 }
 function observations(p,products){
  const [A,B,ca,cb,kbr]=products,paired=new Map(B.map(r=>[r.v[0],r.v]));
  const begin=S().et(utc(p)),end=S().et(utc(p)+p.hours*36e5);
  const list=[];
  for(const {v} of A){
   const t=v[0],b=paired.get(t);
   if(!b||t<begin||t>=end)continue;
   const c=bracket(ca,t,true),d=bracket(cb,t,true);
   list.push({t,a:inertial(t,v.slice(1)),b:inertial(t,b.slice(1)),kbr:bracket(kbr,t),
    delta:c&&d?(d.v[1]-c.v[1])*1e9:null,clockArc:c&&d?c.arc+'-'+d.arc:null});
  }
  return list;
 }
 async function lro(p,notify){
  const epochs=Array.from({length:p.hours*60+1},(_,i)=>60*i);
  const blocks={};
  const loadBlock=async(file,i)=>{
   const result=await S().getBlock(file,i);
   blocks[file+'/'+i]=await hash(result.b);
   return result;
  };
  const data=await S().load({utc:utc(p),hours:p.hours,orbitSource:'spice-lro',spiceCache:'naif'},epochs,notify,loadBlock);
  const list=[],v=data.tracks.lro;
  for(const [i,s] of data.ts.entries()){
   if(s%60!==0)continue;
   const t=S().et(utc(p)+s*1000);
   list.push({t,a:inertial(t,Array.from(v.subarray(6*i,6*i+6)))});
  }
  return {list,sources:[{name:'LRO · SPK sampled states',url:data.meta.files[0],files:data.meta.files,via:data.meta.mode,
   blocks,sha256:await hash(new TextEncoder().encode(JSON.stringify(blocks))),records:data.ts.length,
   orientation:data.meta.orientation,pck_sha256:data.meta.pck_sha256,excluded:0}]};
 }
 const measured=['observed_ab_ns','model_ab_ns'];
 function detrend(rows){
  const groups=new Map();
  for(const r of rows)if(r.clock_arc!=null){
   if(!groups.has(r.clock_arc))groups.set(r.clock_arc,[]);
   groups.get(r.clock_arc).push(r);
  }
  for(const group of groups.values()){
   if(group.length<4)continue;
   const avg=k=>group.reduce((s,r)=>s+r[k],0)/group.length;
   const t=avg('elapsed_s'),den=group.reduce((s,r)=>s+(r.elapsed_s-t)**2,0);
   for(const key of measured){
    const y=avg(key),m=group.reduce((s,r)=>s+(r.elapsed_s-t)*(r[key]-y),0)/den;
    for(const r of group)r['detrended_'+key]=r[key]-y-m*(r.elapsed_s-t);
   }
   for(const r of group)r.clock_residual_ns=r.detrended_observed_ab_ns-r.detrended_model_ab_ns;
  }
 }
 const metrics=values=>{
  const n=values.length;
  if(!n)return {n:0,bias:null,rms:null,peak:null};
  return {n,bias:values.reduce((s,x)=>s+x,0)/n,rms:Math.sqrt(values.reduce((s,x)=>s+x*x,0)/n),peak:Math.max(...values.map(Math.abs))};
 };
 function compare(p,list,notify=()=>{}){
  check(list.length>=3,'Too few simultaneous valid states for this interval.');
  const {force,step}=field(p),rows=[],rangeNorm=299792458,scale=1e9/rangeNorm**2;
  let prev,model,sphere,seed,clockBase,arc=0,g=0,k=0,oldRates,anchor,segment=0,clockKey;
  for(let i=0;i<list.length;i++){
   const state=list[i],{a,b,t,delta,clockArc,kbr}=state,dt=prev?t-prev.t:0;
   check(a.every(Number.isFinite)&&(!b||b.every(Number.isFinite)),'Invalid orbit.');
   if(!(i%60))notify('Propagating orbits · '+i+' / '+list.length+' epochs');
   const gap=!prev||Math.abs(dt-60)>.1;
   if(gap){model=sphere=a;seed=t;segment++;clockKey=null;anchor=null;}
   else{
    model=step(prev.t,model,dt,true);sphere=step(prev.t,sphere,dt,false);
   }
   const ref=a.slice(0,3),v=a.slice(3),f=force(t,a,true),age=t-seed;
   const error=gap?null:1000*norm(diff(model.slice(0,3),ref));
   const r={utc:new Date(Math.round(toUTC(t))).toISOString(),tdb_s:t,elapsed_s:t-list[0].t,segment,
    lead_s:age,reference_radius_km:norm(ref),reference_speed_km_s:norm(v),
    reference_x_km:a[0],reference_y_km:a[1],reference_z_km:a[2],
    reference_vx_km_s:a[3],reference_vy_km_s:a[4],reference_vz_km_s:a[5],
    predicted_vx_km_s:model[3],predicted_vy_km_s:model[4],predicted_vz_km_s:model[5],
    predicted_x_km:model[0],predicted_y_km:model[1],predicted_z_km:model[2],
    orbit_error_m:error,point_error_m:gap?null:norm(diff(sphere.slice(0,3),ref))*1000,
    velocity_error_mm_s:gap?null:norm(diff(model.slice(3),v))*1e6,
    radial_error_m:gap?null:1000*dot(diff(model.slice(0,3),ref),ref)/norm(ref),
    range_time_bound_ns:gap?null:error*1e9/rangeNorm,gravity_m_s2:1000*norm(f.a),potential_J_kg:f.phi};
   if(b){
    const fb=force(t,b,true),d=diff(b.slice(0,3),ref),dv=diff(b.slice(3),v),sep=norm(d),rate=dot(d,dv)/sep;
    const grad=(f.phi-fb.phi)*scale,motion=(dot(b.slice(3),b.slice(3))-dot(v,v))*5e5*scale;
    const acc=(dot(dv,dv)-rate**2+dot(d,diff(fb.a,f.a)))/sep;
    const simple=(dot(dv,dv)-rate**2+dot(d,diff(force(t,b,false).a,force(t,a,false).a)))/sep;
    Object.assign(r,{reference_b_x_km:b[0],reference_b_y_km:b[1],reference_b_z_km:b[2],
     reference_b_vx_km_s:b[3],reference_b_vy_km_s:b[4],reference_b_vz_km_s:b[5],potential_b_J_kg:fb.phi,
     clock_arc:null,observed_ab_ns:null,gravity_ab_ns:null,motion_ab_ns:null,model_ab_ns:null,
     detrended_observed_ab_ns:null,detrended_model_ab_ns:null,clock_residual_ns:null,gravity_rate_ns_day:grad*86400,motion_rate_ns_day:motion*86400,
     modeled_rate_m_s:rate*1000,measured_rate_m_s:null,range_rate_residual_um_s:null,modeled_accel_um_s2:acc*1e9,
     measured_accel_um_s2:null,point_accel_um_s2:simple*1e9,accel_residual_um_s2:null,point_accel_residual_um_s2:null,
     kbr_arc:null,measured_range_change_m:null,modeled_range_change_m:null,range_time_residual_ns:null});
    if(delta!=null){
     if(clockKey!==clockArc){clockBase=delta;g=k=0;arc++;}
     else{g+=dt*(grad+oldRates[0])/2;k+=dt*(motion+oldRates[1])/2;}
     r.clock_arc=arc;r.observed_ab_ns=delta-clockBase;r.gravity_ab_ns=g;r.motion_ab_ns=k;r.model_ab_ns=g+k;
    }
    clockKey=clockArc;oldRates=[grad,motion];
    if(kbr){
     const z=kbr.v,range=z[1]+z[4]+z[7];
     r.kbr_arc=kbr.arc;
     if(!anchor||anchor.key!==kbr.arc)anchor={key:kbr.arc,range,sep};
     else{
      r.measured_range_change_m=range-anchor.range;r.modeled_range_change_m=(sep-anchor.sep)*1000;
      r.range_time_residual_ns=(r.measured_range_change_m-r.modeled_range_change_m)*1e9/rangeNorm;
     }
     r.measured_rate_m_s=z[2]+z[5]+z[8];
     r.range_rate_residual_um_s=1e6*(r.measured_rate_m_s-r.modeled_rate_m_s);
     r.measured_accel_um_s2=1e6*(z[3]+z[6]+z[9]);
     r.accel_residual_um_s2=r.measured_accel_um_s2-r.modeled_accel_um_s2;
     r.point_accel_residual_um_s2=r.measured_accel_um_s2-r.point_accel_um_s2;
    }else anchor=null;
   }
   rows.push(r);prev=state;
   if(age>=p.lead*60-.1){seed=t;model=sphere=a;}
  }
  if(p.mission==='grail')detrend(rows);
  const atLead=rows.filter(r=>Math.abs(r.lead_s-p.lead*60)<.1);
  const stats=(key,data=rows)=>metrics(data.map(r=>r[key]).filter(Number.isFinite));
  const summary={epochs:rows.length,arcs:segment,clock_arcs:arc,orbit_m:stats('orbit_error_m',atLead),
   point_m:stats('point_error_m',atLead),velocity_mm_s:stats('velocity_error_mm_s',atLead),
   time_bound_ns:stats('range_time_bound_ns',atLead),rate_um_s:stats('range_rate_residual_um_s'),
   acceleration_um_s2:stats('accel_residual_um_s2'),point_acceleration_um_s2:stats('point_accel_residual_um_s2'),
   tracking_ns:stats('range_time_residual_ns'),clock_ns:stats('clock_residual_ns'),gravity_ns:stats('gravity_ab_ns')};
  return {rows,summary};
 }
 async function run(p,notify=()=>{},request=fetch,refresh=false){
  validate(p);
  const data=p.mission!=='lro'?await retrieve(p,notify,request,refresh):await lro(p,notify);
  const digest=await hash(new TextEncoder().encode(data.sources.map(s=>s.sha256).join('|')));
  check(!p.digest||p.digest===digest,'The archived flight data changed. Start a new comparison to use this release.');
  const packet=p.mission==='raw';
  const list=data.list||observations(p,packet?[...data.products.slice(0,2),[],[],[]]:data.products);
  if(packet){check(list.length,'No matched navigation epochs.');raw().match(list,data.products);}
  const result=compare(p,list,notify);
  const extra=packet?raw().analyze(p,result,list,data.products,metrics):{};
  return {...result,config:{...p,digest},sources:data.sources,model:{field:'GRGM1200A',degree:p.degree,propagation:'RK4, steps <= 10 s, restarted at each forecast horizon and after gaps',
   clocks:'CLK1B A minus B relative changes vs local potential and motion. Independent linear detrending by arc. Corrections already partly modeled.',
   tracking:'KBR1C with additive light-time and antenna terms. Range changes relative to each arc start. No optional temperature correction.',
   navigation:'Position and velocity compared with reconstructed states. Timing bound = position error / c. No measured AFS fixes.',baseline:'Monopole with same differential Earth and Sun tides',frame:'Moon-centered inertial J2000',gravity:'https://pgda.gsfc.nasa.gov/products/50',manual:root+'document/dpsis.pdf',processing:root+'document/atbd.pdf',...extra}};
 }
 return {root,files,defaults,validate,run,parse,observations,compare,bracket,field,toUTC};
})();
if(typeof module==='object')module.exports=FlightLab;
