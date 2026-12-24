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
  await p.goto(process.env.RFURL+'?lab=flight&source=tracking&v=75#afs-tx');await wait();
  const data=JSON.parse(await file('json')),s=data.tracking.summary[0];
  assert.equal(s.joint,60973);assert.equal(s.consistent,418);assert.equal(s.detect_hits,1729);
  assert.equal(data.met,false);assert.equal(data.tracking.independentReliability,null);
  assert(await el('minutes').isDisabled());assert(await el('tracking').isVisible());
  if(process.env.PREVIEW)await el('tracking').screenshot({path:process.env.PREVIEW+'tracking75.png'});
  for(const [id,n] of [['track-rows',838],['track-summary',3],['arcs',838],['checks',2514]])assert.equal((await file(id)).trim().split('\n').length,n+1);
  await click('track-gap');await wait();assert.match(await el('track-status').innerText(),/No simultaneous/);
  await click('track-example');await wait();assert.doesNotMatch(await el('track-status').innerText(),/No simultaneous/);
  const second=JSON.parse(await file('json'));
  await click('save');await p.fill('#rn-title','GRAIL tracking study');await p.click('#rn-save');await p.waitForSelector('#rn-list summary');
  await p.goto(process.env.RFURL+'#afs-tx');await p.click('#rn-open');await p.click('#rn-list summary');await p.getByText('Replay & open',{exact:true}).click();await wait();
  const saved=JSON.parse(await file('json'));assert.deepEqual(saved.detail,second.detail);assert.deepEqual(saved.tracking,data.tracking);
  await p.setViewportSize({width:390,height:844});assert(await el('panel').evaluate(n=>n.scrollWidth<=n.clientWidth+1));
  await el('track-min').fill('361');await el('track-tolerance').fill('0');
  await el('rs-draws').fill('1');await click('run');await wait();
  const changed=JSON.parse(await file('json'));assert.equal(changed.tracking.summary[0].consistent,0);
  assert.equal(changed.tracking.summary[0].detect_hits,changed.validation[1].detect_hits);
  await p.click('#redshift-open');await wait();assert(await el('tracking').isHidden());assert(await el('minutes').isEnabled());
  assert.equal(JSON.parse(await file('json')).validation[2].five_hits,2505);
  assert.deepEqual(errors,[]);console.log('Tracking, exports, guest replay, mobile, parameter changes and prior optimizer passed.');
 }catch(e){console.log(await el('status').textContent({timeout:1000}).catch(()=>''));throw e;}finally{await b.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=1});
