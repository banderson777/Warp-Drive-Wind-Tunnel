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
  await p.goto(process.env.RFURL+'?lab=flight&source=carrier#afs-tx');await id('panel').waitFor();await wait();
  const d=JSON.parse(await file('json'));assert.equal(d.counts.tested,15563);assert.equal(d.rows.length,7290);
  assert.equal(d.rows.filter(r=>r.design_pass).length,5517);
  assert.equal(d.selected.day,'2012-12-03');assert.deepEqual(d.counts.error_cases.map(v=>v.passes),[5517,5322,5079,5257,4122,3560,5036]);assert.equal(d.trace.length,1438);
  assert.equal(d.comparison.daily.length,197);assert(d.comparison.rows[3].radial_mm<d.comparison.rows[2].radial_mm);
  assert.equal(d.comparison.carrier.paired,192);
  const a=d.experiment.filter.carrier;assert(a.counts.detected>0);assert(a.navigation[2].position_mm<a.navigation[1].position_mm);
  await p.selectOption('#cp-mode','3');assert((await p.locator('.cp-key').innerText()).includes('leveled'));await p.selectOption('#cp-mode','2');
  await p.selectOption('#cp-metric','ps');await p.locator('#cp-cursor').press('Home');
  assert((await p.locator('.cp-values').innerText()).includes('00:00 UTC'));
  await p.selectOption('#cp-metric','mm');await p.click('#cp-next');
  assert(await p.locator('#cp-report canvas').evaluate(el=>{
   const pix=el.getContext('2d').getImageData(0,0,el.width,el.height).data;
   let green=0;for(let i=0;i<pix.length;i+=4)if(pix[i+1]>130&&pix[i+1]-pix[i]>60&&pix[i+1]>pix[i+2])green++;
   return green>100;
  }));
  if(process.env.PREVIEW)await p.locator('#cp-report').screenshot({path:process.env.PREVIEW+'carrier65.png'});
  for(const [id,n] of [['logs',a.logs.length],['navigation',788],['gravity',985]]){
   const [v]=await Promise.all([p.waitForEvent('download'),p.click('#cp-'+id)]);
   assert.equal(fs.readFileSync(await v.path(),'utf8').trim().split('\n').length,n+1);
  }
  assert((await file('trace')).includes('cp_carrier_fs'));
  await p.locator('#gs-list button').nth(1).click();await p.locator('#pc-body').waitFor();
  const picked=JSON.parse(await file('json'));assert.equal(picked.selected.day,d.rows[1].day);
  await p.click('#pc-save');await p.fill('#rn-title','Carrier phase study');await p.click('#rn-save');await p.waitForSelector('#rn-list summary');
  await p.goto(process.env.RFURL+'#afs-tx');await p.click('#rn-open');await p.click('#rn-list summary');await p.getByText('Replay & open',{exact:true}).click();await wait();
  const saved=JSON.parse(await file('json'));assert.deepEqual(saved.experiment.filter,picked.experiment.filter);assert.equal(saved.selected.day,picked.selected.day);
  await p.setViewportSize({width:390,height:844});assert(await id('panel').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await id('hours').selectOption('12');await id('phase').selectOption('extended');await p.fill('#cp-channels','4');await p.fill('#kf-outage','10');await p.click('#kf-options summary');await p.fill('#kf-alpha','0');await click('run');await wait();
  const alt=JSON.parse(await file('json'));assert.equal(alt.settings.precision.filter.alpha,0);assert.equal(alt.comparison.carrier.paired,0);assert.equal(alt.comparison.carrier.gravity[1].count,0);assert.equal(alt.comparison.rows[3].position_mm,alt.comparison.rows[2].position_mm);assert(alt.trace.some(t=>!t.kf_tracking));
  assert.deepEqual(errors,[]);console.log('Mission, carrier phase and ranging, mobile, replay, calibration and downloads passed.');
 }catch(e){console.log(await id('status').textContent({timeout:1000}).catch(()=>''));throw e;}finally{await b.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=1});
