'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
const {pathToFileURL}=require('node:url');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.EDGE});
  const p=await browser.newPage({reducedMotion:'reduce',viewport:{width:1440,height:1080}});
  const errors=[];
  p.on('pageerror',e=>{errors.push(e);console.error(e);});
  p.setDefaultTimeout(12000);
  const click=id=>p.click('#grav-'+id);
  const snapshot=()=>p.evaluate(()=>GravityView.snapshot());
  const ready=()=>p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
  const images=async()=>{await ready();return p.locator('#grav-scene canvas').evaluateAll(cs=>cs.map(c=>c.toDataURL()));};
  const preview=async name=>{if(process.env.PREVIEW)await p.locator('#grav-lab').screenshot({path:process.env.PREVIEW+name+'.png'});};
  const download=async id=>{
    const [d]=await Promise.all([p.waitForEvent('download'),click(id)]);
    return fs.readFileSync(await d.path(),'utf8');
  };
  try{
    await p.goto(pathToFileURL(__dirname+'/dist/index.html').href+'#gravity-wells');
    await p.waitForSelector('#grav-readings strong');await preview('moon');
    assert.equal((await snapshot()).body,'moon');
    const first=await images();
    await p.locator('#grav-field').click();
    assert.notEqual((await snapshot()).lon,59);
    await p.locator('#grav-height').fill('110');
    assert.ok((await images()).every((img,i)=>img!==first[i]));
    await click('time');await preview('tide');
    const start=await images(),limit=await p.textContent('#grav-high');
    await p.locator('#grav-frame').fill('60');
    assert.ok((await images()).every((img,i)=>img!==start[i]));
    assert.equal(await p.textContent('#grav-high'),limit);
    await click('play');await p.waitForFunction(()=>GravityView.snapshot().frame>60);
    await click('play');assert.equal(await p.textContent('#grav-play'),'Play changes');
    await click('map');
    for(const id of ['titan','enceladus','venus','mercury','mars','earth']){
      await p.selectOption('#grav-body',id);await ready();
      assert.ok(!(await p.textContent('#grav-lab')).includes('NaN'));
      assert.equal((await snapshot()).body,id);
    }
    await p.locator('#grav-frame').fill('90');await preview('earth');
    await click('global');await ready();
    assert.equal(await p.getAttribute('#grav-global','aria-pressed'),'true');
    assert.equal(await p.textContent('#grav-end'),'2025-12-28');
    const saved=await snapshot();
    assert.deepEqual(JSON.parse(await download('json')).settings,saved);
    assert.equal((await download('trace')).split('\n').length,158);
    assert.equal((await download('export')).split('\n').length,29041);
    await click('log');await p.fill('#rn-title','Gravity test');await p.click('#rn-save');
    await p.click('#rn-close');await p.click('#tunnel-mode');await p.reload();
    await p.click('#rn-open');await p.click('#rn-list summary');await p.getByText('Replay & open',{exact:true}).click();
    await p.waitForSelector('#rn-dialog',{state:'hidden'});assert.deepEqual(await snapshot(),saved);
    await p.locator('#grav-papers button').first().click();
    assert.match(await p.inputValue('#rn-source'),/icgem/);
    await p.click('#rn-close');
    for(const width of [900,390]){
      await p.setViewportSize({width,height:870});await ready();
      assert.ok(await p.locator('#grav-lab').evaluate(n=>n.scrollWidth<=n.clientWidth+1));
      assert.ok(await p.evaluate(()=>document.body.scrollWidth<=innerWidth+2));
      await preview('mobile'+width);
    }
    await p.click('#dev-mode');await p.click('#dev-gravity');
    assert.ok(await p.locator('#grav-lab').isVisible());
    assert.deepEqual(errors,[]);
    console.log('Gravity displays, fixed time scale, exports, notebook replay, citations, layout and navigation passed.');
  }finally{await browser.close();}
})();
