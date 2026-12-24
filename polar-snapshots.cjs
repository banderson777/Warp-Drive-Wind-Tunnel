'use strict';
// Build full-resolution public reference rasters from NASA. No researcher credentials or data.
const fs=require('node:fs'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const P=require('./dist/afs-polar'),v8=require('node:v8');
const dir=process.argv[2],target=process.argv[3];
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
async function run(){
 assert(dir,'Supply a local archive cache directory.');
 fs.mkdirSync(dir,{recursive:true});
 const srv=(await import('./dist/server/index.js')).default;
 const get=async path=>{
  const file=dir+'/test-'+path.replaceAll('/','-');
  if(path.startsWith('image/')&&fs.existsSync(file))return new Response(fs.readFileSync(file));
  if(path.startsWith('dem/')){
   const [,start,n]=path.split('/'),files=Array.from({length:+n},(_,j)=>dir+'/test-dem-'+(+start+j));
   if(files.every(f=>fs.existsSync(f))){
    const blocks=files.map(f=>fs.readFileSync(f));
    return new Response(Buffer.concat(blocks.flatMap((b,j)=>j?[Buffer.alloc(8),b]:[b])),{headers:{'X-Grid-Lengths':blocks.map(a=>a.length).join(',')}});
   }
  }
  const r=await srv.fetch(new Request('https://test.invalid/polar-data/'+path),{});
  if(path.startsWith('image/')&&r.ok)fs.writeFileSync(file,new Uint8Array(await r.clone().arrayBuffer()));
  return r;
 };
 const manifest=[];
 for(const [i,[name,lat,lon]] of P.places.entries()){
  const file=dir+'/area'+i+'-1920.bin';
  if(!fs.existsSync(file))fs.writeFileSync(file,v8.serialize(await P.load({lat,lon,span:1920},()=>{},get)));
  const raster=v8.deserialize(fs.readFileSync(file)),b=Buffer.from(raster.pixels);
  assert.equal(b.length,1930**2);assert.equal(raster.area.lat,lat);assert.equal(raster.area.lon,lon);
  const small=dir+'/area'+i+'-960.bin';
  if(fs.existsSync(small)){
   const other=Buffer.from(v8.deserialize(fs.readFileSync(small)).pixels);
   for(let j=0;j<970;j++)assert(b.subarray((j+480)*1930+480,(j+480)*1930+1450).equals(other.subarray(j*970,(j+1)*970)));
  }
  const id=sha(b);
  manifest.push({lat,lon,id});
  if(target){
   assert.equal(new URL(target).protocol,'https:');
   const url=new URL('/polar-data/reference/'+id,target);
   const response=await fetch(url,{method:'PUT',body:b,redirect:'error'});
   assert(response.ok,'Upload failed '+response.status+' '+(await response.text()).slice(0,120));
   const read=await fetch(url);assert(read.ok);assert.equal(sha(Buffer.from(await read.arrayBuffer())),id);
  }
  console.log(name,id.slice(0,10));
 }
 if(!target)fs.writeFileSync('dist/polar-reference.json',JSON.stringify(manifest,null,2)+'\n');
}
run().catch(e=>{console.error(e);process.exitCode=1});
