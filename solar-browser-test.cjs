'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
const {pathToFileURL}=require('node:url');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.EDGE});
  const p=await browser.newPage({viewport:{width:1370,height:1050},timezoneId:'America/New_York'});
  p.setDefaultTimeout(8000);
  const errors=[];p.on('pageerror',e=>{errors.push(e);console.error(e);});
  const click=k=>p.click('#sol-'+k),select=(k,v)=>p.selectOption('#sol-'+k,v),snap=()=>p.evaluate(()=>SolarView.snapshot());
  const ready=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
  const shot=async name=>{await ready();if(process.env.PREVIEW)await p.locator('#sol-lab').screenshot({path:process.env.PREVIEW+name+'.png'});};
  async function download(key){
    const [f]=await Promise.all([p.waitForEvent('download'),click(key)]);
    return fs.readFileSync(await f.path(),'utf8');
  }
  try{
    await p.goto(pathToFileURL(__dirname+'/dist/index.html').href+'#solar-system');
    await p.waitForSelector('#sol-lrows button');await shot('pair');
    assert.equal(await p.title(),'Gravitational Research Platform');
    assert.equal((await snap()).active.length,37);
    await click('planets');await ready();assert.equal((await snap()).active.length,9);
    await select('scope','outer');await click('map');await shot('all');
    await click('all');await select('a','Jupiter');await select('b','Europa');
    await click('only');await ready();assert.deepEqual((await snap()).active,['Jupiter','Europa']);
    await p.getByRole('checkbox',{name:'Jupiter',exact:true}).uncheck();
    assert.deepEqual((await snap()).active,['Europa']);await click('include');
    await select('scope','secondary');await click('well');await shot('close');
    await p.locator('#sol-lrows button').nth(1).click();
    await p.fill('#sol-date','2024-04-08');await p.fill('#sol-time','18:00:00');
    assert.equal((await snap()).ms,Date.UTC(2024,3,8,18));
    await click('play');await p.waitForFunction(()=>SolarView.snapshot().ms>Date.UTC(2024,3,8,18));await click('play');
    await click('scene');await select('follow','0');await p.fill('#sol-x','555.7');await ready();
    assert.equal((await snap()).xyz[0],555.7);
    await select('follow','4');await ready();
    const saved=await snap(),res=JSON.parse(await download('json'));
    assert.deepEqual(saved,res.settings);assert.equal(res.measurement.parts.length,2);
    assert.deepEqual(res.measurement.p,res.measurement.pair.points[3]);
    assert.equal((await download('csv')).split('\n').length,122);
    assert.equal((await download('lcsv')).split('\n').length,6);
    await click('log');await p.fill('#rn-title','Solar test');await p.click('#rn-save');
    await p.click('#rn-close');await p.click('#tunnel-mode');await p.reload();
    await p.click('#rn-open');await p.click('#rn-list summary');await p.getByText('Replay & open',{exact:true}).click();
    await p.waitForSelector('#rn-dialog',{state:'hidden'});assert.deepEqual(await snap(),saved);
    await click('original');await p.waitForSelector('#orb-lab');await click('expand');await p.waitForSelector('#sol-lab');
    for(const width of [910,390]){
      await p.setViewportSize({width,height:850});await ready();
      assert.ok(await p.evaluate(()=>document.body.scrollWidth<=innerWidth+2));
      if(width===390&&process.env.PREVIEW)await p.locator('#sol-lab .instrument').screenshot({path:process.env.PREVIEW+'phone.png'});
    }
    assert.deepEqual(errors,[]);console.log('Solar selection, Lagrange tracking, UTC, exports, replay, links and layout passed.');
  }finally{await browser.close();}
})();
