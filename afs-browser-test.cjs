'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
const {pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.EDGE});
 const p=await browser.newPage({viewport:{width:1350,height:940}});
 p.setDefaultTimeout(15000);
 const errors=[];p.on('pageerror',e=>{errors.push(e);console.error(e.message);});
 let workers=0;p.on('worker',()=>workers++);
 const click=k=>p.click('#rf-'+k),select=(k,v)=>p.selectOption('#rf-'+k,v);
 const ready=async()=>{await p.waitForSelector('#rf-results');await p.waitForSelector('#rf-progress',{state:'hidden'});};
 async function download(k){
  const [f]=await Promise.all([p.waitForEvent('download'),click(k)]);
  return fs.readFileSync(await f.path(),'utf8');
 }
 const upload=async(k,str)=>{
  const [file]=await Promise.all([p.waitForEvent('filechooser'),click(k)]);
  await file.setFiles({name:k==='open'?'test.json':'test.txt',mimeType:'text/plain',buffer:Buffer.from(str)});
 };
 try{
  await p.goto((process.env.RFURL||pathToFileURL(__dirname+'/dist/index.html').href)+'#afs-rf');
  await ready();
  if(process.env.RFURL)assert.ok(workers);
  if(process.env.PREVIEW){await p.evaluate(()=>document.querySelector('#rf-lab').scrollIntoView({behavior:'instant'}));await p.screenshot({path:process.env.PREVIEW+'afs.png'});}
  const json=await download('export'),data=JSON.parse(json);assert.ok(data.results.selected);
  assert.ok(data.results.links[0].frame.blocks.every(b=>b.valid));
  for(const k of ['rf','adc','search','phase','soft','errors','loop'])await select('plot',k);
  assert.equal((await download('iq')).split('\n').length,4097);
  assert.equal((await download('trace')).split('\n').length,6001);
  assert.match(await download('csv'),/noGravity/);
  await upload('decode',await download('soft'));await p.waitForSelector('#rf-inspect pre');
  assert.equal(JSON.parse(await download('download')).message.toi,69);
  await select('example','weak');await ready();assert.match(await p.textContent('#rf-stats'),/No fix/);
  await upload('open',json);await p.waitForFunction(()=>document.getElementById('rf-eirp').value==='10');await ready();
  await click('share');assert.match(await p.textContent('#rf-status'),/Sign in/);
  await click('gravity');await click('fast');await ready();
  const value=await p.textContent('#rf-stats');assert.notEqual(value,'');
  await click('save');await p.fill('#rn-title','Radio trial');await p.click('#rn-save');await p.waitForSelector('#rn-list summary');
  await p.reload();await p.click('#rn-open');await p.click('#rn-list summary');await p.getByText('Replay & open',{exact:true}).click();await ready();
  assert.equal(await p.isChecked('#rf-gravity'),false);assert.equal(await p.textContent('#rf-stats'),value);
  await click('back');await p.waitForSelector('#rf-pass');await click('pass');await ready();
  for(const width of [910,390]){
   await p.setViewportSize({width,height:830});await p.waitForTimeout(120);
   assert.ok(await p.evaluate(()=>document.getElementById('rf-lab').scrollWidth<=document.getElementById('rf-lab').clientWidth+1),'overflow at '+width);
  }
  await click('full');await p.waitForSelector('#rf-cancel');await click('cancel');await p.waitForSelector('#rf-cancel',{state:'hidden'});
  if(process.env.FULL){
   await click('full');await p.waitForSelector('#rf-results',{timeout:90000});
   assert.equal(JSON.parse(await download('export')).results.links[0].sampled_symbols,6000);
  }
  assert.deepEqual(errors,[]);console.log('AFS RF browser checks passed. Worker launches:',workers);
 }catch(e){console.error(await p.textContent('#rn-status',{timeout:1000}));console.error(await p.textContent('#rf-status',{timeout:1000}));throw e;}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
