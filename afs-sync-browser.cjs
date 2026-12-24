'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawn}=require('node:child_process');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.EDGE});
 const p=await b.newPage({viewport:{width:1350,height:920}});
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'sync-test-'));
 const errors=[];p.setDefaultTimeout(12000);
 p.on('pageerror',e=>errors.push(e));
 const click=k=>p.click('#tx-'+k),snap=()=>p.evaluate(()=>CableView.snapshot());
 async function file(k){
  const [f]=await Promise.all([p.waitForEvent('download'),click(k)]);
  return fs.readFileSync(await f.path(),'utf8');
 }
 async function upload(k,content){
  const [f]=await Promise.all([p.waitForEvent('filechooser'),click(k)]);
  await f.setFiles({name:'test.json',mimeType:'application/json',buffer:Buffer.from(content)});
 }
 let child;
 try{
  await p.goto(process.env.RFURL+'#afs-tx');await p.waitForSelector('#tx-channels table');
  await p.selectOption('#tx-seconds','1');
  const plan=await file('download'),f=path.join(dir,'plan.json'),r=f+'.out';
  fs.writeFileSync(f,plan);
  child=spawn(process.env.RFPY,['-B','-u','dist/afs-sync.py',f,'--demo','--origin',new URL(process.env.RFURL).origin,'--report',r]);
  child.stderr.on('data',x=>console.error(String(x)));
  const key=await new Promise((resolve,reject)=>{
   let s='';
   child.stdout.on('data',x=>{s+=x;const found=s.match(/monitor key: ([\w-]{43})/);if(found)resolve(found[1]);});
   child.on('exit',()=>reject(Error('Unexpected exit')));
  });
  const url='http://127.0.0.1:48674/timing';
  assert.equal((await fetch(url,{headers:{Origin:new URL(process.env.RFURL).origin}})).status,403);
  assert.equal((await fetch(url,{headers:{Origin:'https://example.org',Authorization:'Bearer '+key}})).status,403);
  assert.equal((await fetch(url,{method:'POST'})).status,501);
  await p.fill('#tx-key',key);await click('connect');
  await p.waitForSelector('#tx-phase:has-text("waiting")');
  child.stdin.write('\n');
  await p.waitForSelector('#tx-phase:has-text("measuring")');
  await p.waitForSelector('#tx-phase:has-text("complete")');
  child.stdin.end('\n');
  const v=await snap();assert.equal(v.timing.rows.length,50);assert.equal(v.timing.mode,'demo');assert.ok(!JSON.stringify(v).includes(key));
  assert.equal(await p.inputValue('#tx-key'),'');
  assert.equal((await file('timingcsv')).trim().split('\n').length,51);
  await p.selectOption('#tx-plot','residual');
  if(process.env.PREVIEW)await p.locator('#tx-sync').screenshot({path:process.env.PREVIEW+'sync.png'});
  await click('motion');assert.equal((await snap()).timing,null);
  await upload('import',fs.readFileSync(r));await p.waitForSelector('#tx-note:has-text("different plan")');
  await upload('load',plan);await p.waitForSelector('#tx-status:has-text("restored")');
  await upload('import',fs.readFileSync(r));await p.waitForSelector('#tx-note:has-text("Imported")');
  assert.deepEqual(await snap(),v);
  await click('save');await p.fill('#rn-title','Timing trial');await p.click('#rn-save');await p.waitForSelector('#rn-list summary');
  await p.reload();await p.click('#rn-open');await p.click('#rn-list summary');await p.getByText('Replay & open',{exact:true}).click();
  await p.waitForSelector('#tx-phase:has-text("snapshot")');assert.deepEqual(await snap(),v);
  await p.setViewportSize({width:390,height:820});await p.click('#tx-setup summary');
  assert.ok(await p.evaluate(()=>document.querySelector('#tx-sync').scrollWidth<=document.querySelector('#tx-sync').clientWidth+1));
  assert.deepEqual(errors,[]);
  console.log('Loopback demo, access controls, calibration, live plot, CSV, plan matching, replay and mobile passed.');
 }finally{if(child&&child.exitCode==null)child.kill();await b.close();}
})().catch(e=>{console.error(e.message);process.exitCode=1;});
