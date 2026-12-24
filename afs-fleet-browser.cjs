'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.EDGE}),p=await b.newPage({viewport:{width:1390,height:1050}});
 p.setDefaultTimeout(35000);
 const errors=[];p.on('pageerror',e=>{errors.push(e);console.error(e.stack);});
 const get=id=>p.locator('#msn-'+id),click=id=>get(id).click();
 async function download(id){
  const [file]=await Promise.all([p.waitForEvent('download'),click(id)]);
  return fs.readFileSync(await file.path(),'utf8');
 }
 async function run(id='run'){
  await click(id);await get('run').and(p.locator(':enabled')).waitFor();
  assert.doesNotMatch(await get('status').innerText(),/failed|invalid|check|stopped|undefined/i);
 }
 try{
  await p.goto(process.env.RFURL+'#afs-tx');await p.waitForSelector('#tx-channels table',{timeout:6000});
  await run('join');await p.waitForSelector('#msn-flights');await click('inspect');
  if(process.env.PREVIEW)await get('panel').screenshot({path:process.env.PREVIEW+'joint.png'});
  const sim=JSON.parse(await download('json'));assert.equal(sim.summary.spice.max_archived_links,5);
  assert.equal(sim.summary.spice.statistics.length,8);assert.ok(sim.summary.spice.overlap_fix_s>0);
  assert.equal(await get('live').locator('.in-view').count(),5);
  assert.match(await download('epoch'),/CAPSTONE/);assert.equal((await download('periods')).trim().split('\n').length,25);
  await p.selectOption('#msn-plot','Elevation by spacecraft · °');
  await run('second');assert.match(await get('flights').innerText(),/Artemis II/);
  const second=JSON.parse(await download('json'));assert.equal(second.summary.spice.max_archived_links,5);
  await click('only');await run();assert.equal((await get('count').inputValue()),'5');
  await click('member-lro');await click('only');await p.fill('#msn-prn','2');await run();
  const saved=JSON.parse(await download('json'));assert.equal(saved.config.fleet.length,4);assert.equal(saved.config.prn,2);
  await click('save');await p.fill('#rn-title','Moonbase');await p.click('#rn-save');await p.waitForSelector('#rn-list summary');
  await p.reload();await p.click('#rn-open');await p.click('#rn-list summary');await p.getByText('Replay & open',{exact:true}).click();
  await p.waitForSelector('#msn-flights');assert.deepEqual(JSON.parse(await download('json')),saved);
  await click('member-grailA');await click('support');await click('run');
  assert.match(await get('status').innerText(),/share a flight window/);
  await p.setViewportSize({width:390,height:880});await p.waitForTimeout(200);
  assert.ok(await get('panel').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  assert.deepEqual(errors,[]);console.log('Joint AFS, Orion I and II, archive selection, epochs, reports, notebook, calendar rejection and mobile passed.');
 }catch(e){console.error(await get('status').textContent({timeout:1000}));throw e;}
 finally{await b.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=1;});
