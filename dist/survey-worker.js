'use strict';
importScripts('gravity-data.js','gravity.js','astronomy.browser.min.js','lunar.js?v=69','raw-timing.js?v=61','precision.js?v=69','error-study.js?v=69','carrier.js','technology.js?v=69','fusion.js?v=69','requirements.js?v=69','isolation.js?v=69','joint-filter.js?v=69','grail-survey.js?v=69');
let index,settings;
const status=status=>postMessage({status});
onmessage=async({data})=>{
 try{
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
  postMessage({result:GrailSurvey.search(index,settings,status)});
 }catch(e){postMessage({error:e.message});}
};
