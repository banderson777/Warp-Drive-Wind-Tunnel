'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.EDGE});
  try{
    const page=await browser.newPage({viewport:{width:1440,height:1024},reducedMotion:'reduce'});
    const errors=[];page.on('pageerror',e=>{errors.push(e);console.error(e);});
    await page.goto(pathToFileURL(__dirname+'/dist/index.html').href+'#wormholes');
    await page.waitForSelector('#wh-plots strong');
    const ready=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
    const images=async()=>{await ready();return page.locator('#wh-plots canvas').evaluateAll(cs=>cs.map(c=>c.toDataURL()));};
    const cells=page.locator('#wh-plots .sky-data');
    assert.match(await cells.first().textContent(),/Returned/);
    assert.match(await cells.last().textContent(),/Traversed/);
    const first=(await images())[0];
    await page.selectOption('#wh-controls select >> nth=1','wide');
    assert.equal((await images())[0],first);
    await page.click('#wh-spin');await ready();
    if(process.env.PREVIEW)await page.locator('#wh-plots').screenshot({path:'../worm-flat.png'});
    await page.click('#wh-space');const before=await images();
    if(process.env.PREVIEW)await page.locator('#wh-plots').screenshot({path:'../worm-space.png'});
    await page.locator('#wh-plots canvas').first().press('ArrowRight');
    assert.ok((await images()).every((img,i)=>img!==before[i]));
    await page.click('#wh-angle');assert.deepEqual(await images(),before);
    await page.click('#wh-delay');await ready();
    const [download]=await Promise.all([page.waitForEvent('download'),page.click('#wh-save')]);
    const {results}=JSON.parse(require('node:fs').readFileSync(await download.path()));
    assert.ok(results[1].ray.time>results[0].ray.time);
    for(const {ray} of results)assert.ok(ray.path.length&&ray.exit==='Traversed');
    await page.click('#wh-wide');await page.click('#wh-flat');await ready();
    await page.setViewportSize({width:390,height:844});await ready();
    assert.ok(await page.locator('#wh-lab').evaluate(e=>e.scrollWidth<=e.clientWidth+2));
    for(const id of ['bh','sky','tunnel','wh']){
      await page.click('#'+id+'-mode');await ready();
      assert.equal(await page.locator('.lab:visible').count(),1);
    }
    assert.equal(errors.length,0);
    console.log('Wormhole models, independent views, linked orbit, clock export, mobile and switching passed.');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
