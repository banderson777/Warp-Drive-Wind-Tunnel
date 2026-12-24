'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.EDGE}),p=await b.newPage({viewport:{width:1310,height:1020}});
 p.setDefaultTimeout(130000);
 const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log(e.message);});
 const id=k=>p.locator('#cr-'+k),click=k=>id(k).click();
 async function wait(){
  await p.waitForFunction(()=>!document.getElementById('cr-run').disabled);
  console.log(await id('status').innerText(),await id('cache').textContent());
  assert(await id('analysis').isVisible());
 }
 async function file(k){
  const [d]=await Promise.all([p.waitForEvent('download'),click(k)]);
  return fs.readFileSync(await d.path(),'utf8');
 }
 try{
  await p.goto(process.env.RFURL+'#afs-tx');await click('all');await wait();
  assert.equal(await id('legend').locator('button').count(),9);
  const d=JSON.parse(await file('json'));assert.equal(d.grid_m,80);assert.equal(d.config.end,11);
  await id('layer').selectOption('gravity');await click('gap');
  await id('science').locator('summary').first().click();
  const measurements='utc,time_error_ns,position_m\n'+d.options[0].rows.slice(1,12).map(r=>[r.utc,r.clock_ns+1,r.position_m+.5].join(',')).join('\n');
  await id('observe').setInputFiles({name:'comparison.csv',mimeType:'text/csv',buffer:Buffer.from(measurements)});
  await p.waitForFunction(()=>document.getElementById('cr-fit').textContent.includes('11 of 11'));
  assert.match(await id('fit').innerText(),/1.000 ns and 0.500 m/);
  assert.equal((await file('difference')).trim().split('\n').length,12);
  await id('connections').locator('summary').click();
  if(process.env.PREVIEW)await id('panel').screenshot({path:process.env.PREVIEW+'cap58.png'});
  await click('save');await p.fill('#rn-title','South polar timing');await p.click('#rn-save');await p.waitForSelector('#rn-list summary');
  await p.reload();await p.click('#rn-open');await p.click('#rn-list summary');await p.getByText('Replay & open',{exact:true}).click();await wait();
  const saved=JSON.parse(await file('json'));assert.deepEqual(saved.options[0].summary,d.options[0].summary);
  assert.equal(saved.options[0].impact.matches.length,11);assert.match(await id('cache').innerText(),/0.0 MB/);
  await p.setViewportSize({width:390,height:844});assert(await id('panel').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await id('start').selectOption('12');await click('run');await wait();
  assert.match(await id('offset').innerText(),/320 m/);
  await id('startlat').fill('85.44');await id('startlon').fill('37.4');
  await id('endlat').fill('85.42');await id('endlon').fill('31.7');
  assert.equal(await id('start').inputValue(),'custom');
  await click('run');await wait();assert.match(await id('offset').innerText(),/80 m/);
  await click('set-end');await id('globe').click({position:{x:155,y:155}});
  assert.equal(await id('end').inputValue(),'custom');assert.deepEqual(errors,[]);
  console.log('All-region browser, observations, notebook, regional cache, cross-pole and custom endpoints passed.');
 }catch(e){console.log(await id('status').textContent({timeout:1000}).catch(()=>''));throw e;}finally{await b.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=1});
