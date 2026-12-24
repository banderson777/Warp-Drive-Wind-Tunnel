'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.EDGE}),p=await b.newPage({viewport:{width:1390,height:1050}});
 p.setDefaultTimeout(20000);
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
  await run('nac');await get('paths').locator('canvas').first().waitFor();
  if(process.env.PREVIEW)await get('plans').screenshot({path:process.env.PREVIEW+'nac.png'});
  const saved=JSON.parse(await download('json'));
  assert.equal(saved.config.surface.model,'nac-v1');
  assert.equal(saved.summary.surface.routes[0].selected.excluded_cells,0);
  assert.match(await download('waypoints'),/sun_el_deg/);
  assert.match(await download('features'),/Boulder candidate/);
  assert.match(await download('routecsv'),/direct_battery_wh/);
  assert.equal(await get('plot').inputValue(),'Battery · %');
  await click('overlay');await click('overlay');
  await click('save');await p.fill('#rn-title','NAC power route');await p.click('#rn-save');await p.waitForSelector('#rn-list summary');
  await p.reload();await p.click('#rn-open');await p.click('#rn-list summary');await p.getByText('Replay & open',{exact:true}).click();
  await get('paths').locator('canvas').first().waitFor();assert.deepEqual(JSON.parse(await download('json')),saved);
  await p.setViewportSize({width:390,height:880});await p.waitForTimeout(200);
  assert.ok(await get('panel').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  const rover=get('list').locator('details').nth(0);
  await rover.locator('summary').click();assert.equal(await rover.locator('[name="x"]').inputValue(),'-72');
  await get('pw-capacity').fill('12');await click('analyze');await get('run').and(p.locator(':enabled')).waitFor();
  assert.match(await get('status').innerText(),/below the battery reserve/);
  await run('switch');assert.equal(await get('resolution').inputValue(),'lola-pa128-v1');
  assert.equal(await get('nac-info').isHidden(),true);
  assert.deepEqual(errors,[]);console.log('LROC overlays, power, reserve refusal, waypoint/track/hazard exports, notebook, mobile and regional switch passed.');
 }catch(e){console.error(await get('status').textContent({timeout:1000}));throw e;}
 finally{await b.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=1;});
