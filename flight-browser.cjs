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
  await p.goto(process.env.RFURL+'?lab=flight#afs-tx');await id('panel').waitFor();await wait();
  const d=JSON.parse(await file('json'));assert.equal(d.summary.epochs,180);assert(d.summary.orbit_m.rms<.34);
  console.log(d.sources.map(s=>s.via));
  assert.equal((await file('csv')).trim().split('\n').length,181);
  await id('plot').selectOption('6');
  if(process.env.PREVIEW)await id('panel').screenshot({path:process.env.PREVIEW+'flight59.png'});
  await click('save');await p.fill('#rn-title','GRAIL study');await p.click('#rn-save');await p.waitForSelector('#rn-list summary');
  await p.goto(process.env.RFURL+'#afs-tx');await p.click('#rn-open');await p.click('#rn-list summary');await p.getByText('Replay & open',{exact:true}).click();await wait();
  const saved=JSON.parse(await file('json'));assert.deepEqual(saved.summary,d.summary);assert(saved.sources.every(s=>s.device_cache));
  await p.setViewportSize({width:390,height:844});assert(await id('panel').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await click('extended');await wait();
  await id('day').fill('2012-04-02');await click('fresh');await wait();
  await click('orbiter');await wait();const lro=JSON.parse(await file('json'));
  assert.equal(lro.summary.clock_ns.n,0);assert(lro.summary.orbit_m.rms<.1);assert.equal(lro.config.mission,'lro');
  assert.deepEqual(errors,[]);console.log('Guest replay, cache, CSV and JSON, GRAIL primary and extended, fresh PDS day and LRO passed.');
 }catch(e){console.log(await id('status').textContent({timeout:1000}).catch(()=>''));throw e;}finally{await b.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=1});
