'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.EDGE}),p=await b.newPage({viewport:{width:1310,height:1020}});
 p.setDefaultTimeout(180000);
 const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log(e.message);});
 const el=k=>p.locator('#ot-'+k),click=k=>el(k).click();
 async function wait(){
  await p.waitForFunction(()=>!document.querySelector('#ot-detail').hidden||/error|failed|invalid|undefined|not defined|stopped/i.test(document.querySelector('#ot-status').textContent));
  assert(await el('detail').isVisible());console.log(await el('title').innerText());
 }
 async function file(k){
  const [d]=await Promise.all([p.waitForEvent('download'),click(k)]);
  return fs.readFileSync(await d.path(),'utf8');
 }
 try{
  await p.goto(process.env.RFURL+'?lab=flight&source=redshift&v=74#afs-tx');await wait();
  const data=JSON.parse(await file('json'));
  assert.equal(data.rows.length,838);assert.equal(data.validation[2].five_hits,2505);
  assert.equal(data.selectedDesign.id,16);assert.equal(data.daily.length,197);
  assert(await el('phase').isDisabled());
  if(process.env.PREVIEW)await el('optimized').screenshot({path:process.env.PREVIEW+'redshift74.png'});
  for(const [id,n] of [['arcs',838],['daily',197],['validation',9],['checks',data.checks.length],['models',16]])assert.equal((await file(id)).trim().split('\n').length,n+1);
  assert(data.met);assert.equal(data.validation[1].five_hits,1121);
  assert.equal((await file('missed-csv')).trim().split('\n').length,7);
  await el('missed-window').selectOption({index:1});await wait();
  assert.equal(JSON.parse(await file('json')).detail.selected.day,'2012-03-17');
  await el('window').selectOption(data.detail.selected.key);await wait();
  await el('contrast').locator('summary').click();
  assert.equal((await file('curve-csv')).trim().split('\n').length,data.detail.calibration.length+1);
  await el('metric').selectOption('correlation');
  await el('cursor').press('End');assert((await el('reading').innerText()).includes('Template correlation'));
  await el('days').locator('button').first().click();await wait();
  const second=JSON.parse(await file('json'));assert.equal(second.detail.selected.day,data.daily[0].day);
  await click('save');await p.fill('#rn-title','GRAIL clock and orbit study');await p.click('#rn-save');await p.waitForSelector('#rn-list summary');
  await p.goto(process.env.RFURL+'#afs-tx');await p.click('#rn-open');await p.click('#rn-list summary');await p.getByText('Replay & open',{exact:true}).click();await wait();
  const saved=JSON.parse(await file('json'));assert.deepEqual(saved.detail,second.detail);assert.deepEqual(saved.validation,data.validation);
  await p.setViewportSize({width:390,height:844});assert(await el('panel').evaluate(n=>n.scrollWidth<=n.clientWidth+1));
  await el('rs-sigma').fill('0');await el('rs-training').fill('1');await el('rs-draws').fill('1');
  await el('minutes').fill('60');await el('mit-histories').fill('8');await el('power').selectOption('90');
  await click('run');await wait();const changed=JSON.parse(await file('json'));
  assert.equal(changed.comparison.length,4);assert(!changed.met);assert.equal(changed.selectedDesign.sigma,0);assert.equal(changed.rows.length,4695);assert(changed.target>6);
  await p.click('#mit-open');await wait();assert(await el('optimized').isHidden());assert(await el('phase').isEnabled());
  assert.equal(JSON.parse(await file('json')).comparison[1].meets5,351);
  assert.deepEqual(errors,[]);
  console.log('Redshift optimizer, daily selection, exports, notebook replay, mobile, grid settings and previous laboratory passed.');
 }catch(e){console.log(await el('status').textContent({timeout:1000}).catch(()=>''));throw e;}finally{await b.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=1});
