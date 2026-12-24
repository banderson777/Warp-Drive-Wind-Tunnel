'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.EDGE}),p=await b.newPage({viewport:{width:1390,height:1050}});
 p.setDefaultTimeout(12000);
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
  await p.goto(process.env.RFURL+'#afs-tx');await p.waitForSelector('#tx-channels table',{timeout:7000});
  await run('terrain');await get('maps').locator('canvas').first().waitFor();
  if(process.env.PREVIEW)await get('regional').screenshot({path:process.env.PREVIEW+'terrain.png'});
  assert.equal(await get('maps').locator('canvas').count(),4);
  await click('block');assert.match(await download('epoch'),/horizon_deg,blocked/);
  assert.equal((await download('regcsv')).trim().split('\n').length,5);
  const result=JSON.parse(await download('json'));
  assert.equal((await download('routecsv')).trim().split('\n').length,result.rows.length*4+1);
  await get('plot').selectOption({label:'Receivers · time error · ns'});
  await click('addrover');await click('addbase');
  assert.equal(await get('addbase').isDisabled(),true);
  const rover=get('list').locator('details').nth(4);
  await rover.getByLabel(/^Region/).selectOption('2');await rover.locator('[name="speed"]').fill('3.2');
  await get('focus').selectOption('4');await run('analyze');
  const saved=JSON.parse(await download('json'));assert.equal(saved.config.surface.sites.length,6);
  assert.equal(saved.config.surface.sites[4].speed,3.2);assert.equal(saved.summary.spice.station.name,'Von Kármán');
  await click('save');await p.fill('#rn-title','Moonbase terrain');await p.click('#rn-save');await p.waitForSelector('#rn-list summary');
  await p.reload();await p.click('#rn-open');await p.click('#rn-list summary');await p.getByText('Replay & open',{exact:true}).click();
  await get('maps').locator('canvas').first().waitFor();assert.deepEqual(JSON.parse(await download('json')),saved);
  await p.setViewportSize({width:390,height:880});await p.waitForTimeout(200);
  assert.ok(await get('panel').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await click('network');await run();assert.equal(await get('regional').isHidden(),true);
  assert.deepEqual(errors,[]);console.log('Terrain comparison, sky, exports, six receivers, rover controls, notebook replay, mobile and single receiver passed.');
 }catch(e){console.error(await get('status').textContent({timeout:1000}));throw e;}
 finally{await b.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=1;});
