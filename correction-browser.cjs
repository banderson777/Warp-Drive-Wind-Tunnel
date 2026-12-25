'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.EDGE}),p=await b.newPage({viewport:{width:1310,height:1020}});
 p.setDefaultTimeout(100000);
 const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log(e.message);});
 const el=k=>p.locator('#cc-'+k),click=k=>el(k).click();
 async function wait(){
  await p.waitForFunction(()=>!document.querySelector('#cc-results').hidden||/error|failed|invalid|undefined|not defined|stopped/i.test(document.querySelector('#cc-status').textContent));
  assert(await el('results').isVisible());console.log(await el('outcome').innerText());
 }
 async function file(k){
  const [d]=await Promise.all([p.waitForEvent('download'),click(k)]);
  return fs.readFileSync(await d.path(),'utf8');
 }
 try{
  await p.goto(process.env.RFURL+'?lab=flight&source=corrections&v=81#afs-tx');await wait();
  const d=JSON.parse(await file('json'));assert.equal(d.hybrid,854);
  assert.equal(d.guidance[2].interval_s,1700);assert.equal(d.guidance[3].interval_s,160);
  for(const [k,n] of [['epochs',8641],['traces',25923],['sweep',d.sweep.length]])assert.equal((await file(k)).trim().split('\n').length,n+1);
  await el('craft').selectOption({index:1});await click('peak');assert.match(await el('read').innerText(),/GRAIL A/);
  await el('metric').selectOption({index:2});await click('worst');
  if(process.env.PREVIEW)await el('results').screenshot({path:process.env.PREVIEW+'cc81.png'});
  await click('share');assert.match(await el('notice').innerText(),/Sign in/);
  await el('hours').selectOption('6');await el('field').selectOption('grgm900c');await el('phase_ps').fill('100');
  await el('order').selectOption('2');await click('run');await wait();
  const second=JSON.parse(await file('json'));assert.equal(second.guidance[3].interval_s,null);
  await click('save');await p.fill('#rn-title','Continuous AFS');await p.click('#rn-save');await p.waitForSelector('#rn-list summary');
  await p.goto(process.env.RFURL+'#afs-tx');await p.click('#rn-open');await p.click('#rn-list summary');await p.getByText('Replay & open',{exact:true}).click();await wait();
  const saved=JSON.parse(await file('json'));assert.deepEqual(saved,second);
  await p.setViewportSize({width:390,height:844});assert(await el('panel').evaluate(n=>n.scrollWidth<=n.clientWidth+1));
  await el('mask').fill('90');await click('run');await wait();assert.match(await el('outcome').innerText(),/Insufficient/);
  await click('reset');await click('cancel');assert(await el('results').isHidden());
  assert.deepEqual(errors,[]);console.log('Continuous AFS, budgets, exports, replay, mobile, no coverage and cancellation passed.');
 }catch(e){console.log(await el('status').textContent({timeout:1000}).catch(()=>''));throw e;}finally{await b.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=1});
