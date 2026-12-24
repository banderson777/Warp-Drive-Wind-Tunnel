'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.EDGE});
 const p=await b.newPage({viewport:{width:1420,height:1030}}),errors=[];
 p.setDefaultTimeout(10000);p.on('pageerror',e=>{console.error(e.message);errors.push(e);});
 const click=k=>p.click('#stab-'+k),snapshot=()=>p.evaluate(()=>CableView.snapshot().stability);
 async function file(k){
  const [f]=await Promise.all([p.waitForEvent('download'),click(k)]);
  return fs.readFileSync(await f.path(),'utf8');
 }
 async function upload(k,name,s){
  const [f]=await Promise.all([p.waitForEvent('filechooser'),click(k)]);
  await f.setFiles({name,mimeType:'text/plain',buffer:Buffer.from(s)});
 }
 const wait=t=>p.locator('#stab-status').filter({hasText:t}).waitFor();
 try{
  await p.goto(process.env.RFURL+'#afs-tx');await p.waitForSelector('#tx-channels table');
  await click('jump');await click('example');await p.waitForSelector('#stab-chart');
  assert.equal((await snapshot()).runs.length,3);
  assert.match(await file('table'),/SDR only/);assert.match(await file('table'),/Clock only/);
  await p.selectOption('#stab-plot','noise');
  if(process.env.PREVIEW)await p.locator('#stab-lab').screenshot({path:process.env.PREVIEW+'long.png'});
  await p.selectOption('#stab-base','1');assert.equal((await snapshot()).runs[0].radio,'SDR B');
  await p.selectOption('#stab-tau','100');await p.selectOption('#stab-plot','trend');
  const json=await file('download');assert.equal(JSON.parse(json).assessment[0].status,'DEMO');
  assert.match(await file('curves'),/ssb_offset_hz/);
  await click('reset');await upload('open','study.json',json);await wait('reopened');
  assert.equal((await snapshot()).tau,100);
  await click('reset');await p.click('#stab-setup summary');
  for(const [key,val] of Object.entries({radio:'Radio A',clock:'Ref 1',standard:'Lab'}))await p.fill('#stab-'+key,val);
  assert.match(await p.innerText('#stab-command'),/--input pps/);
  await p.selectOption('#stab-kind','cw');assert.match(await p.innerText('#stab-command'),/--carrier/);
  const s='elapsed_s,phase_rad\n'+Array.from({length:4096},(_,i)=>i/1000+','+(Math.sin(i*.323)*.0001+Math.cos(i*.04)*.00005)).join('\n');
  await upload('add','data.csv',s);await wait('Added 1');
  assert.equal((await snapshot()).runs[0].kind,'cw');
  assert.match(await file('table'),/FAIL/);
  await p.click('#stab-criteria summary');await p.fill('#stab-limit-duration','1');await p.fill('#stab-limit-aging','10000');
  await click('apply');assert.match(await file('table'),/PASS/);
  await upload('add','bad.csv',s.replace('\n0.002,','\n0.003,'));await wait('gap');
  assert.equal((await snapshot()).runs.length,1);
  await upload('add','incomplete.csv','# {"format":"sdr-stability-1"}\n'+s);await wait('incomplete');
  const before=await snapshot();
  await click('save');await p.fill('#rn-title','Stability trial');await p.click('#rn-save');await p.waitForSelector('#rn-list summary');
  await p.reload();await p.click('#rn-open');await p.click('#rn-list summary');await p.getByText('Replay & open',{exact:true}).click();
  await p.waitForSelector('#stab-chart');assert.deepEqual(await snapshot(),before);
  await p.setViewportSize({width:390,height:810});await click('example');
  assert.ok(await p.evaluate(()=>document.querySelector('#stab-lab').scrollWidth<=document.querySelector('#stab-lab').clientWidth+1));
  assert.deepEqual(errors,[]);console.log('Stability example, charts, comparisons, imports, gaps, acceptance limits, exports, notebook and mobile checks passed.');
 }finally{await b.close();}
})().catch(e=>{console.error(e.message);process.exitCode=1;});
