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
  await p.goto(process.env.RFURL+'?lab=flight&source=orbits&v=76#afs-tx');await wait();
  const data=JSON.parse(await file('json')),s=data.orbits.summary[0];
  assert.equal(s.paired,576);assert.equal(s.screened,30);assert.equal(s.detect_hits,1096);
  assert.equal(data.met,false);assert.equal(data.orbits.measuredReliability,null);
  assert(await el('minutes').isDisabled());assert(await el('od').isVisible());
  if(process.env.PREVIEW)await el('od').screenshot({path:process.env.PREVIEW+'orbits76.png'});
  for(const [id,n] of [['od-rows',838],['od-summary',3],['od-trace',data.detail.selected.minutes+1],['checks',2514]])assert.equal((await file(id)).trim().split('\n').length,n+1);
  await el('od-cursor').press('End');assert.match(await el('od-read').innerText(),/GRAIL A/);
  await click('od-gap');await wait();assert.match(await el('od-status').innerText(),/Missing orbit/);
  await click('od-failed');await wait();assert.match(await el('od-status').innerText(),/exceeds/);
  await click('od-example');await wait();assert.match(await el('od-status').innerText(),/Qualifies/);
  const second=JSON.parse(await file('json'));
  await click('save');await p.fill('#rn-title','GRAIL orbit study');await p.click('#rn-save');await p.waitForSelector('#rn-list summary');
  await p.goto(process.env.RFURL+'#afs-tx');await p.click('#rn-open');await p.click('#rn-list summary');await p.getByText('Replay & open',{exact:true}).click();await wait();
  const saved=JSON.parse(await file('json'));assert.deepEqual(saved.detail,second.detail);assert.deepEqual(saved.orbits,data.orbits);
  await p.setViewportSize({width:390,height:844});assert(await el('panel').evaluate(n=>n.scrollWidth<=n.clientWidth+1));
  await el('od-pad').selectOption('0');await el('od-inflation').fill('100');
  await el('rs-draws').fill('1');await click('run');await wait();
  const changed=JSON.parse(await file('json'));assert.equal(changed.orbits.summary[0].paired,261);
  assert.equal(changed.orbits.summary[0].detect_hits,changed.validation[1].detect_hits);
  await p.click('#tracking-open');await wait();assert(await el('od').isHidden());assert(await el('tracking').isVisible());
  assert.equal(JSON.parse(await file('json')).tracking.summary[0].detect_hits,1729);
  assert.deepEqual(errors,[]);console.log('Reconstruction, state vectors, guest replay, mobile, fit settings and earlier tracking lab passed.');
 }catch(e){console.log(await el('status').textContent({timeout:1000}).catch(()=>''));throw e;}finally{await b.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=1});
