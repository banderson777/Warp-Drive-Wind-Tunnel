'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),z=require('node:zlib');
const C=require('./dist/afs-corridor'),atlas=require('./dist/corridor-atlas.json'),folder=process.argv[2];
(async()=>{
 const worker=(await import('./dist/server/index.js')).default;
 const path='/polar-data/atlas/',key=Object.values(atlas.preview)[0],cache=new Map();
 const env={BUCKET:{put:(k,v)=>cache.set(k,v),head:k=>cache.has(k),get:k=>cache.has(k)?{body:cache.get(k)}:null}};
 function get(url,body){
  return worker.fetch(new Request('https://test.invalid'+url,body?{method:'PUT',body,headers:{'Content-Length':body.length}}:{}),env);
 }
 assert.equal((await get(path+key.id,Buffer.alloc(key.size))).status,422);
 assert.equal((await get(path+key.id,Buffer.alloc(2))).status,413);
 assert.equal((await get(path+'f'.repeat(64))).status,404);
 assert.equal(cache.size,0);assert.throws(()=>C.validate({...C.defaults,end:1}));
 assert.throws(()=>C.validate({...C.defaults,rough:NaN}));
 if(!folder)return;
 const read=f=>fs.readFileSync(folder+'/'+f);
 for(const [k,e] of Object.entries(atlas.terrain))assert.equal((await get(path+e.id,read('test-dem-'+k))).status,204);
 for(const e of [...Object.values(atlas.images),...Object.values(atlas.preview)])assert.equal((await get(path+e.id,read(e.id))).status,204);
 assert([...cache.keys()].every(k=>k.startsWith('polar/atlas/')));
 const g=await C.open(atlas,0,()=>{},get);
 // An inset across the boundary between adjacent 1 m images must be pixel-identical on both sides.
 const sample=await g.detail(73920,117120);
 for(const [side,k] of ['38,61','39,61'].entries()){
  const image=z.inflateSync(read(atlas.images[k].id));
  for(let r=0;r<300;r++){
   const a=(r+810)*1920+(side?0:1770),b=r*300+150*side;
   assert(Buffer.from(sample.subarray(b,b+150)).equals(image.subarray(a,a+150)));
  }
 }
 const a=await C.plan(g,C.defaults);
 assert.equal(a.options.length,2);assert.equal(a.options[0].orbit.mode,'Bundled CSPICE week');
 await assert.rejects(C.plan(g,{...C.defaults,digest:'0'.repeat(64)}),/fingerprint/);
 for(const {rows,summary,links} of a.options){
  assert(rows.length>1000&&summary.distance_km>13.6&&summary.distance_km<16);
  assert(summary.min_g>1.5&&summary.max_g<1.75&&summary.min_g<summary.max_g);
  assert.equal(rows[0].rover_vs_start_ps,0);assert(summary.no_gravity_rms_ns>summary.rms_ns);
  assert(links.some(s=>s[0][3]===1)&&links.some(s=>s[0][3]===0));
  let integral=0;
  rows.forEach((r,i)=>{
   const j=g.cell(r.grid_x_m,r.grid_y_m);assert(a.open[j]);
   assert.equal(r.links,links[i].filter(v=>v[3]).length);
   if(!i)return;
   const prev=rows[i-1];assert(a.open[g.cell(prev.grid_x_m,r.grid_y_m)]&&a.open[g.cell(r.grid_x_m,prev.grid_y_m)]);
   assert(Math.hypot(prev.grid_x_m-r.grid_x_m,prev.grid_y_m-r.grid_y_m)<14.15);
   integral+=(prev.delta_potential_J_kg+r.delta_potential_J_kg)*.5e12*(r.time_s-prev.time_s)/299792458**2;
   assert(Math.abs(integral-r.rover_vs_start_ps)<1e-6);
  });
 }
 const subset=a.options[0].rows[90],q=await C.plan(g,{...C.defaults,flight:false,end:[Math.round(subset.grid_x_m),Math.round(subset.grid_y_m)],mask:45,count:6,utc:Date.UTC(2030,3,1)});
 assert(q.options[0].rows.some(r=>r.position_m===null&&r.without_gravity_ns===null));
 const pole=await C.open(atlas,1,()=>{},get),settings={...C.defaults,region:1,start:1,end:2};
 assert(C.search(pole,settings).error);
 assert(C.search(pole,{...settings,slope:25}).tracks.length);
 console.log('Verified',cache.size,'public blocks, lossless seam, A* paths, clock integral, LRO visibility, coverage gaps and terrain limits.');
})().catch(e=>{console.error(e);process.exitCode=1});
