'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.EDGE});
 const p=await browser.newPage({viewport:{width:1310,height:1020}});
 p.setDefaultTimeout(180000);
 const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log(e.message);});
 const el=k=>p.locator('#cc-'+k),click=k=>el(k).click();
 async function wait(){
  await p.waitForFunction(()=>!document.querySelector('#cc-results').hidden||/\berror\b|failed|invalid|undefined|not defined|stopped/i.test(document.querySelector('#cc-status').textContent));
  assert(await el('results').isVisible());console.log(await el('check-title').innerText());
 }
 async function file(k){
  const [d]=await Promise.all([p.waitForEvent('download'),click(k)]);
  return fs.readFileSync(await d.path(),'utf8');
 }
 try{
  await p.goto(process.env.RFURL+'?lab=flight&source=lrocheck&v=85#afs-tx');await wait();
  assert(await el('day').isDisabled());
  const d=JSON.parse(await file('check-json')),v=d.experiment.tracking.validation;
  assert.equal(v.summary[2].n,109);assert.equal(v.stress[1].geometry_bins,44);
  assert.equal((await file('check-summary')).trim().split('\n').length,13);
  assert.equal((await file('check-export')).trim().split('\n').length,3);
  assert.match((await file('check-rows')).split('\n')[0],/separable_m/);
  assert.equal(await el('check-impact').locator('tbody tr').count(),2);
  await el('check-plot').selectOption('2');
  assert(await el('check-chart').evaluate(n=>n.width>200));
  if(process.env.PREVIEW)await el('check').screenshot({path:process.env.PREVIEW+'lro85.png'});
  await click('check-share');assert.match(await el('check-message').innerText(),/Sign in/);
  await el('check-pass').selectOption('1');await el('check-clock').selectOption('2');
  await el('n-trials').fill('2');await click('run');await wait();
  const changed=JSON.parse(await file('check-json'));assert.equal(changed.config.validation.clock,2);
  assert.equal(changed.experiment.tracking.validation.counts.length,1);
  await click('check-save');await p.fill('#rn-title','LRO study');await p.click('#rn-save');await p.waitForSelector('#rn-list summary');
  await p.goto(process.env.RFURL+'#afs-tx');await p.click('#rn-open');await p.click('#rn-list summary');await p.getByText('Replay & open',{exact:true}).click();await wait();
  const saved=JSON.parse(await file('json'));assert.deepEqual(saved,changed);
  await p.setViewportSize({width:390,height:844});assert(await el('panel').evaluate(n=>n.scrollWidth<=n.clientWidth+1));
  await click('exit-check');assert(await el('day').isEnabled());await click('cancel');
  assert.deepEqual(errors,[]);console.log('LRO plots, CSV, JSON, guest replay, mobile and exit passed.');
 }catch(e){console.log(await el('status').textContent({timeout:1000}).catch(()=>''));throw e;}finally{await browser.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=1;});
