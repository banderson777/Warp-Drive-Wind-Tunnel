'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.EDGE}),p=await b.newPage({viewport:{width:1310,height:1020}});
 p.setDefaultTimeout(60000);
 const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log(e.message);});
 const id=k=>p.locator('#gs-'+k),click=k=>id(k).click();
 async function wait(){
  await p.waitForFunction(()=>!document.getElementById('gs-run').disabled,null,{timeout:240000});
  console.log(await id('status').innerText());
  assert(await id('results').isVisible());await p.locator('#pc-body').waitFor();
 }
 async function file(k){
  const [d]=await Promise.all([p.waitForEvent('download'),click(k)]);
  return fs.readFileSync(await d.path(),'utf8');
 }
 try{
  await p.goto(process.env.RFURL+'?lab=flight&source=fusion&v=69#afs-tx');await id('panel').waitFor();await wait();
  const d=JSON.parse(await file('json'));assert.equal(d.counts.tested,15563);assert.equal(d.rows.length,7290);
  assert.equal(d.rows.filter(r=>r.design_pass).length,5517);
  assert.equal(d.selected.day,'2012-12-09');const m=d.comparison.requirements;
  assert.equal(m.meets5,22);assert.equal(m.fastest5.first_5min,142);assert.equal(m.meetsPower,10);
  const v=d.experiment.filter.isolation.requirements.detail;assert.equal(v.arc.minutes,555);
  assert.equal(m.needsAFS,0);assert.equal(m.family5,7);assert.equal(m.alternate5,0);
  assert.equal(await p.locator('#fu-options a').count(),3);
  assert((await p.locator('#fu-verdict').innerText()).includes('without AFS'));
  await p.locator('#fu-cursor').press('End');assert((await p.locator('#fu-reading').innerText()).includes('555 min'));
  if(process.env.PREVIEW)await p.locator('#fu-report').screenshot({path:process.env.PREVIEW+'fusion69.png'});
  for(const [id,n] of [['arcs',344],['limits',4],['curve',556],['trials',32],['controls',11]]){
   const [v]=await Promise.all([p.waitForEvent('download'),p.click('#rq-'+id)]);
   assert.equal(fs.readFileSync(await v.path(),'utf8').trim().split('\n').length,n+1);
  }
  assert((await file('trace')).includes('iso_2_information'));
  await p.click('#rq-fast');await p.locator('#pc-body').waitFor();
  const picked=JSON.parse(await file('json'));assert.equal(picked.selected.day,m.fastestPower.day);
  await p.click('#pc-save');await p.fill('#rn-title','AFS and optical links');await p.click('#rn-save');await p.waitForSelector('#rn-list summary');
  await p.goto(process.env.RFURL+'#afs-tx');await p.click('#rn-open');await p.click('#rn-list summary');await p.getByText('Replay & open',{exact:true}).click();await wait();
  const saved=JSON.parse(await file('json'));assert.deepEqual(saved.experiment.filter,picked.experiment.filter);assert.equal(saved.selected.day,picked.selected.day);
  await p.setViewportSize({width:390,height:844});assert(await id('panel').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await p.selectOption('#tech-clock','next');assert.equal(Number(await p.inputValue('#tech-adev_1s')),1e-13);
  await p.click('#fu-slow');assert.equal(await p.inputValue('#fu-time_fs'),'100');
  await p.click('#fu-orbit');assert.equal(await p.isChecked('#fu-exchange'),false);
  await p.uncheck('#fu-laser');await p.uncheck('#fu-rate');
  await id('hours').selectOption('12');await id('phase').selectOption('extended');await p.fill('#rq-minutes','60');await p.selectOption('#rq-power','95');await p.fill('#iso-trials','2');await click('run');await wait();
  const alt=JSON.parse(await file('json'));assert.equal(alt.settings.precision.requirements.power,95);assert.equal(alt.comparison.requirements.meets5,0);
  assert(alt.comparison.requirements.all.every(t=>t.minutes<=60&&Math.abs(t.fused_z-t.afs_z)<1e-7&&t.no_afs_z===0));
  assert.deepEqual(errors,[]);console.log('Mission, joint controls, mobile, replay, calibration and downloads passed.');
 }catch(e){console.log(await id('status').textContent({timeout:1000}).catch(()=>''));throw e;}finally{await b.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=1});
