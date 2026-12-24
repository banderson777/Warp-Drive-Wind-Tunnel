'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),v8=require('node:v8');
const refs=require('./dist/polar-reference.json'),P=require('./dist/afs-polar');
(async()=>{
 const cache=process.argv[2],srv=(await import('./dist/server/index.js')).default;
 const objects=new Map(),env={BUCKET:{head:key=>objects.has(key),put:(key,body)=>objects.set(key,{body}),get:key=>objects.get(key)}};
 const api=(path,method='GET',body)=>srv.fetch(new Request('https://test.invalid'+path,{method,body,headers:body?{'Content-Length':body.length}:{}}),env);
 global.self=global;
 const path='/polar-data/reference/'+refs[1].id;
 assert.equal((await api(path+'a')).status,404);
 assert.equal((await api(path,'PUT',Buffer.alloc(2))).status,413);
 assert.equal((await api(path,'PUT',Buffer.alloc(1930**2))).status,422);
 assert.equal(objects.size,0);
 if(!cache)return;
 global.fetch=async url=>{
  if(url.startsWith('/polar-data/dem/')){
   const [,,,k,n]=url.split('/'),parts=Array.from({length:+n},(_,j)=>fs.readFileSync(cache+'/test-dem-'+(+k+j)));
   return new Response(Buffer.concat(parts.flatMap((b,j)=>j?[Buffer.alloc(8),b]:[b])),{headers:{'X-Grid-Lengths':parts.map(b=>b.length).join(',')}});
  }
  assert(url.startsWith('/polar-data/reference/')||url==='/polar-reference.json');
  return api(url);
 };
 for(const [i,{lat,lon,id}] of refs.entries()){
  const read=span=>v8.deserialize(fs.readFileSync(cache+'/area'+i+'-'+span+'.bin'));
  assert.equal((await api('/polar-data/reference/'+id,'PUT',read(1920).pixels)).status,204);
  for(const span of [960,1920])assert.equal((await P.load({lat,lon,span})).area.digest,read(span).area.digest);
 }
 console.log('All stored crops and elevations match separately sampled NASA windows.');
})().catch(e=>{console.error(e);process.exitCode=1});
