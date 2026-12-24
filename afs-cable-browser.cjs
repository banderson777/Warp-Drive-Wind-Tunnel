'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.EDGE});
 const p=await b.newPage({viewport:{width:1350,height:950}});
 const errors=[];p.setDefaultTimeout(10000);
 p.on('pageerror',e=>{errors.push(e);console.error(e.message);});
 const click=k=>p.click('#tx-'+k),snap=()=>p.evaluate(()=>CableView.snapshot());
 async function file(k){
  const [f]=await Promise.all([p.waitForEvent('download'),click(k)]);
  return fs.readFileSync(await f.path(),'utf8');
 }
 async function upload(k,name,content){
  const [f]=await Promise.all([p.waitForEvent('filechooser'),click(k)]);
  await f.setFiles({name,mimeType:'text/plain',buffer:Buffer.from(content)});
 }
 try{
  await p.goto(process.env.RFURL+'#afs-tx');await p.waitForSelector('#tx-channels table');
  if(process.env.PREVIEW){await p.evaluate(()=>document.querySelector('#tx-lab').scrollIntoView({behavior:'instant'}));await p.screenshot({path:process.env.PREVIEW+'cable.png'});}
  assert.equal(JSON.parse(await file('download')).channels[0].frame.length,1500);
  await p.click('[data-case="null"]');assert.ok((await p.textContent('#tx-metrics')).includes('0 ns'));
  await p.click('[data-case="fly"]');await p.selectOption('#tx-source','0');await p.selectOption('#tx-seconds','0.1');
  const v=await snap();assert.equal(v.options.source,0);assert.ok(v.options.moving);
  const plan=JSON.parse(await file('download'));assert.equal(plan.channels.length,7);assert.equal(plan.tag,v.tag);
  assert.match(await file('csv'),/gravity_ns/);
  await p.click('#tx-hardware summary');assert.ok(await p.isHidden('#tx-command'));
  await p.fill('#tx-max','5');await p.fill('#tx-loss','5');await p.fill('#tx-limit','-20');
  assert.ok(await p.isHidden('#tx-command'));await p.fill('#tx-loss','50');assert.ok(await p.isVisible('#tx-command'));
  await upload('receipt','receipt.json',JSON.stringify({format:'afs-cable-receipt-1',tag:v.tag,rate:plan.rate,samples:plan.samples,utc:new Date().toISOString(),outcome:'rendered'}));
  await p.waitForSelector('#tx-evidence p:has-text("Offline render")');
  await upload('log','trace.csv','elapsed_s,east_m,north_m,up_m,time_error_ns\n0,3,4,0,12');
  await p.waitForSelector('#tx-evidence p:has-text("5 m")');
  const saved=JSON.parse(await file('export'));assert.equal(saved.pvt.position_m,5);
  await click('motion');assert.equal((await snap()).receipt,null);await click('previous');assert.deepEqual(await snap(),saved);
  await click('share');assert.match(await p.textContent('#tx-status'),/Sign in/);
  await click('save');await p.fill('#rn-title','Cable trial');await p.click('#rn-save');await p.waitForSelector('#rn-list summary');
  await p.reload();await p.click('#rn-open');await p.click('#rn-list summary');await p.getByText('Replay & open',{exact:true}).click();
  await p.waitForSelector('#tx-evidence p:has-text("5 m")');assert.deepEqual(await snap(),saved);
  await click('analyze');await p.waitForSelector('#hil-lab');assert.equal(await p.inputValue('#hil-duration'),'160');
  await click('frombench');await p.waitForSelector('#tx-lab');assert.equal((await snap()).model.age,v.model.age);
  for(const width of [910,390]){
   await p.setViewportSize({width,height:810});await p.waitForTimeout(150);
   assert.ok(await p.evaluate(()=>document.getElementById('tx-lab').scrollWidth<=document.getElementById('tx-lab').clientWidth+1),'overflow at '+width);
  }
  assert.deepEqual(errors,[]);console.log('Browser plan creation, budget, receipt, measurements, replay and responsive layout passed.');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
