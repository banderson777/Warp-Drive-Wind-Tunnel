'use strict';
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.EDGE});
  try{
    const page=await browser.newPage({reducedMotion:'reduce'});
    const errors=[];
    page.on('pageerror',e=>{console.error(e);errors.push(e);});
    await page.goto(pathToFileURL(__dirname+'/dist/index.html').href);
    for(let i=0;i<10;i++){
      await page.selectOption('#ml-model',String(i));
      await page.click('#ml-run');
      await page.waitForFunction(()=>document.querySelector('#ml-stop').disabled);
      const info=await page.locator('#ml-status').textContent();
      console.log(i,info);
      if(!info.includes('Slice ready')||!await page.isVisible('#ml-canvas')||
        !(await page.locator('#ml-output').textContent()).includes('Einstein')) throw Error('Invalid panel '+i);
    }
    await page.selectOption('#ml-path','mass');
    await page.click('#ml-run');
    await page.waitForSelector('#ml-result');
    const [download]=await Promise.all([page.waitForEvent('download'),page.click('#ml-export')]);
    const data=JSON.parse(require('node:fs').readFileSync(await download.path()));
    if(data.paths.length!==9||data.paths[0].drift>1e-9||data.probe.K!==0) throw Error('Export mismatch');
    await page.locator('#metric-lab summary').click();
    const first=page.locator('#ml-components textarea').first();
    await first.fill('1');
    await page.click('#ml-run');
    await page.waitForFunction(()=>document.querySelector('#ml-stop').disabled);
    if(!(await page.locator('#ml-status').textContent()).includes('Lorentzian'))throw Error('Invalid signature accepted');
    await first.fill('-1-x^2');
    await page.click('#ml-run');
    await page.waitForSelector('#ml-result');
    await page.locator('#ml-canvas').click();
    if(!(await page.locator('#ml-output').textContent()).includes('tidal'))throw Error('Missing probe');
    await page.setViewportSize({width:390,height:844});
    if(await page.locator('#metric-lab').evaluate(e=>e.scrollWidth>e.clientWidth+2))throw Error('Mobile overflow '+await page.locator('#metric-lab').evaluate(e=>[...e.querySelectorAll('*')].filter(a=>a.getBoundingClientRect().right>e.getBoundingClientRect().right).map(a=>a.id||a.tagName).join()));
    if(errors.length)throw errors[0];
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
