'use strict';
const MultiDay=(()=>{
 const O=typeof module==='object'?require('./orbit-study'):OrbitStudy;
 const digest='eeaa682c5a144992a26ca8c6904fce3ff53e5161c5e818fba5e7a0c41216519d';
 const jointDigest='cc13fa6c925538cf7f23792cdab730bc07da131c411a5778378d9905761f90b6';
 const segmentDigest='2426748b8574f44cd48809540f4b11d8885bdc3827547ba189e5d71b4caede62';
 const gaps=()=>typeof module==='object'?require('./gap-afs'):GapAFS;
 const adaptive=()=>({...joint(),multiday:{...joint().multiday,digest:gaps().digest,noise:'adaptive',afs:gaps().defaults()}});
 const segmented=()=>({...joint(),multiday:{...joint().multiday,digest:segmentDigest,noise:'serial'}});
 const joint=()=>({...settings(),multiday:{...settings().multiday,digest:jointDigest,link:.05}});
 const labels={glgm3:'GLGM-3 · 150',grgm1200a:'GRGM1200A · 180'};
 const settings=()=>({...O.settings(),multiday:{field:'glgm3',scope:'window',digest}});
 function validate(o){
  const p=o.multiday;
  if(!p||!o.reconstruction||o.reconstruction.pad!==180||!['window','arc'].includes(p.scope)||
    !(p.digest===digest&&Object.keys(p).length===3||(p.digest===jointDigest&&Object.keys(p).length===4||gaps().valid(p)||p.digest===segmentDigest&&Object.keys(p).length===5&&['white','serial'].includes(p.noise))&&Number.isFinite(p.link)&&p.link>=.000001&&p.link<=50)||
    typeof p.field!=='string'||!Object.hasOwn(labels,p.field))throw Error('Invalid multi-day orbit study or archive revision.');
 }
 async function sha(b){
  const bytes=await crypto.subtle.digest('SHA-256',b);
  return Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('');
 }
 async function verify(data,id,expected=digest){
  if(![digest,jointDigest,segmentDigest,gaps().digest].includes(expected)||data.index!==id||await sha(new TextEncoder().encode(JSON.stringify(data)))!==expected)
   throw Error('Multiday archive changed. Refresh the page to start a new study.');
  return data;
 }
 function model(study,record,o,field,scope){
  const map=new Map(record.rows.map(r=>[r[0],r])),p=o.reconstruction;
  if(map.size!==study.rows.length||map.size!==record.rows.length)throw Error('Orbit coverage mismatch.');
  const rows=study.rows.map(w=>{
   const [key,id,a,b,sigma,link,cross]=map.get(w.key),arc=record.arcs[id];
   const [u,v]=scope==='window'?[a,b]:[arc.a?.test??a,arc.b?.test??b];
   const r={key,day:w.day,start:w.start,end:w.end,minutes:w.minutes,field,scope,arc_id:id,first:arc.first,last:arc.last};
   for(const [sat,test] of [['a',u],['b',v]]){
    const fit=arc[sat];
    Object.assign(r,{[sat+'_train']:fit?.count??null,[sat+'_train_rms']:fit?.train??null,[sat+'_s_count']:test[0],[sat+'_x_count']:test[1],
     [sat+'_s_rms']:test[2],[sat+'_x_rms']:test[3]});
   }
   r.paired=!!(arc.a&&arc.b&&!cross);
   if(arc.reason)Object.assign(r,{parent_id:arc.parent,split:arc.reason,boundary:!!cross,previous_pair:arc.priorPair,
    recovered:r.paired&&!arc.priorPair,noise:record.noise});
   r.checked=r.paired&&[u,v].every(x=>x[0]>=p.min&&x[1]>=p.min&&Number.isFinite(x[2])&&Number.isFinite(x[3]));
   r.passed=r.checked&&[u,v].every(x=>Math.max(x[2],x[3])<=p.rms);
   if(link){
    const [count,rate,changes,range]=scope==='window'?link:arc.link.slice(2);
    Object.assign(r,{kbr_count:count,kbr_rms_m_s:rate,change_count:changes,change_rms_m:range});
    r.checked=r.checked&&count>=p.min&&Number.isFinite(rate);
    r.passed=r.passed&&r.checked&&rate<=o.multiday.link;
   }
   return O.score(r,sigma,w,o,study.selectedDesign);
  });
  const arcs=record.arcs.map(arc=>{
   const items=rows.filter(r=>r.arc_id===arc.id);
   return {field,scope,id:arc.id,first:arc.first,last:arc.last,minutes:arc.minutes,start_tdb_s:arc.start,a_train:arc.a?.count??null,b_train:arc.b?.count??null,
    a_rms:arc.a?.train??null,b_rms:arc.b?.train??null,paired:!!(arc.a&&arc.b),windows:items.length,
    checked:items.filter(r=>r.checked).length,passed:items.filter(r=>r.passed).length,screened:items.filter(r=>r.screened).length};
  });
  const maneuvers=[];
  for(const a of arcs){
   const src=record.arcs[a.id];
   if(!src.forces)continue;
   if(src.reason){
    Object.assign(a,{parent_id:src.parent,split:src.reason,previous_pair:src.priorPair,noise:record.noise,
     restart:src.restart,removed_a:src.removed[0],removed_b:src.removed[1],recovered:rows.filter(r=>r.arc_id===a.id&&r.recovered).length});
    for(const [i,k] of ['a','b','kbr'].entries()){
     a[k+'_lag_pairs']=src.lags[i][0];a[k+'_lag_r']=src.lags[i][1];
    }
   }
   const [count,rms,n,err,m,range]=src.link;
   Object.assign(a,{kbr_fit:count,kbr_fit_rms_m_s:rms,kbr_count:n,kbr_rms_m_s:err,change_count:m,change_rms_m:range});
   for(const [i,f] of src.forces.entries()){
    const k=i?'b':'a';
    Object.assign(a,{[k+'_mass_kg']:f.initial_kg,[k+'_srp']:f.srp??null,[k+'_thermal']:f.thermal??null,[k+'_events']:f.impulses.length});
    for(const e of f.impulses)maneuvers.push({arc_id:a.id,craft:k.toUpperCase(),tdb_s:a.start_tdb_s+15*e.step,acs_ms:e.on_ms,
     nearby_mass_loss_kg:e.loss_kg,prior_m_s:e.prior,dvx_m_s:e.dv?.[0]??null,dvy_m_s:e.dv?.[1]??null,dvz_m_s:e.dv?.[2]??null,
     speed_change_norm_m_s:e.dv?Math.hypot(...e.dv):null});
   }
  }
  return {rows,arcs,...(maneuvers.length?{maneuvers}:{}),...O.summarize(rows,o,study)};
 }
 function recovery(study,data,o,prior){
  const {field,scope,noise}=o.multiday,comparison=[];
  if(!prior||!data.models.serial||!data.models.white)throw Error('Missing segment comparison records.');
  let selected;
  for(const k of Object.keys(labels))for(const mode of ['original','white','serial'])for(const gate of ['window','arc']){
   const rec=mode==='original'?prior.models[k]:{...data.models[mode][k],noise:mode};
   const result=model(study,rec,o,k,gate);
   const title={original:'Original',white:'Split · independent',serial:'Split · correlated'}[mode];
   comparison.push(...result.summary.map(s=>({model:title+' · '+labels[k],scope:gate,...s})));
   if(k===field&&gate===scope&&mode===noise)selected=result;
  }
  const counts=selected.rows.filter(r=>r.recovered);
  const recovered={windows:counts.length,qualified:counts.filter(r=>r.screened).length,
   parents:new Set(counts.map(r=>r.parent_id)).size,excluded:selected.rows.filter(r=>r.boundary).length,
   unpaired:selected.rows.filter(r=>!r.boundary&&!r.paired).length,
   lost:selected.rows.filter(r=>r.previous_pair&&!r.paired).length};
  const method='Failed multi-day arcs are split at maneuver buffers or the midpoint. Each segment has its own state and covariance. '+
   (noise==='serial'?'Tracking innovations assume one-minute correlations of 0.80 for S-band and 0.95 for Ka-band. ':'The control assumes independent errors. ')+
   'Validation retains the original holdouts. Windows spanning boundaries use the free velocity fit. The 5σ results are conditional optical simulations.';
  const orbits={...selected,field,scope,noise,recovered,digest:segmentDigest,method,comparison,measuredReliability:null,sources:data.sources,training:data.training,files:data.files};
  return {...study,orbits,method:method+' '+study.method.slice(study.orbits.method.length).trim(),met:false,verdict:'Flight reliability unverified'};
 }
 function audit(study,data,o,baseline,prior){
  validate(o);
  if(o.multiday.noise)return recovery(study,data,o,prior);
  const field=o.multiday.field,comparison=study.orbits.summary.map(s=>({model:'Kepler · short arcs',scope:'window',...s}));
  const coupled=o.multiday.digest===jointDigest;
  if(coupled){
   if(!baseline||!data.models.glgm3.arcs[0].link)throw Error('Missing joint or reference solutions.');
   for(const k of Object.keys(labels))for(const scope of ['window','arc']){
    const ref=model(study,baseline.models[k],o,k,scope);
    comparison.push(...ref.summary.map(s=>({model:labels[k],scope,...s})));
   }
  }
  let selected;
  for(const k of Object.keys(labels))for(const scope of ['window','arc']){
   const result=model(study,data.models[k],o,k,scope);
   comparison.push(...result.summary.map(s=>({model:(coupled?'Joint · ':'')+labels[k],scope,...s})));
   if(k===field&&scope===o.multiday.scope)selected=result;
  }
  const method=coupled?'Joint S-band and Ka-band range-rate fits include mass history, estimated impulses, shadowed radiation pressure and a periodic thermal recoil model. Withheld S-band, X-band and Ka-band rates screen the forecast. Optical detections remain simulated.':'One independent initial state per spacecraft per two- or three-day arc, propagated continuously under rotating lunar harmonics and Earth and Sun tides. Training uses S-band minutes 00–44 only. X-band and the remaining S-band samples test the fixed fits. The GLGM-3 field predates GRAIL. GRGM1200A uses GRAIL data. Optical detections remain conditional simulations.';
  const orbits={...selected,field,scope:o.multiday.scope,digest:o.multiday.digest,method,comparison,measuredReliability:null,sources:data.sources,training:data.training,files:data.files};
  return {...study,orbits,method:method+' '+study.method.slice(study.orbits.method.length).trim(),met:false,verdict:'Flight reliability unverified'};
 }
 const cache=new Map();
 async function unpack(f,request){
   const res=await request('/multiday-data/'+f.id,{credentials:'omit',signal:AbortSignal.timeout(90000)});
   if(!res.ok)throw Error('Trajectory unavailable. Retry the study.');
   const bytes=await res.arrayBuffer();
   if(bytes.byteLength!==f.size||await sha(bytes)!==f.id)throw Error('Trajectory integrity check failed.');
   const raw=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
   if(raw.byteLength!==f.raw)throw Error('Incomplete trajectory.');
   return raw;
 }
 async function loadSegments(manifest,id,request=fetch,expected=segmentDigest){
  await verify(manifest,id,expected);
  const data=JSON.parse(new TextDecoder().decode(await unpack(manifest.files[0],request)));
  if(data.index!==id||JSON.stringify(data.files)!==JSON.stringify(manifest.files.slice(1)))throw Error('Segment archive mismatch.');
  if(manifest.refs)data.files.push(...manifest.refs);
  return data;
 }
 async function block(data,f,request){
  if(!cache.has(f.id)){
   const raw=await unpack(f,request);
   if(f.reference){
    const ref=data.files.find(x=>x.id===f.reference);
    if(!ref||ref.reference||ref.raw!==f.raw)throw Error('Missing trajectory reference.');
    const base=new Uint8Array((await block(data,ref,request)).buffer),v=new Uint8Array(raw);
    for(let i=0;i<v.length;i++)v[i]^=base[i];
   }
   cache.set(f.id,new DataView(raw));
  }
  return cache.get(f.id);
 }
 async function trace(data,field,id,request=fetch,noise){
  const arc=(noise?data.models[noise]:data.models)[field].arcs[id],f=data.files[arc.block];
  if(!arc.a&&!arc.b)return [];
  const v=await block(data,f,request);
  return Array.from({length:arc.minutes+1},(_,i)=>{
   const row={tdb_s:arc.start+60*i,elapsed_min:i};
   for(const [k,sat] of ['a','b'].entries()){
    const start=arc.offset+i*48+24*k;
    const a=Array.from({length:6},(_,j)=>arc[sat]?v.getFloat32(start+4*j,true):null);
    for(const [j,axis] of ['x_km','y_km','z_km','vx_km_s','vy_km_s','vz_km_s'].entries())row[sat+'_'+axis]=a[j];
    row[sat+'_speed_m_s']=arc[sat]?Math.hypot(...a.slice(3))*1000:null;
   }
   return row;
  });
 }
 return {settings,joint,segmented,adaptive,model,loadSegments,validate,verify,labels,audit,trace};
})();
if(typeof module==='object')module.exports=MultiDay;
