'use strict';
importScripts('gravity-data.js','gravity.js','astronomy.browser.min.js','lunar.js?v=70','raw-timing.js?v=61','precision.js?v=70','error-study.js?v=70','carrier.js','technology.js?v=70','comb.js?v=74','stabilization.js?v=74','optical.js?v=77','mission-optimizer.js?v=74','redshift.js?v=74','tracking.js?v=75','kepler-fit.js?v=76','orbit-study.js?v=77','gap-afs.js?v=80','multiday.js?v=80','fusion.js?v=70','requirements.js?v=70','isolation.js?v=70','joint-filter.js?v=74','grail-survey.js?v=70');
let index,settings,geometry,study,exposure,multi;
const status=status=>postMessage({status});
onmessage=async({data})=>{
 try{
  if(data.opticalKey){
   const arc=study.rows.find(x=>x.key===data.opticalKey);
   if(!arc)throw Error('This optical interval is unavailable.');
   const day=index.days.find(d=>d.day===arc.day);
   const selection=settings.optical.redshift?Redshift.inspect(day,arc,geometry,settings.optical,exposure,study,status):
    settings.optical.optimization?MissionOptimizer.inspect(day,arc,geometry,settings.optical,exposure,study,status):
    settings.optical.mitigation?Stabilization.inspect(day,arc,geometry,settings.optical,exposure,status):Optical.inspect(day,arc,geometry,settings.optical,exposure);
   if(multi){
    const row=study.orbits.rows.find(r=>r.key===arc.key);
    if(study.orbits.noise==='adaptive'){
     const g=multi.models.adaptive[study.orbits.field].rows.find(v=>v[0]===arc.key)[7];
     selection.clockEffects=GapAFS.signature(day,arc,g?.spans??[],true);
    }
    try{
     selection.trajectory=row.boundary?[]:await MultiDay.trace(multi,study.orbits.field,row.arc_id,fetch,study.orbits.noise);
    }catch(e){selection.trajectoryError=e.message;}
   }
   postMessage({selection,seq:data.seq});return;
  }
  if(data.window){
   postMessage({detail:GrailSurvey.inspect(index,settings,data.window),seq:data.seq});return;
  }
  const p=GrailSurvey.validate(data.settings);
  status('Checking mission index…');
  const m=await (await fetch('grail-manifest.json',{cache:'no-cache'})).json();
  if(p.digest&&m.id!==p.digest)throw Error('The mission index changed. Run a new search.');
  const url='/grail-data/'+m.id;
  status('Reading 197 days of GRAIL measurements · 8.1 MB');
  const r=await fetch(url,{credentials:'omit',signal:AbortSignal.timeout(90000)});
  if(!r.ok)throw Error('Mission index unavailable. Please retry.');
  const b=await r.arrayBuffer();
  if(b.byteLength!==m.size||Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('')!==m.id)
   throw Error('Index verification failed. Refresh the page and retry.');
  index=await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
  settings={...p,digest:m.id};
  if(p.optical){
   status('Verifying the GRAIL-A and GRAIL-B optical geometry…');
   geometry=await Optical.unpack(index,m,await (await fetch('optical-geometry.json?v=70')).json());
   if(p.optical.environment){
    exposure=await Comb.prepare(index,m,await (await fetch('comb-shadow.json?v=71')).json(),p.optical);
    multi=p.optical.multiday?await MultiDay.verify(await (await fetch('multiday.json?v=77')).json(),m.id):null;
    const baseline=multi;
    const prior=multi&&p.optical.multiday.link?await MultiDay.verify(await (await fetch('joint-orbits.json?v=78')).json(),m.id,MultiDay.joint().multiday.digest):null;
    if(prior)multi=p.optical.multiday.noise?await MultiDay.loadSegments(await (await fetch('segmented.json?v=79')).json(),m.id):prior;
    const previous=multi,adaptive=p.optical.multiday?.noise==='adaptive';
    if(adaptive)multi=await MultiDay.loadSegments(await (await fetch('adaptive.json?v=80')).json(),m.id,fetch,GapAFS.digest);
    const orbits=p.optical.reconstruction?await OrbitStudy.verify(await (await fetch('grail-orbits.json?v=76')).json(),m.id):null;
    const tracks=p.optical.tracking?await Tracking.verify(await (await fetch('grail-tracking.json?v=75')).json(),m.id):null;
    study=(p.optical.redshift?Redshift:p.optical.optimization?MissionOptimizer:p.optical.mitigation?Stabilization:Comb).scan(index,geometry,p.optical,exposure,status);
    if(orbits)study=OrbitStudy.audit(study,orbits,p.optical);
    if(adaptive)study=GapAFS.audit(study,multi,p.optical,previous,index,MultiDay);
    else if(multi)study=MultiDay.audit(study,multi,p.optical,baseline,prior);
    if(tracks)study=Tracking.audit(study,tracks,p.optical);
   }else study=Optical.scan(index,geometry,p.optical,status);
   postMessage({study:{...study,settings:{...settings,geometry:Optical.geometryId}}});return;
  }
  postMessage({result:GrailSurvey.search(index,settings,status)});
 }catch(e){postMessage({error:e.message});}
};
