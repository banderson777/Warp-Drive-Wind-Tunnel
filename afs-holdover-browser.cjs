'use strict';
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.EDGE}),p=await b.newPage({viewport:{width:1390,height:1000}});
 p.setDefaultTimeout(10000);
 const errors=[];p.on('pageerror',e=>{errors.push(e);console.error(e.message);});
 const get=id=>p.locator('#'+id),click=id=>get(id).click();
 const snapshot=()=>p.evaluate(()=>CableView.snapshot().stability);
 async function download(id){
  const [file]=await Promise.all([p.waitForEvent('download'),click(id)]);
  return fs.readFileSync(await file.path(),'utf8');
 }
 try{
  await p.goto(process.env.RFURL+'#afs-tx');await p.waitForSelector('#tx-channels table');
  await click('stab-jump');await click('hc-demo');await p.waitForSelector('#hc-chart');
  const initial=await snapshot();assert.equal(initial.runs.length,4);
  if(process.env.PREVIEW)await get('hc-home').screenshot({path:process.env.PREVIEW+'clocks.png'});
  const csv=await download('hc-report'),lines=csv.trim().split('\n');
  assert.equal(lines.length,5);assert.ok(lines.every(row=>row.split(',').length===lines[0].split(',').length));
  const json=JSON.parse(await download('stab-download'));assert.ok(json.afs.results[0].position_peak_m>0);
  await p.selectOption('#hc-view','events');assert.match(await get('hc-grid').innerText(),/Relock/);
  await p.selectOption('#hc-view','impact');await p.selectOption('#hc-role','receiver');
  const receiver=JSON.parse(await download('stab-download'));
  assert.ok(receiver.afs.results.every(row=>row.position_peak_m===0&&row.clock_peak_ns>0));
  await p.selectOption('#hc-role','transmitter');await p.selectOption('#hc-prn','8');
  assert.match(await get('hc-grid').innerText(),/NO FIX/);
  await p.selectOption('#hc-prn','1');await p.fill('#tx-count','3');await click('hc-model');
  assert.match(await get('hc-grid').innerText(),/NO FIX/);
  await p.fill('#tx-count','7');await click('hc-model');
  await p.click('#hc-simulation summary');await p.selectOption('#hc-type','cesium');await p.fill('#hc-rate','0.21');await click('hc-add');
  const saved=await snapshot();assert.equal(saved.runs.length,5);assert.equal(saved.runs[4].trial.rate,.21);
  await click('hc-save');await p.fill('#rn-title','Clock trial');await p.click('#rn-save');await p.waitForSelector('#rn-list summary');
  await p.reload();await p.click('#rn-open');await p.click('#rn-list summary');await p.getByText('Replay & open',{exact:true}).click();
  await p.waitForSelector('#hc-chart');assert.deepEqual(await snapshot(),saved);
  await click('stab-reset');await p.click('#hc-procedure summary');await click('hc-setup');
  await p.selectOption('#hc-hardware','gps-rb');await p.check('#hc-mark');
  for(const [id,v] of Object.entries({radio:'Test',clock:'GPSRb',standard:'PPS'}))await p.fill('#stab-'+id,v);
  assert.match(await get('stab-command').innerText(),/--clock-type gps-rb --holdover/);
  const rows=Array.from({length:300},(_,i)=>[i,i<100?0:i-99,i<100?'locked':i<200?'holdover':i<250?'recovery':'locked'].join(','));
  const [chooser]=await Promise.all([p.waitForEvent('filechooser'),click('stab-add')]);
  await chooser.setFiles({name:'hold.csv',mimeType:'text/csv',buffer:Buffer.from(['elapsed_s,time_error_ns,state',...rows].join('\n'))});
  await get('hc-detail').filter({hasText:'relock after 50 s'}).waitFor();
  assert.equal((await snapshot()).runs[0].clock_type,'gps-rb');
  await p.setViewportSize({width:390,height:880});await p.waitForTimeout(180);
  assert.ok(await p.evaluate(()=>document.querySelector('#hc-home').scrollWidth<=document.querySelector('#hc-home').clientWidth+1));
  assert.deepEqual(errors,[]);console.log('Four clock profiles, receiver vs transmitter, invalid geometry, JSON, CSV, replay, marked import and mobile checks passed.');
 }finally{await b.close();}
})().catch(e=>{console.error(e.message);process.exitCode=1;});
