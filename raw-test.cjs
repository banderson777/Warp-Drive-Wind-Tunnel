'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const M=require('./dist/flight-lab'),R=require('./dist/raw-timing');
const dir=process.argv[2],read=name=>fs.readFileSync(dir+'/'+name);
const config={...M.defaults,...R.params,mission:'raw'};
async function test(){
 assert.throws(()=>M.validate({...config,drift:0}));
 assert.throws(()=>M.validate({...config,mask:92}));
 // Known clock and motion coefficients with arbitrary quadratic drift and two arcs.
 const fake=Array.from({length:240},(_,i)=>{
  const g=Math.sin(i/30),k=Math.cos(i/20);
  return {gravity_ab_ns:g,motion_ab_ns:k,clock_arc:i<125?1:2,observed_ab_ns:5*g+3*k+i*i+.02*i+(i<125?31:82)};
 });
 const joint=R.estimate(fake,2);
 assert(Math.abs(joint.joint_gravity_scale-5)<1e-7&&Math.abs(joint.joint_motion_scale-3)<1e-7);
 for(const r of fake)r.motion_ab_ns=2*r.gravity_ab_ns;
 assert.equal(R.estimate(fake,2).joint_gravity_scale,null);
 const worker=(await import('./dist/server/index.js')).default;
 for(const name of ['s7300_2012_04_01_x_04.dat','s7300_2012_04_01_a_04.asc','ltb00_2012_04_01_a_04.asc','clk1a_2012_04_01_b_04.dat']){
  assert.equal((await worker.fetch(new Request('https://lab.test/flight-data/'+name),{})).status,404);
 }
 if(!dir)return;
 const name=M.files(config)[5],buf=read(name);
 const parsed=R.parse(name,buf);
 assert.equal(parsed.rows.length,8658);
 assert(Math.abs(parsed.rows[0].metres-9338907.733432978)<1e-6);
 const offset=buf.indexOf(Buffer.from('bbbd00424f42534471666974','hex'));
 assert(offset>=0);buf[offset+26]^=1;
 assert.equal(R.parse(name,buf).rejected,1);
 assert.throws(()=>R.parse(name,buf.subarray(0,buf.length-16)));
 const local=async u=>new Response(read(u.split('/').at(-1)));
 let matches=0;
 for(const day of ['2012-04-01','2012-10-01','2012-04-02']){
  const p={...config,day},names=M.files(p);
  if(!fs.existsSync(dir+'/'+names[5]))continue;
  const a=await M.run(p,undefined,local);
  const {summary:s,isolation:f}=a;
  assert(!a.sources.some(v=>/clk1b|del1a/.test(v.name)));
  assert(s.clock_ns.n>=170&&f.retained_percent<.1);
  assert(a.rows.filter(r=>r.pdop&&!r.link_a&&!r.link_b).every(r=>r.afs_position_m===0));
  console.log(day,s.clock_ns.rms,s.afs_position_m.rms,s.affected_position_m.rms,f.projected_code_rms_ns);
  if(day===config.day){
   assert.equal(f.n,180);assert(Math.abs(f.signature_rms_ns-.01355174)<1e-6);
   assert(Math.abs(s.afs_position_m.rms-.000622256)<1e-7);
   if(process.env.RAW_EXAMPLE){
    const file=process.env.RAW_EXAMPLE;
    fs.writeFileSync(file+'.json',JSON.stringify(a,null,2));
    const keys=Object.keys(a.rows[0]);
    fs.writeFileSync(file+'.csv',[keys.join(','),...a.rows.map(r=>keys.map(k=>r[k]).join(','))].join('\r\n'));
   }
  }
  for(const name of names.slice(5)){
   const ref=name.replace('s7300','sbr1a').replace('.dat','.asc');
   if(!fs.existsSync(dir+'/'+ref))continue;
   const codes=new Map(read(ref).toString().split('END OF HEADER')[1].trim().split(/\r?\n/).map(line=>line.trim().split(/\s+/)).filter(v=>v[5].endsWith('1')&&+v[6]===0).map(v=>[+v[0],+v[7]]));
   const bias=R.parse(names[2],read(names[2])).rows.filter(r=>r[0]<=a.rows[0].tdb_s).at(-1)[1];
   for(const r of R.parse(name,read(name)).rows){
    const tag=r.tag+bias;if(!codes.has(tag))continue;
    assert(Math.abs(codes.get(tag)-r.metres)<1e-6);matches++;codes.delete(tag);
   }
   assert.equal(codes.size,0);
  }
 }
 console.log(matches,'Level 1A cross-checks passed.');
}
test().catch(e=>{console.error(e.stack);process.exitCode=1;});
