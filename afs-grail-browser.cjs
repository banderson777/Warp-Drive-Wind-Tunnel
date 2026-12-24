'use strict';
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.EDGE}),p=await b.newPage({viewport:{width:1390,height:1000}});
 p.setDefaultTimeout(13000);
 const errors=[];p.on('pageerror',e=>{errors.push(e);console.error(e.message);});
 const get=id=>p.locator('#'+id),click=id=>get(id).click();
 async function download(id){
  const [file]=await Promise.all([p.waitForEvent('download'),click(id)]);
  return fs.readFileSync(await file.path(),'utf8');
 }
 try{
  await p.goto(process.env.RFURL+'#afs-tx');await p.waitForSelector('#tx-channels table');
  await click('msn-grail');await p.waitForSelector('#msn-output');
  if(process.env.PREVIEW)await get('msn-instrument').screenshot({path:process.env.PREVIEW+'grail.png'});
  const sim=JSON.parse(await download('msn-json'));assert.equal(sim.summary.grail.matched,42);
  assert.equal(sim.config.fieldModel,'grgm1200a');
  await p.click('#msn-comparisons details summary');
  const [file]=await Promise.all([p.waitForEvent('download'),p.getByRole('button',{name:'JPL comparison CSV'}).click()]);
  assert.equal(fs.readFileSync(await file.path(),'utf8').trim().split('\n').length,181);
  await p.click('#msn-import summary');
  const [chooser]=await Promise.all([p.waitForEvent('filechooser'),click('msn-attach')]);
  await chooser.setFiles({name:'pvt.csv',mimeType:'text/csv',buffer:Buffer.from('utc,time_error_ns,position_m\n2012-04-01T00:00:15.230Z,15,11\n2012-04-01T00:01:30Z,-10,13')});
  await get('msn-fileinfo').filter({hasText:'2 observations'}).waitFor();
  await click('msn-run');await get('msn-comparisons').filter({hasText:'2 paired observations'}).waitFor();
  const saved=JSON.parse(await download('msn-json'));assert.equal(saved.summary.observations.matched,2);
  const paired=(await download('msn-pairs')).trim().split('\n');
  assert.equal(paired.length,3+saved.summary.grail.matched);assert.ok(paired.some(x=>x.startsWith('2012-04-01T00:00:15.230Z,receiver')));
  await click('msn-save');await p.fill('#rn-title','GRAIL flight replay');await p.click('#rn-save');await p.waitForSelector('#rn-list summary');
  await p.reload();await p.click('#rn-open');await p.click('#rn-list summary');await p.getByText('Replay & open',{exact:true}).click();
  await p.waitForSelector('#msn-output');assert.deepEqual(JSON.parse(await download('msn-json')),saved);
  await p.setViewportSize({width:390,height:880});await p.waitForTimeout(180);
  assert.ok(await p.evaluate(()=>document.querySelector('#msn-panel').scrollWidth<=document.querySelector('#msn-panel').clientWidth+1));
  await click('msn-drop');await p.fill('#msn-hours','24');await click('msn-run');
  await get('msn-status').filter({hasText:'Shorten'}).waitFor();
  await p.fill('#msn-hours','1');await p.selectOption('#msn-field','grgm900c');await click('msn-run');
  await get('msn-provenance').filter({hasText:'GRGM900C'}).waitFor();
  assert.deepEqual(errors,[]);console.log('GRAIL browser replay, timestamp matching, export, guest retention, mobile and archive bounds passed.');
 }catch(e){console.error(await get('msn-status').textContent({timeout:1500}));throw e;}
 finally{await b.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=1;});
