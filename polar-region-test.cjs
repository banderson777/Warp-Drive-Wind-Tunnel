'use strict';
const fs=require('fs'),assert=require('node:assert/strict'),path=require('node:path'),crypto=require('node:crypto');
const C=require('./dist/afs-corridor'),R=require('./dist/afs-region'),A=require('./dist/afs-impact'),atlas=require('./dist/polar-region.json');
const dir=process.argv[2],target=process.argv[3];
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
async function check(){
 const manifest=Object.values(atlas.tiles);
 if(!dir)throw Error('Supply the folder with the verified regional blocks');
 const store=new Map();
 for(const {id,size} of manifest){
  const b=fs.readFileSync(path.join(dir,id));assert.equal(b.length,size);assert.equal(sha(b),id);store.set(id,b);
 }
 if(target){
  assert.equal(new URL(target).protocol,'https:');
  let done=0;
  async function upload(){
   while(manifest.length){
    const {id}=manifest.shift(),url=new URL('/polar-data/atlas/'+id,target);
    for(let i=0;;i++)try{
     const r=await fetch(url,{method:'PUT',body:store.get(id),redirect:'error'});assert(r.ok,'Storage '+r.status);
     const read=await fetch(url);assert(read.ok);assert.equal(sha(Buffer.from(await read.arrayBuffer())),id);
     if(++done%10===0)console.log(done);break;
    }catch(e){if(i===3)throw e;await new Promise(r=>setTimeout(r,2000));}
   }
  }
  await Promise.all(Array.from({length:4},upload));console.log(done,'hosted tiles verified');return;
 }
 const get=async url=>new Response(store.get(url.split('/').at(-1)));
 const load=(p,wide=false)=>R.open(atlas,[p.start,p.end].map(C.coords),()=>{},get,wide);
 const p={...C.defaults,region:2,start:6,end:11,speed:3,rough:25,capacity:15000};
 const sites=C.networks[2].sites.slice(0,9);assert.equal(sites.length,9);
 assert.throws(()=>R.project(79,20));assert.throws(()=>R.project(89,200));
 for(const south of [80,82,84,86,88,89.9,90])for(const east of [-180,-90,0,40,180]){
  const v=R.project(south,east);assert(R.valid(v));assert(Math.abs(R.degrees(v)[0]-south)<.00003);
 }
 const near=await load(p),r=await C.plan(near,p);
 assert.equal(near.step,80);assert(r.options.length>=1);
 const {rows,impact}=r.options[0];
 assert(impact.peak_position_change_m<.0001);
 for(const a of rows){
  assert(Number.isFinite(a.surface_g_m_s2)&&Number.isFinite(a.terrain_m));
  if(a.frozen_clock_delta_ps!=null)assert(Math.abs(a.frozen_clock_delta_ps-a.rover_vs_start_ps)<.01);
 }
 const obs=rows.slice(0,5).map(a=>[Date.parse(a.utc),a.clock_ns+2,a.position_m+3]),comparison=A.analyze(rows,obs);
 assert(Math.abs(comparison.clock_residual_rms_ns-2)<1e-7&&Math.abs(comparison.position_residual_rms_m-3)<1e-7);
 assert.equal(A.correlation([[1,1],[1,2],[1,3]]),null);
 assert.equal(A.correlation([[1,3],[2,2],[3,1]]),-1);
 console.log('Control',r.options[0].summary.distance_km,rows.at(-1).rover_vs_start_ps,impact.peak_position_change_m,impact.model_r);
 const wide=await load(p,true);
 let count=0,failed=[];
 for(const [i,start] of sites.entries())for(const end of sites.slice(i+1)){
  const q={...p,start,end},[x,y]=[start,end].map(C.coords);
  const local=Math.max(Math.abs(x[0]-y[0]),Math.abs(x[1]-y[1]))<=110000;
  const g=local?await load(q):wide;
  const a=C.search(g,q);
  if(a.error){failed.push([start,end,a.error]);continue;}
  for(const t of a.tracks)for(const [, , ,k] of t)assert(a.open[k]);
  count++;
 }
 console.log('Region pairs',count,'of 36',failed);assert.equal(count,36);
 const pole=await load({...p,start:1,end:2});
 const detail=await pole.detail(0,0);assert.equal(detail.length,90000);
 // Bilinear interpolation of the four native PGDA samples, after the 0.25 m quantization.
 assert.equal(pole.sample(0,0),(1297.75+1285.5+1297.5+1282.25)/4);
 assert.equal(pole.sample(-.04,.04),1297.75);assert.equal(pole.sample(.04,-.04),1282.25);
 const q={...p,start:R.project(80,0),end:R.project(80,180),rough:35,slope:22,flight:false};
 const full=await C.plan(wide,q);
 assert(full.options[0].summary.distance_km>600);
 console.log('Pole-crossing distance',full.options[0].summary.distance_km);
}
check().catch(e=>{console.error(e);process.exitCode=1});
