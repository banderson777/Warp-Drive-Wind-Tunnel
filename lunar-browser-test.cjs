'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
const {pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.EDGE});
 const p=await browser.newPage({viewport:{width:1320,height:905},timezoneId:'America/New_York'});
 p.setDefaultTimeout(6500);
 const errors=[];p.on('pageerror',e=>{errors.push(e);console.error(e.message);});
 const click=k=>p.click('#lun-'+k),select=(k,v)=>p.selectOption('#lun-'+k,v),snap=()=>p.evaluate(()=>LunarView.snapshot());
 const ready=async()=>{await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));assert.equal(await p.textContent('#lun-error'),'');};
 const shot=async name=>{await ready();if(process.env.PREVIEW){await p.evaluate(()=>document.querySelector('#lun-lab').scrollIntoView({behavior:'instant'}));await p.screenshot({path:process.env.PREVIEW+name+'.png'});}};
 async function download(key){
   const [f]=await Promise.all([p.waitForEvent('download'),click(key)]);
   return fs.readFileSync(await f.path(),'utf8');
 }
 const upload=text=>p.setInputFiles('#lun-file',{name:'test.csv',mimeType:'text/csv',buffer:Buffer.from(text)});
 try{
  await p.goto(pathToFileURL(__dirname+'/dist/index.html').href+'#lunar-pnt');
  await p.waitForSelector('#lun-title');await shot('lunar');
  assert.match(await p.textContent('#lun-title'),/Atlas/);
  const start=await snap();await click('map');await ready();assert.notEqual((await snap()).latB,start.latB);
  await click('play');await p.waitForFunction(()=>LunarView.snapshot().frame>49);await click('play');
  assert.equal(JSON.parse(await download('json')).map.values.length,360*181);
  assert.match(await download('extra'),/rate_ns_day/);
  for(const name of ['regional','landing','interop','optimize','failure','mascon']){
    await select('scenario',name);await ready();assert.equal((await snap()).scenario,name);
    assert.equal((await download('csv')).trim().split('\n').length,98);
    if(name==='regional')assert.match(await download('extra'),/allan_deviation/);
    if(name==='interop')assert.match(await download('extra'),/bias_m/);
    if(name==='optimize')assert.ok(await p.locator('#lun-tables button').count()>0);
  }
  await shot('lunar-afs');
  await select('component','I');await select('series','1');await ready();
  assert.equal((await download('extra')).trim().split('\n').length,2047);
  const file=await download('json'),saved=JSON.parse(file);
  assert.ok(saved.model.length>80);assert.equal(saved.settings.plot,1);
  await click('transfer');await ready();assert.match(await download('csv'),/TCL_minus_TT/);
  await p.setInputFiles('#lun-result-file',{name:'test.json',mimeType:'application/json',buffer:Buffer.from(file)});
  await p.waitForSelector('#lun-component');assert.deepEqual(await snap(),saved.settings);assert.equal(await p.inputValue('#lun-series'),'1');
  await click('validation');await ready();
  await upload('elapsed_s,observed_ns,sigma_ns\n0,1,0.1\n3600,2,0.1');
  await p.waitForFunction(()=>LunarView.snapshot().samples.length===2);
  const trial=await snap();await upload('bad');await p.waitForFunction(()=>document.getElementById('lun-source').textContent.includes('rejected'));
  assert.deepEqual(await snap(),trial);
  await click('share');assert.match(await p.textContent('#lun-status'),/Sign in/);
  await click('save');await p.fill('#rn-title','Calibration');await p.click('#rn-save');await p.waitForSelector('#rn-list summary');
  await p.reload();await p.click('#rn-open');await p.click('#rn-list summary');await p.getByText('Replay & open',{exact:true}).click();await ready();
  assert.deepEqual(await snap(),trial);
  for(const width of [900,390]){
   await p.setViewportSize({width,height:850});
   for(const k of ['atlas','clock','signal','nav','transfer','validation']){
    await click(k);await ready();assert.equal((await snap()).panel,k);
    assert.ok(await p.evaluate(()=>document.getElementById('lun-lab').scrollWidth<=document.getElementById('lun-lab').clientWidth+1),k+' overflow '+width);
   }
  }
  assert.deepEqual(errors,[]);console.log('Lunar browser checks passed.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
