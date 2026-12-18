'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.EDGE});
  try{
    const page=await browser.newPage({viewport:{width:1440,height:1000},reducedMotion:"reduce"});
    page.setDefaultTimeout(10000);
    const errors=[];page.on('pageerror',e=>{errors.push(e);console.error(e);});
    await page.goto(pathToFileURL(__dirname+'/dist/index.html').href+'#analog');
    await page.waitForSelector('#al-plots strong');
    const ready=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
    const images=async()=>{await ready();return page.locator('#al-plots canvas').evaluateAll(cs=>cs.map(c=>c.toDataURL()));};
    const click=async id=>{await page.click('#al-'+id);await ready();};
    const preview=async name=>{if(process.env.PREVIEW)await page.locator(name==='flat'?'#al-lab':'#al-plots').screenshot({path:'../al-'+name+'.png'});};
    assert.match(await page.textContent('#al-plots'),/0.76422/);await preview('flat');
    const initial=await images();
    await page.fill('#al-B-flow','10');
    assert.equal((await images())[0],initial[0]);
    await click('still');
    const record=async v=>{await page.fill('#al-A-trial',v);await page.press('#al-A-trial','Enter');};
    await record('-0.31');await record('-0.33');
    assert.match(await page.textContent('#al-plots'),/Mean -0.32/);
    await click('air');await preview('bottle');
    assert.match(await page.textContent('#al-plots'),/184.51/);
    await click('space');await preview('bottle3d');
    await click('phase');const before=await images();await preview('line');
    await page.locator('#al-plots canvas').first().press('ArrowRight');
    assert.ok((await images()).every((v,i)=>v!==before[i]));
    await click('angle');assert.deepEqual(await images(),before);
    await click('stop');assert.match(await page.textContent('#al-plots'),/Stop band/);
    await click('block');await preview('water');
    await click('play');await page.waitForFunction(()=>document.querySelector('#al-time').value!=='100');
    await page.fill('#al-time','25');assert.equal(await page.textContent('#al-play'),'Play');
    await click('still');assert.match(await page.textContent('#al-plots'),/Mean -0.32/);
    await page.selectOption('#al-controls select >> nth=1','lh');await ready();
    assert.match(await page.textContent('#al-summary'),/different quantities/);
    await page.locator('#al-plots summary').first().click();
    const [download]=await Promise.all([page.waitForEvent('download'),page.click('#al-save')]);
    const {panels}=JSON.parse(require('node:fs').readFileSync(await download.path()));
    assert.deepEqual(panels[0].trials[0].values,[-.31,-.33]);
    assert.equal(panels[1].p.id,'lh');
    await page.setViewportSize({width:390,height:844});await ready();
    assert.ok(await page.locator('#al-lab').evaluate(e=>e.scrollWidth<=e.clientWidth+2));
    for(const id of ['gw','q','wh','bh','sky','tunnel','al']){
      await page.click('#'+id+'-mode');await ready();
      assert.equal(await page.locator('.lab:visible').count(),1);
      assert.ok(await page.isVisible('#'+(id==='tunnel'?'wind':id)+'-lab'));
    }
    assert.equal(errors.length,0);
    console.log('Analog comparisons, orbit, playback, trials, export, mobile and workspace switching passed.');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
