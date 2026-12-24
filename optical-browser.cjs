'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.EDGE}),p=await b.newPage({viewport:{width:1310,height:1020}});
 p.setDefaultTimeout(90000);
 const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log(e.message);});
 const el=k=>p.locator('#ot-'+k),click=k=>el(k).click();
 async function wait(){
  await el('detail').waitFor();console.log(await el('title').innerText());
 }
 async function file(k){
  const [d]=await Promise.all([p.waitForEvent('download'),click(k)]);
  return fs.readFileSync(await d.path(),'utf8');
 }
 try{
  await p.goto(process.env.RFURL+'?lab=flight&source=optical&v=70#afs-tx');await wait();
  const data=JSON.parse(await file('json'));
  assert.equal(data.rows.length,838);assert.equal(data.comparison[0].meets5,359);assert.equal(data.comparison[2].meets5,0);
  assert.equal(data.protectedFamily,103);assert.equal(data.detail.selected.day,'2012-12-06');
  if(process.env.PREVIEW)await el('result').screenshot({path:process.env.PREVIEW+'optical70.png'});
  for(const [id,n] of [['arcs',838],['limits',4],['trace',361],['pairs-csv',32],['cases',9],['models',5]])assert.equal((await file(id)).trim().split('\n').length,n+1);
  await el('metric').selectOption('range_km');await el('cursor').press('End');assert((await el('reading').innerText()).includes('360 min'));
  await click('fast');await wait();const second=JSON.parse(await file('json'));
  await click('save');await p.fill('#rn-title','Lunar optical time transfer');await p.click('#rn-save');await p.waitForSelector('#rn-list summary');
  await p.goto(process.env.RFURL+'#afs-tx');await p.click('#rn-open');await p.click('#rn-list summary');await p.getByText('Replay & open',{exact:true}).click();await wait();
  const saved=JSON.parse(await file('json'));assert.deepEqual(saved.detail,second.detail);
  await p.setViewportSize({width:390,height:844});assert(await el('panel').evaluate(n=>n.scrollWidth<=n.clientWidth+1));
  await el('model').selectOption('pulse');await el('phase').selectOption('extended');await click('run');await wait();
  assert((await el('title').innerText()).includes('2 ps · 0 of'));
  await p.click('#fu-open');await p.locator('#fu-options').waitFor();assert(await el('panel').isHidden());
  await p.click('#gs-stop');assert.deepEqual(errors,[]);
  console.log('Optical study, downloads, replay, responsive layout, pulse model and laboratory switching passed.');
 }catch(e){console.log(await el('status').textContent({timeout:1000}).catch(()=>''));throw e;}finally{await b.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=1});
