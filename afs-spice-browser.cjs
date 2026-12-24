'use strict';
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.EDGE}),p=await b.newPage({viewport:{width:1390,height:1000}});
 p.setDefaultTimeout(90000);
 const errors=[];p.on('pageerror',e=>{errors.push(e);console.error(e.message);});
 const get=id=>p.locator('#msn-'+id),click=id=>get(id).click();
 async function download(id){
  const [file]=await Promise.all([p.waitForEvent('download'),click(id)]);
  return fs.readFileSync(await file.path(),'utf8');
 }
 try{
  await p.goto(process.env.RFURL+'#afs-tx');await p.waitForSelector('#tx-channels table');
  await click('spice');await p.waitForSelector('#msn-flights');
  if(process.env.PREVIEW)await get('instrument').screenshot({path:process.env.PREVIEW+'spice.png'});
  const sim=JSON.parse(await download('json'));assert.equal(sim.summary.spice.statistics.length,4);
  if(process.env.LIVE_SPK)assert.equal(sim.summary.spice.mode,'NAIF SPK');
  assert.equal((await download('periods')).trim().split('\n').length,29);
  assert.equal((await download('statistics')).trim().split('\n').length,5);
  await p.selectOption('#msn-plot','SPICE · time error · ns');
  await click('max');assert.equal(await get('hours').inputValue(),'1440');assert.equal(await get('step').inputValue(),'450');
  await p.fill('#msn-end','2012-04-05T00:00');assert.equal(await get('hours').inputValue(),'96');
  await click('week');await p.selectOption('#msn-source','spice-grailB');await p.fill('#msn-hours','6');
  await click('run');await get('flights').filter({hasText:'metrics follow GRAIL B'}).waitFor();
  await click('save');await p.fill('#rn-title','GRAIL B SPICE');await p.click('#rn-save');await p.waitForSelector('#rn-list summary');
  await p.reload();await p.click('#rn-open');await p.click('#rn-list summary');await p.getByText('Replay & open',{exact:true}).click();
  await p.waitForSelector('#msn-flights');assert.equal(await get('source').inputValue(),'spice-grailB');
  await p.setViewportSize({width:390,height:880});await p.waitForTimeout(200);
  assert.ok(await get('panel').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await p.route('**/spice-data/**',route=>route.abort());await click('spice');
  await get('flights').filter({hasText:'Bundled CSPICE week'}).waitFor();
  await p.fill('#msn-utc','2012-05-01T00:00');await click('run');
  await get('status').filter({hasText:'No synthetic substitution'}).waitFor();
  assert.deepEqual(errors,[]);console.log(sim.summary.spice.mode,'SPICE source, comparison, daily CSV, notebook, mobile, backup and unavailable intervals passed.');
 }catch(e){console.error(await get('status').textContent({timeout:1000}));throw e;}
 finally{await b.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=1;});
