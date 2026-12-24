'use strict';
// Assemble a reusable atlas from the same indexed PDS and PGDA blocks as single-window studies.
const fs=require('node:fs'),P=require('./dist/afs-polar'),z=require('node:zlib'),crypto=require('node:crypto');
const folder=process.argv[2],target=process.argv[3]==='--resume'?null:process.argv[3],manifest={version:1,images:{},terrain:{}};
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const lines=[[6,7],[1,2]];
const keys=new Set();
for(const [a,b] of lines){
 const [[x,y],[u,v]]=[a,b].map(i=>{const [,lat,lon]=P.places[i],r=P.describe({lat,lon,span:960}).regions[0];return [r.cx,r.cy]});
 for(let i=Math.round(Math.min(x,u)/1920)-1;i<=Math.round(Math.max(x,u)/1920)+1;i++)
 for(let j=Math.round(Math.min(y,v)/1920)-1;j<=Math.round(Math.max(y,v)/1920)+1;j++){
  const f=Math.max(0,Math.min(1,((i*1920-x)*(u-x)+(j*1920-y)*(v-y))/((u-x)**2+(v-y)**2)));
  if((a===6||i<0||i===0&&j<=0)&&Math.hypot(x+f*(u-x)-1920*i,y+f*(v-y)-1920*j)<2190)keys.add(i+','+j);
 }
}
async function build(){
 if(!folder)throw Error('Supply a cache directory');
 fs.mkdirSync(folder,{recursive:true});
 const srv=(await import('./dist/server/index.js')).default;
 const raw=async path=>{
  await new Promise(resolve=>setTimeout(resolve,1100));
  const r=await srv.fetch(new Request('https://test.invalid/polar-data/'+path),{});
  if(!r.ok)throw Error(path+' '+await r.text());
  return Buffer.from(await r.arrayBuffer());
 };
 const get=async path=>{
  if(path.startsWith('image/')){
   const file=folder+'/test-'+path.replaceAll('/','-');
   if(!fs.existsSync(file))fs.writeFileSync(file,await raw(path));
   return new Response(fs.readFileSync(file));
  }
  const [,k,n]=path.split('/'),blocks=[];
  for(let i=+k;i<+k+(+n);i++){
   const file=folder+'/test-dem-'+i;
   if(!fs.existsSync(file))fs.writeFileSync(file,await raw('dem/'+i+'/1'));
   const b=fs.readFileSync(file);
   manifest.terrain[i]={id:sha(b),size:b.length};blocks.push(b);
  }
  return new Response(Buffer.concat(blocks.flatMap((b,i)=>i?[Buffer.alloc(8),b]:[b])),{headers:{'X-Grid-Lengths':blocks.map(b=>b.length).join(',')}});
 };
 if(process.argv.includes('--resume'))Object.assign(manifest,require('./dist/corridor-atlas.json'));
 console.log(keys.size,'tiles');
 for(const key of keys){
  if(manifest.images[key])continue;
  const [i,j]=key.split(',').map(Number),x=i*1920+5,y=j*1920-5;
  const d=await P.load({lat:-90+Math.atan(Math.hypot(x,y)/3474800)*360/Math.PI,lon:Math.atan2(x,y)*180/Math.PI,span:1920},()=>{},get);
  if(d.cx!==x||d.cy!==y)throw Error('Projection mismatch');
  const pixels=Buffer.alloc(1920**2);
  for(let y=0;y<1920;y++)pixels.set(d.pixels.subarray(y*1930,y*1930+1920),y*1920);
  const image=z.deflateSync(pixels),id=sha(image);
  fs.writeFileSync(folder+'/'+id,image);
  manifest.images[key]={id,size:image.length,sectors:d.sources.slice(1).map(s=>s.split('_P').at(-1).split('.')[0])};
  console.log(key,image.length,Object.keys(manifest.terrain).length);
  fs.writeFileSync('dist/corridor-atlas.json',JSON.stringify(manifest)+'\n');
 }
}
async function upload(){
 const atlas=require('./dist/corridor-atlas.json');
 if(!target.startsWith('https://'))throw Error('HTTPS site required');
 const jobs=[...Object.entries(atlas.terrain).map(([key,e])=>[e,folder+'/test-dem-'+key]),...[...Object.values(atlas.preview),...Object.values(atlas.images)].map(e=>[e,folder+'/'+e.id])];
 let done=0;
 async function send(){
  while(jobs.length){
   const [{id},file]=jobs.shift(),body=fs.readFileSync(file);
   if(sha(body)!==id)throw Error('Local digest mismatch '+file);
   const url=new URL('/polar-data/atlas/'+id,target);
   for(let retry=0;;retry++)try{
    const r=await fetch(url,{method:'PUT',body,redirect:'error'});
    if(!r.ok)throw Error('Storage error '+r.status);
    const read=await fetch(url);if(!read.ok||sha(Buffer.from(await read.arrayBuffer()))!==id)throw Error('Readback mismatch');
    if(++done%10===0)console.log(done);
    break;
   }catch(e){if(retry===3)throw e;await new Promise(r=>setTimeout(r,2000));}
  }
 }
 await Promise.all(Array.from({length:4},send));console.log('Verified',done);
}
(target?upload():build()).catch(e=>{console.error(e);process.exitCode=1});
