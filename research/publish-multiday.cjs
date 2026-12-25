'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const joint=process.argv[3]==='joint',segments=process.argv[3]==='segments';
const adaptive=process.argv[3]==='adaptive';
const {files}=adaptive?require('../dist/adaptive.json'):segments?require('../dist/segmented.json'):joint?require('../dist/joint-orbits.json'):require('../dist/multiday.json');
const hash=b=>require('crypto').createHash('sha256').update(b).digest('hex');
async function run(){
 const site=new URL(process.argv[2]);
 assert.equal(site.protocol,'https:');
 for(const f of files){
  const url=new URL('/multiday-data/'+f.id,site),body=fs.readFileSync((adaptive?'research/adaptive-data/':segments?'research/segment-data/':joint?'research/joint-data/':'research/multiday-data/')+f.name);
  assert.equal(body.length,f.size);assert.equal(hash(body),f.id);
  const put=await fetch(url,{method:'PUT',body,redirect:'error',signal:AbortSignal.timeout(90000)});
  assert.equal(put.status,204);
  const get=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(90000)});
  assert.equal(get.status,200);
  assert.equal(hash(Buffer.from(await get.arrayBuffer())),f.id);
  console.log(f.name,f.size,'verified');
 }
}
run().catch(e=>{console.error(e);process.exitCode=1;});
