'use strict';
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.EDGE}),p=await b.newPage({viewport:{width:1390,height:1000}});
 p.setDefaultTimeout(10000);
 const errors=[];p.on('pageerror',e=>{errors.push(e);console.error(e.message);});
 const get=id=>p.locator('#'+id),click=id=>get(id).click();
 const snapshot=()=>p.evaluate(()=>CableView.snapshot().mission);
 async function download(id){
  const [file]=await Promise.all([p.waitForEvent('download'),click(id)]);
  return fs.readFileSync(await file.path(),'utf8');
 }
 try{
  await p.goto(process.env.RFURL+'#afs-tx');await p.waitForSelector('#tx-channels table');
  await click('msn-open');await p.waitForSelector('#msn-output');
  if(process.env.PREVIEW)await get('msn-panel').screenshot({path:process.env.PREVIEW+'mission.png'});
  const saved=await snapshot(),data=JSON.parse(await download('msn-json'));
  assert.deepEqual(data.config,saved);assert.equal(saved.hours,72);assert.ok(data.summary.peak_position_m>0);
  const lines=(await download('msn-csv')).trim().split('\n');
  assert.equal(lines.length,data.rows.length+1);assert.ok(lines.every(row=>row.split(',').length===lines[0].split(',').length));
  assert.equal((await download('msn-epoch')).trim().split('\n').length,saved.count+1);
  await click('msn-peak');assert.equal(data.rows[+await get('msn-slider').inputValue()].position_m,data.summary.peak_position_m);
  await p.selectOption('#msn-plot',{index:10});await click('msn-play');await p.waitForTimeout(300);await click('msn-play');
  await click('msn-save');await p.fill('#rn-title','Moving lunar mission');await p.click('#rn-save');await p.waitForSelector('#rn-list summary');
  await p.reload();await p.click('#rn-open');await p.click('#rn-list summary');await p.getByText('Replay & open',{exact:true}).click();
  await p.waitForSelector('#msn-output');assert.deepEqual(await snapshot(),saved);
  assert.deepEqual(JSON.parse(await download('msn-json')).rows,data.rows);
  await p.fill('#msn-count','4');await click('msn-run');await get('msn-status').filter({hasText:'No position fixes'}).waitFor();
  await click('msn-month');await get('msn-label').filter({hasText:'720 h'}).waitFor();
  assert.equal((await snapshot()).repeat,24);
  await click('stab-jump');await click('hc-demo');await p.waitForSelector('#hc-chart');
  await click('msn-use');await p.waitForFunction(()=>CableView.snapshot().mission?.record,{},{timeout:5000});
  const rec=await snapshot();assert.ok(rec.record.trace.length>1);
  assert.ok(Math.abs(rec.hours*3600-(rec.record.n-1)*rec.record.dt)<1e-5);
  await p.setViewportSize({width:390,height:880});await p.waitForTimeout(180);
  assert.ok(await p.evaluate(()=>document.querySelector('#msn-panel').scrollWidth<=document.querySelector('#msn-panel').clientWidth+1));
  await click('msn-clear');assert.equal(await snapshot(),undefined);
  await click('stab-reset');await p.click('#hc-procedure summary');await click('hc-setup');
  await p.selectOption('#hc-hardware','gps-rb');await p.check('#hc-mark');
  for(const [id,v] of Object.entries({radio:'Test',clock:'GPSRb',standard:'PPS'}))await p.fill('#stab-'+id,v);
  const rows=Array.from({length:300},(_,i)=>[i,i<100?0:i-99,i<100?'locked':i<200?'holdover':i<250?'recovery':'locked'].join(','));
  const [chooser]=await Promise.all([p.waitForEvent('filechooser'),click('stab-add')]);
  await chooser.setFiles({name:'hold.csv',mimeType:'text/csv',buffer:Buffer.from(['elapsed_s,time_error_ns,state',...rows].join('\n'))});
  await get('hc-detail').filter({hasText:'relock after 50 s'}).waitFor();await click('msn-use');await p.waitForSelector('#msn-output');
  const csv=JSON.parse(await download('msn-json'));assert.equal(csv.config.record.source,'csv');
  assert.equal(csv.rows.at(-1).time_s,299);assert.equal(csv.summary.holdover_s,100);
  assert.deepEqual(errors,[]);console.log('Mission plots, export, guest replay, geometry loss, clock transfer and mobile checks passed.');
 }catch(e){console.error(await get('msn-status').textContent({timeout:1000}),await get('msn-form').evaluate(el=>Array.from(el.querySelectorAll(':invalid')).map(e=>e.id)));throw e;}
 finally{await b.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=1;});
