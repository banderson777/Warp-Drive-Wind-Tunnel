'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.EDGE}),p=await b.newPage({viewport:{width:1310,height:1020}});
 p.setDefaultTimeout(25000);
 const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log(e.message);});
 const id=k=>p.locator('#gs-'+k),click=k=>id(k).click();
 async function wait(){
  await p.waitForFunction(()=>!document.getElementById('gs-run').disabled,null,{timeout:145000});
  console.log(await id('status').innerText());
  assert(await id('results').isVisible());await p.locator('#pc-body').waitFor();
 }
 async function file(k){
  const [d]=await Promise.all([p.waitForEvent('download'),click(k)]);
  return fs.readFileSync(await d.path(),'utf8');
 }
 try{
  await p.goto(process.env.RFURL+'?lab=flight&source=precision#afs-tx');await id('panel').waitFor();await wait();
  const d=JSON.parse(await file('json'));assert.equal(d.counts.tested,15563);assert.equal(d.rows.length,7290);
  assert.equal(d.rows.filter(r=>r.design_pass).length,5517);
  assert.equal(d.selected.day,'2012-12-05');assert.equal(d.experiment.simulation.passes,1000);assert.equal(d.trace.length,720);
  if(process.env.PREVIEW)await id('panel').screenshot({path:process.env.PREVIEW+'clocks62.png'});
  for(const k of ['curve','csv']){
   const [v]=await Promise.all([p.waitForEvent('download'),p.click('#pc-'+k)]);
   assert.equal(fs.readFileSync(await v.path(),'utf8').trim().split('\n').length,k==='csv'?6:34);
  }
  await p.locator('#gs-list button').nth(1).click();await p.locator('#pc-body').waitFor();
  const picked=JSON.parse(await file('json'));assert.equal(picked.selected.day,d.rows[1].day);
  await p.click('#pc-save');await p.fill('#rn-title','Optical clock study');await p.click('#rn-save');await p.waitForSelector('#rn-list summary');
  await p.goto(process.env.RFURL+'#afs-tx');await p.click('#rn-open');await p.click('#rn-list summary');await p.getByText('Replay & open',{exact:true}).click();await wait();
  const saved=JSON.parse(await file('json'));assert.deepEqual(saved.experiment.simulation,picked.experiment.simulation);assert.equal(saved.selected.day,picked.selected.day);
  await p.setViewportSize({width:390,height:844});assert(await id('panel').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await id('hours').selectOption('12');await id('phase').selectOption('extended');await p.selectOption('#pc-profile','2.8e-13');
  await click('run');await wait();
  const slow=JSON.parse(await file('json'));assert.equal(slow.settings.precision.adev,2.8e-13);assert.equal(slow.rows.filter(r=>r.design_pass).length,0);
  await p.click('#pc-apply');await wait();assert((JSON.parse(await file('json'))).rows[0].design_pass);
  assert.deepEqual(errors,[]);console.log('Precision search, seeded simulation, mobile, replay, presets, trade-off and comparison downloads passed.');
 }catch(e){console.log(await id('status').textContent({timeout:1000}).catch(()=>''));throw e;}finally{await b.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=1});
