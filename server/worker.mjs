// Sites dispatch authenticates the visitor. Never accept an owner from a client.
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Vary':'Cookie'};
const reply=(body,status=200)=>Response.json(body,{status,headers});
const fail=(message,status=400)=>{throw reply({error:message},status);};
const digest=async text=>{
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
  return [...new Uint8Array(bytes)].map(b=>b.toString(16).padStart(2,'0')).join('');
};
const validName=s=>typeof s==='string'&&/^[a-z0-9._-]{3,40}$/.test(s);
const b64=(v,len)=>typeof v==='string'&&v.length===len&&/^[A-Za-z0-9+/]+={0,2}$/.test(v);
const objectKey=revision=>'research/'+revision;
async function readJSON(request){
  if(!request.body||!request.headers.get('content-type')?.startsWith('application/json'))fail('JSON required.');
  const reader=request.body.getReader(),decoder=new TextDecoder();
  let value='',size=0;
  while(true){
    const {value:part,done}=await reader.read();
    if(done)break;
    size+=part.byteLength;
    if(size>6000000)fail('Record too large.',413);
    value+=decoder.decode(part,{stream:true});
  }
  try{
    const parsed=JSON.parse(value+decoder.decode());
    if(parsed&&typeof parsed==='object'&&!Array.isArray(parsed))return parsed;
  }catch{}
  fail('Invalid request.');
}
function envelopes(input){
  if(!b64(input?.salt,24)||!b64(input.password?.iv,16)||!b64(input.recovery?.iv,16)||
    !b64(input.password?.cipher,108)||!b64(input.recovery?.cipher,108)||JSON.stringify(input).length>600)
    fail('Invalid key record.');
  return JSON.stringify(input);
}
function validateBlob(data){
  if(!b64(data?.iv,16)||typeof data.cipher!=='string'||data.cipher.length<32||
    !b64(data.cipher,data.cipher.length))fail('Invalid notebook.');
  return JSON.stringify({iv:data.iv,cipher:data.cipher});
}
async function api(request,env,path){
  const owner=request.headers.get('oai-authenticated-user-id');
  if(!owner||!request.headers.get('oai-authenticated-user-email')){
    if(path==='account')return reply({signedIn:false});
    fail('Sign in to the site first.',401);
  }
  const sql=(query,...values)=>env.DB.prepare(query).bind(...values);
  const user=await sql('SELECT * FROM researchers WHERE owner=?',owner).first();
  if(path==='account'&&request.method==='GET'){
    return reply({signedIn:true,account:user?{handle:user.handle,envelopes:JSON.parse(user.envelopes),revision:user.revision}:null});
  }
  if(request.method!=='POST'||request.headers.get('origin')!==new URL(request.url).origin||
     request.headers.get('x-research-request')!=='1')fail('Same-origin request required.',403);
  const body=await readJSON(request);
  const now=Date.now();
  if(path==='register'){
    if(user)fail('This identity already has a notebook.',409);
    if(!validName(body.handle)||!b64(body.token,44))fail('Invalid user ID or account key.');
    const keys=envelopes(body.envelopes),blob=validateBlob(body.blob);
    const revision=crypto.randomUUID();
    await env.BUCKET.put(objectKey(revision),blob);
    const result=await sql('INSERT OR IGNORE INTO researchers VALUES(?,?,?,?,?,?)',
      owner,body.handle,await digest(body.token),keys,revision,now).run();
    if(!result.meta.changes){
      await env.BUCKET.delete(objectKey(revision));fail('User ID unavailable. Choose another.',409);
    }
    return reply({revision});
  }
  if(!user||!b64(body.token,44)||await digest(body.token)!==user.proof)fail('Lock and reopen this account.',403);
  const conflict=()=>fail('Newer work exists on the server. Export here, then reload and merge your entries.',409);
  if(path==='read'){
    if(body.revision!==user.revision){
      const old=await sql('SELECT revision FROM revisions WHERE owner=? AND revision=?',owner,body.revision).first();
      if(!old)fail('Snapshot no longer available.',404);
    }
    const record=await env.BUCKET.get(objectKey(body.revision));
    if(!record)fail('Backup unavailable. Try again later.',503);
    return reply({blob:await record.json()});
  }
  if(path==='save'||path==='reset'){
    if(user.revision!==body.revision)conflict();
    const resetting=path==='reset';
    if(resetting&&!b64(body.newToken,44))fail('Missing replacement key.');
    const keys=resetting?envelopes(body.envelopes):user.envelopes;
    const proof=resetting?await digest(body.newToken):user.proof;
    const revision=crypto.randomUUID(),blob=validateBlob(body.blob);
    await env.BUCKET.put(objectKey(revision),blob);
    // Backup and compare-and-swap commit together. A stale device never replaces a newer revision.
    const [result]=await env.DB.batch([
      sql('UPDATE researchers SET revision=?,updated=?,proof=?,envelopes=? WHERE owner=? AND revision=? AND proof=?',
          revision,now,proof,keys,owner,user.revision,user.proof),
      sql('INSERT INTO revisions SELECT ?,owner,? FROM researchers WHERE owner=? AND revision=?',
          user.revision,user.updated,owner,revision)
    ]);
    if(!result.meta.changes){
      await env.BUCKET.delete(objectKey(revision));conflict();
    }
    // Keep the latest 20 previous states. Failure to prune must not report a committed save as lost.
    try{
      const {results}=await sql('SELECT revision FROM revisions WHERE owner=? ORDER BY saved DESC LIMIT 50 OFFSET 20',owner).all();
      if(results.length){
        await env.BUCKET.delete(results.map(r=>objectKey(r.revision)));
        await env.DB.batch(results.map(r=>sql('DELETE FROM revisions WHERE owner=? AND revision=?',owner,r.revision)));
      }
    }catch{console.warn('Backup pruning deferred');}
    return reply({revision});
  }
  if(path==='list'){
    const [history,inbox,outbox]=await env.DB.batch([
      sql('SELECT revision,saved FROM revisions WHERE owner=? ORDER BY saved DESC LIMIT 20',owner),
      ...['recipient','sender'].map(side=>sql('SELECT s.id,s.created,r.handle,json_extract(s.entry,\'$.title\') AS title FROM shares s JOIN researchers r ON s.'+
        (side==='sender'?'recipient':'sender')+'=r.owner WHERE s.'+side+'=? ORDER BY created DESC',owner))
    ]);
    return reply({history:history.results,inbox:inbox.results,outbox:outbox.results});
  }
  if(path==='share'){
    const e=body.entry;
    if(!validName(body.to)||body.to===user.handle||typeof e?.title!=='string'||!e.title.trim()||
       e.title.length>120||typeof e.mode!=='string'||JSON.stringify(e).length>150000)fail('Check the recipient and entry.');
    const recipient=await sql('SELECT owner FROM researchers WHERE handle=?',body.to).first();
    if(!recipient)fail('Recipient not found. Check the research user ID.',404);
    const result=await sql('INSERT INTO shares SELECT ?,?,?,?,? WHERE (SELECT count(*) FROM shares WHERE sender=?)<100 AND (SELECT count(*) FROM shares WHERE recipient=?)<200',
      crypto.randomUUID(),owner,recipient.owner,now,JSON.stringify(e),owner,recipient.owner).run();
    if(!result.meta.changes)fail('Share limit reached. Remove older shares first.',409);
    return reply({ok:true});
  }
  if(path==='receive'){
    const row=await sql('SELECT entry FROM shares WHERE id=? AND recipient=?',body.id,owner).first();
    if(!row)fail('This share is unavailable.',404);
    return reply({entry:JSON.parse(row.entry)});
  }
  if(path==='remove'){
    await sql('DELETE FROM shares WHERE id=? AND (sender=? OR recipient=?)',body.id,owner,owner).run();
    return reply({ok:true});
  }
  fail('Unknown operation.',404);
}
// Read only fixed-size blocks from the published, versioned NAIF kernel catalog.
// Never pass through request headers, user URLs or arbitrary ranges.
async function spiceBlock(request,path){
  const m=/^\/spice-data\/([a-z0-9_]+\.bsp)\/(0|[1-9]\d{0,2})$/.exec(path);
  if(request.method!=='GET'||!m||!kernelNames.includes(m[1]))return new Response('Unknown kernel',{status:404});
  const [,file,id]=m,unit=2097152,first=Number(id)*unit,lro=file.startsWith('lrorg')||file.startsWith('art002_');
  if(first>=(lro?20000000:400000000))return new Response('Invalid block',{status:416});
  const branch=lro?'lro-l-spice-6-v1.0/lrosp_1000':'grail-l-spice-6-v1.0/grlsp_1000';
  const url='https://naif.jpl.nasa.gov/pub/naif/pds/data/'+branch+'/data/spk/'+file;
  const source=await fetch(file.startsWith('art002_')?'https://naif.jpl.nasa.gov/pub/naif/ARTEMIS/kernels/spk/'+file:url,{redirect:'error',headers:{Range:'bytes='+first+'-'+(first+unit-1),'Accept-Encoding':'identity'}});
  const range=/^bytes (\d+)-(\d+)\/(\d+)$/.exec(source.headers.get('content-range')||'');
  if(source.status!==206||!range||+range[1]!==first||+range[2]!==Math.min(+range[3],first+unit)-1||
     +range[3]>(lro?20000000:400000000)||Number(source.headers.get('content-length'))!==+range[2]-first+1){
    await source.body?.cancel();
    return new Response('NAIF kernel range unavailable',{status:502});
  }
  return new Response(source.body,{headers:{'Content-Type':'application/octet-stream','Cache-Control':'public, max-age=604800, immutable',
    'X-Content-Type-Options':'nosniff','X-Kernel-Size':range[3]}});
}
// Only allow indexed NASA archive blocks, never client URLs or arbitrary byte ranges.
// Restrict PDS retrieval to known products and the two GRAIL science phases.
async function flightArchive(request,path,env){
 const match=/^\/flight-data\/((?:clk1a|clk1b|gnv1b|kbr1c|ltb00|s7300)_(2012_\d\d_\d\d)_([abx])_04\.(asc|dat))$/.exec(path);
 const missing=()=>new Response('Unknown mission product',{status:404});
 if(!match)return missing();
 const [,name,day,id]=match,iso=day.replaceAll('_','-'),stamp=Date.parse(iso),sample=flightFiles[name];
 if(!Number.isFinite(stamp)||new Date(stamp).toISOString().slice(0,10)!==iso||
   !(iso>='2012-03-01'&&iso<='2012-05-29'||iso>='2012-08-30'&&iso<='2012-12-14')||
   /^(kbr1c|ltb00)/.test(name)!==(id==='x')||name.startsWith('s7300')!==(match[4]==='dat'))return missing();
 // Only the fixed, byte-verified two reference days can be mirrored by the publisher.
 if(request.method==='PUT'&&sample)return verifiedObject(request,env,'flight/'+sample.id,sample);
 if(request.method!=='GET')return missing();
 const send=(b,via)=>new Response(b,{headers:{'Content-Type':match[4]==='dat'?'application/octet-stream':'text/plain;charset=us-ascii','Cache-Control':'public, max-age=86400','X-Content-Type-Options':'nosniff','X-Flight-Source':via}});
 const level=/^(ltb00|s7300)/.test(name)?'https://pds-geosciences.wustl.edu/grail/grail-l-lgrs-2-edr-v1/grail_0001/level_0/':'https://pds-geosciences.wustl.edu/grail/grail-l-lgrs-3-cdr-v1/grail_0101/'+(name.startsWith('clk1a')?'level_1a/':'level_1b/');
 const minimum=name.startsWith('ltb00')?10:100;
 const url=level+day+'/'+name;
 try{
  const r=await fetch(url,{redirect:'error',headers:{'Accept-Encoding':'identity'},signal:AbortSignal.timeout(35000)});
  const n=Number(r.headers.get('content-length'));
  if(r.status===200&&n>minimum&&n<18000000)return send(r.body,'NASA PDS');
  if(r.status===200&&!n){
   const body=await r.arrayBuffer();
   if(body.byteLength>minimum&&body.byteLength<18000000)return send(body,'NASA PDS');
  }else await r.body?.cancel();
 }catch{}
 if(sample&&env.BUCKET){
  const object=await env.BUCKET.get('flight/'+sample.id);
  if(object)return send(object.body,'Verified PDS mirror');
 }
 return new Response('Mission file unavailable',{status:502});
}
// Only the byte-identical public NASA reference rasters listed at build time can be seeded.
async function polarReference(request,path,env){
 const atlas=path.startsWith('/polar-data/atlas/');
 const id=path.split('/').at(-1);
 const item=atlas?corridorFiles.find(a=>a.id===id):polarReferences.find(a=>a.id===id);
 if(!item||!env.BUCKET)return new Response('Unknown reference',{status:404});
 const key=(atlas?'polar/atlas/':'polar/nac/')+id;
 return verifiedObject(request,env,key,{id,size:atlas?item.size:1930**2});
}
async function verifiedObject(request,env,key,{id,size}){
 if(request.method==='PUT'){
  if(Number(request.headers.get('content-length'))!==size)return new Response(null,{status:413});
  const bytes=await request.arrayBuffer();
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
  if(hash!==id)return new Response(null,{status:422});
  if(!await env.BUCKET.head(key))await env.BUCKET.put(key,bytes,{sha256:id});
  return new Response(null,{status:204});
 }
 if(request.method!=='GET')return new Response(null,{status:405});
 const data=await env.BUCKET.get(key);
 if(!data)return new Response(null,{status:404});
 return new Response(data.body,{headers:{'Content-Type':'application/octet-stream','Cache-Control':'public, max-age=31536000, immutable','X-Content-Type-Options':'nosniff'}});
}
async function polarBlock(request,path){
 const missing=()=>new Response('Unknown polar block',{status:404});
 if(request.method!=='GET')return missing();
 const d=/^\/polar-data\/dem\/(\d{1,4})\/([1-4])$/.exec(path);
 const i=/^\/polar-data\/image\/(\d{3}S\d{4})\/(\d{1,3})\/(\d{1,3})\/(\d{1,2})$/.exec(path);
 let url,start,size,lengths;
 if(d){
  const entry=polarCatalog.dem[+d[1]];
  if(!entry||+d[1]%85+(+d[2])>85)return missing();
  const blocks=polarCatalog.dem.slice(+d[1],+d[1]+(+d[2]));
  if(blocks.length!==+d[2])return missing();
  lengths=blocks.map(b=>b[1]).join(',');
  start=entry[0];size=blocks.at(-1)[0]+blocks.at(-1)[1]-start;url='https://pgda.gsfc.nasa.gov/data/LOLA_20mpp/LDEM_83S_10MPP_ADJ.TIF';
 }else if(i){
  const tile=polarCatalog.images.find(t=>t[0]===i[1]);
  if(!tile)return missing();
  const columns=Math.ceil(tile[1]/256),row=+i[2],col=+i[3],length=+i[4];
  if(row>=Math.ceil(tile[2]/256)||col+length>columns||length<1||length>10)return missing();
  start=tile[5]+65536*(row*columns+col);size=65536*length;
  url='https://pds.mcp.nasa.gov/data/store/img/lunar_reconnaissance_orbiter/pds4/lroc/lro-l-lroc-5-rdr/LROLRC_2001/EXTRAS/BROWSE/NAC_POLE/NAC_POLE_SOUTH_CM_MAX/NAC_POLE_SOUTH_CM_MAX_P'+tile[0]+'.PYR.TIF';
 }else return missing();
 const end=start+size-1;
 const response=await fetch(url,{redirect:'error',headers:{Range:'bytes='+start+'-'+end,'Accept-Encoding':'identity',...(i?{'User-Agent':'GravitationalResearchPlatform/1.0 (lunar rover research)','Origin':new URL(request.url).origin}:{})}});
 if(response.status!==206||!response.headers.get('content-range')?.startsWith('bytes '+start+'-'+end+'/')||
   (response.headers.has('content-length')&&+response.headers.get('content-length')!==size)){
  await response.body?.cancel();return new Response('Incomplete NASA polar data ('+response.status+')',{status:502});
 }
 return new Response(response.body,{headers:{'Content-Type':'application/octet-stream','Cache-Control':'public, max-age=604800, immutable','X-Content-Type-Options':'nosniff',...(lengths?{'X-Grid-Lengths':lengths}:{})}});
}
export default {
  async fetch(request,env){
    const {pathname}=new URL(request.url);
    if(/^\/polar-data\/(reference|atlas)\/[a-f0-9]{64}$/.test(pathname))return polarReference(request,pathname,env);
    if(pathname.startsWith('/polar-data/')){
      try{return await polarBlock(request,pathname);}catch{return new Response('NASA polar archive unavailable',{status:502});}
    }
    if(pathname.startsWith('/multiday-data/')){
     const file=multidayFiles.find(f=>pathname==='/multiday-data/'+f.id);
     if(file)return verifiedObject(request,env,'flight/'+file.id,file);
    }
    if(pathname.startsWith('/grail-data/')&&pathname==='/grail-data/'+surveyData.id)return verifiedObject(request,env,'flight/'+surveyData.id,surveyData);
    if(pathname.startsWith('/flight-data/'))return flightArchive(request,pathname,env);
    if(pathname.startsWith('/spice-data/')){
      try{return await spiceBlock(request,pathname);}catch{return new Response('NAIF archive unavailable',{status:502});}
    }
    if(pathname.startsWith('/api/')){
      try{return await api(request,env,pathname.slice(5));}
      catch(e){return e instanceof Response?e:reply({error:'Server unavailable. Keep your work open and retry.'},503);}
    }
    const file=pathname==='/'?'/index.html':pathname;
    if(!Object.hasOwn(assets,file)||!['GET','HEAD'].includes(request.method))return new Response('Not found',{status:404});
    const [mime,encoded]=assets[file];
    const data=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
    const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Response(request.method==='HEAD'?null:stream,{headers:{'Content-Type':mime+'; charset=utf-8',
      'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cache-Control':'no-cache'}});
  }
};
