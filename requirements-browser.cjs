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
  await p.goto(process.env.RFURL+'?lab=flight&source=requirements#afs-tx');await id('panel').waitFor();await wait();
  const d=JSON.parse(await file('json'));assert.equal(d.counts.tested,15563);assert.equal(d.rows.length,7290);
  assert.equal(d.rows.filter(r=>r.design_pass).length,5517);
  assert.equal(d.selected.day,'2012-12-07');const m=d.comparison.requirements;
  assert.equal(m.meets5,16);assert.equal(m.fastest5.first_5min,69);assert.equal(m.meetsPower,8);
  const v=d.experiment.filter.isolation.requirements.detail;assert.equal(v.arc.minutes,324);
  await p.locator('#rq-cursor').press('End');assert((await p.locator('#rq-reading').innerText()).includes('324 min'));
  if(process.env.PREVIEW)await p.locator('#rq-report').screenshot({path:process.env.PREVIEW+'requirements67.png'});
  for(const [id,n] of [['arcs',344],['limits',8],['curve',325],['trials',32]]){
   const [v]=await Promise.all([p.waitForEvent('download'),p.click('#rq-'+id)]);
   assert.equal(fs.readFileSync(await v.path(),'utf8').trim().split('\n').length,n+1);
  }
  assert((await file('trace')).includes('iso_2_information'));
  await p.click('#rq-fast');await p.locator('#pc-body').waitFor();
  const picked=JSON.parse(await file('json'));assert.equal(picked.selected.day,m.fastestPower.day);
  await p.click('#pc-save');await p.fill('#rn-title','AFS design study');await p.click('#rn-save');await p.waitForSelector('#rn-list summary');
  await p.goto(process.env.RFURL+'#afs-tx');await p.click('#rn-open');await p.click('#rn-list summary');await p.getByText('Replay & open',{exact:true}).click();await wait();
  const saved=JSON.parse(await file('json'));assert.deepEqual(saved.experiment.filter,picked.experiment.filter);assert.equal(saved.selected.day,picked.selected.day);
  await p.setViewportSize({width:390,height:844});assert(await id('panel').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await id('hours').selectOption('12');await id('phase').selectOption('extended');await p.click('#rq-reset');await p.fill('#rq-minutes','60');await p.selectOption('#rq-power','95');await p.fill('#iso-trials','2');await click('run');await wait();
  const alt=JSON.parse(await file('json'));assert.equal(alt.settings.precision.requirements.power,95);assert.equal(alt.comparison.requirements.meets5,0);
  assert(alt.comparison.requirements.all.every(t=>t.minutes<=60&&Math.abs(t.candidate_z-t.reference_z)<1e-10));
  assert.deepEqual(errors,[]);console.log('Mission, AFS requirements, mobile, replay, calibration and downloads passed.');
 }catch(e){console.log(await id('status').textContent({timeout:1000}).catch(()=>''));throw e;}finally{await b.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=1});
