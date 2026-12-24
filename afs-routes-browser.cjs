'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.EDGE}),p=await b.newPage({viewport:{width:1390,height:1050}});
 p.setDefaultTimeout(25000);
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
  await run('plan');await get('paths').locator('canvas').first().waitFor();
  assert.equal(await get('paths').locator('canvas').count(),2);
  if(process.env.PREVIEW)await get('plans').screenshot({path:process.env.PREVIEW+'planner.png'});
  const saved=JSON.parse(await download('json'));
  assert.equal(saved.config.surface.model,'lola-pa128-v1');
  assert.ok(saved.summary.surface.routes[2].selected.excluded_cells===0);
  assert.ok((await download('waypoints')).trim().split('\n').length>60);
  assert.match(await download('routecsv'),/direct_position_m/);
  await click('save');await p.fill('#rn-title','Rover planning');await p.click('#rn-save');await p.waitForSelector('#rn-list summary');
  await p.reload();await p.click('#rn-open');await p.click('#rn-list summary');await p.getByText('Replay & open',{exact:true}).click();
  await get('paths').locator('canvas').first().waitFor();assert.deepEqual(JSON.parse(await download('json')),saved);
  await p.setViewportSize({width:390,height:880});await p.waitForTimeout(200);
  assert.ok(await get('panel').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  const rover=get('list').locator('details').nth(2);
  await rover.locator('summary').click();
  await rover.locator('canvas').click({position:{x:95,y:120}});
  assert.notEqual(await rover.locator('[name="x"]').inputValue(),'-9');
  await get('slope').fill('1');await click('analyze');await get('run').and(p.locator(':enabled')).waitFor();
  assert.match(await get('status').innerText(),/excluded cell|No path/);
  await get('resolution').selectOption('lola-pa64-v1');assert.equal(await get('auto').isChecked(),false);
  await run('analyze');assert.equal(await get('plans').isHidden(),true);
  assert.deepEqual(errors,[]);console.log('Planner maps, waypoints, paired export, replay, mobile, endpoint edits, exclusion and legacy mode passed.');
 }catch(e){console.error(await get('status').textContent({timeout:1000}));throw e;}
 finally{await b.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=1;});
