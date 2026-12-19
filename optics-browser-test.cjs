'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.EDGE});
  try{
    const page=await browser.newPage({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
    const errors=[];page.on('pageerror',e=>{errors.push(e);console.error(e);});
    await page.goto(pathToFileURL(__dirname+'/dist/index.html').href+'#optics');
    await page.waitForSelector('#to-plots strong');
    const ready=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
    const images=async()=>{await ready();return page.locator('#to-plots canvas:not(.to-chart)').evaluateAll(cs=>cs.map(c=>c.toDataURL()));};
    const click=async id=>{await page.click('#to-'+id);await ready();};
    const preview=async name=>{if(process.env.PREVIEW)await page.locator(name==='flat'?'#to-lab':'#to-plots').screenshot({path:'../optics-'+name+'.png'});};
    await preview('flat');
    const initial=await images();
    await page.fill('#to-B-beta','0');
    assert.equal((await images())[0],initial[0]);
    assert.match(await page.locator('#to-plots .sky-data').last().textContent(),/Geometric length6.4/);
    await click('refract');await preview('slab');
    assert.equal(await page.inputValue('#to-source'),'fan');
    await click('space');await click('warp');await preview('space');
    const before=await images();
    await page.locator('#to-plots canvas').first().press('ArrowRight');
    assert.ok((await images()).every((v,i)=>v!==before[i]));
    await click('angle');assert.deepEqual(await images(),before);
    await page.selectOption('#to-controls select >> nth=1','focus');
    assert.equal((await images())[0],before[0]);
    await click('lens');await click('core');await click('reverse');await click('coupling');
    assert.match(await page.textContent('#to-plots'),/modified/);
    await page.locator('#to-plots .to-chart').first().click();await ready();
    assert.ok(Math.abs(Number(await page.textContent('#to-x'))-1.4)<.02);
    await click('play');await page.waitForFunction(()=>document.querySelector('#to-time').value!=='100');
    await page.fill('#to-time','25');assert.equal(await page.textContent('#to-play'),'Play');
    await page.fill('#to-ray','-4');await click('ref');
    const [download]=await Promise.all([page.waitForEvent('download'),page.click('#to-save')]);
    const record=JSON.parse(require('node:fs').readFileSync(await download.path()));
    assert.equal(record.panels[0].rays.length,17);assert.equal(record.panels[1].p.coupling,0);
    assert.equal(record.selectedB,-.64);assert.equal(record.reference,true);
    await page.setViewportSize({width:390,height:844});await ready();
    assert.ok(await page.locator('#to-lab').evaluate(e=>e.scrollWidth<=e.clientWidth+2));
    for(const id of ['al','gw','q','wh','bh','sky','tunnel','to']){
      await page.click('#'+id+'-mode');await ready();
      assert.equal(await page.locator('.lab:visible').count(),1);
      assert.ok(await page.isVisible('#'+(id==='tunnel'?'wind':id)+'-lab'));
    }
    assert.equal(errors.length,0);
    console.log('Optics presets, independent panels, 3D rotation, probe, playback, export, navigation and mobile passed.');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
