'use strict';
// Only test fixtures and --demo. No SDR driver or physical device.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {execFileSync}=require('node:child_process');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.EDGE}),p=await b.newPage({viewport:{width:1380,height:1080}});
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'qa-test-'));
 const errors=[];p.setDefaultTimeout(8000);p.on('pageerror',e=>{errors.push(e);console.error(e.message);});
 const click=k=>p.click('#'+k),snap=()=>p.evaluate(()=>CableView.snapshot());
 async function file(k){
  const [f]=await Promise.all([p.waitForEvent('download'),click(k)]);
  return fs.readFileSync(await f.path(),'utf8');
 }
 async function upload(k,content){
  const [f]=await Promise.all([p.waitForEvent('filechooser'),click(k)]);
  await f.setFiles({name:'run.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(content))});
 }
 const verdict=async v=>p.locator('#qa-verdict').filter({hasText:new RegExp('^'+v+'$')}).waitFor();
 try{
  await p.goto(process.env.RFURL+'#afs-tx');await p.waitForSelector('#tx-channels table');
  await click('qa-guide');assert.ok(await p.isDisabled('#qa-next'));
  await click('qa-budget');await p.fill('#tx-max','4');await p.fill('#tx-loss','60');await p.fill('#tx-limit','-20');
  for(const input of await p.locator('#qa-fixture input').all())await input.check();
  await click('qa-next');
  for(const [k,v] of Object.entries({fixture:'Emulated pair',standard:'Test 001',expected_ns:217.4,uncertainty_ns:20}))await p.fill('#qa-field-'+k,String(v));
  assert.ok(await p.isDisabled('#qa-next'));
  await p.fill('#qa-field-uncertainty_ns','1');
  await click('qa-next');
  assert.match(await p.textContent('#qa-command'),/--validate --transmit/);
  const plan=JSON.parse(await file('qa-download')),f=path.join(dir,'plan.json'),r=f+'.out';
  fs.writeFileSync(f,JSON.stringify(plan));
  execFileSync(process.env.RFPY,['-B','dist/afs-sync.py',f,'--demo','--validate','--no-monitor','--report',r]);
  const demo=JSON.parse(fs.readFileSync(r));assert.equal(demo.validation.outcome,'DEMO');
  await upload('tx-import',demo);await verdict('DEMO');
  const fixture=structuredClone(demo);
  Object.assign(fixture,{mode:'hardware',reference:'external-pps',probe_ns:19000000000,start_ns:21000000000});
  Object.assign(fixture.validation,{outcome:'PASS',stage:'finished',bursts:2,checks:[126,126],edges:[21,21],grid_ns:[2,2],dwell_s:5.1,margin_db:36,tx_gain_db:0,rx_gain_db:5});
  fixture.rows=demo.rows.map(([t,b,m,q])=>[t,b,b+Math.sin(t),q]);
  await upload('tx-import',fixture);await verdict('PASS');
  const saved=await snap(),doc=JSON.parse(await file('qa-json'));
  assert.equal(doc.assessment.verdict,'PASS');assert.equal(doc.assessment.tests.length,15);
  assert.match(await file('qa-csv'),/Signed drift/);
  if(process.env.PREVIEW)await p.locator('#qa-lab').screenshot({path:process.env.PREVIEW+'validation.png'});
  for(const change of [
   x=>x.validation.checks[1]=1,x=>x.validation.profile.expected_ns=500,
   x=>x.validation.grid_ns[1]=200,x=>x.validation.bursts=1,
   x=>x.rows.forEach(row=>row[2]+=row[0]*2),x=>x.rows.slice(0,10).forEach(row=>row[2]=null)
  ]){
   const failure=structuredClone(fixture);change(failure);await upload('tx-import',failure);await verdict('FAIL');
   await upload('tx-import',fixture);await verdict('PASS');
  }
  const canceled=structuredClone(fixture);canceled.phase='stopped';canceled.validation.fault='canceled';
  await upload('tx-import',canceled);await verdict('INCOMPLETE');
  await click('tx-motion');await upload('tx-load',saved);await verdict('PASS');
  assert.deepEqual(await snap(),saved);
  await click('qa-save');await p.fill('#rn-title','Validation fixture');await p.click('#rn-save');await p.waitForSelector('#rn-list summary');
  await p.reload();await p.click('#rn-open');await p.click('#rn-list summary');await p.getByText('Replay & open',{exact:true}).click();
  await verdict('PASS');assert.deepEqual(await snap(),saved);
  await p.setViewportSize({width:390,height:820});
  assert.ok(await p.evaluate(()=>document.querySelector('#qa-lab').scrollWidth<=document.querySelector('#qa-lab').clientWidth+1));
  assert.deepEqual(errors,[]);console.log('Validation wizard, demo exclusion, pass/fail gates, CSV, JSON, cancellation, saved limits, notebook replay and mobile passed.');
 }finally{await b.close();}
})().catch(e=>{console.error(e.message);process.exitCode=1;});
