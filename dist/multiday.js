'use strict';
const MultiDay=(()=>{
 const O=typeof module==='object'?require('./orbit-study'):OrbitStudy;
 const digest='eeaa682c5a144992a26ca8c6904fce3ff53e5161c5e818fba5e7a0c41216519d';
 const labels={glgm3:'GLGM-3 · 150',grgm1200a:'GRGM1200A · 180'};
 const settings=()=>({...O.settings(),multiday:{field:'glgm3',scope:'window',digest}});
 function validate(o){
  const p=o.multiday;
  if(!p||!o.reconstruction||o.reconstruction.pad!==180||Object.keys(p).length!==3||!['window','arc'].includes(p.scope)||p.digest!==digest||
    typeof p.field!=='string'||!Object.hasOwn(labels,p.field))throw Error('Invalid multi-day orbit study or archive revision.');
 }
 async function sha(b){
  const bytes=await crypto.subtle.digest('SHA-256',b);
  return Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('');
 }
 async function verify(data,id){
  if(data.index!==id||await sha(new TextEncoder().encode(JSON.stringify(data)))!==digest)
   throw Error('Multiday archive changed. Refresh the page to start a new study.');
  return data;
 }
 function model(study,record,o,field,scope){
  const map=new Map(record.rows.map(r=>[r[0],r])),p=o.reconstruction;
  if(map.size!==study.rows.length||map.size!==record.rows.length)throw Error('Orbit coverage mismatch.');
  const rows=study.rows.map(w=>{
   const [key,id,a,b,sigma]=map.get(w.key),arc=record.arcs[id];
   const [u,v]=scope==='window'?[a,b]:[arc.a?.test??a,arc.b?.test??b];
   const r={key,day:w.day,start:w.start,end:w.end,minutes:w.minutes,field,scope,arc_id:id,first:arc.first,last:arc.last};
   for(const [sat,test] of [['a',u],['b',v]]){
    const fit=arc[sat];
    Object.assign(r,{[sat+'_train']:fit?.count??null,[sat+'_train_rms']:fit?.train??null,[sat+'_s_count']:test[0],[sat+'_x_count']:test[1],
     [sat+'_s_rms']:test[2],[sat+'_x_rms']:test[3]});
   }
   r.paired=!!(arc.a&&arc.b);
   r.checked=r.paired&&[u,v].every(x=>x[0]>=p.min&&x[1]>=p.min&&Number.isFinite(x[2])&&Number.isFinite(x[3]));
   r.passed=r.checked&&[u,v].every(x=>Math.max(x[2],x[3])<=p.rms);
   return O.score(r,sigma,w,o,study.selectedDesign);
  });
  const arcs=record.arcs.map(arc=>{
   const items=rows.filter(r=>r.arc_id===arc.id);
   return {field,scope,id:arc.id,first:arc.first,last:arc.last,minutes:arc.minutes,start_tdb_s:arc.start,a_train:arc.a?.count??null,b_train:arc.b?.count??null,
    a_rms:arc.a?.train??null,b_rms:arc.b?.train??null,paired:!!(arc.a&&arc.b),windows:items.length,
    checked:items.filter(r=>r.checked).length,passed:items.filter(r=>r.passed).length,screened:items.filter(r=>r.screened).length};
  });
  return {rows,arcs,...O.summarize(rows,o,study)};
 }
 function audit(study,data,o){
  validate(o);
  const field=o.multiday.field,comparison=study.orbits.summary.map(s=>({model:'Kepler · short arcs',scope:'window',...s}));
  let selected;
  for(const k of Object.keys(labels))for(const scope of ['window','arc']){
   const result=model(study,data.models[k],o,k,scope);
   comparison.push(...result.summary.map(s=>({model:labels[k],scope,...s})));
   if(k===field&&scope===o.multiday.scope)selected=result;
  }
  const method='One independent initial state per spacecraft per two- or three-day arc, propagated continuously under rotating lunar harmonics and Earth and Sun tides. Training uses S-band minutes 00–44 only. X-band and the remaining S-band samples test the fixed fits. The GLGM-3 field predates GRAIL. GRGM1200A uses GRAIL data. Optical detections remain conditional simulations.';
  const orbits={...selected,field,scope:o.multiday.scope,digest,method,comparison,measuredReliability:null,sources:data.sources,training:data.training,files:data.files};
  return {...study,orbits,method:method+' '+study.method.slice(study.orbits.method.length).trim(),met:false,verdict:'Flight reliability unverified'};
 }
 const cache=new Map();
 async function trace(data,field,id,request=fetch){
  const arc=data.models[field].arcs[id],f=data.files[arc.block];
  if(!arc.a&&!arc.b)return [];
  if(!cache.has(f.id)){
   const res=await request('/multiday-data/'+f.id,{credentials:'omit',signal:AbortSignal.timeout(90000)});
   if(!res.ok)throw Error('Trajectory unavailable. Retry the study.');
   const bytes=await res.arrayBuffer();
   if(bytes.byteLength!==f.size||await sha(bytes)!==f.id)throw Error('Trajectory integrity check failed.');
   const raw=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
   if(raw.byteLength!==f.raw)throw Error('Incomplete trajectory.');
   cache.set(f.id,new DataView(raw));
  }
  const v=cache.get(f.id);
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
 return {settings,validate,verify,labels,audit,trace};
})();
if(typeof module==='object')module.exports=MultiDay;
