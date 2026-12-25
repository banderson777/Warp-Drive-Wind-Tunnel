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
  await p.goto(process.env.RFURL+'?lab=flight&source=jointorbits&v=78#afs-tx');await wait();
  const data=JSON.parse(await file('json')),s=data.orbits.summary[0];
  assert.equal(s.paired,676);assert.equal(s.screened,314);assert.equal(s.detect_hits,1599);
  assert.equal(data.met,false);assert.equal(data.orbits.measuredReliability,null);
  assert(await el('minutes').isDisabled());assert(await el('od').isVisible());
  if(process.env.PREVIEW)await el('od').screenshot({path:process.env.PREVIEW+'joint78.png'});
  for(const [id,n] of [['od-rows',838],['od-summary',3],['od-arcs',66],['od-comparison',27],['od-burns',198],['od-trace',data.detail.trajectory.length],['checks',2514]])assert.equal((await file(id)).trim().split('\n').length,n+1);
  await el('od-cursor').press('End');assert.match(await el('od-read').innerText(),/GRAIL A/);
  assert.equal(data.detail.trajectory.length,4321);
  await el('od-map').locator('button').last().click();await wait();
  assert.match(await el('od-arc-read').innerText(),/Arc 66/);
  await click('od-gap');await wait();assert.match(await el('od-status').innerText(),/Missing orbit/);
  await click('od-failed');await wait();assert.match(await el('od-status').innerText(),/exceeds/);
  await click('od-example');await wait();assert.match(await el('od-status').innerText(),/Qualifies/);
  const second=JSON.parse(await file('json'));
  await click('save');await p.fill('#rn-title','GRAIL orbit study');await p.click('#rn-save');await p.waitForSelector('#rn-list summary');
  await p.goto(process.env.RFURL+'#afs-tx');await p.click('#rn-open');await p.click('#rn-list summary');await p.getByText('Replay & open',{exact:true}).click();await wait();
  const saved=JSON.parse(await file('json'));assert.deepEqual(saved.detail,second.detail);assert.deepEqual(saved.orbits,data.orbits);
  await p.setViewportSize({width:390,height:844});assert(await el('panel').evaluate(n=>n.scrollWidth<=n.clientWidth+1));
  await el('od-field').selectOption('grgm1200a');await el('od-scope').selectOption('arc');
  await click('run');await wait();
  const changed=JSON.parse(await file('json'));assert.equal(changed.orbits.summary[0].screened,522);
  assert.equal(changed.orbits.summary[0].detect_hits,2037);assert(changed.detail.trajectory.length);
  await el('od-link').fill('0.000001');await click('run');await wait();
  assert.equal(JSON.parse(await file('json')).orbits.summary[0].screened,0);
  await p.click('#orbits-open');await wait();assert(await el('od-multi').isHidden());assert(await el('od-pad').isVisible());
  assert.equal(JSON.parse(await file('json')).orbits.summary[0].detect_hits,1096);
  assert.deepEqual(errors,[]);console.log('Harmonic fields, continuous state vectors, short arcs, settings, mobile and guest replay passed.');

 }catch(e){console.log(await el('status').textContent({timeout:1000}).catch(()=>''));throw e;}finally{await b.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=1});
