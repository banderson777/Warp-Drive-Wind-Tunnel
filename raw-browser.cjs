'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.EDGE}),p=await b.newPage({viewport:{width:1310,height:1020}});
 p.setDefaultTimeout(25000);
 const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log(e.message);});
 const id=k=>p.locator('#fl-'+k),click=k=>id(k).click();
 async function wait(){
  await p.waitForFunction(()=>!document.getElementById('fl-run').disabled,null,{timeout:145000});
  console.log(await id('status').innerText());
  assert(await id('results').isVisible());
 }
 async function file(k){
  const [d]=await Promise.all([p.waitForEvent('download'),click(k)]);
  return fs.readFileSync(await d.path(),'utf8');
 }
 try{
  await p.goto(process.env.RFURL+'?lab=flight&source=raw#afs-tx');await id('panel').waitFor();await wait();
  const d=JSON.parse(await file('json'));assert.equal(d.summary.epochs,180);assert(d.summary.orbit_m.rms<.34);
  console.log(d.sources.map(s=>s.via));
  assert.equal((await file('csv')).trim().split('\n').length,181);
  assert.equal(d.config.mission,'raw');assert.equal(d.isolation.n,180);
  assert.equal(d.sources.length,7);assert(d.isolation.retained_percent<1e-5);
  assert((await file('stream')).split('\n').length>2000);
  await id('plot').selectOption('15');
  if(process.env.PREVIEW)await id('panel').screenshot({path:process.env.PREVIEW+'raw60.png'});
  await click('save');await p.fill('#rn-title','GRAIL study');await p.click('#rn-save');await p.waitForSelector('#rn-list summary');
  await p.goto(process.env.RFURL+'#afs-tx');await p.click('#rn-open');await p.click('#rn-list summary');await p.getByText('Replay & open',{exact:true}).click();await wait();
  const saved=JSON.parse(await file('json'));assert.deepEqual(saved.summary,d.summary);assert(saved.sources.every(s=>s.device_cache));
  await p.setViewportSize({width:390,height:844});assert(await id('panel').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await id('drift').selectOption('2');await id('mask').fill('60');await id('count').selectOption('12');await click('run');await wait();
  const limited=JSON.parse(await file('json'));assert.equal(limited.config.drift,2);assert(limited.summary.afs_position_m.n<180);
  await id('day').fill('2012-04-02');await click('fresh');await wait();
  await id('day').fill('2012-10-01');await click('run');await wait();
  assert.deepEqual(errors,[]);console.log('Raw flight data, mask, drift, mobile layout, downloads, notebook and archive retrieval passed.');
 }catch(e){console.log(await id('status').textContent({timeout:1000}).catch(()=>''));throw e;}finally{await b.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=1});
