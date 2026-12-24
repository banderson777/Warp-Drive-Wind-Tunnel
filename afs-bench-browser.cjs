'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),{spawn}=require('node:child_process');
const {pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.EDGE});
 const p=await browser.newPage({viewport:{width:1340,height:930}});
 p.setDefaultTimeout(14000);
 p.on('requestfailed',request=>console.log('network',request.url().slice(0,60),request.failure()?.errorText));p.on('console',msg=>{if(msg.type()==='error')console.log(msg.text().slice(0,340));});
 const errors=[];p.on('pageerror',e=>{errors.push(e);console.error(e.message);});
 let worker=0;p.on('worker',()=>worker++);
 const click=k=>p.click('#hil-'+k),ready=()=>p.waitForSelector('#hil-results'),snap=()=>p.evaluate(()=>HILView.snapshot());
 async function download(k){
  const [f]=await Promise.all([p.waitForEvent('download'),click(k)]);
  return fs.readFileSync(await f.path());
 }
 async function shot(name){
  if(!process.env.PREVIEW)return;
  await p.evaluate(()=>document.querySelector('#hil-lab').scrollIntoView({behavior:'instant'}));
  await p.screenshot({path:process.env.PREVIEW+name+'.png'});
 }
 let child;
 try{
  await p.goto((process.env.RFURL||pathToFileURL(__dirname+'/dist/index.html').href)+'#afs-hil');
  await p.waitForSelector('#hil-data:enabled');await shot('hil-open');
  await click('quick');await ready();await shot('hil-run');
  const sim=await snap();assert.ok(sim.input.locked);assert.equal(sim.source,'Software loopback');
  const meta=await download('rxmeta'),data=await download('rxdata');
  const file=(name,buffer)=>({name,buffer,mimeType:'application/octet-stream'});
  await click('recording');
  await p.setInputFiles('#hil-files',[file('rx.sigmf-meta',meta),file('rx.sigmf-data',data)]);
  await p.waitForFunction(()=>document.querySelector('#hil-fileinfo').textContent.includes('loaded'));
  await click('run');await ready();
  const x=await snap();assert.equal(x.source,'SigMF · synthetic');assert.deepEqual(x.input,sim.input);
  await p.setInputFiles('#hil-pvt',file('trace.csv',Buffer.from('elapsed_s,east_m,north_m,up_m,time_error_ns\n0,3,4,0,10\n1,0,0,5,-10')));
  await p.waitForSelector('#hil-remove');assert.equal((await snap()).pvt.position_m,5);
  assert.match((await download('table')).toString(),/position_RMS_m/);
  const report=await download('report');assert.ok(report.length<1e6);
  await click('share');assert.match(await p.textContent('#hil-status'),/Sign in/);
  await click('save');await p.fill('#rn-title','Capture comparison');await p.click('#rn-save');await p.waitForSelector('#rn-list summary');
  await p.reload();await p.click('#rn-open');await p.click('#rn-list summary');await p.getByText('Replay & open',{exact:true}).click();await ready();
  assert.deepEqual(await snap(),JSON.parse(report));assert.ok(await p.isDisabled('#hil-series'));
  await click('model');await p.waitForSelector('#rf-results');await p.click('#hil-link');
  await p.waitForSelector('#hil-data:enabled');
  await p.setInputFiles('#hil-json',file('report.json',report));
  await ready();assert.deepEqual(await snap(),JSON.parse(report));
  if(process.env.RFURL){
   assert.ok(worker>0);
   if(process.env.RFPY){
    child=spawn(process.env.RFPY,['-B','dist/afs-sdr.py','--demo','--origin',new URL(process.env.RFURL).origin],{windowsHide:true});
    let log='';
    const key=await new Promise((resolve,reject)=>{
     const deadline=setTimeout(()=>reject(Error('Bridge did not start')),12000);
     child.stdout.on('data',s=>{log+=s;const m=log.match(/Pairing key: (\S+)/);if(m){clearTimeout(deadline);resolve(m[1]);}});
     child.stderr.on('data',s=>console.error(s.toString().slice(-250)));
     child.on('error',reject);
    });
    await click('radio');await p.fill('#hil-key','wrong');await click('run');
    await p.waitForFunction(()=>document.querySelector('#hil-status').textContent.includes('rejected'));
    await p.fill('#hil-key',key);await click('run');await ready();
    const rx=await snap();assert.equal(rx.source,'Bridge · synthetic tone');assert.ok(!rx.input.locked);
    assert.ok(Math.abs(rx.input.peak_Hz-125000)<12000);assert.ok(!JSON.stringify(rx).includes(key));await click('unpair');
   }
  }
  for(const width of [910,390]){
   await p.setViewportSize({width,height:830});await p.waitForTimeout(100);
   assert.ok(await p.evaluate(()=>document.getElementById('hil-lab').scrollWidth<=document.getElementById('hil-lab').clientWidth+1),'overflow at '+width);
  }
  assert.deepEqual(errors,[]);console.log('SDR bench browser, report, replay, file and transport checks passed. Worker launches:',worker);
 }catch(e){console.error(await p.textContent('#hil-status',{timeout:1000}),await p.textContent('#hil-note',{timeout:1000}),await p.textContent('#rn-status',{timeout:1000}));throw e;}
 finally{child?.kill();await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
