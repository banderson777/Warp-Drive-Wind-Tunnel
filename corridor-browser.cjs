'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.EDGE}),p=await b.newPage({viewport:{width:1300,height:970}});
 const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log(e.message);});
 const id=k=>p.locator('#cr-'+k);
 const click=k=>id(k).click();
 async function wait(){
  await p.waitForFunction(()=>!document.getElementById('cr-run').disabled&&/complete|missing|blocked|error|failed|excluded|unavailable|connected|stopped|differ|invalid|check/i.test(document.getElementById('cr-status').textContent));
  console.log(await id('status').innerText(),await id('cache').innerText());
 }
 async function file(k){
  const [d]=await Promise.all([p.waitForEvent('download'),click(k)]);
  return fs.readFileSync(await d.path(),'utf8');
 }
 p.setDefaultTimeout(120000);
 try{
  await p.goto(process.env.RFURL+'#afs-tx');
  await click('open');await wait();
  assert(await id('analysis').isVisible());
  await p.waitForFunction(()=>/Route imagery cached/.test(document.getElementById('cr-storage').textContent));
  await id('layer').selectOption('gravity');
  await id('plot').selectOption('AFS timing · ns');await click('gap');
  await p.waitForFunction(()=>document.querySelector('#cr-close').getContext('2d').getImageData(14,280,1,1).data[3]===255);
  if(process.env.PREVIEW)await id('panel').screenshot({path:process.env.PREVIEW+'cr57.png'});
  const data=JSON.parse(await file('json'));
  assert.equal(data.options.length,2);assert.equal(data.config.start,6);
  assert.equal((await file('csv')).trim().split('\n').length,data.options[0].rows.length+1);
  assert.equal((await file('links')).trim().split('\n').length,data.options[0].rows.length*16+1);
  await click('save');await p.fill('#rn-title','Mouton traverse');await p.click('#rn-save');await p.waitForSelector('#rn-list summary');
  await p.reload();await p.click('#rn-open');await p.click('#rn-list summary');await p.getByText('Replay & open',{exact:true}).click();await wait();
  assert.deepEqual(JSON.parse(await file('json')).options[0].summary,data.options[0].summary);
  assert.match(await id('cache').innerText(),/48 reused/);
  await p.setViewportSize({width:390,height:844});
  assert.ok(await id('panel').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  if(process.env.PREVIEW){
   await click('pin');await p.waitForFunction(()=>/Full-resolution images cached/.test(document.getElementById('cr-status').textContent));
  }
  await id('tool').selectOption('end');
  const r=data.options[0].rows[250],box=await id('map').boundingBox();
  await id('map').click({position:{x:(r.grid_x_m-70080)/15360*box.width,y:(120000-r.grid_y_m)/11520*box.height}});
  assert.equal(await id('end').inputValue(),'custom');
  await click('run');await wait();assert(await id('analysis').isVisible());
  await id('region').selectOption('1');await wait();assert.match(await id('status').innerText(),/No connected/);
  await id('slope').fill('25');await click('run');await wait();assert(await id('analysis').isVisible());
  await id('route').selectOption('1');await click('reverse');await click('run');await wait();assert(await id('analysis').isVisible());
  assert.deepEqual(errors,[]);
  console.log('Route comparison, LRO links, map clicks, exports, replay, cache reuse, mobile view and return traverse passed.');
 }catch(e){console.log(await id('status').textContent({timeout:2000}).catch(()=>''));throw e;}finally{await b.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=1});
