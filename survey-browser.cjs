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
  assert(await id('results').isVisible());
 }
 async function file(k){
  const [d]=await Promise.all([p.waitForEvent('download'),click(k)]);
  return fs.readFileSync(await d.path(),'utf8');
 }
 try{
  await p.goto(process.env.RFURL+'?lab=flight&source=survey#afs-tx');await id('panel').waitFor();await wait();
  const d=JSON.parse(await file('json'));assert.equal(d.counts.tested,15563);assert.equal(d.rows.length,7290);
  assert.equal(d.counts.consistent,0);assert.equal(d.rows[0].day,'2012-11-12');
  assert.equal((await file('csv')).trim().split('\n').length,7291);
  assert.equal((await file('trace')).trim().split('\n').length,61);
  if(process.env.PREVIEW)await id('panel').screenshot({path:process.env.PREVIEW+'survey61.png'});
  await click('next');await click('prev');await click('replay');
  await p.waitForFunction(()=>!document.getElementById('fl-run').disabled,null,{timeout:100000});
  console.log(await p.locator('#fl-status').innerText());
  assert(await p.locator('#fl-results').isVisible());await click('open');await wait();
  await click('save');await p.fill('#rn-title','GRAIL mission search');await p.click('#rn-save');await p.waitForSelector('#rn-list summary');
  await p.goto(process.env.RFURL+'#afs-tx');await p.click('#rn-open');await p.click('#rn-list summary');await p.getByText('Replay & open',{exact:true}).click();await wait();
  const saved=JSON.parse(await file('json'));assert.deepEqual(saved.counts,d.counts);
  await p.setViewportSize({width:390,height:844});assert(await id('panel').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await id('sort').selectOption('afs_gravity_mm');await id('date').selectOption('2012-04-01');
  assert.match(await id('when').innerText(),/2012-04-01/);
  await id('hours').selectOption('3');await id('phase').selectOption('primary');
  await click('run');await wait();
  assert.equal(JSON.parse(await file('json')).coverage.length,90);
  assert.deepEqual(errors,[]);console.log('Survey search, archive replay, mobile, notebook, filtering and exports passed.');
 }catch(e){console.log(await id('status').textContent({timeout:1000}).catch(()=>''));throw e;}finally{await b.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=1});
