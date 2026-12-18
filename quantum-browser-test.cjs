'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.EDGE});
  try{
    const page=await browser.newPage({viewport:{width:1440,height:1024},reducedMotion:'reduce'});
    const errors=[];page.on('pageerror',e=>{errors.push(e);console.error(e);});
    await page.goto(pathToFileURL(__dirname+'/dist/index.html').href+'#quantum');
    await page.waitForSelector('#q-plots strong');
    const ready=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
    const images=async()=>{await ready();return page.locator('#q-plots canvas').evaluateAll(cs=>cs.map(c=>c.toDataURL()));};
    const cells=page.locator('#q-plots .sky-data');
    const preview=async name=>{if(process.env.PREVIEW)await page.locator('#q-'+(name==='initial'?'lab':'plots')).screenshot({path:'../q-'+name+'.png'});};
    await preview('initial');
    assert.match(await cells.first().textContent(),/-4.3338/);
    const initial=await images();
    await page.click('#q-gap');assert.equal((await images())[0],initial[0]);
    assert.match(await page.textContent('#q-compare'),/16 ×/);
    await page.click('#q-mixed');await ready();
    assert.match(await page.textContent('#q-compare'),/opposite/);
    await page.click('#q-test');await ready();await preview('pulse');
    assert.doesNotMatch(await page.textContent('#q-plots'),/NaN|Infinity/);
    assert.match(await cells.first().textContent(),/Excluded/);
    assert.match(await cells.last().textContent(),/No violation/);
    await page.fill('#q-B-delay','2');await ready();
    assert.match(await cells.last().textContent(),/Excluded/);
    await page.click('#q-space');const before=await images();await preview('surface');
    await page.locator('#q-plots canvas').first().press('ArrowRight');
    assert.ok((await images()).every((img,i)=>img!==before[i]));
    await page.click('#q-angle');assert.deepEqual(await images(),before);
    const [download]=await Promise.all([page.waitForEvent('download'),page.click('#q-save')]);
    const {results}=JSON.parse(require('node:fs').readFileSync(await download.path()));
    assert.equal(results[1].result.grid.length,61);assert.ok(results[0].result.worst>1);
    await page.click('#q-wall');await ready();await preview('wall');
    await page.click('#q-metrics');await ready();
    await page.fill('#q-A-speed','0');await ready();
    assert.match(await cells.first().textContent(),/Peak radius—/);
    await page.selectOption('#q-controls select >> nth=0','vacuum');await ready();
    await page.setViewportSize({width:390,height:844});await ready();
    assert.ok(await page.locator('#q-lab').evaluate(e=>e.scrollWidth<=e.clientWidth+2));
    for(const id of ['gw','wh','bh','sky','tunnel','q']){
      await page.click('#'+id+'-mode');await ready();
      assert.equal(await page.locator('.lab:visible').count(),1);
    }
    assert.equal(errors.length,0);
    console.log('Quantum views, independent controls, pulse timing, orbit, export, mobile and workspace switching passed.');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
