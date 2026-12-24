'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.EDGE}),p=await b.newPage({viewport:{width:1310,height:1020}});
 p.setDefaultTimeout(120000);
 const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log(e.message);});
 const el=k=>p.locator('#ot-'+k),click=k=>el(k).click();
 async function wait(){
  await el('detail').waitFor();console.log(await el('title').innerText(),await el('verdict').innerText());
 }
 async function file(k){
  const [d]=await Promise.all([p.waitForEvent('download'),click(k)]);
  return fs.readFileSync(await d.path(),'utf8');
 }
 try{
  await p.goto(process.env.RFURL+'?lab=flight&source=stabilization&v=72#afs-tx');await wait();
  const data=JSON.parse(await file('json'));
  assert.equal(data.rows.length,838);assert.deepEqual(data.comparison.map(x=>x.meets5),[328,351]);
  assert.equal(data.detail.controls[7].hits,157);assert.equal(data.detail.selected.key,'2012-09-14/400896246');
  if(process.env.PREVIEW)await el('reliability').screenshot({path:process.env.PREVIEW+'stabilization72.png'});
  for(const [id,n] of [['arcs',838],['limits',4],['trace',361],['pairs-csv',32],['history-csv',1280],['summary-csv',8],['models',2]])assert.equal((await file(id)).trim().split('\n').length,n+1);
  await el('metric').selectOption('before_g');await el('cursor').press('End');assert((await el('reading').innerText()).includes('Base acceleration'));
  await click('confirm');await wait();
  const confirm=JSON.parse(await file('json'));
  assert.equal(confirm.detail.histories.length,4096);assert.equal(confirm.settings.optical.seed,724816);
  assert.equal(confirm.settings.focus,data.settings.focus);
  console.log('Confirmatory sample',confirm.detail.controls[7]);
  await el('mit-histories').fill('12');await el('phase').selectOption('extended');
  await el('mit').locator('summary').nth(2).click();await el('mit-drive').fill('15');await click('run');await wait();
  assert((await el('performance').innerText()).includes('amplifies'));
  const second=JSON.parse(await file('json'));
  await click('save');await p.fill('#rn-title','Comb mitigation reliability');await p.click('#rn-save');await p.waitForSelector('#rn-list summary');
  await p.goto(process.env.RFURL+'#afs-tx');await p.click('#rn-open');await p.click('#rn-list summary');await p.getByText('Replay & open',{exact:true}).click();await wait();
  const saved=JSON.parse(await file('json'));assert.deepEqual(saved.detail,second.detail);
  await p.setViewportSize({width:390,height:844});assert(await el('panel').evaluate(n=>n.scrollWidth<=n.clientWidth+1));
  await p.click('#env-open');await el('detail').waitFor();assert(await el('mit').isHidden());
  assert.equal(JSON.parse(await file('json')).protectedFamily,90);
  assert.deepEqual(errors,[]);
  console.log('Stabilization, confirmation, resonance, exports, replay, mobile and previous environment passed.');
 }catch(e){console.log(await el('status').textContent({timeout:1000}).catch(()=>''));throw e;}finally{await b.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=1});
