'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.EDGE});
  try{
    const page=await browser.newPage({viewport:{width:1440,height:1024},reducedMotion:'reduce'});
    const errors=[];
    page.on('pageerror',e=>{errors.push(e);console.error(e);});
    await page.goto(pathToFileURL(__dirname+'/dist/index.html').href+'#black-holes');
    await page.waitForSelector('#bh-plots strong');
    const ready=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
    const images=async()=>{await ready();return page.locator('#bh-plots canvas').evaluateAll(cs=>cs.map(c=>c.toDataURL()));};
    const cells=page.locator('#bh-plots .sky-data');
    assert.match(await cells.first().textContent(),/Captured/);
    assert.match(await cells.last().textContent(),/Escapes/);
    if(process.env.SKY_PREVIEW)await page.locator('#bh-lab').screenshot({path:'../sky-holes.png'});
    await page.click('#bh-space');const before=await images();
    if(process.env.SKY_PREVIEW)await page.locator('#bh-lab').screenshot({path:'../sky-orbit.png'});
    await page.locator('#bh-plots canvas').first().press('ArrowRight');
    assert.ok((await images()).every((v,i)=>v!==before[i]));
    await page.click('#bh-angle');assert.deepEqual(await images(),before);
    await page.selectOption('#bh-controls select >> nth=0','Reissner–Nordström');
    await page.selectOption('#bh-controls select >> nth=1','Kerr–Newman');
    await page.locator('#bh-B-spin').press('End');await ready();
    const [download]=await Promise.all([page.waitForEvent('download'),page.click('#bh-save')]);
    const data=JSON.parse(require('node:fs').readFileSync(await download.path()));
    for(const {hole,edge,selected} of data.results){
      assert.ok(hole.a**2+hole.q**2<1&&edge.length===256&&selected.path.length);
    }
    await page.click('#bh-flat');
    await page.locator('#bh-plots canvas').first().click();
    await ready();assert.equal(await page.inputValue('#bh-x'),'0');
    await page.setViewportSize({width:390,height:844});await ready();
    assert.ok(await page.locator('#bh-lab').evaluate(e=>e.scrollWidth<=e.clientWidth+2));
    await page.click('#sky-mode');await page.waitForSelector('#sky-plots canvas');
    await page.click('#tunnel-mode');await page.waitForSelector('#plots canvas');
    assert.equal(errors.length,0);
    console.log('Black hole views, linked orbit, presets, charge constraint, export, mobile and workspace switching passed.');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
