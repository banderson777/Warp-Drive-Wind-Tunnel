'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const M=require('./dist/flight-lab'),manifest=require('./server/flight.json');
const dir=process.argv[2],target=process.argv[3],p=M.defaults;
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const local=name=>fs.readFileSync(dir+'/'+name);
const get=async u=>new Response(local(u.split('/').at(-1)));
async function seed(){
 const url=new URL(target);
 assert.equal(url.protocol,'https:');
 for(const [name,meta] of Object.entries(manifest)){
  const bytes=local(name);
  assert.equal(sha(bytes),meta.id);
  const path=url.origin+'/flight-data/'+name;
  const r=await fetch(path,{method:'PUT',body:bytes,redirect:'error'});
  assert.equal(r.status,204,name+' upload '+r.status);
  const read=await fetch(path);
  assert.equal(sha(Buffer.from(await read.arrayBuffer())),meta.id);
  console.log(name,read.headers.get('X-Flight-Source'),meta.size);
 }
}
async function test(){
 assert.throws(()=>M.validate({...p,day:'2012-07-02'}));
 assert.throws(()=>M.validate({...p,day:'2012-04-31'}));
 assert.throws(()=>M.validate({...p,hour:23}));
 assert.throws(()=>M.validate({...p,mission:'other'}));
 assert.throws(()=>M.parse(M.files(p)[0],Buffer.from('<html>Missing</html>')));
 const worker=(await import('./dist/server/index.js')).default;
 const request=(name,init)=>worker.fetch(new Request('https://study.test/flight-data/'+name,init),{});
 for(const bad of ['gnv1b_2012_04_01_x_04.asc','gnv1b_2012_04_31_a_04.asc','kbr1c_2012_07_02_x_04.asc','other.asc'])
  assert.equal((await request(bad)).status,404);
 const name=M.files(p)[0],size=manifest[name].size;
 assert.equal((await request(name,{method:'PUT',headers:{'content-length':size},body:Buffer.alloc(size)})).status,422);
 if(!dir)return console.log('Validation and archive route tests passed. Provide the directory of PDS reference days to test numerical results.');
 for(const [name,meta] of Object.entries(manifest))assert.equal(sha(local(name)),meta.id);
 const a=await M.run(p,undefined,get),s=a.summary;
 assert.equal(s.orbit_m.n,35);assert.equal(s.tracking_ns.n,179);
 assert(Math.abs(s.orbit_m.rms-.33205848)<.0001);
 assert(Math.abs(s.point_m.rms-36.12152)<.001);
 assert(s.acceleration_um_s2.rms<17&&s.point_acceleration_um_s2.rms>400);
 assert(s.rate_um_s.rms<.4&&s.clock_ns.rms>46&&s.clock_ns.rms<47);
 assert.equal(a.rows[0].orbit_error_m,null);
 assert.equal(a.rows[0].observed_ab_ns,0);
 assert(Math.abs(a.rows[15].range_time_bound_ns-a.rows[15].orbit_error_m/0.299792458)<1e-10);
 await assert.rejects(M.run({...p,digest:'0'.repeat(64)},undefined,get),/changed/);
 const files=M.files(p);
 const records=files.map(name=>M.parse(name,local(name)).rows);
 const track=M.observations(p,records).slice(0,14);
 track.splice(6,1);track[8].delta=null;track[8].clockArc=null;
 const withGap=M.compare(p,track);
 assert.equal(withGap.summary.arcs,2);
 assert.equal(withGap.rows[6].lead_s,0);
 assert.equal(withGap.rows[6].range_time_residual_ns,null);
 assert.equal(withGap.rows[9].observed_ab_ns,0);
 const fake=local(name).toString().replace(' 00000000',' 00000001');
 assert.equal(M.parse(name,Buffer.from(fake)).rejected,1);
 assert.equal(M.bracket([{v:[0,0],arc:0},{v:[10,0],arc:1}],5,true),null);
 const b=await M.run({...p,day:'2012-10-01'},undefined,get);
 assert(b.summary.orbit_m.rms>2&&b.summary.orbit_m.rms<2.1);
 console.log('Verified PDS file hashes, archive restrictions, gaps, quality flags, replay pin and both GRAIL phases.');
 if(process.env.FLIGHT_EXAMPLE){
  fs.writeFileSync(process.env.FLIGHT_EXAMPLE+'.json',JSON.stringify(a,null,2));
  const keys=Object.keys(a.rows[0]);
  fs.writeFileSync(process.env.FLIGHT_EXAMPLE+'.csv',[keys.join(','),...a.rows.map(r=>keys.map(k=>r[k]).join(','))].join('\r\n'));
 }
}
(target?seed():test()).catch(e=>{console.error(e.stack);process.exitCode=1;});
