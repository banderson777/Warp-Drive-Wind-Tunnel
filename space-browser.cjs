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
  assert(await el('results').isVisible());console.log(await el('space-title').innerText());
 }
 async function file(k){
  const [d]=await Promise.all([p.waitForEvent('download'),click(k)]);
  return fs.readFileSync(await d.path(),'utf8');
 }
 try{
  await p.goto(process.env.RFURL+'?lab=flight&source=space&v=84#afs-tx');await wait();
  assert(await el('g-laser').isDisabled());assert.equal(await el('g-laser').inputValue(),'earth');
  const d=JSON.parse(await file('json')),e=d.experiment.tracking.space;
  assert.equal(d.config.interval,120);assert.equal(e.designs.length,12);
  assert(e.designs.find(v=>v.id==='opt5'&&v.mask===2).cm_pass);
  assert(!e.designs.find(v=>v.id==='code'&&v.mask===2).cm_pass);assert.equal(e.links.optical,63622);
  assert(e.designs.every(v=>v.lunar_laser_ranges===0));
  assert.equal((await file('space-csv')).trim().split('\n').length,13);
  assert.equal((await file('lro-csv')).trim().split('\n').length,8642);
  assert.match(await el('kernel').getAttribute('href'),/lrorg_2012076/);
  assert(Math.abs(d.lro.peak_difference_ps-287.13928)<.001);
  if(process.env.PREVIEW)await el('space-results').screenshot({path:process.env.PREVIEW+'space84.png'});
  await click('lro-plot');assert.match(await el('read').innerText(),/LRO/);
  await el('hours').selectOption('6');await el('n-trials').fill('2');await el('s-terminals').fill('3');
  await el('interval').selectOption('300');await click('run');await wait();await click('short');await wait();
  const changed=JSON.parse(await file('data'));assert.equal(changed.config.interval,120);
  assert.equal(changed.config.space.terminals,3);assert.equal(changed.config.tracking.laser,'earth');
  await click('space-save');await p.fill('#rn-title','Space-only study');await p.click('#rn-save');await p.waitForSelector('#rn-list summary');
  await p.goto(process.env.RFURL+'#afs-tx');await p.click('#rn-open');await p.click('#rn-list summary');await p.getByText('Replay & open',{exact:true}).click();await wait();
  const saved=JSON.parse(await file('json'));assert.deepEqual(saved,changed);
  await p.setViewportSize({width:390,height:844});assert(await el('panel').evaluate(n=>n.scrollWidth<=n.clientWidth+1));
  await el('network').selectOption('on');assert(await el('g-laser').isEnabled());await click('frontier');
  assert.equal(await el('g-laser').inputValue(),'lunar');await el('network').selectOption('space');
  assert.equal(await el('g-laser').inputValue(),'earth');assert.deepEqual(errors,[]);
  console.log('Space comparison, no lunar lasers, LRO series, saved replay, CSV, JSON and mobile passed.');
 }catch(e){console.log(await el('status').textContent({timeout:1000}).catch(()=>''));throw e;}finally{await browser.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=1;});
