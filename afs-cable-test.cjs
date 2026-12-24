'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{execFileSync}=require('node:child_process');
const assert=require('node:assert/strict'),M=require('./dist/afs-rf'),X=require('./dist/afs-cable'),A=require('./dist/afs-codec'),B=require('./dist/afs-bench');
const m=M.defaults,p=X.defaults,tag='0123456789abcdef';
const epoch=(opts)=>X.plan(m,{...p,...opts}).channels[0].points[0];
assert.ok(epoch({}).rel_ns>40);
assert.equal(epoch({gravity:false,motion:false,path:false}).rel_ns,0);
assert.ok(Math.abs(epoch({gravity:false}).rel_ns-epoch({}).rel_ns-epoch({}).gravity_ns)<1e-7);
assert.ok(Math.abs(epoch({moving:true}).doppler_Hz)>5);
assert.ok(X.plan(m,{...p,source:0}).exposure.position_m>1);
for(const id of [1,3,8]){
 const b=X.pack(m,{...p,source:id},tag).channels[0];
 const seq=Array.from(b.frame,c=>Number.parseInt(c,16).toString(2).padStart(4,'0')).join('');
 assert.equal(A.read(Array.from(seq,x=>x==='0'?12:-12)).message.id,id);
}
assert.throws(()=>X.validate(m,{...p,seconds:6000}));
assert.throws(()=>X.receipt({options:p,tag},{format:'afs-cable-receipt-1',tag:'other'}));
(async()=>{
 if(!process.env.RFPY)return;
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'afs-cable-'));
 const opts={...p,seconds:process.env.FULL?12:.1};
 const paths=['study.json','render','receipt.json'].map(x=>path.join(temp,x));
 const [file,prefix,receipt]=paths,data=prefix+'.sigmf-data',meta=prefix+'.sigmf-meta';
 try{
  const plan=X.pack(m,opts,tag);
  fs.writeFileSync(file,JSON.stringify(plan));
  const run=(...args)=>execFileSync(process.env.RFPY,['-B','dist/afs-cable.py',file,...args],{encoding:'utf8'});
  assert.match(run(),/No device opened/);
  console.log(run('--render',prefix,'--receipt',receipt).slice(-220));
  X.receipt({tag,options:opts},JSON.parse(fs.readFileSync(receipt)));
  const config=B.metadata(JSON.parse(fs.readFileSync(meta)));
  const blob=await fs.openAsBlob(data);
  assert.equal(blob.size,plan.samples*8);
  const r=await B.analyze(blob,{...B.defaults,...config,duration:Math.round(1000*(opts.seconds+.06))});
  console.log(r.reason,r.coarse_Hz,r.frequency_Hz,r.lock_pct,r.delay_ns,r.frame?.blocks.map(b=>b.valid));
  assert.ok(r.locked);
  if(process.env.FULL){
   assert.ok(r.frame?.blocks.every(b=>b.valid));assert.equal(r.frame.message.toi,m.toi);assert.equal(r.frame.message.id,1);
  }
 }finally{
  for(const x of [file,data,meta,receipt])if(fs.existsSync(x))fs.unlinkSync(x);
  fs.rmdirSync(temp);
 }
})().then(()=>console.log('Cable plan, profile and offline playback checks passed.')).catch(e=>{console.error(e);process.exitCode=1;});
