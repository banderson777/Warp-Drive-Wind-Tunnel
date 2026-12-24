'use strict';
const B=require('./dist/afs-bench'),A=require('./dist/afs-codec'),M=require('./dist/afs-rf'),assert=require('node:assert/strict');
const s=B.defaults;
const close=(x,y,t=1e-5)=>assert.ok(Math.abs(x-y)<t,x+' vs '+y);
async function fullFrame(){
 // Generate a 12-second, 16.384 MS/s signal in bounded blocks, without allocating a 1.57 GB buffer.
 const msg=M.geometry(M.defaults).links[0].msg,frame=A.frame(msg);
 const [I,Q,T]=A.codes(1),n=32768;
 const patterns=[0,1,2,3].map(c=>{
  const a=new Float32Array(n*2);
  for(let i=0;i<n;i++){
   a[2*i]=.4*(c&2?-1:1)*I[Math.floor(i*2046/n)];
   a[2*i+1]=.4*(c&1?-1:1)*Q[Math.floor(i*10230/n)];
  }
  return a;
 });
 const blob={size:6000*n*8,slice(start,end){
  return {async arrayBuffer(){
   const a=new Float32Array((end-start)/4);
   for(let j=0;j<a.length;j+=n*2){
    const i=(start/4+j)/(n*2),q=[-1,-1,-1,1][i%4]*T[i>>2];
    a.set(patterns[2*frame[i]+ +(q<0)].subarray(0,a.length-j),j);
   }
   return a.buffer;
  }};
 }};
 const r=await B.analyze(blob,{...s,duration:12000,rate:16384000});
 assert.ok(r.locked);assert.ok(r.frame.blocks.every(x=>x.valid));assert.equal(r.frame.message.id,1);assert.equal(r.frame.toi,msg.toi);
 console.log('Complete streamed I/Q frame decoded. All three subframes accepted.');
}
(async()=>{
 const p=B.pvt('elapsed_s,east_m,north_m,up_m,time_error_ns\n0,3,4,0,2\n1,0,0,5,-2');
 close(p.position_m,5);close(p.time_ns,2);close(p.bias_ns,0);
 assert.throws(()=>B.pvt('elapsed_s,east_m,north_m,up_m,time_error_ns\n1,0,0,1,5\n1,2,3,4,1'));
 assert.throws(()=>B.csvIQ('i,q\n1,NaN'));
 assert.throws(()=>B.metadata({global:{},captures:[]}));
 assert.deepEqual([...B.csvIQ('sample,i,q\n0,1,-1\n1,-1,1')],[1,-1,-1,1]);
 for(const [k,size] of Object.entries(B.formats)){
  const a=new ArrayBuffer(size),d=new DataView(a),le=k.endsWith('_le');
  if(size===8)d.setFloat32(0,-.5,le);
  if(size===4)d.setInt16(0,-16384,le);
  if(size===2)d.setInt8(0,k==='ci8'?-64:64);
  close(B.unpack(a,{format:k,swap:true})[1],-.5,.01);
 }
 const ref=await B.reference(M.defaults,1,20),raw=new Float32Array(await ref.arrayBuffer());
 const r=await B.analyze(ref,s);
 assert.ok(r.locked);close(r.frequency_Hz,3,.3);
 const delayed=new Float32Array(raw.length+10000);delayed.set(raw,10000);
 const d=await B.analyze(new Blob([delayed]),s);
 assert.ok(d.locked);close(d.delay_ns-r.delay_ns,5000e9/s.rate,60);
 const c=await B.analyze(ref,{...s,cal:13});close(c.delay_ns,r.delay_ns-13);
 const lost=await B.analyze(new Blob([new Uint8Array(40920*8)]),s);assert.ok(!lost.locked);assert.equal(lost.frequency_Hz,null);
 const short=await B.analyze(ref.slice(0,4096*8),s);assert.equal(short.reason,'Spectrum only');
 const wav=Buffer.alloc(44);wav.write('RIFF');wav.writeUInt32LE(36+ref.size,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(3,20);wav.writeUInt16LE(2,22);wav.writeUInt32LE(s.rate,24);wav.writeUInt16LE(32,34);wav.write('data',36);wav.writeUInt32LE(ref.size,40);
 const w=await B.waveHeader(new Blob([wav,ref]));assert.equal(w.data.size,ref.size);assert.equal(w.rate,s.rate);
 if(process.env.FULL)await fullFrame();
 console.log('SDR formats, tuning, phase, log comparison and short-capture tests passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});
