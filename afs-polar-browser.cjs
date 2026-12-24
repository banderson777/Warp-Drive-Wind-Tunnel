'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.EDGE}),p=await b.newPage({viewport:{width:1390,height:1050}});
 p.setDefaultTimeout(120000);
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
  await run('polar');await get('paths').locator('canvas').first().waitFor({timeout:5000});
  if(process.env.PREVIEW){
   await get('plans').screenshot({path:process.env.PREVIEW+'south.png'});
   await get('polar-panel').screenshot({path:process.env.PREVIEW+'areas.png'});
  }
  const saved=JSON.parse(await download('json'));
  assert.equal(saved.config.surface.model,'polar-v1');
  assert.equal(saved.summary.surface.products[0].sources.length,5);
  assert.equal(saved.summary.surface.routes[0].selected.excluded_cells,0);
  assert.equal((await download('cellcsv')).trim().split('\n').length,9410);
  assert.match(await download('waypoints'),/sun_el_deg/);
  assert.match(await download('features'),/candidate/);
  await click('save');await p.fill('#rn-title','South Pole');await p.click('#rn-save');await p.waitForSelector('#rn-list summary');
  await p.reload();await p.click('#rn-open');await p.click('#rn-list summary');await p.getByText('Replay & open',{exact:true}).click();
  await get('paths').locator('canvas').first().waitFor();assert.deepEqual(JSON.parse(await download('json')),saved);
  await get('area').selectOption('3');await get('run').and(p.locator(':enabled')).waitFor();
  const newer=JSON.parse(await download('json'));assert.equal(newer.config.surface.area.lat,-88.23);
  await get('window-size').selectOption('1920');await get('run').and(p.locator(':enabled')).waitFor();
  assert.equal(JSON.parse(await download('json')).config.surface.area.span,1920);
  await click('area-edit');await p.setViewportSize({width:390,height:880});await p.waitForTimeout(200);
  assert.ok(await get('panel').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await get('south').fill('81');await click('fetch-polar');assert.match(await get('fetching').innerText(),/84.05/);
  assert.deepEqual(errors,[]);console.log('Live PDS and LOLA pole mosaic, 4 sectors, mission, notebook, candidate area, 1920 m window, mobile and bounds passed.');
 }catch(e){console.error(await get('fetching').textContent(),await get('status').textContent({timeout:1000}));throw e;}
 finally{await b.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=1;});
