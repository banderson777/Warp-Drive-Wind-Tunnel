'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.EDGE});
  try{
    const page=await browser.newPage({viewport:{width:1440,height:1080},reducedMotion:'reduce'});
    const errors=[];
    page.on('pageerror',e=>{errors.push(e);console.error(e);});
    await page.goto(pathToFileURL(__dirname+'/dist/index.html').href);
    const ready=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
    const images=async()=>{await ready();return page.locator('#sky-plots canvas').evaluateAll(a=>a.map(c=>c.toDataURL()));};
    await page.click('#sky-mode');
    await page.waitForSelector('#sky-plots .sky-data strong');
    const initial=await images();assert.equal(initial.length,2);assert.notEqual(initial[0],initial[1]);
    if(process.env.SKY_PREVIEW)await page.locator('#sky-lab').screenshot({path:'../sky-preview.png'});
    await page.selectOption('#lens-b','dwarf');
    const same=await images();assert.equal(same[0],same[1]);assert.equal(same[0],initial[0]);
    await page.click('#sky-align');await ready();
    assert.match(await page.locator('#sky-plots .sky-data').first().textContent(),/Ring/);
    await page.click('#sky-3d');const before=await images();
    await page.locator('#sky-plots canvas').last().press('ArrowRight');
    const after=await images();assert.ok(after.every((img,i)=>img!==before[i]));
    if(process.env.SKY_PREVIEW)await page.locator('#sky-lab').screenshot({path:'../sky-space.png'});
    await page.click('#sky-angle');assert.deepEqual(await images(),before);
    await page.click('#sky-2d');
    for(const demo of ['alignment','solar','stellar','eclipse']){
      await page.click('[data-sky='+demo+']');await ready();
      assert.ok(await page.isVisible('#sky-plots'));
    }
    assert.match(await page.locator('#sky-plots .sky-data').last().textContent(),/None/);
    await page.click('[data-sky=warp]');
    const warp=await images();
    assert.notEqual(warp[0],warp[1]);
    if(process.env.SKY_PREVIEW)await page.locator('#sky-plots').screenshot({path:'../sky-warp.png'});
    await page.click('#sky-3d');
    const fan=await images();
    assert.notEqual(fan[0],fan[1]);
    await page.click('#sky-reset');
    await page.fill('#sky-distance','.00001');await ready();assert.ok(await page.isDisabled('#sky-save'));
    await page.click('#sky-reset');await ready();
    const [file]=await Promise.all([page.waitForEvent('download'),page.click('#sky-save')]);
    const data=JSON.parse(require('node:fs').readFileSync(await file.path()));
    assert.equal(data.lenses.length,2);assert.ok(data.lenses[0].paths.length);
    await page.uncheck('#sky-pair');await ready();assert.equal(await page.locator('#sky-plots canvas:visible').count(),1);
    await page.setViewportSize({width:390,height:844});await ready();
    assert.ok(await page.locator('#sky-lab').evaluate(e=>e.scrollWidth<=e.clientWidth+2));
    await page.click('#tunnel-mode');await page.waitForSelector('#plots canvas');
    assert.equal(errors.length,0);
    console.log('Observer frames, linked orbit, demonstrations, validation, export, mobile layout and tunnel return passed.');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
