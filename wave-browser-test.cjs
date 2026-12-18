'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.EDGE});
  try{
    const page=await browser.newPage({viewport:{width:1440,height:1024},reducedMotion:'reduce'});
    const errors=[];page.on('pageerror',e=>{errors.push(e);console.error(e);});
    await page.goto(pathToFileURL(__dirname+'/dist/index.html').href+'#waves');
    await page.waitForSelector('#gw-plots strong');
    const ready=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
    const images=async()=>{await ready();return page.locator('#gw-plots canvas:first-of-type').evaluateAll(cs=>cs.map(c=>c.toDataURL()));};
    const cells=page.locator('#gw-plots .sky-data');
    assert.match(await cells.first().textContent(),/299.79/);
    if(process.env.PREVIEW)await page.locator('#gw-lab').screenshot({path:'../wave-flat.png'});
    const initial=await images();assert.notEqual(initial[0],initial[1]);
    await page.selectOption('#gw-controls select >> nth=1','rise');
    const both=await images();assert.equal(both[0],initial[0]);assert.equal(both[0],both[1]);
    await page.click('#gw-sizes');await ready();
    assert.match(await cells.last().textContent(),/149.90/);
    await page.click('#gw-space');const before=await images();
    if(process.env.PREVIEW)await page.locator('#gw-plots').screenshot({path:'../wave-space.png'});
    await page.locator('#gw-plots canvas').first().press('ArrowRight');
    assert.ok((await images()).every((img,i)=>img!==before[i]));
    await page.click('#gw-angle');assert.deepEqual(await images(),before);
    await page.click('#gw-source');
    const wall=await images();
    assert.ok(wall.every((img,i)=>img!==before[i]));
    await page.click('#gw-flat');await ready();
    assert.equal(await page.textContent('#gw-title'),'Bubble wall');
    await page.click('#gw-source');
    const t=await page.inputValue('#gw-time');
    await page.click('#gw-play');await page.waitForFunction(t=>document.getElementById('gw-time').value!==t,t);
    await page.click('#gw-play');
    await page.locator('.gw-chart').first().click();await ready();
    assert.ok(Math.abs(+await page.inputValue('#gw-time')-11)<.1);
    await page.click('#gw-life');await ready();
    const [download]=await Promise.all([page.waitForEvent('download'),page.click('#gw-save')]);
    const data=JSON.parse(require('node:fs').readFileSync(await download.path()));
    assert.equal(data.signals[0].samples.length,1024);assert.equal(data.signals[1].spectrum.length,513);
    assert.ok(data.signals[0].samples.some(s=>s.rho<0));
    await page.click('#gw-pol');await page.click('#gw-flat');
    for(const type of ['circle','flat','rise','cross'])await page.selectOption('#gw-controls select >> nth=0',type);
    await page.setViewportSize({width:390,height:844});await ready();
    assert.ok(await page.locator('#gw-lab').evaluate(e=>e.scrollWidth<=e.clientWidth+2));
    for(const id of ['wh','bh','sky','tunnel','gw']){
      await page.click('#'+id+'-mode');await ready();
      assert.equal(await page.locator('.lab:visible').count(),1);
    }
    assert.equal(errors.length,0);
    console.log('Wave panels, independent settings, linked orbit, playback, chart scrubbing, JSON export, mobile layout and switching passed.');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
